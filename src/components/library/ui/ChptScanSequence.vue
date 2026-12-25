<template>
  <div
    role="group"
    :aria-label="props.label || t.region"
    class="chpt-scan-sequence flex min-w-0 flex-col gap-3 rounded-lg border border-stroke-light bg-surface-primary p-4"
    :data-state="complete ? 'complete' : error ? 'error' : 'scanning'"
    data-scan-sequence
  >
    <!-- 標題與進度 -->
    <div class="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p v-if="props.label" class="min-w-0 break-words font-semibold text-content-primary">{{ props.label }}</p>
      <p class="ml-auto shrink-0 text-sm tabular-nums text-content-secondary" data-scan-progress>{{ t.progress(progress.done, progress.total) }}</p>
      <div
        class="h-2 w-full overflow-hidden rounded-full bg-surface-tertiary"
        role="progressbar"
        :aria-label="props.label || t.region"
        aria-valuemin="0"
        :aria-valuemax="progress.total"
        :aria-valuenow="progress.done"
        :aria-valuetext="t.progress(progress.done, progress.total)"
      >
        <div
          class="h-full rounded-full transition-[width] duration-300"
          :class="complete ? 'bg-success-solid' : 'bg-accent-solid'"
          :style="{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }"
        ></div>
      </div>
    </div>

    <!-- 狀態列：完成 / 錯誤 / 下一個 -->
    <div
      class="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 rounded-md border px-3 py-3"
      :class="complete ? 'border-success-subtle-border bg-success-subtle text-success-on-subtle' : error ? 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle' : 'border-stroke-light bg-surface-secondary text-content-primary'"
      data-scan-banner
    >
      <ChptIcon :size="32" :fill="1" color="current" class="shrink-0" aria-hidden="true">{{ complete ? 'task_alt' : error ? 'block' : 'barcode_scanner' }}</ChptIcon>
      <div class="min-w-0 flex-1">
        <p v-if="complete" class="text-lg font-bold" data-scan-complete>{{ t.complete }}</p>
        <template v-else>
          <p v-if="error" class="text-base font-bold break-words" data-scan-error>{{ error }}</p>
          <p class="break-words" :class="error ? 'text-sm' : 'text-lg font-semibold'" data-scan-prompt>
            {{ props.ordered && expected ? t.prompt(expected.label) : t.promptAny(remaining) }}
          </p>
          <p v-if="props.ordered && expected && expected.description && !error" class="text-sm text-content-secondary">{{ expected.description }}</p>
        </template>
      </div>
      <ChptButton v-if="complete" size="sm" icon="restart_alt" :disabled="props.disabled" data-scan-restart-done @click="restart">{{ t.restart }}</ChptButton>
    </div>

    <!-- 清單 -->
    <ol :aria-label="t.steps" class="flex min-w-0 flex-col gap-1.5" data-scan-steps>
      <li
        v-for="(item, i) in props.items"
        :key="item.key"
        class="flex min-w-0 items-start gap-3 rounded-md border px-3 py-2 transition-colors"
        :class="stepClass(item)"
        :aria-current="isCurrent(item) ? 'step' : undefined"
        :data-scan-step="item.key"
        :data-step-state="stepState(item)"
      >
        <span
          class="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
          :class="badgeClass(item)"
          aria-hidden="true"
        >
          <ChptIcon v-if="stepState(item) === 'done'" :size="16" :weight="700" color="current">check</ChptIcon>
          <template v-else>{{ i + 1 }}</template>
        </span>
        <div class="min-w-0 flex-1">
          <div class="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
            <p class="min-w-0 break-words font-medium text-content-primary sr-only-parent">
              {{ item.label }}
              <span class="sr-only">, {{ stepStateText(item) }}</span>
            </p>
            <span v-if="need(item) > 1" class="shrink-0 text-sm tabular-nums text-content-secondary" data-scan-qty>{{ t.qty(count(item), need(item)) }}</span>
          </div>
          <p v-if="item.description" class="text-sm text-content-secondary">{{ item.description }}</p>
          <p v-if="props.showCodes && count(item)" class="mt-0.5 break-all font-mono text-xs text-content-tertiary" data-scan-codes>{{ record[item.key].join(', ') }}</p>
        </div>
      </li>
    </ol>

    <!-- 手動輸入 -->
    <form v-if="props.manual && !complete" class="flex min-w-0 flex-wrap items-end gap-2" data-scan-form @submit.prevent="submitManual">
      <ChptInput
        v-model="manualCode"
        class="min-w-0 flex-1 basis-40"
        size="sm"
        :label="t.manualLabel"
        :placeholder="t.manualPlaceholder"
        :disabled="props.disabled"
        :input-attrs="{ autocomplete: 'off', 'data-scan-input': '' }"
      />
      <ChptButton type="submit" size="sm" icon="keyboard_return" :disabled="props.disabled || !manualCode.trim()" data-scan-submit>{{ t.submit }}</ChptButton>
    </form>
    <ChptButton
      v-if="!complete && progress.done > 0"
      size="sm"
      is-outline
      icon="restart_alt"
      class="self-start"
      :disabled="props.disabled"
      data-scan-restart
      @click="restart"
    >{{ t.restart }}</ChptButton>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import {
  applyScan,
  isScanItemDone,
  nextScanItem,
  scanSequenceProgress,
  scannedCount,
  type ScanSequenceRejectReason,
  type ScanSequenceItem,
  type ScanSequenceRecord,
} from '../shared/scanSequence'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptScanSequence（CHPT 主題） - 防錯掃描序列
 *
 * 組裝、包裝、出貨前依清單逐一掃描料件或標籤：掃錯料、順序錯、重複掃都會擋下來並大字提示。
 * - `items` 為清單：`match` 可給字串、正規表示式或函式，`qty` 同一項要掃幾次
 * - `ordered`（預設）必須照順序；關掉時任意順序，只要清單上還沒掃完的都接受
 * - 整頁監聽掃描槍（useScanListener，`listen`），也可以手動輸入（`manual`）
 * - 正確時報讀並可播放提示音（`sound`），錯誤時 assertive 報讀；全部完成送 `complete`，`auto-restart` 幾毫秒後自動清空換下一組
 * - `v-model` 為已掃紀錄（key → 條碼陣列），可存起來中斷後接續
 */

