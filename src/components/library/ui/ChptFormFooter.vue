<template>
  <div
    ref="rootEl"
    v-uncover-focus
    class="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-stroke-light bg-surface-primary text-content-primary px-4 py-3"
    :class="props.sticky ? 'sticky bottom-0 z-10 shadow-[0_-4px_12px_-8px_rgb(0_0_0/0.25)]' : ''"
    data-form-footer
  >
    <div class="flex min-w-0 flex-1 items-center gap-2 text-sm" data-form-footer-status>
      <slot name="status" :dirty="props.dirty" :saving="props.saving">
        <span v-if="props.dirty" class="inline-flex items-center gap-1.5 text-warning-on-subtle" data-form-footer-dirty>
          <span class="h-2 w-2 shrink-0 rounded-full bg-warning-solid" aria-hidden="true" />
          {{ t.unsaved }}
        </span>
      </slot>
    </div>
    <div class="flex flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:[&>*]:flex-1">
      <button
        v-if="props.cancelable"
        type="button"
        :class="[BTN, SECONDARY]"
        :aria-disabled="props.saving || undefined"
        data-form-footer-cancel
        @click="onCancel"
      >
        {{ props.cancelText ?? t.cancel }}
      </button>
      <button
        v-if="props.discardable && props.dirty"
        ref="discardBtn"
        type="button"
        :class="[BTN, DISCARD]"
        :aria-disabled="props.saving || undefined"
        data-form-footer-discard
        @click="onDiscard"
      >
        {{ props.discardText ?? t.discard }}
      </button>
      <slot :saving="props.saving" :dirty="props.dirty" />
      <button
        ref="saveBtn"
        :type="associated ? 'submit' : 'button'"
        :form="props.form || undefined"
        :class="[BTN, PRIMARY, saveInert ? 'cursor-not-allowed opacity-50' : '', props.saving ? 'cursor-progress' : '']"
        :aria-disabled="saveInert || undefined"
        :aria-busy="props.saving || undefined"
        :aria-keyshortcuts="ariaShortcut"
        :title="hotkeyHint ? `${saveLabel}（${hotkeyHint}）` : undefined"
        data-form-footer-save
        @click="onSaveClick"
      >
        <span
          v-if="props.saving"
          class="material-symbols-outlined text-base motion-safe:animate-spin"
          aria-hidden="true"
          >progress_activity</span
        >
        {{ props.saving ? (props.savingText ?? t.saving) : saveLabel }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFormFooter — 表單底部操作列
 *
 * 長表單捲到哪裡都看得到「儲存」，也知道還有沒有沒存的修改：
 * ```vue
 * <ChptForm :model="form" :rules="rules" @submit="save">
 *   …欄位…
 *   <ChptFormFooter :dirty="dirty" :saving="saving" cancelable @cancel="back" @discard="reset" />
 * </ChptForm>
 * ```
 * - 預設黏在畫面底部（sticky）；左側顯示「有未儲存的變更」，可用 #status 換成 ChptSaveStatus
 * - 放在 <form> 裡（或用 form 指定表單 id）時「儲存」是送出鈕，交給表單驗證；不在表單裡就送出 save 事件
 * - Ctrl+S（Mac ⌘S）儲存，輸入框裡也有效；hotkey="" 關閉
 * - 儲存中：按鈕顯示轉圈與「儲存中…」，用 aria-disabled 擋重複送出 —— 不用 disabled，焦點不會從按鈕上掉下來
 * - 「捨棄變更」只在有變更時出現，先確認（有 ChptConfirmHost 用對話框，否則用瀏覽器的 confirm）；
 *   捨棄後按鈕消失，焦點移到「儲存」
 */
import { computed, nextTick, onMounted, ref } from 'vue'
import { useLocale } from '../shared/config'
import { useHotkey } from '../shared/useHotkey'
import { formatHotkey, isMac } from '../shared/commandSearch'
import { hasConfirmHost, useConfirm } from '../shared/useConfirm'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vUncoverFocus } from '../shared/uncoverFocus'

defineOptions({ name: 'ChptFormFooter' })

