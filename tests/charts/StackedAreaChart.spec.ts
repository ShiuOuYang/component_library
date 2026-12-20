import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import StackedAreaChart from '@/components/library/charts/StackedAreaChart.vue'
import type { AreaStackResult } from '@/components/library'

const DATA = [
  { m: '1月', scratch: 6, dent: 3, stain: 1 },
  { m: '2月', scratch: 4, dent: 4, stain: 2 },
  { m: '3月', scratch: 2, dent: 6, stain: 2 },
  { m: '4月', scratch: 1, dent: 2, stain: 7 },
]
const BASE = { data: DATA, xField: 'm', seriesLabels: { scratch: '刮傷', dent: '壓傷', stain: '髒污' }, width: 640, height: 300, unit: '件' }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(StackedAreaChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const key = (k: string) => plot().trigger('keydown', { key: k })
const last = <T>(name: string) => {
  const list = w!.emitted(name) ?? []
  return list[list.length - 1]?.[0] as T
}

describe('StackedAreaChart', () => {
  it('沒指定系列時自動抓數值欄位；每個系列一塊面積、圖例、資料表含合計', () => {
    mountIt({ title: '外觀不良' })
    expect(w!.findAll('[data-layer]').map((l) => l.attributes('data-layer'))).toEqual(['scratch', 'dent', 'stain'])
    expect(w!.findAll('[data-legend-toggle]').map((b) => b.text())).toEqual(['刮傷', '壓傷', '髒污'])
    const rows = w!.findAll('table tbody tr')
    expect(rows).toHaveLength(4)
    expect(rows[3].findAll('th, td').map((c) => c.text())).toEqual(['4月', '1', '2', '7', '10'])
    expect(plot().attributes('aria-label')).toContain('外觀不良：4 期、3 個系列（數量）')
    expect((w!.vm.stack() as AreaStackResult).domain).toEqual([0, 10])
  })

  it('percent 模式刻度是百分比；stream 模式不畫刻度', async () => {
    mountIt({ mode: 'percent' })
    expect(w!.findAll('[data-y-tick]').map((t) => t.text())).toContain('100%')
    expect(plot().attributes('aria-label')).toContain('（佔比）')
    await w!.setProps({ mode: 'stream' })
    expect(w!.find('[data-y-tick]').exists()).toBe(false)
  })

  it('左右鍵逐期：十字線、tooltip 由上而下列出數值與佔比、合計', async () => {
    mountIt()
    await key('ArrowRight')
    expect(w!.find('[data-crosshair]').exists()).toBe(true)
    const tip = w!.find('[data-tooltip]')
    expect(tip.text()).toContain('1月')
    expect(tip.text()).toContain('合計 10 件')
    expect(tip.findAll('.flex-1').map((s) => s.text())).toEqual(['髒污', '壓傷', '刮傷'])
    expect(tip.text()).toMatch(/刮傷\s*6 件\s*60%/)
    expect(last<{ index: number }>('period-hover').index).toBe(0)
    await key('End')
    expect(last<{ x: string }>('period-hover').x).toBe('4月')
    await key('ArrowLeft')
    expect(last<{ x: string }>('period-hover').x).toBe('3月')
    await key('Escape')
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    expect(last<unknown>('period-hover')).toBeNull()
  })

  it('滑鼠移到某期附近就對齊那一期', async () => {
    mountIt()
    const hit = w!.find('[data-hit]').element
    const x = Number(w!.find('[data-hit]').attributes('x'))
    const width = Number(w!.find('[data-hit]').attributes('width'))
    hit.dispatchEvent(new MouseEvent('mousemove', { clientX: x + (width * 2) / 3 + 5, clientY: 100, bubbles: true }))
    expect(last<{ x: string }>('period-hover').x).toBe('3月')
  })

  it('點圖例隱藏系列（至少留一個），其他系列不換色；v-model:hidden', async () => {
    mountIt()
    const color = w!.find('[data-layer="stain"]').attributes('style')
    await w!.find('[data-legend-toggle="dent"]').trigger('click')
    expect(last<string[]>('update:hidden')).toEqual(['dent'])
    expect(w!.findAll('[data-layer]')).toHaveLength(2)
    expect(w!.find('[data-layer="stain"]').attributes('style')).toBe(color)
    expect(w!.find('[data-legend-toggle="dent"]').attributes('aria-pressed')).toBe('false')
    await w!.find('[data-legend-toggle="scratch"]').trigger('click')
    await w!.find('[data-legend-toggle="stain"]').trigger('click')
    expect(w!.findAll('[data-layer]')).toHaveLength(1)
    expect(last<string[]>('update:hidden')).toEqual(['scratch', 'dent'])
    await w!.setProps({ hidden: [] })
    expect(w!.findAll('[data-layer]')).toHaveLength(3)
  })

  it('點面積選取：其餘變淡、顯示平均佔比與最高期；上下鍵換系列；Esc 與清除按鈕取消', async () => {
    mountIt()
    await w!.find('[data-layer="stain"]').trigger('click')
    expect(last<string>('series-click')).toBe('stain')
    expect(last<string>('update:selected')).toBe('stain')
    await w!.setProps({ selected: 'stain' })
    expect(w!.find('[data-selected-text]').text()).toContain('已選 髒污：平均佔 30%，佔比最高在 4月')
    expect(w!.find('[data-layer="dent"]').attributes('fill-opacity')).toBe('0.18')
    await key('ArrowDown')
    expect(last<string>('update:selected')).toBe('dent')
    await key('Escape')
    expect(last<string | null>('update:selected')).toBeNull()
    await w!.find('[data-clear-selection]').trigger('click')
    expect(last<string | null>('update:selected')).toBeNull()
  })

  it('隱藏已選的系列會一併取消選取；空資料顯示提示', async () => {
    mountIt({ selected: 'dent' })
    await w!.find('[data-legend-toggle="dent"]').trigger('click')
    expect(last<string | null>('update:selected')).toBeNull()
    w!.unmount()
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有資料')
  })
})
