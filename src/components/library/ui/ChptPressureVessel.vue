<template>
  <div class="flex flex-col gap-3" data-pv-root>
    <div class="flex flex-wrap items-end justify-between gap-2">
      <h3 class="text-base font-semibold text-content-primary">{{ title || t.title }}</h3>
      <ChptSelect v-model="kind" size="sm" :options="kindOptions" :aria-label="t.filter" class="w-40" data-pv-filter />
    </div>

    <div class="flex flex-wrap gap-2" data-pv-counts>
      <span v-for="s in STATE_KEYS" :key="s" class="rounded-full px-2.5 py-0.5 text-xs font-medium" :class="BADGE[s]" :data-pv-count="s">{{ t.states[s] }} {{ counts[s] }}</span>
    </div>

    <p v-if="flash" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="[TONE[flash.tone].panel, TONE[flash.tone].text]" role="status" data-pv-message :data-tone="flash.tone">
      <ChptIcon :size="20" :color="TONE[flash.tone].icon">{{ TONE[flash.tone].glyph }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words">{{ flash.text }}</span>
    </p>

    <p v-if="!rows.length" class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2 text-sm text-content-secondary" data-pv-empty>{{ t.empty }}</p>
    <ul v-else class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.list" data-pv-list>
      <li v-for="r in rows" :key="r.item.id" class="flex flex-col gap-2 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-pv-item="r.item.id" :data-state="r.state">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span class="min-w-[9rem] flex-1">
            <span class="block break-words font-medium text-content-primary">{{ r.item.tag }} · {{ r.item.name }}</span>
            <span class="block break-words text-xs text-content-secondary">{{ t.kinds[r.item.kind] }}{{ r.item.location ? ` · ${r.item.location}` : '' }} · {{ t.every(r.item.interval) }}</span>
          </span>
          <span class="text-xs tabular-nums text-content-secondary" data-pv-due>{{ dueText(r.item, r.days) }}</span>
          <span class="rounded-full px-2 py-0.5 text-xs" :class="BADGE[r.state]">{{ t.states[r.state] }}</span>
          <ChptButton v-if="!disabled && open !== r.item.id" size="xs" color="secondary" icon="fact_check" :data-pv-open="r.item.id" @click="openForm(r.item.id)">{{ t.inspect }}</ChptButton>
        </div>
        <form v-if="open === r.item.id" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-secondary p-2" :data-pv-form="r.item.id" @submit.prevent="inspect(r.item.id, result, note)">
          <ChptSegmented v-model="result" :options="resultOptions" size="sm" :aria-label="t.result" data-pv-result />
          <ChptInput v-model="note" size="sm" full-width :label="result === 'pass' ? t.noteOptional : t.noteRequired" :placeholder="t.notePh" data-pv-note />
          <div class="flex flex-wrap gap-2">
            <ChptButton type="submit" size="sm" color="primary" data-pv-save>{{ t.save }}</ChptButton>
            <ChptButton size="sm" color="secondary" data-pv-cancel @click="open = null">{{ t.cancel }}</ChptButton>
          </div>
        </form>
      </li>
    </ul>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-pv-history>
        <li v-for="h in recent" :key="h.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-pv-entry="h.id">
          <span class="min-w-[8rem] flex-1">
            <span class="block break-words text-content-primary">{{ tagOf(h.item) }}{{ h.note ? ` · ${h.note}` : '' }}</span>
            <span class="block text-xs tabular-nums text-content-secondary">{{ date(h.at) }}{{ h.by ? ` · ${h.by}` : '' }}</span>
          </span>
          <span class="rounded-full px-2 py-0.5 text-xs" :class="RESULT_BADGE[h.result]">{{ t.results[h.result] }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPressureVessel - 壓力容器定期檢查
 *
 * 依各壓力容器、鍋爐、安全閥與壓力錶的檢查週期列出到期狀況，
 * 逾期與不合格排在最前面；登錄檢查結果後更新到期日並留下紀錄。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  nextPressureId,
  PRESSURE_KINDS,
  pressureDaysLeft,
  pressureDue,
  pressureState,
  sortPressureItems,
  type PressureInspection,
  type PressureItem,
  type PressureKind,
  type PressureRejectKind,
  type PressureResult,
  type PressureState,
} from '../shared/pressureVessel'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 設備清單（v-model） */
    modelValue?: PressureItem[]
    /** 檢查紀錄（v-model:records） */
    records?: PressureInspection[]
    /** 幾天內到期算即將到期 */
    soonDays?: number
    operator?: string
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    records: () => [],
    soonDays: 30,
    operator: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', items: PressureItem[]): void
  (e: 'update:records', records: PressureInspection[]): void
  /** 登錄一次檢查 */
  (e: 'inspect', record: PressureInspection, item: PressureItem): void
  /** 檢查不合格（緊接在 inspect 之後） */
  (e: 'fail', record: PressureInspection, item: PressureItem): void
  (e: 'reject', kind: PressureRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.pressureVessel)
useKeepFocus()

const items = shallowRef<PressureItem[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (items.value = v),
)
const recs = shallowRef<PressureInspection[]>(props.records)
watch(
  () => props.records,
  (v) => (recs.value = v),
)

const now = ref(Date.now())
const kind = ref<PressureKind | 'all'>('all')
const kindOptions = computed(() => [{ label: t.value.allKinds, value: 'all' }, ...PRESSURE_KINDS.map((k) => ({ label: t.value.kinds[k], value: k }))])
const rows = computed(() =>
  sortPressureItems(
    items.value.filter((i) => kind.value === 'all' || i.kind === kind.value),
    now.value,
    props.soonDays,
  ).map((item) => ({ item, state: pressureState(item, now.value, props.soonDays), days: pressureDaysLeft(item, now.value) })),
)
const STATE_KEYS = ['failed', 'overdue', 'new', 'soon', 'ok'] as const
const counts = computed(() => {
  const c: Record<PressureState, number> = { failed: 0, overdue: 0, new: 0, soon: 0, ok: 0 }
  for (const r of rows.value) c[r.state]++
  return c
})

const BADGE: Record<PressureState, string> = {
  ok: 'bg-success-subtle text-success-on-subtle',
  soon: 'bg-warning-subtle text-warning-on-subtle',
  new: 'bg-accent-subtle text-accent-on-subtle',
  overdue: 'bg-danger-subtle text-danger-on-subtle',
  failed: 'bg-danger-subtle text-danger-on-subtle',
}
const RESULT_BADGE: Record<PressureResult, string> = {
  pass: 'bg-success-subtle text-success-on-subtle',
  conditional: 'bg-warning-subtle text-warning-on-subtle',
  fail: 'bg-danger-subtle text-danger-on-subtle',
}

const pad = (n: number) => String(n).padStart(2, '0')
const date = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
function dueText(item: PressureItem, days: number | null): string {
  const due = pressureDue(item)
  if (due === null || days === null) return t.value.never
  return days < 0 ? t.value.overdueBy(date(due), -days) : t.value.dueIn(date(due), days)
}
const tagOf = (id: string) => items.value.find((i) => i.id === id)?.tag ?? id
const recent = computed(() => [...recs.value].sort((a, b) => b.at - a.at).slice(0, props.recentCount))

const open = ref<string | null>(null)
const result = ref<PressureResult>('pass')
const note = ref('')
const resultOptions = computed(() => (['pass', 'conditional', 'fail'] as const).map((r) => ({ label: t.value.results[r], value: r })))
function openForm(id: string): void {
  open.value = id
  result.value = 'pass'
  note.value = ''
}

type Tone = 'ok' | 'warn' | 'bad'
const TONE: Record<Tone, { panel: string; text: string; icon: 'success' | 'warning' | 'danger'; glyph: string }> = {
  ok: { panel: 'border-stroke-light bg-surface-primary', text: 'text-success-on-subtle', icon: 'success', glyph: 'check_circle' },
  warn: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning', glyph: 'warning' },
  bad: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger', glyph: 'block' },
}
const flash = shallowRef<{ text: string; tone: Tone } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'bad' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function reject(kind: PressureRejectKind): null {
  show(t.value[kind], 'bad')
  emit('reject', kind)
  return null
}

/** 登錄檢查結果；有條件合格與不合格需填說明 */
function inspect(id: string, res: PressureResult = 'pass', text = ''): PressureInspection | null {
  if (props.disabled) return null
  const item = items.value.find((i) => i.id === id)
  if (!item) return reject('notFound')
  const memo = text.trim()
  if (res !== 'pass' && !memo) return reject('noNote')
  const at = Date.now()
  now.value = at
  const record: PressureInspection = {
    id: nextPressureId(recs.value, at),
    item: id,
    at,
    result: res,
    ...(memo ? { note: memo } : {}),
    ...(props.operator ? { by: props.operator } : {}),
  }
  const updated: PressureItem = { ...item, lastAt: at, lastResult: res }
  const nextItems = items.value.map((i) => (i.id === id ? updated : i))
  items.value = nextItems
  const nextRecs = [...recs.value, record]
  recs.value = nextRecs
  open.value = null
  emit('update:modelValue', nextItems)
  emit('update:records', nextRecs)
  emit('inspect', record, updated)
  if (res === 'fail') {
    emit('fail', record, updated)
    show(t.value.failedMsg(item.tag), 'bad')
  } else {
    const due = pressureDue(updated) as number
    show(res === 'pass' ? t.value.passedMsg(item.tag, date(due)) : t.value.conditionalMsg(item.tag, date(due)), res === 'pass' ? 'ok' : 'warn')
  }
  return record
}

let clock: ReturnType<typeof setInterval> | null = setInterval(() => (now.value = Date.now()), 60_000)
onBeforeUnmount(() => {
  if (clock) clearInterval(clock)
  clock = null
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ inspect, counts })
</script>
