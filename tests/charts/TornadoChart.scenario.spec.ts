import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import TornadoChart from '@/components/library/charts/TornadoChart.vue'
import { tornadoCombined, tornadoRows, tornadoScenario, tornadoSideAt } from '@/components/library'

const DATA = [
  { name: '單價', low: 970, high: 1030 },
  { name: '成本', low: 1040, high: 960 },
  { name: '匯率', low: 1005, high: 1010 },
]
const OPT = { labelField: 'name', lowField: 'low', highField: 'high' }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(TornadoChart, { props: { data: DATA, baseline: 1000, width: 600, ...props }, attachTo: document.body }))
const hit = (i: number, side: 'left' | 'right') => w!.find(`[data-row="${i}"] [data-hit="${side}"]`)
const key = (k: string) => w!.find('[data-plot]').trigger('keydown', { key: k })
const emitted = () => w!.emitted('update:scenario')!.map((e) => e[0])

describe('TornadoChart 合併範圍與試算', () => {
  it('工具函式：均方根、極端、試算、左右側對應的輸入', () => {
    const rows = tornadoRows(DATA, OPT)
    const c = tornadoCombined(rows, 1000)
    // 往下 30、40 → 50；往上 30、40、10
    expect(c.rss[0]).toBeCloseTo(950)
    expect(c.rss[1]).toBeCloseTo(1000 + Math.sqrt(900 + 1600 + 100))
    expect(c.worst).toEqual([930, 1080])
    expect(tornadoScenario(rows, 1000, { 0: 'low', 1: 'high' })).toBe(930)
    expect(tornadoScenario(rows, 1000, {})).toBeNull()
    expect(tornadoScenario(rows, 1000, { 9: 'low' })).toBeNull()
    expect([tornadoSideAt(rows[1], 1000, true), tornadoSideAt(rows[1], 1000, false)]).toEqual(['high', 'low'])
    // 兩種輸入都讓結果變高：左側沒有對應，右側取影響大的
    expect([tornadoSideAt(rows[2], 1000, true), tornadoSideAt(rows[2], 1000, false)]).toEqual([null, 'high'])
  })

  it('showCombined：多一列合併範圍；會越過目標時提醒', async () => {
    mountIt({ showCombined: true, target: 955, unit: '元' })
    expect(w!.find('[data-combined-text]').text()).toBe('全部同時變動（假設互相獨立）：均方根合併 950～1,051 元，全部偏到極端 930～1,080 元，合併後可能越過目標')
    expect(w!.findAll('[data-crosses]')).toHaveLength(0)
    const bar = w!.find('[data-combined-bar]')
    expect(Number(bar.attributes('width'))).toBeGreaterThan(0)
    await w!.setProps({ target: 900 })
    expect(w!.find('[data-combined-crosses]').exists()).toBe(false)
  })

  it('點左右側加入試算、再點取消；不會變成選取', async () => {
    mountIt({ scenarioSelectable: true, lowLabel: '偏低', highLabel: '偏高' })
    expect(w!.find('[data-scenario-hint]').exists()).toBe(true)
    await hit(0, 'left').trigger('click')
    await hit(1, 'left').trigger('click')
    expect(emitted()).toEqual([{ 0: 'low' }, { 0: 'low', 1: 'high' }])
    expect(w!.find('[data-scenario-text]').text()).toBe('試算 成本 偏高、單價 偏低 → 930（−70）')
    expect(w!.find('[data-scenario-line]').exists()).toBe(true)
    expect(w!.emitted('update:selected')).toBeUndefined()
    // 換到另一側是改方向，同一側再點是取消
    await hit(0, 'right').trigger('click')
    await hit(0, 'right').trigger('click')
    expect(emitted().slice(2)).toEqual([{ 0: 'high', 1: 'high' }, { 1: 'high' }])
    // 匯率左側沒有影響
    await hit(2, 'left').trigger('click')
    expect(emitted()).toHaveLength(4)
    await w!.find('[data-clear-scenario]').trigger('click')
    expect(emitted()[4]).toEqual({})
  })

  it('鍵盤 ← → 加入試算，Esc 依序清除；沒開啟時沒有作用', async () => {
    mountIt({ scenarioSelectable: true })
    await key('ArrowDown') // 成本（擺幅最大）
    await key('ArrowRight')
    expect(emitted()).toEqual([{ 1: 'low' }])
    await key('Escape')
    await key('Escape')
    expect(emitted()[1]).toEqual({})
    w!.unmount()
    mountIt({ scenario: { 0: 'low' } })
    expect(w!.find('[data-hit]').exists()).toBe(false)
    expect(w!.find('[data-scenario-line]').exists()).toBe(false)
    await key('ArrowDown')
    await key('ArrowRight')
    expect(w!.emitted('update:scenario')).toBeUndefined()
  })
})
