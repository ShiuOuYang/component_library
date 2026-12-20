import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import TernaryChart from '@/components/library/charts/TernaryChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { TernaryPoint } from '@/components/library'

const DATA = [
  { m: 'M1', g: 'A', run: 90, idle: 5, down: 5 },
  { m: 'M2', g: 'A', run: 60, idle: 20, down: 20 },
  { m: 'M3', g: 'B', run: 40, idle: 50, down: 10 },
  { m: 'M4', g: 'B', run: 0, idle: 0, down: 0 },
]
const BASE = { data: DATA, aField: 'run', bField: 'idle', cField: 'down', aLabel: '運轉', bLabel: '待機', cLabel: '停機', labelField: 'm', width: 480 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(TernaryChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const pt = (k: string) => w!.find(`[data-point="${k}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })
const pos = (k: string) => {
  const c = pt(k).findAll('circle')[1]
  return { x: Number(c.attributes('cx')), y: Number(c.attributes('cy')) }
}

describe('TernaryChart', () => {
  it('點的位置、頂點名稱、格線刻度、摘要與資料表；略過合計為 0 的列', () => {
    mountIt({ title: '時間組成' })
    expect(w!.findAll('[data-point]')).toHaveLength(3)
    // 運轉越多越靠上
    expect(pos('M1').y).toBeLessThan(pos('M2').y)
    // 待機越多越靠左
    expect(pos('M3').x).toBeLessThan(pos('M2').x)
    expect(w!.find('[data-vertex="a"]').text()).toBe('運轉')
    expect(w!.find('[data-vertex="c"]').text()).toBe('停機')
    expect(w!.findAll('[data-tick="a"]').map((t) => t.text())).toEqual(['20%', '40%', '60%', '80%'])
    expect(plot().attributes('aria-label')).toBe('時間組成：3 個點，三個成分為 運轉、待機、停機。可用方向鍵往該方向移到最近的點，Enter 選取，Esc 關閉')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[2]).toEqual(['M3', '40%', '50%', '10%'])
    expect(w!.find('[data-legend]').exists()).toBe(false)
  })

  it('區域與落點統計、群組圖例與平均', async () => {
    mountIt({ groupField: 'g', zones: [{ axis: 'a', min: 0.85, label: '高稼動', tone: 'good' }, { axis: 'c', min: 0.15, tone: 'critical' }], showMeans: true, gridStep: 0.25 })
    const counts = w!.findAll('[data-zone-count]').map((z) => z.text())
    expect(counts).toEqual(['高稼動：1 / 3', '停機 ≥ 15%：1 / 3'])
    expect(w!.findAll('[data-zone]')).toHaveLength(2)
    expect(w!.findAll('[data-tick="b"]')).toHaveLength(3)
    expect(w!.findAll('[data-mean]').map((m) => m.attributes('data-mean'))).toEqual(['A', 'B'])
    await w!.find('[data-group="B"]').trigger('click')
    expect(w!.emitted('update:hiddenGroups')!.at(-1)).toEqual([['B']])
    await w!.setProps({ hiddenGroups: ['B'] })
    expect(pt('M3').exists()).toBe(false)
    // 至少留一個群組
    await w!.find('[data-group="A"]').trigger('click')
    expect(w!.emitted('update:hiddenGroups')).toHaveLength(1)
    await w!.find('[data-group="A"]').trigger('mouseenter')
    expect(w!.find('[data-mean="A"]').attributes('style')).toContain('opacity: 1')
  })

  it('滑過：提示框、讀數輔助線、point-hover；點一下切換選取', async () => {
    mountIt({ unit: 'h', zones: [{ axis: 'b', min: 0.4, label: '待機多', tone: 'warning' }] })
    await pt('M3').trigger('mouseenter')
    const text = tip().text().replace(/\s+/g, ' ')
    expect(text).toContain('M3')
    expect(text).toContain('待機50%50 h')
    expect(text).toContain('合計100 h')
    expect(text).toContain('落在「待機多」')
    expect(w!.findAll('[data-guide]').map((g) => g.text())).toEqual(['40%', '50%', '10%'])
    expect((w!.emitted('point-hover')!.at(-1)![0] as TernaryPoint).label).toBe('M3')
    expect(live()).toBe('M3：運轉 40%、待機 50%、停機 10%')
    await pt('M3').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['M3'])
    expect((w!.emitted('point-click')![0][0] as TernaryPoint).index).toBe(2)
    await w!.setProps({ selected: 'M3' })
    expect(pt('M3').attributes('data-selected')).toBe('')
    expect(w!.find('[data-selected-text]').text()).toContain('已選 M3')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([null])
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(w!.find('[data-guides]').exists()).toBe(false)
  })

  it('鍵盤：方向鍵移到最近的點、Home / End、Enter 選取、Esc 關閉', async () => {
    mountIt()
    await key('ArrowUp')
    expect(tip().text()).toContain('M1')
    await key('ArrowDown')
    expect(tip().text()).toContain('M2')
    await key('ArrowLeft')
    expect(tip().text()).toContain('M3')
    await key('Home')
    expect(tip().text()).toContain('M1')
    await key('End')
    await key('Enter')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual(['M3'])
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('沒有資料、enUS', () => {
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(TernaryChart, { ...BASE, zones: [{ axis: 'a', min: 0.5 }] })) }, { attachTo: document.body })
    expect(w.find('[data-zone-count]').text()).toBe('運轉 ≥ 50%: 2 / 3')
    expect(w.find('[data-plot]').attributes('aria-label')).toContain('3 points')
  })
})
