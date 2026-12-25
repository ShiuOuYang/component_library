<template>
  <div class="flex flex-col gap-3" data-chpt-eyewash-check>
    <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="min-w-0 flex-1 text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-xs text-content-secondary" data-ew-summary>{{ t.summary(counts.overdue + counts.never, counts.failed) }}</span>
    </div>

    <ul class="grid gap-2 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" :aria-label="t.stations" data-ew-stations>
      <li v-for="s in stationRows" :key="s.station.id">
        <button
          type="button"
          class="flex w-full items-start gap-2 rounded-lg border p-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="s.station.id === stationId ? 'border-accent bg-accent-subtle' : 'border-stroke-light bg-surface-primary'"
          :aria-pressed="s.station.id === stationId"
          :data-ew-station="s.station.id"
          :data-status="s.status"
          @click="pick(s.station.id)"
        >
          <ChptIcon :size="20" :color="STATUS[s.status].icon" class="shrink-0">{{ KIND_ICON[s.station.kind] }}</ChptIcon>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="break-words font-medium text-content-primary">{{ s.station.name }}</span>
            <span class="break-words text-xs text-content-secondary">{{ t.kinds[s.station.kind] }}<template v-if="s.station.location"> · {{ s.station.location }}</template></span>
            <span class="mt-1 w-fit rounded-full px-2 py-0.5 text-xs font-medium" :class="STATUS[s.status].badge">{{ statusText(s) }}</span>
          </span>
        </button>
      </li>
    </ul>

    <div v-if="station" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3" data-ew-form>
      <span class="text-sm font-semibold text-content-primary">{{ t.checking(station.name) }}</span>
      <div class="flex flex-col" role="group" :aria-label="t.items">
        <div v-for="k in EW_ITEMS" :key="k" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-stroke-light py-1.5 first:border-t-0" :data-ew-item="k" :data-mark="marks[k] ?? undefined">
          <span class="min-w-[10rem] flex-1 text-sm text-content-primary">{{ t.itemLabels[k] }}</span>
          <ChptSegmented
            :model-value="marks[k]"
            size="sm"
            :options="markOptions"
            :aria-label="t.itemLabels[k]"
            :disabled="disabled"
            @update:model-value="setMark(k, $event)"
          />
        </div>
      </div>
      <div class="grid gap-2 grid-cols-1 sm:grid-cols-3">
        <ChptInputNumber v-model="temp" :label="t.temp" unit="°C" :step="0.5" :controls="false" size="sm" full-width :invalid="measure.includes('tooCold') || measure.includes('tooHot')" :disabled="disabled" data-ew-temp />
        <ChptInputNumber v-model="flow" :label="t.flow" unit="L/min" :min="0" :step="0.1" :controls="false" size="sm" full-width :invalid="measure.includes('lowFlow')" :disabled="disabled" data-ew-flow />
        <ChptInput v-model="note" size="sm" full-width :label="t.note" :placeholder="t.optional" :disabled="disabled" data-ew-note />
      </div>
      <span class="text-xs text-content-secondary">{{ t.criteria(EW_TEMP.min, EW_TEMP.max, EW_MIN_FLOW[station.kind]) }}</span>

      <p class="flex items-start gap-2 rounded-lg border p-2 text-sm font-semibold" :class="TONE[tone].panel" role="status" data-ew-message :data-tone="tone">
        <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ message }}</span>
      </p>
      <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-ew-record @click="record()">{{ t.record }}</ChptButton>

      <ul v-if="stationHistory.length" class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-ew-history>
        <li v-for="r in stationHistory" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-ew-entry="r.id" :data-pass="r.pass">
          <ChptIcon :size="20" :color="r.pass ? 'success' : 'danger'" class="shrink-0">{{ r.pass ? 'check_circle' : 'error' }}</ChptIcon>
          <span class="min-w-[8rem] flex-1">
            <span class="block text-content-primary">{{ dateTime(r.at) }}<template v-if="r.by"> · {{ r.by }}</template></span>
            <span v-if="!r.pass" class="block break-words text-xs text-danger-on-subtle">{{ historyIssues(r) }}</span>
          </span>
          <span v-if="r.temp !== undefined" class="text-xs tabular-nums text-content-secondary">{{ r.temp }} °C</span>
          <span v-if="r.flow !== undefined" class="text-xs tabular-nums text-content-secondary">{{ r.flow }} L/min</span>
        </li>
      </ul>
    </div>
    <p v-else class="rounded-lg border border-dashed border-stroke-light p-3 text-sm text-content-secondary" data-ew-pick>{{ t.pick }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptEyewashCheck - 緊急洗眼器／沖淋設備每週檢查
 *
 * 列出各站狀態（未檢查、正常、即將到期、逾期、上次不合格），選一站逐項勾選檢查結果並量測水溫與流量；
 * 任一項不通過或量測不符即判定不合格。逾期時每站發出一次 overdue。
 */
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkEwRecord,
  EW_ITEMS,
  EW_MIN_FLOW,
  EW_TEMP,
  ewMeasureIssues,
  ewStatus,
  nextEwId,
  type EwItem,
  type EwKind,
  type EwRecord,
  type EwRejectKind,
  type EwStation,
  type EwStatus,
} from '../shared/eyewashCheck'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 檢查紀錄（v-model） */
    modelValue?: EwRecord[]
    /** 洗眼器／沖淋站 */
    stations: EwStation[]
    /** 檢查週期（天） */
    intervalDays?: number
    operator?: string
    /** 每站顯示最近幾筆 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    intervalDays: 7,
    operator: '',
    recentCount: 3,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: EwRecord[]): void
  /** 記錄一次檢查 */
  (e: 'record', record: EwRecord): void
  /** 檢查不合格 */
  (e: 'fail', record: EwRecord): void
  /** 某站逾期未檢查（每次逾期只發一次） */
  (e: 'overdue', station: EwStation): void
  /** 欄位不完整 */
  (e: 'reject', kind: EwRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.eyewashCheck)
