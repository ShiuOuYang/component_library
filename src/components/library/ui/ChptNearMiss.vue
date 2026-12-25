<template>
  <div class="flex flex-col gap-3" data-chpt-near-miss>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm font-medium text-content-primary" data-nm-open-count>{{ t.openCount(summary.open) }}</span>
      <span v-if="summary.overdue" class="text-sm font-medium text-danger" data-nm-overdue-count>{{ t.overdueCount(summary.overdue) }}</span>
      <span v-if="summary.high" class="text-sm font-medium text-warning-on-subtle" data-nm-high-count>{{ t.highCount(summary.high) }}</span>
    </div>

    <form v-if="!disabled" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3" :aria-label="t.form" data-nm-form @submit.prevent="submit()">
      <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
        <ChptSelect v-model="draft.location" :options="locations" :label="t.location" :placeholder="t.pick" full-width data-nm-location />
        <ChptSelect v-model="draft.category" :options="categoryOptions" :label="t.category" :placeholder="t.pick" full-width data-nm-category />
      </div>
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span class="text-sm text-content-secondary">{{ t.severity }}</span>
        <ChptSegmented v-model="draft.severity" :options="severityOptions" :aria-label="t.severity" data-nm-severity />
        <span class="text-xs text-content-secondary" data-nm-due-hint>{{ t.dueHint(day(previewDue), dueDays[draft.severity]) }}</span>
      </div>
      <ChptTextarea v-model="draft.description" :label="t.description" :placeholder="t.descriptionHint" :rows="3" full-width data-nm-description />
      <ChptInput v-model="draft.immediate" size="sm" full-width :placeholder="t.immediate" :aria-label="t.immediate" data-nm-immediate />
      <div class="flex flex-wrap items-center justify-between gap-2">
        <ChptSwitch v-if="allowAnonymous" v-model="draft.anonymous" size="sm" :label="t.anonymous" data-nm-anonymous />
        <ChptButton type="submit" color="primary" icon="send" class="ml-auto" data-nm-submit>{{ t.submit }}</ChptButton>
      </div>
    </form>

    <p v-if="flash" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="TONE[flash.tone].panel" role="status" data-nm-message :data-tone="flash.tone">
      <ChptIcon :size="20" :color="TONE[flash.tone].icon">{{ flash.tone === 'danger' ? 'error' : 'check_circle' }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words" :class="TONE[flash.tone].text">{{ flash.text }}</span>
    </p>

    <div class="flex flex-wrap items-center justify-between gap-2">
      <span class="text-sm font-medium text-content-primary">{{ t.list }}</span>
      <ChptSegmented v-model="filter" :options="filterOptions" :aria-label="t.list" data-nm-filter />
    </div>
    <p v-if="!shown.length" class="rounded-lg border border-dashed border-stroke-light px-3 py-6 text-center text-sm text-content-tertiary" data-nm-empty>{{ t.empty }}</p>
    <ul v-else class="flex flex-col gap-2" data-nm-list>
      <li v-for="r in shown" :key="r.id" class="flex flex-col gap-1 rounded-lg border border-stroke-light bg-surface-primary p-3" :data-nm-report="r.id" :data-status="r.status" :data-overdue="isOverdue(r) || undefined">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm font-semibold text-content-primary">{{ r.id }}</span>
          <span class="rounded px-1.5 py-0.5 text-xs font-medium" :class="SEVERITY[r.severity]" :data-nm-severity-of="r.id">{{ t.severities[r.severity] }}</span>
          <span class="rounded px-1.5 py-0.5 text-xs font-medium" :class="STATUS[r.status]" :data-nm-status-of="r.id">{{ t.statuses[r.status] }}</span>
          <span class="ml-auto text-xs tabular-nums" :class="isOverdue(r) ? 'font-medium text-danger' : 'text-content-secondary'" :data-nm-due-of="r.id">{{ dueText(r) }}</span>
        </div>
        <p class="break-words text-xs text-content-secondary">{{ r.location }} · {{ categoryLabel(r.category) }} · {{ stamp(r.at) }} · {{ r.anonymous || !r.reporter ? t.anonymousName : r.reporter }}</p>
        <p class="whitespace-pre-line break-words text-sm text-content-primary">{{ r.description }}</p>
        <p v-if="r.immediate" class="break-words text-xs text-content-secondary">{{ t.immediateLabel }}{{ r.immediate }}</p>
        <p v-if="r.action" class="break-words text-xs font-medium text-success-on-subtle" :data-nm-action-of="r.id">{{ t.actionLabel }}{{ r.action }}</p>
        <template v-if="!disabled">
          <form v-if="r.status === 'open' && actionFor === r.id" class="flex flex-wrap gap-2" @submit.prevent="setStatus(r.id, 'actioned')">
            <div class="min-w-[12rem] flex-1">
              <ChptInput v-model="actionText" size="sm" full-width :placeholder="t.actionHint" :aria-label="t.actionHint" data-nm-action-input />
            </div>
            <ChptButton type="submit" size="sm" color="primary" icon="check" :disabled="!actionText.trim()" data-nm-action-submit>{{ t.saveAction }}</ChptButton>
            <ChptButton size="sm" is-outline color="secondary" @click="actionFor = null">{{ t.cancel }}</ChptButton>
          </form>
          <div v-else-if="r.status !== 'closed'" class="flex flex-wrap gap-2">
            <ChptButton v-if="r.status === 'open'" size="sm" is-outline color="secondary" icon="build" :data-nm-act="r.id" @click="openAction(r.id)">{{ t.addAction }}</ChptButton>
            <ChptButton v-if="r.status === 'actioned' && canClose" size="sm" is-outline color="secondary" icon="task_alt" :data-nm-close="r.id" @click="setStatus(r.id, 'closed')">{{ t.close }}</ChptButton>
          </div>
        </template>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptNearMiss - 虛驚事件回報
 *
 * 填地點、類別、嚴重度、經過與當下處置後送出（可匿名），依嚴重度給改善期限；
 * 清單追蹤 待改善 → 已改善（填對策）→ 結案，逾期標示。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import ChptSwitch from './ChptSwitch.vue'
import ChptTextarea from './ChptTextarea.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkNearMiss,
  checkNearMissStatus,
  DEFAULT_NEAR_MISS_DUE_DAYS,
  nearMissDaysLeft,
  nearMissDueAt,
  nearMissOverdue,
  nearMissSummary,
  nextNearMissId,
  type NearMissCategory,
  type NearMissDraft,
  type NearMissRejectKind,
  type NearMissReport,
  type NearMissSeverity,
  type NearMissStatus,
} from '../shared/nearMiss'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 回報清單（v-model） */
    modelValue: NearMissReport[]
    /** 地點選項 */
    locations: string[]
    /** 類別選項 */
    categories: NearMissCategory[]
    /** 回報人 */
    reporter?: string
    /** 可以匿名回報 */
    allowAnonymous?: boolean
    /** 各嚴重度的改善天數 */
    dueDays?: Record<NearMissSeverity, number>
    /** 可以結案（主管／安衛人員） */
    canClose?: boolean
    /** 經過至少幾個字 */
    minLength?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    reporter: '',
    allowAnonymous: true,
    dueDays: () => ({ ...DEFAULT_NEAR_MISS_DUE_DAYS }),
    canClose: true,
    minLength: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', reports: NearMissReport[]): void
  /** 送出一筆回報 */
  (e: 'report', report: NearMissReport): void
  /** 填寫改善對策 */
  (e: 'action', report: NearMissReport): void
  /** 結案 */
  (e: 'close', report: NearMissReport): void
  /** 被擋下 */
  (e: 'reject', kind: NearMissRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.nearMiss)
