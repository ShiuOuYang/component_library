<template>
  <div class="flex flex-col gap-4 md:flex-row" role="group" :aria-label="t.region" data-chpt-torque-sequence :data-result="progress.result">
    <div class="w-full shrink-0 md:w-1/2 md:max-w-md">
      <div
        class="relative w-full overflow-hidden rounded-lg border border-stroke-light bg-surface-secondary"
        :style="{ aspectRatio: aspect }"
        data-torque-map
      >
        <img v-if="image" :src="image" alt="" class="absolute inset-0 h-full w-full object-contain" draggable="false" />
        <button
          v-for="(p, i) in points"
          :key="p.id"
          type="button"
          class="absolute flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-sm font-bold shadow-sm transition-transform focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="[dotClass(progress.states[p.id]), target === p.id ? 'scale-125' : '']"
          :style="{ left: `${pos(p, i).x * 100}%`, top: `${pos(p, i).y * 100}%` }"
          :aria-label="pointLabel(p, i)"
          :aria-current="target === p.id ? 'step' : undefined"
          v-disabled="ordered || disabled || progress.result !== 'running' || progress.states[p.id] === 'ok'"
          :data-torque-point="p.id"
          :data-state="progress.states[p.id]"
          @click="select(p.id)"
        >
          <span v-if="target === p.id && progress.result === 'running'" class="pointer-events-none absolute -inset-1 rounded-full ring-4 ring-accent/40 motion-safe:animate-pulse" aria-hidden="true" />
          {{ i + 1 }}
        </button>
      </div>
    </div>

    <div class="flex min-w-0 flex-1 flex-col gap-3">
      <div
        class="flex flex-wrap items-center gap-3 rounded-lg border-2 px-3 py-2.5"
        :class="progress.result === 'pass' ? 'border-success bg-success-subtle' : progress.result === 'fail' ? 'border-danger bg-danger-subtle' : 'border-stroke-light bg-surface-primary'"
        role="status"
        data-torque-status
      >
        <ChptIcon :size="28" :color="progress.result === 'pass' ? 'success' : progress.result === 'fail' ? 'danger' : 'accent'">{{ progress.result === 'pass' ? 'check_circle' : progress.result === 'fail' ? 'cancel' : 'build' }}</ChptIcon>
        <div class="min-w-[10rem] flex-1">
          <div class="text-lg font-bold" :class="progress.result === 'pass' ? 'text-success' : progress.result === 'fail' ? 'text-danger' : 'text-content-primary'" data-torque-headline>{{ headline }}</div>
          <div class="text-sm text-content-secondary" data-torque-count>{{ t.count(progress.done, points.length) }}</div>
        </div>
        <ChptButton v-if="progress.result !== 'running' || modelValue.length" class="ml-auto" size="sm" is-outline color="secondary" icon="restart_alt" :disabled="disabled" data-torque-reset @click="reset">{{ t.reset }}</ChptButton>
      </div>

      <div v-if="targetPoint && progress.result === 'running'" class="rounded-lg border border-stroke-light bg-surface-primary p-3" data-torque-current>
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <span class="text-base font-bold text-content-primary">{{ t.current(targetIndex + 1, nameOf(targetPoint, targetIndex)) }}</span>
          <span class="text-sm text-content-secondary" data-torque-spec>{{ specText(targetPoint) }}</span>
        </div>
        <div v-if="lastOfTarget" class="mt-2 flex flex-wrap items-center gap-2 text-sm" data-torque-last>
          <span class="font-mono font-bold tabular-nums text-danger">{{ readingText(lastOfTarget) }}</span>
          <span class="text-danger">{{ t.check[lastOfTarget.check] }}</span>
          <span class="text-content-secondary">{{ t.attemptsLeft(attemptsLeft) }}</span>
        </div>
        <div v-else class="mt-1 text-sm text-content-tertiary">{{ t.waiting }}</div>

        <form v-if="manual && !disabled" class="mt-3 flex flex-wrap items-end gap-2" data-torque-manual @submit.prevent="submitManual">
          <label class="flex flex-col gap-1 text-xs text-content-secondary">
            {{ t.torqueLabel(unit) }}
            <input v-model="manualTorque" type="number" step="any" inputmode="decimal" class="w-28 rounded-md border border-stroke-default bg-surface-primary px-2 py-1.5 font-mono text-base text-content-primary focus:border-stroke-focus focus:outline-none" data-torque-input />
          </label>
          <label v-if="hasAngle" class="flex flex-col gap-1 text-xs text-content-secondary">
            {{ t.angleLabel }}
            <input v-model="manualAngle" type="number" step="any" inputmode="decimal" class="w-24 rounded-md border border-stroke-default bg-surface-primary px-2 py-1.5 font-mono text-base text-content-primary focus:border-stroke-focus focus:outline-none" data-torque-angle />
          </label>
          <ChptButton type="submit" icon="check" :disabled="manualTorque === ''">{{ t.submit }}</ChptButton>
        </form>
      </div>

      <ol class="divide-y divide-stroke-light rounded-lg border border-stroke-light bg-surface-primary text-sm" data-torque-list>
        <li
          v-for="(p, i) in points"
          :key="p.id"
          class="flex items-center gap-2 px-3 py-1.5"
          :class="target === p.id && progress.result === 'running' ? 'bg-accent-subtle' : ''"
          :data-torque-row="p.id"
        >
          <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold" :class="dotClass(progress.states[p.id])">{{ i + 1 }}</span>
          <div class="flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2">
            <span class="mr-auto truncate text-content-primary">{{ nameOf(p, i) }}</span>
            <span v-if="lastOf(p.id)" class="whitespace-nowrap font-mono tabular-nums" :class="lastOf(p.id)!.check === 'ok' ? 'text-content-primary' : 'text-danger'" data-torque-value>{{ readingText(lastOf(p.id)!) }}</span>
            <span v-if="(progress.attempts[p.id] ?? 0) > 1" class="whitespace-nowrap text-xs text-content-tertiary" data-torque-tries>{{ t.tries(progress.attempts[p.id]) }}</span>
          </div>
          <span class="w-14 shrink-0 text-right text-xs font-medium" :class="stateTextClass(progress.states[p.id])">{{ t.state[progress.states[p.id]] }}</span>
        </li>
      </ol>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptTorqueSequence - 鎖附順序與扭力
 *
 * 工件圖上標出每顆螺絲的位置與順序；電動起子或扭力扳手送來結果（submit()）就判定位置與扭力 / 角度，
 * 不合格可以重鎖，同一顆超過次數整件 NG。全部合格送出 pass，可以接著換下一件。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkTorque,
  gridLayout,
  pointSpec,
  torqueProgress,
  type TorqueAttempt,
  type TorquePoint,
  type TorquePointState,
  type TorqueReading,
  type TorqueSpec,
} from '../shared/torqueSequence'
import { useKeepFocus } from '../shared/useKeepFocus'

