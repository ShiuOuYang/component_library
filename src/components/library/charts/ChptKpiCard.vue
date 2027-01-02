<template>
  <div
    class="chpt-kpi-card relative flex w-full min-w-0 flex-col gap-2 rounded-xl border border-stroke-light bg-surface-primary text-content-primary text-left"
    :class="[props.size === 'sm' ? 'p-3' : 'p-4', { 'is-clickable transition-shadow hover:shadow-md': props.clickable }]"
  >
    <!--
      可點：鋪一顆填滿整張卡片的透明按鈕（「延伸點擊區」）。
      不把整張卡片做成 <button>：按鈕裡不能放 <div>，actions 插槽裡的按鈕也會變成「按鈕裡的按鈕」，鍵盤與螢幕閱讀器都會壞掉
    -->
    <button
      v-if="props.clickable"
      type="button"
      class="absolute inset-0 z-[1] rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
      :aria-label="ariaLabel"
      @click="onClick"
    ></button>
    <!-- 狀態色條：顏色之外，狀態也一定有圖示與文字（右上角） -->
    <!-- 只裁色條的圓角：整張卡片 overflow-hidden 會把趨勢線的提示框一起切掉 -->
    <span v-if="status" class="pointer-events-none absolute inset-0 overflow-hidden rounded-xl" aria-hidden="true">
      <span class="absolute inset-y-0 left-0 w-1" :class="STATUS_STYLE[status].bar"></span>
    </span>

    <ChptStatistic
      :title="props.title"
      :value="props.value"
      :precision="props.precision"
      :group-separator="props.groupSeparator"
      :prefix="props.prefix"
      :suffix="props.suffix"
      :delta="compareRows.length ? null : deltaValue"
      :delta-suffix="deltaSuffixText"
      :delta-precision="props.deltaPrecision"
      :higher-is-better="props.higherIsBetter"
      :description="comparisonText"
      :size="props.size === 'sm' ? 'sm' : 'md'"
      :loading="props.loading"
    >
      <template #title>
        <span class="min-w-0 flex-1 truncate">
          <slot name="title">{{ props.title }}</slot>
        </span>
        <span
          v-if="status && !props.loading"
          class="inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium"
          :class="STATUS_STYLE[status].badge"
        >
          <ChptIcon :size="12" :weight="600" color="current">{{ STATUS_STYLE[status].icon }}</ChptIcon>
          {{ statusLabel }}
        </span>
        <span v-if="$slots.actions" class="relative z-[2] shrink-0">
          <slot name="actions"></slot>
        </span>
      </template>

      <template #footer>
        <!-- 多個比較基準：變化全部列出來，點一個看當時的數字，趨勢線上的虛線也換成它 -->
        <template v-if="compareRows.length">
          <div class="flex flex-wrap gap-1 pointer-coarse:gap-y-2" role="group" :aria-label="t.kpiCard.compareGroup">
            <button
              v-for="c in compareRows"
              :key="c.key"
              type="button"
              class="inline-flex items-center gap-1 rounded-md border border-stroke-light px-1.5 py-0.5 text-xs hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-default aria-disabled:cursor-default disabled:bg-transparent aria-disabled:bg-transparent aria-pressed:border-accent aria-pressed:bg-surface-tertiary touch-target"
              :class="aboveOverlay"
              v-disabled="c.delta === null"
              :aria-pressed="c.key === compareKey"
              :data-comparison="c.key"
              @click="setComparison(c.key === compareKey ? null : c.key)"
            >
              <span class="inline-flex items-center font-medium tabular-nums" :class="c.tone" aria-hidden="true">
                <ChptIcon v-if="c.icon" :size="13" :weight="500" color="current">{{ c.icon }}</ChptIcon>{{ c.text }}
              </span>
              <span class="text-content-secondary">{{ c.label }}</span>
              <span class="sr-only">{{ ` ${c.spoken}` }}</span>
            </button>
          </div>
          <p class="text-xs tabular-nums text-content-secondary" aria-live="polite" data-compare-detail>{{ compareDetail }}</p>
        </template>

        <div v-if="hasTrend" class="mt-1" :class="[props.size === 'sm' ? 'h-6' : 'h-9', props.trendSelectable ? aboveOverlay : '']">
          <SparklineChart
            :data="props.trend"
            :type="props.trendType"
            :value-field="props.trendValueField"
            :label-field="props.trendLabelField"
            :title="trendTitle"
            :reference-value="activeCompare ? activeCompare.value : props.showTargetLine ? props.target : null"
            :accent-color="status ? STATUS_STYLE[status].color : null"
            :value-format="props.trendFormat ?? undefined"
            :enable-tooltip="!props.clickable || props.trendSelectable"
            :selectable="props.trendSelectable"
            :keyboard="props.trendSelectable"
            :selected="trendSel"
            :higher-is-better="props.trendSelectable ? props.higherIsBetter : null"
            :auto-resize="true"
            @update:selected="setTrendIndex"
          />
        </div>
        <p v-if="trendDetail" class="flex flex-wrap items-center gap-x-2 text-xs tabular-nums text-content-secondary" data-trend-detail>
          {{ trendDetail }}
          <button type="button" :class="aboveOverlay" class="rounded text-accent underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target" data-export-ignore data-clear-trend @click="setTrendIndex(null)">{{ t.kpiCard.clearTrend }}</button>
        </p>

        <!-- 期間進度：深色直線是「到現在應該有多少」 -->
        <div v-if="paceBar" class="mt-1" data-pace>
          <div class="relative h-1.5 rounded-full bg-surface-muted" aria-hidden="true">
            <div class="h-full rounded-full" :class="status ? STATUS_STYLE[status].bar : 'bg-accent-solid'" :style="{ width: `${paceBar.fill}%` }"></div>
            <span class="absolute -bottom-1 -top-1 w-0.5 rounded-full bg-content-primary ring-1 ring-surface-primary" :style="{ left: `calc(${paceBar.mark}% - 1px)` }" data-pace-mark></span>
          </div>
          <p v-if="paceText" class="mt-1.5 text-xs tabular-nums text-content-secondary">{{ paceText }}</p>
        </div>

        <p v-if="targetText || streakText" class="text-xs text-content-tertiary">
          <span class="whitespace-nowrap">{{ targetText }}</span><template v-if="targetText && streakText"> · </template><span v-if="streakText" class="whitespace-nowrap font-medium" :class="streak?.hit ? 'text-success' : 'text-danger'" data-streak>{{ streakText }}</span>
        </p>
        <FreshnessNote v-if="props.updatedAt != null" :updated-at="props.updatedAt" :stale-after="props.staleAfter" />
        <slot name="footer"></slot>
      </template>
    </ChptStatistic>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ChptStatistic from '../ui/ChptStatistic.vue'
