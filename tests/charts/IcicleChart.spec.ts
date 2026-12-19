import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import IcicleChart from '@/components/library/charts/IcicleChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { icicleNodeId } from '@/components/library/charts/utils/icicle'

const DATA = {
  name: '全廠',
  children: [
    { name: 'SMT', children: [{ name: 'L1', children: [{ name: '馬達', value: 20 }, { name: '氣壓', value: 10 }] }, { name: 'L2', value: 10 }] },
    { name: '組裝', value: 50 },
    { name: 'DIP', children: [{ name: 'W1', value: 10 }] },
  ],
}
const id = (...p: string[]) => icicleNodeId(p)

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(IcicleChart, { props: { data: DATA, width: 600, height: 300, duration: 0, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const cell = (nid: string) => w!.find(`[data-node="${nid}"]`)
const crumbs = () => w!.findAll('[data-crumb]').map((c) => c.text())
const key = (k: string) => plot().trigger('keydown', { key: k })

describe('IcicleChart', () => {
  it('畫出前 3 層、欄寬與高度依數值、標籤、摘要、資料表', () => {
    mountIt({ title: '停機', unit: '分' })
    // 4 層資料、預設 3 欄：根、SMT 組裝 DIP、L1 L2 W1（馬達、氣壓不畫）
    expect(w!.findAll('[data-node]')).toHaveLength(7)
    expect(cell(id('SMT', 'L1', '馬達')).exists()).toBe(false)
    const rect = (nid: string) => cell(nid).find('rect')
    // 焦點欄半寬：600 / 2.5 = 240 → 第一欄 120、其他 240；組裝 50 / 100 → 高 150 - 1
    expect(rect(id('組裝')).attributes('x')).toBe('120')
    expect(rect(id('組裝')).attributes('width')).toBe('238')
    expect(rect(id()).attributes('width')).toBe('118')
    expect(Number(rect(id('組裝')).attributes('height'))).toBeCloseTo(149)
    expect(Number(rect(id('SMT')).attributes('y'))).toBeCloseTo(150)
    expect(cell(id('組裝')).find('[data-label]').text()).toBe('組裝')
    expect(cell(id('組裝')).find('[data-sub]').text()).toBe('50 分')
    expect(crumbs()).toEqual(['全廠'])
    expect(plot().attributes('aria-label')).toBe('停機：全廠 合計 100 分，分為 3 項，最大為 組裝（50.0%）。可用左右鍵換層、上下鍵在同一欄移動，Enter 放大，Esc 回上一層')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows).toEqual([['組裝', '50 分', '50.0%'], ['SMT', '40 分', '40.0%'], ['DIP', '10 分', '10.0%']])
  })

  it('滑過：tooltip 與相關節點強調；點有子層的放大、點最左欄回上層', async () => {
    mountIt()
    await cell(id('SMT', 'L1')).trigger('pointerenter')
    expect(tip().text()).toContain('SMT')
    expect(tip().text()).toContain('L1')
    expect(tip().text()).toContain('佔上一層 75.0%，佔全部 30.0%')
    expect(cell(id('組裝')).attributes('style')).toContain('opacity: 0.45')
    expect(cell(id('SMT')).attributes('style')).toContain('opacity: 1')
    expect(w!.emitted('node-hover')![0][0]).toMatchObject({ name: 'L1', value: 30 })
    await cell(id('SMT')).trigger('click')
    expect(w!.emitted('node-click')![0][0]).toMatchObject({ name: 'SMT' })
    expect(w!.emitted('update:focusPath')![0][0]).toEqual(['SMT'])
    expect(crumbs()).toEqual(['全廠', 'SMT'])
    expect(live()).toBe('已放大到 SMT，含 2 項')
    // 放大後最深層出現，SMT 在最左欄佔滿高度
    expect(cell(id('SMT', 'L1', '馬達')).exists()).toBe(true)
    expect(cell(id('SMT')).find('rect').attributes('x')).toBe('0')
    expect(cell(id('組裝')).exists()).toBe(false)
    await cell(id('SMT')).trigger('click')
    expect(w!.emitted('update:focusPath')![1][0]).toEqual([])
  })

  it('v-model:focus-path 與麵包屑；資料更新時退回祖先', async () => {
    mountIt({ focusPath: ['SMT', 'L1'] })
    expect(crumbs()).toEqual(['全廠', 'SMT', 'L1'])
    await w!.find('[data-crumb="0"]').trigger('click')
    expect(w!.emitted('update:focusPath')![0][0]).toEqual([])
    await w!.setProps({ focusPath: ['DIP'] })
    expect(crumbs()).toEqual(['全廠', 'DIP'])
    await w!.setProps({ data: { name: '全廠', children: [{ name: '組裝', value: 5 }] } })
    expect(crumbs()).toEqual(['全廠'])
  })

  it('鍵盤：從焦點開始、← → 換層、↑ ↓ 同欄、Enter 放大、Esc 回上一層', async () => {
    mountIt()
    await key('ArrowRight')
    expect(tip().text()).toContain('全廠')
    await key('ArrowRight')
    expect(tip().text()).toContain('組裝')
    await key('ArrowDown')
    expect(tip().text()).toContain('SMT')
    await key('ArrowRight')
    expect(tip().text()).toContain('L1')
    await key('ArrowLeft')
    await key('Enter')
    expect(w!.emitted('update:focusPath')![0][0]).toEqual(['SMT'])
    await key('Escape')
    expect(w!.emitted('update:focusPath')![1][0]).toEqual([])
    // 已在最上層：Esc 只關閉提示
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('沒有資料、英文語系、窄螢幕最多兩欄', () => {
    mountIt({ data: null })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()
    w = mount(() => h(ChptConfigProvider, { locale: enUS }, () => h(IcicleChart, { data: DATA, width: 360, height: 240, duration: 0 })), { attachTo: document.body })
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('全廠 totals 100 across 3 items')
    expect(w!.find(`[data-node="${id('SMT', 'L1')}"]`).exists()).toBe(false)
  })
})