useKeepFocus()

const list = shallowRef<EwRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  tick = setInterval(() => (now.value = Date.now()), 60_000)
})

const stationRows = computed(() => props.stations.map((station) => ({ station, ...ewStatus(list.value, station.id, now.value, props.intervalDays) })))
const counts = computed(() => {
  const c: Record<EwStatus, number> = { never: 0, ok: 0, dueSoon: 0, overdue: 0, failed: 0 }
  for (const r of stationRows.value) c[r.status]++
  return c
})

const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
const dateTime = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const statusText = (s: { status: EwStatus; due?: number }) => {
  if (s.status === 'never') return t.value.statusNever
  if (s.status === 'failed') return t.value.statusFailed
  const due = day(s.due ?? 0)
  return s.status === 'overdue' ? t.value.statusOverdue(due) : s.status === 'dueSoon' ? t.value.statusDueSoon(due) : t.value.statusOk(due)
}
const STATUS: Record<EwStatus, { badge: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger' }> = {
  never: { badge: 'bg-surface-tertiary text-content-secondary', icon: 'content-secondary' },
  ok: { badge: 'bg-success-subtle text-success-on-subtle', icon: 'success' },
  dueSoon: { badge: 'bg-warning-subtle text-warning-on-subtle', icon: 'warning' },
  overdue: { badge: 'bg-danger-subtle text-danger-on-subtle', icon: 'danger' },
  failed: { badge: 'bg-danger-subtle text-danger-on-subtle', icon: 'danger' },
}
const KIND_ICON: Record<EwKind, string> = { eyewash: 'visibility', shower: 'shower', combo: 'emergency' }

// 逾期通知：同一站同一筆最新紀錄只發一次
const warned = new Set<string>()
watch(
  stationRows,
  (rows) => {
    for (const r of rows) {
      if (r.status !== 'overdue') continue
      const key = `${r.station.id}:${r.latest?.id ?? ''}`
      if (warned.has(key)) continue
      warned.add(key)
      emit('overdue', r.station)
    }
  },
  { immediate: true },
)

