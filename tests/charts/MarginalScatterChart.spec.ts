import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import MarginalScatterChart from '@/components/library/charts/MarginalScatterChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { mouse, pointer } from './plotMouse'

// x = 0～19，y ≈ 2x + 小擾動；偶數 L1、奇數 L2
const data = Array.from({ length: 20 }, (_, i) => ({ id: `P${i + 1}`, x: i, y: 2 * i + ((i * 7) % 5) - 2, line: i % 2 ? 'L2' : 'L1' }))

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

function mountIt(props: Record<string, unknown> = {}) {
  const ev: Record<string, unknown[]> = {}
  const push = (n: string) => (v: unknown) => (ev[n] ??= []).push(v)
  const w = mount(MarginalScatterChart, {
    attachTo: document.body,
    props: {
      data,
      labelField: 'id',
      width: 640,
      height: 480,
      bins: 10,
      ...props,
      onPointHover: push('hover'),
      onPointClick: push('click'),
      onGroupClick: push('group'),
      'onUpdate:selected': push('selected'),
      'onUpdate:brush': push('brush'),
    },
  })
  mounted.push(w)
  return { w, ev }
}
const pos = (w: VueWrapper, i: number) => {
  const c = w.find(`[data-point="${i}"]`)
  return [Number(c.attributes('cx')), Number(c.attributes('cy'))] as const
}
/** 滑過用滑鼠事件，按下、拖曳用指標事件 */
async function fire(target: Element | Window, type: string, x: number, y: number) {
  if (type.startsWith('pointer')) pointer(target, type, x, y)
  else mouse(target, type, x, y)
  await nextTick()
}

