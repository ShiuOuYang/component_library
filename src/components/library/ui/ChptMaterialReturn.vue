<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-material-return :data-phase="phase">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-stroke-light bg-surface-primary px-4 py-3">
      <span class="flex items-center gap-2 font-semibold text-content-primary">
        <ChptIcon :size="24" color="accent">assignment_return</ChptIcon>
        {{ title || t.region }}
      </span>
      <span class="text-sm text-content-secondary" data-return-summary>{{ t.summary(summary.count, summary.quarantine) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border-2 p-4" :class="phase === 'form' ? 'border-stroke-focus bg-surface-primary' : phase === 'done' ? 'border-success-subtle-border bg-success-subtle' : 'border-dashed border-stroke-default bg-surface-primary'" role="status" data-return-panel>
      <p v-if="phase === 'idle' || phase === 'looking'" class="flex items-center gap-2 text-lg font-medium text-content-secondary">
        <ChptIcon :size="28" color="current">{{ phase === 'looking' ? 'hourglass_top' : 'qr_code_scanner' }}</ChptIcon>
        {{ phase === 'looking' ? t.looking : t.idle }}
      </p>

      <template v-if="phase === 'form' && item">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span class="break-all text-xl font-bold text-content-primary" data-return-item>{{ item.name || item.part }}</span>
          <span class="break-all font-mono text-sm text-content-secondary">{{ item.id }}</span>
        </div>
        <p class="flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-content-secondary">
          <span v-if="item.name" class="font-mono">{{ item.part }}</span>
          <span v-if="item.lot">{{ t.lot(item.lot) }}</span>
          <span data-return-issued>{{ t.issued(fmt(item.issuedQty), item.unit ?? '') }}</span>
        </p>

        <div class="flex flex-wrap items-end gap-2">
          <div class="w-44">
            <ChptInputNumber v-model="qty" :label="t.qtyLabel" :min="0" :max="item.issuedQty" :unit="item.unit ?? ''" :disabled="disabled" :invalid="!!qtyError && qty !== null" full-width data-return-qty />
          </div>
          <ChptButton size="sm" is-outline color="secondary" :disabled="disabled" data-return-all @click="qty = item.issuedQty">{{ t.all }}</ChptButton>
        </div>
        <p v-if="qtyError && qty !== null" class="text-sm text-danger" data-return-qty-error>{{ qtyErrorText }}</p>
        <p v-else-if="qty !== null" class="text-sm text-content-secondary" data-return-used>{{ t.used(fmt(item.issuedQty - qty), item.unit ?? '') }}</p>

        <div class="flex flex-col gap-1.5">
          <span class="text-sm font-medium text-content-primary">{{ t.reason }}</span>
          <div class="flex flex-wrap gap-2" role="radiogroup" :aria-label="t.reason" data-return-reasons>
            <button
              v-for="r in reasonOptions"
              :key="r.id"
              type="button"
              role="radio"
              :aria-checked="reason === r.id"
              class="rounded-full border px-3 py-1 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-50 aria-disabled:opacity-50"
              :class="reason === r.id ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-default bg-surface-primary text-content-primary hover:bg-surface-secondary'"
              v-disabled="disabled"
              :data-return-reason="r.id"
              @click="reason = r.id"
            >{{ r.label }}</button>
          </div>
        </div>
        <ChptInput v-if="selectedReason?.needsNote" v-model="note" size="sm" full-width :placeholder="t.notePlaceholder" :aria-label="t.note" :disabled="disabled" data-return-note />
        <p v-if="selectedReason" class="flex items-center gap-1.5 text-sm font-medium" :class="selectedReason.quarantine ? 'text-warning-on-subtle' : 'text-content-secondary'" data-return-destination>
          <ChptIcon :size="18" :color="selectedReason.quarantine ? 'warning' : 'content-tertiary'">{{ selectedReason.quarantine ? 'gpp_maybe' : 'warehouse' }}</ChptIcon>
          {{ selectedReason.quarantine ? t.toQuarantine : t.toStock }}
        </p>

        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <ChptButton color="primary" icon="check" :disabled="!canSubmit" data-return-confirm @click="submit()">{{ t.confirm }}</ChptButton>
          <ChptButton is-outline color="secondary" icon="close" data-return-cancel @click="cancel">{{ t.cancel }}</ChptButton>
        </div>
      </template>

      <template v-if="phase === 'done' && last">
        <p class="flex items-center gap-2 text-lg font-bold text-success" data-return-done>
          <ChptIcon :size="28" color="success">check_circle</ChptIcon>
          {{ t.done(last.item, fmt(last.returnQty), last.unit ?? '') }}
        </p>
        <p class="text-sm text-content-secondary">{{ last.destination === 'quarantine' ? t.toQuarantine : t.toStock }} · {{ t.used(fmt(last.usedQty), last.unit ?? '') }}</p>
        <p class="text-sm text-content-secondary">{{ t.next }}</p>
      </template>

      <p v-if="flash" class="flex items-center gap-1.5 text-sm font-medium text-danger" data-return-message>
        <ChptIcon :size="18" color="danger">error</ChptIcon>
        {{ flash }}
      </p>
    </div>

    <form v-if="manual && !disabled && phase !== 'form'" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-return-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="showList" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.listTitle" data-return-list>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.listTitle }}</h4>
      <ul v-if="recent.length" class="divide-y divide-stroke-light text-sm">
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-2" :data-return-row="r.item" :data-destination="r.destination">
          <span class="font-mono text-xs text-content-tertiary">{{ time(r.at) }}</span>
          <span class="mr-auto min-w-0 break-all font-mono text-content-primary">{{ r.item }}</span>
          <span class="text-content-secondary">{{ reasonLabel(r.reason) }}</span>
          <span class="whitespace-nowrap font-medium tabular-nums" :class="r.destination === 'quarantine' ? 'text-warning-on-subtle' : 'text-content-primary'">{{ fmt(r.returnQty) }} {{ r.unit ?? '' }}</span>
        </li>
      </ul>
      <p v-else class="px-3 py-2 text-sm text-content-tertiary">{{ t.listEmpty }}</p>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptMaterialReturn - 退料
 *
 * 掃料捲或包裝標籤 → 輸入剩餘數量 → 選退料原因 → 確認。
 * 不良等原因退到隔離區，其他退回庫存；同一捲料不能重複退料。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { parseReelLabel } from '../shared/reelSplice'
import { checkReturnQty, findReturn, summarizeReturns, type MaterialItem, type MaterialReturn, type ReturnReason } from '../shared/materialReturn'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 退料紀錄（v-model） */
    modelValue: MaterialReturn[]
    /** 依條碼查料捲；回傳 null 為查無。沒給時解析標籤 `料捲|料號|批號|數量`（數量為發料數量） */
    lookup?: (code: string) => MaterialItem | null | undefined | Promise<MaterialItem | null | undefined>
    /** 退料原因；沒給時用預設（剩料、不良、錯料、工單結案） */
    reasons?: ReturnReason[]
    /** 標題 */
    title?: string
    /** 作業員（記在紀錄裡） */
    operator?: string
    /** 顯示今天的退料清單 */
    showList?: boolean
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    lookup: undefined,
    reasons: undefined,
    title: '',
    operator: '',
    showList: true,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: MaterialReturn[]): void
  /** 退料完成 */
  (e: 'return', record: MaterialReturn, item: MaterialItem): void
  /** 被擋下：查無此料、已經退過 */
  (e: 'reject', kind: 'unknown' | 'returned', code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.materialReturn)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<MaterialReturn[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

type Phase = 'idle' | 'looking' | 'form' | 'done'
const phase = ref<Phase>('idle')
const item = shallowRef<MaterialItem | null>(null)
const qty = ref<number | null>(null)
const reason = ref('')
const note = ref('')
const last = shallowRef<MaterialReturn | null>(null)

const reasonOptions = computed<ReturnReason[]>(
  () =>
    props.reasons ?? [
      { id: 'excess', label: t.value.reasonExcess },
      { id: 'defective', label: t.value.reasonDefective, quarantine: true, needsNote: true },
      { id: 'wrong', label: t.value.reasonWrong, quarantine: true },
      { id: 'closed', label: t.value.reasonClosed },
    ],
)
const selectedReason = computed(() => reasonOptions.value.find((r) => r.id === reason.value) ?? null)
function reasonLabel(id: string): string {
  return reasonOptions.value.find((r) => r.id === id)?.label ?? id
}

const qtyError = computed(() => (item.value ? checkReturnQty(item.value.issuedQty, qty.value ?? NaN) : 'invalid'))
const qtyErrorText = computed(() => {
  if (qtyError.value === 'zero') return t.value.qtyZero
  if (qtyError.value === 'over') return t.value.qtyOver(fmt(item.value?.issuedQty ?? 0))
  return t.value.qtyInvalid
})
const canSubmit = computed(() => !qtyError.value && !!selectedReason.value && (!selectedReason.value.needsNote || !!note.value.trim()))

const startOfToday = () => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
const summary = computed(() => summarizeReturns(list.value, startOfToday()))
const recent = computed(() => {
  const since = startOfToday()
  return list.value.filter((r) => r.at >= since).sort((a, b) => b.at - a.at)
})

const fmt = (n: number) => String(Math.round(n * 1000) / 1000)
const pad = (n: number) => String(n).padStart(2, '0')
function time(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const flash = ref('')
function fail(text: string): void {
  flash.value = text
  beep.play('ng')
  speak(text, { politeness: 'assertive' })
}

function parseItem(code: string): MaterialItem | null {
  const label = parseReelLabel(code)
  if (!label || label.qty === undefined) return null
  return { id: label.reel, part: label.part, issuedQty: label.qty, ...(label.lot ? { lot: label.lot } : {}) }
}

let token = 0
/** 掃描料捲標籤 */
async function scan(raw: string): Promise<void> {
  const code = raw.trim()
  if (!code || props.disabled || phase.value === 'form') return
  const my = ++token
  flash.value = ''
  let found: MaterialItem | null
  if (props.lookup) {
    phase.value = 'looking'
    try {
      found = (await props.lookup(code)) ?? null
    } catch {
      found = null
    }
    if (my !== token) return
  } else found = parseItem(code)
  if (!found) {
    phase.value = 'idle'
    fail(t.value.unknown(code))
    emit('reject', 'unknown', code)
    return
  }
  const prev = findReturn(list.value, found.id)
  if (prev) {
    phase.value = 'idle'
    fail(t.value.alreadyReturned(prev.item, time(prev.at)))
    emit('reject', 'returned', code)
    return
  }
  item.value = found
  qty.value = null
  reason.value = ''
  note.value = ''
  phase.value = 'form'
  beep.play('tap')
  speak(`${found.name || found.part}: ${t.value.qtyLabel}`)
}

let seq = 0
/** 確認退料；可以直接帶入數量、原因與備註 */
function submit(input: { qty?: number; reason?: string; note?: string } = {}): MaterialReturn | null {
  if (props.disabled || phase.value !== 'form' || !item.value) return null
  if (input.qty !== undefined) qty.value = input.qty
  if (input.reason !== undefined) reason.value = input.reason
  if (input.note !== undefined) note.value = input.note
  if (!canSubmit.value) return null
  const it = item.value
  const r = selectedReason.value!
  const returnQty = qty.value!
  const at = Date.now()
  seq += 1
  const rec: MaterialReturn = {
    id: `${it.id}-${at}-${seq}`,
    item: it.id,
    part: it.part,
    ...(it.lot ? { lot: it.lot } : {}),
    issuedQty: it.issuedQty,
    returnQty,
    usedQty: Math.round((it.issuedQty - returnQty) * 1000) / 1000,
    ...(it.unit ? { unit: it.unit } : {}),
    reason: r.id,
    destination: r.quarantine ? 'quarantine' : 'stock',
    ...(note.value.trim() ? { note: note.value.trim() } : {}),
    at,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('return', rec, it)
  last.value = rec
  item.value = null
  phase.value = 'done'
  beep.play('ok')
  speak(t.value.done(rec.item, fmt(rec.returnQty), rec.unit ?? ''))
  return rec
}

function cancel(): void {
  token++
  item.value = null
  phase.value = 'idle'
}

const manualCode = ref('')
function submitManual(): void {
  void scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  token++
})

defineExpose({ scan, submit, cancel, item, phase })
</script>
