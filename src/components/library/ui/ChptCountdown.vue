<template>
  <span class="chpt-countdown inline-flex flex-col gap-0.5 sr-only-parent">
    <span v-if="props.title" class="text-sm text-content-secondary">{{ props.title }}</span>
    <!-- 每秒都在變的數字不放 live region（會一直打斷報讀）；改用 role="timer"，並在到期時報讀一次 -->
    <span
      role="timer"
      :aria-label="props.title ? t.countdown.titled(props.title, spoken) : spoken"
      class="font-semibold tabular-nums"
      :class="[sizeClass, urgent ? 'text-danger' : 'text-content-primary']"
    >
      <slot :parts="parts" :remaining="remaining" :text="display">{{ display }}</slot>
    </span>
    <span class="sr-only" aria-live="polite">{{ finished ? finishedLabel : '' }}</span>
  </span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useLocale } from '../shared/config'

/**
 * ChptCountdown（CHPT 主題） - 倒數計時
 *
 * 保養倒數、換線倒數、報名截止：給目標時間（value），顯示剩餘時間。
 *
 * - 以「目標時間 − 現在」計算，不是每秒遞減一個計數器：分頁在背景被瀏覽器降頻、
 *   或電腦休眠醒來後，顯示的時間仍然正確
 * - format：'HH:mm:ss'、'D 天 HH:mm:ss'、'mm:ss' …（D / HH / mm / ss / SSS 會被取代）
 * - 剩餘時間少於 warningThreshold 時變紅
 * - 到期送出 finish 事件，並報讀一次 finishedText
 */

interface ChptCountdownProps {
  /** 目標時間（Date、毫秒時間戳或可被 Date 解析的字串） */
  value: Date | number | string
  title?: string
  format?: string
  /** 剩餘毫秒少於此值時顯示為警示色 */
  warningThreshold?: number
  finishedText?: string
  size?: 'sm' | 'md' | 'lg'
  /** 更新間隔（ms）；格式含毫秒時自動改用較短間隔 */
  interval?: number
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptCountdownProps>(), {
  title: '',
  format: 'HH:mm:ss',
  warningThreshold: 0,
  finishedText: undefined,
  size: 'md',
  interval: 1000,
})

const emit = defineEmits<{ (e: 'finish'): void; (e: 'change', remaining: number): void }>()

const target = computed(() => new Date(props.value).getTime())
const now = ref(Date.now())
const remaining = computed(() => Math.max(0, target.value - now.value))
const finished = computed(() => remaining.value === 0)
const urgent = computed(() => props.warningThreshold > 0 && !finished.value && remaining.value <= props.warningThreshold)

const parts = computed(() => {
  const ms = remaining.value
  const usesDays = props.format.includes('D')
  const days = usesDays ? Math.floor(ms / 86_400_000) : 0
  const hours = Math.floor((ms - days * 86_400_000) / 3_600_000)
  const minutes = Math.floor((ms % 3_600_000) / 60_000)
  const seconds = Math.floor((ms % 60_000) / 1000)
  const millis = ms % 1000
  return { days, hours, minutes, seconds, millis }
})

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

const display = computed(() => {
  const p = parts.value
  // 格式裡沒有 HH 時，小時併進分鐘（'mm:ss' 顯示 90:00 而不是 30:00）
  const minutes = props.format.includes('HH') ? p.minutes : p.minutes + p.hours * 60
  return props.format
    .replace('D', String(p.days))
    .replace('HH', pad(p.hours))
    .replace('mm', pad(minutes))
    .replace('ss', pad(p.seconds))
    .replace('SSS', pad(p.millis, 3))
})

const finishedLabel = computed(() => props.finishedText ?? t.value.countdown.finished)

/** 螢幕閱讀器用的完整說法（「1 小時 5 分 3 秒」），不是 01:05:03 */
const spoken = computed(() => {
  if (finished.value) return finishedLabel.value
  const p = parts.value
  const c = t.value.countdown
  const out: string[] = []
  if (p.days) out.push(c.days(p.days))
  if (p.hours) out.push(c.hours(p.hours))
  if (p.minutes) out.push(c.minutes(p.minutes))
  out.push(c.seconds(p.seconds))
  return c.remaining(out.join(' '))
})

const sizeClass = computed(() => ({ sm: 'text-base', md: 'text-2xl', lg: 'text-4xl' })[props.size])

let timer: ReturnType<typeof setInterval> | null = null
function stop(): void {
  if (timer) clearInterval(timer)
  timer = null
}
function start(): void {
  stop()
  now.value = Date.now()
  if (finished.value) return
  const step = props.format.includes('SSS') ? Math.min(props.interval, 50) : props.interval
  timer = setInterval(() => {
    now.value = Date.now()
    emit('change', remaining.value)
    if (finished.value) {
      stop()
      emit('finish')
    }
  }, step)
}

// 🔧 看的是哪個時間，不是哪個物件：寫成 :value="new Date(...)" 時父層每次重畫都是新的，計時一直重來就永遠數不完
watch([target, () => props.interval, () => props.format], start, { immediate: true })
onBeforeUnmount(stop)

defineExpose({ remaining })
</script>
