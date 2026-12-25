<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" :data-state="result?.status ?? 'idle'" data-chpt-fifo-check>
    <!-- 建議 -->
    <div class="flex items-start gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3" data-fifo-next>
      <ChptIcon :size="28" color="accent" class="shrink-0">inventory_2</ChptIcon>
      <div class="min-w-0">
        <div class="text-xs text-content-secondary">{{ rule === 'fefo' ? t.nextFefo : t.nextFifo }}</div>
        <template v-if="queue[0]">
          <div class="flex flex-wrap items-baseline gap-x-2">
            <span class="font-mono text-lg font-bold text-content-primary" data-fifo-next-id>{{ queue[0].lotId }}</span>
            <span v-if="queue[0].location" class="text-sm text-content-secondary">{{ t.location(queue[0].location) }}</span>
          </div>
          <div class="text-xs text-content-secondary">{{ lotMeta(queue[0]) }}</div>
        </template>
        <div v-else class="text-sm text-content-secondary">{{ t.noneAvailable }}</div>
      </div>
    </div>

    <!-- 結果 -->
    <div
      v-if="result"
      class="flex flex-col gap-2 rounded-lg border-2 p-3"
      :class="resultBox"
      role="status"
      data-fifo-result
    >
      <div class="flex items-start gap-2">
        <ChptIcon :size="24" color="current" class="shrink-0">{{ result.status === 'ok' ? 'check_circle' : result.status === 'skip' ? 'warning' : 'block' }}</ChptIcon>
        <div class="min-w-0">
          <div class="text-base font-bold" data-fifo-message>{{ message }}</div>
          <div v-if="result.lot" class="text-xs opacity-80">{{ lotMeta(result.lot) }}</div>
        </div>
      </div>
      <ul v-if="result.status === 'skip'" class="flex flex-col gap-1 text-sm" data-fifo-older>
        <li v-for="lot in result.older.slice(0, 3)" :key="lot.lotId" class="flex flex-wrap gap-x-2">
          <span class="font-mono font-medium">{{ lot.lotId }}</span>
          <span v-if="lot.location">{{ t.location(lot.location) }}</span>
          <span class="opacity-80">{{ lotMeta(lot) }}</span>
        </li>
        <li v-if="result.older.length > 3" class="opacity-80">{{ t.more(result.older.length - 3) }}</li>
      </ul>
      <form v-if="result.status === 'skip' && allowOverride && !disabled" class="flex flex-wrap items-end gap-2" data-fifo-override @submit.prevent="override">
        <div class="min-w-0 flex-1 basis-48">
          <ChptSelect
            v-if="overrideReasons.length"
            v-model="reason"
            :options="overrideReasons.map((r) => ({ label: r, value: r }))"
            size="sm"
            full-width
            :label="t.reason"
            :placeholder="t.reasonPlaceholder"
          />
          <ChptInput v-else v-model="reason" size="sm" full-width :label="t.reason" :placeholder="t.reasonPlaceholder" />
        </div>
        <ChptButton size="sm" color="warning" type="submit" icon="gpp_maybe" :disabled="!reason.trim()" data-fifo-override-submit>{{ t.override }}</ChptButton>
      </form>
    </div>

    <!-- 手動輸入 -->
    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-fifo-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.check }}</ChptButton>
    </form>

    <!-- 可用清單 -->
    <div v-if="showQueue && queue.length" class="flex flex-col gap-1">
      <div class="text-xs text-content-secondary">{{ t.queueLabel(queue.length) }}</div>
      <ol class="flex flex-col divide-y divide-stroke-light rounded-lg border border-stroke-light" data-fifo-queue>
        <li
          v-for="(lot, i) in queue.slice(0, maxQueue)"
          :key="lot.lotId"
          class="grid grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-x-2 px-3 py-1.5 text-sm"
          :class="result?.lot?.lotId === lot.lotId ? 'bg-primary/10' : ''"
          :data-fifo-lot="lot.lotId"
        >
          <span class="tabular-nums text-content-tertiary">{{ i + 1 }}</span>
          <span class="min-w-0">
            <span class="font-mono font-medium text-content-primary">{{ lot.lotId }}</span>
            <span class="block truncate text-xs text-content-secondary">{{ lotMeta(lot) }}</span>
          </span>
          <span class="text-right text-xs text-content-secondary">{{ lot.location }}</span>
        </li>
      </ol>
      <div v-if="queue.length > maxQueue" class="text-xs text-content-secondary">{{ t.more(queue.length - maxQueue) }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { toTime } from '../shared/time'
import { checkFifo, fifoQueue, type FifoLot, type FifoResult, type FifoRule } from '../shared/fifo'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptFifoCheck（CHPT 主題） - 先進先出檢查
 *
 * 發料、上料、出貨時掃描批號，檢查是不是該先用的那一批：
 * - `rule="fifo"` 依入庫日期、`"fefo"` 依有效期限（先到期先出）；`tolerance-days` 天內算同一梯
 * - 上方顯示建議先用的批與儲位，下方列出可用批的順序
 * - 掃到較新的批：警示並列出應先用的批；`allow-override` 時填原因可強制使用（送出 `override`，留下紀錄）
 * - 過期、品質凍結、沒有數量、不在清單的批直接擋下
 * - 整頁監聽掃描槍（`listen`），也可以手動輸入（`manual`）
 */

interface ChptFifoCheckProps {
  /** 這個料號的庫存批 */
  lots: FifoLot[]
  /** fifo 依日期、fefo 依有效期限 */
  rule?: FifoRule
  /** 和最早那批相差幾天內都算同一梯 */
  toleranceDays?: number
  /** 跳批時可以填原因強制使用 */
  allowOverride?: boolean
  /** 強制使用的原因選項；空陣列為自由輸入 */
  overrideReasons?: string[]
  /** 顯示可用批的順序 */
  showQueue?: boolean
  /** 順序最多顯示幾批 */
  maxQueue?: number
  /** 整頁監聽掃描槍 */
  listen?: boolean
  /** 顯示手動輸入 */
  manual?: boolean
  /** 提示音 */
  sound?: boolean
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptFifoCheckProps>(), {
  rule: 'fifo',
  toleranceDays: 0,
  allowOverride: true,
  overrideReasons: () => [],
  showQueue: true,
  maxQueue: 5,
  listen: true,
  manual: true,
  sound: true,
  disabled: false,
})

const emit = defineEmits<{
  /** 這一批可以用 */
  (e: 'accept', lot: FifoLot, result: FifoResult): void
  /** 跳過較早的批（還沒強制使用） */
  (e: 'skip', lot: FifoLot, result: FifoResult): void
  /** 填原因強制使用較新的批 */
  (e: 'override', lot: FifoLot, reason: string, result: FifoResult): void
  /** 過期、凍結、沒有數量或不在清單 */
  (e: 'reject', code: string, result: FifoResult): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.fifoCheck)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(() => (now.value = Date.now()), 60_000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
})

