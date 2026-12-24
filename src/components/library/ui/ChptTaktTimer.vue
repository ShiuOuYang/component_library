<template>
  <div
    role="group"
    :aria-label="props.label || t.region"
    class="chpt-takt flex min-w-0 flex-col gap-3 rounded-lg border-2 bg-surface-primary p-4 transition-colors"
    :class="frameClass"
    data-takt
    :data-status="state === 'running' ? status : state"
  >
    <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm text-content-secondary">
      <span>{{ t.takt }} <span class="font-medium tabular-nums text-content-primary" data-takt-takt>{{ formatTaktTime(taktMs) }}</span></span>
      <span v-if="state === 'paused'" class="font-medium text-warning-on-subtle" data-takt-paused>{{ t.paused }}</span>
      <span v-else-if="state === 'running' && status === 'over'" class="font-medium text-danger-on-subtle">{{ t.over }}</span>
    </div>

    <!-- 這一件的倒數 -->
    <div class="font-mono font-semibold leading-none tabular-nums" :class="[timeClass, props.size === 'lg' ? 'text-7xl' : 'text-5xl']" aria-hidden="true" data-takt-time>
      {{ remainingText }}
    </div>
    <div class="h-2.5 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
      <div class="h-full rounded-full" :class="barClass" :style="{ width: `${barPercent}%` }" data-takt-bar></div>
    </div>

    <dl class="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
      <div>
        <dt class="text-content-secondary">{{ t.done }}</dt>
        <dd class="text-xl font-semibold tabular-nums text-content-primary" data-takt-done>
          {{ count }}<span v-if="props.target" class="text-base font-normal text-content-secondary"> / {{ props.target }}</span>
        </dd>
      </div>
      <div>
        <dt class="text-content-secondary">{{ t.pace }}</dt>
        <dd class="text-xl font-semibold" :class="paceClass" data-takt-pace>{{ paceText }}</dd>
      </div>
      <div>
        <dt class="text-content-secondary">{{ t.last }}</dt>
        <dd class="tabular-nums" :class="lastOver ? 'text-danger-on-subtle' : 'text-content-primary'" data-takt-last>{{ lastText }}</dd>
      </div>
      <div>
        <dt class="text-content-secondary">{{ t.average }}</dt>
        <dd class="tabular-nums text-content-primary" data-takt-average>{{ averageText }}</dd>
      </div>
    </dl>

    <div class="flex flex-wrap items-center gap-2">
      <ChptButton
        v-if="state === 'idle'"
        :size="props.size === 'lg' ? 'lg' : 'md'"
        icon="play_arrow"
        :disabled="props.disabled || !(taktMs > 0)"
        data-takt-start
        @click="start"
      >{{ t.start }}</ChptButton>
      <ChptButton
        v-else
        ref="mainBtn"
        :size="props.size === 'lg' ? 'lg' : 'md'"
        icon="check"
        :disabled="props.disabled || state !== 'running'"
        :aria-label="t.completeAria(count + 1)"
        data-takt-complete
        @click="complete"
      >{{ t.complete }}</ChptButton>
      <ChptButton v-if="state === 'running'" size="sm" is-outline icon="pause" :disabled="props.disabled" data-takt-pause @click="pause">{{ t.pause }}</ChptButton>
      <ChptButton v-else-if="state === 'paused'" size="sm" is-outline icon="play_arrow" :disabled="props.disabled" data-takt-resume @click="resume">{{ t.resume }}</ChptButton>
      <ChptButton v-if="state === 'paused'" size="sm" is-outline icon="restart_alt" :disabled="props.disabled" data-takt-reset @click="reset">{{ t.reset }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useBeep } from '../shared/useBeep'
import { formatTaktTime, taktPace, taktStatus } from '../shared/takt'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptTaktTimer（CHPT 主題） - 節拍計時
 *
 * 產線工站：每一件都在跟節拍時間賽跑。大字倒數這一件還剩多久，快到時變黃、超過變紅；
 * 做完按「完成一件」（或接腳踏開關、感測器呼叫 complete()）就換下一件。
 * - 顯示完成數 / 計畫數、依已生產時間算出的超前 / 落後件數、上一件與平均週期時間
 * - 暫停（休息、換線）期間不算時間，也不算進「應該完成幾件」
 * - 超過節拍時報讀一次（sound 時嗶一聲）；完成計畫數時送 target 事件
 * - 時間以 performance.now() 計算，分頁在背景也不會算錯
 */

