<template>
  <div class="flex flex-col gap-1 min-w-0">
    <div class="flex items-center gap-1.5 text-sm text-content-secondary">
      <slot name="title">{{ props.title }}</slot>
    </div>

    <div v-if="props.loading" class="flex flex-col gap-2 py-1 sr-only-parent" aria-busy="true" aria-live="polite">
      <span class="block h-8 w-32 rounded bg-surface-tertiary animate-pulse"></span>
      <span class="sr-only">{{ t.loading }}</span>
    </div>

    <template v-else>
      <div class="flex items-baseline gap-1 flex-wrap text-content-primary">
        <span v-if="props.prefix || $slots.prefix" class="text-content-secondary" :class="affixSize">
          <slot name="prefix">{{ props.prefix }}</slot>
        </span>
        <!-- animate：畫面上滾動的數字對螢幕閱讀器隱藏，另放一份最終值，才不會讀到中間值 -->
        <span v-if="props.animate" class="font-semibold tabular-nums tracking-tight sr-only-parent" :class="valueSize" data-statistic-value>
          <span aria-hidden="true">{{ animatedText }}</span>
          <span class="sr-only">{{ formattedValue }}</span>
        </span>
        <span v-else class="font-semibold tabular-nums tracking-tight" :class="valueSize" data-statistic-value>
          {{ formattedValue }}
        </span>
        <span v-if="props.suffix || $slots.suffix" class="text-content-secondary" :class="affixSize">
          <slot name="suffix">{{ props.suffix }}</slot>
        </span>
      </div>

      <div v-if="hasDelta || props.description" class="flex items-center gap-2 text-xs">
        <span v-if="hasDelta" class="inline-flex items-center gap-0.5 font-medium tabular-nums sr-only-parent" :class="trendClass">
          <ChptIcon :size="14" :weight="500" color="current">{{ trendIcon }}</ChptIcon>
          <span aria-hidden="true">{{ formattedDelta }}</span>
          <!-- 顏色與箭頭之外也要有文字：色盲與螢幕閱讀器使用者才知道是升是降、是好是壞 -->
          <span class="sr-only">{{ trendSpoken }}</span>
        </span>
        <span v-if="props.description" class="text-content-tertiary">{{ props.description }}</span>
      </div>

      <slot name="footer"></slot>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { localeNumber } from '../shared/intl'

/**
 * ChptStatistic（CHPT 主題） - 統計數值（KPI）
 *
 * 用途：儀表板上的關鍵數字 —— 良率、產出、不良數、稼動率 —— 以及它和前期相比的變化。
 *
 * 重點是「變化的好壞」不一定等於「升降」：良率上升是好事，不良率上升是壞事。
 * 用 higherIsBetter=false 讓「下降」顯示成綠色；只看箭頭方向配色的 KPI 卡片
 * 會把「不良率 +2%」畫成綠色，這是很常見也很危險的錯誤。
 */

interface ChptStatisticProps {
  /** 標題 */
  title?: string
  /** 數值；字串原樣顯示（例如 'N/A'） */
  value?: number | string | null
  /** 小數位數（四捨五入，遠離零） */
  precision?: number
  /** 千分位分隔 */
  groupSeparator?: boolean
  /** 前綴（例如 $） */
  prefix?: string
  /** 後綴（例如 %、pcs） */
  suffix?: string
  /** 與前期相比的變化量；null 表示不顯示 */
  delta?: number | null
  /** 變化量的單位：'%'（百分點 / 百分比）或 ''（與數值同單位） */
  deltaSuffix?: string
  /** 變化量的小數位數 */
  deltaPrecision?: number
  /** 數值越高越好（良率、產出）；不良率、停機時間這類請設 false */
  higherIsBetter?: boolean
  /** 補充說明（例如「較上週」） */
  description?: string
  /** 數值的顏色 class（例如 text-danger）；預設跟主題文字色 */
  valueClass?: string
  /** 尺寸 */
  size?: 'sm' | 'md' | 'lg'
  /** 載入中（顯示骨架） */
  loading?: boolean
  /** 數值改變時從舊值滾動到新值（使用者設定減少動態效果時直接跳到新值） */
  animate?: boolean
  /** 滾動時間（毫秒） */
  duration?: number
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptStatisticProps>(), {
  title: '',
  value: null,
  precision: undefined,
  groupSeparator: true,
  prefix: '',
  suffix: '',
  delta: null,
  deltaSuffix: '%',
  deltaPrecision: 1,
  higherIsBetter: true,
  description: '',
  valueClass: '',
  size: 'md',
  loading: false,
  animate: false,
  duration: 800,
})

