<template>
  <!-- inline：放頁首、工具列的一行 -->
  <div
    v-if="props.variant === 'inline'"
    role="group"
    :aria-label="regionLabel"
    class="inline-flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm text-content-secondary"
    data-shift-clock
    :data-state="current ? 'on' : 'off'"
  >
    <span class="inline-flex items-center gap-1.5 font-medium text-content-primary">
      <span class="chpt-shift-clock__dot" :class="dotColor ? '' : 'bg-accent-solid'" :style="dotStyle" aria-hidden="true"></span>
      <span data-shift-name>{{ current ? current.shift.name : t.offShift }}</span>
    </span>
    <template v-if="current">
      <span class="tabular-nums" data-shift-range>{{ rangeText }}</span>
      <span aria-hidden="true">·</span>
      <span class="tabular-nums" data-shift-remaining>{{ t.remaining }} {{ remainingText }}</span>
    </template>
    <span v-else class="tabular-nums" data-shift-starts>{{ startsText }}</span>
    <span aria-hidden="true">·</span>
    <span class="tabular-nums" data-shift-date>{{ t.productionDate }} {{ dateText }}</span>
  </div>

  <!-- card -->
  <div
    v-else
    role="group"
    :aria-label="regionLabel"
    class="chpt-shift-clock flex min-w-0 flex-col gap-2 rounded-lg border border-stroke-light bg-surface-primary p-4"
    data-shift-clock
    :data-state="current ? 'on' : 'off'"
  >
    <div class="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <div class="flex min-w-0 items-center gap-2">
        <span class="chpt-shift-clock__dot" :class="dotColor ? '' : current ? 'bg-accent-solid' : 'bg-content-tertiary'" :style="dotStyle" aria-hidden="true"></span>
        <span class="truncate text-lg font-semibold text-content-primary" data-shift-name>{{ current ? current.shift.name : t.offShift }}</span>
        <span v-if="current" class="shrink-0 text-sm tabular-nums text-content-secondary" data-shift-range>{{ rangeText }}</span>
      </div>
      <span class="text-sm text-content-secondary" data-shift-date>
        {{ t.productionDate }} <span class="tabular-nums text-content-primary">{{ dateText }}</span>
      </span>
    </div>

    <div class="font-mono text-4xl font-semibold leading-none tabular-nums text-content-primary" data-shift-time>{{ clockText }}</div>

    <template v-if="current">
      <div
        role="progressbar"
        :aria-label="current.shift.name"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="percent"
        :aria-valuetext="t.progress(percent, remainingText)"
        class="h-2 overflow-hidden rounded-full bg-surface-tertiary"
        data-shift-progress
      >
        <div class="h-full rounded-full transition-[width] duration-500" :class="dotColor ? '' : 'bg-accent-solid'" :style="barStyle"></div>
      </div>
      <div class="flex items-center justify-between gap-2 text-sm text-content-secondary">
        <span>{{ t.elapsed }} <span class="tabular-nums text-content-primary" data-shift-elapsed>{{ elapsedText }}</span></span>
        <span>{{ t.remaining }} <span class="tabular-nums text-content-primary" data-shift-remaining>{{ remainingText }}</span></span>
      </div>
    </template>

    <div class="border-t border-stroke-light pt-2 text-sm text-content-secondary" data-shift-next>
      <template v-if="current">
        {{ t.next }} <span class="text-content-primary">{{ next.shift.name }}</span>{{ ' ' }}<span class="tabular-nums">{{ formatClock(next.start) }}</span>
      </template>
      <template v-else>{{ startsText }}</template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { formatClock, formatShiftDuration, type ShiftInfo, type ShiftSpec } from '../shared/shift'
import { useShift } from '../shared/useShift'

/**
 * ChptShiftClock（CHPT 主題） - 班別時鐘
 *
 * 看板角落、報工畫面頁首：現在是哪一班、幾點到幾點、還剩多久、生產日是哪天、下一班是誰。
 * - 跨午夜的夜班自動處理；過了午夜仍顯示前一天的生產日（dayStart、dayNaming 可調）
 * - 班別有 end 時，下班到下一班之間顯示「非上班時間」與下一班開始的倒數
 * - variant="inline" 一行版，放頁首或工具列
 * - announce：換班時報讀（例如「現在是夜班」）；@change 可用來提醒交接、重新載入本班資料
 */

interface ChptShiftClockProps {
  /** 班別：[{ name: '早班', start: '08:00', end?: '17:00', color?: '#22c55e' }] */
  shifts: ShiftSpec[]
  /** 指定時間（模擬、回放）；不給時用目前時間並每秒更新 */
  now?: Date | number | null
  /** 生產日從幾點開始 'HH:mm'，預設最早一班的開始時間 */
  dayStart?: string
  /** 生產日以開始那天（預設）或結束那天命名 */
  dayNaming?: 'start' | 'end'
  /** 時鐘顯示秒 */
  showSeconds?: boolean
  /** card 卡片；inline 一行 */
  variant?: 'card' | 'inline'
  /** 名稱（例如產線），放進無障礙名稱 */
  label?: string
  /** 換班時報讀 */
  announce?: boolean
}

const props = withDefaults(defineProps<ChptShiftClockProps>(), {
  now: null,
  dayStart: undefined,
  dayNaming: 'start',
  showSeconds: false,
  variant: 'card',
  label: '',
  announce: false,
})

const emit = defineEmits<{
  /** 換班（current 為 null 表示下班、進入非上班時間） */
  (e: 'change', current: ShiftInfo | null, previous: ShiftInfo | null): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.shiftClock)

const { now, current, next, productionDate } = useShift({
  shifts: () => props.shifts,
  now: () => props.now,
  dayStart: () => props.dayStart,
  dayNaming: props.dayNaming,
  onChange(cur, prev) {
    emit('change', cur, prev)
    if (props.announce) speak(cur ? t.value.changed(cur.shift.name) : t.value.ended, { politeness: 'polite' })
  },
})

const regionLabel = computed(() => (props.label ? `${props.label} ${t.value.region}` : t.value.region))
const clockText = computed(() => formatClock(now.value, props.showSeconds))
const rangeText = computed(() => (current.value ? `${formatClock(current.value.start)}–${formatClock(current.value.end)}` : ''))
const percent = computed(() => Math.round((current.value?.progress ?? 0) * 100))
const elapsedText = computed(() => formatShiftDuration(current.value?.elapsed ?? 0))
const remainingText = computed(() => formatShiftDuration(current.value?.remaining ?? 0))
const startsText = computed(() =>
  t.value.startsIn(next.value.shift.name, formatClock(next.value.start), formatShiftDuration(next.value.start.getTime() - now.value.getTime())),
)
const dateText = computed(() => {
  const [y, m, d] = productionDate.value.split('-').map(Number)
  const weekday = t.value.weekdays[new Date(y, m - 1, d).getDay()] ?? ''
  return t.value.date(m, d, weekday)
})

const dotColor = computed(() => (current.value ?? next.value).shift.color)
const dotStyle = computed(() => (dotColor.value ? { background: dotColor.value, opacity: current.value ? 1 : 0.4 } : undefined))
const barStyle = computed(() => ({ width: `${percent.value}%`, ...(dotColor.value ? { background: dotColor.value } : {}) }))
</script>

<style scoped>
.chpt-shift-clock__dot {
  display: inline-block;
  flex-shrink: 0;
  width: 0.625rem;
  height: 0.625rem;
  border-radius: 9999px;
}
</style>
