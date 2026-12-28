<template>
  <div class="flex flex-col gap-3" data-chpt-safety-observation>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-so-summary>{{ t.summary(summary.cards, summary.pct === null ? t.none : pct(summary.pct)) }}</span>
    </div>

    <div v-if="!disabled" class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-3" data-so-card>
      <div class="grid gap-2 grid-cols-1 sm:grid-cols-2">
        <ChptSelect v-model="area" :options="areas" :label="t.area" :placeholder="t.pick" size="sm" full-width data-so-area />
        <ChptInput v-model="task" size="sm" full-width :label="t.task" :placeholder="t.taskPh" data-so-task />
      </div>
      <div class="flex flex-col text-sm" data-so-counts>
        <div class="grid grid-cols-2 gap-2 pb-1 text-xs font-medium sm:grid-cols-[minmax(0,1fr)_9rem_9rem]">
          <span class="hidden text-content-secondary sm:block">{{ t.category }}</span>
          <span class="text-center text-success-on-subtle">{{ t.safe }}</span>
          <span class="text-center text-danger">{{ t.atRisk }}</span>
        </div>
        <div
          v-for="c in cats"
          :key="c.id"
          class="grid grid-cols-2 items-center gap-x-2 gap-y-1 border-t border-stroke-light py-1.5 sm:grid-cols-[minmax(0,1fr)_9rem_9rem]"
          role="group"
          :aria-label="c.label"
          :data-so-row="c.id"
        >
          <span class="col-span-2 break-words text-content-primary sm:col-span-1">{{ c.label }}</span>
          <ChptInputNumber v-model="counts[c.id].safe" :min="0" :step="1" size="sm" full-width :aria-label="t.countOf(c.label, t.safe)" :data-so-safe="c.id" />
          <ChptInputNumber v-model="counts[c.id].atRisk" :min="0" :step="1" size="sm" full-width :invalid="(counts[c.id].atRisk ?? 0) > 0" :aria-label="t.countOf(c.label, t.atRisk)" :data-so-risk="c.id" />
        </div>
      </div>
      <p class="text-sm" :class="live.pct === null ? 'text-content-tertiary' : live.atRisk ? 'font-medium text-warning-on-subtle' : 'font-medium text-success-on-subtle'" data-so-live>
        {{ live.pct === null ? t.liveNone : t.live(live.safe, live.atRisk, pct(live.pct)) }}
      </p>
      <ChptTextarea v-model="note" :rows="2" :label="live.atRisk ? t.noteRequired : t.note" :placeholder="t.notePh" data-so-note />
      <ChptSwitch v-model="feedback" :label="t.feedback" size="sm" data-so-feedback />
      <p v-if="flash" class="text-sm font-medium" :class="flash.ok ? 'text-success-on-subtle' : 'text-danger-on-subtle'" role="status" data-so-message>{{ flash.text }}</p>
      <div class="flex flex-wrap gap-2">
        <ChptButton size="sm" color="primary" icon="send" data-so-submit @click="submit()">{{ t.submit }}</ChptButton>
        <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-so-reset @click="reset()">{{ t.reset }}</ChptButton>
      </div>
    </div>

    <div v-if="summary.cards" class="flex flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-3" data-so-stats>
      <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <span class="text-sm font-medium text-content-primary">{{ t.stats }}</span>
        <span v-if="summary.feedbackPct !== null" class="text-xs text-content-secondary" data-so-feedback-pct>{{ t.feedbackPct(pct(summary.feedbackPct)) }}</span>
      </div>
      <ul class="flex flex-col gap-1.5" :aria-label="t.stats">
        <li v-for="c in cats" :key="c.id" class="grid grid-cols-[minmax(0,5rem)_minmax(2rem,1fr)_7rem] sm:grid-cols-[minmax(0,8rem)_1fr_8rem] items-center gap-2 text-sm" :data-so-stat="c.id">
          <span class="break-words" :class="summary.worst === c.id ? 'font-semibold text-danger' : 'text-content-primary'">{{ c.label }}</span>
          <span class="h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
            <span class="block h-full rounded-full" :class="summary.worst === c.id ? 'bg-danger-solid' : 'bg-success-solid'" :style="{ width: `${(summary.byCategory[c.id].pct ?? 0) * 100}%` }" />
          </span>
          <span class="whitespace-nowrap text-right text-xs tabular-nums text-content-secondary">{{ statText(c.id) }}</span>
        </li>
      </ul>
      <p v-if="summary.worst" class="text-sm text-content-primary" data-so-worst>{{ t.worst(catLabel(summary.worst)) }}</p>
    </div>

    <div v-if="recent.length" class="flex flex-col gap-1">
      <span class="text-sm font-medium text-content-secondary">{{ t.history }}</span>
      <ul class="flex flex-col rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.history" data-so-history>
        <li v-for="r in recent" :key="r.id" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0" :data-so-record="r.id">
          <span class="min-w-[8rem] flex-1 break-words text-content-primary">{{ r.area }}<template v-if="r.task"> · {{ r.task }}</template></span>
          <span class="tabular-nums" :class="soTotals(r.counts).atRisk ? 'text-warning-on-subtle' : 'text-success-on-subtle'">{{ pct(soTotals(r.counts).pct ?? 0) }}</span>
          <span class="text-xs tabular-nums text-content-secondary">{{ stamp(r.at) }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSafetyObservation - 安全行為觀察
 *
 * 行為觀察卡（BBS）：選區域與作業，依類別填觀察到的安全與不安全行為次數，有不安全行為時要寫下說明。
 * 下方彙總安全行為比例、各類別比例與最需要加強的類別。
 */
import { computed, onBeforeUnmount, reactive, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import ChptSwitch from './ChptSwitch.vue'
import ChptTextarea from './ChptTextarea.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkSoCard,
  DEFAULT_SO_CATEGORIES,
  nextSoId,
  soSummary,
  soTotals,
  type SoCategory,
  type SoCount,
  type SoRecord,
  type SoRejectKind,
} from '../shared/safetyObservation'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 觀察卡紀錄（v-model） */
    modelValue?: SoRecord[]
    /** 區域選項 */
    areas: string[]
    /** 行為類別；不給時用預設五類 */
    categories?: SoCategory[]
    /** 只彙總這個時間之後的觀察卡；不給時彙總全部 */
    since?: number
    /** 觀察人 */
    observer?: string
    /** 顯示最近幾筆 */
    recentCount?: number
    title?: string
    disabled?: boolean
  }>(),
  {
    modelValue: () => [],
    categories: undefined,
    since: 0,
    observer: '',
    recentCount: 5,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', records: SoRecord[]): void
  /** 送出一張觀察卡 */
  (e: 'submit', record: SoRecord): void
  /** 欄位不完整 */
  (e: 'reject', kind: SoRejectKind): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.safetyObservation)