import ChptIcon from '../ui/ChptIcon.vue'
import FreshnessNote from './FreshnessNote.vue'
import SparklineChart from './SparklineChart.vue'
import { chartPalette } from './chartTheme'
import { useFollowItem } from './composables/useFollowItem'
import { useKeepFocus } from './composables/useKeepFocus'
import { kpiChange, kpiPace, kpiStatus, kpiStreak, roundHalfUp, type KpiPace, type KpiStreak } from './utils/kpi'
import { decimalsIn } from './utils/numberText'
import { rowMark } from './utils/trackItems'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import type { TimeInput } from '../shared/relativeTime'
import { localeNumber } from '../shared/intl'

/**
 * ChptKpiCard（CHPT 主題） - KPI 卡片
 *
 * 儀表板最上面那一排：數字 + 與前期比較 + 趨勢線 + 是否達標。
 * 組合 ChptStatistic 與 SparklineChart，把每張卡片都要自己湊的部分做好：
 *   - 給 previous 就自動算出變化（百分比或差值），不必自己算 delta
 *   - 給 target（與 thresholds）就判定達標 / 接近 / 未達標：左側色條 + 圖示 + 文字（不只靠顏色），
 *     目標同時畫成趨勢線上的參考線
 *   - 「好壞」跟著 higherIsBetter：不良率下降是好事，顯示綠色
 *   - clickable 時整張卡片是一顆按鈕（點了看明細），鍵盤可操作
 *   - comparisons：同時和上週、去年同期、計畫比，點一個看當時的數字
 *   - elapsed：期間還沒結束的累計值（今日產量）改用「到現在應該有多少」判定，並推估期末
 *   - trendSelectable：點趨勢線上的一期，和現在比
 */

