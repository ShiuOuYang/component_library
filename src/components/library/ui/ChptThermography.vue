<template>
  <div class="flex flex-col gap-3" data-thg-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div class="flex flex-col gap-3">
        <div v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-thg-form>
          <ChptSelect v-model="pointId" :options="pointOptions" :label="t.point" :placeholder="t.pointPh" size="sm" full-width data-thg-select />
          <span v-if="point" class="text-xs text-content-secondary" data-thg-spec>{{ pointSpec(point) }}</span>
          <ChptSegmented :model-value="refKind" :options="refOptions" size="sm" :aria-label="t.refKind" data-thg-refkind @update:model-value="(v: string | number | boolean) => (refKind = v === 'ambient' ? 'ambient' : 'similar')" />
          <div class="grid grid-cols-3 gap-2">
            <ChptInputNumber v-model="hot" signed :label="t.hot" unit="°C" :step="0.1" :controls="false" size="sm" full-width data-thg-hot />
            <ChptInputNumber v-model="refTemp" signed :label="refKind === 'similar' ? t.refSimilar : t.refAmbient" unit="°C" :step="0.1" :controls="false" size="sm" full-width data-thg-ref />
            <ChptInputNumber v-model="load" :label="t.load" unit="%" :min="1" :max="200" :step="1" :controls="false" size="sm" full-width data-thg-load />
          </div>
          <ChptInput v-model="note" size="sm" full-width :label="t.note" :placeholder="t.notePh" data-thg-note />
        </div>

        <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-thg-result :data-tone="tone">
          <div v-if="ev" class="flex flex-wrap items-end gap-x-6 gap-y-2">
            <span class="flex min-w-[8rem] flex-col">
              <span class="text-xs text-content-secondary">{{ t.delta }}</span>
              <span class="text-4xl font-bold tabular-nums" :class="TONE[tone].text" data-thg-delta>{{ ev.delta }}°C</span>
            </span>
            <span v-if="ev.corrected !== ev.delta" class="flex flex-col">
              <span class="text-xs text-content-secondary">{{ t.corrected }}</span>
              <span class="text-lg font-semibold tabular-nums text-content-primary" data-thg-corrected>{{ ev.corrected }}°C</span>
            </span>
            <span class="rounded-full px-2.5 py-1 text-sm font-semibold" :class="BADGE[ev.priority]" data-thg-priority :data-priority="ev.priority">{{ pLabel(ev.priority) }}</span>
          </div>
          <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-thg-message>
            <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
            <span class="min-w-0 flex-1 break-words">{{ message }}</span>
          </p>
          <ul v-if="ev && (ev.overMax || ev.lowLoad)" class="flex list-disc flex-col gap-0.5 pl-5 text-xs text-content-secondary" data-thg-notes>
            <li v-if="ev.overMax" data-thg-overmax>{{ t.overMax(point?.maxTemp ?? 0) }}</li>
            <li v-if="ev.lowLoad" data-thg-lowload>{{ t.lowLoad(lowLoad) }}</li>
          </ul>
          <ChptButton v-if="!disabled" size="sm" color="primary" icon="save" class="self-start" data-thg-record @click="record()">{{ t.record }}</ChptButton>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.open(open.length) }}</span>
          <p v-if="!open.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-content-secondary" data-thg-open-empty>{{ t.openEmpty }}</p>
          <ul v-else class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.open(open.length)" data-thg-open>
            <li v-for="f in open" :key="f.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-thg-finding="f.id" :data-priority="f.priority" :data-overdue="isOverdue(f)">
              <span class="rounded-full px-2 py-0.5 text-xs font-semibold" :class="BADGE[f.priority]">{{ pLabel(f.priority) }}</span>
              <span class="min-w-[8rem] flex-1">
                <span class="block break-words text-content-primary">{{ pointName(f.pointId) }}</span>
                <span class="block text-xs tabular-nums" :class="isOverdue(f) ? 'font-semibold text-danger-on-subtle' : 'text-content-secondary'">{{ t.findingText(f.delta, dueLabel(f)) }}</span>
                <span v-if="f.note" class="block break-words text-xs text-content-secondary">{{ f.note }}</span>
              </span>
              <ChptButton v-if="!disabled" size="xs" color="secondary" icon="build" :data-thg-resolve="f.id" @click="resolve(f.id)">{{ t.resolveBtn }}</ChptButton>
            </li>
          </ul>
        </div>

        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.points }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.points" data-thg-points>
            <li v-for="row in rows" :key="row.point.id" class="border-b border-stroke-light last:border-b-0">
              <button
                type="button"
                class="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-left text-sm hover:bg-surface-secondary disabled:cursor-default aria-disabled:cursor-default"
                :class="row.point.id === pointId ? 'bg-surface-secondary' : ''"
                :aria-pressed="row.point.id === pointId"
                v-disabled="disabled"
                :data-thg-point="row.point.id"
                :data-priority="row.last?.priority ?? 'never'"
                @click="select(row.point.id)"
              >
                <span class="min-w-[8rem] flex-1">
                  <span class="block break-words text-content-primary">{{ row.point.name }}</span>
                  <span class="block text-xs text-content-secondary">{{ row.last ? t.lastText(row.last.delta, day(row.last.at)) : t.never }}</span>
                </span>
                <span v-if="row.last" class="rounded-full px-2 py-0.5 text-xs" :class="BADGE[row.last.priority]">{{ pLabel(row.last.priority) }}</span>
              </button>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptThermography - 紅外線熱影像巡檢
 *
 * 選擇巡檢點後輸入熱點溫度、參考溫度（同類元件或環境）與負載率，依 NETA 溫差表分成 4 個優先等級，
 * 記錄發現並依等級排定修復期限；右側列出待處理的發現（可標記已修復）與各巡檢點最近結果。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkThermoReading,
  nextThermoId,
  THERMO_DUE_DAYS,
  thermoEvaluate,
  thermoOpenFindings,
  type ThermoFinding,
  type ThermoPoint,
  type ThermoPriority,
  type ThermoReading,
  type ThermoRefKind,
  type ThermoRejectKind,
} from '../shared/thermography'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 巡檢點 */
    points: ThermoPoint[]
    /** 發現紀錄（v-model） */
    modelValue?: ThermoFinding[]
    /** 1～4 級的修復期限（天） */
    dueDays?: Record<1 | 2 | 3 | 4, number>
    /** 負載低於幾 % 提示換算不可靠 */
    lowLoad?: number
    operator?: string
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    dueDays: () => ({ ...THERMO_DUE_DAYS }),
    lowLoad: 40,
    operator: '',
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', findings: ThermoFinding[]): void
  /** 記錄一筆量測 */
  (e: 'record', finding: ThermoFinding): void
  /** 1 級：需立即處理 */
  (e: 'critical', finding: ThermoFinding): void
  /** 標記已修復 */
  (e: 'resolve', finding: ThermoFinding): void
  (e: 'reject', kind: ThermoRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.thermography)
