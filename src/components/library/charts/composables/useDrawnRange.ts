import { computed, inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { MIN_CHART_WIDTH } from './useAutoResize'

export interface DrawnRangeOptions {
  /** 框裡看得到的範圍（useChartScroll 的 view） */
  view: Readonly<Ref<readonly [number, number]>>
  /** 整張圖的寬度、框的寬度 */
  width: () => number
  frame: () => number
  /** 一開始看最右邊（跟 useChartScroll 的 latest 一樣） */
  latest?: boolean
  count: () => number
  /** 第 i 個的位置，由左到右 */
  x: (i: number) => number
}

const WholeKey: InjectionKey<Readonly<Ref<boolean>>> = Symbol('chart-draw-whole')

/** ChptChartFrame 用：匯出時會把裡面的圖攤開成不用捲的寬度，whole 是 true 的期間整張都要畫 */
export const provideDrawWhole = (whole: Readonly<Ref<boolean>>): void => provide(WholeKey, whole)

/** 由左到右排的，第一個不在 at 左邊的（二分搜尋；沒有就是 count） */
export function firstFrom(at: number, count: number, x: (i: number) => number): number {
  let [lo, hi] = [0, count]
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    if (x(mid) < at) lo = mid + 1
    else hi = mid
  }
  return lo
}

/** 一次畫這麼多個畫面寬：看得到的橫跨兩個，前後各多一個 */
const SCREENS = 4

/**
 * 在框裡左右捲的圖，很寬時只畫看得到的那一段（前後各多一個畫面寬），捲過去才換
 *
 * ✅ 每一點至少 6px 的圖，五千點就是三萬像素寬、幾萬個元素，其實同時只看得到一百多點。
 * 直接匯出這張圖時，圖片是看得到的那一段；從 ChptChartFrame 匯出時整張都畫（見 provideDrawWhole）。
 * @returns 要畫 [from, to) 這幾個
 */
export function useDrawnRange({ view, width, frame, latest = false, count, x }: DrawnRangeOptions): ComputedRef<readonly [number, number]> {
  const whole = inject(WholeKey, null)
  const screenWidth = computed(() => Math.max(MIN_CHART_WIDTH, frame()))
  /** 從第幾個畫面開始看得到：捲動時這個數字沒變就不用重畫 */
  const screen = computed(() => {
    if (whole?.value || width() <= screenWidth.value * SCREENS) return null
    const [left] = view.value
    // 還沒量過畫面：先畫一開始會看到的
    const at = Number.isFinite(left) ? left : latest ? width() - screenWidth.value : 0
    return Math.floor(at / screenWidth.value)
  })
  return computed(() => {
    const k = screen.value
    if (k === null) return [0, count()] as const
    const from = (k - 1) * screenWidth.value
    return [firstFrom(from, count(), x), firstFrom(from + SCREENS * screenWidth.value, count(), x)] as const
  })
}