const valueSize = computed(
  () => [({ sm: 'text-xl', md: 'text-3xl', lg: 'text-4xl' } as Record<string, string>)[props.size] ?? 'text-3xl', props.valueClass]
)
const affixSize = computed(() => ({ sm: 'text-sm', md: 'text-base', lg: 'text-lg' } as Record<string, string>)[props.size] ?? 'text-base')

/** 四捨五入到指定位數（遠離零；避開 1.005 這種二進位誤差） */
function roundTo(n: number, digits: number): number {
  const f = 10 ** digits
  return (Math.sign(n) * Math.round(Number((Math.abs(n) * f).toPrecision(15)))) / f
}

function formatNumber(n: number, digits: number | undefined, grouping: boolean): string {
  if (digits === undefined) {
    return localeNumber(Number(n.toPrecision(15)), 'en-US', { useGrouping: grouping, maximumFractionDigits: 15 })
  }
  return localeNumber(roundTo(n, digits), 'en-US', {
    useGrouping: grouping,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
}

const formattedValue = computed(() => {
  const v = props.value
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'string') return v
  if (!Number.isFinite(v)) return '—'
  return formatNumber(v, props.precision, props.groupSeparator)
})

// ---- 數字滾動 ----
/** 小數位數：有 precision 用 precision，沒有就看目標值本身有幾位（滾動中才不會出現一長串小數） */
function decimalsOf(n: number): number {
  const text = String(Number(n.toPrecision(15)))
  const dot = text.indexOf('.')
  return dot === -1 ? 0 : text.length - dot - 1
}
const shown = ref<number | null>(typeof props.value === 'number' ? props.value : null)
let frame = 0

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && !!window.matchMedia('(prefers-reduced-motion: reduce)')?.matches
}

watch(
  () => props.value,
  (to, from) => {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
    const canAnimate =
      props.animate &&
      typeof to === 'number' &&
      typeof from === 'number' &&
      Number.isFinite(to) &&
      Number.isFinite(from) &&
      props.duration > 0 &&
      typeof requestAnimationFrame === 'function' &&
      !prefersReducedMotion()
    if (!canAnimate) {
      shown.value = typeof to === 'number' ? to : null
      return
    }
    // 從「畫面上目前的值」接著滾，連續更新時不會跳回舊值
    const start = shown.value ?? from
    const begin = performance.now()
    const step = (now: number) => {
      const p = Math.min(1, (now - begin) / props.duration)
      const eased = 1 - (1 - p) ** 3
      shown.value = p >= 1 ? to : start + (to - start) * eased
      if (p < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
  },
)
onBeforeUnmount(() => {
  if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(frame)
})

const animatedText = computed(() => {
  const v = props.value
  if (typeof v !== 'number' || shown.value === null) return formattedValue.value
  const digits = props.precision ?? decimalsOf(v)
  return formatNumber(shown.value, digits, props.groupSeparator)
})

const hasDelta = computed(() => typeof props.delta === 'number' && Number.isFinite(props.delta))

const direction = computed<'up' | 'down' | 'flat'>(() => {
  const d = props.delta ?? 0
  const rounded = roundTo(d, props.deltaPrecision)
  return rounded > 0 ? 'up' : rounded < 0 ? 'down' : 'flat'
})

/** 這個變化是好是壞 */
const quality = computed<'good' | 'bad' | 'neutral'>(() => {
  if (direction.value === 'flat') return 'neutral'
  const up = direction.value === 'up'
  return up === props.higherIsBetter ? 'good' : 'bad'
})

const trendClass = computed(
  () => ({ good: 'text-success', bad: 'text-danger', neutral: 'text-content-tertiary' })[quality.value]
)

const trendIcon = computed(
  () => ({ up: 'arrow_upward', down: 'arrow_downward', flat: 'remove' })[direction.value]
)

const formattedDelta = computed(() => {
  const d = Math.abs(props.delta ?? 0)
  const sign = direction.value === 'up' ? '+' : direction.value === 'down' ? '−' : ''
  return sign + formatNumber(d, props.deltaPrecision, props.groupSeparator) + props.deltaSuffix
})

const trendSpoken = computed(() => {
  const d = formatNumber(Math.abs(props.delta ?? 0), props.deltaPrecision, props.groupSeparator) + props.deltaSuffix
  const s = t.value.statistic
  const verb = { up: s.up(d), down: s.down(d), flat: s.flat }[direction.value]
  const judge = { good: s.better, bad: s.worse, neutral: '' }[quality.value]
  return `${verb}${judge}`
})
</script>