export type KpiStatus = 'good' | 'warning' | 'critical'

/** 一個比較基準 */
export interface KpiComparison {
  key: string
  /** 例如「較上週」「較計畫」 */
  label: string
  /** 當時的數值；null 為沒有資料 */
  value: number | null
}

export interface ChptKpiCardProps {
  title: string
  value?: number | string | null
  precision?: number
  groupSeparator?: boolean
  prefix?: string
  suffix?: string
  /** 數值越高越好（良率、產出）；不良率、停機時間這類請設 false */
  higherIsBetter?: boolean
  size?: 'sm' | 'md'
  loading?: boolean

  // ===== 與前期比較 =====
  /** 前期數值：給了就自動算出 delta（delta 有給時以 delta 為準） */
  previous?: number | null
  /** 自動計算的變化：percent（相對變化 %）或 absolute（差值，單位同數值） */
  deltaMode?: 'percent' | 'absolute'
  /** 直接指定變化量（不用 previous 計算） */
  delta?: number | null
  /** 變化量的單位；不給時 percent 為 '%'、absolute 為 suffix */
  deltaSuffix?: string
  deltaPrecision?: number
  /** 比較基準的說明（例如「較上週」） */
  comparisonLabel?: string
  /** 同時和好幾個基準比（上週、去年同期、計畫…）；給了就取代 previous 與 comparisonLabel */
  comparisons?: KpiComparison[]
  /** 選取的比較基準（v-model:comparison，KpiComparison 的 key）：寫出當時的數字，趨勢線的虛線也換成它 */
  comparison?: string | null

  // ===== 目標與狀態 =====
  /** 目標值：顯示「目標 …」、畫在趨勢線上，並用來判定狀態 */
  target?: number | null
  /**
   * 判定狀態的門檻 [接近, 達標]（以數值本身比較）。不給時只看 target：達到為達標、否則未達標。
   * higherIsBetter 為 false 時反過來：數值 ≤ 達標門檻為達標，≤ 接近門檻為接近
   */
  thresholds?: [number, number] | null
  /** 直接指定狀態（優先於 target / thresholds）；null 不顯示狀態 */
  status?: KpiStatus | null
  /** 目標的顯示格式；不給時用 precision、prefix、suffix */
  targetFormat?: ((value: number) => string) | null
  /** 目標畫成趨勢線上的參考線 */
  showTargetLine?: boolean
  /**
   * 期間已經過了多少（0–1）。給期間累計的數值用（今日產量、本月停機時數）：
   * 改用「目標 × 已過的比例」判定，並推估照這個速度期末會到多少
   */
  elapsed?: number | null
  /** 進度差多少以內算「略微落後」（0.05 = 5%）；有 thresholds 時改用門檻 × 已過的比例 */
  paceTolerance?: number

  // ===== 趨勢 =====
  /** 趨勢資料（數字陣列，或物件陣列配合 trendValueField / trendLabelField） */
  trend?: Array<number | null | Record<string, unknown>>
  trendType?: 'line' | 'area' | 'bar'
  trendValueField?: string
  trendLabelField?: string
  /** 趨勢的讀螢幕說明（例如「近 12 週」）；畫面上不顯示 */
  trendLabel?: string
  trendFormat?: ((value: number) => string) | null
  /** 點趨勢線上的一期，寫出那一期的數字和現在差多少；可用鍵盤 ← → 逐期、Enter 選取 */
  trendSelectable?: boolean
  /** 選取的那一期（v-model:trendIndex，trend 的索引） */
  trendIndex?: number | null
  /** 寫出最近連續幾期達標（或未達標）；需要 trend 與 target / thresholds */
  showStreak?: boolean
  /** 一期叫什麼（例如「週」），用在連續幾期；不給時為「期」 */
  trendUnit?: string

  // ===== 資料新鮮度 =====
  /** 資料更新時間：顯示「3 分鐘前更新」 */
  updatedAt?: TimeInput | null
  /** 超過幾分鐘沒更新就提醒資料可能過時 */
  staleAfter?: number | null