const props = withDefaults(
  defineProps<{
    /** 有未儲存的變更（顯示提示、「捨棄變更」） */
    dirty?: boolean
    /** 儲存中 */
    saving?: boolean
    /** 不能儲存（例如沒有變更）；按鈕仍可聚焦，按了不會送出 */
    saveDisabled?: boolean
    /** 顯示「取消」 */
    cancelable?: boolean
    /** 有變更時顯示「捨棄變更」 */
    discardable?: boolean
    /** 捨棄前先確認 */
    confirmDiscard?: boolean
    /** 要送出的表單 id（操作列不在 <form> 裡時，例如放在 ChptAppShell 底部） */
    form?: string
    /** 儲存的快捷鍵（'mod+s' = Mac ⌘S、其他 Ctrl+S）；空字串關閉 */
    hotkey?: string
    /** 黏在畫面（捲動容器）底部 */
    sticky?: boolean
    saveText?: string
    savingText?: string
    cancelText?: string
    discardText?: string
  }>(),
  {
    dirty: false,
    saving: false,
    saveDisabled: false,
    cancelable: false,
    discardable: true,
    confirmDiscard: true,
    form: '',
    hotkey: 'mod+s',
    sticky: true,
    saveText: undefined,
    savingText: undefined,
    cancelText: undefined,
    discardText: undefined,
  },
)

const emit = defineEmits<{
  /** 按「儲存」或快捷鍵（不在表單裡時；在表單裡請聽表單的 submit） */
  (e: 'save'): void
  (e: 'cancel'): void
  /** 確認捨棄變更 */
  (e: 'discard'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.formFooter)
useKeepFocus()
const saveLabel = computed(() => props.saveText ?? t.value.save)

const BTN =
  'inline-flex h-control-md min-w-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-4 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-2 aria-disabled:cursor-not-allowed'
const PRIMARY = 'bg-accent-solid text-white hover:bg-accent-solid-hover'
const SECONDARY = 'border border-stroke-default bg-surface-primary text-content-primary hover:bg-surface-secondary aria-disabled:opacity-50'
const DISCARD = 'border border-stroke-default bg-surface-primary text-danger hover:bg-danger-subtle aria-disabled:opacity-50'

const rootEl = ref<HTMLElement | null>(null)
const saveBtn = ref<HTMLButtonElement | null>(null)
const discardBtn = ref<HTMLButtonElement | null>(null)

/** 「儲存」會送出表單（在 <form> 裡，或指定了 form） */
const associated = ref(!!props.form)
onMounted(() => {
  associated.value = !!props.form || !!rootEl.value?.closest('form')
})

const saveInert = computed(() => props.saving || props.saveDisabled)

function onSaveClick(e: MouseEvent): void {
  if (saveInert.value) {
    e.preventDefault()
    return
  }
  if (!associated.value) emit('save')
}

function onCancel(): void {
  if (!props.saving) emit('cancel')
}

const { confirm } = useConfirm()
async function onDiscard(): Promise<void> {
  if (props.saving) return
  if (props.confirmDiscard) {
    const ok = hasConfirmHost()
      ? await confirm({ title: t.value.discardTitle, message: t.value.discardMessage, type: 'warning', confirmText: t.value.discardConfirm, cancelText: t.value.keep, focus: 'cancel' })
      : typeof window !== 'undefined' && typeof window.confirm === 'function'
        ? window.confirm(`${t.value.discardTitle}\n${t.value.discardMessage}`)
        : true
    if (!ok) return
  }
  emit('discard')
  // 捨棄後 dirty 變 false，按鈕消失；焦點放到「儲存」，不要掉到頁面最上面
  await nextTick()
  await nextTick()
  const active = document.activeElement
  if (!discardBtn.value && (!active || active === document.body)) saveBtn.value?.focus()
}

// ---- 快捷鍵 ----
useHotkey(
  () => props.hotkey,
  () => {
    if (saveInert.value) return
    // 點按鈕：在表單裡走表單送出（含驗證），不在就送出 save
    saveBtn.value?.click()
  },
  { enabled: () => !!props.hotkey },
)
const hotkeyHint = computed(() => (props.hotkey ? formatHotkey(props.hotkey, isMac()).join(isMac() ? '' : '+') : ''))
const ariaShortcut = computed(() => {
  if (!props.hotkey) return undefined
  const mac = isMac()
  return props.hotkey
    .split('+')
    .map((k) => k.trim().toLowerCase())
    .map((k) => (k === 'mod' ? (mac ? 'Meta' : 'Control') : k === 'ctrl' ? 'Control' : k === 'cmd' || k === 'meta' ? 'Meta' : k === 'alt' || k === 'option' ? 'Alt' : k === 'shift' ? 'Shift' : k.length === 1 ? k.toUpperCase() : k))
    .join('+')
})

defineExpose({
  /** 觸發儲存（同按下按鈕） */
  save: () => saveBtn.value?.click(),
})
</script>
