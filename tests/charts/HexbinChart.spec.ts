import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import HexbinChart from '@/components/library/charts/HexbinChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

// 繪圖區 328 × 244（400 − 左 56 − 右 16；300 − 上 12 − 下 44），x、y 範圍 0～10
const DATA = [
  ...Array.from({ length: 5 }, (_, k) => ({ id: `a${k}`, x: 2, y: 2 })),
  { id: 'm', x: 5, y: 5 },
  { id: 'b0', x: 8, y: 8 },
  { id: 'b1', x: 8, y: 8 },
  { id: 'bad', x: null, y: 3 },
]
const px = (v: number) => (v / 10) * 328
const py = (v: number) => 244 - (v / 10) * 244

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(HexbinChart, { props: { data: DATA, width: 400, height: 300, xDomain: [0, 10], yDomain: [0, 10], ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()

function pointer(el: Element, type: string, x: number, y: number) {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y } })
  el.dispatchEvent(e)
}

describe('HexbinChart', () => {
  it('分格與點數、摘要、色階、資料表；略過缺值', () => {
    mountIt({ title: '錫膏' })
    const bins = w!.findAll('path[data-bin]')
    expect(bins).toHaveLength(3)
    expect(bins.map((b) => b.attributes('data-count'))).toEqual(['5', '2', '1'])
    expect(plot().attributes('tabindex')).toBe('0')
    expect(plot().attributes('aria-label')).toBe('錫膏：共 8 點分在 3 格，最密的一格在 x 2，y 2（5 點）。可用方向鍵移到相鄰的格子、Home 跳到最密的一格，Enter 選取')
    expect(w!.find('[data-legend]').text()).toContain('每格點數')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('td').map((c) => c.text()))
    expect(rows).toEqual([['2', '2', '5'], ['8', '8', '2'], ['5', '5', '1']])
    // 最密的格子顏色最深
    const op = (k: number) => Number(/fill-opacity: ([\d.]+)/.exec(bins[k].attributes('style')!)![1])
    expect(op(0)).toBeCloseTo(1)
    expect(op(2)).toBeLessThan(op(1))
  })

  it('滑過顯示點數、佔比與範圍，發 bin-hover；色階標出位置；滑到空白處清除', async () => {
    mountIt({ xLabel: '厚度', xUnit: 'µm' })
    const ov = w!.find('[data-overlay]').element
    pointer(ov, 'pointermove', px(2), py(2))
    await w!.vm.$nextTick()
    expect(tip().text()).toContain('5 點')
    expect(tip().text()).toContain('（佔 62.5%）')
    expect(w!.find('[data-tooltip-x]').text()).toBe('厚度：2 µm')
    expect(w!.find('[data-hover-bin]').exists()).toBe(true)
    expect(w!.find('[data-legend-marker]').exists()).toBe(true)
    const ev = w!.emitted('bin-hover')!.at(-1)![0] as { count: number; items: { id: string }[] }
    expect(ev.count).toBe(5)
    expect(ev.items.map((d) => d.id)).toEqual(['a0', 'a1', 'a2', 'a3', 'a4'])
    pointer(ov, 'pointermove', px(5), py(9))
    await w!.vm.$nextTick()
    expect(tip().exists()).toBe(false)
    expect(w!.emitted('bin-hover')!.at(-1)).toEqual([null])
  })

  it('點一格選取：外框、畫出格子裡的點、其他格變淡、bin-click 帶資料；再點取消；點空白取消', async () => {
    mountIt()
    const ov = w!.find('[data-overlay]').element
    pointer(ov, 'click', px(8), py(8))
    await w!.vm.$nextTick()
    const key = w!.emitted('update:selectedBin')!.at(-1)![0] as string
    expect(key).toBe(w!.findAll('path[data-bin]')[1].attributes('data-bin'))
    expect((w!.emitted('bin-click')!.at(-1)![0] as { items: { id: string }[] }).items.map((d) => d.id)).toEqual(['b0', 'b1'])
    expect(w!.find('[data-selected]').exists()).toBe(true)
    expect(w!.findAll('[data-selected-point]')).toHaveLength(2)
    expect(w!.find('[data-selected-text]').text()).toBe('已選取一格，2 點')
    expect(w!.findAll('path[data-bin]')[0].attributes('opacity')).toBe('0.35')
    expect((w!.vm as unknown as { selectedItems: () => unknown[] }).selectedItems()).toHaveLength(2)
    pointer(ov, 'click', px(8), py(8))
    await w!.vm.$nextTick()
    expect(w!.emitted('update:selectedBin')!.at(-1)).toEqual([null])
    pointer(ov, 'click', px(2), py(2))
    await w!.vm.$nextTick()
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selectedBin')!.at(-1)).toEqual([null])
    pointer(ov, 'click', px(2), py(2))
    pointer(ov, 'click', px(5), py(9))
    await w!.vm.$nextTick()
    expect(w!.emitted('update:selectedBin')!.at(-1)).toEqual([null])
  })

  it('鍵盤：Home 最密、方向鍵到那個方向最近的格子、Enter 選取、Esc 先關提示再取消選取', async () => {
    mountIt()
    await plot().trigger('keydown', { key: 'Home' })
    expect(live()).toBe('5 點，佔 62.5%；x 2；y 2')
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('1 點，佔 12.5%；x 5；y 5')
    await plot().trigger('keydown', { key: 'ArrowUp' })
    expect(live()).toBe('2 點，佔 25%；x 8；y 8')
    await plot().trigger('keydown', { key: 'ArrowUp' })
    expect(live()).toBe('2 點，佔 25%；x 8；y 8')
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('bin-click')).toHaveLength(1)
    expect(w!.find('[data-selected]').exists()).toBe(true)
    await plot().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
    expect(w!.find('[data-selected]').exists()).toBe(true)
    await plot().trigger('keydown', { key: 'Escape' })
    expect(w!.find('[data-selected]').exists()).toBe(false)
  })

  it('minCount、參考線、自訂色階、tooltip 插槽、空資料、英文語系', async () => {
    mountIt({ minCount: 2, referenceLines: [{ axis: 'x', value: 6, label: 'USL' }, { axis: 'y', value: 20 }], colorRange: ['#eeeeee', '#112233'] })
    expect(w!.findAll('path[data-bin]')).toHaveLength(2)
    expect(w!.findAll('[data-reference]')).toHaveLength(1)
    expect(w!.find('[data-reference]').text()).toBe('USL')
    expect(w!.findAll('path[data-bin]')[0].attributes('style')).toContain('fill: rgb(17, 34, 51)')
    w!.unmount()

    w = mount(HexbinChart, {
      props: { data: DATA, width: 400, height: 300, xDomain: [0, 10], yDomain: [0, 10] },
      slots: { tooltip: (p: { tooltipData: { count: number } | null }) => h('b', { class: 'custom' }, `n=${p.tooltipData?.count}`) },
      attachTo: document.body,
    })
    await plot().trigger('keydown', { key: 'Home' })
    expect(w!.find('.custom').text()).toBe('n=5')
    w!.unmount()

    w = mount(HexbinChart, { props: { data: [] } })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()

    w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(HexbinChart, { data: DATA, width: 400, height: 300, xDomain: [0, 10], yDomain: [0, 10] }) } })
    expect(w!.find('[data-plot]').attributes('aria-label')).toBe('Hexbin density chart: 8 points in 3 cells, densest cell at x 2, y 2 (5 points). Use arrow keys to move between cells, Home to jump to the densest cell, Enter to select')
  })
})
