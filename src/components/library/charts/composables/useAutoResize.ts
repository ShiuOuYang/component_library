import { computed, onMounted, onUnmounted, ref, type ComputedRef, type Ref } from 'vue'

/**
 * 圖表的 autoResize：用 ResizeObserver 跟著容器大小，防抖後更新尺寸並通知呼叫端。
 *
 * - autoResize 關閉時直接用 props 的 width / height
 * - 防抖期間元件被卸載：計時器裡先檢查容器還在不在
 * - 卸載時斷開 observer、清掉計時器
 *
 * 沒有 height prop 的圖表（高度由列數或內容決定）也可以直接把 props 傳進來：
 * height 是可選的，effectiveHeight 的型別跟著 props.height 走（有 height prop 時就是 number）。
 */
export function useAutoResize<P extends { width: number; height?: number; autoResize: boolean; debounceDelay: number }>(
  containerRef: Ref<HTMLElement | null>,
  props: P,
  onResize: (size: { width: number; height: number }) => void
): { effectiveWidth: ComputedRef<number>; effectiveHeight: ComputedRef<number | P['height']> } {
  const observedWidth = ref(props.width)
  const observedHeight = ref(props.height ?? 0)
  let observer: ResizeObserver | null = null
  let timer: ReturnType<typeof setTimeout> | null = null

  const effectiveWidth = computed(() => (props.autoResize ? observedWidth.value : props.width))
  const effectiveHeight = computed<number | P['height']>(() => (props.autoResize ? observedHeight.value : props.height))

  onMounted(() => {
    if (!props.autoResize || !containerRef.value || typeof ResizeObserver === 'undefined') return
    observer = new ResizeObserver((entries) => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => {
        // 🔧 防抖期間元件可能已卸載
        if (!containerRef.value) return
        const rect = entries[entries.length - 1]?.contentRect
        if (!rect) return
        observedWidth.value = Math.floor(rect.width)
        observedHeight.value = Math.floor(rect.height)
        onResize({ width: observedWidth.value, height: observedHeight.value })
      }, props.debounceDelay)
    })
    observer.observe(containerRef.value)
  })

  onUnmounted(() => {
    observer?.disconnect()
    observer = null
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
  })

  return { effectiveWidth, effectiveHeight }
}
