<template>
  <div class="flex flex-col gap-3" data-chpt-kaizen-idea>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-kz-summary>{{ t.summary(summary.total, money(summary.saving), money(summary.reward)) }}</span>
    </div>

    <form v-if="!disabled" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3" :aria-label="t.form" data-kz-form @submit.prevent="submit()">
      <div class="grid grid-cols-1 gap-3" :class="areas.length ? 'sm:grid-cols-[2fr_1fr]' : ''">
        <ChptInput v-model="draft.title" :label="t.ideaTitle" :placeholder="t.ideaTitleHint" full-width data-kz-title />
        <ChptSelect v-if="areas.length" v-model="draft.area" :options="areas" :label="t.area" :placeholder="t.pick" full-width data-kz-area />
      </div>
      <div class="grid gap-3 grid-cols-1 md:grid-cols-2">
        <ChptTextarea v-model="draft.problem" :label="t.problem" :placeholder="t.problemHint" :rows="3" full-width data-kz-problem />
        <ChptTextarea v-model="draft.idea" :label="t.idea" :placeholder="t.ideaHint" :rows="3" full-width data-kz-idea />
      </div>
      <div class="flex flex-col gap-1">
        <span class="text-sm text-content-secondary">{{ t.benefits }}</span>
        <ChptCheckbox v-model="draft.benefits" :items="benefitItems" direction="row" :aria-label="t.benefits" data-kz-benefits />
      </div>
      <div class="flex flex-wrap items-end gap-3">
        <div class="w-56 max-w-full">
          <ChptInputNumber v-model="draft.saving" :min="0" :step="1000" :controls="false" :unit="currency" :label="t.saving" size="sm" full-width data-kz-saving />
        </div>
        <ChptButton type="submit" color="primary" icon="lightbulb" class="ml-auto" data-kz-submit>{{ t.submit }}</ChptButton>
      </div>
    </form>

    <p v-if="flash" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="TONE[flash.tone].panel" role="status" data-kz-message :data-tone="flash.tone">
      <ChptIcon :size="20" :color="TONE[flash.tone].icon">{{ flash.tone === 'danger' ? 'error' : 'check_circle' }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words" :class="TONE[flash.tone].text">{{ flash.text }}</span>
    </p>

    <div class="-mx-1 overflow-x-auto px-1 pb-1">
      <ChptSegmented v-model="filter" :options="filterOptions" :aria-label="t.filter" data-kz-filter />
    </div>

    <p v-if="!shown.length" class="rounded-lg border border-dashed border-stroke-light px-3 py-6 text-center text-sm text-content-tertiary" data-kz-empty>{{ t.empty }}</p>
    <ul v-else class="flex flex-col gap-2" :aria-label="t.list" data-kz-list>
      <li v-for="k in shown" :key="k.id" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" :data-kz-idea="k.id" :data-status="k.status">
        <div class="flex flex-wrap items-center gap-2">
          <span class="text-xs font-medium text-content-secondary">{{ k.id }}</span>
          <span class="rounded px-1.5 py-0.5 text-xs font-medium" :class="STATUS[k.status]" :data-kz-status-of="k.id">{{ t.statuses[k.status] }}</span>
          <span v-if="k.grade" class="rounded bg-accent-subtle px-1.5 py-0.5 text-xs font-semibold text-content-primary" :data-kz-grade-of="k.id">{{ t.gradeReward(k.grade, k.score ?? 0, money(k.reward ?? 0)) }}</span>
          <span class="ml-auto text-xs text-content-secondary">{{ day(k.at) }}<template v-if="k.proposer"> · {{ k.proposer }}</template><template v-if="k.area"> · {{ k.area }}</template></span>
        </div>
        <p class="break-words text-sm font-semibold text-content-primary">{{ k.title }}</p>
        <div class="grid gap-2 text-sm grid-cols-1 md:grid-cols-2">
          <p class="break-words text-content-secondary"><span class="font-medium text-content-primary">{{ t.problem }}：</span>{{ k.problem }}</p>
          <p class="break-words text-content-secondary"><span class="font-medium text-content-primary">{{ t.idea }}：</span>{{ k.idea }}</p>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <span v-for="b in k.benefits" :key="b" class="rounded bg-surface-tertiary px-1.5 py-0.5 text-xs text-content-secondary">{{ t.benefitNames[b] }}</span>
          <span v-if="k.saving !== undefined || k.actualSaving !== undefined" class="text-xs tabular-nums text-content-secondary" :data-kz-saving-of="k.id">
            {{ k.actualSaving !== undefined ? t.actualSaving(money(k.actualSaving)) : t.expectedSaving(money(k.saving ?? 0)) }}
          </span>
        </div>
        <p v-if="lastNote(k)" class="break-words text-xs text-content-secondary">{{ lastNote(k) }}</p>

        <!-- 審核動作 -->
        <form v-if="canReview && !disabled && active?.id === k.id && active.mode === 'approve'" class="flex flex-col gap-2 rounded-md bg-surface-secondary p-2" data-kz-review @submit.prevent="approve(k.id)">
          <div class="grid grid-cols-1 gap-2 min-[420px]:grid-cols-3">
            <ChptInputNumber v-for="c in usedCriteria" :key="c.id" v-model="reviewScores[c.id]" :min="0" :max="c.max" :step="1" :label="t.criterionMax(c.label, c.max)" size="sm" full-width :data-kz-criterion="c.id" />
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <span class="text-sm" :class="reviewTotal ? 'font-semibold text-content-primary' : 'text-content-tertiary'" data-kz-review-total>{{ reviewTotal ? t.reviewTotal(reviewTotal.score, reviewTotal.max, reviewTier?.grade ?? '—', money(reviewTier?.reward ?? 0)) : t.scoreAll }}</span>
            <ChptButton type="submit" size="sm" color="success" icon="thumb_up" class="ml-auto" data-kz-approve-submit>{{ t.approve }}</ChptButton>
            <ChptButton size="sm" is-outline color="secondary" @click="active = null">{{ t.cancel }}</ChptButton>
          </div>
        </form>
        <form v-else-if="canReview && !disabled && active?.id === k.id" class="flex flex-wrap gap-2" data-kz-step @submit.prevent="runStep(k.id)">
          <div v-if="active.mode === 'implement'" class="w-56 max-w-full">
            <ChptInputNumber v-model="actualSaving" :min="0" :step="1000" :controls="false" :unit="currency" size="sm" :aria-label="t.actualSavingLabel" :placeholder="t.actualSavingLabel" full-width data-kz-actual />
          </div>
          <div class="min-w-[12rem] flex-1">
            <ChptInput v-model="stepNote" size="sm" full-width :placeholder="active.mode === 'decline' ? t.declineNote : t.note" :aria-label="active.mode === 'decline' ? t.declineNote : t.note" data-kz-note />
          </div>
          <ChptButton type="submit" size="sm" :color="active.mode === 'decline' ? 'danger' : 'primary'" data-kz-step-submit>{{ t.confirm }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" @click="active = null">{{ t.cancel }}</ChptButton>
        </form>
        <div v-else-if="canReview && !disabled && actionsOf(k.status).length" class="flex flex-wrap gap-2">
          <ChptButton
            v-for="m in actionsOf(k.status)"
            :key="m"
            size="sm"
            is-outline
            :color="m === 'decline' ? 'danger' : 'secondary'"
            :icon="ACTION_ICON[m]"
            :data-kz-action="`${k.id}:${m}`"
            @click="open(k.id, m)"
          >
            {{ t.actions[m] }}
          </ChptButton>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptKaizenIdea - 改善提案
 *
 * 現場人員填寫現況問題、改善做法、效益類別（安全、品質、成本、交期、士氣）與預估節省後提案；
 * 有審核權限時依評分表打分決定等級與獎金，再依序標記實施、結案，或不採用。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptCheckbox from './ChptCheckbox.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import ChptTextarea from './ChptTextarea.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  canKaizenMove,
  checkKaizenDraft,
  DEFAULT_KAIZEN_TIERS,
  KAIZEN_BENEFITS,
  kaizenScore,
  kaizenSummary,
  kaizenTier,
  nextKaizenId,
  type KaizenCriterion,
  type KaizenDraft,
  type KaizenIdea,
  type KaizenRejectKind,
  type KaizenStatus,
  type KaizenTier,
} from '../shared/kaizenIdea'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 提案清單（v-model） */
    modelValue: KaizenIdea[]
    /** 評分表；不給時用效益 10、創意 5、水平展開 5 */
    criteria?: KaizenCriterion[]
    /** 獎勵等級 */
    tiers?: KaizenTier[]
    /** 區域選項；有給時提案可選區域 */
    areas?: string[]
    /** 提案人 */
    proposer?: string
    /** 可以審核（評分、實施、結案、不採用） */
    canReview?: boolean
    /** 審核人，記在流轉紀錄上 */
    reviewer?: string
    /** 問題加做法至少幾個字 */
    minLength?: number
    /** 金額前綴 */
    currency?: string
    title?: string
    disabled?: boolean
  }>(),
  {
    criteria: undefined,
    tiers: () => [...DEFAULT_KAIZEN_TIERS],
    areas: () => [],
    proposer: '',
    canReview: false,
    reviewer: '',
    minLength: 10,
    currency: '$',
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', ideas: KaizenIdea[]): void
  /** 新提案 */
  (e: 'submit', idea: KaizenIdea): void
  /** 評分核准 */
  (e: 'approve', idea: KaizenIdea): void
  /** 不採用 */
  (e: 'decline', idea: KaizenIdea): void
  /** 完成實施 */
  (e: 'implement', idea: KaizenIdea): void
  /** 結案 */
  (e: 'close', idea: KaizenIdea): void
  /** 被擋下 */
  (e: 'reject', kind: KaizenRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.kaizenIdea)
useKeepFocus()

const list = shallowRef<KaizenIdea[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: KaizenIdea[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const usedCriteria = computed<KaizenCriterion[]>(
  () =>
    props.criteria ?? [
      { id: 'effect', label: t.value.defaultCriteria.effect, max: 10 },
      { id: 'creativity', label: t.value.defaultCriteria.creativity, max: 5 },
      { id: 'spread', label: t.value.defaultCriteria.spread, max: 5 },
    ],
)
const benefitItems = computed(() => KAIZEN_BENEFITS.map((b) => ({ label: t.value.benefitNames[b], value: b })))
const summary = computed(() => kaizenSummary(list.value))

const blank = (): KaizenDraft => ({ title: '', problem: '', idea: '', benefits: [], saving: null, area: '' })
const draft = reactive<KaizenDraft>(blank())

type Filter = 'open' | 'done' | 'declined' | 'all'
const filter = ref<Filter>('open')
const FILTER: Record<Filter, readonly KaizenStatus[]> = {
  open: ['submitted', 'approved'],
  done: ['implemented', 'closed'],
  declined: ['declined'],
  all: ['submitted', 'approved', 'implemented', 'closed', 'declined'],
}
const filterOptions = computed(() =>
  (['open', 'done', 'declined', 'all'] as const).map((f) => ({ value: f, label: t.value.filters[f](list.value.filter((k) => FILTER[f].includes(k.status)).length) })),
)
const shown = computed(() => list.value.filter((k) => FILTER[filter.value].includes(k.status)).sort((a, b) => b.at - a.at))

type Action = 'approve' | 'implement' | 'close' | 'decline'
const ACTION_ICON: Record<Action, string> = { approve: 'grading', implement: 'build', close: 'task_alt', decline: 'block' }
const actionsOf = (s: KaizenStatus): Action[] =>
  s === 'submitted' ? ['approve', 'decline'] : s === 'approved' ? ['implement', 'decline'] : s === 'implemented' ? ['close'] : []
const STATUS: Record<KaizenStatus, string> = {
  submitted: 'bg-info-subtle text-info-on-subtle',
  approved: 'bg-warning-subtle text-warning-on-subtle',
  implemented: 'bg-success-subtle text-success-on-subtle',
  closed: 'bg-surface-tertiary text-content-secondary',
  declined: 'bg-danger-subtle text-danger-on-subtle',
}
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
} as const

const active = shallowRef<{ id: string; mode: Action } | null>(null)
const reviewScores = reactive<Record<string, number | null>>({})
const stepNote = ref('')
const actualSaving = ref<number | null>(null)
const reviewTotal = computed(() => kaizenScore(usedCriteria.value, reviewScores))
const reviewTier = computed(() => (reviewTotal.value ? kaizenTier(reviewTotal.value.score, props.tiers) : null))
function open(id: string, mode: Action): void {
  active.value = { id, mode }
  for (const k of Object.keys(reviewScores)) delete reviewScores[k]
  stepNote.value = ''
  const k = list.value.find((x) => x.id === id)
  actualSaving.value = mode === 'implement' ? (k?.saving ?? null) : null
}

const money = (n: number) => {
  const r = Math.round(n)
  return `${r < 0 ? '-' : ''}${props.currency}${String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`
}
const pad = (n: number) => String(n).padStart(2, '0')
const day = (at: number) => {
  const d = new Date(at)
  return `${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())}`
}
function lastNote(k: KaizenIdea): string {
  for (let i = k.history.length - 1; i >= 0; i--) {
    const h = k.history[i]
    if (h?.note) return t.value.historyNote(t.value.statuses[h.status], h.note, h.by ?? '')
  }
  return ''
}

type Tone = keyof typeof TONE
const flash = shallowRef<{ tone: Tone; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: Tone): void {
  flash.value = { text, tone }
  speak(text, tone === 'danger' ? { politeness: 'assertive' } : undefined)
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

function reject(kind: KaizenRejectKind): null {
  const text =
    kind === 'noTitle' ? t.value.noTitle
    : kind === 'noProblem' ? t.value.noProblem
    : kind === 'noIdea' ? t.value.noIdea
    : kind === 'tooShort' ? t.value.tooShort(props.minLength)
    : kind === 'noBenefit' ? t.value.noBenefit
    : kind === 'badScore' ? t.value.badScore
    : t.value.badMove
  show(text, 'danger')
  emit('reject', kind)
  return null
}

/** 提案；可由程式帶入欄位 */
function submit(values?: Partial<KaizenDraft>): KaizenIdea | null {
  if (props.disabled) return null
  if (values) Object.assign(draft, values)
  const kind = checkKaizenDraft(draft, props.minLength)
  if (kind) return reject(kind)
  const at = Date.now()
  const area = draft.area?.trim()
  const idea: KaizenIdea = {
    id: nextKaizenId(list.value, at),
    title: draft.title.trim(),
    problem: draft.problem.trim(),
    idea: draft.idea.trim(),
    benefits: KAIZEN_BENEFITS.filter((b) => draft.benefits.includes(b)),
    ...(typeof draft.saving === 'number' ? { saving: draft.saving } : {}),
    ...(area ? { area } : {}),
    ...(props.proposer ? { proposer: props.proposer } : {}),
    at,
    status: 'submitted',
    history: [{ status: 'submitted', at, ...(props.proposer ? { by: props.proposer } : {}) }],
  }
  commit([...list.value, idea])
  Object.assign(draft, blank())
  filter.value = 'open'
  emit('submit', idea)
  show(t.value.submitted(idea.id), 'success')
  return idea
}

function move(id: string, to: KaizenStatus, patch: Partial<KaizenIdea>, note?: string): KaizenIdea | null {
  if (props.disabled || !props.canReview) return null
  const k = list.value.find((x) => x.id === id)
  if (!k || !canKaizenMove(k.status, to)) return reject('badMove')
  const at = Date.now()
  const text = note?.trim()
  const updated: KaizenIdea = {
    ...k,
    ...patch,
    status: to,
    history: [...k.history, { status: to, at, ...(props.reviewer ? { by: props.reviewer } : {}), ...(text ? { note: text } : {}) }],
  }
  commit(list.value.map((x) => (x === k ? updated : x)))
  active.value = null
  return updated
}

/** 評分核准；scores 不給時用畫面上的分數 */
function approve(id: string, scores?: Record<string, number>, note?: string): KaizenIdea | null {
  const s = scores ?? { ...reviewScores }
  const total = kaizenScore(usedCriteria.value, s)
  if (!total) return reject('badScore')
  const tier = kaizenTier(total.score, props.tiers)
  const kept: Record<string, number> = {}
  for (const c of usedCriteria.value) kept[c.id] = s[c.id] as number
  const updated = move(id, 'approved', { scores: kept, score: total.score, ...(tier ? { grade: tier.grade, reward: tier.reward } : {}) }, note)
  if (updated) {
    emit('approve', updated)
    show(t.value.approved(updated.id, updated.grade ?? '—', money(updated.reward ?? 0)), 'success')
  }
  return updated
}

/** 不採用 */
function decline(id: string, note?: string): KaizenIdea | null {
  const updated = move(id, 'declined', {}, note)
  if (updated) {
    emit('decline', updated)
    show(t.value.declined(updated.id), 'success')
  }
  return updated
}

/** 完成實施；可填實際每年節省 */
function implement(id: string, saving?: number | null, note?: string): KaizenIdea | null {
  const updated = move(id, 'implemented', typeof saving === 'number' ? { actualSaving: saving } : {}, note)
  if (updated) {
    emit('implement', updated)
    show(t.value.implemented(updated.id), 'success')
  }
  return updated
}

/** 結案 */
function close(id: string, note?: string): KaizenIdea | null {
  const updated = move(id, 'closed', {}, note)
  if (updated) {
    emit('close', updated)
    show(t.value.closed(updated.id), 'success')
  }
  return updated
}

function runStep(id: string): void {
  const mode = active.value?.mode
  if (mode === 'decline') decline(id, stepNote.value)
  else if (mode === 'implement') implement(id, actualSaving.value, stepNote.value)
  else if (mode === 'close') close(id, stepNote.value)
}

defineExpose({ submit, approve, decline, implement, close, summary })
</script>
