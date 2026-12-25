<template>
  <div class="flex flex-col gap-3" data-ev-root>
    <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>

    <div v-if="!active" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-primary p-3" data-ev-idle>
      <span class="text-sm text-content-secondary" data-ev-roster-count>{{ t.rosterCount(roster.length) }}</span>
      <div v-if="!disabled" class="flex flex-wrap items-center gap-3">
        <ChptButton size="md" color="danger" icon="campaign" data-ev-start @click="start()">{{ t.start }}</ChptButton>
        <ChptSwitch v-model="isDrill" size="sm" :label="t.drillLabel" data-ev-drill />
      </div>
    </div>

    <template v-else>
      <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-ev-status :data-tone="tone">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="flex flex-col">
            <span class="text-xs text-content-secondary">{{ active.drill ? t.drillBadge : t.realBadge }} · {{ active.id }}</span>
            <span class="text-3xl font-bold tabular-nums sm:text-4xl" :class="TONE[tone].text" data-ev-elapsed>{{ musterElapsed(now - active.startedAt) }}</span>
            <span class="text-xs text-content-secondary">{{ t.target(targetMinutes) }}</span>
          </div>
          <dl class="grid grid-cols-3 gap-3 text-center text-sm">
            <div v-for="k in COUNT_KEYS" :key="k" class="flex flex-col" :data-ev-count="k">
              <dt class="text-xs text-content-secondary">{{ t.counts[k] }}</dt>
              <dd class="text-xl font-bold tabular-nums" :class="COUNT_CLS[k]">{{ summary[k] }}</dd>
            </div>
          </dl>
        </div>
        <div class="flex h-2 w-full overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
          <div class="h-full bg-success" :style="{ width: pct(summary.safe) }" />
          <div class="h-full bg-accent" :style="{ width: pct(summary.away) }" />
        </div>
        <p class="flex items-start gap-2 text-sm font-semibold" :class="TONE[tone].text" data-ev-message>
          <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
          <span class="min-w-0 flex-1 break-words">{{ message }}</span>
        </p>
      </div>

      <div class="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div class="flex flex-col gap-3">
          <form v-if="!disabled" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-ev-form @submit.prevent="mark(query)">
            <div class="flex flex-wrap items-end gap-2">
              <ChptInput v-model="query" code size="md" class="min-w-[10rem] flex-1" full-width :label="t.search" :placeholder="t.searchPh" data-ev-query />
              <ChptButton type="submit" size="md" color="success" icon="how_to_reg" data-ev-confirm>{{ t.confirm }}</ChptButton>
            </div>
            <ChptSelect v-if="points.length" v-model="point" size="sm" :label="t.point" :options="points.map((p) => ({ label: p, value: p }))" data-ev-point />
            <div v-if="candidates.length" class="flex flex-col gap-1" data-ev-candidates>
              <span class="text-xs text-content-secondary">{{ t.pick }}</span>
              <div class="flex flex-wrap gap-1.5">
                <ChptButton v-for="p in candidates" :key="p.id" size="sm" color="secondary" :data-ev-candidate="p.id" @click="mark(p.id)">{{ p.name }}（{{ p.id }}）</ChptButton>
              </div>
            </div>
          </form>

          <div class="flex flex-col gap-1">
            <span class="text-sm font-medium text-content-secondary">{{ t.missingList }}</span>
            <p v-if="!groups.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-success-on-subtle" data-ev-none-missing>{{ t.noneMissing }}</p>
            <div v-for="g in groups" :key="g.area" class="rounded-lg border border-stroke-light bg-surface-primary" :data-ev-area="g.area">
              <div class="flex items-center justify-between border-b border-stroke-light px-3 py-1.5 text-xs font-medium text-content-secondary">
                <span>{{ g.area || t.noArea }}</span>
                <span class="tabular-nums">{{ g.people.length }}</span>
              </div>
              <ul class="flex flex-col">
                <li v-for="p in g.people" :key="p.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-ev-missing="p.id">
                  <span class="min-w-[6rem] flex-1 break-words text-content-primary">{{ p.name }} <span class="text-xs text-content-secondary">{{ p.id }}</span></span>
                  <template v-if="!disabled">
                    <ChptButton size="xs" color="success" :data-ev-safe="p.id" @click="mark(p.id)">{{ t.markSafe }}</ChptButton>
                    <ChptButton size="xs" color="secondary" :data-ev-away="p.id" @click="mark(p.id, 'away')">{{ t.markAway }}</ChptButton>
                  </template>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div class="flex flex-col gap-3">
          <div v-if="recentMarks.length" class="flex flex-col gap-1">
            <span class="text-sm font-medium text-content-secondary">{{ t.recent }}</span>
            <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" data-ev-recent>
              <li v-for="r in recentMarks" :key="r.person.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-ev-marked="r.person.id">
                <span class="min-w-[6rem] flex-1 break-words text-content-primary">{{ r.person.name }}</span>
                <span class="text-xs tabular-nums text-content-secondary">{{ musterElapsed(r.mark.at - active.startedAt) }}{{ r.mark.point ? ` · ${r.mark.point}` : '' }}</span>
                <span class="rounded-full px-2 py-0.5 text-xs" :class="r.mark.status === 'safe' ? 'bg-success-subtle text-success-on-subtle' : 'bg-accent-subtle text-accent-on-subtle'">{{ t.counts[r.mark.status] }}</span>
                <ChptButton v-if="!disabled" size="xs" color="secondary" :data-ev-undo="r.person.id" @click="undo(r.person.id)">{{ t.undo }}</ChptButton>
              </li>
            </ul>
          </div>
          <ChptButton v-if="!disabled" size="md" color="secondary" icon="flag" class="self-start" data-ev-end @click="end()">{{ t.end }}</ChptButton>
        </div>
      </div>
    </template>

    <p v-if="!active && lastSummary" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="[TONE[lastTone].panel, TONE[lastTone].text]" role="status" data-ev-result :data-tone="lastTone">
      <ChptIcon :size="20" :color="TONE[lastTone].icon">{{ TONE[lastTone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ flash?.text ?? resultText }}</span>
    </p>

    <div v-if="history.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-ev-history>
        <li v-for="h in history" :key="h.drill.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-ev-entry="h.drill.id">
          <span class="min-w-[7rem] flex-1">
            <span class="block text-content-primary">{{ day(h.drill.startedAt) }}</span>
            <span class="block text-xs text-content-secondary">{{ h.drill.id }}{{ h.drill.reason ? ` · ${h.drill.reason}` : '' }}</span>
          </span>
          <span class="rounded-full bg-surface-tertiary px-2 py-0.5 text-xs text-content-secondary">{{ h.drill.drill ? t.drillBadge : t.realBadge }}</span>
          <span class="tabular-nums" :class="h.s.missing ? 'text-danger-on-subtle' : 'text-content-primary'">{{ t.historyRow(h.s.safe + h.s.away, h.s.total, h.s.clearMs === null ? '—' : musterElapsed(h.s.clearMs)) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptMusterRoll - 緊急疏散點名
 *
 * 開始疏散時鎖定在場名單並計時；在集合點以工號或姓名確認到達，
 * 未到人員依區域列出供搜救，全員確認或宣告結束時停止計時並留下紀錄。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSelect from './ChptSelect.vue'
import ChptSwitch from './ChptSwitch.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  findMusterPerson,
  missingByArea,
  musterElapsed,
  musterSummary,
  nextMusterId,
  type MusterDrill,
  type MusterMark,
  type MusterPerson,
  type MusterRejectKind,
  type MusterSummary,
} from '../shared/musterRoll'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 疏散紀錄（v-model），最後一筆未結束的即進行中 */
    modelValue?: MusterDrill[]
    /** 目前在場名單（門禁或簽到資料） */
    roster?: MusterPerson[]
    /** 集合點選項 */
    points?: string[]
    /** 目標完成分鐘數，超過時轉為警示 */
    targetMinutes?: number
    operator?: string
    /** 計時更新間隔 ms */
    tick?: number
    historyCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    roster: () => [],
    points: () => [],
    targetMinutes: 5,
    operator: '',
    tick: 1000,
    historyCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', drills: MusterDrill[]): void
  /** 開始疏散點名 */
  (e: 'start', drill: MusterDrill): void
  /** 確認一人（到達或不在場） */
  (e: 'mark', person: MusterPerson, mark: MusterMark, drill: MusterDrill): void
  /** 復原一筆確認 */
  (e: 'undo', person: MusterPerson, drill: MusterDrill): void
  /** 結束點名 */
  (e: 'end', drill: MusterDrill, summary: MusterSummary): void
  (e: 'reject', kind: MusterRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.musterRoll)
useKeepFocus()

const list = shallowRef<MusterDrill[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const active = computed(() => {
  const last = list.value[list.value.length - 1]
  return last && last.endedAt === undefined ? last : null
})
const summary = computed(() => (active.value ? musterSummary(active.value) : musterSummary({ id: '', startedAt: 0, roster: [], marks: {} })))
const groups = computed(() => (active.value ? missingByArea(active.value) : []))
const recentMarks = computed(() => {
  const d = active.value
  if (!d) return []
  return d.roster
    .filter((p) => d.marks[p.id])
    .map((p) => ({ person: p, mark: d.marks[p.id] }))
    .sort((a, b) => b.mark.at - a.mark.at)
    .slice(0, 6)
})

const isDrill = ref(true)
const query = ref('')
const point = ref<string>('')
watch(
  () => props.points,
  (v) => {
    if (!point.value || !v.includes(point.value)) point.value = v[0] ?? ''
  },
  { immediate: true },
)
const candidates = shallowRef<MusterPerson[]>([])

const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | null = null
function stopTimer(): void {
  if (timer) clearInterval(timer)
  timer = null
}
watch(
  active,
  (d) => {
    now.value = Date.now()
    if (d && !timer) timer = setInterval(() => (now.value = Date.now()), props.tick)
    else if (!d) stopTimer()
  },
  { immediate: true },
)

const COUNT_KEYS = ['safe', 'away', 'missing'] as const
const COUNT_CLS: Record<(typeof COUNT_KEYS)[number], string> = { safe: 'text-success-on-subtle', away: 'text-accent', missing: 'text-danger-on-subtle' }
const pct = (n: number) => `${summary.value.total ? (n / summary.value.total) * 100 : 0}%`

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'groups' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'directions_run' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'emergency' },
}
const overdue = computed(() => !!active.value && now.value - active.value.startedAt >= props.targetMinutes * 60_000)
const live = computed<{ text: string; tone: Tone }>(() => {
  const s = summary.value
  if (s.done) return { text: t.value.allSafe(musterElapsed(s.clearMs ?? 0)), tone: 'ok' }
  if (overdue.value) return { text: t.value.overdue(s.missing, props.targetMinutes), tone: 'bad' }
  return { text: t.value.progress(s.missing), tone: 'warn' }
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

const ended = computed(() => list.value.filter((d) => d.endedAt !== undefined))
const lastSummary = computed(() => {
  const d = ended.value[ended.value.length - 1]
  return d ? musterSummary(d) : null
})
const lastTone = computed<Tone>(() => flash.value?.tone ?? (lastSummary.value?.missing ? 'bad' : 'ok'))
const resultText = computed(() => {
  const s = lastSummary.value
  if (!s) return ''
  return s.missing ? t.value.endedMissing(s.missing) : t.value.allSafe(musterElapsed(s.clearMs ?? 0))
})
const history = computed(() =>
  [...ended.value]
    .reverse()
    .slice(0, props.historyCount)
    .map((drill) => ({ drill, s: musterSummary(drill) })),
)

const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function reject(kind: Exclude<MusterRejectKind, 'ambiguous'>, text?: string): null {
  show(text ?? t.value[kind], 'bad')
  emit('reject', kind)
  return null
}

function commit(next: MusterDrill): void {
  const arr = list.value.slice()
  const i = arr.findIndex((d) => d.id === next.id)
  if (i >= 0) arr[i] = next
  else arr.push(next)
  list.value = arr
  emit('update:modelValue', arr)
}

/** 開始疏散點名（鎖定目前在場名單） */
function start(reason?: string): MusterDrill | null {
  if (props.disabled) return null
  if (active.value) return active.value
  if (!props.roster.length) return reject('noRoster')
  const at = Date.now()
  const drill: MusterDrill = {
    id: nextMusterId(list.value, at),
    startedAt: at,
    roster: props.roster.map((p) => ({ ...p })),
    marks: {},
    ...(isDrill.value ? { drill: true } : {}),
    ...(reason ? { reason } : {}),
  }
  commit(drill)
  emit('start', drill)
  now.value = at
  show(t.value.started(drill.roster.length), 'warn')
  return drill
}

/** 以工號或姓名確認一人 */
function mark(q: string, status: MusterMark['status'] = 'safe'): MusterMark | null {
  if (props.disabled) return null
  const d = active.value
  if (!d) return reject('notStarted')
  const found = findMusterPerson(d.roster, q)
  if (!found.length) return reject('notFound')
  if (found.length > 1) {
    candidates.value = found
    show(t.value.ambiguous(found.length), 'warn')
    emit('reject', 'ambiguous')
    return null
  }
  const p = found[0]
  candidates.value = []
  if (d.marks[p.id]) return reject('already', t.value.alreadyMsg(p.name))
  const m: MusterMark = {
    status,
    at: Date.now(),
    ...(point.value && status === 'safe' ? { point: point.value } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next: MusterDrill = { ...d, marks: { ...d.marks, [p.id]: m } }
  commit(next)
  emit('mark', p, m, next)
  query.value = ''
  const s = musterSummary(next)
  if (s.done) show(t.value.allSafe(musterElapsed(s.clearMs ?? 0)), 'ok')
  else show(status === 'safe' ? t.value.marked(p.name, s.missing) : t.value.markedAway(p.name, s.missing), 'ok')
  return m
}

/** 復原一筆確認 */
function undo(id: string): boolean {
  const d = active.value
  if (props.disabled || !d || !d.marks[id]) return false
  const p = d.roster.find((x) => x.id === id) as MusterPerson
  const marks = { ...d.marks }
  delete marks[id]
  const next: MusterDrill = { ...d, marks }
  commit(next)
  emit('undo', p, next)
  show(t.value.undone(p.name), 'warn')
  return true
}

/** 結束點名 */
function end(): MusterSummary | null {
  if (props.disabled) return null
  const d = active.value
  if (!d) return reject('notStarted')
  const next: MusterDrill = { ...d, endedAt: Date.now() }
  commit(next)
  const s = musterSummary(next)
  emit('end', next, s)
  candidates.value = []
  if (s.missing) show(t.value.endedMissing(s.missing), 'bad')
  else show(t.value.allSafe(musterElapsed(s.clearMs ?? 0)), 'ok')
  return s
}

onBeforeUnmount(() => {
  stopTimer()
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ start, mark, undo, end, summary })
</script>
