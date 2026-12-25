<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" :data-state="result.status" data-chpt-label-verify>
    <!-- 結果 -->
    <div class="flex items-start gap-3 rounded-lg border-2 p-3" :class="bannerClass" role="status" data-label-banner>
      <ChptIcon :size="32" color="current" class="shrink-0">{{ result.status === 'pass' ? 'check_circle' : result.status === 'fail' ? 'cancel' : 'qr_code_scanner' }}</ChptIcon>
      <div class="min-w-0 flex-1">
        <div class="text-lg font-bold sm:text-xl" data-label-message>{{ message }}</div>
        <div v-if="result.status === 'pending'" class="text-sm opacity-80">{{ t.progress(scannedCount, requiredCount) }}</div>
        <ul v-else-if="result.status === 'fail'" class="mt-1 text-sm">
          <li v-for="m in result.mismatched" :key="m.field.key">{{ t.mismatchLine(m.field.label, m.value ?? '', expectedText(m.field)) }}</li>
        </ul>
      </div>
      <ChptButton v-if="hasValues && !disabled" size="sm" is-outline color="secondary" icon="restart_alt" data-label-reset @click="reset">{{ t.reset }}</ChptButton>
    </div>

    <p v-if="flash" class="rounded-md bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-label-flash>{{ flash }}</p>

    <!-- 欄位：手機上每欄疊成三行，寬螢幕為四欄 -->
    <ul class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm" :aria-label="t.region" data-label-table>
      <li class="hidden gap-x-3 bg-surface-secondary px-3 py-2 text-xs text-content-secondary sm:grid" :class="COLS" aria-hidden="true">
        <span>{{ t.field }}</span>
        <span>{{ t.expected }}</span>
        <span>{{ t.scanned }}</span>
        <span />
      </li>
      <li
        v-for="item in result.items"
        :key="item.field.key"
        class="grid grid-cols-[minmax(0,1fr)_1.5rem] gap-x-3 gap-y-0.5 px-3 py-2 sm:items-center"
        :class="[COLS, item.status === 'mismatch' ? 'bg-danger-subtle' : '']"
        :data-label-field="item.field.key"
        :data-status="item.status"
      >
        <span class="font-medium text-content-primary">
          {{ item.field.label }}
          <span v-if="item.field.optional" class="ml-1 text-xs font-normal text-content-tertiary">{{ t.optional }}</span>
        </span>
        <span class="col-start-1 break-all font-mono text-content-secondary sm:col-start-auto">
          <span class="mr-1 font-sans text-xs text-content-tertiary sm:hidden">{{ t.expected }}</span>{{ expectedText(item.field) }}
        </span>
        <span class="col-start-1 break-all font-mono sm:col-start-auto" :class="item.status === 'mismatch' ? 'font-bold text-danger-on-subtle' : 'text-content-primary'" data-label-value>
          <span class="mr-1 font-sans text-xs font-normal text-content-tertiary sm:hidden">{{ t.scanned }}</span>{{ item.value ?? '—' }}
        </span>
        <span class="col-start-2 row-start-1 flex justify-end sm:col-start-auto sm:row-start-auto sr-only-parent">
          <ChptIcon :size="20" :color="item.status === 'match' ? 'success' : item.status === 'mismatch' ? 'danger' : 'content-tertiary'">{{
            item.status === 'match' ? 'check_circle' : item.status === 'mismatch' ? 'cancel' : 'radio_button_unchecked'
          }}</ChptIcon>
          <span class="sr-only">{{ t.statusLabel[item.status] }}</span>
        </span>
      </li>
    </ul>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-label-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.check }}</ChptButton>
    </form>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptLabelVerify - 標籤比對
 *
 * 出貨、入庫、包裝完成時掃描標籤上的條碼（一張標籤可以有好幾個條碼），逐欄和應有的料號、批號、數量、效期比對；
 * 全部相符大字 PASS，任何一欄不符 FAIL 並列出哪裡不對。支援 GS1 與資料識別碼前綴（P、1T、Q …）。
 */
