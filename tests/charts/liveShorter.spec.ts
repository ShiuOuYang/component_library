import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { AT, EXTRA, oneOfEach } from './hoverSpots'
import { NAMES } from './liveData'
import { mountSample } from './mountSample'
import { hoverOn } from './plotMouse'
import { CHART_SAMPLES } from './samples'

/** 看板更新後資料變短（換班、換批），游標正停在最後面那幾筆 */

let w: VueWrapper
afterEach(() => {
  w.unmount()
  document.body.innerHTML = ''
})

const isRow = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype
const isList = (v: unknown): v is unknown[] => Array.isArray(v) && v.length > 0 && v.every((x) => isRow(x) || typeof x === 'number' || (Array.isArray(x) && x.every((y) => typeof y === 'number')))
/** 每一組資料只留前面 n 筆；一組一組給的，組數不變 */
function first(v: unknown, n: number): unknown {
  if (isRow(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'children' || k === 'data' ? first(x, n) : x]))
  if (!isList(v)) return v
  return v.some((x) => isRow(x) && Array.isArray(x.data)) ? v.map((x) => first(x, n)) : v.map((x) => first(x, n)).slice(0, n)
}

describe('游標停在最後面時資料變短：不出錯，也沒有寫著不存在的那一筆', () => {
  it.each(NAMES)('%s', async (name) => {
    const { props } = CHART_SAMPLES.find((c) => c.name === name)!
    w = await mountSample(name, EXTRA[name])
    const el = w.element as HTMLElement
    const check = async () => {
      for (const n of [2, 1, 0, Infinity]) {
        await w.setProps(Object.fromEntries(Object.entries(props).map(([k, v]) => [k, first(v, n)])))
        await flushPromises()
        expect.soft(el.textContent).not.toMatch(/NaN|undefined/)
        for (const s of el.querySelectorAll('[role="slider"]')) {
          const at = (key: string) => Number(s.getAttribute(`aria-value${key}`))
          expect.soft(at('now'), `剩 ${n} 筆時滑桿的值`).toBeLessThanOrEqual(at('max'))
        }
      }
    }
    // 每一種圖形的最後一個，和整張圖的最右邊
    const spots: [Element, number, number][] = oneOfEach(el, (list) => list.slice(-1)).map((s) => [s.target, ...s.at])
    if (AT[name]) spots.push(AT[name](el))
    for (const e of el.querySelectorAll('[data-hit], [data-overlay], svg')) spots.push([e, 10_000, 60])
    for (const [e, x, y] of spots) {
      if (!e.isConnected) continue
      await hoverOn(e, x, y)
      await check()
    }
    for (const stop of el.querySelectorAll<HTMLElement>('[tabindex="0"]')) {
      if (!stop.isConnected) continue
      stop.focus()
      stop.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }))
      await flushPromises()
      await check()
      stop.blur()
    }
  })
})
