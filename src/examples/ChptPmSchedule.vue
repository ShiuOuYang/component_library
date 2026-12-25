<template>
  <div class="pm-schedule flex flex-col gap-3 text-sm sr-only-parent">
    <div class="flex flex-wrap items-center gap-2">
      <h3 v-if="props.title" class="mr-auto text-base font-semibold text-content-primary">{{ props.title }}</h3>
      <div role="group" :aria-label="t.pm.viewLabel" class="inline-flex rounded-md border border-stroke-default p-0.5" :class="{ 'ml-auto': !props.title }">
        <button
          v-for="v in VIEWS"
          :key="v"
          type="button"
          class="rounded px-3 py-1 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="view === v ? 'bg-accent-subtle text-accent-on-subtle' : 'text-content-secondary hover:bg-surface-tertiary'"
          :aria-pressed="view === v"
          :data-view="v"
          @click="setView(v)"
        >
          {{ t.pm.views[v] }}
        </button>
      </div>
    </div>

    <!-- 摘要 -->
    <div class="flex flex-wrap items-center gap-2" data-summary>
      <span :class="[BADGE, STATUS_CLASS.overdue]" data-count="overdue">{{ t.pm.summary.overdue(counts.overdue) }}</span>
      <span :class="[BADGE, STATUS_CLASS.due]" data-count="due">{{ t.pm.summary.due(counts.due) }}</span>
      <span :class="[BADGE, STATUS_CLASS.ok]" data-count="ok">{{ t.pm.summary.ok(counts.ok) }}</span>
      <span class="ml-auto flex items-baseline gap-2" data-compliance>
        <span class="text-content-secondary">{{ t.pm.compliance }}</span>
        <template v-if="compliance.rate !== null">
          <span class="text-lg font-semibold tabular-nums" :style="{ color: role(compliance.rate >= props.complianceTarget ? 'success' : 'danger') }" data-rate>{{ pct(compliance.rate) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ t.pm.complianceDetail(compliance.onTime, compliance.total) }}</span>
        </template>
        <span v-else class="text-xs text-content-tertiary">{{ t.pm.complianceNone }}</span>
      </span>
    </div>

    <!-- 依設備 -->
    <template v-if="view === 'equipment'">
      <p v-if="!props.plans.length" class="py-6 text-center text-content-tertiary">{{ t.pm.empty }}</p>
      <section v-for="(g, gi) in groups" :key="g.equipment" class="flex flex-col gap-1.5" :aria-labelledby="`${uid}-g${gi}`" :data-equipment="g.equipment">
        <h4 :id="`${uid}-g${gi}`" class="font-semibold text-content-primary">{{ g.equipment }}</h4>
        <ul class="flex flex-col gap-1.5">
          <li v-for="s in g.states" :key="s.plan.id" class="rounded-lg border bg-surface-primary" :class="formId === s.plan.id ? 'border-accent' : 'border-stroke-light'" :data-plan="s.plan.id" :data-status="s.status">
            <div class="grid gap-x-3 gap-y-1.5 px-3 py-2 grid-cols-1 sm:grid-cols-[minmax(0,1.5fr)_minmax(0,0.8fr)_minmax(0,1.3fr)_auto] sm:items-center">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <span :class="[BADGE, STATUS_CLASS[s.status]]" data-badge>{{ t.pm.status[s.status] }}</span>
                  <span class="truncate font-medium text-content-primary">{{ s.plan.title }}</span>
                </div>
                <p class="mt-0.5 text-xs text-content-secondary">
                  {{ everyText(s.plan) }}<template v-if="s.plan.owner"> · {{ t.pm.owner(s.plan.owner) }}</template>
                </p>
              </div>
              <div class="text-xs">
                <span class="text-content-secondary">{{ t.pm.lastDone }}</span>
                <span class="block tabular-nums text-content-primary" data-last>{{ s.last ? dayKey(pmTime(s.last.date)!) : t.pm.never }}</span>
              </div>
              <div class="text-xs" data-next>
                <span class="text-content-secondary">{{ t.pm.nextDue }}</span>
                <span v-if="s.nextDate !== null" class="block tabular-nums" :style="{ color: dueColor(s, 'days') }" data-next-date>
                  {{ dayKey(s.nextDate) }} · {{ t.pm.daysLeft(s.daysLeft!) }}
                </span>
                <span v-if="s.nextUsage !== null && s.usageRatio !== null" class="mt-0.5 flex items-center gap-2" data-next-usage>
                  <span class="h-1.5 w-16 shrink-0 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
                    <span class="block h-full rounded-full" :style="{ width: `${Math.min(1, Math.max(0, s.usageRatio)) * 100}%`, background: role(usageFill(s)) }"></span>
                  </span>
                  <span class="tabular-nums" :style="{ color: dueColor(s, 'usage') }">
                    {{ t.pm.usage(num(s.plan.currentUsage!), usageText(s.nextUsage, s.plan.usageUnit)) }} ·
                    {{ s.usageLeft! < 0 ? t.pm.usageOver(num(-s.usageLeft!)) : t.pm.usageLeft(num(s.usageLeft!)) }}
                  </span>
                </span>
                <span v-else-if="s.nextUsage !== null" class="block tabular-nums text-content-primary">{{ usageText(s.nextUsage, s.plan.usageUnit) }}</span>
                <span v-if="s.nextDate === null && s.nextUsage === null" class="block text-content-tertiary">—</span>
              </div>
              <div class="flex flex-wrap gap-1.5 sm:justify-end">
                <ChptButton size="xs" color="secondary" is-outline :aria-expanded="historyId === s.plan.id" data-history @click="toggleHistory(s.plan.id)">
                  {{ t.pm.history(s.records.length) }}
                </ChptButton>
                <ChptButton v-if="!props.readonly" size="xs" color="primary" icon="check" :aria-expanded="formId === s.plan.id" data-complete @click="openForm(s)">
                  {{ t.pm.complete }}
                </ChptButton>
              </div>
            </div>

            <!-- 登錄完成 -->
            <form v-if="formId === s.plan.id && !props.readonly" class="flex flex-col gap-2 border-t border-stroke-light px-3 py-2" :aria-label="t.pm.completeFor(s.plan.title)" data-form @submit.prevent="save(s)">
              <div class="flex flex-wrap gap-2">
                <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
                  {{ t.pm.date }}
                  <input v-model="draft.date" type="date" :max="dayKey(nowMs)" required :class="CONTROL" data-date />
                </label>
                <label v-if="s.plan.everyUsage || s.plan.currentUsage !== undefined" class="flex flex-col gap-0.5 text-xs text-content-secondary">
                  {{ t.pm.usageReading(s.plan.usageUnit ?? '') }}
                  <input v-model.number="draft.usage" type="number" inputmode="decimal" min="0" :class="[CONTROL, 'w-32']" data-usage />
                </label>
                <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
                  {{ t.pm.by }}
                  <input v-live v-model="draft.by" :class="[CONTROL, 'w-32']" data-by />
                </label>
                <label class="flex flex-col gap-0.5 text-xs text-content-secondary">
                  {{ t.pm.result }}
                  <select v-model="draft.result" :class="CONTROL" data-result>
                    <option value="ok">{{ t.pm.results.ok }}</option>
                    <option value="issue">{{ t.pm.results.issue }}</option>
                  </select>
                </label>
                <label class="flex min-w-48 flex-1 flex-col gap-0.5 text-xs text-content-secondary">
                  {{ t.pm.note }}
                  <input v-live v-model="draft.note" :class="CONTROL" data-note />
                </label>
              </div>
              <p v-if="error" role="alert" class="rounded-md bg-danger-subtle px-2 py-1 text-xs text-danger-on-subtle">{{ error }}</p>
              <div class="flex gap-2">
                <ChptButton type="submit" size="xs" color="primary" icon="check" data-save>{{ t.pm.save }}</ChptButton>
                <ChptButton size="xs" color="secondary" is-outline @click="closeForm()">{{ t.pm.cancel }}</ChptButton>
              </div>
            </form>

            <!-- 紀錄 -->
            <div v-if="historyId === s.plan.id" class="border-t border-stroke-light px-3 py-2" data-records>
              <p v-if="!s.records.length" class="text-xs text-content-tertiary">{{ t.pm.noHistory }}</p>
              <ul v-else class="flex flex-col gap-1">
                <li v-for="r in [...s.records].reverse()" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs" :data-record="r.id">
                  <span class="font-mono tabular-nums text-content-primary">{{ dayKey(pmTime(r.date)!) }}</span>
                  <span v-if="typeof r.usage === 'number'" class="tabular-nums text-content-secondary">{{ usageText(r.usage, s.plan.usageUnit) }}</span>
                  <span v-if="r.by" class="text-content-secondary">{{ r.by }}</span>
                  <span v-if="r.result" :class="[BADGE, r.result === 'ok' ? STATUS_CLASS.ok : STATUS_CLASS.overdue]">{{ t.pm.results[r.result] }}</span>
                  <span v-if="occurrenceOf(r)" class="font-medium" :style="{ color: role(occurrenceOf(r)!.onTime ? 'success' : 'warning') }" data-ontime>
                    {{ occurrenceOf(r)!.onTime ? t.pm.onTime : occurrenceOf(r)!.lateDays > props.toleranceDays ? t.pm.late(occurrenceOf(r)!.lateDays) : t.pm.lateUsage }}
                  </span>
                  <span v-if="r.note" class="min-w-40 flex-1 text-content-secondary">{{ r.note }}</span>
                </li>
              </ul>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <!-- 月曆 -->
    <section v-else class="flex flex-col gap-2" :aria-labelledby="`${uid}-month`" data-month-view>
      <div class="flex items-center gap-2">
        <button type="button" :class="ICON_BTN" :aria-label="t.pm.prevMonth" data-prev @click="shiftMonth(-1)">
          <span class="material-symbols-outlined" aria-hidden="true">chevron_left</span>
        </button>
        <h4 :id="`${uid}-month`" class="min-w-32 text-center font-semibold text-content-primary" aria-live="polite" data-month-title>{{ t.pm.monthTitle(monthYear, monthIndex + 1) }}</h4>
        <button type="button" :class="ICON_BTN" :aria-label="t.pm.nextMonth" data-next-month @click="shiftMonth(1)">
          <span class="material-symbols-outlined" aria-hidden="true">chevron_right</span>
        </button>
        <ul class="ml-auto hidden flex-wrap items-center gap-3 text-xs text-content-secondary sm:flex" aria-hidden="true">
          <li class="flex items-center gap-1"><span :class="['size-3 rounded-sm', CHIP_CLASS.planned]"></span>{{ t.pm.planned }}</li>
          <li class="flex items-center gap-1"><span :class="['size-3 rounded-sm', CHIP_CLASS.estimated]"></span>{{ t.pm.estimated }}</li>
          <li class="flex items-center gap-1"><span :class="['size-3 rounded-sm', CHIP_CLASS.overdue]"></span>{{ t.pm.status.overdue }}</li>
          <li class="flex items-center gap-1"><span :class="['size-3 rounded-sm', CHIP_CLASS.done]"></span>{{ t.pm.done }}</li>
        </ul>
      </div>

      <!-- 寬螢幕：月曆格 -->
      <table class="hidden w-full table-fixed border-collapse sm:table" :aria-labelledby="`${uid}-month`">
        <thead>
          <tr>
            <th v-for="w in weekdayHeaders" :key="w" scope="col" class="py-1 text-xs font-medium text-content-secondary">{{ w }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(week, wi) in weeks" :key="wi">
            <td
              v-for="day in week"
              :key="day.key"
              class="h-24 border border-stroke-light p-1 align-top"
              :class="day.inMonth ? 'bg-surface-primary' : 'bg-surface-secondary'"
              :aria-label="day.items.length ? t.pm.dayItems(day.key, day.items.length) : undefined"
              :data-day="day.key"
            >
              <span
                class="inline-flex size-5 items-center justify-center rounded-full text-xs tabular-nums"
                :class="day.key === todayKey ? 'bg-accent-solid font-bold text-white' : day.inMonth ? 'text-content-primary' : 'text-content-tertiary'"
              >{{ day.date }}</span>
              <ul class="mt-0.5 flex flex-col gap-0.5">
                <li v-for="(item, ii) in day.items" :key="ii" class="truncate rounded px-1 text-xs sr-only-parent" :class="CHIP_CLASS[item.kind]" :title="`${item.plan.equipment} · ${item.plan.title}`" :data-item="item.kind">
                  <span class="sr-only">{{ kindText(item.kind) }}: </span>{{ item.plan.title }}
                </li>
              </ul>
            </td>
          </tr>
        </tbody>
      </table>

      <!-- 窄螢幕：依日期列出 -->
      <div class="sm:hidden">
        <p v-if="!agenda.length" class="py-6 text-center text-content-tertiary">{{ t.pm.emptyMonth }}</p>
        <ul class="flex flex-col gap-2">
          <li v-for="day in agenda" :key="day.key" class="flex flex-col gap-1" :data-agenda="day.key">
            <span class="text-xs font-medium tabular-nums" :class="day.key === todayKey ? 'text-accent' : 'text-content-secondary'">{{ day.key }} ({{ weekdayHeaders[day.weekday] }})</span>
            <ul class="flex flex-col gap-1">
              <li v-for="(item, ii) in day.items" :key="ii" class="flex items-center gap-2 rounded-md px-2 py-1 text-xs" :class="CHIP_CLASS[item.kind]">
                <span class="font-medium">{{ kindText(item.kind) }}</span>
                <span class="min-w-0 flex-1 truncate">{{ item.plan.equipment }} · {{ item.plan.title }}</span>
              </li>
            </ul>
          </li>
        </ul>
      </div>
    </section>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPmSchedule 保養計畫 —— 設備預防保養的到期追蹤與完成登錄。
 *
 * 每個項目依時間（每 N 天）、用量（每 N 次 / 小時）或兩者（先到者）排程；下次到期從最近一次完成起算。
 * 「依設備」列出每台設備的項目與狀態（逾期 / 即將到期 / 正常），可以登錄完成、看紀錄（每次是否準時）；
 * 「月曆」顯示當月預定（只依用量的項目用 usagePerDay 推估）與已完成的保養。上方是準時達成率。
 */
import { computed, reactive, ref, useId } from 'vue'
import { vLive } from '@/components/library/shared/typing'
import ChptButton from '@/components/library/ui/ChptButton.vue'
import { useExampleLocale as useLocale } from '@/examples/locale'
import {
  dayKey,
  groupByEquipment,
  planState,
  pmCompliance,
  pmRecordId,
  pmTime,
  projectDues,
  startOfDay,
  type PmPlan,
  type PmPlanState,
  type PmRecord,
  type PmResult,
  type PmStatus,
} from '@/examples/utils/pm'
import { useKeepFocus } from '@/components/library/shared/useKeepFocus'

export type PmScheduleView = 'equipment' | 'month'

export interface ChptPmScheduleProps {
  /** 保養項目 */
  plans: PmPlan[]
  /** 完成紀錄（v-model） */
  modelValue?: PmRecord[]
  /** 檢視方式（v-model:view） */
  view?: PmScheduleView
  /** 月曆顯示的月份 'YYYY-MM'（v-model:month）；不給時為本月 */
  month?: string
  /** 現在時間；不給時用系統時間 */
  now?: number | string | Date
  /** 幾天內到期算「即將到期」 */
  dueSoonDays?: number
  /** 用量用掉多少比例算「即將到期」 */
  dueSoonRatio?: number
  /** 準時的寬限天數（晚幾天內仍算準時） */
  toleranceDays?: number
  /** 達成率的統計起點；不給時不限 */
  from?: number | string | Date | null
  /** 達成率目標（0 ~ 1），未達時以紅色顯示 */
  complianceTarget?: number
  readonly?: boolean
  title?: string
}

const props = withDefaults(defineProps<ChptPmScheduleProps>(), {
  modelValue: () => [],
  view: undefined,
  month: undefined,
  now: undefined,
  dueSoonDays: 7,
  dueSoonRatio: 0.9,
  toleranceDays: 0,
  from: null,
  complianceTarget: 0.9,
  readonly: false,
  title: '',
})

const emit = defineEmits<{
  'update:modelValue': [records: PmRecord[]]
  'update:view': [view: PmScheduleView]
  'update:month': [month: string]
  /** 登錄一筆完成 */
  complete: [record: PmRecord, plan: PmPlan]
}>()

const t = useLocale()
useKeepFocus()
const uid = useId()
const role = (name: string) => `rgb(var(--t-${name}))`
const VIEWS: PmScheduleView[] = ['equipment', 'month']
const BADGE = 'inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-xs font-medium'
const STATUS_CLASS: Record<PmStatus, string> = {
  overdue: 'bg-danger-subtle text-danger-on-subtle',
  due: 'bg-warning-subtle text-warning-on-subtle',
  ok: 'bg-success-subtle text-success-on-subtle',
  unscheduled: 'bg-surface-tertiary text-content-secondary',
}
type ItemKind = 'planned' | 'estimated' | 'overdue' | 'done'
const CHIP_CLASS: Record<ItemKind, string> = {
  planned: 'bg-info-subtle text-info-on-subtle',
  estimated: 'border border-dashed border-stroke-dark bg-surface-secondary text-content-primary',
  overdue: 'bg-danger-subtle text-danger-on-subtle',
  done: 'bg-success-subtle text-success-on-subtle',
}
const CONTROL = 'h-control-sm rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const ICON_BTN = 'inline-flex size-8 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'

const records = computed(() => props.modelValue ?? [])
const nowMs = computed(() => (props.now !== undefined ? (pmTime(props.now) ?? Date.now()) : Date.now()))
const todayKey = computed(() => dayKey(nowMs.value))
const opts = computed(() => ({ dueSoonDays: props.dueSoonDays, dueSoonRatio: props.dueSoonRatio }))

const states = computed(() => props.plans.map((p) => planState(p, records.value, nowMs.value, opts.value)))
const groups = computed(() => groupByEquipment(states.value))
const counts = computed(() => {
  const c = { overdue: 0, due: 0, ok: 0 }
  for (const s of states.value) if (s.status !== 'unscheduled') c[s.status]++
  return c
})
const compliance = computed(() => pmCompliance(props.plans, records.value, nowMs.value, { from: props.from }, props.toleranceDays))
const occurrenceOf = (r: PmRecord) => compliance.value.occurrences.find((o) => o.record?.id === r.id) ?? null

// ---- 文字 ----
const num = (n: number) => n.toLocaleString()
const pct = (r: number) => `${(r * 100).toFixed(r === 1 ? 0 : 1)}%`
const usageText = (n: number, unit?: string) => (unit ? `${num(n)} ${unit}` : num(n))
const everyText = (p: PmPlan) => t.value.pm.every(p.everyDays ?? null, p.everyUsage ? usageText(p.everyUsage, p.usageUnit) : null)
function dueColor(s: PmPlanState, by: 'days' | 'usage'): string {
  const over = by === 'days' ? (s.daysLeft ?? 0) < 0 : (s.usageLeft ?? 0) < 0
  const soon = by === 'days' ? (s.daysLeft ?? Infinity) <= props.dueSoonDays : (s.usageRatio ?? 0) >= props.dueSoonRatio
  return role(over ? 'danger' : soon ? 'warning' : 'content-primary')
}
const usageFill = (s: PmPlanState) => ((s.usageLeft ?? 0) < 0 ? 'danger-solid' : (s.usageRatio ?? 0) >= props.dueSoonRatio ? 'warning-solid' : 'success-solid')
const kindText = (k: ItemKind) => (k === 'done' ? t.value.pm.done : k === 'estimated' ? t.value.pm.estimated : k === 'overdue' ? t.value.pm.status.overdue : t.value.pm.planned)

// ---- 檢視 ----
const innerView = ref<PmScheduleView>('equipment')
const view = computed(() => props.view ?? innerView.value)
function setView(v: PmScheduleView) {
  innerView.value = v
  emit('update:view', v)
}

// ---- 月曆 ----
const innerMonth = ref<string | null>(null)
const monthKey = computed(() => props.month ?? innerMonth.value ?? todayKey.value.slice(0, 7))
const monthYear = computed(() => Number(monthKey.value.slice(0, 4)))
const monthIndex = computed(() => Number(monthKey.value.slice(5, 7)) - 1)
function shiftMonth(delta: number) {
  const d = new Date(monthYear.value, monthIndex.value + delta, 1)
  const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
  innerMonth.value = key
  emit('update:month', key)
}
const weekdayHeaders = computed(() => t.value.pm.weekdayShort)

interface DayItem {
  plan: PmPlan
  kind: ItemKind
}
const itemsByDay = computed(() => {
  const first = new Date(monthYear.value, monthIndex.value, 1)
  const from = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay()).getTime()
  const to = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay() + 42).getTime() - 1
  const map = new Map<string, DayItem[]>()
  const add = (ms: number, item: DayItem) => {
    const k = dayKey(ms)
    if (!map.has(k)) map.set(k, [])
    map.get(k)!.push(item)
  }
  const planById = new Map(props.plans.map((p) => [p.id, p]))
  for (const r of records.value) {
    const ms = pmTime(r.date)
    const plan = planById.get(r.planId)
    if (ms !== null && plan && ms >= from && ms <= to) add(ms, { plan, kind: 'done' })
  }
  const today = startOfDay(nowMs.value)
  for (const d of projectDues(props.plans, records.value, nowMs.value, from, to)) {
    add(d.date, { plan: d.plan, kind: d.date < today ? 'overdue' : d.estimated ? 'estimated' : 'planned' })
  }
  return { map, from }
})
const weeks = computed(() => {
  const { map, from } = itemsByDay.value
  const start = new Date(from)
  const out: { key: string; date: number; inMonth: boolean; items: DayItem[] }[][] = []
  for (let w = 0; w < 6; w++) {
    const week = []
    for (let i = 0; i < 7; i++) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + i)
      const key = dayKey(d.getTime())
      week.push({ key, date: d.getDate(), inMonth: d.getMonth() === monthIndex.value, items: map.get(key) ?? [] })
    }
    // 最後一列整週都在下個月時不顯示
    if (w >= 4 && !week.some((d) => d.inMonth)) break
    out.push(week)
  }
  return out
})
const agenda = computed(() =>
  weeks.value
    .flat()
    .filter((d) => d.inMonth && d.items.length)
    .map((d) => ({ ...d, weekday: new Date(pmTime(d.key)!).getDay() })),
)