useKeepFocus()

const list = shallowRef<SoRecord[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const cats = computed<SoCategory[]>(() => props.categories ?? DEFAULT_SO_CATEGORIES.map((id) => ({ id, label: t.value.defaultCategories[id] })))
const catLabel = (id: string) => cats.value.find((c) => c.id === id)?.label ?? id

const area = ref('')
const task = ref('')
const note = ref('')
const feedback = ref(false)
const counts = reactive<Record<string, { safe: number | null; atRisk: number | null }>>({})
/** 類別更新了：還在的留著數到一半的人數 */
function syncCounts(): void {
  const ids = new Set(cats.value.map((c) => c.id))
  for (const k of Object.keys(counts)) if (!ids.has(k)) delete counts[k]
  for (const id of ids) counts[id] ??= { safe: null, atRisk: null }
}
function clearCounts(): void {
  for (const k of Object.keys(counts)) delete counts[k]
  syncCounts()
}
syncCounts()
watch(cats, syncCounts)

const clean = (): Record<string, SoCount> =>
  Object.fromEntries(cats.value.map((c) => [c.id, { safe: Math.max(0, Math.floor(counts[c.id]?.safe ?? 0)), atRisk: Math.max(0, Math.floor(counts[c.id]?.atRisk ?? 0)) }]))
const live = computed(() => soTotals(clean()))
const summary = computed(() => soSummary(list.value, cats.value.map((c) => c.id), props.since))
const recent = computed(() => [...list.value].reverse().sort((a, b) => b.at - a.at).slice(0, props.recentCount))

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`
function statText(id: string): string {
  const s = summary.value.byCategory[id]
  return s.pct === null ? t.value.none : t.value.stat(pct(s.pct), s.atRisk)
}
const pad = (x: number) => String(x).padStart(2, '0')
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const flash = shallowRef<{ ok: boolean; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, ok: boolean): void {
  flash.value = { text, ok }
  speak(text, ok ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}

/** 送出觀察卡 */
function submit(): SoRecord | null {
  if (props.disabled) return null
  const c = clean()
  const kind = checkSoCard(area.value, c, note.value)
  if (kind) {
    show(t.value[kind], false)
    emit('reject', kind)
    return null
  }
  const at = Date.now()
  const rec: SoRecord = {
    id: nextSoId(list.value, at),
    at,
    area: area.value,
    task: task.value.trim(),
    counts: c,
    feedback: feedback.value,
    note: note.value.trim(),
    ...(props.observer ? { by: props.observer } : {}),
  }
  const next = [...list.value, rec]
  list.value = next
  emit('update:modelValue', next)
  emit('submit', rec)
  const tot = soTotals(c)
  show(t.value.submitted(rec.area, pct(tot.pct ?? 0)), true)
  task.value = ''
  note.value = ''
  feedback.value = false
  clearCounts()
  return rec
}

/** 清空表單（保留區域） */
function reset(): void {
  task.value = ''
  note.value = ''
  feedback.value = false
  clearCounts()
  flash.value = null
}

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ submit, reset, summary })
</script>
