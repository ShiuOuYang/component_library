import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, shallowRef } from 'vue'
import ChptChartFrame from '@/components/library/charts/ChptChartFrame.vue'
import HorizontalBarChart from '@/components/library/charts/HorizontalBarChart.vue'
import PieChart from '@/components/library/charts/PieChart.vue'
import { mountSample } from './mountSample'

/**
 * 用方向鍵停在圖的某一項上時資料更新了：那一項還在，焦點就還在它身上；不見了，方向鍵、Tab 從它的位置接著走。
 * 以前：SVG 畫的（長條、節點）不見了焦點就掉到頁面最上面；停在整張圖上的，方向鍵回到第一個。
 */

const NAMES = ['a', 'b', 'c', 'd']
const at = (name: string) => NAMES.indexOf(name)
/** 前面的比較大：依數值排序的圖，先後跟名稱一樣 */
const value = (name: string) => 50 - 10 * at(name)
const samples = (name: string) => [10, 11, 9, 12, 10, 11, 9, 10].map((v) => v + at(name))
const day = (d: number) => `2026-03-0${d}`

/** 用這幾個名稱組出一張圖的資料 */
const CHARTS: Record<string, (names: string[]) => Record<string, unknown>> = {
  BulletChart: (n) => ({ items: n.map((label) => ({ label, value: 50, target: 60, max: 100 })) }),
  BumpChart: (n) => ({ periods: ['1', '2'], series: n.map((name) => ({ name, values: [value(name), value(name)] })) }),
  CapabilitySummaryChart: (n) => ({ characteristics: n.map((id) => ({ id, label: id, lsl: 0, usl: 30, values: samples(id) })) }),
  CorrelationMatrix: (n) => ({ fields: n.map((key) => ({ key, label: key })), data: samples('a').map((v, i) => ({ a: v, b: v + i, c: 10 - v, d: i })) }),
  DumbbellChart: (n) => ({ data: n.map((label) => ({ label, before: 10, after: 5 })) }),
  EnterpriseHeatmap: (n) => ({ data: n.map((x) => ({ x, y: 'P', value: value(x) })), animationDuration: 300 }),
  EnterprisePareto: (n) => ({ data: n.map((category) => ({ category, value: value(category) })), animationDuration: 300 }),
  GanttChart: (n) => ({ data: n.map((id) => ({ id, row: 'M', name: id, start: day(2 + at(id)), end: day(3 + at(id)) })) }),
  HorizontalBarChart: (n) => ({ data: n.map((label) => ({ label, value: value(label) })) }),
  LineBalanceChart: (n) => ({ stations: [{ id: 's', name: 'S' }], elements: n.map((id) => ({ id, name: id, station: 's', time: 10 })), takt: 45 }),
  NetworkGraph: (n) => ({ nodes: n.map((id) => ({ id, label: id })), links: [] }),
  PieChart: (n) => ({ data: n.map((label) => ({ label, value: value(label) })) }),
  RidgelineChart: (n) => ({ series: n.map((name) => ({ name, values: samples(name) })) }),
  SankeyChart: (n) => ({ nodes: [{ id: 'X', label: 'X' }, ...n.map((id) => ({ id, label: id }))], links: n.map((id) => ({ source: 'X', target: id, value: 10 })) }),
  SunburstChart: (n) => ({ data: { name: 'X', children: n.map((name) => ({ name, value: value(name) })) } }),
  TreemapChart: (n) => ({ data: { name: 'X', children: n.map((name) => ({ name, value: value(name) })) } }),
  UpSetChart: (n) => ({ items: n.flatMap((s) => Array.from({ length: 5 - at(s) }, (_, i) => ({ id: s + i, sets: [s] }))) }),
  YieldFunnel: (n) => ({ steps: n.map((label) => ({ label, count: 100 - at(label) })) }),
}

let wrapper: VueWrapper | undefined
afterEach(() => {
  wrapper?.unmount()
  wrapper = undefined
  document.body.innerHTML = ''
})

