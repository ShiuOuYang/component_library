<template>
  <div class="flex flex-col gap-3" data-mtbf-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div class="flex flex-wrap items-end gap-2">
      <ChptSelect v-model="filter" :options="filterOptions" :label="t.filter" size="sm" class="w-52" data-mtbf-filter />
      <ChptSegmented :model-value="period" :options="periodOptions" size="sm" :aria-label="t.period" data-mtbf-period @update:model-value="(v: string | number | boolean) => (period = Number(v))" />
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" data-mtbf-summary :data-tone="tone">
      <dl class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div class="flex flex-col" data-mtbf-kpi="failures">
          <dt class="text-xs text-content-secondary">{{ t.kpi.failures }}</dt>
          <dd class="text-xl font-bold tabular-nums text-content-primary">{{ stats.failures }}</dd>
        </div>
        <div class="flex flex-col" data-mtbf-kpi="mtbf">
          <dt class="text-xs text-content-secondary">{{ t.kpi.mtbf }}</dt>
          <dd class="text-xl font-bold tabular-nums text-content-primary">{{ mtbfHours(stats.mtbf) }} <span class="text-xs font-normal text-content-secondary">{{ t.hours }}</span></dd>
        </div>
        <div class="flex flex-col" data-mtbf-kpi="mttr">
          <dt class="text-xs text-content-secondary">{{ t.kpi.mttr }}</dt>
          <dd class="text-xl font-bold tabular-nums text-content-primary">{{ mtbfHours(stats.mttr) }} <span class="text-xs font-normal text-content-secondary">{{ t.hours }}</span></dd>
        </div>
        <div class="flex flex-col" data-mtbf-kpi="availability">
          <dt class="text-xs text-content-secondary">{{ t.kpi.availability }}</dt>
          <dd class="text-xl font-bold tabular-nums" :class="stats.availability < availabilityTarget ? 'text-danger-on-subtle' : 'text-content-primary'">{{ pct(stats.availability) }}%</dd>
        </div>
      </dl>
      <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" role="status" data-mtbf-message>
        <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ message }}</span>
      </p>
    </div>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <div class="flex flex-col gap-3">
        <form v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-mtbf-form @submit.prevent="downFromForm()">
          <ChptSelect v-model="formAsset" :options="assetOptions" :label="t.asset" :placeholder="t.assetPh" size="sm" data-mtbf-asset />
          <ChptInput v-model="cause" size="sm" full-width :label="t.cause" :placeholder="t.causePh" data-mtbf-cause />
          <div v-if="causes.length" class="flex flex-wrap gap-1.5">
            <ChptButton v-for="c in causes" :key="c" size="xs" color="secondary" :data-mtbf-quick="c" @click="cause = c">{{ c }}</ChptButton>
          </div>
          <ChptButton type="submit" size="sm" color="danger" icon="report" class="self-start" data-mtbf-down>{{ t.logDown }}</ChptButton>
        </form>

        <div v-if="openEvents.length" class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.openTitle(openEvents.length) }}</span>
          <ul class="flex flex-col rounded-lg border border-danger bg-danger-subtle" data-mtbf-open>
            <li v-for="e in openEvents" :key="e.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-mtbf-open-item="e.id">
              <span class="min-w-0 flex-1 break-words font-medium text-danger-on-subtle">{{ assetName(e.asset) }}・{{ e.cause }}</span>
              <span class="tabular-nums text-xs text-danger-on-subtle" data-mtbf-open-for>{{ t.downFor(mtbfHours(now - e.downAt)) }}</span>
              <ChptButton v-if="!disabled" size="xs" color="success" icon="play_arrow" :data-mtbf-up="e.id" @click="up(e.id)">{{ t.up }}</ChptButton>
            </li>
          </ul>
        </div>
      </div>

      <div class="flex flex-col gap-3">
        <div v-if="topCauses.length" class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.topCauses }}</span>
          <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" data-mtbf-causes>
            <li v-for="c in topCauses" :key="c.cause" class="flex items-center justify-between gap-3 border-b border-stroke-light px-3 py-1.5 text-sm last:border-b-0" :data-mtbf-cause-row="c.cause">
              <span class="min-w-0 break-words text-content-primary">{{ c.cause }}</span>
              <span class="shrink-0 tabular-nums text-content-secondary">{{ t.causeRow(c.count, mtbfHours(c.downtime)) }}</span>
            </li>
          </ul>
        </div>
        <div class="flex flex-col gap-1">
          <span class="text-sm font-medium text-content-secondary">{{ t.recent }}</span>
          <p v-if="!recent.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-content-secondary" data-mtbf-empty>{{ t.empty }}</p>
          <ul v-else class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" data-mtbf-recent>
            <li v-for="e in recent" :key="e.id" class="flex flex-col gap-0.5 border-b border-stroke-light px-3 py-1.5 text-sm last:border-b-0" :data-mtbf-event="e.id">
              <span class="break-words text-content-primary">{{ assetName(e.asset) }}・{{ e.cause }}</span>
              <span class="text-xs tabular-nums text-content-secondary">{{ stamp(e.downAt) }}・{{ e.upAt === undefined ? t.ongoing : t.duration(mtbfHours(e.upAt - e.downAt)) }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptMtbfTracker - 設備故障間隔
 *
 * 登錄設備故障停機與復機，依設備與期間（7／30／90 天）算出故障次數、MTBF、MTTR 與可用率，
 * 對照可用率目標，列出停機中的設備與主要故障原因。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { mtbfHours, mtbfStats, mtbfTopCauses, nextFailureId, type MtbfEvent, type MtbfRejectKind } from '../shared/mtbf'
import { useKeepFocus } from '../shared/useKeepFocus'

export interface MtbfAsset {
  id: string
  name: string
}

const props = withDefaults(
  defineProps<{
    /** 設備清單 */
    assets?: MtbfAsset[]
    /** 故障停機紀錄（v-model） */
    modelValue?: MtbfEvent[]
    /** 預設統計期間（天）：7、30 或 90 */
    days?: number
    /** 可用率目標 0–1 */
    availabilityTarget?: number
    /** 常見故障原因快速選擇 */
    causes?: string[]
    /** 登錄人員，寫入紀錄 by */
    operator?: string
    /** 停機時間更新間隔 ms */
    tick?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    assets: () => [],
    modelValue: () => [],
    days: 30,
    availabilityTarget: 0.95,
    causes: () => [],
    operator: '',
    tick: 60_000,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', events: MtbfEvent[]): void
  (e: 'down', event: MtbfEvent): void
  (e: 'up', event: MtbfEvent): void
  (e: 'reject', kind: MtbfRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.mtbfTracker)
useKeepFocus()

const list = shallowRef<MtbfEvent[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const DAY = 86_400_000
const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), props.tick)

const filter = ref<string | number | null>('')
const period = ref<number>(props.days)
const filterOptions = computed(() => [{ label: t.value.allAssets, value: '' }, ...props.assets.map((a) => ({ label: a.name, value: a.id }))])
const assetOptions = computed(() => props.assets.map((a) => ({ label: a.name, value: a.id })))
const periodOptions = computed(() => [7, 30, 90].map((d) => ({ label: t.value.periods(d), value: d })))
const assetName = (id: string) => props.assets.find((a) => a.id === id)?.name ?? id

const scoped = computed(() => (filter.value ? list.value.filter((e) => e.asset === filter.value) : list.value))
const from = computed(() => now.value - period.value * DAY)
const assetCount = computed(() => (filter.value ? 1 : Math.max(1, props.assets.length)))
const stats = computed(() => mtbfStats(scoped.value, from.value, now.value, assetCount.value))
const topCauses = computed(() => mtbfTopCauses(scoped.value, from.value, now.value))
const openEvents = computed(() => scoped.value.filter((e) => e.upAt === undefined))
const recent = computed(() =>
  scoped.value
    .filter((e) => e.downAt >= from.value)
    .slice()
    .sort((a, b) => b.downAt - a.downAt)
    .slice(0, 5),
)

const pct = (v: number) => (v * 100).toFixed(1)
const pad = (n: number) => String(n).padStart(2, '0')
function stamp(ms: number): string {
  const d = new Date(ms)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

type Tone = 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'build' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'trending_down' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const s = stats.value
  const target = String(Math.round(props.availabilityTarget * 1000) / 10)
  if (s.availability < props.availabilityTarget) return { text: t.value.below(pct(s.availability), target), tone: 'bad' }
  if (s.open) return { text: t.value.downNow(s.open), tone: 'warn' }
  if (!s.failures) return { text: t.value.noFailure(period.value), tone: 'ok' }
  return { text: t.value.meets(pct(s.availability), target), tone: 'ok' }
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
function reject(kind: MtbfRejectKind, text?: string): null {
  show(text ?? (t.value[kind as 'noAsset' | 'noCause' | 'notDown'] as string), 'bad')
  emit('reject', kind)
  return null
}
function commit(next: MtbfEvent[]): void {
  list.value = next
  emit('update:modelValue', next)
}

/** 登錄一台設備故障停機 */
function down(asset: string, why: string): MtbfEvent | null {
  if (props.disabled) return null
  if (!props.assets.some((a) => a.id === asset)) return reject('noAsset')
  const c = why.trim()
  if (!c) return reject('noCause')
  if (list.value.some((e) => e.asset === asset && e.upAt === undefined)) return reject('alreadyDown', t.value.alreadyDown(assetName(asset)))
  const at = Date.now()
  now.value = at
  const ev: MtbfEvent = { id: nextFailureId(list.value, at), asset, downAt: at, cause: c, ...(props.operator ? { by: props.operator } : {}) }
  commit([...list.value, ev])
  emit('down', ev)
  show(t.value.wentDown(assetName(asset), c), 'warn')
  return ev
}

/** 復機：結束一筆停機 */
function up(id: string): MtbfEvent | null {
  if (props.disabled) return null
  const i = list.value.findIndex((e) => e.id === id && e.upAt === undefined)
  if (i < 0) return reject('notDown')
  const at = Date.now()
  now.value = at
  const ev: MtbfEvent = { ...list.value[i], upAt: at }
  const next = list.value.slice()
  next[i] = ev
  commit(next)
  emit('up', ev)
  show(t.value.wentUp(assetName(ev.asset), mtbfHours(at - ev.downAt)), 'ok')
  return ev
}

const formAsset = ref<string | number | null>(null)
const cause = ref('')
function downFromForm(): void {
  if (down(String(formAsset.value ?? ''), cause.value)) {
    cause.value = ''
    formAsset.value = null
  }
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ down, up, stats })
</script>