useKeepFocus()

const list = shallowRef<ThermoFinding[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const pointId = ref<string | undefined>(undefined)
const refKind = ref<ThermoRefKind>('similar')
const hot = ref<number | null>(null)
const refTemp = ref<number | null>(null)
const load = ref<number | null>(null)
const note = ref('')

const pointOptions = computed(() => props.points.map((p) => ({ value: p.id, label: p.name })))
const refOptions = computed(() => (['similar', 'ambient'] as const).map((v) => ({ value: v, label: t.value.refKinds[v] })))
const point = computed(() => props.points.find((p) => p.id === pointId.value))
const pointName = (id: string) => props.points.find((p) => p.id === id)?.name ?? id
const pointSpec = (p: ThermoPoint) =>
  [t.value.components[p.component], p.location, p.maxTemp !== undefined ? t.value.maxTempText(p.maxTemp) : ''].filter(Boolean).join('・')

function select(id: string): void {
  if (props.disabled) return
  pointId.value = id
}
watch(pointId, () => {
  hot.value = null
  refTemp.value = null
  load.value = null
  note.value = ''
})

const reading = computed<ThermoReading | null>(() =>
  checkThermoReading({ hot: hot.value, ref: refTemp.value, load: load.value }) ? null : { hot: hot.value ?? 0, ref: refTemp.value ?? 0, refKind: refKind.value, load: load.value },
)
const ev = computed(() => (point.value && reading.value ? thermoEvaluate(reading.value, point.value, { lowLoad: props.lowLoad }) : null))

const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 60_000)
const open = computed(() => thermoOpenFindings(list.value))
const isOverdue = (f: ThermoFinding) => f.dueAt !== undefined && f.dueAt < now.value
const rows = computed(() => {
  const last = new Map<string, ThermoFinding>()
  for (const f of list.value) {
    const cur = last.get(f.pointId)
    if (!cur || f.at > cur.at) last.set(f.pointId, f)
  }
  return props.points.map((p) => ({ point: p, last: last.get(p.id) }))
})