const stationId = ref<string>('')
const station = computed(() => props.stations.find((s) => s.id === stationId.value))
const marks = reactive<Partial<Record<EwItem, 'ok' | 'ng'>>>({})
const temp = ref<number | null>(null)
const flow = ref<number | null>(null)
const note = ref('')
const markOptions = computed(() => [
  { value: 'ok', label: t.value.pass },
  { value: 'ng', label: t.value.fail },
])

function clearForm(): void {
  for (const k of EW_ITEMS) delete marks[k]
  temp.value = null
  flow.value = null
  note.value = ''
}

/** 選擇要檢查的站 */
function pick(id: string): void {
  if (id === stationId.value) return
  stationId.value = id
  clearForm()
  flash.value = null
}

function setMark(k: EwItem, v: string | number | boolean | undefined): void {
  if (props.disabled) return
  if (v === 'ok' || v === 'ng') marks[k] = v
}

const measure = computed(() => (station.value ? ewMeasureIssues(station.value.kind, temp.value, flow.value) : []))
const failedItems = computed(() => EW_ITEMS.filter((k) => marks[k] === 'ng'))
const stationHistory = computed(() =>
  list.value
    .filter((r) => r.station === stationId.value)
    .sort((a, b) => b.at - a.at)
    .slice(0, props.recentCount),
)

const historyIssues = (r: EwRecord) => {
  const kind = props.stations.find((x) => x.id === r.station)?.kind ?? 'eyewash'
  return [...r.failed.map((x) => t.value.itemLabels[x]), ...ewMeasureIssues(kind, r.temp, r.flow).map((m) => t.value.measureIssues[m])].join(t.value.sep)
}

type Tone = 'idle' | 'ok' | 'bad'
const TONE: Record<Tone, { panel: string; icon: 'content-secondary' | 'success' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary text-content-primary', icon: 'content-secondary', glyph: 'checklist' },
  ok: { panel: 'border-stroke-light bg-surface-primary text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  bad: { panel: 'border-danger bg-danger-subtle text-danger-on-subtle', icon: 'danger', glyph: 'error' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const issues = [...failedItems.value.map((k) => t.value.itemLabels[k]), ...measure.value.map((m) => t.value.measureIssues[m])]
  if (issues.length) return { text: t.value.willFail(issues.join(t.value.sep)), tone: 'bad' }
  const left = EW_ITEMS.filter((k) => !marks[k]).length
  if (left) return { text: t.value.left(left), tone: 'idle' }
  return { text: t.value.allOk, tone: 'ok' }
})
const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? live.value.tone)
const message = computed(() => flash.value?.text ?? live.value.text)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

/** 記錄檢查結果 */
function record(): EwRecord | null {
  if (props.disabled) return null
  const bools = Object.fromEntries(EW_ITEMS.filter((k) => marks[k]).map((k) => [k, marks[k] === 'ok'])) as Partial<Record<EwItem, boolean>>
  const kind = checkEwRecord(station.value, bools)
  if (kind) {
    show(t.value[kind], 'bad')
    emit('reject', kind)
    return null
  }
  const st = station.value as EwStation
  const at = Date.now()
  now.value = at
  const rec: EwRecord = {
    id: nextEwId(list.value, at),
    at,
    station: st.id,
    failed: [...failedItems.value],
    ...(typeof temp.value === 'number' ? { temp: temp.value } : {}),
    ...(typeof flow.value === 'number' ? { flow: flow.value } : {}),
    pass: failedItems.value.length === 0 && measure.value.length === 0,
    ...(note.value.trim() ? { note: note.value.trim() } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('record', rec)
  clearForm()
  if (rec.pass) show(t.value.recorded(st.name), 'ok')
  else {
    emit('fail', rec)
    show(t.value.recordedFail(st.name), 'bad')
  }
  return rec
}

onBeforeUnmount(() => {
  if (tick) clearInterval(tick)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ pick, record })
</script>