import { computed, onBeforeUnmount, ref } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { extractLabelValues, verifyLabel, type LabelField, type LabelVerifyResult } from '../shared/labelVerify'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 要比對的欄位 */
    fields: LabelField[]
    /** 掃描槍用來代替 GS1 分隔字元 GS 的字元（例如 '~'） */
    separator?: string
    /** PASS 後幾毫秒自動清空換下一張；0 不自動 */
    autoReset?: number
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    separator: undefined,
    autoReset: 0,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  /** 每次掃描；keys 為這個條碼填入的欄位（空陣列表示對不上） */
  (e: 'scan', code: string, keys: string[]): void
  /** 全部相符 */
  (e: 'pass', values: Record<string, string>, result: LabelVerifyResult): void
  /** 有欄位不符 */
  (e: 'fail', result: LabelVerifyResult, values: Record<string, string>): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.labelVerify)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })
const COLS = 'sm:grid-cols-[minmax(6rem,10rem)_minmax(0,1fr)_minmax(0,1fr)_1.5rem]'

const values = ref<Record<string, string>>({})
const result = computed(() => verifyLabel(props.fields, values.value))
const hasValues = computed(() => Object.keys(values.value).length > 0)
const requiredCount = computed(() => props.fields.filter((f) => !f.optional).length)
const scannedCount = computed(() => result.value.items.filter((i) => !i.field.optional && i.value !== null).length)

function expectedText(f: LabelField): string {
  if (f.display !== undefined) return f.display
  if (typeof f.expected === 'function') return t.value.custom
  if (f.expected instanceof RegExp) return `/${f.expected.source}/`
  return String(f.expected)
}

const message = computed(() => {
  const r = result.value
  if (r.status === 'pass') return t.value.pass
  if (r.status === 'fail') return t.value.fail(r.mismatched.length)
  return hasValues.value ? t.value.waiting(r.missing.map((m) => m.field.label).join(t.value.separator)) : t.value.idle
})
const bannerClass = computed(() =>
  result.value.status === 'pass'
    ? 'border-success-subtle-border bg-success-subtle text-success-on-subtle'
    : result.value.status === 'fail'
      ? 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle'
      : 'border-stroke-light bg-surface-secondary text-content-primary',
)

const flash = ref('')
let flashTimer: ReturnType<typeof setTimeout> | null = null
let resetTimer: ReturnType<typeof setTimeout> | null = null
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
  if (resetTimer) clearTimeout(resetTimer)
})

/** 掃一個條碼；回傳填入的欄位 */
function scan(raw: string): string[] {
  if (props.disabled) return []
  const code = raw.trim()
  if (!code) return []
  if (resetTimer) {
    // 上一張 PASS 後還沒自動清空就掃了下一張：先清空
    clearTimeout(resetTimer)
    resetTimer = null
    values.value = {}
  }
  const before = result.value.status
  const found = extractLabelValues(code, props.fields, { separator: props.separator })
  emit('scan', code, found.map((f) => f.key))
  if (!found.length) {
    flash.value = t.value.unknown(code)
    if (flashTimer) clearTimeout(flashTimer)
    flashTimer = setTimeout(() => (flash.value = ''), 4000)
    beep.play('warn')
    speak(t.value.unknownShort, { politeness: 'assertive' })
    return []
  }
  flash.value = ''
  const next = { ...values.value }
  for (const f of found) next[f.key] = f.value
  values.value = next

  const r = result.value
  if (r.status === 'fail') {
    beep.play('ng')
    speak(`${t.value.fail(r.mismatched.length)} ${r.mismatched.map((m) => m.field.label).join(t.value.separator)}`, { politeness: 'assertive' })
    emit('fail', r, { ...values.value })
  } else if (r.status === 'pass' && before !== 'pass') {
    beep.play('done')
    speak(t.value.pass)
    emit('pass', { ...values.value }, r)
    if (props.autoReset > 0) resetTimer = setTimeout(reset, props.autoReset)
  } else {
    beep.play('tap')
    speak(found.map((f) => props.fields.find((x) => x.key === f.key)?.label ?? f.key).join(t.value.separator))
  }
  return found.map((f) => f.key)
}

function reset(): void {
  if (resetTimer) clearTimeout(resetTimer)
  resetTimer = null
  values.value = {}
  flash.value = ''
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

defineExpose({ scan, reset, result, values })
</script>
