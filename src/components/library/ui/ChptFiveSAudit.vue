<template>
  <div class="flex flex-col gap-3" data-chpt-five-s-audit>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-5s-progress>{{ t.progress(scoredCount, items.length) }}</span>
    </div>

    <div class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3">
      <div class="flex flex-wrap items-end gap-x-4 gap-y-2">
        <div class="w-56 max-w-full">
          <ChptSelect :model-value="currentArea" :options="areas" :label="t.area" :placeholder="t.pick" :disabled="disabled" full-width data-5s-area @update:model-value="setArea(String($event ?? ''))" />
        </div>
        <div class="flex items-baseline gap-2" data-5s-total>
          <template v-if="scoredCount">
            <span class="text-3xl font-bold tabular-nums" :class="GRADE_TEXT[gradeTone(grade)]" data-5s-pct>{{ total.pct }}%</span>
            <span class="rounded px-2 py-0.5 text-sm font-semibold" :class="GRADE_TAG[gradeTone(grade)]" data-5s-grade>{{ grade }}</span>
            <span class="text-xs tabular-nums text-content-secondary">{{ total.score }}/{{ total.max }}</span>
          </template>
          <span v-else class="text-3xl font-bold text-content-tertiary" data-5s-pct>—</span>
        </div>
        <span v-if="previous" class="text-sm" :class="scoredCount ? deltaClass : 'text-content-secondary'" data-5s-delta>{{ scoredCount ? t.delta(previous.grade, previous.pct, deltaText) : t.last(previous.grade, previous.pct) }}</span>
        <span v-else-if="currentArea" class="text-sm text-content-tertiary" data-5s-delta>{{ t.firstAudit }}</span>
      </div>
      <ul class="grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 lg:grid-cols-5" :aria-label="t.categories" data-5s-categories>
        <li v-for="c in usedCategories" :key="c" class="flex flex-col gap-1 rounded-md bg-surface-primary px-2 py-1.5" :data-5s-category="c">
          <span class="flex items-baseline justify-between gap-2 text-xs">
            <span class="font-medium text-content-primary">{{ t.categoryNames[c] }}</span>
            <span class="tabular-nums text-content-secondary">{{ catScores[c]?.pct ?? 0 }}%</span>
          </span>
          <span class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
            <span class="block h-full rounded-full" :class="BAR[gradeTone(fiveSGrade(catScores[c]?.pct ?? 0, grades))]" :style="{ width: `${catScores[c]?.pct ?? 0}%` }" />
          </span>
        </li>
      </ul>
    </div>

    <p v-if="flash" class="flex items-start gap-2 rounded-lg border p-3 text-sm font-semibold" :class="TONE[flash.tone].panel" role="status" data-5s-message :data-tone="flash.tone">
      <ChptIcon :size="20" :color="TONE[flash.tone].icon">{{ flash.tone === 'danger' ? 'error' : 'check_circle' }}</ChptIcon>
      <span class="min-w-0 flex-1 break-words" :class="TONE[flash.tone].text">{{ flash.text }}</span>
    </p>

    <form v-if="!disabled" class="flex flex-col gap-3" :aria-label="t.form" @submit.prevent="submit()">
      <section v-for="c in usedCategories" :key="c" class="rounded-lg border border-stroke-light bg-surface-primary" :data-5s-section="c">
        <h3 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.categoryNames[c] }}</h3>
        <ul class="flex flex-col">
          <li v-for="item in itemsOf(c)" :key="item.id" class="flex flex-col gap-2 border-b border-stroke-light px-3 py-2 last:border-b-0" :data-5s-item="item.id" :data-score="scores[item.id]">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
              <span class="min-w-[10rem] flex-1">
                <span class="block break-words text-sm font-medium text-content-primary">{{ item.label }}</span>
                <span v-if="item.hint" class="block break-words text-xs text-content-secondary">{{ item.hint }}</span>
              </span>
              <ChptSegmented class="ml-auto" :model-value="scores[item.id]" :options="scoreOptions" size="sm" :aria-label="t.scoreOf(item.label)" :data-5s-score="item.id" @update:model-value="setScore(item.id, Number($event))" />
            </div>
            <ChptInput
              v-if="needsNote(item.id)"
              :model-value="notes[item.id] ?? ''"
              size="sm"
              full-width
              prefix-icon="edit_note"
              :error-text="tried && missingNotes.includes(item.id) ? t.noteNeeded : ''"
              :placeholder="t.notePlaceholder"
              :aria-label="t.noteOf(item.label)"
              :data-5s-note="item.id"
              @update:model-value="setNote(item.id, String($event ?? ''))"
            />
          </li>
        </ul>
      </section>
      <div class="flex flex-wrap items-center gap-2">
        <ChptButton type="submit" color="primary" icon="fact_check" data-5s-submit>{{ t.submit }}</ChptButton>
        <ChptButton is-outline color="secondary" icon="restart_alt" data-5s-reset @click="reset()">{{ t.reset }}</ChptButton>
        <span v-if="missingNotes.length" class="text-sm text-warning-on-subtle" data-5s-missing-notes>{{ t.notesNeeded(missingNotes.length) }}</span>
      </div>
    </form>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-5s-history>
        <li v-for="a in recent" :key="a.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-5s-audit="a.id">
          <span class="rounded px-1.5 py-0.5 text-xs font-semibold" :class="GRADE_TAG[gradeTone(a.grade)]">{{ a.grade }}</span>
          <span class="min-w-0 flex-1 break-words text-content-primary">{{ a.area }} · <span class="tabular-nums">{{ a.pct }}%</span></span>
          <span class="text-xs tabular-nums text-content-secondary">{{ a.id }} · {{ stamp(a.at) }}<template v-if="a.auditor"> · {{ a.auditor }}</template></span>
          <span v-if="Object.keys(a.notes).length" class="w-full break-words text-xs text-warning-on-subtle" :data-5s-findings-of="a.id">{{ t.findings(Object.keys(a.notes).length) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFiveSAudit - 5S 稽核
 *
 * 選區域後依整理、整頓、清掃、清潔、素養逐項打分（0–maxScore），分數低的項目要寫缺失說明；
 * 即時算出各類與總分、等級，並和同區域上次稽核比較。送出後記一筆稽核紀錄。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSegmented from './ChptSegmented.vue'
import ChptSelect from './ChptSelect.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkFiveSAudit,
  DEFAULT_FIVE_S_GRADES,
  FIVE_S_CATEGORIES,
  fiveSCategoryScores,
  fiveSGrade,
  fiveSMissingNotes,
  fiveSTotal,
  lastFiveSAudit,
  nextFiveSId,
  type FiveSAuditRecord,
  type FiveSCategory,
  type FiveSGrade,
  type FiveSItem,
  type FiveSRejectKind,
} from '../shared/fiveSAudit'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 稽核紀錄（v-model） */
    modelValue: FiveSAuditRecord[]
    /** 稽核項目 */
    items: FiveSItem[]
    /** 區域選項 */
    areas: string[]
    /** 目前區域（v-model:area） */
    area?: string
    /** 每項滿分 */
    maxScore?: number
    /** 分數小於等於這個值要寫缺失說明；-1 表示都不用 */
    noteBelow?: number
    /** 等級門檻（百分比） */
    grades?: FiveSGrade[]
    /** 稽核人 */
    auditor?: string
    /** 顯示最近幾筆稽核 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    area: undefined,
    maxScore: 4,
    noteBelow: 1,
    grades: () => [...DEFAULT_FIVE_S_GRADES],
    auditor: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', audits: FiveSAuditRecord[]): void
  (e: 'update:area', area: string): void
  /** 送出一筆稽核 */
  (e: 'submit', audit: FiveSAuditRecord): void
  /** 被擋下 */
  (e: 'reject', kind: FiveSRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.fiveSAudit)
useKeepFocus()

const list = shallowRef<FiveSAuditRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const localArea = ref(props.area ?? '')
watch(
  () => props.area,
  (v) => (localArea.value = v ?? ''),
)
const currentArea = computed(() => localArea.value)
function setArea(v: string): void {
  localArea.value = v
  emit('update:area', v)
}

const scores = reactive<Record<string, number | undefined>>({})
const notes = reactive<Record<string, string>>({})
const tried = ref(false)

const scoreOptions = computed(() => Array.from({ length: props.maxScore + 1 }, (_, i) => ({ label: String(i), value: i })))
const usedCategories = computed(() => FIVE_S_CATEGORIES.filter((c) => props.items.some((i) => i.category === c)))
const itemsOf = (c: FiveSCategory) => props.items.filter((i) => i.category === c)
const scoredCount = computed(() => props.items.filter((i) => typeof scores[i.id] === 'number').length)
const catScores = computed(() => fiveSCategoryScores(props.items, scores, props.maxScore))
const total = computed(() => fiveSTotal(props.items, scores, props.maxScore))
const grade = computed(() => fiveSGrade(total.value.pct, props.grades))
const missingNotes = computed(() => (props.noteBelow < 0 ? [] : fiveSMissingNotes(props.items, scores, notes, props.noteBelow)))
const needsNote = (id: string) => props.noteBelow >= 0 && typeof scores[id] === 'number' && (scores[id] as number) <= props.noteBelow

const previous = computed(() => (currentArea.value ? lastFiveSAudit(list.value, currentArea.value) : null))
const delta = computed(() => (previous.value ? Math.round((total.value.pct - previous.value.pct) * 10) / 10 : 0))
const deltaText = computed(() => (delta.value > 0 ? `+${delta.value}` : String(delta.value)))
const deltaClass = computed(() => (delta.value > 0 ? 'font-medium text-success-on-subtle' : delta.value < 0 ? 'font-medium text-danger' : 'text-content-secondary'))

const recent = computed(() => [...list.value].sort((a, b) => b.at - a.at).slice(0, props.recentCount))

/** 等級在門檻表的位置決定顏色：最高綠、最低紅、中間黃 */
type GradeTone = 'good' | 'mid' | 'bad'
function gradeTone(g: string): GradeTone {
  const sorted = [...props.grades].sort((a, b) => b.min - a.min)
  const i = sorted.findIndex((x) => x.grade === g)
  if (i <= 0) return 'good'
  return i === sorted.length - 1 ? 'bad' : 'mid'
}
const GRADE_TEXT: Record<GradeTone, string> = { good: 'text-success-on-subtle', mid: 'text-warning-on-subtle', bad: 'text-danger' }
const GRADE_TAG: Record<GradeTone, string> = {
  good: 'bg-success-subtle text-success-on-subtle',
  mid: 'bg-warning-subtle text-warning-on-subtle',
  bad: 'bg-danger-subtle text-danger-on-subtle',
}
const BAR: Record<GradeTone, string> = { good: 'bg-success', mid: 'bg-warning', bad: 'bg-danger' }
const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
} as const