const props = withDefaults(
  defineProps<{
    /** 這一件的嘗試紀錄（v-model）；換下一件時清空 */
    modelValue: TorqueAttempt[]
    /** 鎖附位置（依順序） */
    points: TorquePoint[]
    /** 整體規格；各位置可以覆寫 */
    spec: TorqueSpec
    /** 必須照順序鎖；false 時可以點選位置 */
    ordered?: boolean
    /** 每顆最多鎖幾次（含第一次）；0 不限 */
    maxAttempts?: number
    /** 工件圖 */
    image?: string
    /** 圖的長寬比（CSS aspect-ratio） */
    aspect?: string
    /** 扭力單位 */
    unit?: string
    /** 顯示手動輸入（沒有連線的扭力扳手） */
    manual?: boolean
    /** 全部合格後多久自動清空換下一件（毫秒）；0 不自動 */
    autoReset?: number
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    ordered: true,
    maxAttempts: 3,
    image: '',
    aspect: '4 / 3',
    unit: 'N·m',
    manual: false,
    autoReset: 0,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', attempts: TorqueAttempt[]): void
  /** 每一筆結果 */
  (e: 'attempt', attempt: TorqueAttempt, point: TorquePoint): void
  /** 這一顆不合格，還可以重鎖 */
  (e: 'retry', point: TorquePoint, attempt: TorqueAttempt): void
  /** 全部合格 */
  (e: 'pass', attempts: TorqueAttempt[]): void
  /** 某一顆重鎖超過次數，整件 NG */
  (e: 'fail', point: TorquePoint, attempts: TorqueAttempt[]): void
  /** 清空（換下一件） */
  (e: 'reset'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.torqueSequence)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

// 同一個 tick 內連續送結果時 props 還沒更新，所以自己保留最新的清單
const list = shallowRef<TorqueAttempt[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)

const progress = computed(() => torqueProgress(props.points, list.value, props.maxAttempts))
const selected = ref<string | null>(null)
const target = computed(() => {
  if (progress.value.result !== 'running') return null
  if (!props.ordered && selected.value && progress.value.states[selected.value] !== 'ok') return selected.value
  return progress.value.current
})
const targetIndex = computed(() => props.points.findIndex((p) => p.id === target.value))
const targetPoint = computed(() => (targetIndex.value >= 0 ? props.points[targetIndex.value] : null))
const hasAngle = computed(() => props.spec.angleMin !== undefined || props.spec.angleMax !== undefined || props.points.some((p) => p.angleMin !== undefined || p.angleMax !== undefined))
const layout = computed(() => gridLayout(props.points.length))

function lastOf(id: string): TorqueAttempt | undefined {
  for (let i = list.value.length - 1; i >= 0; i--) if (list.value[i].pointId === id) return list.value[i]
  return undefined
}
const lastOfTarget = computed(() => (target.value ? lastOf(target.value) : undefined))
const attemptsLeft = computed(() => (target.value && props.maxAttempts > 0 ? Math.max(0, props.maxAttempts - (progress.value.attempts[target.value] ?? 0)) : Infinity))

const headline = computed(() => {
  if (progress.value.result === 'pass') return t.value.pass
  if (progress.value.result === 'fail') {
    const idx = props.points.findIndex((p) => progress.value.states[p.id] === 'ng')
    return t.value.fail(idx >= 0 ? nameOf(props.points[idx], idx) : '')
  }
  return t.value.running
})

function pos(p: TorquePoint, i: number): { x: number; y: number } {
  return p.x !== undefined && p.y !== undefined ? { x: p.x, y: p.y } : layout.value[i]
}
function nameOf(p: TorquePoint, i: number): string {
  return p.label || t.value.point(i + 1)
}
function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/0$/, '')
}
function specText(p: TorquePoint): string {
  const s = pointSpec(p, props.spec)
  const parts = [t.value.spec(fmt(s.min), fmt(s.max), props.unit)]
  if (s.angleMin !== undefined || s.angleMax !== undefined) parts.push(t.value.angleSpec(s.angleMin !== undefined ? fmt(s.angleMin) : '', s.angleMax !== undefined ? fmt(s.angleMax) : ''))
  return parts.join(t.value.separator)
}
function readingText(a: TorqueReading): string {
  return `${fmt(a.torque)} ${props.unit}${a.angle !== undefined ? ` / ${fmt(a.angle)}°` : ''}`
}
function pointLabel(p: TorquePoint, i: number): string {
  return `${nameOf(p, i)}: ${t.value.state[progress.value.states[p.id]]}`
}
function dotClass(state: TorquePointState | undefined): string {
  if (state === 'ok') return 'border-success bg-success text-content-on-solid'
  if (state === 'ng') return 'border-danger bg-danger text-content-on-solid'
  if (state === 'retry') return 'border-warning bg-warning-subtle text-warning-on-subtle'
  if (state === 'current') return 'border-accent bg-accent-subtle text-accent-on-subtle'
  return 'border-stroke-default bg-surface-primary text-content-secondary'
}
function stateTextClass(state: TorquePointState | undefined): string {
  if (state === 'ok') return 'text-success'
  if (state === 'ng') return 'text-danger'
  if (state === 'retry') return 'text-warning'
  if (state === 'current') return 'text-accent'
  return 'text-content-tertiary'
}

