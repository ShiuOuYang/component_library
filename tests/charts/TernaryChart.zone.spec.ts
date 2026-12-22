import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import TernaryChart from '@/components/library/charts/TernaryChart.vue'
import { ternaryDistance, ternaryNearest, ternaryPaths, ternaryPoints, ternaryZoneGroups } from '@/components/library'

const DATA = [
  { label: 'M1', g: 'A', a: 80, b: 15, c: 5 },
  { label: 'M2', g: 'A', a: 60, b: 30, c: 10 },
  { label: 'M3', g: 'B', a: 85, b: 10, c: 5 },
  { label: 'M4', g: 'B', a: 40, b: 20, c: 40 },
  { label: 'M5', g: 'C', a: 50, b: 40, c: 10 },
]
const F = { aField: 'a', bField: 'b', cField: 'c', labelField: 'label', groupField: 'g' }
const P = ternaryPoints(DATA, F)
const ZONES = [{ axis: 'a', min: 0.75, label: '運轉高', tone: 'good' }, { axis: 'c', min: 0.3 }]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(TernaryChart, { props: { data: DATA, ...F, aLabel: '運轉', bLabel: '待機', cLabel: '停機', ...props }, attachTo: document.body }))
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const key = (k: string) => w!.find('[data-plot]').trigger('keydown', { key: k })
const opacity = (label: string) => (w!.findAll(`[data-point="${label}"] circle`)[1].element as unknown as SVGElement).style.opacity
const live = () => w!.find('p[aria-live]').text()

describe('TernaryChart 區域篩選、目標、路徑', () => {
  it('計算：差距、依差距排序、各群組落點、路徑', () => {
    expect(ternaryDistance({ a: 0.8, b: 0.1, c: 0.1 }, { a: 0.7, b: 0.2, c: 0.1 })).toBeCloseTo(0.1)
    expect(ternaryNearest(P, { a: 0.85, b: 0.1, c: 0.05 }).map((n) => n.point.label)).toEqual(['M3', 'M1', 'M2', 'M5', 'M4'])
    expect(ternaryZoneGroups(P, { axis: 'a', min: 0.75 })).toEqual([{ group: 'A', count: 1, total: 2 }, { group: 'B', count: 1, total: 2 }, { group: 'C', count: 0, total: 1 }])
    const paths = ternaryPaths(P)
    expect(paths.map((p) => p.group)).toEqual(['A', 'B'])
    expect(paths[0].diff.a).toBeCloseTo(-0.2)
    expect(paths[0].diff.b).toBeCloseTo(0.15)
  })

  it('點標題列的區域篩選：其他點變淡、列出各群組；再點一次取消；沒開時只是文字', async () => {
    mountIt({ zones: ZONES })
    expect(w!.find('[data-zone-count]').element.tagName).toBe('SPAN')
    await w!.setProps({ zoneSelectable: true })
    const zone = () => w!.findAll('[data-zone-count]')[0]
    expect(zone().element.tagName).toBe('BUTTON')
    expect(zone().attributes('type')).toBe('button')
    await zone().trigger('click')
    expect(emitted('update:zone')).toEqual([0])
    expect(zone().attributes('aria-pressed')).toBe('true')
    expect(w!.find('[data-zone-text]').text()).toContain('運轉高：A 1 / 2、B 1 / 2、C 0 / 1')
    expect([opacity('M1'), opacity('M2'), opacity('M3')]).toEqual(['0.9', '0.2', '0.9'])
    await w!.setProps({ title: 'x' })
    expect(w!.find('[data-zone-text]').exists()).toBe(true)
    await zone().trigger('click')
    expect(emitted('update:zone')[1]).toBeNull()
    expect(live()).toBe('已取消篩選區域')
    expect(opacity('M2')).toBe('0.9')
  })

  it('沒有分群時列出名稱；Esc 依序關閉提示、取消篩選、清選取', async () => {
    mountIt({ zones: ZONES, zoneSelectable: true, zone: 1, groupField: '', selected: 'M4' })
    expect(w!.find('[data-zone-text]').text()).toContain('停機 ≥ 30%：M4')
    await key('Home')
    await key('Escape')
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    expect(w!.find('[data-zone-text]').exists()).toBe(true)
    await key('Escape')
    expect(w!.find('[data-zone-text]').exists()).toBe(false)
    expect(w!.emitted('update:selected')).toBeUndefined()
    await key('Escape')
    expect(emitted('update:selected')).toEqual([null])
  })

  it('目標：換算成佔比、最接近與最遠、提示列出每個成分的差', async () => {
    mountIt({ target: { a: 170, b: 20, c: 10 }, targetLabel: '年度目標' })
    expect(w!.find('[data-target-text]').text()).toBe('最接近目標：M3（差 0%），最遠：M4（差 45%）')
    expect(w!.find('[data-target-line]').exists()).toBe(false)
    await w!.find('[data-point="M1"]').trigger('mouseenter')
    expect(w!.findAll('[data-target-diff]').map((e) => e.text())).toEqual(['−5%', '+5%', '±0%'])
    expect(w!.find('[data-target-distance]').text()).toBe('與年度目標共差 5%')
    expect(w!.find('[data-target-line]').exists()).toBe(true)
    await w!.setProps({ target: { a: 0, b: 0, c: 0 } })
    expect(w!.find('[data-target]').exists()).toBe(false)
    expect(w!.find('[data-target-text]').exists()).toBe(false)
  })

  it('路徑：只有一點的群組不畫；箭頭、頭尾差；滑過圖例時其他路徑變淡', async () => {
    mountIt({ showPath: true })
    expect(w!.findAll('[data-path]').map((e) => e.attributes('data-path'))).toEqual(['A', 'B'])
    expect(w!.find('[data-path-text="A"]').text()).toBe('A M1 → M2：運轉 −20%、待機 +15%、停機 +5%')
    expect(w!.findAll('[data-path-arrow]')).toHaveLength(2)
    await w!.find('[data-group="A"]').trigger('mouseenter')
    expect((w!.find('[data-path="B"]').element as unknown as SVGElement).style.opacity).toBe('0.15')
  })
})