  /** 整張卡片可點（送出 click）；會變成一顆按鈕 */
  clickable?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
useKeepFocus()
const props = withDefaults(defineProps<ChptKpiCardProps>(), {
  value: null,
  precision: undefined,
  groupSeparator: true,
  prefix: '',
  suffix: '',
  higherIsBetter: true,
  size: 'md',
  loading: false,
  previous: null,
  deltaMode: 'percent',
  delta: undefined,
  deltaSuffix: undefined,
  deltaPrecision: 1,
  comparisonLabel: '',
  comparisons: () => [],
  comparison: null,
  target: null,
  thresholds: null,
  status: undefined,
  targetFormat: null,
  showTargetLine: true,
  elapsed: null,
  paceTolerance: 0.05,
  trend: () => [],
  trendType: 'line',
  trendValueField: 'value',
  trendLabelField: 'label',
  trendLabel: '',
  trendFormat: null,
  trendSelectable: false,
  trendIndex: null,
  showStreak: false,
  trendUnit: '',
  updatedAt: null,
  staleAfter: null,
  clickable: false,
})

const emit = defineEmits<{
  (e: 'click', event: MouseEvent): void
  (e: 'update:comparison', key: string | null): void
  (e: 'update:trendIndex', index: number | null): void
}>()

const STATUS_STYLE: Record<KpiStatus, { icon: string; badge: string; bar: string; color: string }> = {
  good: { icon: 'check_circle', badge: 'bg-success-subtle text-success-on-subtle', bar: 'bg-success-solid', color: chartPalette.good },
  warning: { icon: 'error', badge: 'bg-warning-subtle text-warning-on-subtle', bar: 'bg-warning-solid', color: chartPalette.warning },
  critical: { icon: 'cancel', badge: 'bg-danger-subtle text-danger-on-subtle', bar: 'bg-danger-solid', color: chartPalette.critical },
}

/** 可點的卡片上面蓋著一顆透明按鈕：可以單獨操作的東西要在它之上 */
const aboveOverlay = computed(() => (props.clickable ? 'relative z-[2]' : ''))

const numericValue = computed(() =>
  typeof props.value === 'number' && Number.isFinite(props.value) ? props.value : null
)

/** 變化量：有 comparisons 時為選取的（沒選時第一個）；delta 有給用 delta；否則由 previous 計算 */
const deltaValue = computed<number | null>(() => {
  if (compareRows.value.length) return (activeCompare.value ?? compareRows.value[0]).delta
  if (props.delta !== undefined) return props.delta
  return kpiChange(numericValue.value, props.previous, props.deltaMode)
})

const deltaSuffixText = computed(() => {
  if (props.deltaSuffix !== undefined) return props.deltaSuffix
  if (props.delta !== undefined && !props.comparisons.length) return '%'
  return props.deltaMode === 'absolute' ? props.suffix : '%'
})

const comparisonText = computed(() => (deltaValue.value === null || compareRows.value.length ? '' : props.comparisonLabel))

// ===== 數字的寫法 =====

/** 數值本身的寫法（千分位、前後綴）；沒有 precision 時可指定位數 */
function formatNumber(v: number, digits = props.precision): string {
  const n =
    digits !== undefined
      ? localeNumber(v, t.value.code, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: props.groupSeparator })
      : // 最多三位小數；很小的數（0.00012）多留幾位，不會變成 0
        localeNumber(v, t.value.code, { maximumFractionDigits: decimalsIn([v], 3), useGrouping: props.groupSeparator })
  return `${props.prefix}${n}${props.suffix ? ` ${props.suffix}`.replace(/^ (%)$/, '$1') : ''}`
}
const formatTarget = (v: number) => (props.targetFormat ? props.targetFormat(v) : formatNumber(v))

const signOf = (v: number) => (v > 0 ? '+' : v < 0 ? '−' : '±')

