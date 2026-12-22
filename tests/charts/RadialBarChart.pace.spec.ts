import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import RadialBarChart from '@/components/library/charts/RadialBarChart.vue'
import { radialItems, radialPace } from '@/components/library'

const DATA = [
  { name: 'L1', value: 66, target: 100 },
  { name: 'L2', value: 57, target: 100 },
  { name: 'L3', value: 30, target: 100 },
  { name: 'L4', value: 70 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(RadialBarChart, { props: { data: DATA, duration: 0, ...props }, attachTo: document.body }))
const ring = (n: string) => w!.find(`[data-ring="${n}"]`)
const key = (k: string) => w!.find('[data-plot]').trigger('keydown', { key: k })
const lines = () => w!.findAll('[data-detail-line]').map((x) => x.text())
const bright = () => w!.findAll('[data-ring]').filter((g) => (g.element as SVGElement).style.opacity === '1').map((g) => g.attributes('data-ring'))

describe('RadialBarChart 時間進度與篩選', () => {
  it('radialPace 與 radialItems 的 pace', () => {
    expect([radialPace(0.6), radialPace(1.4), radialPace(0), radialPace(null), radialPace(Number.NaN)]).toEqual([0.6, 1, null, null, null])
    const it = radialItems(DATA, { pace: 0.6 })
    expect(it.map((x) => x.status)).toEqual(['good', 'warning', 'critical', 'none'])
    expect(it[0]).toMatchObject({ ratio: 0.66, expected: 60 })
    expect(it[0].forecast).toBeCloseTo(110)
    expect(it[3].expected).toBeUndefined()
    expect('expected' in radialItems(DATA)[0]).toBe(false)
  })

  it('pace：狀態、抬頭、刻度與文字改成跟上進度；1 時不畫重疊的刻度', async () => {
    mountIt({ pace: 0.6 })
    expect(ring('L1').attributes('data-status')).toBe('good')
    expect(w!.find('[data-met]').text()).toContain('跟上進度 1 / 3')
    expect(w!.find('[data-pace]').text()).toBe('時間進度 60%')
    expect(w!.findAll('[data-pace-tick]')).toHaveLength(3)
    expect(w!.find('[data-center]').text()).toContain('1 / 3')
    await ring('L3').trigger('mouseenter')
    expect(w!.find('[data-tooltip]').text()).toContain('落後')
    await w!.setProps({ pace: 1 })
    expect(w!.findAll('[data-pace-tick]')).toHaveLength(0)
    expect(ring('L1').attributes('data-status')).toBe('critical')
  })

  it('detail：差距、此刻應有與預估；沒有目標時只列數值', async () => {
    mountIt({ pace: 0.6, detail: true, unit: 'pcs' })
    expect(w!.find('[data-detail-hint]').exists()).toBe(true)
    await ring('L3').trigger('click')
    expect(lines()).toEqual(['30 pcs / 100 pcs', '距目標還差 70 pcs', '此刻應有 60 pcs，落後 30 pcs', '照目前速度，結束時約 50 pcs（達成 50%）'])
    expect(w!.find('p[aria-live]').text()).toContain('距目標還差 70 pcs')
    await ring('L4').trigger('click')
    expect(lines()).toEqual(['70 pcs'])
    await w!.find('[data-clear-selected]').trigger('click')
    expect(w!.emitted('update:selected')!.at(-1)).toEqual([null])
    await w!.setProps({ pace: null, selected: 'L1' })
    expect(lines()).toEqual(['66 pcs / 100 pcs', '距目標還差 34 pcs'])
  })

  it('估算值：小數目標不取整數', async () => {
    mountIt({ data: [{ name: 'A', value: 0.31, target: 0.8 }], pace: 0.5, detail: true, selected: 'A' })
    expect(lines()[2]).toBe('此刻應有 0.4，落後 0.09')
    expect(lines()[3]).toContain('0.62')
  })

  it('狀態篩選：突顯、中央數量、方向鍵只走符合的、沒有符合時不套用', async () => {
    mountIt({ data: [...DATA, { name: 'L5', value: 20, target: 100 }], pace: 0.6, filterable: true })
    expect(w!.findAll('[data-status-chip]').map((b) => b.attributes('data-status-chip'))).toEqual(['critical', 'warning', 'good'])
    await w!.find('[data-status-chip="critical"]').trigger('click')
    expect(w!.emitted('update:statusFilter')!.at(-1)).toEqual(['critical'])
    expect(bright()).toEqual(['L3', 'L5'])
    expect(w!.find('[data-center]').text()).toBe('2落後')
    await key('ArrowDown')
    await key('ArrowDown')
    expect(w!.emitted('item-hover')!.map((e) => (e[0] as { name: string } | null)?.name)).toEqual(['L3', 'L5'])
    await key('Escape')
    // 全部跟上時，還留著的「落後」篩選不套用
    await w!.setProps({ data: DATA.map((d) => ({ ...d, value: 90 })) })
    expect(bright()).toHaveLength(4)
  })

  it('Esc 依序關閉提示、取消篩選、清除選取；沒綁 selected 也記得選取', async () => {
    mountIt({ filterable: true })
    await key('ArrowDown')
    await key('Enter')
    expect(ring('L1').attributes('data-selected')).toBe('')
    ;(w!.vm as unknown as { setStatusFilter: (s: string) => void }).setStatusFilter('critical')
    await key('Escape')
    expect(w!.emitted('update:statusFilter')).toHaveLength(1)
    await key('Escape')
    expect(w!.emitted('update:statusFilter')!.at(-1)).toEqual([null])
    expect(ring('L1').attributes('data-selected')).toBe('')
    await key('Escape')
    expect(ring('L1').attributes('data-selected')).toBeUndefined()
  })
})
