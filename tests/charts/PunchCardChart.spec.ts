import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import PunchCardChart from '@/components/library/charts/PunchCardChart.vue'
import type { PunchCardCellEvent } from '@/components/library'

const DATA = [
  { row: '一', col: 8, value: 6 },
  { row: '一', col: 14, value: 2 },
  { row: '一', col: 20, value: 4 },
  { row: '二', col: 8, value: 1 },
  { row: '二', col: 14, value: 9 },
  { row: '二', col: 20, value: 0 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(PunchCardChart, { props: { data: DATA, width: 600, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const cell = (r: number, c: number) => w!.find(`[data-cell="${r}-${c}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })

describe('PunchCardChart', () => {
  it('格子、圓點大小依數值、合計、最大格與摘要', () => {
    mountIt({ title: '停機', unit: '次', colFormat: (c: string) => `${c}時` })
    expect(w!.findAll('[data-cell]')).toHaveLength(6)
    expect(w!.findAll('[data-dot]')).toHaveLength(5)
    const r = (rr: number, c: number) => Number(cell(rr, c).find('[data-dot]').attributes('r'))
    expect(r(1, 1)).toBeGreaterThan(r(0, 0))
    expect(r(0, 0)).toBeGreaterThan(r(0, 1))
    expect(w!.findAll('[data-row-label]').map((t) => t.text())).toEqual(['一', '二'])
    expect(w!.findAll('[data-col-label]').map((t) => t.text())).toEqual(['8時', '14時', '20時'])
    expect(w!.findAll('[data-row-total]')).toHaveLength(2)
    expect(w!.findAll('[data-col-total]')).toHaveLength(3)
    expect(w!.find('[data-total]').text()).toContain('22 次')
    expect(w!.find('[data-peak]').text()).toContain('二')
    expect(w!.find('[data-peak]').text()).toContain('14時')
    expect(plot().attributes('aria-label')).toContain('停機')
  })

  it('showTotals=false 不畫合計', () => {
    mountIt({ showTotals: false })
    expect(w!.findAll('[data-row-total]')).toHaveLength(0)
  })

  it('滑過：十字底色、tooltip 含占該列比例；點擊切換選取', async () => {
    mountIt({ unit: '次' })
    await cell(0, 0).trigger('mouseenter')
    expect(w!.find('[data-row-band]').exists()).toBe(true)
    expect(w!.find('[data-col-band]').exists()).toBe(true)
    expect(tip().text()).toContain('6 次')
    expect(tip().text()).toContain('50.0%')
    const ev = w!.emitted('cell-hover')!.at(-1)![0] as PunchCardCellEvent
    expect(ev).toMatchObject({ row: '一', col: '8', value: 6, rowTotal: 12, colTotal: 7 })
    expect(ev.rowShare).toBeCloseTo(0.5)
    await cell(0, 0).trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([{ row: '一', col: '8' }])
    await w!.setProps({ selected: { row: '一', col: '8' } })
    expect(w!.find('[data-selected-text]').exists()).toBe(true)
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([null])
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
  })

  it('鍵盤：第一下從最大格開始，方向鍵移動、Enter 選取、Esc 關閉', async () => {
    mountIt()
    await key('ArrowRight')
    expect(tip().text()).toContain('9')
    expect(live()).toContain('二')
    await key('ArrowUp')
    expect((w!.emitted('cell-hover')!.at(-1)![0] as PunchCardCellEvent).value).toBe(2)
    await key('End')
    expect((w!.emitted('cell-hover')!.at(-1)![0] as PunchCardCellEvent).col).toBe('20')
    await key('Home')
    await key('Enter')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([{ row: '一', col: '8' }])
    expect((w!.emitted('cell-click')![0][0] as PunchCardCellEvent).value).toBe(6)
    await key('Escape')
    expect(tip().exists()).toBe(false)
  })

  it('沒有資料時顯示空狀態；grid() 與 peak()', () => {
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有資料')
    w!.unmount()
    mountIt({ rows: ['二', '一'] })
    const vm = w!.vm as unknown as { grid: () => { rows: string[]; total: number }; peak: () => { row: string } | null }
    expect(vm.grid().rows).toEqual(['二', '一'])
    expect(vm.grid().total).toBe(22)
    expect(vm.peak()!.row).toBe('二')
  })
})
