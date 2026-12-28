<template>
  <div class="flex flex-col gap-3" data-chpt-ppe-issue :data-phase="person ? 'issue' : 'scan'">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-ppe-today>{{ t.today(todayCount) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-ppe-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-ppe-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : person ? 'badge' : 'contactless' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <template v-if="person && !disabled">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span class="text-sm text-content-secondary">{{ t.reason }}</span>
          <ChptSegmented v-model="reasonOverride" :options="reasonOptions" :aria-label="t.reason" data-ppe-reason />
        </div>
        <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.items" data-ppe-items>
          <li
            v-for="s in statuses"
            :key="s.item"
            class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-stroke-light px-3 py-2 last:border-b-0"
            :data-ppe-item="s.item"
            :data-state="s.state"
          >
            <ChptIcon :size="20" :color="STATE[s.state].icon" class="shrink-0">{{ STATE[s.state].glyph }}</ChptIcon>
            <span class="min-w-[9rem] flex-1">
              <span class="block break-words text-sm font-medium text-content-primary">{{ itemName(s.item) }}</span>
              <span class="block text-xs" :class="STATE[s.state].text" :data-ppe-state-of="s.item">{{ stateText(s) }}</span>
            </span>
            <span class="ml-auto flex flex-wrap items-center gap-2">
              <div v-if="sizesOf(s.item).length" class="w-24">
                <ChptSelect v-model="sizeChoice[s.item]" :options="sizesOf(s.item)" size="sm" :placeholder="t.size" full-width :data-ppe-size="s.item" />
              </div>
              <ChptButton size="sm" :is-outline="s.state === 'ok' || s.state === 'dueSoon'" :color="s.state === 'ok' || s.state === 'dueSoon' ? 'secondary' : 'primary'" icon="front_hand" :data-ppe-issue="s.item" @click="issue(s.item)">
                {{ t.issue }}
              </ChptButton>
            </span>
          </li>
        </ul>
        <div class="flex flex-wrap gap-2">
          <ChptButton v-if="dueItems.length > 1" size="sm" color="primary" icon="done_all" data-ppe-issue-all @click="issueAllDue()">{{ t.issueAll(dueItems.length) }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-ppe-done @click="cancel()">{{ t.done }}</ChptButton>
        </div>
      </template>
    </div>

    <form v-if="manual && !disabled && !person" class="flex gap-2" @submit.prevent="submitManual">
      <div class="min-w-0 flex-1">
        <ChptInput v-model="manualCode" code size="sm" full-width prefix-icon="badge" :placeholder="t.manual" :aria-label="t.manual" data-ppe-manual />
      </div>
      <ChptButton size="sm" is-outline type="submit" :disabled="!manualCode.trim()">{{ t.start }}</ChptButton>
    </form>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-ppe-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-ppe-record="r.id">
          <span class="min-w-[8rem] flex-1 break-words text-content-primary">{{ personName(r.person) }} · {{ itemName(r.item) }}<template v-if="r.size"> ({{ r.size }})</template></span>
          <span class="rounded bg-surface-tertiary px-1.5 py-0.5 text-xs text-content-secondary">{{ t.reasons[r.reason] }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ stamp(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPpeIssue - 防護具發放
 *
 * 刷員工證後列出這個崗位應配的防護具與狀態（未領、有效、快到期、已到期），選尺寸後發放。
 * 到期更換與首次發放不能提早領；損壞、遺失可以隨時補發。尺寸預設帶入人員的慣用尺寸。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import {
  checkPpeIssue,
  findPpePerson,
  nextPpeIssueId,
  ppeStatus,
  suggestPpeReason,
  type PpeIssueRecord,
  type PpeItem,
  type PpeItemStatus,
  type PpePerson,
  type PpeReason,
  type PpeRejectKind,
  type PpeRole,
  type PpeState,
} from '../shared/ppeIssue'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 發放紀錄（v-model） */
    modelValue: PpeIssueRecord[]
    /** 防護具 */
    items: PpeItem[]
    /** 崗位與應配防護具 */
    roles: PpeRole[]
    /** 人員 */
    people: PpePerson[]
    /** 到期前幾天標示快到期 */
    warnDays?: number
    /** 發放人 */
    operator?: string
    /** 顯示最近幾筆發放 */
    recentCount?: number
    title?: string
    listen?: boolean
    manual?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    warnDays: 7,
    operator: '',
    recentCount: 6,
    title: '',
    listen: true,
    manual: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: PpeIssueRecord[]): void
  /** 發放一項 */
  (e: 'issue', record: PpeIssueRecord): void
  /** 被擋下 */
  (e: 'reject', kind: PpeRejectKind, code: string): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.ppeIssue)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

const list = shallowRef<PpeIssueRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const person = useHeldItem(() => props.people, (p) => p.id)
const now = ref(Date.now())
const statuses = computed(() => (person.value ? ppeStatus(person.value, props.roles, props.items, list.value, now.value, props.warnDays) : []))
const dueItems = computed(() => statuses.value.filter((s) => s.state === 'missing' || s.state === 'due'))
const sizeChoice = reactive<Record<string, string>>({})

/** 'auto' 依狀態決定原因 */
type ReasonChoice = 'auto' | 'damaged' | 'lost'
const reasonOverride = ref<ReasonChoice>('auto')
const reasonOptions = computed(() => [
  { label: t.value.reasonAuto, value: 'auto' },
  { label: t.value.reasons.damaged, value: 'damaged' },
  { label: t.value.reasons.lost, value: 'lost' },
])

const itemName = (id: string) => props.items.find((i) => i.id === id)?.name ?? id
const personName = (id: string) => props.people.find((p) => p.id === id)?.name ?? id
const sizesOf = (id: string) => props.items.find((i) => i.id === id)?.sizes ?? []
const roleName = computed(() => props.roles.find((r) => r.id === person.value?.role)?.name ?? '')

const startOfDay = computed(() => {
  const d = new Date(now.value)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
})
const todayCount = computed(() => list.value.filter((r) => r.at >= startOfDay.value).length)
const recent = computed(() => [...list.value].sort((a, b) => b.at - a.at).slice(0, props.recentCount))

const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const day = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
function stateText(s: PpeItemStatus): string {
  if (s.state === 'missing' || s.dueAt === null || s.daysLeft === null) return t.value.missing
  if (s.state === 'due') return t.value.due(day(s.dueAt), -s.daysLeft)
  return t.value.valid(day(s.dueAt), s.daysLeft)
}

const STATE: Record<PpeState, { icon: 'success' | 'warning' | 'danger' | 'content-tertiary'; glyph: string; text: string }> = {
  missing: { icon: 'danger', glyph: 'radio_button_unchecked', text: 'font-medium text-danger' },
  due: { icon: 'danger', glyph: 'event_busy', text: 'font-medium text-danger' },
  dueSoon: { icon: 'warning', glyph: 'schedule', text: 'font-medium text-warning-on-subtle' },
  ok: { icon: 'success', glyph: 'check_circle', text: 'text-content-secondary' },
}
const TONE = {
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-primary', icon: 'content-tertiary' },
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
} as const
type Tone = keyof typeof TONE

const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
const tone = computed<Tone>(() => flash.value?.tone ?? 'neutral')
const prompt = computed(() => {
  const p = person.value
  if (!p) return t.value.scan
  return dueItems.value.length ? t.value.needs(p.name, roleName.value, dueItems.value.length) : t.value.allGood(p.name, roleName.value)
})
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tn: Tone): void {
  flash.value = { text, tone: tn }
  speak(text, tn === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

function reject(kind: PpeRejectKind, code: string, item?: string): null {
  const name = item ? itemName(item) : ''
  const text =
    kind === 'unknownPerson' ? t.value.unknownPerson(code)
    : kind === 'unknownItem' ? t.value.unknownItem(code)
    : kind === 'notRequired' ? t.value.notRequired(name)
    : kind === 'noSize' ? t.value.noSize(name)
    : t.value.tooEarly(name, stateText(statuses.value.find((s) => s.item === item) ?? { item: '', state: 'missing', last: null, dueAt: null, daysLeft: null }))
  beep.play('ng')
  show(text, 'danger')
  emit('reject', kind, code)
  return null
}

/** 刷員工證 */
function scan(code: string): PpePerson | null {
  if (props.disabled || !code.trim()) return null
  const p = findPpePerson(props.people, code)
  if (!p) return reject('unknownPerson', code.trim())
  now.value = Date.now()
  person.value = p
  reasonOverride.value = 'auto'
  for (const k of Object.keys(sizeChoice)) delete sizeChoice[k]
  for (const [k, v] of Object.entries(p.sizes ?? {})) sizeChoice[k] = v
  flash.value = null
  beep.play('ok')
  return p
}

/** 發放一項；可指定尺寸與原因 */
function issue(itemId: string, opts?: { size?: string; reason?: PpeReason }): PpeIssueRecord | null {
  const p = person.value
  if (props.disabled || !p) return null
  now.value = Date.now()
  const status = statuses.value.find((s) => s.item === itemId)
  const reason: PpeReason = opts?.reason ?? (reasonOverride.value === 'auto' ? suggestPpeReason(status?.state ?? 'missing') : reasonOverride.value)
  if (opts?.size !== undefined) sizeChoice[itemId] = opts.size
  const size = sizeChoice[itemId] || undefined
  const kind = checkPpeIssue(p, itemId, reason, size, props.roles, props.items, list.value, now.value)
  if (kind) return reject(kind, kind === 'unknownItem' ? itemId : p.id, itemId)
  const at = now.value
  const rec: PpeIssueRecord = {
    id: nextPpeIssueId(list.value, at),
    at,
    person: p.id,
    item: itemId,
    ...(sizesOf(itemId).length && size ? { size } : {}),
    reason,
    ...(props.operator ? { by: props.operator } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('issue', rec)
  beep.play('ok')
  show(t.value.issued(p.name, itemName(itemId), t.value.reasons[reason]), 'success')
  return rec
}

/** 一次發放所有未領與已到期的項目 */
function issueAllDue(): PpeIssueRecord[] {
  const out: PpeIssueRecord[] = []
  for (const s of [...dueItems.value]) {
    const r = issue(s.item, { reason: s.state === 'missing' ? 'new' : 'due' })
    // 停在被擋下的項目，保留錯誤訊息
    if (!r) return out
    out.push(r)
  }
  if (out.length > 1 && person.value) show(t.value.issuedMany(person.value.name, out.length), 'success')
  return out
}

/** 結束這位人員 */
function cancel(): void {
  person.value = null
  flash.value = null
}

const manualCode = ref('')
function submitManual(): void {
  scan(manualCode.value)
  manualCode.value = ''
}

useScanListener({
  onScan: (code) => void scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ scan, issue, issueAllDue, cancel })
</script>
