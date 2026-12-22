import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import PolarAreaChart from '@/components/library/charts/PolarAreaChart.vue'
import { polarAreaSectors, polarRangeIndices, summarizePolarRange } from '@/components/library'

// 合計 24，平均 4
const DATA = [2, 4, 6, 8, 3, 1].map((value, i) => ({ label: `${i}時`, value }))

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(PolarAreaChart, { props: { data: DATA, selectable: true, ...props }, attachTo: document.body }))
const hit = (i: number, shiftKey = false) => w!.findAll('path[data-hit]')[i].trigger('click', { shiftKey })
const key = (k: string, shiftKey = false) => w!.find('[data-plot]').trigger('keydown', { key: k, shiftKey })
const inRange = () => w!.findAll('[data-sector]').map((s, i) => (s.attributes('data-in-range') === undefined ? -1 : i)).filter((i) => i >= 0)
const last = () => w!.emitted('update:range')?.at(-1)?.[0]
const label = () => w!.find('[data-range-label]').text()

describe('PolarAreaChart 區段選取', () => {
  it('工具函式：順時針、跨過頭尾、不合法時為空', () => {
    expect(polarRangeIndices([1, 3], 6)).toEqual([1, 2, 3])
    expect(polarRangeIndices([4, 1], 6)).toEqual([4, 5, 0, 1])
    expect(polarRangeIndices([2, 1], 6)).toHaveLength(6)
    expect(polarRangeIndices([0, 6], 6)).toEqual([])
    expect(polarRangeIndices([0.5, 2], 6)).toEqual([])
    expect(polarRangeIndices(null, 6)).toEqual([])
    const s = summarizePolarRange(polarAreaSectors(DATA).sectors, [4, 1])!
    expect(s).toMatchObject({ from: '4時', to: '1時', count: 4, total: 10, mean: 2.5, overallMean: 4 })
    expect(s.share).toBeCloseTo(10 / 24)
    expect(s.vsAverage).toBeCloseTo(-0.375)
    expect(summarizePolarRange(polarAreaSectors(DATA.map((d) => ({ ...d, value: 0 }))).sectors, [0, 1])).toMatchObject({ share: 0, vsAverage: null })
  })

  it('沒開 selectable 時點擊只發 sector-click', async () => {
    mountIt({ selectable: false, range: [1, 2] })
    expect(w!.find('[data-range-panel]').exists()).toBe(false)
    expect(inRange()).toEqual([])
    await hit(1)
    expect(w!.emitted('sector-click')).toHaveLength(1)
    expect(last()).toBeUndefined()
  })

  it('點一段選取、Shift + 點延伸、再點同一段取消', async () => {
    mountIt()
    expect(w!.find('[data-range-hint]').exists()).toBe(true)
    await hit(4)
    expect(last()).toEqual([4, 4])
    expect(label()).toBe('4時')
    await hit(1, true)
    expect(last()).toEqual([4, 1])
    expect(inRange()).toEqual([0, 1, 4, 5])
    expect(label()).toBe('4時 → 1時（4 段）')
    expect(w!.find('[data-range-stats]').text()).toContain('比整體平均低')
    expect(w!.find('[data-range-band]').exists()).toBe(true)
    await hit(2)
    await hit(2)
    expect(last()).toBeNull()
    expect(w!.find('[data-range-band]').exists()).toBe(false)
  })

  it('鍵盤：Shift + 方向鍵延伸與縮短、到底就停、Esc 分層清除', async () => {
    mountIt()
    await key('ArrowRight', true)
    expect(last()).toEqual([0, 0])
    await key('ArrowLeft', true)
    expect(last()).toEqual([0, 0])
    for (let i = 0; i < 8; i++) await key('ArrowRight', true)
    expect(last()).toEqual([0, 5])
    // 全選時就是整體平均，不比較
    expect(w!.find('[data-range-stats]').text()).not.toContain('整體平均')
    await key('ArrowLeft', true)
    expect(last()).toEqual([0, 4])
    await key('Escape')
    expect(inRange()).toHaveLength(5)
    await key('Escape')
    expect(last()).toBeNull()
  })

  it('v-model、索引超出範圍當作沒選、清除按鈕與方法', async () => {
    mountIt({ range: [2, 3] })
    expect(inRange()).toEqual([2, 3])
    await w!.setProps({ range: [2, 9] })
    expect(w!.find('[data-range-hint]').exists()).toBe(true)
    const api = w!.vm as unknown as { setRange: (r: [number, number] | null) => void; rangeSummary: () => { total: number } | null }
    api.setRange([3, 3])
    expect(api.rangeSummary()?.total).toBe(8)
    await w!.vm.$nextTick()
    await w!.find('[data-clear-range]').trigger('click')
    expect(last()).toBeNull()
    expect(api.rangeSummary()).toBeNull()
  })
})
