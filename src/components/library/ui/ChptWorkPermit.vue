<template>
  <div class="flex flex-col gap-3" data-chpt-work-permit>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm font-medium text-content-primary" data-permit-active-count>{{ t.activeCount(counts.active + counts.expiring) }}</span>
      <span v-if="counts.expiring" class="text-sm font-medium text-warning-on-subtle" data-permit-expiring-count>{{ t.expiringCount(counts.expiring) }}</span>
      <span v-if="counts.expired" class="text-sm font-medium text-danger" data-permit-expired-count>{{ t.expiredCount(counts.expired) }}</span>
    </div>

    <form v-if="!disabled" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3" :aria-label="t.form" data-permit-form @submit.prevent="issue()">
      <div v-if="templates.length > 1" class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span class="text-sm text-content-secondary">{{ t.type }}</span>
        <ChptSegmented :model-value="typeId" :options="typeOptions" :aria-label="t.type" data-permit-type @update:model-value="setType(String($event))" />
      </div>
      <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
        <ChptSelect v-model="draft.location" :options="locations" :label="t.location" :placeholder="t.pick" full-width data-permit-location />
        <ChptInput v-model="draft.work" :label="t.work" :placeholder="t.workHint" full-width data-permit-work />
      </div>
      <div v-if="template?.checks.length" class="flex flex-col gap-1">
        <span class="text-sm text-content-secondary">{{ t.checks(draft.checks.length, template.checks.length) }}</span>
        <ChptCheckbox v-model="draft.checks" :items="checkItems" direction="column" :aria-label="t.checksLabel" data-permit-checks />
      </div>
      <div v-if="template?.gases?.length" class="flex flex-col gap-2">
        <span class="text-sm text-content-secondary">{{ t.gas }}</span>
        <div class="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-4">
          <div v-for="g in template.gases" :key="g.id" class="flex flex-col gap-1" :data-permit-gas="g.id" :data-out="gasOut.includes(g.id) || undefined">
            <ChptInputNumber v-model="draft.gas[g.id]" :controls="false" :step="0.1" :unit="g.unit" :label="g.label" :invalid="gasOut.includes(g.id)" size="sm" full-width />
            <span class="text-xs" :class="gasOut.includes(g.id) ? 'font-medium text-danger' : 'text-content-secondary'">{{ t.range(gasRangeText(g)) }}</span>
          </div>
        </div>
      </div>
      <ChptInput v-if="template?.needWatcher" v-model="draft.watcher" size="sm" full-width prefix-icon="visibility" :placeholder="t.watcher" :aria-label="t.watcher" data-permit-watcher />
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span v-if="template" class="text-xs text-content-secondary" data-permit-valid-hint>{{ t.validHint(template.validHours, clock(now + template.validHours * 3_600_000)) }}</span>
        <ChptButton type="submit" color="primary" icon="assignment_turned_in" class="ml-auto" data-permit-issue>{{ t.issue }}</ChptButton>
      </div>
    </form>

    <p v-if="flash" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="TONE[flash.tone].panel" role="status" data-permit-message :data-tone="flash.tone">
      <ChptIcon :size="20" :color="TONE[flash.tone].icon">{{ flash.tone === 'danger' ? 'error' : flash.tone === 'warning' ? 'warning' : 'check_circle' }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words" :class="TONE[flash.tone].text">{{ flash.text }}</span>
    </p>

    <p v-if="!shown.length" class="rounded-lg border border-dashed border-stroke-light px-3 py-6 text-center text-sm text-content-tertiary" data-permit-empty>{{ t.empty }}</p>
    <ul v-else class="flex flex-col gap-2" :aria-label="t.list" data-permit-list>
      <li v-for="{ p, state } in shown" :key="p.id" class="flex flex-col gap-1 rounded-lg border bg-surface-primary p-3" :class="STATE[state].border" :data-permit="p.id" :data-state="state">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-sm font-semibold text-content-primary">{{ p.id }}</span>
          <span class="rounded bg-surface-tertiary px-1.5 py-0.5 text-xs font-medium text-content-secondary">{{ typeName(p.type) }}</span>
          <span class="rounded px-1.5 py-0.5 text-xs font-medium" :class="STATE[state].tag" :data-permit-state-of="p.id">{{ t.states[state] }}</span>
          <span class="ml-auto text-xs tabular-nums" :class="STATE[state].time" :data-permit-time-of="p.id">{{ timeText(p, state) }}</span>
        </div>
        <p class="break-words text-sm text-content-primary">{{ p.location }} · {{ p.work }}</p>
        <p class="break-words text-xs text-content-secondary">
          {{ clock(p.issuedAt) }}–{{ clock(p.expiresAt) }}<template v-if="p.applicant"> · {{ t.applicant(p.applicant) }}</template><template v-if="p.watcher"> · {{ t.watcherName(p.watcher) }}</template>
        </p>
        <p v-if="Object.keys(p.gas).length" class="break-words text-xs tabular-nums text-content-secondary" :data-permit-gas-of="p.id">{{ gasText(p) }}</p>
        <p v-if="p.closeNote" class="break-words text-xs text-content-secondary">{{ p.closeNote }}</p>
        <form v-if="!disabled && p.status === 'active' && closingId === p.id" class="flex flex-wrap gap-2" @submit.prevent="close(p.id)">
          <div class="min-w-[12rem] flex-1">
            <ChptInput v-model="closeNote" size="sm" full-width :placeholder="t.closeNote" :aria-label="t.closeNote" data-permit-close-note />
          </div>
          <ChptButton type="submit" size="sm" color="primary" icon="check" data-permit-close-submit>{{ t.confirmClose }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" @click="closingId = null">{{ t.cancel }}</ChptButton>
        </form>
        <div v-else-if="!disabled && p.status === 'active'" class="flex flex-wrap gap-2">
          <ChptButton size="sm" is-outline color="secondary" icon="task_alt" :data-permit-close="p.id" @click="startClose(p.id)">{{ t.close }}</ChptButton>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptWorkPermit - 作業許可
 *
 * 選許可種類（動火、侷限空間…）、地點與作業內容，逐項確認安全措施、輸入氣體偵測讀值、指派監視人後開立；
 * 許可在 validHours 內有效，快到期與逾時都會標示（逾時送出 expire），完工後關閉。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptCheckbox from './ChptCheckbox.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkPermitIssue,
  gasFailures,
  gasRangeText,
  nextPermitId,
  permitCounts,
  permitExpiresAt,
  permitMinutesLeft,
  permitState,
  type PermitDraft,
  type PermitRejectKind,
  type PermitState,
  type PermitTemplate,
  type WorkPermit,
} from '../shared/workPermit'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 許可清單（v-model） */
    modelValue: WorkPermit[]
    /** 許可種類 */
    templates: PermitTemplate[]
    /** 地點選項 */
    locations: string[]
    /** 申請人 */
    applicant?: string
    /** 到期前幾分鐘標示快到期 */
    warnMinutes?: number
    /** 清單顯示最近幾張已關閉的許可 */
    closedCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    applicant: '',
    warnMinutes: 30,
    closedCount: 3,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', permits: WorkPermit[]): void
  /** 開立許可 */
  (e: 'issue', permit: WorkPermit): void
  /** 關閉許可 */
  (e: 'close', permit: WorkPermit): void
  /** 許可逾時還沒關閉 */
  (e: 'expire', permit: WorkPermit): void
  /** 被擋下 */
  (e: 'reject', kind: PermitRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.workPermit)
useKeepFocus()

const list = shallowRef<WorkPermit[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: WorkPermit[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const now = ref(Date.now())
const typeId = ref(props.templates[0]?.id ?? '')
const template = computed(() => props.templates.find((x) => x.id === typeId.value) ?? props.templates[0] ?? null)
const typeOptions = computed(() => props.templates.map((x) => ({ label: x.name, value: x.id })))
const typeName = (id: string) => props.templates.find((x) => x.id === id)?.name ?? id
const checkItems = computed(() => (template.value?.checks ?? []).map((c) => ({ label: c.hint ? t.value.checkHint(c.label, c.hint) : c.label, value: c.id })))

const blank = (): PermitDraft => ({ type: '', location: '', work: '', checks: [], gas: {}, watcher: '' })
const draft = reactive<PermitDraft>(blank())
/** 換種類時清掉已勾的措施與氣體讀值（各種類不同） */
function setType(id: string): void {
  if (id === typeId.value) return
  typeId.value = id
  draft.checks = []
  draft.gas = {}
}
const gasOut = computed(() => (template.value ? gasFailures(template.value, draft.gas) : []))

const counts = computed(() => permitCounts(list.value, now.value, props.warnMinutes))
const ORDER: Record<PermitState, number> = { expired: 0, expiring: 1, active: 2, closed: 3 }
const shown = computed(() => {
  const rows = list.value.map((p) => ({ p, state: permitState(p, now.value, props.warnMinutes) }))
  const open = rows.filter((r) => r.state !== 'closed').sort((a, b) => ORDER[a.state] - ORDER[b.state] || a.p.expiresAt - b.p.expiresAt)
  const closed = rows
    .filter((r) => r.state === 'closed')
    .sort((a, b) => (b.p.closedAt ?? 0) - (a.p.closedAt ?? 0))
    .slice(0, props.closedCount)
  return [...open, ...closed]
})

const pad = (n: number) => String(n).padStart(2, '0')
const clock = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const duration = (min: number) => (min >= 60 ? t.value.hoursMinutes(Math.floor(min / 60), min % 60) : t.value.minutes(min))
function timeText(p: WorkPermit, state: PermitState): string {
  if (state === 'closed') return p.closedAt ? t.value.closedAt(clock(p.closedAt)) : ''
  const left = permitMinutesLeft(p, now.value)
  return left < 0 ? t.value.overdue(duration(-left)) : t.value.left(duration(left))
}
function gasText(p: WorkPermit): string {
  const tpl = props.templates.find((x) => x.id === p.type)
  return Object.entries(p.gas)
    .map(([id, v]) => {
      const g = tpl?.gases?.find((x) => x.id === id)
      return g ? `${g.label} ${v} ${g.unit}` : `${id} ${v}`
    })
    .join(' · ')
}

const STATE: Record<PermitState, { border: string; tag: string; time: string }> = {
  active: { border: 'border-stroke-light', tag: 'bg-success-subtle text-success-on-subtle', time: 'text-content-secondary' },
  expiring: { border: 'border-warning', tag: 'bg-warning-subtle text-warning-on-subtle', time: 'font-medium text-warning-on-subtle' },
  expired: { border: 'border-danger', tag: 'bg-danger-subtle text-danger-on-subtle', time: 'font-medium text-danger' },
  closed: { border: 'border-stroke-light', tag: 'bg-surface-tertiary text-content-tertiary', time: 'text-content-tertiary' },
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

function reject(kind: PermitRejectKind): null {
  const tpl = template.value
  const text =
    kind === 'noTemplate' ? t.value.noTemplate
    : kind === 'noLocation' ? t.value.noLocation
    : kind === 'noWork' ? t.value.noWork
    : kind === 'checksIncomplete' ? t.value.checksIncomplete((tpl?.checks.length ?? 0) - draft.checks.length)
    : kind === 'noGas' ? t.value.noGas
    : kind === 'gasOut' ? t.value.gasOut((tpl?.gases ?? []).filter((g) => gasOut.value.includes(g.id)).map((g) => g.label).join(t.value.sep))
    : kind === 'noWatcher' ? t.value.noWatcher
    : t.value.unknown
  show(text, 'danger')
  emit('reject', kind)
  return null
}

/** 開立許可；可由程式帶入欄位（type 為許可種類 id） */
function issue(values?: Partial<PermitDraft>): WorkPermit | null {
  if (props.disabled) return null
  if (values?.type) setType(values.type)
  if (values) Object.assign(draft, { ...values, type: '' })
  const tpl = template.value
  const kind = checkPermitIssue(tpl, draft)
  if (kind || !tpl) return reject(kind ?? 'noTemplate')
  const at = Date.now()
  now.value = at
  const gas: Record<string, number> = {}
  for (const g of tpl.gases ?? []) gas[g.id] = draft.gas[g.id] as number
  const watcher = draft.watcher?.trim()
  const permit: WorkPermit = {
    id: nextPermitId(list.value, at),
    type: tpl.id,
    location: draft.location.trim(),
    work: draft.work.trim(),
    checks: tpl.checks.map((c) => c.id),
    gas,
    ...(tpl.needWatcher && watcher ? { watcher } : {}),
    ...(props.applicant ? { applicant: props.applicant } : {}),
    issuedAt: at,
    expiresAt: permitExpiresAt(tpl, at),
    status: 'active',
  }
  commit([...list.value, permit])
  Object.assign(draft, blank())
  emit('issue', permit)
  show(t.value.issued(permit.id, clock(permit.expiresAt)), 'success')
  return permit
}

const closingId = ref<string | null>(null)
const closeNote = ref('')
function startClose(id: string): void {
  closingId.value = id
  closeNote.value = ''
}

/** 關閉許可（完工、收工） */
function close(id: string, note?: string): WorkPermit | null {
  if (props.disabled) return null
  const p = list.value.find((x) => x.id === id)
  if (!p || p.status !== 'active') return reject('unknown')
  const at = Date.now()
  now.value = at
  const text = (note ?? (closingId.value === id ? closeNote.value : '')).trim()
  const updated: WorkPermit = { ...p, status: 'closed', closedAt: at, ...(text ? { closeNote: text } : {}) }
  commit(list.value.map((x) => (x === p ? updated : x)))
  closingId.value = null
  closeNote.value = ''
  emit('close', updated)
  show(t.value.closed(p.id), 'success')
  return updated
}

/** 逾時通知（每張許可只送一次） */
const notified = new Set<string>()
function tick(): void {
  now.value = Date.now()
  for (const p of list.value) {
    if (p.status !== 'active' || notified.has(p.id) || now.value < p.expiresAt) continue
    notified.add(p.id)
    emit('expire', p)
    show(t.value.expiredNow(p.id, p.location), 'danger')
  }
}
const ticker = setInterval(tick, 30_000)
onBeforeUnmount(() => {
  clearInterval(ticker)
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ issue, close, tick, counts })
</script>