/** 變化的箭頭、顏色、文字與念法；和 ChptStatistic 的規則一致（好壞跟著 higherIsBetter） */
function deltaParts(delta: number) {
  const d = roundHalfUp(delta, props.deltaPrecision)
  const s = t.value.statistic
  const size = `${localeNumber(Math.abs(d), 'en-US', { minimumFractionDigits: props.deltaPrecision, maximumFractionDigits: props.deltaPrecision, useGrouping: props.groupSeparator })}${deltaSuffixText.value}`
  if (d === 0) return { icon: 'remove', tone: 'text-content-tertiary', text: size, spoken: s.flat }
  const good = d > 0 === props.higherIsBetter
  return {
    icon: d > 0 ? 'arrow_upward' : 'arrow_downward',
    tone: good ? 'text-success' : 'text-danger',
    text: `${signOf(d)}${size}`,
    spoken: `${d > 0 ? s.up(size) : s.down(size)}${good ? s.better : s.worse}`,
  }
}

/** 「51,300 pcs → 52,840 pcs（+1,540）」；差值由畫面上的數字相減，才對得起來 */
function fromTo(base: number, format: (v: number) => string = formatNumber): string {
  const v = numericValue.value
  if (v === null) return format(base)
  const digits = props.precision ?? decimalsIn([base, v], 3)
  const diff = roundHalfUp(roundHalfUp(v, digits) - roundHalfUp(base, digits), digits)
  const size = localeNumber(Math.abs(diff), t.value.code, { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: props.groupSeparator })
  return t.value.kpiCard.fromTo(format(base), format(v), `${signOf(diff)}${size}`)
}

// ===== 多個比較基準 =====

const compareRows = computed(() =>
  props.comparisons.map((c) => {
    const delta = kpiChange(numericValue.value, c.value, props.deltaMode)
    const none = { icon: '', tone: 'text-content-tertiary', text: '—', spoken: '' }
    return { ...c, delta, ...(delta === null ? none : deltaParts(delta)) }
  })
)
const compareKey = ref<string | null>(props.comparison)
watch(() => props.comparison, (v) => { compareKey.value = v })
const activeCompare = computed(() => compareRows.value.find((c) => c.key === compareKey.value && c.delta !== null) ?? null)
const compareDetail = computed(() => (activeCompare.value ? fromTo(activeCompare.value.value as number) : ''))

function setComparison(key: string | null): void {
  compareKey.value = key
  emit('update:comparison', key)
}

// ===== 目標與狀態 =====

const goal = computed(() => ({ target: props.target, thresholds: props.thresholds, higherIsBetter: props.higherIsBetter }))

/** 期間進度；沒有給 elapsed 時為 null */
const pace = computed<KpiPace | null>(() =>
  props.elapsed === null || numericValue.value === null
    ? null
    : kpiPace(numericValue.value, { ...goal.value, elapsed: props.elapsed, tolerance: props.paceTolerance })
)

/** 狀態：指定的優先；其次看期間進度；再其次依 thresholds、target */
const status = computed<KpiStatus | null>(() => {
  if (props.status !== undefined) return props.status
  if (numericValue.value === null) return null
  return pace.value?.status ?? kpiStatus(numericValue.value, goal.value)
})

const statusLabel = computed(() => {
  if (!status.value) return ''
  const l = t.value.kpiCard
  // 期間還沒結束時說的是進度，不是達不達標
  if (props.status === undefined && pace.value && !pace.value.settled) return (props.higherIsBetter ? l.pace : l.paceLow)[status.value]
  return l[status.value]
})

const paceBar = computed(() => {
  if (!pace.value || props.loading || numericValue.value === null) return null
  const scale = Math.max(props.target as number, numericValue.value)
  return { fill: Math.max(0, (numericValue.value / scale) * 100), mark: (pace.value.expected / scale) * 100 }
})

const paceText = computed(() => {
  const p = pace.value
  if (!p || (props.elapsed as number) >= 1) return ''
  const l = t.value.kpiCard
  const digits = props.precision ?? decimalsIn([numericValue.value as number, props.target as number])
  const text = (v: number) => (props.targetFormat ? props.targetFormat(v) : formatNumber(v, digits))
  return [
    p.settled ? '' : props.higherIsBetter ? l.paceExpected(text(p.expected)) : l.paceExpectedLow(text(p.expected)),
    p.projected === null ? '' : l.paceProjected(text(p.projected)),
  ].filter(Boolean).join(t.value.chart.clauseSeparator)
})

