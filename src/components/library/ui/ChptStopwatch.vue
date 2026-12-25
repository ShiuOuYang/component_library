<template>
  <div role="group" :aria-label="props.label || t.region" class="flex min-w-0 max-w-full flex-col gap-3" data-stopwatch>
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <div
        role="timer"
        class="font-mono font-bold tabular-nums text-content-primary"
        :class="props.size === 'lg' ? 'text-6xl' : props.size === 'sm' ? 'text-2xl' : 'text-4xl'"
        data-stopwatch-display
      >
        {{ format(elapsed) }}
      </div>
      <!-- 開始前先把位置留著：版面窄時這一行在按鈕上面，按「開始」後按鈕往下移，接著要按的「分段」就按不到 -->
      <div class="text-sm tabular-nums text-content-secondary" :class="{ invisible: status === 'idle' }" data-stopwatch-current>
        {{ t.current(laps.length + 1, format(currentLap)) }}
      </div>
    </div>

    <div class="flex flex-wrap items-center gap-2">
      <ChptButton
        :icon="status === 'idle' ? 'play_arrow' : 'flag'"
        :disabled="props.disabled || status === 'paused' || complete"
        data-stopwatch-primary
        @click="status === 'idle' ? start() : lap()"
      >
        {{ status === 'idle' ? t.start : t.lap }}
      </ChptButton>
      <ChptButton
        v-if="status !== 'idle'"
        is-outline
        :icon="status === 'running' ? 'pause' : 'play_arrow'"
        :disabled="props.disabled || complete"
        data-stopwatch-toggle
        @click="status === 'running' ? pause() : resume()"
      >
        {{ status === 'running' ? t.pause : t.resume }}
      </ChptButton>
      <ChptButton v-if="status !== 'idle' || laps.length" is-outline icon="restart_alt" :disabled="props.disabled" data-stopwatch-reset @click="reset">
        {{ t.reset }}
      </ChptButton>
      <ChptButton v-if="laps.length" is-outline :icon="clip.copied.value ? 'check' : 'content_copy'" data-stopwatch-copy @click="copyResults">
        {{ clip.copied.value ? t.copied : t.copy }}
      </ChptButton>
    </div>

    <dl v-if="laps.length" class="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3 lg:grid-cols-6" data-stopwatch-stats>
      <div v-for="s in statItems" :key="s.key" class="rounded-md bg-surface-secondary px-3 py-2">
        <dt class="text-xs text-content-secondary">{{ s.label }}</dt>
        <dd class="font-mono tabular-nums text-content-primary" :class="s.tone">{{ s.value }}</dd>
      </div>
    </dl>

    <div v-if="laps.length" v-scroll-region v-uncover-focus class="max-h-64 overflow-auto rounded-md border border-stroke-light focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
      <table class="w-full text-sm sr-only-parent" data-stopwatch-laps>
        <caption class="sr-only">{{ t.laps }}</caption>
        <thead class="sticky top-0 bg-surface-secondary text-left text-content-secondary">
          <tr>
            <th scope="col" class="px-3 py-1.5 font-medium">{{ t.no }}</th>
            <th scope="col" class="px-3 py-1.5 text-right font-medium">{{ t.duration }}</th>
            <th scope="col" class="px-3 py-1.5 text-right font-medium">{{ t.total }}</th>
            <th v-if="!props.disabled" scope="col" class="w-px px-1 py-1.5"><span class="sr-only">{{ t.actions }}</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rowsDesc" :key="row.id" class="border-t border-stroke-light">
            <td class="px-3 py-1.5 tabular-nums text-content-secondary">{{ row.n }}</td>
            <td class="px-3 py-1.5 text-right font-mono tabular-nums" :class="row.over ? 'font-semibold text-danger' : row.fastest ? 'text-success' : 'text-content-primary'">
              {{ format(row.ms) }}
            </td>
            <td class="px-3 py-1.5 text-right font-mono tabular-nums text-content-secondary">{{ format(row.total) }}</td>
            <td v-if="!props.disabled" class="px-1 py-0.5 text-right">
              <button
                type="button"
                class="inline-flex h-control-xs min-w-control-xs items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                :aria-label="t.remove(row.n)"
                @click="removeLap(row.index)"
              >
                <ChptIcon :size="16" color="current">close</ChptIcon>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-else class="text-sm text-content-secondary">{{ t.empty }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { announce } from '../shared/useAnnouncer'
import { useClipboard } from '../shared/useClipboard'
import { vScrollRegion } from '../shared/scrollRegion'
import { formatStopwatch, lapStats } from '../shared/stopwatch'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vUncoverFocus } from '../shared/uncoverFocus'

/**
 * ChptStopwatch（CHPT 主題） - 碼表／工時量測
 *
 * 現場量測作業週期時間：按「開始」，每完成一次按「分段」（按鈕取得焦點後用空白鍵連按就好），
 * 下方即時算出平均、標準差、最快、最慢；有標準時間（target）時標出超過的那幾次。
 *
 * - v-model:laps：每段的毫秒數（可以接回已存的紀錄）
 * - maxLaps：量到幾次自動停止（例如量 10 個週期）
 * - 量錯的那一筆可以刪掉；「複製結果」是 TSV，貼到 Excel 一格一格
 * - 每次分段會以 announce() 報讀時間
 */

export type StopwatchStatus = 'idle' | 'running' | 'paused'