describe('MarginalScatterChart', () => {
  it('散佈點、迴歸線、兩側直方圖、相關係數', () => {
    const { w } = mountIt({ title: '溫度與厚度', xLabel: '溫度', yLabel: '厚度', xUnit: '°C' })
    expect(w.findAll('[data-point]')).toHaveLength(20)
    expect(w.find('[data-regression]').exists()).toBe(true)
    expect(w.findAll('[data-bin^="x-"]')).toHaveLength(10)
    expect(w.findAll('[data-bin^="y-"]')).toHaveLength(10)
    expect(w.find('[data-r]').text()).toMatch(/^r = 0\.9\d（p < 0\.001，n 20）$/)
    expect(w.find('[data-x-label]').text()).toBe('溫度（°C）')
    expect(w.find('[data-y-label]').text()).toBe('厚度')
    expect(w.find('svg').attributes('aria-label')).toMatch(/^溫度與厚度：20 點，r = 0\.9\d/)
    expect(w.find('table').text()).toContain('溫度')
    expect(mountIt({ showRegression: false }).w.find('[data-regression]').exists()).toBe(false)
  })

  it('滑過靠近的點顯示提示；點擊選取、再點取消', async () => {
    const { w, ev } = mountIt({ xUnit: '°C' })
    const [x, y] = pos(w, 5)
    const hit = w.find('[data-hit]').element
    await fire(hit, 'mousemove', x + 3, y + 2)
    expect((ev.hover[0] as { label: string }).label).toBe('P6')
    expect(w.find('[data-tooltip]').text()).toContain('5 °C')
    expect(w.find('[data-point="5"]').attributes('r')).toBe('5.5')
    await fire(hit, 'pointerdown', x, y)
    await fire(window, 'pointerup', x, y)
    expect(ev.selected).toEqual([5])
    expect(w.find('[data-selected-text]').text()).toContain('已選 P6：X 5 °C')
    await fire(hit, 'pointerdown', x, y)
    await fire(window, 'pointerup', x, y)
    expect(ev.selected).toEqual([5, null])
  })

  it('拖曳框選：直方圖標出框選的點、標題列寫出統計；點空白處清除', async () => {
    const { w, ev } = mountIt()
    const [x0, y0] = pos(w, 2)
    const [x1, y1] = pos(w, 7)
    const hit = w.find('[data-hit]').element
    await fire(hit, 'pointerdown', x0 - 4, y0 + 4)
    await fire(window, 'pointermove', x1 + 4, y1 - 4)
    expect(w.find('[data-brush]').exists()).toBe(true)
    await fire(window, 'pointerup', x1 + 4, y1 - 4)
    const b = ev.brush[0] as { x: [number, number]; y: [number, number] }
    expect(b.x[0]).toBeLessThan(2)
    expect(b.x[1]).toBeGreaterThan(7)
    // P4（y = 5）低於框的下緣，不在範圍內
    expect(w.findAll('[data-in-brush]').map((c) => c.attributes('data-point'))).toEqual(['2', '4', '5', '6', '7'])
    expect(w.find('[data-brush-text]').text()).toMatch(/^框選 5 點（25%）：X 平均 4\.8、Y 平均 10\.2、r = 0\.\d\d/)
    expect(w.findAll('[data-bin-selected]').length).toBeGreaterThan(0)
    // 點空白處（離點很遠）清除框選
    await fire(hit, 'pointerdown', x1 + 200, y0)
    await fire(window, 'pointerup', x1 + 200, y0)
    expect(ev.brush[1]).toBeNull()
    expect(w.find('[data-brush]').exists()).toBe(false)
  })

  it('滑過直方圖一箱強調那一箱的點；點一下設成框選範圍', async () => {
    const { w, ev } = mountIt()
    await w.find('[data-bin="x-0"]').trigger('mouseenter')
    expect(w.find('[data-tooltip]').text()).toMatch(/^X 0～2：2 點/)
    expect(w.find('[data-point="0"]').attributes('fill-opacity')).toBe('0.85')
    expect(w.find('[data-point="10"]').attributes('fill-opacity')).toBe('0.15')
    await w.find('[data-bin="x-0"]').trigger('click')
    const bx = (ev.brush[0] as { x: number[] }).x
    expect(bx[0]).toBe(0)
    expect(bx[1]).toBeCloseTo(2, 6)
    expect(bx[1]).toBeLessThan(2)
    expect(w.findAll('[data-in-brush]')).toHaveLength(2)
    await w.find('[data-bin="x-0"]').trigger('mouseleave')
    await w.find('[data-clear-brush]').trigger('click')
    expect(ev.brush[1]).toBeNull()
  })

  it('分組圖例強調一組', async () => {
    const { w, ev } = mountIt({ groupField: 'line' })
    await w.find('[data-legend="L2"]').trigger('click')
    expect(ev.group).toEqual(['L2'])
    expect(w.find('[data-point="0"]').attributes('fill-opacity')).toBe('0.15')
    expect(w.find('[data-point="1"]').attributes('fill-opacity')).toBe('0.85')
  })

  it('鍵盤：左右依 X、上下依 Y、Enter 選取、Esc 分層', async () => {
    const { w, ev } = mountIt({ brush: { x: [0, 5], y: [-10, 100] } })
    const svg = w.find('svg')
    await svg.trigger('keydown', { key: 'Home' })
    expect((ev.hover[0] as { label: string }).label).toBe('P1')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect((ev.hover[1] as { label: string }).label).toBe('P2')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(ev.selected).toEqual([1])
    await svg.trigger('keydown', { key: 'ArrowUp' })
    expect((ev.hover[2] as { label: string }).label).not.toBe('P2')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.hover[ev.hover.length - 1]).toBeNull()
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.brush).toEqual([null])
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.selected[1]).toBeNull()
    expect(w.find('p[aria-live]').text()).toBe('已清除')
  })

  it('expose、空資料、英文', () => {
    const { w } = mountIt({ brush: { x: [0, 3], y: [-10, 100] } })
    const vm = w.vm as unknown as { points: () => unknown[]; stats: () => { n: number; r: number }; brushed: () => unknown[] }
    expect(vm.points()).toHaveLength(20)
    expect(vm.stats().r).toBeGreaterThan(0.9)
    expect(vm.brushed()).toHaveLength(4)
    expect(mountIt({ data: [] }).w.text()).toContain('沒有資料')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(MarginalScatterChart, { data, xUnit: 'mm' })) }, { attachTo: document.body })
    mounted.push(en)
    expect(en.find('[data-r]').text()).toMatch(/^r = 0\.9\d \(p < 0\.001, n 20\)$/)
    expect(en.find('[data-x-label]').text()).toBe('X (mm)')
  })
})