// ---- 紀錄與登錄 ----
const historyId = ref<string | null>(null)
function toggleHistory(id: string) {
  historyId.value = historyId.value === id ? null : id
}
const formId = ref<string | null>(null)
const draft = reactive<{ date: string; usage: number | ''; by: string; result: PmResult; note: string }>({ date: '', usage: '', by: '', result: 'ok', note: '' })
const error = ref('')
const announcement = ref('')
function openForm(s: PmPlanState) {
  if (formId.value === s.plan.id) return closeForm()
  formId.value = s.plan.id
  draft.date = todayKey.value
  draft.usage = s.plan.currentUsage ?? ''
  draft.by = s.plan.owner ?? ''
  draft.result = 'ok'
  draft.note = ''
  error.value = ''
}
function closeForm() {
  formId.value = null
  error.value = ''
}

/** 登錄完成；檢查日期不在未來、不早於上一次，用量讀值不倒退。成功時回傳紀錄 */
function complete(planId: string, input: Partial<Omit<PmRecord, 'id' | 'planId'>> = {}): PmRecord | null {
  const plan = props.plans.find((p) => p.id === planId)
  if (!plan) return null
  const s = planState(plan, records.value, nowMs.value, opts.value)
  const day = pmTime(input.date ?? nowMs.value)
  if (day === null) return null
  // 只給日期（當地午夜）且是今天時，記成現在的時間
  const date = dayKey(day) === todayKey.value && startOfDay(day) === day ? nowMs.value : day
  if (startOfDay(date) > startOfDay(nowMs.value)) {
    error.value = t.value.pm.errors.future
    return null
  }
  if (s.last && startOfDay(date) < startOfDay(pmTime(s.last.date)!)) {
    error.value = t.value.pm.errors.beforeLast
    return null
  }
  const usage = typeof input.usage === 'number' && Number.isFinite(input.usage) ? input.usage : null
  if (usage !== null && s.last && typeof s.last.usage === 'number' && usage < s.last.usage) {
    error.value = t.value.pm.errors.usageBack
    return null
  }
  const rec: PmRecord = { id: pmRecordId(), planId, date, usage, result: input.result ?? 'ok' }
  if (input.by) rec.by = input.by
  if (input.note) rec.note = input.note
  error.value = ''
  emit('update:modelValue', [...records.value, rec])
  emit('complete', rec, plan)
  announcement.value = t.value.pm.completed(plan.title)
  return rec
}
function save(s: PmPlanState) {
  const rec = complete(s.plan.id, { date: draft.date, usage: draft.usage === '' ? null : draft.usage, by: draft.by.trim(), result: draft.result, note: draft.note.trim() })
  if (rec) formId.value = null
}

defineExpose({
  /** 登錄一筆完成（不合法時回傳 null） */
  complete,
  /** 各項目目前的狀態 */
  states: () => states.value,
  /** 準時達成率 */
  compliance: () => compliance.value,
})
</script>
