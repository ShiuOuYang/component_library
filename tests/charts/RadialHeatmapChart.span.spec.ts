import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import RadialHeatmapChart from '@/components/library/charts/RadialHeatmapChart.vue'
import { combineCells, radialHeatmap, radialSpan } from '@/components/library'

// 兩圈 × 四個時段；早班 0 時有兩筆
const DATA = [
  { d: '一', h: '0', v: 2 },
  { d: '一', h: '0', v: 4 },
  { d: '一', h: '6', v: 1 },
  { d: '一', h: '12', v: 3 },
  { d: '二', h: '18', v: 8 },
  { d: '二', h: '0', v: 6 },
]
const F = { ringField: 'd', sectorField: 'h', valueField: 'v', sectors: ['0', '6', '12', '18'] }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(RadialHeatmapChart, { props: { data: DATA, ...F, unit: '小時', ...props }, attachTo: document.body }))
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const text = () => w!.find('[data-span-text]').text()
const key = (k: string, shiftKey = false) => w!.find('[data-plot]').trigger('keydown', { key: k, shiftKey })

describe('RadialHeatmapChart 時段選取、彙總方式', () => {
  it('平均與最大不把各格相加；combineCells 依筆數加權', () => {
    const mean = radialHeatmap(DATA, { ...F, aggregate: 'mean' })
    expect(mean.ringTotals).toEqual([2.5, 7])
    expect(mean.sectorTotals).toEqual([4, 1, 3, 8])
    expect(mean.total).toBe(4)
    expect(radialHeatmap(DATA, { ...F, aggregate: 'max' }).ringTotals).toEqual([4, 8])
    expect(radialHeatmap(DATA, { ...F, aggregate: 'sum' })).toMatchObject({ ringTotals: [10, 14], total: 24 })
    expect(radialHeatmap(DATA, { ...F, aggregate: 'count' })).toMatchObject({ ringTotals: [4, 2], total: 6 })
    expect(combineCells([], 'sum')).toBeNull()
  })

  it('radialSpan：可跨過起點，列出佔比與平均分布的比例；平均模式沒有佔比', () => {
    const r = radialHeatmap(DATA, { ...F, aggregate: 'sum' })
    expect(radialSpan(r, 3, 0)).toMatchObject({ sectors: [3, 0], value: 20, rest: 4, expected: 0.5, rings: [{ ring: '二', value: 14 }, { ring: '一', value: 6 }] })
    expect(radialSpan(r, 3, 0)!.share).toBeCloseTo(20 / 24)
    expect(radialSpan(r, 1, 0)!.sectors).toEqual([1, 2, 3, 0])
    expect(radialSpan(r, 1, 0)!.rest).toBeNull()
    expect(radialSpan(r, -1, 2)).toBeNull()
    expect(radialSpan(radialHeatmap(DATA, { ...F, aggregate: 'mean' }), 3, 0)).toMatchObject({ value: 5, rest: 2, share: null })
  })

  it('選單選時段：兩邊都選好才發出；外框、其他格變淡、文字；清除', async () => {
    mountIt({ spanSelectable: true })
    await w!.find('[data-span-from]').setValue('18')
    expect(w!.emitted('update:span')).toBeUndefined()
    expect(w!.find('[data-span-text]').exists()).toBe(false)
    await w!.find('[data-span-to]').setValue('0')
    expect(emitted('update:span')).toEqual([['18', '0']])
    expect(text()).toBe('18～0（2 格），合計 20 小時，佔 83%（平均分布是 50%），最高的是 二 14 小時')
    expect(w!.find('[data-span-outline]').exists()).toBe(true)
    expect(w!.find('[data-cell="0-1"]').attributes('opacity')).toBe('0.18')
    expect(w!.find('[data-cell="0-0"]').attributes('opacity')).toBe('1')
    await w!.setProps({ title: 'x' })
    expect(text()).toContain('18～0')
    await w!.find('[data-clear-span]').trigger('click')
    expect(emitted('update:span')[1]).toBeNull()
    expect(w!.find('p[aria-live]').text()).toBe('已取消選段')
  })

  it('Shift + 方向鍵選段（往左跨過起點也可以），回到起點取消；Esc 分層', async () => {
    mountIt({ spanSelectable: true })
    await key('ArrowUp')
    await key('ArrowLeft', true)
    await key('ArrowLeft', true)
    expect(emitted('update:span')).toEqual([['18', '0'], ['12', '0']])
    expect(w!.find('p[aria-live]').text()).toContain('12～0（3 格）')
    await key('ArrowRight', true)
    await key('ArrowRight', true)
    expect(emitted('update:span')[3]).toBeNull()
    await key('ArrowRight', true)
    expect(text()).toContain('0～6（2 格）')
    await key('Escape')
    expect(w!.find('[data-span-text]').exists()).toBe(true)
    await key('Escape')
    expect(w!.find('[data-span-text]').exists()).toBe(false)
  })

  it('切換彙總方式：強調的圈留著、標籤與單位跟著換；沒有數值欄位時不顯示切換', async () => {
    mountIt({ aggregateSwitchable: true, spanSelectable: true, span: ['18', '0'] })
    expect(w!.find('[data-aggregate="sum"]').attributes('aria-pressed')).toBe('true')
    await w!.find('[data-ring="一"]').trigger('click')
    expect(w!.find('[data-focus-text]').text()).toContain('一：合計 10 小時，最高在 0')
    await w!.find('[data-aggregate="mean"]').trigger('click')
    expect(emitted('update:aggregate')).toEqual(['mean'])
    expect(w!.find('[data-focus-text]').text()).toContain('一：平均 2.5 小時，最高在 0')
    expect(w!.find('[data-center]').text()).toContain('2.5')
    expect(text()).toBe('18～0（2 格），平均 5 小時，其他 2 小時，最高的是 二 7 小時')
    await w!.find('[data-cell="0-0"]').trigger('mouseenter')
    expect(w!.find('[data-tooltip]').text()).not.toContain('佔該圈')
    await w!.find('[data-aggregate="count"]').trigger('click')
    expect(w!.find('[data-peak]').text()).toContain('2 筆')
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('合計 6 筆')
    await w!.setProps({ valueField: '' })
    expect(w!.find('[data-aggregate-switch]').exists()).toBe(false)
  })
})
