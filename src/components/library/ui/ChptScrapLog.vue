<template>
  <div class="flex flex-col gap-3" data-chpt-scrap-log :data-phase="pending ? 'entry' : 'scan'">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm font-medium text-content-primary" data-scrap-summary>{{ t.summary(totals.count, money(totals.cost)) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-scrap-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-scrap-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'warning' ? 'warning' : tone === 'success' ? 'check_circle' : pending ? 'delete_sweep' : 'qr_code_scanner' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <form v-if="pending && !disabled" class="flex flex-col gap-3" @submit.prevent="submit()">
        <div class="flex flex-wrap items-end gap-x-3 gap-y-2">
          <div class="w-44 max-w-full">
            <ChptInputNumber v-model="qtyInput" :min="0" :unit="pending.unit" :label="t.qty" size="sm" full-width data-scrap-qty />
          </div>
          <div v-if="stations.length" class="w-44 max-w-full">
            <ChptSelect :model-value="stationValue" :options="stations" :label="t.station" size="sm" full-width data-scrap-station @update:model-value="setStation" />
          </div>
          <span class="text-sm text-content-secondary" data-scrap-unit-cost>{{ t.unitCost(money(pending.unitCost)) }}</span>
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-sm text-content-secondary">{{ t.reason }}</span>
          <div class="flex flex-wrap gap-2" role="group" :aria-label="t.reason" data-scrap-reasons>
            <ChptButton
              v-for="r in reasons"
              :key="r.code"
              size="sm"
              :is-outline="reasonInput !== r.code"
              color="primary"
              :aria-pressed="reasonInput === r.code"
              :data-scrap-reason="r.code"
              @click="reasonInput = r.code"
            >{{ r.label }}</ChptButton>
          </div>
        </div>
        <ChptInput v-model="remark" size="sm" full-width :placeholder="t.remark" :aria-label="t.remark" data-scrap-remark />
        <p v-if="previewCost !== null" class="text-sm" :class="approvalNeeded ? 'font-medium text-warning-on-subtle' : 'text-content-primary'" data-scrap-preview>
          {{ t.cost(money(previewCost)) }}<template v-if="approvalNeeded"> · {{ t.needApprovalHint(money(approvalThreshold)) }}</template>
        </p>
        <ChptInput v-if="approvalNeeded" v-model="approver" code size="sm" full-width prefix-icon="badge" :placeholder="t.approver" :aria-label="t.approver" data-scrap-approver />
        <div class="flex flex-wrap gap-2">
          <ChptButton type="submit" size="sm" color="primary" icon="check" :disabled="!canSubmit" data-scrap-submit>{{ t.submit }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-scrap-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
        </div>
      </form>
    </div>

    <form v-if="manual && !disabled && !pending" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-scrap-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.start }}</ChptButton>
    </form>

    <div v-if="totals.byReason.length" class="flex flex-col gap-1.5 rounded-lg border border-stroke-light bg-surface-primary p-3" data-scrap-pareto>
      <span class="text-sm font-medium text-content-primary">{{ t.pareto }}</span>
      <div v-for="row in totals.byReason" :key="row.reason" class="flex flex-col gap-0.5" :data-scrap-pareto-row="row.reason">
        <div class="flex flex-wrap items-baseline justify-between gap-x-2 text-xs">
          <span class="font-medium text-content-primary">{{ reasonLabel(row.reason) }}</span>
          <span class="tabular-nums text-content-secondary">{{ money(row.cost) }} · {{ row.pct }}%</span>
        </div>
        <div class="h-2 overflow-hidden rounded bg-surface-tertiary" aria-hidden="true">
          <div class="h-full rounded bg-accent-solid" :style="{ width: `${row.pct}%` }" />
        </div>
      </div>
    </div>

    <ul v-if="recent.length" class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.list" data-scrap-list>
      <li v-for="e in recent" :key="e.id" class="flex flex-wrap items-start gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 last:border-b-0" :data-scrap-entry="e.id">
        <span class="min-w-[10rem] flex-1">
          <span class="block break-words font-medium text-content-primary">{{ partName(e.part) }} × {{ e.qty }}</span>
          <span class="block break-words text-xs text-content-secondary">{{ e.id }} · {{ reasonLabel(e.reason) }}<template v-if="e.station"> · {{ e.station }}</template> · {{ clock(e.at) }}<template v-if="e.by"> · {{ e.by }}</template></span>
          <span v-if="e.remark" class="block break-words text-xs text-content-secondary">{{ e.remark }}</span>
          <span v-if="e.approvedBy" class="block break-words text-xs font-medium text-warning-on-subtle" :data-scrap-approved-of="e.id">{{ t.approvedBy(e.approvedBy) }}</span>
        </span>
        <span class="ml-auto text-right text-sm font-medium tabular-nums text-content-primary" :data-scrap-cost-of="e.id">{{ money(e.cost) }}</span>
      </li>
    </ul>

    <div v-if="list.length && !disabled" class="flex flex-wrap gap-2">
      <ChptButton is-outline color="secondary" icon="undo" data-scrap-undo @click="undo()">{{ t.undo }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptScrapLog - 報廢登錄
 *
 * 掃料號後填數量、選原因（可選站別、寫備註），依單位成本算出報廢金額；
 * 金額達 approvalThreshold 要輸入主管工號核准。下方依原因列出金額柏拉圖與最近的報廢單。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkScrapEntry,
  findScrapPart,
  formatScrapMoney,
  needsScrapApproval,
  nextScrapId,
  scrapCost,
  scrapTotals,
  type ScrapEntry,
  type ScrapPart,
  type ScrapReason,
  type ScrapRejectKind,
} from '../shared/scrapLog'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 報廢紀錄（v-model） */
    modelValue: ScrapEntry[]
    /** 料號與單位成本 */
    parts: ScrapPart[]
    /** 報廢原因 */
    reasons: ScrapReason[]
    /** 站別選項 */
    stations?: string[]
    /** 目前站別（v-model:station） */
    station?: string
    /** 金額達這個數字要主管核准（0 表示不用） */
    approvalThreshold?: number
    /** 可以核准的工號；空陣列表示任何工號都可以 */
    approvers?: string[]
    /** 金額前綴，例如 NT$ */
    currency?: string
    /** 登錄人 */
    operator?: string
    /** 清單顯示最近幾筆 */
    recentCount?: number
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    stations: () => [],
    station: '',
    approvalThreshold: 0,
    approvers: () => [],
    currency: '$',
    operator: '',
    recentCount: 8,
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', entries: ScrapEntry[]): void
  (e: 'update:station', station: string): void
  /** 登錄一筆報廢 */
  (e: 'scrap', entry: ScrapEntry): void
  /** 撤銷最後一筆 */
  (e: 'undo', entry: ScrapEntry): void
  /** 被擋下 */
  (e: 'reject', kind: ScrapRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.scrapLog)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ScrapEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: ScrapEntry[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const localStation = ref(props.station)
watch(
  () => props.station,
  (v) => (localStation.value = v),
)
const stationValue = computed(() => localStation.value || props.stations[0] || '')
function setStation(v: unknown): void {
  if (typeof v !== 'string') return
  localStation.value = v
  emit('update:station', v)
}

const totals = computed(() => scrapTotals(list.value))
const recent = computed(() => [...list.value].slice(-props.recentCount).reverse())
const money = (n: number) => `${props.currency}${formatScrapMoney(n)}`
const reasonLabel = (code: string) => props.reasons.find((r) => r.code === code)?.label ?? code
const partName = (id: string) => findScrapPart(props.parts, id)?.name ?? id
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const pending = useHeldItem(() => props.parts, (p) => p.id)
const qtyInput = ref<number | null>(null)
const reasonInput = ref('')
const remark = ref('')
const approver = ref('')
const previewCost = computed(() => (pending.value && qtyInput.value !== null && qtyInput.value > 0 ? scrapCost(pending.value, qtyInput.value) : null))
const approvalNeeded = computed(() => previewCost.value !== null && needsScrapApproval(previewCost.value, props.approvalThreshold))
const canSubmit = computed(() => previewCost.value !== null && !!reasonInput.value && (!approvalNeeded.value || !!approver.value.trim()))

const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

type Tone = 'danger' | 'warning' | 'success'
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: Tone): void {
  flash.value = { text, tone }
  speak(text, tone === 'success' ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
const tone = computed<keyof typeof TONE>(() => {
  if (flash.value) return flash.value.tone
  return pending.value ? 'info' : 'neutral'
})
const prompt = computed(() => (pending.value ? t.value.enter(pending.value.name, pending.value.id) : t.value.scan))

function reject(kind: ScrapRejectKind, code: string): null {
  beep.play('ng')
  const text =
    kind === 'unknownPart' ? t.value.unknownPart(code)
    : kind === 'noQty' ? t.value.noQty
    : kind === 'noReason' ? t.value.noReason
    : kind === 'needApproval' ? t.value.needApproval(money(props.approvalThreshold))
    : t.value.notApprover(approver.value.trim())
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

function reset(): void {
  pending.value = null
  qtyInput.value = null
  reasonInput.value = ''
  remark.value = ''
  approver.value = ''
}

/** 掃料號開始登錄 */
function scan(raw: string): ScrapPart | null {
  const code = raw.trim()
  if (!code || props.disabled || pending.value) return null
  const part = findScrapPart(props.parts, code)
  if (!part) return reject('unknownPart', code)
  reset()
  pending.value = part
  flash.value = null
  beep.play('ok')
  speak(t.value.enter(part.name, part.id))
  return part
}

/** 送出；可由程式帶入數量、原因、核准人、備註 */
function submit(values?: { qty?: number; reason?: string; approver?: string; remark?: string }): ScrapEntry | null {
  const part = pending.value
  if (!part || props.disabled) return null
  if (values?.qty !== undefined) qtyInput.value = values.qty
  if (values?.reason !== undefined) reasonInput.value = values.reason
  if (values?.approver !== undefined) approver.value = values.approver
  if (values?.remark !== undefined) remark.value = values.remark
  const kind = checkScrapEntry(
    props.parts,
    props.reasons,
    { part: part.id, qty: qtyInput.value, reason: reasonInput.value },
    { threshold: props.approvalThreshold, approver: approver.value, approvers: props.approvers },
  )
  if (kind) return reject(kind, part.id)
  const at = Date.now()
  const qty = qtyInput.value as number
  const cost = scrapCost(part, qty)
  const note = remark.value.trim()
  const who = approver.value.trim()
  const entry: ScrapEntry = {
    id: nextScrapId(list.value, at),
    at,
    part: part.id,
    qty,
    reason: reasonInput.value,
    cost,
    ...(stationValue.value ? { station: stationValue.value } : {}),
    ...(note ? { remark: note } : {}),
    ...(props.operator ? { by: props.operator } : {}),
    ...(needsScrapApproval(cost, props.approvalThreshold) ? { approvedBy: who } : {}),
  }
  commit([...list.value, entry])
  reset()
  emit('scrap', entry)
  beep.play('ok')
  show(t.value.recorded(entry.id, money(cost)), 'success')
  return entry
}

/** 取消目前這筆 */
function cancel(): void {
  reset()
  flash.value = null
}

/** 撤銷最後一筆 */
function undo(): ScrapEntry | null {
  if (props.disabled) return null
  const last = list.value[list.value.length - 1]
  if (!last) return null
  commit(list.value.slice(0, -1))
  emit('undo', last)
  show(t.value.undone(last.id), 'success')
  return last
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled && !pending.value,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, submit, cancel, undo, totals })
</script>
