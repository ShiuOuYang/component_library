import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import * as lib from '@/components/library'
import { dragOn, pointerDrag } from './plotMouse'

/** 看板放大看著一段時更新：看的範圍不變；那一段沒有資料了也不會是一張空的圖 */

let w: VueWrapper
afterEach(() => {
  w.unmount()
  document.body.innerHTML = ''
})

const HOUR = 3_600_000
const T0 = new Date(2026, 2, 2).getTime()
const at = (i: number) => T0 + i * HOUR
/** 從第 from 個小時起的 12 筆 */
const hours = (from: number) => Array.from({ length: 12 }, (_, i) => from + i)

const wheel = (selector: string, init: WheelEventInit) => {
  w.find(selector).element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, ctrlKey: true, deltaY: -500, ...init }))
}
const drag = (selector: string, from: number, to: number) => dragOn(w.find(selector).element, [from, 40], [to, 90])
const bars = (from: number) => ({ type: 'bar', yAxis: 'left', name: '產量', data: hours(from).map((t) => ({ t, v: 10 })), xValue: (d: { t: number }) => d.t, yValue: (d: { v: number }) => d.v })

interface Zoomable {
  /** 從第 from 個小時起的資料 */
  props: (from: number) => Record<string, unknown>
  empty: Record<string, unknown>
  zoom: () => unknown
  /** 繪圖區裡的圖形 */
  marks: string
  /** 自己回到全覽時送出的事件；不回到全覽、移到最近一端的沒有 */
  reset?: string
}
const CHARTS: Record<string, Zoomable> = {
  GanttChart: {
    props: (from) => ({ data: hours(from).map((i) => ({ id: `t${i}`, row: 'M1', name: `T${i}`, start: at(i), end: at(i + 1) })), width: 800, height: 240 }),
    empty: { data: [] },
    zoom: () => wheel('svg.gantt-plot', { clientX: 400, clientY: 20 }),
    marks: '.gantt-task',
    reset: 'zoom-reset',
  },
  StateTimeline: {
    props: (from) => ({ data: hours(from).map((i) => ({ machine: 'M1', state: i % 2 ? 'run' : 'down', start: at(i), end: at(i + 1) })), endField: 'end', width: 800 }),
    empty: { data: [] },
    zoom: () => wheel('svg', { clientX: 400, clientY: 48 }),
    marks: '.stl-run',
  },
  TimeSeriesChart: {
    props: (from) => ({ series: [{ name: '產量', data: hours(from).map((i) => ({ x: at(i), y: 10 + (i % 2) })) }], width: 800, height: 240, showPoints: 'always' }),
    empty: { series: [] },
    zoom: () => pointerDrag(w.find('[data-overlay]').element, [200, 40], [500, 90]),
    marks: 'circle',
    reset: 'zoom-change',
  },
  DualAxisComboChart: {
    props: (from) => ({ layers: [bars(from)], xScaleType: 'linear', width: 800, height: 240, animationDuration: 0 }),
    empty: { layers: [] },
    zoom: () => drag('.brush-layer .overlay', 200, 500),
    marks: 'rect[class*="bar"]',
    reset: 'zoom-reset',
  },
  FacetedChart: {
    props: (from) => ({ facets: [{ id: 'a', title: '產量', layers: [bars(from)] }], xScaleType: 'linear', width: 800, totalHeight: 300, animationDuration: 0 }),
    empty: { facets: [] },
    zoom: () => drag('.brush-layer .overlay', 200, 500),
    marks: 'rect[class*="bar"]',
    reset: 'zoom-reset',
  },
  EnterpriseHeatmap: {
    props: (from) => ({ data: hours(from).flatMap((i) => ['P1', 'P2'].map((y) => ({ x: `W${String(i).padStart(3, '0')}`, y, value: i }))), valueDomain: [0, 200], width: 800, height: 240, animationDuration: 0 }),
    empty: { data: [] },
    zoom: () => drag('.brush-layer .overlay', 200, 500),
    marks: '.heatmap-cell',
  },
}

