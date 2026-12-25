<template>
  <div class="flex flex-col gap-3" data-chpt-time-study :data-running="running || undefined">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-study-cycles>{{ t.cycles(result.cycles, targetCycles) }}</span>
      <span v-if="needed !== null" class="text-sm" :class="needed > result.cycles ? 'text-warning-on-subtle' : 'text-content-secondary'" data-study-needed>{{ t.needed(needed) }}</span>
    </div>

    <div class="flex flex-col items-center gap-3 rounded-lg border p-4" :class="running ? 'border-accent bg-accent-subtle' : 'border-stroke-light bg-surface-secondary'" data-study-panel>
      <p class="text-sm text-content-secondary" data-study-current>
        <template v-if="running">{{ t.current(cycle, currentElement?.name ?? '') }}</template>
        <template v-else-if="result.cycles >= targetCycles">{{ t.done }}</template>
        <template v-else>{{ t.ready }}</template>
      </p>
      <p class="font-mono text-4xl font-semibold tabular-nums text-content-primary" aria-live="off" data-study-elapsed>{{ sec(running ? elapsed : 0) }}</p>
      <div class="flex flex-wrap justify-center gap-2">
        <ChptButton v-if="!running" color="primary" size="lg" icon="play_arrow" :disabled="disabled || !elements.length" data-study-start @click="start()">{{ readings.length ? t.resume : t.start }}</ChptButton>
        <template v-else>
          <ChptButton color="primary" size="lg" icon="skip_next" :disabled="disabled" data-study-next @click="next()">{{ isLast ? t.nextCycle : t.next }}</ChptButton>
          <ChptButton is-outline color="secondary" size="lg" icon="stop" :disabled="disabled" data-study-stop @click="stop()">{{ t.stop }}</ChptButton>
        </template>
      </div>
      <p v-if="hotkey && !disabled" class="text-xs text-content-tertiary">{{ t.hotkeyHint }}</p>
    </div>

    <div v-uncover-focus class="overflow-x-auto rounded-lg border border-stroke-light bg-surface-primary" data-study-table-wrap>
      <table class="w-full min-w-max text-sm sr-only-parent">
        <caption class="sr-only">{{ t.tableCaption }}</caption>
        <thead>
          <tr class="border-b border-stroke-light text-xs text-content-secondary">
            <th scope="col" class="sticky left-0 bg-surface-primary px-3 py-2 text-left font-medium">{{ t.element }}</th>
            <th v-for="c in cycleCols" :key="c" scope="col" class="px-2 py-2 text-right font-medium tabular-nums" :class="running && c === cycle ? 'text-accent' : ''">{{ c }}</th>
            <th scope="col" class="px-2 py-2 text-right font-medium">{{ t.mean }}</th>
            <th scope="col" class="px-2 py-2 text-right font-medium">{{ t.rating }}</th>
            <th scope="col" class="px-3 py-2 text-right font-medium">{{ t.normal }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stroke-light">
          <tr v-for="(row, i) in result.elements" :key="row.id" :data-study-row="row.id">
            <th scope="row" class="sticky left-0 max-w-[10rem] bg-surface-primary px-3 py-1.5 text-left font-medium text-content-primary" :class="running && i === elementIndex ? 'text-accent' : ''">
              <span class="block break-words">{{ row.name }}</span>
            </th>
            <td v-for="c in cycleCols" :key="c" class="px-1 py-1 text-right">
              <button
                v-if="cell(c, row.id)"
                type="button"
                class="rounded px-1 font-mono tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-y-sm"
                :class="cell(c, row.id)!.excluded ? 'text-content-tertiary line-through' : outlierSet.has(cell(c, row.id)!) ? 'bg-warning-subtle text-warning-on-subtle' : 'text-content-primary hover:bg-surface-tertiary'"
                v-disabled="disabled"
                :aria-pressed="!!cell(c, row.id)!.excluded"
                :aria-label="t.cellLabel(row.name, c, sec(cell(c, row.id)!.ms), !!cell(c, row.id)!.excluded)"
                :data-study-cell="`${c}:${row.id}`"
                :data-excluded="cell(c, row.id)!.excluded || undefined"
                @click="toggleExclude(c, row.id)"
              >
                {{ sec(cell(c, row.id)!.ms) }}
              </button>
              <span v-else class="text-content-tertiary">—</span>
            </td>
            <td class="px-2 py-1.5 text-right font-mono tabular-nums text-content-primary" :data-study-mean="row.id">{{ row.stats.n ? sec(row.stats.mean) : '—' }}</td>
            <td class="px-2 py-1.5 text-right tabular-nums text-content-secondary">{{ row.rating }}%</td>
            <td class="px-3 py-1.5 text-right font-mono tabular-nums text-content-primary">{{ row.stats.n ? sec(row.normal) : '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <dl class="grid gap-3 rounded-lg border border-stroke-light bg-surface-primary p-3" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 9rem), 1fr))' }" data-study-result>
      <div class="flex flex-col">
        <dt class="text-xs text-content-secondary">{{ t.normalTime }}</dt>
        <dd class="font-mono text-lg font-semibold tabular-nums text-content-primary" data-study-normal>{{ sec(result.normal) }} s</dd>
      </div>
      <div class="flex flex-col">
        <dt class="text-xs text-content-secondary">{{ t.allowance }}</dt>
        <dd class="text-lg font-semibold tabular-nums text-content-primary">{{ allowance }}%</dd>
      </div>
      <div class="flex flex-col">
        <dt class="text-xs text-content-secondary">{{ t.standardTime }}</dt>
        <dd class="font-mono text-lg font-semibold tabular-nums text-accent" data-study-standard>{{ sec(result.standard) }} s</dd>
      </div>
      <div v-if="result.standard > 0" class="flex flex-col">
        <dt class="text-xs text-content-secondary">{{ t.perHour }}</dt>
        <dd class="text-lg font-semibold tabular-nums text-content-primary" data-study-per-hour>{{ Math.floor(3_600_000 / result.standard) }}</dd>
      </div>
    </dl>
    <p v-if="outlierSet.size" class="text-xs text-content-secondary" data-study-outlier-hint>{{ t.outlierHint(outlierSet.size) }}</p>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptTimeStudy - 工時量測
 *
 * 碼表連續量測：按「下一要素」記錄目前要素的時間並換到下一個，最後一個要素結束自動進入下一循環。
 * 表格列出每個循環的時間；點一格可剔除（異常值以黃色提示），下方算出正常時間、標準工時與每小時產能。
 */
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { isEditableTarget } from '../shared/scanDetector'
import { announce as speak } from '../shared/useAnnouncer'
import { cyclesNeeded, standardTime, suggestOutliers, type StudyElement, type StudyReading, type StudyResult } from '../shared/timeStudy'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vUncoverFocus } from '../shared/uncoverFocus'
import { isShortcut } from '../shared/typing'

const props = withDefaults(
  defineProps<{
    /** 量測紀錄（v-model） */
    modelValue: StudyReading[]
    /** 作業要素（依順序） */
    elements: StudyElement[]
    /** 寬放（%） */
    allowance?: number
    /** 目標循環數 */
    targetCycles?: number
    /** 空白鍵按下一要素 */
    hotkey?: boolean
    /** 標題 */
    title?: string
    disabled?: boolean
  }>(),
  {
    allowance: 10,
    targetCycles: 10,
    hotkey: true,
    title: '',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', readings: StudyReading[]): void
  /** 記錄一個要素的時間 */
  (e: 'reading', reading: StudyReading): void
  /** 剔除或恢復一筆 */
  (e: 'exclude', reading: StudyReading): void
  /** 達到目標循環數 */
  (e: 'complete', result: StudyResult): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.timeStudy)
useKeepFocus()

const readings = shallowRef<StudyReading[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (readings.value = v),
)
function commit(next: StudyReading[]): void {
  readings.value = next
  emit('update:modelValue', next)
}

const result = computed(() => standardTime(props.elements, readings.value, props.allowance))
const needed = computed(() => {
  let max: number | null = null
  for (const e of props.elements) {
    const n = cyclesNeeded(readings.value.filter((r) => r.element === e.id && !r.excluded).map((r) => r.ms))
    if (n !== null) max = Math.max(max ?? 0, n)
  }
  return max
})
const outlierSet = computed(() => new Set(props.elements.flatMap((e) => suggestOutliers(readings.value, e.id)).filter((r) => !r.excluded)))
const lastCycle = computed(() => readings.value.reduce((m, r) => Math.max(m, r.cycle), 0))
const cycleCols = computed(() => {
  const n = Math.max(props.targetCycles, lastCycle.value, running.value ? cycle.value : 0)
  return Array.from({ length: n }, (_, i) => i + 1)
})
const cell = (c: number, element: string) => readings.value.find((r) => r.cycle === c && r.element === element) ?? null
const sec = (ms: number) => (ms / 1000).toFixed(2)

const running = ref(false)
const cycle = ref(1)
const elementIndex = ref(0)
const currentElement = computed(() => props.elements[elementIndex.value] ?? null)
const isLast = computed(() => elementIndex.value >= props.elements.length - 1)
let startedAt = 0
const now = ref(Date.now())
const elapsed = computed(() => Math.max(0, now.value - startedAt))
let ticker: ReturnType<typeof setInterval> | null = null

/** 開始（或接續下一個循環） */
function start(): boolean {
  if (props.disabled || running.value || !props.elements.length) return false
  running.value = true
  cycle.value = lastCycle.value + 1
  elementIndex.value = 0
  startedAt = Date.now()
  now.value = startedAt
  ticker = setInterval(() => (now.value = Date.now()), 100)
  speak(t.value.current(cycle.value, props.elements[0]!.name))
  return true
}

/** 記錄目前要素，換到下一個 */
function next(): StudyReading | null {
  if (props.disabled || !running.value || !currentElement.value) return null
  const at = Date.now()
  const reading: StudyReading = { cycle: cycle.value, element: currentElement.value.id, ms: at - startedAt }
  startedAt = at
  now.value = at
  const before = result.value.cycles
  commit([...readings.value.filter((r) => !(r.cycle === reading.cycle && r.element === reading.element)), reading])
  emit('reading', reading)
  if (isLast.value) {
    cycle.value += 1
    elementIndex.value = 0
    if (result.value.cycles >= props.targetCycles && before < props.targetCycles) {
      emit('complete', result.value)
      speak(t.value.reached(props.targetCycles))
    }
  } else {
    elementIndex.value += 1
  }
  return reading
}

/** 停止；目前這個要素的時間不記錄 */
function stop(): void {
  running.value = false
  if (ticker) clearInterval(ticker)
  ticker = null
}

/** 剔除或恢復一筆 */
function toggleExclude(c: number, element: string): StudyReading | null {
  if (props.disabled) return null
  const r = cell(c, element)
  if (!r) return null
  const updated: StudyReading = { ...r, excluded: !r.excluded }
  if (!updated.excluded) delete updated.excluded
  commit(readings.value.map((x) => (x === r ? updated : x)))
  emit('exclude', updated)
  return updated
}

/** 清除全部量測 */
function reset(): void {
  stop()
  commit([])
  cycle.value = 1
  elementIndex.value = 0
}

function onKey(e: KeyboardEvent): void {
  if (!props.hotkey || props.disabled || e.code !== 'Space' || e.repeat || isShortcut(e) || isEditableTarget(e.target)) return
  if (e.target instanceof HTMLElement && e.target.closest('button, a, [role="button"]')) return
  e.preventDefault()
  if (running.value) next()
  else start()
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKey)
  stop()
})

defineExpose({ start, next, stop, reset, toggleExclude, result, running })
</script>
