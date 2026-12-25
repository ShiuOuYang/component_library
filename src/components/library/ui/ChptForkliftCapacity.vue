<template>
  <div class="flex flex-col gap-3" data-chpt-forklift-capacity>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div class="grid gap-3 grid-cols-1 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
        <ChptSelect v-model="truckId" :options="truckOptions" :label="t.truck" :placeholder="t.pick" size="sm" full-width :disabled="disabled" data-fc-truck />
        <div class="grid grid-cols-2 gap-2">
          <ChptInputNumber v-model="weight" :min="0" :step="50" :controls="false" unit="kg" :label="t.weight" size="sm" full-width :disabled="disabled" data-fc-weight />
          <ChptInputNumber v-model="height" :min="0" :step="100" :controls="false" unit="mm" :label="t.height" size="sm" full-width :disabled="disabled" data-fc-height />
          <ChptInputNumber v-model="depth" :min="0" :step="100" :controls="false" unit="mm" :label="t.depth" size="sm" full-width :disabled="disabled" data-fc-depth @update:model-value="onDepth" />
          <ChptInputNumber v-model="center" :min="0" :step="50" :controls="false" unit="mm" :label="t.center" size="sm" full-width :disabled="disabled" data-fc-center />
        </div>
        <span class="-mt-2 text-xs text-content-tertiary">{{ t.centerHint }}</span>
        <div v-if="truck?.attachments?.length" class="flex flex-col gap-1">
          <span class="text-sm text-content-secondary">{{ t.attachment }}</span>
          <ChptSegmented v-model="attachmentId" size="sm" :options="attachmentOptions" :aria-label="t.attachment" :disabled="disabled" data-fc-attachment />
        </div>
      </div>

      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-fc-result :data-tone="tone">
        <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
          <span class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ t.capacity }}</span>
            <span class="text-3xl font-bold tabular-nums" :class="TONE[tone].text" data-fc-capacity>{{ result ? result.capacity.toLocaleString() : '—' }} <span class="text-sm font-normal text-content-secondary">kg</span></span>
          </span>
          <span v-if="result" class="flex flex-col text-sm text-content-secondary">
            <span data-fc-base>{{ t.baseAt(result.base.toLocaleString()) }}</span>
            <span data-fc-actual-center>{{ t.centerAt(result.center.toLocaleString()) }}</span>
          </span>
        </div>
        <span v-if="attachment" class="text-xs text-content-secondary" data-fc-attachment-note>{{ t.attachmentNote(attachment.name, attachment.weight, attachment.centerShift) }}</span>

        <div v-if="result && (weight ?? 0) > 0 && !result.tooHigh" class="flex flex-col gap-1" data-fc-utilization>
          <span class="text-xs text-content-secondary">{{ t.utilization }} {{ pct(result.utilization) }}</span>
          <div class="h-2 overflow-hidden rounded-full bg-surface-tertiary" role="meter" :aria-valuenow="Math.round(Math.min(result.utilization, 9.99) * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="t.utilization">
            <span class="block h-full rounded-full" :class="result.utilization > 1 ? 'bg-danger-solid' : result.utilization > nearLimit ? 'bg-warning-solid' : 'bg-success-solid'" :style="{ width: `${Math.min(100, result.utilization * 100)}%` }" />
          </div>
        </div>

        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-fc-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>

        <div v-if="truck && chart.length" class="flex flex-col gap-1">
          <span class="text-xs font-medium text-content-secondary">{{ t.chart }}</span>
          <ul class="flex flex-wrap gap-1" :aria-label="t.chart" data-fc-chart>
            <li
              v-for="p in chart"
              :key="p.center"
              class="flex flex-col rounded px-2 py-1 text-xs tabular-nums"
              :class="p.current ? 'bg-accent-solid text-content-on-solid' : 'bg-surface-tertiary text-content-secondary'"
              :data-fc-point="p.center"
              :data-current="p.current || undefined"
            >
              <span>{{ p.center }} mm</span>
              <span class="font-semibold">{{ p.capacity.toLocaleString() }} kg</span>
            </li>
          </ul>
        </div>

        <div v-if="!disabled" class="flex flex-wrap gap-2">
          <ChptButton size="sm" color="primary" icon="check" data-fc-confirm @click="record()">{{ t.confirm }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-fc-reset @click="reset()">{{ t.reset }}</ChptButton>
        </div>
      </div>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-fc-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-fc-record="r.id">
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words text-content-primary">{{ r.weight.toLocaleString() }} kg · {{ r.truckName }}</span>
            <span class="block text-xs text-content-secondary">{{ r.id }} · {{ r.center }} mm · {{ r.height }} mm</span>
          </span>
          <span class="tabular-nums" :class="r.utilization > nearLimit ? 'text-warning-on-subtle' : 'text-success-on-subtle'">{{ pct(r.utilization) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ stamp(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptForkliftCapacity - 堆高機負載換算
 *
 * 選堆高機，輸入貨物重量、揚升高度與荷重中心（或貨物深度），換算這次搬運的可用荷重；
 * 依標牌減額表與附屬具扣減，附荷重曲線，超載或揚升過高時擋下。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { checkFlLift, flCapacity, nextFlId, type FlRecord, type FlRejectKind, type FlTruck } from '../shared/forkliftCapacity'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 搬運紀錄（v-model） */
    modelValue?: FlRecord[]
    /** 堆高機與標牌資料 */
    trucks: FlTruck[]
    /** 使用率超過這個比例時提醒接近上限 */
    nearLimit?: number
    /** 記錄人 */
    operator?: string
    /** 顯示最近幾筆 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    nearLimit: 0.9,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: FlRecord[]): void
  /** 確認搬運 */
  (e: 'record', record: FlRecord): void
  /** 檢查不通過 */
  (e: 'reject', kind: FlRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.forkliftCapacity)
useKeepFocus()

const list = shallowRef<FlRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const truckId = ref<string>(props.trucks.length === 1 ? props.trucks[0].id : '')
const weight = ref<number | null>(null)
const height = ref<number | null>(null)
const depth = ref<number | null>(null)
const center = ref<number | null>(null)
const attachmentId = ref<string>('')

const truck = computed(() => props.trucks.find((x) => x.id === truckId.value))
const truckOptions = computed(() => props.trucks.map((x) => ({ value: x.id, label: t.value.truckOption(x.name, x.ratedLoad.toLocaleString(), x.ratedCenter ?? 500) })))
const attachmentOptions = computed(() => [{ value: '', label: t.value.noAttachment }, ...(truck.value?.attachments ?? []).map((a) => ({ value: a.id, label: a.name }))])
const attachment = computed(() => truck.value?.attachments?.find((a) => a.id === attachmentId.value))
watch(truckId, () => (attachmentId.value = ''))

function onDepth(v: number | null): void {
  if (typeof v === 'number' && v > 0) center.value = Math.round(v / 2)
}

const lift = computed(() => ({ weight: weight.value ?? 0, center: center.value ?? 0, height: height.value ?? 0, ...(attachmentId.value ? { attachment: attachmentId.value } : {}) }))
const result = computed(() => (truck.value && (center.value ?? 0) > 0 ? flCapacity(truck.value, lift.value) : null))
const liveKind = computed(() => checkFlLift(truck.value, lift.value))

const chart = computed(() => {
  const tr = truck.value
  if (!tr) return []
  const c = tr.ratedCenter ?? 500
  const cur = result.value?.center ?? 0
  return Array.from({ length: 6 }, (_, i) => {
    const at = c + i * 100
    const cap = flCapacity(tr, { weight: 0, center: at - (attachment.value?.centerShift ?? 0), height: height.value ?? 0, ...(attachmentId.value ? { attachment: attachmentId.value } : {}) }).capacity
    return { center: at, capacity: cap, current: cur > 0 && cur > at - 100 && cur <= at }
  })
})

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-secondary', icon: 'content-secondary', glyph: 'info' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'block' },
}

const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 1000) / 10}%` : '—')
function rejectText(kind: FlRejectKind): string {
  if (kind === 'tooHigh') return t.value.tooHigh((height.value ?? 0).toLocaleString())
  if (kind === 'overload') return t.value.overload((weight.value ?? 0).toLocaleString(), (result.value?.capacity ?? 0).toLocaleString())
  return t.value[kind]
}

const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
const live = computed<{ text: string; tone: Tone }>(() => {
  const kind = liveKind.value
  if (kind === 'noTruck' || kind === 'noWeight' || kind === 'noCenter') return { text: t.value.start, tone: 'idle' }
  if (kind) return { text: rejectText(kind), tone: 'bad' }
  const u = result.value?.utilization ?? 0
  return u > props.nearLimit ? { text: t.value.near(pct(u)), tone: 'warn' } : { text: t.value.ok(pct(u)), tone: 'ok' }
})
const tone = computed<Tone>(() => flash.value?.tone ?? live.value.tone)
const message = computed(() => flash.value?.text ?? live.value.text)

let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
watch([truckId, weight, height, center, attachmentId], () => {
  if (flash.value?.tone === 'bad') flash.value = null
})

const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))
const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** 確認搬運：檢查通過才記錄 */
function record(): FlRecord | null {
  if (props.disabled) return null
  const kind = liveKind.value
  if (kind) {
    show(rejectText(kind), 'bad')
    emit('reject', kind)
    return null
  }
  const tr = truck.value as FlTruck
  const r = flCapacity(tr, lift.value)
  const at = Date.now()
  const rec: FlRecord = {
    id: nextFlId(list.value, at),
    at,
    truck: tr.id,
    truckName: tr.name,
    weight: lift.value.weight,
    center: lift.value.center,
    height: lift.value.height,
    ...(attachmentId.value ? { attachment: attachmentId.value } : {}),
    capacity: r.capacity,
    utilization: r.utilization,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  show(t.value.recorded(rec.id, pct(r.utilization)), 'ok')
  return rec
}

/** 清空輸入（保留堆高機） */
function reset(): void {
  weight.value = null
  height.value = null
  depth.value = null
  center.value = null
  attachmentId.value = ''
  flash.value = null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, reset, result })
</script>
