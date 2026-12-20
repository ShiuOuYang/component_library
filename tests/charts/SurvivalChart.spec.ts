import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import SurvivalChart from '@/components/library/charts/SurvivalChart.vue'

// A 供應商 8 顆全部故障（中位 5 天）；B 供應商撐得久、有 3 顆設限（中位 20 天）
const DATA = [
  ...[2, 3, 4, 5, 6, 7, 8, 9].map((t) => ({ t, e: 1, g: 'A' })),
  ...[10, 12, 14, 15, 18, 20, 22, 25].map((t, i) => ({ t, e: i % 3 ? 1 : 0, g: 'B' })),
]
const BASE = { data: DATA, timeField: 't', eventField: 'e', groupField: 'g', width: 640, height: 300, timeUnit: '天' }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(SurvivalChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const key = (k: string, extra: Record<string, unknown> = {}) => plot().trigger('keydown', { key: k, ...extra })
const last = <T>(name: string) => {
  const list = w!.emitted(name) ?? []
  return list[list.length - 1]?.[0] as T
}

describe('SurvivalChart', () => {
  it('每組一條階梯曲線、信賴帶、中位線與設限記號；圖例、log-rank、資料表', () => {
    mountIt({ title: '軸承壽命' })
    expect(w!.findAll('[data-curve]').map((c) => c.attributes('data-curve'))).toEqual(['A', 'B'])
    expect(w!.findAll('[data-band]')).toHaveLength(2)
    expect(w!.findAll('[data-median]')).toHaveLength(2)
    expect(w!.findAll('[data-censor]')).toHaveLength(3)
    expect(w!.find('[data-legend="A"]').text()).toBe('A（n = 8，中位 5 天）')
    expect(w!.find('[data-legend="B"]').text()).toBe('B（n = 8，中位 20 天）')
    expect(w!.find('[data-log-rank]').text()).toBe('Log-rank p < 0.001（差異顯著）')
    expect(w!.findAll('table tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))).toEqual([
      ['A', '8', '8', '0', '5 天'],
      ['B', '8', '5', '3', '20 天'],
    ])
    expect(plot().attributes('aria-label')).toContain('軸承壽命：2 組，中位壽命 A 5 天、B 20 天')
    expect(w!.vm.groups()).toHaveLength(2)
    expect(w!.vm.logRank()!.df).toBe(1)
  })

  it('showConfidence / showCensored / showMedian 關掉就不畫；沒降到 50% 顯示未達', () => {
    mountIt({ showConfidence: false, showCensored: false, showMedian: false, data: [5, 10, 10, 10].map((t, i) => ({ t, e: i ? 0 : 1, g: 'B' })) })
    expect(w!.find('[data-band]').exists()).toBe(false)
    expect(w!.find('[data-censor]').exists()).toBe(false)
    expect(w!.find('[data-median]').exists()).toBe(false)
    expect(w!.find('[data-legend]').text()).toContain('未達 50%')
    expect(w!.find('[data-log-rank]').exists()).toBe(false)
  })

  it('左右鍵逐個時間點：十字線與各組存活比例、信賴區間、觀察中數量', async () => {
    mountIt()
    await key('ArrowRight')
    expect(w!.find('[data-crosshair]').exists()).toBe(true)
    const tip = w!.find('[data-tooltip]').text()
    expect(tip).toContain('時間 2 天')
    expect(tip).toMatch(/A\s*88% \[39%, 98%\]/)
    expect(tip).toContain('觀察中 8')
    expect(last<number>('time-hover')).toBe(2)
    await key('End')
    expect(last<number>('time-hover')).toBe(25)
    await key('ArrowLeft')
    expect(last<number>('time-hover')).toBe(22)
  })

  it('Enter 固定時間線、清除按鈕；Esc 依序關提示、清時間線、清選取', async () => {
    mountIt({ selected: 'A' })
    await key('ArrowRight')
    await key('ArrowRight')
    await key('Enter')
    expect(last<number>('update:probeTime')).toBe(3)
    await w!.setProps({ probeTime: 3 })
    expect(w!.find('[data-probe-line]').exists()).toBe(true)
    expect(w!.find('[data-probe-text]').text()).toContain('3 天：A 75%、B 100%')
    await key('Escape')
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    await key('Escape')
    expect(last<number | null>('update:probeTime')).toBeNull()
    await w!.setProps({ probeTime: null })
    await key('Escape')
    expect(last<string | null>('update:selected')).toBeNull()
  })

  it('點圖例或上下鍵選一組，其餘變淡；再點取消', async () => {
    mountIt()
    await w!.find('[data-legend="B"]').trigger('click')
    expect(last<string>('update:selected')).toBe('B')
    expect(last<{ key: string }>('group-click').key).toBe('B')
    await w!.setProps({ selected: 'B' })
    expect(w!.find('[data-legend="B"]').attributes('aria-pressed')).toBe('true')
    expect(w!.find('[data-curve="A"]').attributes('stroke-opacity')).toBe('0.3')
    await w!.find('[data-legend="B"]').trigger('click')
    expect(last<string | null>('update:selected')).toBeNull()
    await key('ArrowDown')
    expect(last<string>('update:selected')).toBe('A')
  })

  it('點圖面固定時間線；沒有分組欄位時整批算一條；空資料顯示提示', async () => {
    mountIt({ groupField: '' })
    expect(w!.findAll('[data-curve]')).toHaveLength(1)
    const el = w!.find('[data-hit]').element
    el.dispatchEvent(new MouseEvent('click', { clientX: 40 + 586 / 2, clientY: 50, bubbles: true }))
    expect(last<number>('update:probeTime')).toBeCloseTo(12.5, 6)
    w!.unmount()
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有資料')
  })
})
