import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import CapabilitySummaryChart from '@/components/library/charts/CapabilitySummaryChart.vue'
import { capabilityGap, summarizeCapability, type CapabilityChar } from '@/components/library'

const vals = (mean: number, spread: number, n = 40) => Array.from({ length: n }, (_, i) => mean + spread * Math.sin(i * 1.7))
const CHARS: CapabilityChar[] = [
  { id: 'a', label: 'Bravo 長度', group: 'G2', lsl: 9, usl: 11, values: vals(10, 0.1) },
  { id: 'b', label: 'Alpha 孔距', group: 'G1', lsl: 9.7, usl: 10.5, values: vals(10.3, 0.1) },
  { id: 'c', label: 'Charlie', group: 'G1', lsl: 9.6, usl: 10.4, values: vals(10, 0.1) },
  { id: 'd', label: 'Delta', lsl: 9, usl: 11, values: [10] },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(CapabilitySummaryChart, { props: { characteristics: CHARS, width: 700, ...props }, attachTo: document.body }))
const order = () => w!.findAll('[data-char]').map((g) => g.attributes('data-char'))
const level = (id: string) => summarizeCapability(CHARS).find((r) => r.char.id === id)!.level
const gapOf = (c: Partial<CapabilityChar>, target = 1.33) => capabilityGap(summarizeCapability([{ id: 'x', label: 'x', values: vals(10, 0.1), ...c }])[0], target)

describe('CapabilitySummaryChart 篩選與差距', () => {
  it('capabilityGap：達標、置中、置中後再縮小變異、單邊、平均在規格外、無法計算', () => {
    expect(gapOf({ lsl: 9, usl: 11 })).toMatchObject({ action: 'met', sigmaNeeded: null })
    const center = gapOf({ lsl: 9.8, usl: 10.6 })!
    expect(center.action).toBe('center')
    expect(center.shift).toBeCloseTo(0.2, 1)
    expect(center.centered).toBeGreaterThan(1.33)
    const both = gapOf({ lsl: 9.9, usl: 10.4 })!
    expect(both.action).toBe('both')
    expect(both.sigmaNeeded).toBeCloseTo(0.5 / (6 * 1.33))
    const sigma = gapOf({ usl: 10.2 })!
    expect(sigma).toMatchObject({ action: 'sigma', shift: null, centered: null })
    expect(sigma.sigmaNeeded!).toBeLessThan(sigma.sigma)
    // 平均就在中心：直接講縮小變異，不提置中
    expect(gapOf({ lsl: 9.9, usl: 10.1 })!.action).toBe('sigma')
    expect(gapOf({ usl: 9.8 })).toMatchObject({ action: 'outside', sigmaNeeded: null })
    expect(gapOf({ lsl: 9, values: [10] })).toBeNull()
  })

  it('點等級篩選（可複選、再點取消）；座標軸不變', async () => {
    mountIt()
    const dotX = () => w!.find('[data-char="b"] circle').attributes('cx')
    const x = dotX()
    await w!.find(`[data-count="${level('b')}"]`).trigger('click')
    expect(w!.emitted('update:levels')!.at(-1)).toEqual([[level('b')]])
    expect(order()).toEqual(['b'])
    expect(dotX()).toBe(x)
    expect(w!.find('[data-filter-info]').text()).toContain('顯示 1 / 4 項')
    await w!.find('[data-count="na"]').trigger('click')
    expect(order()).toEqual(['b', 'd'])
    await w!.find(`[data-count="${level('b')}"]`).trigger('click')
    expect(order()).toEqual(['d'])
    await w!.find('[data-clear-filter]').trigger('click')
    expect(order()).toHaveLength(4)
    expect(w!.find('[data-filter-info]').exists()).toBe(false)
  })

  it('搜尋名稱、代號與分組；沒有符合的；等級消失時不套用', async () => {
    mountIt({ levels: ['na'] })
    expect(order()).toEqual(['d'])
    await w!.setProps({ characteristics: CHARS.slice(0, 3) })
    expect(order()).toHaveLength(3)
    const input = w!.find('[data-cap-search]')
    await input.setValue('g1')
    expect(w!.emitted('update:query')!.at(-1)).toEqual(['g1'])
    expect(order()).toHaveLength(2)
    await input.setValue('zzz')
    expect(w!.find('[data-filter-info]').text()).toContain('沒有符合條件的特性')
    expect(w!.find('svg').exists()).toBe(false)
    await input.trigger('keydown', { key: 'Escape' })
    expect(order()).toHaveLength(3)
    await w!.setProps({ searchable: false })
    expect(w!.find('[data-cap-search]').exists()).toBe(false)
  })

  it('明細說明離門檻還差多少；Esc 關閉', async () => {
    mountIt()
    await w!.find('[data-char="a"]').trigger('click')
    expect(w!.find('[data-gap]').text()).toBe('Cpk 已達 1.33')
    await w!.find('[data-char="b"]').trigger('click')
    expect(w!.find('[data-gap]').text()).toMatch(/^平均移動 −0\.\d+ 到規格中心，Cpk 就有 1\.\d\d$/)
    await w!.find('svg').trigger('keydown', { key: 'Escape' })
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([null])
    expect(w!.find('[data-detail]').exists()).toBe(false)
  })
})