interface ChptScanSequenceProps {
  items: ScanSequenceItem[]
  /** 已掃紀錄（key → 條碼） */
  modelValue?: ScanSequenceRecord
  /** 必須依清單順序 */
  ordered?: boolean
  /** 同一個條碼可以掃多次 */
  allowDuplicate?: boolean
  /** 整頁監聽掃描槍 */
  listen?: boolean
  /** 顯示手動輸入 */
  manual?: boolean
  /** 顯示已掃到的條碼 */
  showCodes?: boolean
  /** 報讀結果 */
  announce?: boolean
  /** 提示音 */
  sound?: boolean
  /** 全部完成後多久自動重新開始（毫秒，0 不自動） */
  autoRestart?: number
  /** 標題（例如工單號） */
  label?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptScanSequenceProps>(), {
  modelValue: undefined,
  ordered: true,
  allowDuplicate: false,
  listen: true,
  manual: true,
  showCodes: true,
  announce: true,
  sound: false,
  autoRestart: 0,
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: ScanSequenceRecord): void
  /** 掃描正確 */
  (e: 'scan', item: ScanSequenceItem, code: string): void
  /** 掃描被擋下 */
  (e: 'reject', code: string, reason: ScanSequenceRejectReason, expected: ScanSequenceItem | null): void
  /** 全部完成 */
  (e: 'complete', record: ScanSequenceRecord): void
  (e: 'restart'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.scanSequence)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const copy = (r: ScanSequenceRecord | undefined): ScanSequenceRecord =>
  Object.fromEntries(Object.entries(r ?? {}).map(([k, v]) => [k, [...v]]))

const record = ref<ScanSequenceRecord>(copy(props.modelValue))
watch(
  () => props.modelValue,
  (v) => {
    if (v && v !== record.value) record.value = copy(v)
  },
)

const error = ref<string | null>(null)
const manualCode = ref('')

const progress = computed(() => scanSequenceProgress(props.items, record.value))
const expected = computed(() => nextScanItem(props.items, record.value))
const complete = computed(() => props.items.length > 0 && expected.value === null)
const remaining = computed(() => props.items.filter((item) => !isScanItemDone(record.value, item)).length)

const need = (item: ScanSequenceItem): number => Math.max(1, Math.floor(item.qty ?? 1))
const count = (item: ScanSequenceItem): number => scannedCount(record.value, item)
const isCurrent = (item: ScanSequenceItem): boolean => props.ordered && expected.value?.key === item.key
const stepState = (item: ScanSequenceItem): 'done' | 'current' | 'pending' =>
  isScanItemDone(record.value, item) ? 'done' : isCurrent(item) ? 'current' : 'pending'
const stepStateText = (item: ScanSequenceItem): string => {
  const s = stepState(item)
  const base = s === 'done' ? t.value.stepDone : s === 'current' ? t.value.stepCurrent : t.value.stepPending
  return need(item) > 1 && s !== 'done' ? `${base} ${t.value.qty(count(item), need(item))}` : base
}
const stepClass = (item: ScanSequenceItem): string => {
  const s = stepState(item)
  if (s === 'done') return 'border-success-subtle-border bg-success-subtle'
  if (s === 'current') return error.value ? 'border-danger-subtle-border bg-surface-primary ring-2 ring-danger-subtle-border' : 'border-stroke-focus bg-surface-primary ring-2 ring-stroke-focus/30'
  return 'border-stroke-light bg-surface-primary'
}
const badgeClass = (item: ScanSequenceItem): string => {
  const s = stepState(item)
  if (s === 'done') return 'bg-success-solid text-white'
  if (s === 'current') return 'bg-accent-solid text-white'
  return 'bg-surface-tertiary text-content-secondary'
}

let restartTimer: ReturnType<typeof setTimeout> | undefined

function messageFor(reason: ScanSequenceRejectReason, code: string, item: ScanSequenceItem | null, exp: ScanSequenceItem | null): string {
  if (reason === 'unknown') return t.value.unknown(code)
  if (reason === 'duplicate') return t.value.duplicate(code)
  if (reason === 'done') return t.value.done(item?.label ?? code)
  return t.value.order(code, exp?.label ?? '')
}

/** 處理一筆掃描；正確回傳 true */
function scan(rawCode: string): boolean {
  const code = String(rawCode ?? '').trim()
  if (!code || props.disabled || complete.value) return false
  const result = applyScan(props.items, record.value, code, { ordered: props.ordered, allowDuplicate: props.allowDuplicate })
  if (!result.ok) {
    error.value = messageFor(result.reason, code, result.item, result.expected)
    beep.play('ng')
    if (props.announce) speak(error.value, { politeness: 'assertive' })
    emit('reject', code, result.reason, result.expected)
    return false
  }
  error.value = null
  record.value = result.record
  emit('update:modelValue', copy(result.record))
  emit('scan', result.item, code)
  const p = scanSequenceProgress(props.items, result.record)
  if (result.complete) {
    beep.play('done')
    if (props.announce) speak(`${t.value.accepted(result.item.label, p.done, p.total)}, ${t.value.complete}`)
    emit('complete', copy(result.record))
    const ms = Math.max(0, props.autoRestart)
    if (ms) restartTimer = setTimeout(restart, ms)
  } else {
    beep.play('ok')
    const next = nextScanItem(props.items, result.record)
    const tail = props.ordered && next && next.key !== result.item.key ? `, ${t.value.prompt(next.label)}` : ''
    if (props.announce) speak(`${t.value.accepted(result.item.label, p.done, p.total)}${tail}`)
  }
  return true
}

function restart(): void {
  clearTimeout(restartTimer)
  restartTimer = undefined
  record.value = {}
  error.value = null
  manualCode.value = ''
  emit('update:modelValue', {})
  emit('restart')
}

function submitManual(): void {
  const code = manualCode.value
  if (!code.trim()) return
  scan(code)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => clearTimeout(restartTimer))

defineExpose({ scan, restart, record })
</script>
