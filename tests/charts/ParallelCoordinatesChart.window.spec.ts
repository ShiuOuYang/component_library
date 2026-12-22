import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ParallelCoordinatesChart from '@/components/library/charts/ParallelCoordinatesChart.vue'
import { bestWindow, compareOutcome, type ParallelAxis } from '@/components/library'

/** 溫度 50 附近良率最高；速度和良率無關 */
const DATA = Array.from({ length: 50 }, (_, i) => ({ id: `r${i}`, temp: i * 2, speed: (i * 37) % 50, yield: 100 - Math.abs(i * 2 - 50) }))
const AXES: ParallelAxis[] = [
  { key: 'temp', label: '溫度', unit: '°C' },
  { key: 'speed', label: '速度', reverse: true },
  { key: 'yield', label: '良率', unit: '%' },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(ParallelCoordinatesChart, { props: { data: DATA, axes: AXES, ...props }, attachTo: document.body }))
type Brushes = Record<string, [number, number]>
const lastBrush = () => {
  const l = w!.emitted('update:brushes') ?? []
  return l[l.length - 1]?.[0] as Brushes
}

describe('平行座標工具', () => {
  it('compareOutcome：選到與其他的平均；沒有其他時為 null', () => {
    const r = compareOutcome(DATA, { temp: [40, 60] }, 'yield')!
    expect([r.n, r.rest]).toEqual([11, 39])
    expect(r.mean).toBeGreaterThan(r.restMean)
    expect(compareOutcome(DATA, {}, 'yield')).toBeNull()
  })
  it('bestWindow：只框集中的參數；越低越好時取另一頭', () => {
    const b = bestWindow(DATA, ['temp', 'speed', 'yield'], 'yield')
    expect(Object.keys(b)).toEqual(['temp'])
    expect(b.temp[0]).toBeGreaterThan(38)
    expect(b.temp[1]).toBeLessThan(62)
    // 良率最低的在溫度兩端，不集中
    expect(bestWindow(DATA, ['temp'], 'yield', { higherIsBetter: false })).toEqual({})
    expect(bestWindow([], ['temp'], 'yield')).toEqual({})
  })
})

describe('ParallelCoordinatesChart 結果比較、找範圍、反轉', () => {
  it('window-finder 一鍵框出範圍，並寫出結果差多少與框選標籤', async () => {
    mountIt({ outcome: 'yield', windowFinder: true, showBrushList: true })
    const btn = w!.find('[data-find-window]')
    expect(btn.text()).toBe('框出良率最高 20% 的參數範圍')
    expect(w!.find('[data-outcome]').exists()).toBe(false)
    await btn.trigger('click')
    expect(Object.keys(lastBrush())).toEqual(['temp'])
    expect(w!.find('[data-outcome]').text()).toMatch(/^良率平均 [\d.]+ %，其他 [\d.]+ %（\+[\d.]+）$/)
    expect(w!.find('[data-live]').text()).toBe('已框選 溫度')
    const chip = w!.find('[data-brush-chip="temp"]')
    expect(chip.text()).toContain('溫度')
    await chip.find('button').trigger('click')
    expect(lastBrush()).toEqual({})
    expect(w!.find('[data-brush-chip]').exists()).toBe(false)
  })

  it('找不到集中的範圍：說明，不動原本的框選；windowFields 限制要看的軸', async () => {
    mountIt({ outcome: 'yield', windowFinder: true, windowFields: ['speed'], brushes: { temp: [0, 20] } })
    await w!.find('[data-find-window]').trigger('click')
    expect(w!.find('[data-find-none]').exists()).toBe(true)
    expect(w!.emitted('update:brushes')).toBeUndefined()
    ;(w!.vm as unknown as { clearBrushes: () => void }).clearBrushes()
    await w!.vm.$nextTick()
    expect(w!.find('[data-find-none]').exists()).toBe(false)
  })

  it('reversible：R 鍵或連點兩下反轉，送出 update:reversed；沒開時不動', async () => {
    mountIt({ reversible: true })
    const titles = () => w!.findAll('g[role="button"]')
    await titles()[0].trigger('keydown', { key: 'r' })
    expect(w!.emitted('update:reversed')).toEqual([[['temp', 'speed']]])
    expect(titles()[0].text()).toContain('↓')
    await titles()[1].trigger('dblclick')
    expect(w!.emitted('update:reversed')![1]).toEqual([['temp']])
    expect(w!.find('[data-live]').text()).toBe('速度：大的在上面')
    await w!.setProps({ reversed: [] })
    expect(titles()[0].text()).not.toContain('↓')
    w!.unmount()
    mountIt()
    await w!.findAll('g[role="button"]')[0].trigger('keydown', { key: 'r' })
    expect(w!.emitted('update:reversed')).toBeUndefined()
  })
})
