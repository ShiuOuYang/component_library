import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { MANY_DOTS } from '@/components/library/charts/utils/thin'
import { centre, cursor, forgetLook, look, reduceMotion, tips } from './hoverSpots'
import { pointerDrag } from './plotMouse'
import { CHART_SAMPLES } from './samples'

/**
 * 點超過 MANY_DOTS 個時，同色的合成一條路徑，圖上沒有一點一個元素：
 * 滑過、點選改用位置找，結果要跟原本一樣。
 * 每張圖都放一筆離得很遠的，畫在最邊邊，找得到它畫在哪裡
 */
const N = MANY_DOTS + 100
/** 看起來像亂數、每次都一樣：-1～1 */
const noise = (i: number) => (Math.sin(i * 12.9898) * 43758.5453) % 1
const rows = <T>(make: (i: number) => T, last: T): T[] => [...Array.from({ length: N }, (_, i) => make(i)), last]
const START = Date.UTC(2026, 2, 2)

interface Case {
  props: Record<string, unknown>
  /** 那一筆畫在最右邊還是最上面 */
  side?: 'right' | 'top'
  /** 提示框、事件內容裡認得出是那一筆 */
  is?: string
  event?: string
}
const CASES: Record<string, Case> = {
  BlandAltmanChart: { props: { data: rows((i) => ({ id: `S${i}`, a: 50 + noise(i), b: 50 + noise(i + 7) }), { id: 'X', a: 90, b: 90 }), aField: 'a', bField: 'b', labelField: 'id' } },
  TernaryChart: { props: { data: rows((i) => ({ id: `S${i}`, a: 2 + noise(i), b: 4 + noise(i + 7), c: 4 }), { id: 'X', a: 1, b: 0, c: 0 }), aField: 'a', bField: 'b', cField: 'c', labelField: 'id' }, side: 'top' },
  MarginalScatterChart: { props: { data: rows((i) => ({ id: `S${i}`, x: noise(i), y: noise(i + 7) }), { id: 'X', x: 9, y: 0 }), labelField: 'id' } },
  ScatterMatrixChart: { props: { data: rows((i) => ({ label: `S${i}`, a: noise(i), b: noise(i + 7), c: noise(i + 13) }), { label: 'X', a: 9, b: 0, c: 0 }), fields: ['a', 'b', 'c'].map((key) => ({ key, label: key })) }, event: 'point-hover' },
  EventDropChart: { props: { data: rows((i) => ({ m: `M${i % 3}`, at: START + i * 60_000, k: 'ABC'[i % 3], id: `S${i}` }), { m: 'M1', at: START + N * 90_000, k: 'B', id: 'X' }), categoryField: 'm', timeField: 'at', typeField: 'k', labelField: 'id' }, event: 'event-click' },
  ProbabilityPlot: { props: { series: [{ name: '壽命', values: rows((i) => 50 + noise(i), 90) }] }, is: '90' },
  BeeswarmChart: { props: { data: rows((i) => ({ label: `S${i}`, value: 50 + noise(i), group: 'AB'[i % 2] }), { label: 'X', value: 90, group: 'B' }) } },
}

let wrapper: VueWrapper | null = null
beforeEach(reduceMotion)
afterEach(() => {
  forgetLook()
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})
async function show(name: string, extra: Record<string, unknown> = {}) {
  const { component } = CHART_SAMPLES.find((s) => s.name === name)!
  wrapper = mount(component, { props: { ...CASES[name].props, ...extra }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

/** 合成路徑上最邊邊的那一點：在畫面的位置，與收得到滑鼠的元素 */
function outermost(name: string, el: Element, side: 'right' | 'top' = 'right'): { target: Element; at: [number, number] } {
  const all = [...el.querySelectorAll('path[data-dots]')]
  // 散佈圖矩陣只看第一格（橫軸是 a），其他格的橫軸是別的欄位
  const paths = name === 'ScatterMatrixChart' ? all.filter((p) => p.parentElement === all[0].parentElement) : all
  const dots = paths.flatMap((path) => {
    const [dx, dy] = centre(path)
    return [...path.getAttribute('d')!.matchAll(/M([-\d.]+),([-\d.]+)h0/g)].map(([, x, y]) => ({ path, at: [Number(x) + dx, Number(y) + dy] as [number, number] }))
  })
  const { path, at } = dots.reduce((a, b) => ((side === 'right' ? b.at[0] > a.at[0] : b.at[1] < a.at[1]) ? b : a))
  // 收滑鼠的：整塊繪圖區，或散佈圖矩陣那一格的底
  let cell: Element | null = path
  while (cell && !cell.querySelector('[data-hit], [data-cell-bg]')) cell = cell.parentElement
  return { target: cell!.querySelector('[data-hit], [data-cell-bg]')!, at }
}

describe('點很多時合成路徑', () => {
  it.each(Object.keys(CASES))('%s：沒有一點一個元素，滑過、點選還是那一點', async (name) => {
    const { side, is = 'X', event = 'point-click' } = CASES[name]
    const w = await show(name)
    const el = w.element as Element
    expect(el.querySelectorAll('path[data-dots]').length).toBeGreaterThan(0)
    expect(el.querySelectorAll('circle, [data-point], [data-event]').length).toBeLessThan(60)

    const before = look(el)
    const moveTo = cursor()
    const { target, at } = outermost(name, el, side)
    await moveTo(target, at)
    expect(tips(el)[0]?.textContent).toContain(is)
    // 滑過的那一點另外畫在上面，合成的路徑不動
    expect(el.querySelectorAll('circle').length).toBeGreaterThan(0)

    await pointerDrag(target, at, at)
    const payload = JSON.stringify(w.emitted(event)!.at(-1))
    expect(payload).toMatch(is === 'X' ? new RegExp(`"X"|"index":${N}\\b`) : /"value":90\b/)
    // 再點一下取消選取
    await pointerDrag(target, at, at)
    await moveTo(document.body, [0, 0])
    expect(tips(el)).toEqual([])
    expect(look(el)).toBe(before)
  })

  it.each(Object.keys(CASES))('%s：鍵盤也走得到', async (name) => {
    const w = await show(name)
    const focus = w.element.querySelector('[tabindex="0"]') as HTMLElement
    focus.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    focus.focus()
    for (const key of ['ArrowRight', 'ArrowRight']) document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await flushPromises()
    expect(tips(w.element as Element).length).toBeGreaterThan(0)
  })
})
