<template>
  <div class="flex flex-col gap-3" data-scx-root>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>
      <div class="flex items-center gap-1">
        <ChptButton size="xs" color="secondary" icon="chevron_left" :aria-label="t.prev" data-scx-prev @click="shift(-1)" />
        <span class="min-w-[7rem] text-center text-sm font-semibold tabular-nums text-content-primary" aria-live="polite" data-scx-month>{{ t.monthLabel(ym.y, ym.m) }}</span>
        <ChptButton size="xs" color="secondary" icon="chevron_right" :aria-label="t.next" :disabled="isCurrentMonth" data-scx-next @click="shift(1)" />
      </div>
    </div>

    <dl class="grid grid-cols-2 gap-3">
      <div class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary p-3" data-scx-counter="lostTime">
        <dt class="text-xs text-content-secondary">{{ t.counters.lostFree }}</dt>
        <dd class="text-2xl font-bold tabular-nums text-content-primary">{{ lostFree ?? '—' }} <span class="text-sm font-normal text-content-secondary">{{ t.daysUnit }}</span></dd>
        <dd v-if="goal && lostFree !== null" class="text-xs text-content-secondary">{{ t.goal(goal, Math.min(100, Math.round((lostFree / goal) * 100))) }}</dd>
      </div>
      <div class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary p-3" data-scx-counter="recordable">
        <dt class="text-xs text-content-secondary">{{ t.counters.recordableFree }}</dt>
        <dd class="text-2xl font-bold tabular-nums text-content-primary">{{ recordableFree ?? '—' }} <span class="text-sm font-normal text-content-secondary">{{ t.daysUnit }}</span></dd>
      </div>
    </dl>

    <p class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="[TONE[tone].panel, TONE[tone].text]" role="status" data-scx-message :data-tone="tone">
      <ChptIcon :size="20" :color="TONE[tone].icon">{{ TONE[tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ message }}</span>
    </p>

    <div class="grid grid-cols-1 gap-3 md:grid-cols-[auto_minmax(0,1fr)]">
      <div class="grid w-full max-w-xs grid-cols-7 gap-1 self-start" role="group" :aria-label="t.monthLabel(ym.y, ym.m)" data-scx-cross>
        <template v-for="(d, i) in cells" :key="i">
          <span v-if="d === null" aria-hidden="true" />
          <button
            v-else
            type="button"
            class="flex aspect-square items-center justify-center rounded text-xs font-semibold tabular-nums transition-shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed aria-disabled:cursor-not-allowed"
            :class="[cellClass(d), selected === dateOf(d) ? 'ring-2 ring-accent' : '']"
            v-disabled="dateOf(d) > today"
            :aria-label="t.dayLabel(d, cellLabel(d))"
            :aria-pressed="selected === dateOf(d)"
            :data-scx-day="d"
            :data-level="byDate.get(dateOf(d))?.level ?? (dateOf(d) > today ? 'future' : 'none')"
            @click="selected = dateOf(d)"
          >
            {{ d }}
          </button>
        </template>
      </div>

      <div class="flex flex-col gap-3">
        <ul class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-content-secondary" data-scx-legend>
          <li v-for="l in SAFETY_LEVELS" :key="l" class="flex items-center gap-1" :data-scx-sum="l">
            <span class="inline-block size-3 rounded-sm" :class="LEVEL_CLASS[l]" />{{ t.levels[l] }} {{ summary[l] }}
          </li>
          <li class="flex items-center gap-1"><span class="inline-block size-3 rounded-sm border border-dashed border-stroke-light" />{{ t.unrecorded }} {{ unrecordedCount }}</li>
        </ul>

        <form v-if="!disabled && selected" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-scx-form @submit.prevent="saveForm()">
          <span class="text-sm font-medium text-content-primary" data-scx-form-title>{{ t.editTitle(selected) }}</span>
          <div class="flex flex-wrap gap-1.5" role="radiogroup" :aria-label="t.levelOf(selected)">
            <button
              v-for="l in SAFETY_LEVELS"
              :key="l"
              type="button"
              role="radio"
              :aria-checked="level === l"
              class="rounded-full border px-2.5 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              :class="level === l ? [LEVEL_CLASS[l], 'border-transparent'] : 'border-stroke-light text-content-secondary'"
              :data-scx-level="l"
              @click="level = l"
            >
              {{ t.levels[l] }}
            </button>
          </div>
          <ChptInput v-model="note" size="sm" full-width :label="t.note" :placeholder="t.notePh" data-scx-note />
          <ChptButton type="submit" size="sm" color="primary" icon="save" class="self-start" data-scx-save>{{ t.save }}</ChptButton>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSafetyCross - 安全十字
 *
 * 每天記錄當日最嚴重的安全事件（無事件、虛驚、急救、需通報、失能傷害），以十字形月曆呈現，
 * 計算距上次失能傷害與需通報事件的天數，並統計當月各等級天數與未記錄天數。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  SAFETY_LEVELS,
  safetyCrossCells,
  safetyDateOf,
  safetyDaysWithout,
  safetyMonthSummary,
  type SafetyCrossRejectKind,
  type SafetyDay,
  type SafetyLevel,
} from '../shared/safetyCross'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 每日紀錄（v-model），每天一筆 */
    modelValue?: SafetyDay[]
    /** 顯示月份 YYYY-MM（v-model:month）；不給為本月 */
    month?: string
    /** 開始計算的日期 YYYY-MM-DD（還沒有任何事件時從此起算） */
    since?: string
    /** 無失能傷害天數目標 */
    goal?: number
    /** 今天的更新間隔 ms */
    tick?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    month: '',
    since: undefined,
    goal: 0,
    tick: 60_000,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', days: SafetyDay[]): void
  (e: 'update:month', month: string): void
  (e: 'mark', day: SafetyDay): void
  (e: 'reject', kind: SafetyCrossRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.safetyCross)