const queue = computed(() => fifoQueue(props.lots, props.rule, now.value))
const result = ref<FifoResult | null>(null)
const scanned = ref('')
const reason = ref('')
const manualCode = ref('')

const dtf = computed(() => new Intl.DateTimeFormat(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' }))
const day = (v: FifoLot['date'] | null | undefined): string => {
  const ms = toTime(v ?? null)
  return ms === null ? '' : dtf.value.format(ms)
}
const nf = new Intl.NumberFormat()
function lotMeta(lot: FifoLot): string {
  const parts = [t.value.date(day(lot.date))]
  if (lot.expiry) parts.push(t.value.expiry(day(lot.expiry)))
  parts.push(`${nf.format(lot.qty)}${lot.unit ? ` ${lot.unit}` : ''}`)
  return parts.join(' \u00b7 ')
}

const message = computed(() => {
  const r = result.value
  if (!r) return ''
  const id = r.lot?.lotId ?? scanned.value
  switch (r.status) {
    case 'ok':
      return t.value.ok(id)
    case 'skip':
      return t.value.skip(id, r.older[0]?.lotId ?? '', r.older.length)
    case 'expired':
      return t.value.expired(id)
    case 'hold':
      return t.value.hold(id)
    case 'empty':
      return t.value.empty(id)
    default:
      return t.value.unknown(id)
  }
})
const resultBox = computed(() => {
  const s = result.value?.status
  if (s === 'ok') return 'border-success-subtle-border bg-success-subtle text-success-on-subtle'
  if (s === 'skip') return 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle'
  return 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle'
})

/** 檢查一個批號（掃描、手動或程式呼叫） */
function check(code: string): FifoResult | null {
  const c = String(code ?? '').trim()
  if (!c || props.disabled) return null
  now.value = Date.now()
  const r = checkFifo(props.lots, c, { rule: props.rule, toleranceDays: props.toleranceDays, now: now.value })
  result.value = r
  scanned.value = c
  reason.value = ''
  if (r.status === 'ok' && r.lot) {
    beep.play('ok')
    speak(message.value)
    emit('accept', r.lot, r)
  } else if (r.status === 'skip' && r.lot) {
    beep.play('warn')
    speak(message.value, { politeness: 'assertive' })
    emit('skip', r.lot, r)
  } else {
    beep.play('ng')
    speak(message.value, { politeness: 'assertive' })
    emit('reject', c, r)
  }
  return r
}

function override(): void {
  const r = result.value
  const why = reason.value.trim()
  if (!r || r.status !== 'skip' || !r.lot || !why || !props.allowOverride) return
  emit('override', r.lot, why, r)
  beep.play('tap')
  speak(t.value.overridden(r.lot.lotId))
  result.value = { ...r, status: 'ok', older: [] }
  reason.value = ''
}

function submitManual(): void {
  if (check(manualCode.value)) manualCode.value = ''
}

/** 清掉結果 */
function reset(): void {
  result.value = null
  scanned.value = ''
  reason.value = ''
}

useScanListener({
  onScan: (code) => void check(code),
  enabled: () => props.listen && !props.disabled,
})

defineExpose({ check, reset, queue })
</script>
