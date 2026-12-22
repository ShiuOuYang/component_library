import { computed, getCurrentInstance, inject, onBeforeUnmount, onMounted, provide, ref, watch, type ComputedRef, type InjectionKey, type Ref } from 'vue'

interface FrameHeight {
  /** 圖表區的內高；0 表示高度由內容決定，不必配合 */
  height: Readonly<Ref<number>>
  expanded: Readonly<Ref<boolean>>
}

const FrameHeightKey: InjectionKey<FrameHeight> = Symbol('chart-frame-height')

/** 圖再矮就看不清楚了：放不下時寧可超出、讓外框捲動 */
const MIN_HEIGHT = 120

const hasObserver = () => typeof ResizeObserver !== 'undefined'

/**
 * ChptChartFrame 用：量圖表區的內高，提供給裡面的圖表
 * @param definite 高度是外框決定的（給了 height，或正在放大）
 */
export function provideFrameHeight(body: Readonly<Ref<HTMLElement | null>>, expanded: Readonly<Ref<boolean>>, definite: () => boolean): void {
  const height = ref(0)
  provide(FrameHeightKey, { height, expanded })
  let observer: ResizeObserver | null = null
  watch(
    [body, definite],
    ([el, on]) => {
      observer?.disconnect()
      observer = null
      height.value = 0
      if (!on || !el || !hasObserver()) return
      observer = new ResizeObserver((entries) => (height.value = Math.floor(entries[entries.length - 1].contentRect.height)))
      observer.observe(el)
    },
    { flush: 'post' }
  )
  onBeforeUnmount(() => observer?.disconnect())
}

/**
 * 高度由 height prop 決定的圖表用：在 ChptChartFrame 裡配合外框的高度
 *
 * - 放大檢視：撐滿整個圖表區
 * - 平常：外框有給 height、圖表自己沒有指定 height 時配合外框；自己指定了就照指定的
 * - 不在外框裡，或沒有開 autoResize：就是 props.height
 *
 * @description 圖例、摘要那幾列的高度會隨寬度換行改變，所以用量的：
 *   其他列 = 整個元件的高度 − 目前畫的高度；圖的高度 = 可用高度 − 其他列
 */
export function useFrameHeight(props: { height: number; autoResize?: boolean }): ComputedRef<number> {
  const frame = inject(FrameHeightKey, null)
  const instance = getCurrentInstance()
  if (!frame || !instance) return computed(() => props.height)

  /** 其他列的高度；-1 為還沒量到 */
  const others = ref(-1)
  const fit = computed(() => {
    if (!props.autoResize || frame.height.value <= 0) return false
    // 讀 props.height 是為了在它改變時重算（vnode.props 本身不是響應式的）
    const own = instance.vnode.props?.height !== undefined && props.height > 0
    return frame.expanded.value || !own
  })
  const height = computed(() => (fit.value && others.value >= 0 ? Math.max(MIN_HEIGHT, frame.height.value - others.value) : props.height))

  /** 畫面上現在的高度（重繪完才更新） */
  let drawn = height.value
  watch(height, (h) => (drawn = h), { flush: 'post' })
  let observer: ResizeObserver | null = null
  // 外框可能早就量好了（圖表延遲載入）：fit 一開始就是 true，要靠掛載來觸發
  const mounted = ref(false)
  onMounted(() => (mounted.value = true))
  watch(
    () => mounted.value && fit.value,
    (on) => {
      observer?.disconnect()
      observer = null
      const el = instance.proxy?.$el as HTMLElement | undefined
      if (!on || !el || !hasObserver()) {
        others.value = -1
        return
      }
      observer = new ResizeObserver(() => (others.value = Math.max(0, Math.ceil(el.offsetHeight - drawn))))
      observer.observe(el)
    },
    { flush: 'post' }
  )
  onBeforeUnmount(() => observer?.disconnect())
  return height
}
