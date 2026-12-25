<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="title || t.region" data-chpt-shipment-check :data-complete="summary.complete">
    <div class="flex flex-col gap-2 rounded-lg border px-4 py-3" :class="summary.complete ? 'border-success-subtle-border bg-success-subtle' : 'border-stroke-light bg-surface-primary'">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span class="flex items-center gap-2 font-semibold text-content-primary">
          <ChptIcon :size="24" :color="summary.complete ? 'success' : 'accent'">{{ summary.complete ? 'task_alt' : 'local_shipping' }}</ChptIcon>
          {{ title || t.region }}
        </span>
        <span class="text-sm" :class="summary.complete ? 'font-medium text-success' : 'text-content-secondary'" data-ship-summary>
          {{ summary.complete ? t.complete : t.summary(summary.doneLines, summary.lines) }}
        </span>
        <span class="ml-auto text-sm font-semibold tabular-nums text-content-primary" data-ship-total>{{ fmt(summary.scanned) }} / {{ fmt(summary.required) }}</span>
      </div>
      <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
        <div class="h-full rounded-full transition-all" :class="summary.complete ? 'bg-success' : 'bg-accent'" :style="{ width: `${summary.required ? Math.min(100, (summary.scanned / summary.required) * 100) : 0}%` }" />
      </div>
    </div>

    <ul class="flex flex-col divide-y divide-stroke-light rounded-lg border border-stroke-light bg-surface-primary" data-ship-lines>
      <li
        v-for="p in progress"
        :key="p.line.part"
        class="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 transition-colors"
        :class="lastPart === norm(p.line.part) ? 'bg-accent-subtle' : ''"
        :data-ship-line="p.line.part"
        :data-status="p.status"
      >
        <span class="flex min-w-[9rem] flex-1 flex-col">
          <span class="break-words font-mono text-sm font-semibold text-content-primary">{{ p.line.part }}</span>
          <span v-if="p.line.name" class="text-xs text-content-secondary">{{ p.line.name }}</span>
        </span>
        <span class="text-xs text-content-tertiary">{{ t.cartons(p.cartons) }}</span>
        <span class="whitespace-nowrap text-sm font-semibold tabular-nums" :class="p.status === 'over' ? 'text-danger' : p.status === 'done' ? 'text-success' : 'text-content-primary'">
          {{ fmt(p.scanned) }} / {{ fmt(p.line.qty) }}<template v-if="p.line.unit"> {{ p.line.unit }}</template>
        </span>
        <span class="shrink-0 rounded-full px-2 py-0.5 text-xs font-medium" :class="chipClass(p.status)">{{ statusText(p.status) }}</span>
      </li>
    </ul>

    <div class="flex flex-col gap-1" role="status" data-ship-panel>
      <p v-if="!flash" class="flex items-center gap-2 text-base font-medium text-content-secondary">
        <ChptIcon :size="24" color="current">qr_code_scanner</ChptIcon>
        {{ summary.complete ? t.allDone : t.scanCarton }}
      </p>
      <p v-else class="flex items-center gap-1.5 text-base font-medium" :class="flash.ok ? 'text-success' : 'text-danger'" data-ship-message>
        <ChptIcon :size="22" :color="flash.ok ? 'success' : 'danger'">{{ flash.ok ? 'check_circle' : 'error' }}</ChptIcon>
        {{ flash.text }}
      </p>
    </div>

    <form v-if="manual && !disabled" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="qr_code_scanner" :placeholder="t.manualPlaceholder" :aria-label="t.manualPlaceholder" data-ship-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.submit }}</ChptButton>
    </form>

    <section v-if="showCartons && list.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.cartonsTitle" data-ship-cartons>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.cartonsTitle }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="s in recent" :key="s.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-ship-carton="s.carton">
          <span class="font-mono text-xs text-content-tertiary">{{ time(s.at) }}</span>
          <span class="min-w-[6rem] flex-1 break-words font-mono text-content-primary">{{ s.carton }}</span>
          <span class="font-mono text-xs text-content-secondary">{{ s.part }}</span>
          <span class="font-medium tabular-nums text-content-primary">{{ fmt(s.qty) }}</span>
          <button
            v-if="!disabled"
            type="button"
            class="flex size-7 shrink-0 items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-danger focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            :aria-label="t.remove(s.carton)"
            :data-ship-remove="s.carton"
            @click="remove(s.id)"
          >
            <ChptIcon :size="18" color="current">delete</ChptIcon>
          </button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptShipmentCheck - 出貨點交
 *
 * 依出貨單逐項點交：掃每一箱的標籤，依料號累加數量。
 * 料號不在單上、同一箱重複、超過出貨數量都會擋下；全部剛好到齊時送出 complete。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkCarton,
  parseCartonLabel,
  shipmentProgress,
  summarizeShipment,
  type CartonLabel,
  type ShipmentLine,
  type ShipmentLineStatus,
  type ShipmentRejectKind,
  type ShipmentScan,
} from '../shared/shipmentCheck'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 已掃的箱（v-model） */
    modelValue: ShipmentScan[]
    /** 出貨單明細 */
    lines: ShipmentLine[]
    /** 箱標籤解析；回傳 null 為讀不到。預設 `箱號|料號|數量` */
    parse?: (code: string) => CartonLabel | null
    /** 允許超過出貨數量 */
    allowOver?: boolean
    /** 標題，例如出貨單號 */
    title?: string
    /** 作業員（記在紀錄裡） */
    operator?: string
    /** 顯示已掃的箱 */
    showCartons?: boolean
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    parse: parseCartonLabel,
    allowOver: false,
    title: '',
    operator: '',
    showCartons: true,
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', scans: ShipmentScan[]): void
  /** 點交一箱 */
  (e: 'scan', scan: ShipmentScan, line: ShipmentLine): void
  /** 被擋下：讀不到、料號不在單上、箱號重複、超量 */
  (e: 'reject', kind: ShipmentRejectKind, code: string): void
  /** 移除一箱 */
  (e: 'remove', scan: ShipmentScan): void
  /** 全部到齊 */
  (e: 'complete'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.shipmentCheck)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<ShipmentScan[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const progress = computed(() => shipmentProgress(props.lines, list.value))
const summary = computed(() => summarizeShipment(props.lines, list.value))
const recent = computed(() => [...list.value].sort((a, b) => b.at - a.at))
const lastPart = ref('')

watch(
  () => summary.value.complete,
  (v, old) => {
    if (v && !old) {
      beep.play('done')
      speak(t.value.complete)
      emit('complete')
    }
  },
)

const norm = (s: string) => s.trim().toUpperCase()
const fmt = (n: number) => String(Math.round(n * 1000) / 1000)
const pad = (n: number) => String(n).padStart(2, '0')
function time(at: number): string {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
function statusText(s: ShipmentLineStatus): string {
  return { pending: t.value.pending, partial: t.value.partial, done: t.value.done, over: t.value.over }[s]
}
function chipClass(s: ShipmentLineStatus): string {
  if (s === 'done') return 'bg-success-subtle text-success-on-subtle'
  if (s === 'over') return 'bg-danger-subtle text-danger-on-subtle'
  if (s === 'partial') return 'bg-warning-subtle text-warning-on-subtle'
  return 'bg-surface-tertiary text-content-secondary'
}

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function rejectText(kind: ShipmentRejectKind, code: string, label: CartonLabel | null): string {
  switch (kind) {
    case 'unreadable':
      return t.value.unreadable(code)
    case 'part':
      return t.value.wrongPart(label!.part)
    case 'duplicate':
      return t.value.duplicate(label!.carton)
    case 'over': {
      const line = props.lines.find((l) => norm(l.part) === norm(label!.part))!
      const scanned = progress.value.find((p) => p.line === line)?.scanned ?? 0
      return t.value.overQty(label!.part, fmt(line.qty - scanned))
    }
  }
}

let seq = 0
/** 掃一箱 */
function scan(raw: string): ShipmentScan | null {
  const code = raw.trim()
  if (!code || props.disabled) return null
  const label = props.parse(code)
  const kind = checkCarton(props.lines, list.value, label, props.allowOver)
  if (kind) {
    beep.play('ng')
    show(rejectText(kind, code, label), false)
    emit('reject', kind, code)
    return null
  }
  const line = props.lines.find((l) => norm(l.part) === norm(label!.part))!
  const at = Date.now()
  seq += 1
  const s: ShipmentScan = { id: `${label!.carton}-${at}-${seq}`, carton: label!.carton, part: line.part, qty: label!.qty, at, ...(props.operator ? { by: props.operator } : {}) }
  const next = [...list.value, s]
  list.value = next
  lastPart.value = norm(line.part)
  emit('update:modelValue', next)
  emit('scan', s, line)
  const p = shipmentProgress([line], next)[0]!
  beep.play('ok')
  show(t.value.scanned(line.part, fmt(p.scanned), fmt(line.qty)), true)
  return s
}

/** 移除一箱（掃錯時） */
function remove(id: string): ShipmentScan | null {
  if (props.disabled) return null
  const s = list.value.find((x) => x.id === id)
  if (!s) return null
  const next = list.value.filter((x) => x.id !== id)
  list.value = next
  emit('update:modelValue', next)
  emit('remove', s)
  show(t.value.removed(s.carton), true)
  return s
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

defineExpose({ scan, remove, progress, summary })
</script>
