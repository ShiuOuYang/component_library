<template>
  <div class="flex flex-col gap-3" data-chpt-heat-stress>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span v-if="stopAreas.length" class="text-sm font-medium text-danger" data-heat-stop-count>{{ t.stopCount(stopAreas.length) }}</span>
    </div>

    <form v-if="!disabled" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3" :aria-label="t.form" @submit.prevent="record()">
      <div class="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div class="w-56 max-w-full">
          <ChptSelect :model-value="area" :options="areas" :label="t.area" :placeholder="t.pick" full-width data-heat-area @update:model-value="area = String($event ?? '')" />
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-sm text-content-secondary">{{ t.workload }}</span>
          <ChptSegmented :model-value="load" :options="workloadOptions" :aria-label="t.workload" data-heat-workload @update:model-value="setWorkload(String($event))" />
        </div>
        <ChptSwitch v-model="sun" :label="t.sun" size="sm" class="pb-1.5" data-heat-sun />
      </div>
      <div class="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
        <ChptInputNumber v-model="dry" :controls="false" :step="0.1" unit="°C" :label="t.dry" size="sm" full-width data-heat-dry />
        <ChptInputNumber v-model="wet" :controls="false" :step="0.1" unit="°C" :label="t.wet" :invalid="wetAboveDry" size="sm" full-width data-heat-wet />
        <ChptInputNumber v-model="globe" :controls="false" :step="0.1" unit="°C" :label="t.globe" size="sm" full-width data-heat-globe />
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border p-3" :class="live ? LEVEL[live.level].panel : 'border-stroke-light bg-surface-primary'" data-heat-live :data-level="live?.level">
        <span class="flex items-baseline gap-1">
          <span class="text-xs text-content-secondary">WBGT</span>
          <span class="text-3xl font-bold tabular-nums" :class="live ? LEVEL[live.level].text : 'text-content-tertiary'" data-heat-wbgt>{{ liveWbgt ?? '—' }}</span>
          <span v-if="liveWbgt !== null" class="text-sm text-content-secondary">°C</span>
        </span>
        <span v-if="live" class="flex min-w-[12rem] flex-1 items-start gap-2 text-sm font-semibold" :class="LEVEL[live.level].text" data-heat-regime>
          <ChptIcon :size="20" :color="LEVEL[live.level].icon">{{ LEVEL[live.level].glyph }}</ChptIcon>
          <span class="min-w-0 break-words">{{ regimeText(live) }}</span>
        </span>
        <span v-else class="min-w-[12rem] flex-1 text-sm text-content-tertiary">{{ wetAboveDry ? t.wetAboveDry : t.enter }}</span>
        <ChptButton type="submit" color="primary" icon="thermostat" class="ml-auto" data-heat-record>{{ t.record }}</ChptButton>
      </div>
    </form>

    <p v-if="flash" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="TONE[flash.tone].panel" role="status" data-heat-message :data-tone="flash.tone">
      <ChptIcon :size="20" :color="TONE[flash.tone].icon">{{ flash.tone === 'danger' ? 'error' : flash.tone === 'warning' ? 'warning' : 'check_circle' }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words" :class="TONE[flash.tone].text">{{ flash.text }}</span>
    </p>

    <div class="overflow-x-auto rounded-lg border border-stroke-light">
      <table class="w-full text-sm sr-only-parent" data-heat-table>
        <caption class="sr-only">{{ t.table }}</caption>
        <thead class="bg-surface-secondary text-xs text-content-secondary">
          <tr>
            <th scope="col" class="px-2 py-1.5 text-left font-medium sm:px-3">{{ t.regimeCol }}</th>
            <th v-for="w in HEAT_WORKLOADS" :key="w" scope="col" class="px-2 py-1.5 text-right font-medium sm:px-3" :class="w === load ? 'text-content-primary' : ''">{{ t.workloads[w] }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in sortedLimits" :key="row.work" class="border-t border-stroke-light" :data-heat-row="row.work" :data-current="isCurrentRow(row.work) || undefined">
            <th scope="row" class="px-2 py-1.5 text-left font-normal text-content-primary sm:px-3">{{ row.work >= 100 ? t.continuous : t.workRest(Math.round(row.work * 0.6), 60 - Math.round(row.work * 0.6)) }}</th>
            <td
              v-for="w in HEAT_WORKLOADS"
              :key="w"
              class="whitespace-nowrap px-2 py-1.5 text-right tabular-nums sm:px-3"
              :class="w === load && isCurrentRow(row.work) ? 'bg-accent-subtle font-semibold text-content-primary' : 'text-content-secondary'"
            >
              ≤ {{ row.limits[w].toFixed(1) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="latest.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.latest }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.latest" data-heat-latest>
        <li v-for="r in latest" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 last:border-b-0" :data-heat-area-row="r.area" :data-level="r.level">
          <ChptIcon :size="20" :color="LEVEL[r.level].icon" class="shrink-0">{{ LEVEL[r.level].glyph }}</ChptIcon>
          <span class="min-w-[8rem] flex-1">
            <span class="block break-words text-sm font-medium text-content-primary">{{ r.area }}</span>
            <span class="block text-xs text-content-secondary">{{ clock(r.at) }} · {{ t.workloads[r.workload] }}<template v-if="r.sun"> · {{ t.sun }}</template><template v-if="r.by"> · {{ r.by }}</template></span>
          </span>
          <span class="ml-auto text-right">
            <span class="block text-sm font-semibold tabular-nums" :class="LEVEL[r.level].text">WBGT {{ r.wbgt }}</span>
            <span class="block text-xs" :class="LEVEL[r.level].text" :data-heat-regime-of="r.area">{{ regimeText(r) }}</span>
          </span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptHeatStress - 熱危害作息
 *
 * 輸入乾球、自然濕球、黑球溫度即時算出 WBGT，依工作負荷（輕、中、重）查出每小時作業與休息分鐘；
 * 超過最嚴的門檻要停止作業（送出 stop）。記錄後列出各區域最新一筆量測。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkHeatReading,
  DEFAULT_HEAT_LIMITS,
  HEAT_WORKLOADS,
  heatRegime,
  latestHeatByArea,
  nextHeatId,
  wbgt,
  type HeatInput,
  type HeatLevel,
  type HeatLimitRow,
  type HeatReading,
  type HeatRejectKind,
  type HeatWorkload,
} from '../shared/heatStress'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 量測紀錄（v-model） */
    modelValue: HeatReading[]
    /** 區域選項 */
    areas: string[]
    /** 預設工作負荷 */
    workload?: HeatWorkload
    /** 作息門檻表 */
    limits?: HeatLimitRow[]
    /** 量測人 */
    operator?: string
    title?: string
    disabled?: boolean
  }>(),
  {
    workload: 'moderate',
    limits: () => DEFAULT_HEAT_LIMITS.map((r) => ({ work: r.work, limits: { ...r.limits } })),
    operator: '',
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', readings: HeatReading[]): void
  /** 記錄一筆量測 */
  (e: 'record', reading: HeatReading): void
  /** 量測結果要停止作業 */
  (e: 'stop', reading: HeatReading): void
  /** 被擋下 */
  (e: 'reject', kind: HeatRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.heatStress)
useKeepFocus()

const list = shallowRef<HeatReading[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const area = ref('')
const load = ref<HeatWorkload>(props.workload)
function setWorkload(v: string): void {
  if ((HEAT_WORKLOADS as readonly string[]).includes(v)) load.value = v as HeatWorkload
}
const sun = ref(false)
const dry = ref<number | null>(null)
const wet = ref<number | null>(null)
const globe = ref<number | null>(null)

const workloadOptions = computed(() => HEAT_WORKLOADS.map((w) => ({ label: t.value.workloads[w], value: w })))
const sortedLimits = computed(() => [...props.limits].sort((a, b) => b.work - a.work))
const input = computed<HeatInput>(() => ({ dry: dry.value, wet: wet.value, globe: globe.value, sun: sun.value }))
const wetAboveDry = computed(() => typeof wet.value === 'number' && typeof dry.value === 'number' && wet.value > dry.value)
const liveWbgt = computed(() => (wetAboveDry.value ? null : wbgt(input.value)))
const live = computed(() => (liveWbgt.value === null ? null : heatRegime(liveWbgt.value, load.value, props.limits)))
function isCurrentRow(work: number): boolean {
  if (!live.value || live.value.level === 'stop') return false
  return Math.round((work / 100) * 60) === live.value.workMinutes
}

const latest = computed(() => latestHeatByArea(list.value))
const stopAreas = computed(() => latest.value.filter((r) => r.level === 'stop'))

function regimeText(r: { level: HeatLevel; workMinutes: number }): string {
  if (r.level === 'stop') return t.value.stop
  if (r.level === 'ok') return t.value.ok
  return t.value.regime(r.workMinutes, 60 - r.workMinutes)
}

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const LEVEL: Record<HeatLevel, { panel: string; text: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  regime: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'schedule' },
  stop: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'block' },
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
} as const

type Tone = keyof typeof TONE
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: Tone): void {
  flash.value = { text, tone }
  speak(text, tone === 'success' ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

/** 記錄一筆量測；可由程式帶入欄位（例如接溫度計） */
function record(values?: HeatInput & { area?: string; workload?: HeatWorkload }): HeatReading | null {
  if (props.disabled) return null
  if (values) {
    if (values.area !== undefined) area.value = values.area
    if (values.workload) setWorkload(values.workload)
    if (values.sun !== undefined) sun.value = values.sun
    if (values.dry !== undefined) dry.value = values.dry
    if (values.wet !== undefined) wet.value = values.wet
    if (values.globe !== undefined) globe.value = values.globe
  }
  const kind = checkHeatReading(area.value, input.value)
  const value = kind ? null : wbgt(input.value)
  if (kind || value === null) {
    const k = kind ?? 'noValue'
    show(k === 'noArea' ? t.value.noArea : k === 'noValue' ? t.value.noValue : t.value.wetAboveDry, 'danger')
    emit('reject', k)
    return null
  }
  const regime = heatRegime(value, load.value, props.limits)
  const at = Date.now()
  const reading: HeatReading = {
    id: nextHeatId(list.value, at),
    at,
    area: area.value,
    workload: load.value,
    dry: dry.value as number,
    wet: wet.value as number,
    globe: globe.value as number,
    sun: sun.value,
    wbgt: value,
    level: regime.level,
    workMinutes: regime.workMinutes,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, reading]
  list.value = next
  emit('update:modelValue', next)
  emit('record', reading)
  if (regime.level === 'stop') {
    emit('stop', reading)
    show(t.value.stopNow(reading.area, value), 'danger')
  } else {
    show(t.value.recorded(reading.area, value, regimeText(regime)), regime.level === 'ok' ? 'success' : 'warning')
  }
  dry.value = null
  wet.value = null
  globe.value = null
  return reading
}

defineExpose({ record, wbgt: liveWbgt, regime: live })
</script>