interface ChptTaktTimerProps {
  /** 節拍時間（秒）；可用 taktTime(可用秒數, 需求數) 算 */
  takt: number
  /** 計畫數量 */
  target?: number
  /** 完成數（v-model）；給了會從這個數接著數 */
  modelValue?: number
  /** 用掉節拍的這個比例時變黃，預設 0.8 */
  warnAt?: number
  /** 超過節拍與完成時的提示音 */
  sound?: boolean
  size?: 'md' | 'lg'
  label?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptTaktTimerProps>(), {
  target: undefined,
  modelValue: undefined,
  warnAt: 0.8,
  sound: false,
  size: 'lg',
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', count: number): void
  /** 完成一件：這一件花的時間（ms）與累計件數 */
  (e: 'complete', cycleMs: number, count: number): void
  /** 這一件超過節拍（每件最多一次） */
  (e: 'over', count: number): void
  /** 達到計畫數量 */
  (e: 'target', count: number): void
  (e: 'start'): void
  (e: 'pause'): void
  (e: 'reset'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.taktTimer)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

type State = 'idle' | 'running' | 'paused'
const state = ref<State>('idle')
const count = ref(props.modelValue ?? 0)
watch(
  () => props.modelValue,
  (v) => {
    if (typeof v === 'number' && v !== count.value) count.value = v
  },
)
const cycles = shallowRef<number[]>([])

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now())
// 這一件：累計的有效時間 + 目前這段開始的時間點
let cycleBase = 0
let activeBase = 0
let segmentStart = 0
const tick = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

function startTicking(): void {
  stopTicking()
  timer = setInterval(() => {
    tick.value++
  }, 200)
}
function stopTicking(): void {
  clearInterval(timer)
  timer = undefined
}

const segment = (): number => (state.value === 'running' ? now() - segmentStart : 0)
const cycleElapsed = computed(() => {
  void tick.value
  return cycleBase + segment()
})
const activeElapsed = computed(() => {
  void tick.value
  return activeBase + segment()
})

const taktMs = computed(() => Math.max(0, props.takt) * 1000)
const status = computed(() => taktStatus(cycleElapsed.value, taktMs.value, props.warnAt))
const remainingText = computed(() =>
  state.value === 'idle' ? formatTaktTime(taktMs.value) : formatTaktTime(taktMs.value - cycleElapsed.value, { signed: true, ceil: true }),
)
const barPercent = computed(() => {
  if (state.value === 'idle' || !taktMs.value) return 100
  return Math.max(0, Math.min(100, (1 - cycleElapsed.value / taktMs.value) * 100))
})
const pace = computed(() => taktPace(count.value, activeElapsed.value, taktMs.value))
const paceText = computed(() => {
  if (state.value === 'idle') return '—'
  const d = pace.value.delta
  return d > 0 ? t.value.ahead(d) : d < 0 ? t.value.behind(-d) : t.value.onPace
})
const paceClass = computed(() =>
  state.value === 'idle' ? 'text-content-tertiary' : pace.value.delta < 0 ? 'text-danger-on-subtle' : 'text-success-on-subtle',
)
const lastCycle = computed(() => cycles.value[cycles.value.length - 1])
const lastOver = computed(() => lastCycle.value !== undefined && lastCycle.value > taktMs.value)
const lastText = computed(() => (lastCycle.value === undefined ? '—' : formatTaktTime(lastCycle.value)))
const averageText = computed(() =>
  cycles.value.length ? formatTaktTime(cycles.value.reduce((a, b) => a + b, 0) / cycles.value.length) : '—',
)

const COLORS = {
  ok: { frame: 'border-stroke-light', time: 'text-content-primary', bar: 'bg-success-solid' },
  warn: { frame: 'border-warning-subtle-border', time: 'text-warning-on-subtle', bar: 'bg-warning-solid' },
  over: { frame: 'border-danger-subtle-border bg-danger-subtle', time: 'text-danger-on-subtle', bar: 'bg-danger-solid' },
}
const look = computed(() => (state.value === 'idle' ? COLORS.ok : COLORS[status.value]))
const frameClass = computed(() => look.value.frame)
const timeClass = computed(() => (state.value === 'paused' ? 'text-content-tertiary' : look.value.time))
const barClass = computed(() => look.value.bar)

// 超過節拍：每件只通知一次
let overNotified = false
watch(status, (s) => {
  if (s !== 'over' || overNotified || state.value !== 'running') return
  overNotified = true
  emit('over', count.value + 1)
  beep.play('warn')
  speak(t.value.overAnnounce(count.value + 1), { politeness: 'assertive' })
})

const mainBtn = useTemplateRef<{ $el: HTMLElement }>('mainBtn')
async function focusMain(): Promise<void> {
  await nextTick()
  mainBtn.value?.$el?.focus?.()
}

function start(): void {
  if (props.disabled || state.value !== 'idle' || !taktMs.value) return
  cycleBase = 0
  activeBase = 0
  segmentStart = now()
  overNotified = false
  state.value = 'running'
  startTicking()
  emit('start')
  void focusMain()
}

function complete(): void {
  if (props.disabled || state.value !== 'running') return
  const cycle = cycleElapsed.value
  const t0 = now()
  activeBase += t0 - segmentStart
  segmentStart = t0
  cycleBase = 0
  overNotified = false
  cycles.value = [...cycles.value, cycle]
  count.value += 1
  tick.value++
  emit('update:modelValue', count.value)
  emit('complete', cycle, count.value)
  if (props.target && count.value === props.target) {
    emit('target', count.value)
    beep.play('done')
    speak(t.value.targetReached(props.target), { politeness: 'polite' })
  } else {
    beep.play('tap')
    speak(t.value.completed(count.value, formatTaktTime(cycle)), { politeness: 'polite' })
  }
}

function pause(): void {
  if (state.value !== 'running') return
  const t0 = now()
  cycleBase += t0 - segmentStart
  activeBase += t0 - segmentStart
  state.value = 'paused'
  stopTicking()
  tick.value++
  emit('pause')
}

function resume(): void {
  if (props.disabled || state.value !== 'paused') return
  segmentStart = now()
  state.value = 'running'
  startTicking()
  void focusMain()
}

function reset(): void {
  stopTicking()
  state.value = 'idle'
  cycleBase = 0
  activeBase = 0
  overNotified = false
  cycles.value = []
  count.value = 0
  tick.value++
  emit('update:modelValue', 0)
  emit('reset')
}

if (getCurrentInstance()) onBeforeUnmount(stopTicking)

defineExpose({
  start,
  complete,
  pause,
  resume,
  reset,
  state,
  count,
  cycles,
})
</script>
