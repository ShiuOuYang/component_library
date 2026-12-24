import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { CHART_SAMPLES } from './samples'

/**
 * 資料放在 ref 裡時，每讀一個欄位都要經過響應式代理。同一個值重複讀，資料一多就慢好幾倍：
 * 動線圖每比一對路段就把所有的站重看一次，60 站、50 條路線要六秒多。
 * 用計數的，不看時間，慢的電腦也不會誤判
 */
let layout: FakeLayout
beforeEach(() => {
  layout = installFakeLayout()
  layout.setBody(400)
})
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

/** 記下每個物件的每個欄位讀了幾次（陣列的長度也算） */
function spy() {
  const counts = new Map<object, Map<string, number>>()
  const made = new WeakMap<object, unknown>()
  const wrap = <T>(value: T): T => {
    if (value === null || typeof value !== 'object') return value
    if (!made.has(value))
      made.set(
        value,
        new Proxy(value, {
          get(target, key, self) {
            const v = Reflect.get(target, key, self)
            if (typeof key === 'string' && !key.startsWith('__v') && typeof v !== 'function') {
              if (!counts.has(target)) counts.set(target, new Map())
              const of = counts.get(target)!
              of.set(key, (of.get(key) ?? 0) + 1)
            }
            return wrap(v)
          },
        }),
      )
    return made.get(value) as T
  }
  const all = () => [...counts.values()].flatMap((of) => [...of.values()])
  return { wrap, perValue: () => all().reduce((a, b) => a + b, 0) / all().length }
}

const noise = (i: number) => Math.abs((Math.sin(i * 12.9898) * 43758.5453) % 1)
const list = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i))
const KEYS = ['a', 'b', 'c', 'd', 'e', 'f']
const row = (i: number) => Object.fromEntries(KEYS.map((k, j) => [k, noise(i * 7 + j)]))

/** 平均每個值最多讀幾次。沒有先整理過時：散佈圖 10 次、相關矩陣 8 次、動線圖 5507 次（資料越多讀越多次） */
const CASES: [name: string, most: number, props: Record<string, unknown>][] = [
  ['ScatterChart', 3, { data: list(400, (i) => ({ x: noise(i), y: noise(i + 9), category: KEYS[i % 3] })), regression: 'category' }],
  ['HexbinChart', 3, { data: list(400, (i) => ({ x: noise(i), y: noise(i + 9) })) }],
  ['TimeSeriesChart', 4, { series: list(3, (s) => ({ name: KEYS[s], data: list(200, (i) => ({ x: i, y: noise(i + s) })) })) }],
  ['CorrelationMatrix', 3, { data: list(300, row), fields: KEYS.map((key) => ({ key, label: key })) }],
  ['ParallelCoordinatesChart', 8, { data: list(300, row), axes: KEYS.map((key) => ({ key, label: key })) }],
  ['SpaghettiDiagram', 10, { stations: list(30, (i) => ({ id: `s${i}`, label: `站 ${i}`, x: (i % 6) * 10, y: Math.floor(i / 6) * 10 })), routes: list(20, (r) => ({ id: `r${r}`, label: `路線 ${r}`, stops: list(8, (i) => `s${Math.floor(noise(r * 8 + i) * 30)}`), count: 2 })) }],
]

it.each(CASES)('%s：平均每個值最多讀 %i 次', async (name, most, props) => {
  const { component } = CHART_SAMPLES.find((s) => s.name === name)!
  const { wrap, perValue } = spy()
  const wrapper = mount(component, { props: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, wrap(v)])), attachTo: document.body })
  await flushPromises()
  await layout.frames(3)
  expect(perValue()).toBeLessThanOrEqual(most)
  wrapper.unmount()
})
