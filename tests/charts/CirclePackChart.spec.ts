import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import CirclePackChart from '@/components/library/charts/CirclePackChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { packNodeId } from '@/components/library/charts/utils/circlePack'

const DATA = {
  name: '全廠',
  children: [
    { name: 'SMT', children: [{ name: 'L1', value: 30 }, { name: 'L2', value: 10 }] },
    { name: '組裝', value: 40 },
    { name: 'DIP', children: [{ name: 'W1', value: 20 }] },
  ],
}
const id = (...p: string[]) => packNodeId(p)

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(CirclePackChart, { props: { data: DATA, size: 400, width: 400, duration: 0, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const node = (nid: string) => w!.find(`circle[data-node="${nid}"]`)
const crumbs = () => w!.findAll('[data-crumb]').map((c) => c.text())

describe('CirclePackChart', () => {
  it('畫出根、各層與葉子；第一層標籤、麵包屑、摘要、資料表', () => {
    mountIt({ title: '不良分布', unit: '件' })
    expect(w!.findAll('circle[data-node]')).toHaveLength(7)
    expect(w!.findAll('[data-label]').map((l) => l.text())).toEqual(['SMT', '組裝', 'DIP'])
    expect(crumbs()).toEqual(['全廠'])
    expect(plot().attributes('aria-label')).toBe('不良分布：合計 100 件，分為 3 類，最大為 SMT（40 件）。可用左右鍵在同層切換，Enter 放大或選取，Esc 回上一層')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows).toEqual([['SMT', '40 件', '40%'], ['組裝', '40 件', '40%'], ['DIP', '20 件', '20%']])
    // 葉子較實、群組較淡
    const op = (nid: string) => Number(/fill-opacity: ([\d.]+)/.exec(node(nid).attributes('style')!)![1])
    expect(op(id('組裝'))).toBeGreaterThan(op(id('SMT')))
  })

  it('滑過顯示路徑、數值與佔比；點有子節點的圓放大、麵包屑更新；點葉子發 node-click；點空白回上一層', async () => {
    mountIt({ unit: '件' })
    await node(id('SMT', 'L2')).trigger('pointerenter')
    expect(tip().text()).toContain('SMT')
    expect(tip().text()).toContain('L2')
    expect(w!.find('[data-tooltip-value]').text()).toBe('10 件')
    expect(tip().text()).toContain('佔上一層 25%，佔全部 10%')
    expect(w!.emitted('node-hover')!.at(-1)![0]).toMatchObject({ name: 'L2', path: ['SMT', 'L2'], depth: 2 })

    await node(id('SMT')).trigger('click')
    expect(w!.emitted('update:focusPath')!.at(-1)).toEqual([['SMT']])
    expect(crumbs()).toEqual(['全廠', 'SMT'])
    expect(w!.findAll('[data-label]').map((l) => l.text())).toEqual(['L1', 'L2'])
    // 放大後 SMT 佔滿整張圖
    expect(Number(node(id('SMT')).attributes('r'))).toBeCloseTo(200, 0)
    expect(live()).toBe('已放大到 SMT，含 2 項')

    await node(id('SMT', 'L1')).trigger('click')
    expect(w!.emitted('node-click')!.at(-1)![0]).toMatchObject({ name: 'L1', value: 30, share: 0.75, children: 0 })

    await w!.find('[data-background]').trigger('click')
    expect(w!.emitted('update:focusPath')!.at(-1)).toEqual([[]])
    expect(crumbs()).toEqual(['全廠'])
  })

  it('點孫子層的群組時先放大到焦點的直接子層；麵包屑可回到上層；expose', async () => {
    mountIt()
    const api = w!.vm as unknown as { zoomTo: (p: string[]) => void; zoomOut: () => void; focusPath: () => string[]; nodes: () => unknown[] }
    api.zoomTo(['DIP'])
    await w!.vm.$nextTick()
    expect(api.focusPath()).toEqual(['DIP'])
    expect(crumbs()).toEqual(['全廠', 'DIP'])
    await w!.find('button[data-crumb="0"]').trigger('click')
    expect(api.focusPath()).toEqual([])
    api.zoomTo(['SMT', '不存在'])
    await w!.vm.$nextTick()
    expect(api.focusPath()).toEqual(['SMT'])
    api.zoomOut()
    await w!.vm.$nextTick()
    expect(api.focusPath()).toEqual([])
    expect(api.nodes()).toHaveLength(7)
    await w!.setProps({ focusPath: ['DIP'] })
    expect(crumbs()).toEqual(['全廠', 'DIP'])
  })

  it('鍵盤：左右鍵在同層切換、Enter 放大並移到第一個子項、Esc 回上一層並停在原本的項目', async () => {
    mountIt({ unit: '件' })
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('SMT：40 件，佔上一層 40%')
    await plot().trigger('keydown', { key: 'ArrowLeft' })
    expect(live()).toBe('DIP：20 件，佔上一層 20%')
    await plot().trigger('keydown', { key: 'Home' })
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('update:focusPath')!.at(-1)).toEqual([['SMT']])
    expect(live()).toBe('L1：30 件，佔上一層 75%')
    await plot().trigger('keydown', { key: 'ArrowRight' })
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('node-click')!.at(-1)![0]).toMatchObject({ name: 'L2' })
    await plot().trigger('keydown', { key: 'Escape' })
    expect(w!.emitted('update:focusPath')!.at(-1)).toEqual([[]])
    expect(live()).toBe('SMT：40 件，佔上一層 40%')
    await plot().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
  })

  it('tooltip 插槽、空資料、自訂顏色、英文語系', async () => {
    mountIt({ colors: { DIP: '#123456' } })
    expect(node(id('DIP')).attributes('style')).toContain('fill: rgb(18, 52, 86)')
    w!.unmount()
    w = mount(CirclePackChart, {
      props: { data: DATA, size: 400, width: 400, duration: 0 },
      slots: { tooltip: (p: { tooltipData: { name: string } | null }) => h('i', { class: 'custom' }, p.tooltipData?.name) },
      attachTo: document.body,
    })
    await w!.find('[data-plot]').trigger('keydown', { key: 'End' })
    expect(w!.find('.custom').text()).toBe('DIP')
    w!.unmount()
    w = mount(CirclePackChart, { props: { data: { name: 'x', children: [] } } })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()
    w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(CirclePackChart, { data: DATA, size: 400, width: 400, duration: 0 }) } })
    expect(w!.find('[data-plot]').attributes('aria-label')).toBe('全廠: total 100 in 3 groups, largest is SMT (40). Use left/right arrow keys to move between siblings, Enter to zoom in or select, Escape to go up a level')
  })
})