useKeepFocus()

const list = shallowRef<SafetyDay[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
const byDate = computed(() => new Map(list.value.map((d) => [d.date, d])))

const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), props.tick)
const today = computed(() => safetyDateOf(now.value))

const current = ref(props.month || today.value.slice(0, 7))
watch(
  () => props.month,
  (v) => {
    if (v) current.value = v
  },
)
const ym = computed(() => ({ y: Number(current.value.slice(0, 4)), m: Number(current.value.slice(5, 7)) }))
const isCurrentMonth = computed(() => current.value >= today.value.slice(0, 7))
const pad = (n: number) => String(n).padStart(2, '0')
function shift(delta: number): void {
  const d = new Date(ym.value.y, ym.value.m - 1 + delta, 1)
  const next = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
  if (next > today.value.slice(0, 7)) return
  current.value = next
  selected.value = null
  emit('update:month', next)
}

const cells = computed(() => safetyCrossCells(ym.value.y, ym.value.m))
const dateOf = (d: number) => `${current.value}-${pad(d)}`
const summary = computed(() => safetyMonthSummary(list.value, ym.value.y, ym.value.m))
const unrecordedCount = computed(() => cells.value.filter((d): d is number => d !== null && dateOf(d) <= today.value && !byDate.value.has(dateOf(d))).length)
const lostFree = computed(() => safetyDaysWithout(list.value, ['lostTime'], today.value, props.since))
const recordableFree = computed(() => safetyDaysWithout(list.value, ['recordable', 'lostTime'], today.value, props.since))

const LEVEL_CLASS: Record<SafetyLevel, string> = {
  safe: 'bg-success text-content-on-solid',
  nearMiss: 'bg-warning-subtle text-warning-on-subtle',
  firstAid: 'bg-warning text-content-on-solid',
  recordable: 'bg-danger-subtle text-danger-on-subtle',
  lostTime: 'bg-danger text-content-on-solid',
}
function cellClass(d: number): string {
  const date = dateOf(d)
  const e = byDate.value.get(date)
  if (e) return LEVEL_CLASS[e.level]
  if (date > today.value) return 'bg-surface-tertiary text-content-tertiary'
  return 'border border-dashed border-stroke-light bg-surface-primary text-content-secondary'
}
function cellLabel(d: number): string {
  const date = dateOf(d)
  const e = byDate.value.get(date)
  if (e) return t.value.levels[e.level]
  return date > today.value ? t.value.future : t.value.unrecorded
}

type Tone = 'idle' | 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'content-secondary' | 'success' | 'warning' | 'danger'; glyph: string }> = {
  idle: { panel: 'border-stroke-light bg-surface-primary', text: 'text-content-primary', icon: 'content-secondary', glyph: 'edit_calendar' },
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'health_and_safety' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'personal_injury' },
}
const live = computed<{ text: string; tone: Tone }>(() => {
  const s = summary.value
  if (s.lostTime) return { text: t.value.monthLost(s.lostTime), tone: 'bad' }
  if (s.recordable) return { text: t.value.monthRecordable(s.recordable), tone: 'warn' }
  if (unrecordedCount.value) return { text: t.value.unrecordedLeft(unrecordedCount.value), tone: 'idle' }
  return { text: t.value.monthSafe, tone: 'ok' }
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

/** 記錄某一天的安全狀態（同一天會覆蓋） */
function mark(date: string, lv: SafetyLevel, why = ''): SafetyDay | null {
  if (props.disabled) return null
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(date) && safetyDateOf(new Date(Number(date.slice(0, 4)), Number(date.slice(5, 7)) - 1, Number(date.slice(8, 10))).getTime()) === date
  if (!ok || !SAFETY_LEVELS.includes(lv)) {
    show(t.value.badDate, 'bad')
    emit('reject', 'badDate')
    return null
  }
  if (date > today.value) {
    show(t.value.futureDay, 'bad')
    emit('reject', 'future')
    return null
  }
  const n = why.trim()
  const day: SafetyDay = { date, level: lv, ...(n ? { note: n } : {}) }
  const next = [...list.value.filter((d) => d.date !== date), day].sort((a, b) => a.date.localeCompare(b.date))
  list.value = next
  emit('update:modelValue', next)
  emit('mark', day)
  show(t.value.marked(date, t.value.levels[lv]), lv === 'lostTime' ? 'bad' : lv === 'safe' ? 'ok' : 'warn')
  return day
}

const selected = ref<string | null>(null)
const level = ref<SafetyLevel>('safe')
const note = ref('')
watch(selected, (d) => {
  const e = d ? byDate.value.get(d) : undefined
  level.value = e?.level ?? 'safe'
  note.value = e?.note ?? ''
})
function saveForm(): void {
  if (selected.value) mark(selected.value, level.value, note.value)
}

onBeforeUnmount(() => {
  clearInterval(timer)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ mark, lostFree, recordableFree })
</script>
