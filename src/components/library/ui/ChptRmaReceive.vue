<template>
  <div class="flex flex-col gap-3" data-chpt-rma-receive :data-phase="phase" :data-complete="progress.complete || undefined">
    <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-rma-summary>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
        <span class="break-all font-mono text-sm text-content-secondary" data-rma-no>{{ order.rma }}</span>
        <span v-if="order.customer" class="break-words text-sm text-content-secondary">{{ order.customer }}</span>
        <span class="text-sm font-medium tabular-nums text-content-primary" data-rma-count>{{ t.count(progress.received, progress.expected) }}</span>
        <span v-if="progress.unexpected" class="text-sm font-medium text-warning-on-subtle" data-rma-unexpected-count>{{ t.unexpectedCount(progress.unexpected) }}</span>
      </div>
      <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" role="progressbar" :aria-valuenow="progress.received" aria-valuemin="0" :aria-valuemax="progress.expected" :aria-label="t.progressLabel">
        <div class="h-full rounded-full transition-all" :class="progress.complete ? 'bg-success-solid' : 'bg-accent-solid'" :style="{ width: `${progress.expected ? (progress.received / progress.expected) * 100 : 0}%` }" />
      </div>
    </div>

    <div class="flex flex-col gap-2 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-rma-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-rma-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ icon }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <div v-if="pending" class="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span class="min-w-[8rem] flex-1 break-words font-mono text-content-primary" data-rma-pending>{{ pending.code }}</span>
        <span v-if="pending.part" class="font-mono text-xs text-content-secondary">{{ pending.part }}</span>
        <span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" :class="WARRANTY[pending.warranty]" data-rma-warranty>{{ t.warranty[pending.warranty] }}</span>
      </div>
      <div v-if="pending && !disabled" class="flex flex-wrap gap-2">
        <ChptButton v-if="phase === 'unexpected'" size="sm" color="warning" icon="move_to_inbox" data-rma-accept @click="acceptUnexpected()">{{ t.accept }}</ChptButton>
        <ChptButton size="sm" is-outline color="secondary" icon="close" data-rma-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
      </div>
    </div>

    <ChptReasonPicker
      v-if="phase === 'symptom'"
      :reasons="symptoms"
      :storage-key="symptomStorageKey"
      :label="t.symptom"
      :disabled="disabled"
      data-rma-symptoms
      @select="(r) => chooseSymptom(r.code)"
    />

    <form v-if="manual && !disabled && phase === 'scan'" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-rma-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.lines" data-rma-lines>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.lines }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="(l, i) in progress.lines" :key="i" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-rma-line="l.line.serial ?? l.line.part" :data-done="l.done || undefined">
          <ChptIcon :size="18" :color="l.done ? 'success' : 'content-tertiary'">{{ l.done ? 'check_circle' : 'radio_button_unchecked' }}</ChptIcon>
          <span class="min-w-[8rem] flex-1 break-words font-mono" :class="l.done ? 'text-content-secondary' : 'text-content-primary'">{{ l.line.serial ?? l.line.part }}</span>
          <span v-if="l.line.serial" class="font-mono text-xs text-content-secondary">{{ l.line.part }}</span>
          <span v-else class="whitespace-nowrap tabular-nums text-content-primary">{{ l.received }} / {{ l.line.qty ?? 1 }}</span>
          <span v-if="l.line.shippedAt" class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" :class="WARRANTY[warrantyOf(l.line)]">{{ t.warranty[warrantyOf(l.line)] }}</span>
        </li>
      </ul>
    </section>

    <section v-if="list.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.received" data-rma-received>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.received }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="r in reversed" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-rma-receipt="r.code">
          <span class="font-mono text-xs tabular-nums text-content-tertiary">{{ clock(r.at) }}</span>
          <span class="min-w-[8rem] flex-1 break-words font-mono text-content-primary">{{ r.code }}</span>
          <span v-if="r.unexpected" class="whitespace-nowrap rounded-full bg-warning-subtle px-2 py-0.5 text-xs font-medium text-warning-on-subtle">{{ t.unexpected }}</span>
          <span v-if="r.symptom" class="break-words text-xs text-content-secondary">{{ symptomLabel(r.symptom) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptRmaReceive - 客退品收貨
 *
 * 依 RMA 單收貨：掃序號（或沒有序號時掃料號）比對 RMA 單、顯示保固狀態、選故障現象後記錄收貨；
 * RMA 單上沒有的品項要確認後才收（記為非預期品），全部收齊送出 complete。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptReasonPicker from './ChptReasonPicker.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import type { ReasonCode } from '../shared/reasonCodes'
import { toDateString } from '../shared/sampleRetain'
import { checkRmaReceive, matchRmaLine, rmaProgress, warrantyStatus, type RmaLine, type RmaOrder, type RmaReceipt, type RmaRejectKind, type WarrantyStatus } from '../shared/rmaReceive'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 收貨紀錄（v-model） */
    modelValue: RmaReceipt[]
    /** RMA 單 */
    order: RmaOrder
    /** 故障現象；空陣列時不詢問 */
    symptoms?: ReasonCode[]
    /** 故障現象常用清單的 localStorage key；false 不記 */
    symptomStorageKey?: string | false
    /** 保固天數（RMA 單沒有給時） */
    warrantyDays?: number
    /** 今天（YYYY-MM-DD）；沒給用裝置日期 */
    today?: string
    /** 收貨人 */
    operator?: string
    /** RMA 單上沒有的品項可以確認後收下 */
    allowUnexpected?: boolean
    /** 標題 */
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    symptoms: () => [],
    symptomStorageKey: 'chpt-rma-symptom',
    warrantyDays: 365,
    today: '',
    operator: '',
    allowUnexpected: true,
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', receipts: RmaReceipt[]): void
  /** 收下一件 */
  (e: 'receive', receipt: RmaReceipt): void
  /** 被擋下：重複、超過數量、不在 RMA 單上（不允許非預期品時） */
  (e: 'reject', kind: RmaRejectKind, code: string): void
  /** RMA 單上的品項全部收齊 */
  (e: 'complete', receipts: RmaReceipt[]): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.rmaReceive)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<RmaReceipt[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: RmaReceipt[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const todayStr = computed(() => props.today || toDateString(new Date()))
const days = computed(() => props.order.warrantyDays ?? props.warrantyDays)
const progress = computed(() => rmaProgress(props.order, list.value))
const reversed = computed(() => [...list.value].reverse())
const warrantyOf = (line: RmaLine): WarrantyStatus => warrantyStatus(line.shippedAt, todayStr.value, days.value)
const symptomLabel = (code: string) => props.symptoms.find((s) => s.code === code)?.label ?? code
const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const WARRANTY: Record<WarrantyStatus, string> = {
  in: 'bg-success-subtle text-success-on-subtle',
  out: 'bg-danger-subtle text-danger-on-subtle',
  unknown: 'bg-surface-tertiary text-content-secondary',
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

interface Pending {
  code: string
  part: string
  serial?: string
  warranty: WarrantyStatus
  unexpected: boolean
}
const pending = shallowRef<Pending | null>(null)
const phase = computed<'scan' | 'symptom' | 'unexpected'>(() => (!pending.value ? 'scan' : pending.value.unexpected ? 'unexpected' : 'symptom'))

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

const tone = computed<keyof typeof TONE>(() => {
  if (flash.value && !flash.value.ok) return 'danger'
  if (phase.value === 'unexpected') return 'warning'
  if (phase.value === 'symptom') return 'info'
  if (flash.value || progress.value.complete) return 'success'
  return 'neutral'
})
const icon = computed(() => {
  if (tone.value === 'danger') return 'error'
  if (tone.value === 'warning') return 'warning'
  if (tone.value === 'success') return 'check_circle'
  if (phase.value === 'symptom') return 'report'
  return 'qr_code_scanner'
})
const prompt = computed(() => {
  if (phase.value === 'unexpected') return t.value.notOnRma(pending.value!.code)
  if (phase.value === 'symptom') return t.value.chooseSymptom
  if (progress.value.complete) return t.value.allReceived
  return t.value.scan
})

let seq = 0
function record(p: Pending, symptom: string | undefined): RmaReceipt {
  const at = Date.now()
  seq += 1
  const receipt: RmaReceipt = {
    id: `${props.order.rma}-${at}-${seq}`,
    code: p.code,
    ...(p.serial ? { serial: p.serial } : {}),
    part: p.part,
    at,
    ...(symptom ? { symptom } : {}),
    warranty: p.warranty,
    ...(p.unexpected ? { unexpected: true } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const wasComplete = progress.value.complete
  commit([...list.value, receipt])
  pending.value = null
  emit('receive', receipt)
  const s = progress.value
  if (s.complete && !wasComplete) {
    beep.play('done')
    show(t.value.completed(s.received), true)
    emit('complete', list.value)
  } else {
    beep.play('ok')
    show(p.unexpected ? t.value.receivedUnexpected(p.code) : t.value.receivedOne(p.code, s.received, s.expected), true)
  }
  return receipt
}

/** 掃一個序號或料號 */
function scan(raw: string): RmaReceipt | null {
  const code = raw.trim()
  if (!code || props.disabled || pending.value) return null
  const kind = checkRmaReceive(props.order, list.value, code)
  if (kind === 'notOnRma' && props.allowUnexpected) {
    pending.value = { code, part: '', serial: code, warranty: 'unknown', unexpected: true }
    flash.value = null
    beep.play('ng')
    speak(t.value.notOnRma(code), { politeness: 'assertive' })
    return null
  }
  if (kind) {
    beep.play('ng')
    show(kind === 'duplicate' ? t.value.duplicate(code) : kind === 'over' ? t.value.over(code) : t.value.notOnRma(code), false)
    emit('reject', kind, code)
    return null
  }
  const m = matchRmaLine(props.order, code)!
  const p: Pending = { code, part: m.line.part, ...(m.by === 'serial' ? { serial: m.line.serial } : {}), warranty: warrantyOf(m.line), unexpected: false }
  if (props.symptoms.length) {
    pending.value = p
    flash.value = null
    beep.play('ok')
    speak(t.value.chooseSymptom)
    return null
  }
  return record(p, undefined)
}

/** 選故障現象，記錄收貨 */
function chooseSymptom(code: string): RmaReceipt | null {
  if (props.disabled || phase.value !== 'symptom') return null
  return record(pending.value!, code)
}

/** 收下 RMA 單上沒有的品項 */
function acceptUnexpected(): RmaReceipt | null {
  if (props.disabled || phase.value !== 'unexpected') return null
  return record(pending.value!, undefined)
}

/** 取消目前這件 */
function cancel(): void {
  pending.value = null
  flash.value = null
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

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, chooseSymptom, acceptUnexpected, cancel, progress })
</script>
