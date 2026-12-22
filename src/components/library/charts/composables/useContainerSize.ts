import { onBeforeUnmount, watchEffect, type Ref } from 'vue'
import { whenSettled } from './dragHold'

export interface ContainerSize {
  width: number
  height: number
}

export interface ContainerSizeOptions {
  /** 要不要跟著容器；改變時馬上開始或停止 */
  enabled: () => boolean
  /** 拖動視窗時，停下來多久才更新（毫秒） */
  delay: () => number
  /** 量到內容區的大小（可能有小數）。掛載時在圖表畫之前就會呼叫一次 */
  onMeasure: (size: ContainerSize) => void
  /** 容器大小改變、已經更新完（掛載後也會有一次）：用來發 chart-resize */
  onResize?: (size: ContainerSize) => void
}

const px = (value: string) => parseFloat(value) || 0

/** 內容區的寬高，與 ResizeObserver 的 contentRect 相同；還沒有版面（藏起來）時為 null */
function contentSize(el: HTMLElement): ContainerSize | null {
  if (!el.clientWidth) return null
  const style = getComputedStyle(el)
  const rect = el.getBoundingClientRect()
  // clientWidth 是四捨五入的整數，補回小數；差超過 0.5 是整個畫面有縮放（transform: scale），不能用
  const part = (real: number, rounded: number) => (Math.abs(real - rounded) <= 0.5 ? real - rounded : 0)
  return {
    width: el.clientWidth + part(rect.width, el.offsetWidth) - px(style.paddingLeft) - px(style.paddingRight),
    height: el.clientHeight + part(rect.height, el.offsetHeight) - px(style.paddingTop) - px(style.paddingBottom),
  }
}

/**
 * 量容器的大小，之後跟著它變
 *
 * - 掛載時馬上量一次：第一個畫面就是容器的大小，不會先看到預設大小（800）再縮回來
 * - 之後的改變由 ResizeObserver 通知，防抖後才更新；正在圖上拖曳時等放開（見 dragHold）
 * - 藏起來（切到別的分頁）時寬度是 0：不理它，切回來時圖還在，不用重畫
 * - 容器被換掉（載入中、沒有資料時顯示別的）或 enabled 改變：重新監看
 *
 * @returns measure：馬上再量一次，不必等容器通知
 */
export function useContainerSize(target: Readonly<Ref<HTMLElement | null>>, { enabled, delay, onMeasure, onResize }: ContainerSizeOptions): { measure: () => void } {
  let watched: HTMLElement | null = null
  let observer: ResizeObserver | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let measured = false

  function stop(): void {
    observer?.disconnect()
    observer = null
    clearTimeout(timer)
    watched?.removeAttribute('data-chart-fit')
    watched = null
  }

  function measure(): void {
    const size = watched && contentSize(watched)
    if (!size) return
    measured = true
    onMeasure(size)
  }

  function start(el: HTMLElement): void {
    watched = el
    measured = false
    // 圖目前的寬度不要撐住外面的 grid / flex 格子（見 styles/charts.css）：量之前就要標，第一次量到的才是格子的寬度
    el.setAttribute('data-chart-fit', '')
    measure()
    if (typeof ResizeObserver === 'undefined') return
    let latest: ContainerSize = { width: 0, height: 0 }
    // 同一個函式：拖曳中變了好幾次，放開後也只更新一次
    const apply = () => {
      // 等放開的這段時間，容器可能已經換掉
      if (watched !== el) return
      measured = true
      onMeasure(latest)
      onResize?.(latest)
    }
    observer = new ResizeObserver((entries) => {
      clearTimeout(timer)
      const { width, height } = entries[entries.length - 1].contentRect
      if (!width) return
      latest = { width, height }
      // 掛載時藏著、現在才顯示：還是預設大小，不必等防抖。
      // 用計時器而不是直接改：在回呼裡改大小，瀏覽器會丟「ResizeObserver loop」錯誤事件
      timer = setTimeout(() => whenSettled(apply), measured ? delay() : 0)
    })
    observer.observe(el)
  }

  // 用 watchEffect 而不是 onMounted：它在 setup 時就排好，會跑在圖表自己的 watchEffect(render) 與 onMounted 之前，
  // 第一次畫就是對的大小（有進場動畫的圖才不會從 800 寬滑過來）
  watchEffect(
    () => {
      const el = enabled() ? target.value : null
      if (el === watched) return
      stop()
      if (el) start(el)
    },
    { flush: 'post' }
  )
  onBeforeUnmount(stop)
  return { measure }
}