useKeepFocus()

const list = shallowRef<NearMissReport[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: NearMissReport[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const blank = (): NearMissDraft => ({ location: '', category: '', severity: 'medium', description: '', immediate: '', anonymous: false })
const draft = reactive<NearMissDraft>(blank())
const now = ref(Date.now())
const previewDue = computed(() => nearMissDueAt(now.value, draft.severity, props.dueDays))

const summary = computed(() => nearMissSummary(list.value, now.value))
const filter = ref<'open' | 'all'>('open')
const shown = computed(() => {
  const xs = filter.value === 'open' ? list.value.filter((r) => r.status !== 'closed') : list.value
  return [...xs].sort((a, b) => b.at - a.at)
})
const isOverdue = (r: NearMissReport) => nearMissOverdue(r, now.value)

const categoryOptions = computed(() => props.categories.map((c) => ({ label: c.label, value: c.id })))
const categoryLabel = (id: string) => props.categories.find((c) => c.id === id)?.label ?? id
const severityOptions = computed(() => (['low', 'medium', 'high'] as const).map((value) => ({ label: t.value.severities[value], value })))
const filterOptions = computed(() => [
  { label: t.value.filterOpen, value: 'open' },
  { label: t.value.filterAll, value: 'all' },
])

const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
const stamp = (at: number) => `${day(at)} ${pad(new Date(at).getHours())}:${pad(new Date(at).getMinutes())}`
function dueText(r: NearMissReport): string {
  if (r.status === 'closed') return r.closedAt ? t.value.closedOn(day(r.closedAt)) : ''
  if (r.status === 'actioned') return t.value.dueOn(day(r.dueAt))
  const left = nearMissDaysLeft(r, now.value)
  return isOverdue(r) ? t.value.overdueBy(Math.max(1, -left)) : t.value.dueOn(day(r.dueAt))
}

const SEVERITY: Record<NearMissSeverity, string> = {
  low: 'bg-surface-tertiary text-content-secondary',
  medium: 'bg-warning-subtle text-warning-on-subtle',
  high: 'bg-danger-subtle text-danger-on-subtle',
}
const STATUS: Record<NearMissStatus, string> = {
  open: 'bg-info-subtle text-info-on-subtle',
  actioned: 'bg-success-subtle text-success-on-subtle',
  closed: 'bg-surface-tertiary text-content-tertiary',
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
} as const

type Tone = keyof typeof TONE
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: Tone): void {
  flash.value = { text, tone }
  speak(text, tone === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function reject(kind: NearMissRejectKind): null {
  const text =
    kind === 'noLocation' ? t.value.noLocation
    : kind === 'noCategory' ? t.value.noCategory
    : kind === 'noDescription' ? t.value.noDescription(props.minLength)
    : kind === 'noAction' ? t.value.noAction
    : kind === 'notActioned' ? t.value.notActioned
    : t.value.unknown
  show(text, 'danger')
  emit('reject', kind)
  return null
}

/** 送出回報；可傳入要覆寫的欄位 */
function submit(values?: Partial<NearMissDraft>): NearMissReport | null {
  if (props.disabled) return null
  if (values) Object.assign(draft, values)
  const kind = checkNearMiss(draft, props.minLength)
  if (kind) return reject(kind)
  const at = Date.now()
  now.value = at
  const anonymous = props.allowAnonymous && !!draft.anonymous
  const immediate = draft.immediate?.trim()
  const report: NearMissReport = {
    id: nextNearMissId(list.value, at),
    at,
    location: draft.location.trim(),
    category: draft.category,
    severity: draft.severity,
    description: draft.description.trim(),
    ...(immediate ? { immediate } : {}),
    ...(anonymous ? { anonymous: true } : props.reporter ? { reporter: props.reporter } : {}),
    status: 'open',
    dueAt: nearMissDueAt(at, draft.severity, props.dueDays),
  }
  commit([...list.value, report])
  Object.assign(draft, blank())
  emit('report', report)
  show(t.value.reported(report.id, day(report.dueAt)), 'success')
  return report
}

const actionFor = ref<string | null>(null)
const actionText = ref('')
function openAction(id: string): void {
  actionFor.value = id
  actionText.value = ''
}

/** 改變狀態：actioned 要有改善對策（note），closed 要先 actioned */
function setStatus(id: string, status: Exclude<NearMissStatus, 'open'>, note?: string): NearMissReport | null {
  if (props.disabled) return null
  const r = list.value.find((x) => x.id === id)
  const text = (note ?? (actionFor.value === id ? actionText.value : '')).trim()
  const kind = checkNearMissStatus(r, status, text)
  if (kind || !r) return reject(kind ?? 'unknown')
  if (status === 'closed' && !props.canClose) return null
  const at = Date.now()
  now.value = at
  const updated: NearMissReport =
    status === 'actioned' ? { ...r, status, action: text, actionAt: at } : { ...r, status, closedAt: at, ...(props.reporter ? { closedBy: props.reporter } : {}) }
  commit(list.value.map((x) => (x === r ? updated : x)))
  actionFor.value = null
  actionText.value = ''
  if (status === 'actioned') {
    emit('action', updated)
    show(t.value.actioned(r.id), 'success')
  } else {
    emit('close', updated)
    show(t.value.closed(r.id), 'success')
  }
  return updated
}

const ticker = setInterval(() => (now.value = Date.now()), 60_000)
onBeforeUnmount(() => {
  clearInterval(ticker)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ submit, setStatus, summary })
</script>