const pad = (n: number) => String(n).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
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

/** 給某一項打分 */
function setScore(id: string, score: number): void {
  if (props.disabled || !props.items.some((i) => i.id === id)) return
  scores[id] = Math.min(props.maxScore, Math.max(0, Math.round(score)))
}

/** 寫缺失說明 */
function setNote(id: string, note: string): void {
  if (props.disabled) return
  notes[id] = note
}

/** 清掉這次的分數與說明 */
function reset(): void {
  for (const k of Object.keys(scores)) delete scores[k]
  for (const k of Object.keys(notes)) delete notes[k]
  tried.value = false
}

/** 送出稽核 */
function submit(): FiveSAuditRecord | null {
  if (props.disabled) return null
  tried.value = true
  const kind = checkFiveSAudit(currentArea.value, props.items, scores, notes, props.noteBelow < 0 ? -Infinity : props.noteBelow)
  if (kind) {
    const text =
      kind === 'noArea' ? t.value.noArea
      : kind === 'incomplete' ? t.value.incomplete(props.items.length - scoredCount.value)
      : t.value.noteRequired(missingNotes.value.length)
    show(text, 'danger')
    emit('reject', kind)
    return null
  }
  const at = Date.now()
  const kept: Record<string, string> = {}
  for (const i of props.items) {
    const n = notes[i.id]?.trim()
    if (n && needsNote(i.id)) kept[i.id] = n
  }
  const record: FiveSAuditRecord = {
    id: nextFiveSId(list.value, at),
    area: currentArea.value,
    at,
    ...(props.auditor ? { auditor: props.auditor } : {}),
    scores: Object.fromEntries(props.items.map((i) => [i.id, scores[i.id] as number])),
    notes: kept,
    score: total.value.score,
    max: total.value.max,
    pct: total.value.pct,
    grade: grade.value,
  }
  const next = [...list.value, record]
  list.value = next
  emit('update:modelValue', next)
  emit('submit', record)
  show(t.value.submitted(record.area, record.grade, record.pct), 'success')
  reset()
  return record
}

defineExpose({ setScore, setNote, submit, reset, total })
</script>