let resetTimer: ReturnType<typeof setTimeout> | null = null
onBeforeUnmount(() => {
  if (resetTimer) clearTimeout(resetTimer)
})

/** 送一筆結果（給目前這一顆）；回傳判定，沒有可鎖的位置時回傳 null */
function submit(reading: TorqueReading): TorqueAttempt | null {
  if (props.disabled || !targetPoint.value) return null
  const point = targetPoint.value
  const index = targetIndex.value
  const check = checkTorque(reading, pointSpec(point, props.spec))
  const attempt: TorqueAttempt = { ...reading, at: reading.at ?? Date.now(), pointId: point.id, check }
  const next = [...list.value, attempt]
  list.value = next
  emit('update:modelValue', next)
  emit('attempt', attempt, point)
  const after = torqueProgress(props.points, next, props.maxAttempts)
  if (check === 'ok') selected.value = null
  if (after.result === 'pass') {
    beep.play('done')
    speak(t.value.pass)
    emit('pass', next)
    if (props.autoReset > 0) resetTimer = setTimeout(reset, props.autoReset)
  } else if (after.result === 'fail') {
    beep.play('ng')
    speak(t.value.fail(nameOf(point, index)), { politeness: 'assertive' })
    emit('fail', point, next)
  } else if (check === 'ok') {
    beep.play('ok')
    const nextIdx = props.points.findIndex((p) => p.id === after.current)
    speak(t.value.okNext(nameOf(point, index), nextIdx >= 0 ? nameOf(props.points[nextIdx], nextIdx) : ''))
  } else {
    beep.play('warn')
    speak(t.value.retryAnnounce(nameOf(point, index), t.value.check[check]), { politeness: 'assertive' })
    emit('retry', point, attempt)
  }
  return attempt
}

function select(id: string): boolean {
  if (props.ordered || props.disabled || progress.value.result !== 'running' || progress.value.states[id] === 'ok') return false
  selected.value = id
  return true
}

function reset(): void {
  if (resetTimer) {
    clearTimeout(resetTimer)
    resetTimer = null
  }
  selected.value = null
  list.value = []
  emit('update:modelValue', [])
  emit('reset')
}

const manualTorque = ref<string | number>('')
const manualAngle = ref<string | number>('')
function submitManual(): void {
  const torque = Number(manualTorque.value)
  if (manualTorque.value === '' || !Number.isFinite(torque)) return
  const angle = manualAngle.value === '' ? undefined : Number(manualAngle.value)
  if (submit({ torque, ...(angle !== undefined && Number.isFinite(angle) ? { angle } : {}) })) {
    manualTorque.value = ''
    manualAngle.value = ''
  }
}

defineExpose({ submit, select, reset, progress })
</script>