interface ChptStopwatchProps {
  /** 每段的時間（ms），v-model:laps */
  laps?: readonly number[]
  /** 標準時間（ms）；超過的分段標成紅色 */
  target?: number
  /** 量到幾段自動停止 */
  maxLaps?: number
  /** 秒的小數位數（0–3） */
  precision?: number
  size?: 'sm' | 'md' | 'lg'
  /** 群組名稱（螢幕閱讀器），預設「碼表」 */
  label?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptStopwatchProps>(), {
  laps: undefined,
  target: undefined,
  maxLaps: undefined,
  precision: 1,
  size: 'md',
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:laps', laps: number[]): void
  /** 記錄一段（ms, 第幾段，從 1 起算） */
  (e: 'lap', ms: number, n: number): void
  (e: 'start'): void
  (e: 'pause', elapsed: number): void
  (e: 'reset'): void
  /** 達到 maxLaps */
  (e: 'complete', laps: number[]): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.stopwatch)
useKeepFocus()
const format = (ms: number): string => formatStopwatch(ms, props.precision)

const status = ref<StopwatchStatus>('idle')
const laps = shallowRef<number[]>([...(props.laps ?? [])])
/** 各段的 id（v-for key；刪除時不會讓後面的列重繪錯位） */
let idSeq = 0
const lapIds = ref<number[]>(laps.value.map(() => ++idSeq))
watch(
  () => props.laps,
  (v) => {
    if (!v || (v.length === laps.value.length && v.every((x, i) => x === laps.value[i]))) return
    laps.value = [...v]
    lapIds.value = v.map(() => ++idSeq)
  },
)

/** 累計時間 = 之前跑過的 + 這一輪開始到現在 */
let accumulated = 0
let runningSince = 0
/** 目前這一段開始時的累計時間 */
let lapStartAt = 0
const elapsed = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now())
function read(): number {
  return status.value === 'running' ? accumulated + (now() - runningSince) : accumulated
}
function tick(): void {
  elapsed.value = read()
}
function startTicking(): void {
  stopTicking()
  // 每 50ms 更新顯示就夠；時間一律由 performance.now() 計算，計時器延遲不影響結果
  timer = setInterval(tick, 50)
}
function stopTicking(): void {
  clearInterval(timer)
  timer = undefined
}
onBeforeUnmount(stopTicking)

const currentLap = computed(() => Math.max(0, elapsed.value - lapStartAt))
const complete = computed(() => props.maxLaps !== undefined && laps.value.length >= props.maxLaps)

function commit(next: number[], ids: number[]): void {
  laps.value = next
  lapIds.value = ids
  emit('update:laps', [...next])
}

function start(): void {
  if (props.disabled || status.value !== 'idle' || complete.value) return
  // 接續已有的分段（v-model:laps 帶進來的紀錄）
  lapStartAt = laps.value.reduce((a, b) => a + b, 0)
  accumulated = lapStartAt
  runningSince = now()
  status.value = 'running'
  tick()
  startTicking()
  emit('start')
}

function pause(): void {
  if (status.value !== 'running') return
  accumulated = read()
  status.value = 'paused'
  tick()
  stopTicking()
  emit('pause', accumulated)
}

function resume(): void {
  if (props.disabled || status.value !== 'paused' || complete.value) return
  runningSince = now()
  status.value = 'running'
  startTicking()
}

function lap(): void {
  if (props.disabled || status.value !== 'running' || complete.value) return
  const total = read()
  const ms = Math.max(0, Math.round(total - lapStartAt))
  lapStartAt = total
  elapsed.value = total
  const next = [...laps.value, ms]
  commit(next, [...lapIds.value, ++idSeq])
  emit('lap', ms, next.length)
  announce(t.value.lapRecorded(next.length, format(ms)))
  if (props.maxLaps !== undefined && next.length >= props.maxLaps) {
    pause()
    announce(t.value.complete(next.length))
    emit('complete', [...next])
  }
}

function reset(): void {
  stopTicking()
  status.value = 'idle'
  accumulated = 0
  lapStartAt = 0
  elapsed.value = 0
  commit([], [])
  clip.reset()
  emit('reset')
}

function removeLap(index: number): void {
  const next = laps.value.filter((_, i) => i !== index)
  const ids = lapIds.value.filter((_, i) => i !== index)
  commit(next, ids)
}

const stats = computed(() => lapStats(laps.value, props.target))

const rowsDesc = computed(() => {
  let total = 0
  const rows = laps.value.map((ms, index) => {
    total += ms
    return {
      id: lapIds.value[index] ?? index,
      index,
      n: index + 1,
      ms,
      total,
      over: props.target !== undefined && props.target > 0 && ms > props.target,
      fastest: laps.value.length > 1 && ms === stats.value.min,
    }
  })
  // 最新的在最上面
  return rows.reverse()
})

const statItems = computed(() => {
  const s = stats.value
  const items = [
    { key: 'count', label: t.value.count, value: String(s.count), tone: '' },
    { key: 'mean', label: t.value.mean, value: format(s.mean), tone: '' },
    { key: 'stdDev', label: t.value.stdDev, value: format(s.stdDev), tone: '' },
    { key: 'min', label: t.value.min, value: format(s.min), tone: '' },
    { key: 'max', label: t.value.max, value: format(s.max), tone: '' },
  ]
  if (props.target !== undefined && props.target > 0) {
    items.push({
      key: 'target',
      label: `${t.value.target} ${format(props.target)}`,
      value: t.value.overTarget(s.overTarget),
      tone: s.overTarget ? 'text-danger' : 'text-success',
    })
  }
  return items
})

const clip = useClipboard()
function copyResults(): void {
  const header = [t.value.no, t.value.duration, t.value.total]
  let total = 0
  const rows = laps.value.map((ms, i) => {
    total += ms
    return [i + 1, (ms / 1000).toFixed(Math.max(1, props.precision)), (total / 1000).toFixed(Math.max(1, props.precision))]
  })
  void clip.copy([header, ...rows])
}

defineExpose({
  start,
  pause,
  resume,
  lap,
  reset,
  status,
  /** 目前的累計時間（ms） */
  elapsed,
})
</script>
