import * as d3 from 'd3'
import { prefersReducedMotion } from '../../shared/scroll'

/**
 * 有動畫時長就回傳 transition，時長為 0（或使用者在系統設定「減少動態效果」）時直接回傳 selection（立刻套用）。
 * 🔧 duration(0) 的 transition 要等下一個 animation frame 才生效：拖曳、縮放時長條（直接設定）
 *    會比折線、散點、座標軸早一個 frame 到位，畫面跟著抖；座標軸的 transition 還會逐個刻度讀 computed style
 * 回傳型別標成 selection 方便串接，所以後面只能接兩者共有的方法（attr、style、text、call、remove）
 * @internal
 */
export function animate<E extends d3.BaseType, D, P extends d3.BaseType, PD>(
  selection: d3.Selection<E, D, P, PD>,
  duration: number,
  ease: (t: number) => number = d3.easeCubicOut,
  delay = 0
): d3.Selection<E, D, P, PD> {
  if (!(duration > 0) || prefersReducedMotion()) {
    // 還在跑的舊動畫（例如剛重設縮放）要先停掉，不然下一個 frame 又會被它蓋回去；座標軸的動畫在刻度上，子元素一起停
    selection.interrupt().selectAll('*').interrupt()
    return selection
  }
  return selection.transition().delay(delay).duration(duration).ease(ease) as unknown as d3.Selection<E, D, P, PD>
}

/**
 * 座標軸的動畫。第一次畫（裡面還是空的）直接到位：
 * 不然刻度會慢慢淡入、斜的文字會先平的再轉過去，看起來像還沒畫好
 * @internal
 */
export function animateAxis<D>(axis: d3.Selection<SVGGElement, D, null, undefined>, duration: number): d3.Selection<SVGGElement, D, null, undefined> {
  return animate(axis, axis.select('*').empty() ? 0 : duration, d3.easeCubic)
}

/**
 * 每次重畫要用多長的動畫：資料或樣式改變時照設定；只是改大小就直接到位，
 * 不然拖動視窗時長條、折線會慢半拍。進場動畫還沒跑完就改大小（autoResize 第一次量到寬度）時，用剩下的時間跑完
 * @internal
 */
export function createMotion(): (width: number, height: number, duration: number) => number {
  let size = ''
  let until = 0
  return (width, height, duration) => {
    const now = Date.now()
    const next = `${width}x${height}`
    const ms = prefersReducedMotion() ? 0 : size && next !== size ? Math.max(0, until - now) : duration
    size = next
    until = now + ms
    return ms
  }
}
