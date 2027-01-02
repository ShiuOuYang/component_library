<template>
  <Transition
    enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
    enter-from-class="translate-y-3 opacity-0"
    leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
    leave-to-class="translate-y-3 opacity-0"
  >
    <div
      v-if="visible"
      ref="bar"
      v-tap-guard
      v-uncover-focus
      v-bind="$attrs"
      role="group"
      :aria-label="props.label || t.label"
      class="flex min-w-0 items-center gap-2 rounded-xl border border-stroke-light bg-surface-primary text-content-primary px-2 py-1.5 shadow-lg"
      :class="STRATEGY[props.strategy]"
      data-bulk-action-bar
      @focusin="onFocusIn"
    >
      <button
        type="button"
        :aria-label="t.clear"
        :title="t.clear"
        class="inline-flex size-8 shrink-0 items-center justify-center rounded-md text-content-secondary transition-colors hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        data-bulk-clear
        @click="clear"
      >
        <ChptIcon :size="18" color="current" aria-hidden="true">close</ChptIcon>
      </button>

      <span class="shrink-0 whitespace-nowrap text-sm font-medium text-content-primary" data-bulk-count>
        <slot name="summary" :count="props.count" :total="props.total">{{ t.selected(props.count) }}</slot>
      </span>

      <button
        v-if="canSelectAll"
        type="button"
        class="shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-sm text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
        data-bulk-select-all
        @click="emit('select-all')"
      >{{ t.selectAll(props.total ?? 0) }}</button>

      <ChptToolbar
        v-if="props.actions.length"
        class="flex-1 justify-end"
        :items="props.actions"
        :label="t.actions"
        :size="props.size"
        :menu-side="props.strategy === 'static' ? 'bottom' : 'top'"
        @action="(item) => emit('action', item)"
      />
      <slot></slot>
    </div>
  </Transition>
  <!-- 不跟著列一起消失：取消選取時還要報讀「已取消選取」 -->
  <span v-if="props.announce" class="sr-only fixed" aria-live="polite" data-bulk-live>{{ announcement }}</span>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptToolbar, { type ToolbarItem } from './ChptToolbar.vue'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import { isImeKey } from '../shared/typing'
import { vUncoverFocus } from '../shared/uncoverFocus'

/**
 * ChptBulkActionBar（CHPT 主題） - 批次操作列
 *
 * 表格 / 清單勾選了資料列後才出現的操作列：「已選 N 筆」、批次動作、取消選取。
 * 動作用 ChptToolbar 排，寬度不夠（手機）時自動收進「更多」選單。
 *
 * - count 大於 0 才顯示；勾選數變動時禮貌報讀（polite），取消時報讀「已取消選取」
 * - 給 total 且還沒全選時多一個「全選 N 筆」（跨頁全選，交給父層處理 select-all）
 * - Esc 取消選取（clearOnEscape）：輸入框裡、選單 / 對話框已處理掉的 Esc 不算
 * - 焦點在列上時列消失（例如按了取消選取），焦點回到進列之前的位置（通常是表格的勾選框）
 * - strategy：fixed 貼在視窗底部置中；sticky 貼在捲動容器底部；static 照文件流排
 *
 * 與 ChptTable 搭配：v-model:selected-keys 拿勾選，count 給 keys.length，
 * clear 時清空 keys；表格本身的勾選摘要可用 :selection-summary="false" 關掉，避免重複報讀。
 */

defineOptions({ inheritAttrs: false })

interface ChptBulkActionBarProps {
  /** 已勾選筆數；0 時隱藏 */
  count: number
  /** 全部筆數；有給且 count 小於它時顯示「全選 N 筆」 */
  total?: number
  /** 批次動作 */
  actions?: ToolbarItem[]
  /** 操作列名稱（預設取語系「批次操作」） */
  label?: string
  /** fixed：視窗底部置中；sticky：捲動容器底部；static：一般排列 */
  strategy?: 'fixed' | 'sticky' | 'static'
  size?: 'sm' | 'md'
  /** 按 Esc 取消選取 */
  clearOnEscape?: boolean
  /** 勾選數變動時報讀；外面已有報讀（例如表格內建摘要）時可關掉 */
  announce?: boolean
}

const props = withDefaults(defineProps<ChptBulkActionBarProps>(), {
  total: undefined,
  actions: () => [],
  label: '',
  strategy: 'fixed',
  size: 'sm',
  clearOnEscape: true,
  announce: true,
})

const emit = defineEmits<{
  /** 按了某個批次動作 */
  (e: 'action', item: ToolbarItem): void
  /** 取消選取（按 × 或 Esc） */
  (e: 'clear'): void
  /** 按了「全選 N 筆」 */
  (e: 'select-all'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.bulkActionBar)

const STRATEGY: Record<NonNullable<ChptBulkActionBarProps['strategy']>, string> = {
  fixed: 'fixed inset-x-0 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto w-[calc(100%-2rem)] max-w-3xl',
  // 不設 w-full：區塊層級的 flex 本來就填滿，使用端加 mx-* 時才不會溢出
  sticky: 'sticky bottom-3 left-0 z-10',
  static: '',
}

const visible = computed(() => props.count > 0)
const canSelectAll = computed(() => props.total !== undefined && props.count < props.total)

function clear(): void {
  emit('clear')
}

// ---- 報讀 ----
const announcement = ref('')
watch(
  () => props.count,
  (n, old) => {
    if (n > 0) announcement.value = t.value.selected(n)
    else if ((old ?? 0) > 0) announcement.value = t.value.cleared
  },
)

// ---- Esc ----
function isTextEntry(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false
  if (el.isContentEditable) return true
  if (el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) return true
  if (el instanceof HTMLInputElement) return !['checkbox', 'radio', 'button', 'submit', 'reset'].includes(el.type)
  return false
}
function onDocumentKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented || isImeKey(event)) return
  if (isTextEntry(event.target)) return
  event.preventDefault() // 用掉了：同時開著的工作視窗不要一起關
  clear()
}
let listening = false
function syncListener(): void {
  const want = visible.value && props.clearOnEscape && typeof document !== 'undefined'
  if (want === listening) return
  // 冒泡階段：對話框（停止傳遞）、選單（preventDefault）先處理掉的 Esc 不會到這裡
  if (want) document.addEventListener('keydown', onDocumentKeydown)
  else document.removeEventListener('keydown', onDocumentKeydown)
  listening = want
}
watch([visible, () => props.clearOnEscape], syncListener, { immediate: true })
onBeforeUnmount(() => {
  if (listening) document.removeEventListener('keydown', onDocumentKeydown)
  listening = false
})

// ---- 焦點歸還 ----
const bar = ref<HTMLElement | null>(null)
let returnTo: HTMLElement | null = null
function onFocusIn(event: FocusEvent): void {
  const from = event.relatedTarget
  if (from instanceof HTMLElement && !bar.value?.contains(from)) returnTo = from
}
watch(visible, (now) => {
  if (now) return
  const hadFocus = !!bar.value && bar.value.contains(document.activeElement)
  const target = returnTo
  returnTo = null
  if (hadFocus && target?.isConnected) void nextTick(() => target.focus())
})

defineExpose({ clear })
</script>