const pad = (x: number) => String(x).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
const dueLabel = (f: ThermoFinding) => (f.dueAt === undefined ? '' : f.dueAt <= f.at ? t.value.dueNow : t.value.dueText(day(f.dueAt)))

const pLabel = (p: ThermoPriority) => t.value.priorities[`p${p}` as const]
const BADGE: Record<ThermoPriority, string> = {
  0: 'bg-success-subtle text-success-on-subtle',
  1: 'bg-danger text-content-on-solid',
  2: 'bg-danger-subtle text-danger-on-subtle',
  3: 'bg-warning-subtle text-warning-on-subtle',
  4: 'bg-surface-tertiary text-content-secondary',
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'thermostat' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'local_fire_department' },
}
const PRIORITY_TONE: Record<ThermoPriority, Tone> = { 0: 'ok', 1: 'bad', 2: 'bad', 3: 'warn', 4: 'warn' }
const live = computed<{ text: string; tone: Tone }>(() => {
  const e = ev.value
  if (!e) return { text: t.value.start, tone: 'idle' }
  return { text: t.value.actions[`p${e.priority}` as const], tone: PRIORITY_TONE[e.priority] }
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
function reject(kind: ThermoRejectKind, text: string): null {
  show(text, 'bad')
  emit('reject', kind)
  return null
}
function commit(next: ThermoFinding[]): void {
  list.value = next
  emit('update:modelValue', next)
}

/** 記錄目前讀值 */
function record(): ThermoFinding | null {
  if (props.disabled) return null
  const p = point.value
  const e = ev.value
  if (!p) return reject('noPoint', t.value.noPoint)
  if (!e || !reading.value) return reject('noReadings', t.value.noReadings)
  const at = Date.now()
  now.value = at
  const f: ThermoFinding = {
    id: nextThermoId(list.value, at),
    pointId: p.id,
    at,
    reading: { ...reading.value },
    ...e,
    ...(e.priority > 0 ? { dueAt: at + props.dueDays[e.priority as 1 | 2 | 3 | 4] * 86_400_000 } : {}),
    ...(note.value.trim() ? { note: note.value.trim() } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit([...list.value, f])
  emit('record', f)
  if (f.priority === 1) emit('critical', f)
  show(t.value.recorded(p.name, pLabel(f.priority)), PRIORITY_TONE[f.priority])
  hot.value = null
  refTemp.value = null
  load.value = null
  note.value = ''
  return f
}

/** 標記發現已修復 */
function resolve(id: string): ThermoFinding | null {
  if (props.disabled) return null
  const i = list.value.findIndex((f) => f.id === id)
  if (i < 0) return reject('notFound', t.value.notFound)
  if (list.value[i].resolvedAt !== undefined) return reject('resolved', t.value.alreadyResolved)
  const next = list.value.slice()
  next[i] = { ...next[i], resolvedAt: Date.now() }
  commit(next)
  emit('resolve', next[i])
  show(t.value.resolved(pointName(next[i].pointId)), 'ok')
  return next[i]
}

/** 直接設定讀值（測試或與熱像儀串接用） */
function setReading(r: { hot?: number | null; ref?: number | null; refKind?: ThermoRefKind; load?: number | null; note?: string }): void {
  if ('hot' in r) hot.value = r.hot ?? null
  if ('ref' in r) refTemp.value = r.ref ?? null
  if (r.refKind) refKind.value = r.refKind
  if ('load' in r) load.value = r.load ?? null
  if (r.note !== undefined) note.value = r.note
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ record, resolve, select, setReading, evaluation: ev, open })
</script>
