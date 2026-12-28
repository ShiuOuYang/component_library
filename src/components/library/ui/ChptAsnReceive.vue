<template>
  <div class="flex flex-col gap-3" data-chpt-asn-receive :data-phase="pending ? 'qty' : 'scan'" :data-complete="complete || undefined">
    <div class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-asn-summary>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
        <span class="break-all font-mono text-sm text-content-secondary" data-asn-no>{{ asn.asn }}</span>
        <span v-if="asn.supplier" class="break-words text-sm text-content-secondary">{{ asn.supplier }}</span>
        <span v-if="asn.po" class="font-mono text-xs text-content-tertiary">PO {{ asn.po }}</span>
      </div>
      <div class="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span class="font-medium text-content-primary" data-asn-lines-done>{{ t.linesDone(doneLines, statuses.length) }}</span>
        <span v-if="tolerance.over || tolerance.under" class="text-content-secondary">{{ t.tolerance(tolerance.over ?? 0, tolerance.under ?? 0) }}</span>
      </div>
    </div>

    <div class="flex flex-col gap-2 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-asn-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-asn-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : pending ? 'edit_note' : 'qr_code_scanner' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <div v-if="pending && !disabled" class="flex flex-wrap items-end gap-2" data-asn-qty-form>
        <div class="w-36">
          <ChptInputNumber v-model="qtyInput" :min="0" :step="1" size="sm" :label="t.qty" :unit="pending.line.unit ?? ''" data-asn-qty />
        </div>
        <div class="w-32">
          <ChptInputNumber v-model="damagedInput" :min="0" :max="qtyInput ?? 0" :step="1" size="sm" :label="t.damaged" data-asn-damaged />
        </div>
        <div class="flex gap-2">
          <ChptButton size="sm" color="primary" icon="check" :disabled="!qtyInput" data-asn-confirm @click="confirmQty()">{{ t.confirm }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-asn-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
        </div>
      </div>
    </div>

    <form v-if="manual && !disabled && !pending" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manual" :aria-label="t.manual" data-asn-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.lines" data-asn-lines>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.lines }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="s in statuses" :key="s.line.part" class="flex flex-col gap-1 px-3 py-2" :data-asn-line="s.line.part" :data-state="s.state">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <ChptIcon :size="18" :color="STATE[s.state].icon">{{ STATE[s.state].glyph }}</ChptIcon>
            <span class="min-w-[7rem] flex-1">
              <span class="block break-words font-mono text-content-primary">{{ s.line.part }}</span>
              <span v-if="s.line.name" class="block break-words text-xs text-content-secondary">{{ s.line.name }}</span>
            </span>
            <span class="whitespace-nowrap font-medium tabular-nums text-content-primary" :data-asn-received="s.line.part">{{ fmt(s.received) }} / {{ fmt(s.line.qty) }}{{ s.line.unit ? ` ${s.line.unit}` : '' }}</span>
            <span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium" :class="STATE[s.state].badge">{{ stateText(s) }}</span>
          </div>
          <div class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
            <div class="h-full rounded-full" :class="STATE[s.state].bar" :style="{ width: `${Math.min(100, s.line.qty ? (s.received / s.line.qty) * 100 : 0)}%` }" />
          </div>
          <span v-if="s.damaged" class="text-xs font-medium text-danger" :data-asn-line-damaged="s.line.part">{{ t.damagedCount(fmt(s.damaged)) }}</span>
        </li>
      </ul>
    </section>

    <div v-if="list.length && !disabled" class="flex flex-wrap gap-2">
      <ChptButton :color="complete ? 'primary' : 'secondary'" :is-outline="!complete" icon="assignment_turned_in" data-asn-finish @click="finish()">{{ complete ? t.finish : t.finishShort }}</ChptButton>
      <ChptButton is-outline color="secondary" icon="undo" data-asn-undo @click="undo()">{{ t.undo }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptAsnReceive - 進料收貨
 *
 * 依供應商出貨通知（ASN）逐箱掃標籤點收：標籤有數量就直接收，沒有就輸入數量（預設帶剩餘數量）與破損數；
 * 擋下不在 ASN 上的料號與超過多收容許的數量，每一行顯示收齊、短收、多收，完成時送出差異清單。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  asnComplete,
  asnDiscrepancies,
  asnLineStatus,
  checkAsnReceive,
  findAsnLine,
  parseAsnLabel,
  type Asn,
  type AsnLine,
  type AsnLineState,
  type AsnLineStatus,
  type AsnReceipt,
  type AsnRejectKind,
  type AsnTolerance,
} from '../shared/asnReceive'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 收貨紀錄（v-model） */
    modelValue: AsnReceipt[]
    /** 出貨通知 */
    asn: Asn
    /** 多收 / 短收容許（%） */
    tolerance?: AsnTolerance
    /** 標籤解析；回傳 qty 時直接收，否則輸入數量 */
    parse?: (code: string) => { part: string; qty?: number; lot?: string } | null
    /** 收貨人 */
    operator?: string
    /** 標題 */
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    tolerance: () => ({}),
    parse: parseAsnLabel,
    operator: '',
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', receipts: AsnReceipt[]): void
  /** 收下一箱 */
  (e: 'receive', receipt: AsnReceipt): void
  /** 撤銷最後一箱 */
  (e: 'undo', receipt: AsnReceipt): void
  /** 被擋下：不在 ASN 上、超過多收容許 */
  (e: 'reject', kind: AsnRejectKind, code: string): void
  /** 全部行都在容許範圍內 */
  (e: 'complete', receipts: AsnReceipt[]): void
  /** 按完成收貨（含差異清單，可能有短收） */
  (e: 'finish', result: { receipts: AsnReceipt[]; discrepancies: AsnLineStatus[] }): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.asnReceive)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<AsnReceipt[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: AsnReceipt[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const statuses = computed(() => asnLineStatus(props.asn, list.value, props.tolerance))
const complete = computed(() => asnComplete(props.asn, list.value, props.tolerance))
const doneLines = computed(() => statuses.value.filter((s) => s.state === 'ok' || s.state === 'over').length)
const fmt = (n: number) => String(Math.round(n * 1000) / 1000)

const STATE: Record<AsnLineState, { icon: 'content-tertiary' | 'warning' | 'success' | 'info'; glyph: string; badge: string; bar: string }> = {
  pending: { icon: 'content-tertiary', glyph: 'radio_button_unchecked', badge: 'bg-surface-tertiary text-content-secondary', bar: 'bg-accent-solid' },
  short: { icon: 'warning', glyph: 'pending', badge: 'bg-warning-subtle text-warning-on-subtle', bar: 'bg-warning-solid' },
  ok: { icon: 'success', glyph: 'check_circle', badge: 'bg-success-subtle text-success-on-subtle', bar: 'bg-success-solid' },
  over: { icon: 'info', glyph: 'add_circle', badge: 'bg-info-subtle text-info-on-subtle', bar: 'bg-info-solid' },
}
function stateText(s: AsnLineStatus): string {
  if (s.state === 'pending') return t.value.statePending
  if (s.state === 'ok') return s.diff < 0 ? t.value.stateShortOk(fmt(-s.diff)) : t.value.stateOk
  if (s.state === 'over') return t.value.stateOver(fmt(s.diff))
  return t.value.stateShort(fmt(-s.diff))
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

const pending = shallowRef<{ code: string; line: AsnLine; lot?: string } | null>(null)
const qtyInput = ref<number | null>(null)
const damagedInput = ref<number | null>(0)

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
const tone = computed<keyof typeof TONE>(() => {
  if (flash.value) return flash.value.ok ? 'success' : 'danger'
  if (pending.value) return 'info'
  return 'neutral'
})
const prompt = computed(() => {
  if (pending.value) return t.value.enterQty(pending.value.line.part)
  if (complete.value) return t.value.allReceived
  return t.value.scan
})

function reject(kind: AsnRejectKind, code: string, part: string): null {
  beep.play('ng')
  const room = statuses.value.find((s) => s.line.part.toUpperCase() === part.toUpperCase())?.room ?? 0
  show(kind === 'notOnAsn' ? t.value.notOnAsn(part) : t.value.overLimit(part, fmt(room)), false)
  emit('reject', kind, code)
  return null
}

let seq = 0
function receive(code: string, line: AsnLine, qty: number, damaged: number, lot?: string): AsnReceipt | null {
  const kind = checkAsnReceive(props.asn, list.value, line.part, qty, props.tolerance)
  if (kind) return reject(kind, code, line.part)
  const wasComplete = complete.value
  const at = Date.now()
  seq += 1
  const receipt: AsnReceipt = {
    id: `${props.asn.asn}-${at}-${seq}`,
    part: line.part,
    qty,
    ...(damaged > 0 ? { damaged } : {}),
    ...(lot ? { lot } : {}),
    at,
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit([...list.value, receipt])
  pending.value = null
  emit('receive', receipt)
  // 等數量的時候收貨單可能更新過，找現在的那一行
  const current = findAsnLine(props.asn, line.part)
  const st = statuses.value.find((s) => s.line === current)!
  if (complete.value && !wasComplete) {
    beep.play('done')
    show(t.value.allReceived, true)
    emit('complete', list.value)
  } else {
    beep.play(damaged ? 'ng' : 'ok')
    show(t.value.received(line.part, fmt(qty), fmt(st.received), fmt(st.line.qty)), true)
  }
  return receipt
}

/** 掃一張標籤 */
function scan(raw: string): AsnReceipt | null {
  const code = raw.trim()
  if (!code || props.disabled || pending.value) return null
  const label = props.parse(code)
  if (!label) return null
  const line = findAsnLine(props.asn, label.part)
  if (!line) return reject('notOnAsn', code, label.part)
  if (label.qty !== undefined) return receive(code, line, label.qty, 0, label.lot)
  const st = statuses.value.find((s) => s.line === line)!
  pending.value = { code, line, ...(label.lot ? { lot: label.lot } : {}) }
  qtyInput.value = Math.max(0, line.qty - st.received) || null
  damagedInput.value = 0
  flash.value = null
  beep.play('ok')
  speak(t.value.enterQty(line.part))
  return null
}

/** 確認輸入的數量 */
function confirmQty(): AsnReceipt | null {
  const p = pending.value
  if (!p || props.disabled || !qtyInput.value) return null
  return receive(p.code, p.line, qtyInput.value, Math.min(damagedInput.value ?? 0, qtyInput.value), p.lot)
}

/** 取消輸入數量 */
function cancel(): void {
  pending.value = null
  flash.value = null
}

/** 撤銷最後一箱 */
function undo(): AsnReceipt | null {
  if (props.disabled) return null
  const last = list.value[list.value.length - 1]
  if (!last) return null
  commit(list.value.slice(0, -1))
  emit('undo', last)
  show(t.value.undone(last.part, fmt(last.qty)), true)
  return last
}

/** 完成收貨，送出差異清單 */
function finish(): { receipts: AsnReceipt[]; discrepancies: AsnLineStatus[] } | null {
  if (props.disabled || !list.value.length) return null
  const result = { receipts: list.value, discrepancies: asnDiscrepancies(props.asn, list.value, props.tolerance) }
  emit('finish', result)
  beep.play('done')
  show(result.discrepancies.length ? t.value.finishedWithDiff(result.discrepancies.length) : t.value.finished, true)
  return result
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

defineExpose({ scan, confirmQty, cancel, undo, finish, statuses })
</script>
