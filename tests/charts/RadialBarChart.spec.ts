import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import RadialBarChart from '@/components/library/charts/RadialBarChart.vue'
import type { RadialBarItem } from '@/components/library'

const DATA = [
  { name: 'L1', value: 110, target: 100 },
  { name: 'L2', value: 95, target: 100 },
  { name: 'L3', value: 50, target: 100 },
  { name: 'L4', value: 70 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(RadialBarChart, { props: { data: DATA, duration: 0, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const ring = (n: string) => w!.find(`[data-ring="${n}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })

describe('RadialBarChart', () => {
  it('每項一圈、依達成率上色、目標刻度、達標數與資料表', () => {
    mountIt({ title: '達成', unit: 'pcs' })
    expect(w!.findAll('[data-ring]')).toHaveLength(4)
    expect(ring('L1').attributes('data-status')).toBe('good')
    expect(ring('L2').attributes('data-status')).toBe('warning')
    expect(ring('L3').attributes('data-status')).toBe('critical')
    expect(ring('L4').attributes('data-status')).toBe('none')
    expect(w!.findAll('[data-target]')).toHaveLength(3)
    const labels = w!.findAll('[data-label]').map((t) => t.text())
    expect(labels.slice(0, 3)).toEqual(['L1 110%', 'L2 95%', 'L3 50%'])
    expect(labels[3].startsWith('L4')).toBe(true)
    expect(w!.find('[data-met]').text()).toContain('1')
    expect(plot().attributes('aria-label')).toContain('達成')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[0].slice(0, 3)).toEqual(['L1', '110 pcs', '100 pcs'])
    expect(rows[3][2]).toBe('—')
  })

  it('外圈比內圈大；sort=desc 由大到小', () => {
    mountIt({ sort: 'desc' })
    expect(w!.findAll('[data-ring]').map((g) => g.attributes('data-ring'))).toEqual(['L1', 'L2', 'L4', 'L3'])
  })

  it('整圈時名稱不放在圈上；colorMode=category 不依狀態上色', () => {
    mountIt({ sweep: 360, colorMode: 'category' })
    expect(w!.findAll('[data-label]')).toHaveLength(0)
    const fills = w!.findAll('[data-bar]').map((p) => (p.element as SVGElement).style.fill)
    expect(new Set(fills).size).toBe(4)
  })

  it('名稱不在圈上時改用圖例，可滑過與點選；指定 max 時中央顯示平均', async () => {
    mountIt({ data: [{ name: 'A', value: 90 }, { name: 'B', value: 60 }], sweep: 360, max: 100, unit: '%' })
    expect(w!.findAll('[data-legend-item]').map((b) => b.text())).toEqual(['A 90 %', 'B 60 %'])
    expect(w!.find('[data-center]').text()).toContain('75 %')
    expect(w!.find('[data-center]').text()).toContain('平均')
    await w!.find('[data-legend-item="B"]').trigger('mouseenter')
    expect(tip().text()).toContain('B')
    await w!.find('[data-legend-item="B"]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['B'])
  })

  it('有名稱在圈上時不畫圖例；上半圓只佔上半部高度', () => {
    mountIt({ size: 300, width: 300 })
    expect(w!.find('[data-legend]').exists()).toBe(false)
    expect(Number(plot().attributes('height'))).toBe(300)
    w!.unmount()
    mountIt({ size: 300, width: 300, startAngle: -90, sweep: 180 })
    expect(Number(plot().attributes('height'))).toBeLessThan(160)
  })

  it('滑過顯示 tooltip 與中央數值；點擊切換選取', async () => {
    mountIt({ unit: 'pcs' })
    await ring('L2').trigger('mouseenter')
    expect(tip().text()).toContain('L2')
    expect(tip().text()).toContain('95 pcs / 100 pcs')
    expect(tip().text()).toContain('95%')
    expect(w!.find('[data-center]').text()).toContain('95')
    expect((w!.emitted('item-hover')!.at(-1)![0] as RadialBarItem).name).toBe('L2')
    await ring('L2').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['L2'])
    expect((w!.emitted('item-click')![0][0] as RadialBarItem).status).toBe('warning')
    await w!.setProps({ selected: 'L2' })
    expect(ring('L2').attributes('data-selected')).toBe('')
    await ring('L2').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([null])
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
  })

  it('鍵盤：↓ 逐圈、Enter 選取、Esc 關閉，live region 播報', async () => {
    mountIt()
    await key('ArrowDown')
    expect(tip().text()).toContain('L1')
    await key('ArrowDown')
    await key('End')
    expect(tip().text()).toContain('L4')
    expect(live()).toContain('L4')
    await key('Home')
    await key('Enter')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['L1'])
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('沒有資料時顯示空狀態；items() 與 replay()', async () => {
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()
    mountIt()
    const vm = w!.vm as unknown as { items: () => RadialBarItem[]; replay: () => void }
    expect(vm.items()).toHaveLength(4)
    vm.replay()
    await nextTick()
    expect(w!.findAll('[data-bar]')).toHaveLength(4)
  })
})
