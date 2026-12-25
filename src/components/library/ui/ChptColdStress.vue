<template>
  <div class="flex flex-col gap-3" data-chpt-cold-stress>
    <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="RISK[schedule.cease ? 'extreme' : risk].panel" role="status" data-cw-panel :data-risk="risk">
      <div class="grid grid-cols-2 gap-2 sm:max-w-md">
        <ChptInputNumber :model-value="temp" signed :step="1" :controls="false" unit="°C" :label="t.temperature" size="sm" full-width :disabled="disabled" data-cw-temp @update:model-value="setTemp" />
        <ChptInputNumber :model-value="wind" :min="0" :step="1" :controls="false" unit="km/h" :label="t.wind" size="sm" full-width :disabled="disabled" data-cw-wind @update:model-value="setWind" />
      </div>
      <div class="flex flex-wrap items-end gap-x-6 gap-y-2">
        <span class="flex flex-col">
          <span class="text-xs text-content-secondary">{{ t.windChill }}</span>
          <span class="text-3xl font-bold tabular-nums" :class="RISK[risk].text" data-cw-wct>{{ wct }}<span class="text-sm font-normal text-content-secondary"> °C</span></span>
        </span>
        <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="RISK[risk].chip" data-cw-risk>{{ t.risks[risk] }}</span>
      </div>
      <p class="flex items-start gap-2 text-sm font-semibold" :class="schedule.cease ? 'text-danger-on-subtle' : 'text-content-primary'" data-cw-schedule>
        <ChptIcon :size="20" :color="schedule.cease ? 'danger' : 'accent'">{{ schedule.cease ? 'block' : 'ac_unit' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ scheduleText }}</span>
      </p>
    </div>

    <form v-if="!disabled" class="flex flex-wrap items-end gap-2" :aria-label="t.enter" data-cw-form @submit.prevent="enter()">
      <div class="w-56 max-w-full">
        <ChptInput v-model="personInput" size="sm" full-width :label="t.person" :placeholder="t.personPh" data-cw-person />
      </div>
      <ChptButton type="submit" size="sm" color="primary" icon="login" :disabled="schedule.cease" data-cw-enter>{{ t.enter }}</ChptButton>
    </form>
    <p v-if="flash" class="text-sm font-medium" :class="flash.ok ? 'text-success-on-subtle' : 'text-danger-on-subtle'" role="status" data-cw-message>{{ flash.text }}</p>

    <div class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.insideTitle(inside.length) }}</span>
      <p v-if="!inside.length" class="rounded-lg border border-dashed border-stroke-light px-3 py-3 text-center text-sm text-content-tertiary" data-cw-empty>{{ t.nobody }}</p>
      <ul v-else class="grid gap-2 grid-cols-1 sm:grid-cols-2" :aria-label="t.insideTitle(inside.length)" data-cw-inside>
        <li v-for="e in inside" :key="e.id" class="flex flex-col gap-1.5 rounded-lg border p-3" :class="isOver(e) ? 'border-danger bg-danger-subtle' : 'border-stroke-light bg-surface-primary'" :data-cw-entry="e.person" :data-over="isOver(e) || undefined">
          <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span class="min-w-[6rem] flex-1 break-words font-medium text-content-primary">{{ e.person }}</span>
            <span class="text-lg font-semibold tabular-nums" :class="isOver(e) ? 'text-danger-on-subtle' : 'text-content-primary'" data-cw-time>{{ timeText(e) }}</span>
          </div>
          <div v-if="e.maxWork" class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
            <span class="block h-full rounded-full" :class="isOver(e) ? 'bg-danger-solid' : 'bg-accent-solid'" :style="{ width: `${Math.min(100, (elapsed(e) / (e.maxWork * 60_000)) * 100)}%` }" />
          </div>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="text-xs text-content-secondary">{{ t.since(clock(e.at)) }}</span>
            <ChptButton v-if="!disabled" size="xs" is-outline color="secondary" icon="logout" :data-cw-exit="e.person" @click="exit(e.person)">{{ t.exit }}</ChptButton>
          </div>
        </li>
      </ul>
    </div>

    <div v-if="warming.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.warmingTitle }}</span>
      <ul class="flex flex-wrap gap-2" :aria-label="t.warmingTitle" data-cw-warming>
        <li v-for="w in warming" :key="w.person" class="flex items-center gap-1.5 rounded-full bg-warning-subtle px-3 py-1 text-sm text-warning-on-subtle" :data-cw-warm="w.person">
          <ChptIcon :size="16" color="current">local_cafe</ChptIcon>
          <span>{{ t.warmingItem(w.person, mmss(w.left)) }}</span>
        </li>
      </ul>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-cw-history>
        <li v-for="e in recent" :key="e.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-cw-record="e.id">
          <span class="min-w-[6rem] flex-1 break-words text-content-primary">{{ e.person }}</span>
          <span class="tabular-nums" :class="e.maxWork && (e.out ?? 0) - e.at > e.maxWork * 60_000 ? 'text-danger-on-subtle' : 'text-content-secondary'">{{ t.stayed(Math.round(((e.out ?? 0) - e.at) / 60_000)) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ clock(e.at) }}–{{ clock(e.out ?? 0) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptColdStress - 寒冷作業
 *
 * 輸入氣溫與風速，算出風寒溫度、凍傷風險與作息（每段最長作業時間、4 小時內暖身次數）；
 * 記錄人員進出冷區，超過每段最長時間標紅並發出一次 overdue，出冷區後要暖身滿才能再進入。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkColdEnter,
  coldInside,
  coldRisk,
  coldSchedule,
  coldWarmupLeft,
  nextColdId,
  windChill,
  type ColdEntry,
  type ColdRejectKind,
  type ColdRisk,
} from '../shared/coldStress'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 進出紀錄（v-model） */
    modelValue?: ColdEntry[]
    /** 氣溫 °C（v-model:temperature） */
    temperature?: number
    /** 風速 km/h（v-model:wind），含風扇、車輛移動造成的氣流 */
    wind?: number
    /** 出冷區後的暖身分鐘數 */
    warmupMinutes?: number
    /** 記錄人 */
    operator?: string
    /** 顯示最近幾筆 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    temperature: -25,
    wind: 0,
    warmupMinutes: 10,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', entries: ColdEntry[]): void
  (e: 'update:temperature', temp: number): void
  (e: 'update:wind', wind: number): void
  /** 進入冷區 */
  (e: 'enter', entry: ColdEntry): void
  /** 離開冷區 */
  (e: 'exit', entry: ColdEntry): void
  /** 超過每段最長作業時間，每次進入只發一次 */
  (e: 'overdue', entry: ColdEntry): void
  /** 被擋下 */
  (e: 'reject', kind: ColdRejectKind, person: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.coldStress)
useKeepFocus()

const list = shallowRef<ColdEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const temp = ref(props.temperature)
const wind = ref(props.wind)
watch(
  () => props.temperature,
  (v) => (temp.value = v),
)
watch(
  () => props.wind,
  (v) => (wind.value = v),
)
function setTemp(v: number | null): void {
  if (typeof v !== 'number') return
  temp.value = v
  emit('update:temperature', v)
}
function setWind(v: number | null): void {
  if (typeof v !== 'number') return
  wind.value = Math.max(0, v)
  emit('update:wind', wind.value)
}

const wct = computed(() => windChill(temp.value, wind.value))
const risk = computed<ColdRisk>(() => coldRisk(wct.value))
const schedule = computed(() => coldSchedule(temp.value, wind.value))
const scheduleText = computed(() => {
  const s = schedule.value
  if (s.cease) return t.value.cease
  if (s.maxWork === null) return t.value.normal(props.warmupMinutes)
  return t.value.limited(s.maxWork, s.breaks, props.warmupMinutes)
})

const RISK: Record<ColdRisk, { panel: string; text: string; chip: string }> = {
  low: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', chip: 'bg-success-subtle text-success-on-subtle' },
  moderate: { panel: 'border-stroke-light bg-surface-primary', text: 'text-accent-on-subtle', chip: 'bg-accent-subtle text-accent-on-subtle' },
  high: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', chip: 'bg-warning-solid text-content-on-solid' },
  veryHigh: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', chip: 'bg-warning-solid text-content-on-solid' },
  severe: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', chip: 'bg-danger-solid text-content-on-solid' },
  extreme: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', chip: 'bg-danger-solid text-content-on-solid' },
}

const now = ref(Date.now())
const inside = computed(() => coldInside(list.value).sort((a, b) => a.at - b.at))
const elapsed = (e: ColdEntry) => Math.max(0, now.value - e.at)
const isOver = (e: ColdEntry) => e.maxWork !== null && elapsed(e) > e.maxWork * 60_000

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const mmss = (ms: number) => {
  const s = Math.max(0, Math.ceil(ms / 1000))
  return `${Math.floor(s / 60)}:${pad(s % 60)}`
}
function timeText(e: ColdEntry): string {
  if (e.maxWork === null) return t.value.elapsed(mmss(elapsed(e)))
  const left = e.maxWork * 60_000 - elapsed(e)
  return left >= 0 ? t.value.left(mmss(left)) : t.value.over(mmss(-left))
}

const warming = computed(() => {
  const people = new Set(list.value.filter((e) => e.out !== undefined).map((e) => e.person))
  const insideNow = new Set(inside.value.map((e) => e.person))
  return [...people]
    .filter((p) => !insideNow.has(p))
    .map((person) => ({ person, left: coldWarmupLeft(list.value, person, now.value, props.warmupMinutes) }))
    .filter((w) => w.left > 0)
})
const recent = computed(() =>
  list.value
    .filter((e) => e.out !== undefined)
    .sort((a, b) => (b.out ?? 0) - (a.out ?? 0))
    .slice(0, props.recentCount),
)

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
function commit(next: ColdEntry[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const personInput = ref('')

/** 進入冷區；不給人員時用輸入框 */
function enter(person?: string): ColdEntry | null {
  if (props.disabled) return null
  const p = (person ?? personInput.value).trim()
  now.value = Date.now()
  const kind = checkColdEnter(list.value, p, now.value, schedule.value, props.warmupMinutes)
  if (kind) {
    const text =
      kind === 'warmingUp'
        ? t.value.warmingUp(p, mmss(coldWarmupLeft(list.value, p, now.value, props.warmupMinutes)))
        : kind === 'inside'
          ? t.value.inside(p)
          : kind === 'cease'
            ? t.value.cease
            : t.value.noPerson
    show(text, false)
    emit('reject', kind, p)
    return null
  }
  const e: ColdEntry = { id: nextColdId(list.value, now.value), person: p, at: now.value, maxWork: schedule.value.maxWork, ...(props.operator ? { by: props.operator } : {}) }
  commit([...list.value, e])
  emit('enter', e)
  show(e.maxWork === null ? t.value.entered(p) : t.value.enteredLimit(p, e.maxWork), true)
  if (person === undefined) personInput.value = ''
  return e
}

/** 離開冷區 */
function exit(person: string): ColdEntry | null {
  if (props.disabled) return null
  now.value = Date.now()
  const cur = coldInside(list.value).find((e) => e.person === person)
  if (!cur) {
    show(t.value.notInside(person), false)
    emit('reject', 'notInside', person)
    return null
  }
  const done: ColdEntry = { ...cur, out: now.value }
  commit(list.value.map((e) => (e.id === cur.id ? done : e)))
  emit('exit', done)
  show(t.value.exited(person, props.warmupMinutes), true)
  return done
}

const warned = new Set<string>()
function tick(): void {
  now.value = Date.now()
  for (const e of inside.value) {
    if (isOver(e) && !warned.has(e.id)) {
      warned.add(e.id)
      emit('overdue', e)
      show(t.value.overdue(e.person), false)
    }
  }
}
let timer: ReturnType<typeof setInterval> | null = null
onMounted(() => {
  timer = setInterval(tick, 1000)
})
onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ enter, exit, schedule, windChill: wct })
</script>
