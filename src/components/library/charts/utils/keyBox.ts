/**
 * 用鍵盤框選（內部用）：Shift 加方向鍵，框往那個方向撐大；馬上往回按就縮回來。
 *
 * 換了方向，前一個方向就定下來：先往右、再上、再左、再下，繞一圈四邊都框得到，
 * 不用從框的角落開始 —— 散佈的點，角落上通常沒有點可以停。
 *
 * inward：反過來，從整塊開始，按哪個方向就只留那一側（格子裡沒有「目前的點」可以當起點時）
 */
type Span = [number, number]

/** 框的範圍（像素）：x 左到右、y 上到下 */
export interface KeyBox {
  x: Span
  y: Span
}

/** 同一條軸上連續按的這一輪：從哪個範圍開始、移了幾步（往右、往下為正） */
export interface KeyRun {
  axis: 'x' | 'y'
  from: Span
  steps: number
}

const ARROWS: Record<string, { axis: 'x' | 'y'; dir: 1 | -1 }> = {
  ArrowLeft: { axis: 'x', dir: -1 },
  ArrowRight: { axis: 'x', dir: 1 },
  ArrowUp: { axis: 'y', dir: -1 },
  ArrowDown: { axis: 'y', dir: 1 },
}
export const isArrow = (key: string): boolean => key in ARROWS

/** 每按一次移多少（像素）：短邊的二十分之一，兩個方向一樣 */
export const boxStep = (width: number, height: number): number => Math.max(4, Math.min(width, height) / 20)

/** 剛開始的框：以這一點為中心、半徑 r，不超出繪圖區 */
export const boxAround = (x: number, y: number, r: number, size: { x: number; y: number }): KeyBox => ({
  x: [Math.max(0, x - r), Math.min(size.x, x + r)],
  y: [Math.max(0, y - r), Math.min(size.y, y + r)],
})

/** 差不到半個像素就算同一個範圍（換算成資料再換回來會有誤差） */
const same = (a: Span, b: Span): boolean => Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - b[1]) < 0.5

function spanOf({ from: [a, b], steps }: KeyRun, step: number, size: number, inward: boolean): Span {
  const by = steps * step
  // 原本就超出畫面的（放大之後）不會被拉回來
  if (!inward) return steps > 0 ? [a, Math.max(b, Math.min(size, b + by))] : [Math.min(a, Math.max(0, a + by)), b]
  // 至少留一步寬，不會縮到什麼都沒有
  return steps > 0 ? [Math.max(a, Math.min(b - step, a + by)), b] : [a, Math.min(b, Math.max(a + step, b + by))]
}

/**
 * 按一次方向鍵之後的框。
 * @param box  目前的框（像素，左上角為 0）
 * @param run  上一次傳回來的 run；框在別的地方改過（拖曳、v-model、換大小）時會自動重新開始
 * @param size 繪圖區的寬、高
 */
export function stretchBox(box: KeyBox, run: KeyRun | null, key: string, size: { x: number; y: number }, step: number, inward = false): { box: KeyBox; run: KeyRun } {
  const { axis, dir } = ARROWS[key]
  const now = box[axis]
  const going = run?.axis === axis && same(spanOf(run, step, size[axis], inward), now) ? run : { axis, from: now, steps: 0 }
  const next = { ...going, steps: going.steps + dir }
  const span = spanOf(next, step, size[axis], inward)
  // 到底了就不再累計：往回按時馬上有反應
  return same(span, now) ? { box, run: going } : { box: { ...box, [axis]: span }, run: next }
}

/** 滑鼠真的動了：圖的下面多出一行字時，Chrome 會替停在原地的滑鼠補送一個 mousemove */
export const mouseMoved = (e: MouseEvent): boolean => e.movementX !== 0 || e.movementY !== 0