/** 座標軸上的字和位置 */
const ticks = () =>
  [...w.element.querySelectorAll('svg text')].map((t) => {
    const [x] = /translate\(([-\d.]+)/.exec(t.closest('[transform]')?.getAttribute('transform') ?? '')?.slice(1) ?? ['0']
    return `${t.textContent!.trim()}@${Math.round(Number(x) + Number(t.getAttribute('x') ?? 0))}`
  })

describe.each(Object.keys(CHARTS))('%s', (name) => {
  const c = CHARTS[name]
  const set = async (props: Record<string, unknown>) => {
    await w.setProps(props)
    await flushPromises()
  }
  async function zoomed(): Promise<string[]> {
    w = mount((lib as unknown as Record<string, Component>)[name], { props: c.props(0), attachTo: document.body })
    await flushPromises()
    const full = ticks()
    await c.zoom()
    await flushPromises()
    expect(ticks(), '有放大').not.toEqual(full)
    return ticks()
  }

  /** 看得到的圖形：位置在圖的寬度裡 */
  const shown = () =>
    w.findAll(c.marks).filter((m) => {
      const box = m.element.hasAttribute('x') || m.element.hasAttribute('cx') ? m.element : m.element.querySelector('rect')!
      const x = Number(box.getAttribute('x') ?? box.getAttribute('cx'))
      return x >= 0 && x < 800
    }).length

  it('新的一筆進來、先清空再填回來：看的範圍不變', async () => {
    const seen = await zoomed()
    await set(c.props(1))
    expect(ticks(), '往前推一筆').toEqual(seen)
    await set(c.empty)
    await set(c.props(0))
    expect(ticks(), '先清空再填回來').toEqual(seen)
    expect(shown()).toBeGreaterThan(0)
  })

  it('換成完全不同的時段：不會是一張空的圖，回到全覽時通知外面', async () => {
    await zoomed()
    const before = c.reset ? (w.emitted(c.reset) ?? []).length : 0
    await set(c.props(100))
    await vi.waitFor(() => expect(shown()).toBeGreaterThan(0))
    if (c.reset) expect(w.emitted(c.reset)).toHaveLength(before + 1)
  })
})

describe('FacetedChart 的 v-model:zoom', () => {
  const { props } = CHARTS.FacetedChart
  it('同時換資料和 zoom：照新給的，不會回到全覽', async () => {
    w = mount(lib.FacetedChart as Component, { props: { ...props(0), zoom: [3, 6] }, attachTo: document.body })
    await flushPromises()
    await w.setProps({ ...props(100), zoom: [103, 106] })
    await flushPromises()
    expect(w.emitted('update:zoom')).toBeUndefined()
    await w.setProps(props(200))
    await flushPromises()
    expect(w.emitted('update:zoom')).toEqual([[null]])
    expect(w.emitted('zoom-reset')).toHaveLength(1)
  })
})

describe('StatusScatterMap（畫在 canvas 上，看送出的範圍）', () => {
  const props = (from: number) => ({ data: hours(from).map((i) => ({ id: `P${i}`, x: i, y: i - from, status: 'PASS' })), width: 500, height: 500 })
  type View = { xDomain: [number, number]; yDomain: [number, number] }
  const view = () => w.emitted('zoom-change')!.at(-1)![0] as View
  /** 橫軸上的刻度（畫面上看到的範圍） */
  const ticks = () => w.findAll('.ssm-x-axis .tick').map((g) => Number(g.text()))
  /** 原本看的那一塊都還看得到，也沒有多縮多少 */
  const covers = (was: View, note: string) => {
    const now = view()
    expect(ticks()[0], note).toBeGreaterThanOrEqual(now.xDomain[0] - 0.01)
    expect(ticks().at(-1), note).toBeLessThanOrEqual(now.xDomain[1] + 0.01)
    for (const axis of ['xDomain', 'yDomain'] as const) {
      const [a, b] = was[axis]
      const [c, d] = now[axis]
      expect(c, note).toBeLessThanOrEqual(a + 0.01)
      expect(d, note).toBeGreaterThanOrEqual(b - 0.01)
      expect(d - c, note).toBeLessThan((b - a) * 1.6)
    }
  }
  async function zoomedMap() {
    w = mount(lib.StatusScatterMap as Component, { props: props(0), attachTo: document.body })
    await flushPromises()
    wheel('.ssm-surface', { clientX: 220, clientY: 220 })
    await flushPromises()
    return view()
  }
  const set = async (p: Record<string, unknown>) => {
    await w.setProps(p)
    await flushPromises()
  }

  it('新的一筆進來、先清空再填回來、圖變窄再變回來：還是看那一塊，不會越縮越偏', async () => {
    const was = await zoomedMap()
    await set(props(1))
    covers(was, '往前推一筆')
    await set({ data: [] })
    await set(props(0))
    covers(was, '先清空再填回來')
    const seen = ticks().join()
    for (const width of [320, 500, 320, 500]) await set({ width })
    expect(ticks().join(), '圖變窄再變回來').toBe(seen)
    expect(view().xDomain[0]).toBeCloseTo(was.xDomain[0], 5)
    expect(view().xDomain[1]).toBeCloseTo(was.xDomain[1], 5)
    expect(w.emitted('zoom-reset')).toBeUndefined()
  })

  it('換成完全不同的資料：回到全覽', async () => {
    await zoomedMap()
    await set(props(100))
    expect(w.emitted('zoom-reset')).toHaveLength(1)
    expect(view().xDomain[0]).toBeGreaterThan(50)
  })
})