const targetText = computed(() =>
  props.target === null || props.target === undefined || props.loading ? '' : t.value.kpiCard.target(formatTarget(props.target))
)

// ===== 趨勢 =====

const hasTrend = computed(() => !props.loading && (props.trend?.length ?? 0) > 0)
const trendTitle = computed(() => t.value.kpiCard.trend(props.title, props.trendLabel))

/** 趨勢的數值與標籤 */
const trendPoints = computed(() =>
  (props.trend ?? []).map((d, i) => {
    const row = d !== null && typeof d === 'object' ? d : null
    const raw = row ? row[props.trendValueField] : d
    const n = raw === null || raw === undefined || raw === '' ? NaN : Number(raw)
    return { value: Number.isFinite(n) ? n : null, label: String(row?.[props.trendLabelField] ?? '') || `#${i + 1}` }
  })
)

const trendSel = ref<number | null>(props.trendIndex)
watch(() => props.trendIndex, (v) => { trendSel.value = v })
// 趨勢往前推一期時跟著同一期。在這裡做而不是交給趨勢線：重新載入（loading）時趨勢線會整個拿掉，記不住原本是哪一期
useFollowItem({
  items: () => props.trend ?? [],
  id: (d) => (d !== null && typeof d === 'object' ? d[props.trendLabelField] : null),
  mark: rowMark,
  stay: true,
  state: trendSel,
  model: { name: 'trendIndex', given: () => props.trendIndex },
  moved: (i) => emit('update:trendIndex', i),
})
const setTrendIndex = Object.assign(
  (i: number | null): void => {
    if (trendSel.value === i) return
    trendSel.value = i
    emit('update:trendIndex', i)
  },
  { owner: true }
)
const trendDetail = computed(() => {
  const p = props.trendSelectable && hasTrend.value && trendSel.value !== null ? trendPoints.value[trendSel.value] : null
  if (!p || p.value === null) return ''
  const format = props.trendFormat ?? ((v: number) => formatNumber(v))
  // 選的就是現在這一期：沒有差異可比
  const same = trendSel.value === trendPoints.value.length - 1 && p.value === numericValue.value
  return t.value.chart.titled(p.label, same ? format(p.value) : fromTo(p.value, format))
})

const streak = computed<KpiStreak | null>(() => {
  if (!props.showStreak || !hasTrend.value) return null
  const values = trendPoints.value.map((p) => p.value)
  // 最後一期還在進行中（累計到一半）不算
  if (props.elapsed !== null && props.elapsed < 1 && values[values.length - 1] === numericValue.value) values.pop()
  return kpiStreak(values, goal.value)
})
const streakText = computed(() => {
  const l = t.value.kpiCard
  const s = streak.value
  return s ? (s.hit ? l.streakHit : l.streakMiss)(s.count, props.trendUnit || l.period) : ''
})

/** 可點時整張卡片是按鈕：名稱要把數字、變化、狀態一起念出來（按鈕內容不會被逐一朗讀） */
const ariaLabel = computed(() => {
  const parts = [props.title]
  if (numericValue.value !== null) parts.push(formatNumber(numericValue.value))
  else if (props.value) parts.push(`${props.prefix}${props.value}${props.suffix}`)
  // 🔧 原本漏了變化：看得到「較上週 +0.4」，念出來卻沒有
  if (!compareRows.value.length && deltaValue.value !== null) parts.push(`${props.comparisonLabel ? `${props.comparisonLabel} ` : ''}${deltaParts(deltaValue.value).spoken}`)
  if (statusLabel.value) parts.push(statusLabel.value)
  if (targetText.value) parts.push(targetText.value)
  return parts.join(t.value.chart.clauseSeparator)
})

function onClick(event: MouseEvent): void {
  if (props.clickable) emit('click', event)
}

defineExpose({
  /** 目前的狀態（依 status / thresholds / target 判定） */
  status,
  /** 實際顯示的變化量（delta 或由 previous 算出；有 comparisons 時為選取的那一個） */
  delta: deltaValue,
  /** 期間進度：{ expected, projected, status, settled }；沒有給 elapsed 時為 null */
  pace,
  /** 最近連續幾期：{ hit, count }；沒開 showStreak 或不到 2 期時為 null */
  streak,
})
</script>