async function settled(): Promise<void> {
  await flushPromises()
  for (let i = 0; i < 4; i++) await nextTick()
}
async function press(key: string): Promise<void> {
  document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  await settled()
}
/** 停在哪一項上（相關矩陣是「b 與 c」的 c）；停在整張圖上是「圖」 */
function where(): string {
  const el = document.activeElement
  if (!el || el === document.body) return ''
  if (!el.matches('[tabindex="0"]')) return '圖'
  const words = (el.getAttribute('aria-label') ?? '').split(/[：（(,，]/)[0].match(/\b[a-d]\b/g)
  return words?.[words.length - 1] ?? el.outerHTML.slice(0, 80)
}
/** 畫出 a、b、c、d，用鍵盤停在 c 上 */
async function stopAtC(name: string, more: Record<string, unknown> = {}): Promise<(names: string) => Promise<void>> {
  const make = CHARTS[name]
  wrapper = await mountSample(name, { ...make(NAMES), ...more })
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  const items = () => [...wrapper!.element.querySelectorAll<HTMLElement>('[tabindex="0"], [tabindex="-1"]')]
  if (name === 'GanttChart') {
    // 只有停駐點帶 tabindex
    wrapper.element.querySelector<HTMLElement>('.gantt-task[tabindex="0"]')!.focus()
    for (const key of ['ArrowRight', 'ArrowRight']) await press(key)
  } else {
    const c = items().find((el) => /^(b 與 )?c\b/.test(el.getAttribute('aria-label') ?? ''))
    c!.focus()
  }
  await settled()
  expect(where()).toBe('c')
  return async (names) => {
    await wrapper!.setProps(make(names.split('')))
    await settled()
  }
}

describe.each(Object.keys(CHARTS))('%s', (name) => {
  it('前面少了一項：焦點還在同一個元素上，方向鍵從它走', async () => {
    const update = await stopAtC(name)
    const el = document.activeElement
    await update('bcd')
    expect(document.activeElement).toBe(el)
    expect(where()).toBe('c')
  })

  it('停著的那一項不見了：停在圖上，往後是補上它位置的，往前是它前面的', async () => {
    let update = await stopAtC(name)
    await update('abd')
    expect(where()).toBe('圖')
    await press('ArrowDown')
    expect(where()).toBe('d')
    wrapper!.unmount()

    update = await stopAtC(name)
    await update('abd')
    await press('ArrowUp')
    // 甘特圖只有停駐點停得住：先到補上來的那一個
    expect(where()).toBe(name === 'GanttChart' ? 'd' : 'b')
  })

  it('停著的那一項不見了：Tab 也從那裡接著走', async () => {
    const update = await stopAtC(name)
    await update('abd')
    await press('Tab')
    expect(where()).toBe('d')
  })
})

it.each([['PieChart', PieChart], ['HorizontalBarChart', HorizontalBarChart]])('%s 放在 ChptChartFrame 裡、一頁有好幾張：也只在這一張裡接著走', async (name, chart) => {
  const names = shallowRef(NAMES)
  const frame = (list: string[]) => h(ChptChartFrame, { title: '不良' }, { default: () => h(chart as typeof PieChart, CHARTS[name](list) as never) })
  wrapper = mount({ render: () => h('div', [frame(NAMES), h('section', { id: 'mine' }, [frame(names.value)]), frame(NAMES)]) }, { attachTo: document.body })
  await settled()
  const mine = document.getElementById('mine')!
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  // 停在最後一項：不見了以後，往後沒有了，不會走到下一張圖
  for (const [key, keep, on, to] of [['ArrowDown', 'abd', 'c', 'd'], ['ArrowUp', 'abd', 'c', 'b'], ['ArrowDown', 'abc', 'd', 'c']]) {
    names.value = NAMES
    await settled()
    ;[...mine.querySelectorAll<HTMLElement>('[tabindex]')].find((el) => el.getAttribute('aria-label')?.startsWith(on))!.focus()
    await settled()
    names.value = keep.split('')
    await settled()
    expect(where()).toBe('圖')
    await press(key)
    expect([where(), mine.contains(document.activeElement)]).toEqual([to, true])
  }
})

describe('按 Esc 收起提示框之後', () => {
  it.each(['PieChart', 'HorizontalBarChart'])('%s：方向鍵從有焦點的那一項走，不回到第一個；Enter 按得到它', async (name) => {
    const onClick = vi.fn()
    await stopAtC(name, { [name === 'PieChart' ? 'onSliceClick' : 'onBarClick']: onClick })
    await press('Escape')
    await press('Enter')
    expect(onClick).toHaveBeenCalledOnce()
    await press('Escape')
    await press('ArrowDown')
    expect(where()).toBe('d')
  })
})
