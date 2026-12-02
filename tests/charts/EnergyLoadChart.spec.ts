import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import EnergyLoadChart from '@/components/library/charts/EnergyLoadChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { EnergyInterval } from '@/components/library/charts/utils/energyLoad'

// 2026-11-23 是星期一；兩天、每小時一筆（intervalMinutes 60）
const twoDays: EnergyInterval[] = []
for (let d = 0; d < 2; d++) {
  for (let hr = 0; hr < 24; hr++) {
    let kw = hr >= 8 && hr < 17 ? 800 : 300
    if (d === 1 && hr === 14) kw = 950
    twoDays.push({ t: new Date(2026, 10, 23 + d, hr), kw })
  }
}
const oneDay = twoDays.slice(0, 24)

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(EnergyLoadChart, { props: { data: twoDays, intervalMinutes: 60, contractKw: 900, ...props }, attachTo: document.body }))
function pointer(type: string, clientX: number) {
  const ev = new Event(type)
  Object.defineProperty(ev, 'clientX', { value: clientX })
  w!.find('[data-hit]').element.dispatchEvent(ev)
  return nextTick()
}

describe('EnergyLoadChart', () => {
  it('摘要、時段電費、底色、超約與最高需量', () => {
    mountIt({ title: 'Plant' })
    expect(w!.find('h3').text()).toBe('Plant')
    // 每天 9 × 800 + 15 × 300 = 11700；第二天多 150
    expect(w!.find('[data-kwh]').text()).toBe('23,550 度')
    expect(w!.find('[data-max]').text()).toContain('950 kW')
    expect(w!.find('[data-load-factor]').text()).toBe(`${Math.round((23550 / 48 / 950) * 100)}%`)
    expect(w!.find('[data-over]').text()).toBe('1 個區間，最高 950 kW（超出 50 kW）')
    expect(w!.findAll('[data-period]').map((x) => x.attributes('data-period'))).toEqual(['peak', 'mid', 'off'])
    expect(w!.find('[data-period="peak"]').text()).toContain('尖峰')
    expect(w!.findAll('[data-band]').length).toBeGreaterThan(4)
    expect(w!.findAll('[data-over-mark]')).toHaveLength(1)
    expect(w!.find('[data-max-mark]').exists()).toBe(true)
    expect(w!.find('[data-contract]').text()).toBe('契約容量 900 kW')
    expect(w!.find('[data-line]').attributes('d')).toMatch(/^M/)
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('超約 1 個區間')
    // 多天：每天一個刻度
    expect(w!.find('[data-plot]').text()).toContain('11/23')
  })

  it('每日疊圖：切換、預設強調最高需量那天、點日期、讀值', async () => {
    mountIt()
    expect(w!.find('[data-days]').exists()).toBe(false)
    await w!.find('[data-view="overlay"]').trigger('click')
    expect(w!.emitted('update:view')![0]).toEqual(['overlay'])
    expect(w!.find('[data-view="overlay"]').attributes('aria-pressed')).toBe('true')
    expect(w!.findAll('[data-day-line]')).toHaveLength(2)
    expect(w!.find('[data-day="2026-11-24"]').attributes('aria-pressed')).toBe('true')
    expect(w!.find('[data-day-line="2026-11-24"]').attributes('stroke-width')).toBe('2.5')
    expect(w!.find('[data-plot]').text()).toContain('12:00')
    await w!.find('[data-day="2026-11-23"]').trigger('click')
    expect(w!.find('[data-day="2026-11-23"]').attributes('aria-pressed')).toBe('true')
    // 讀值：jsdom 的 getBoundingClientRect 是 0，clientX 直接對應到繪圖區的 x
    await pointer('pointermove', 0)
    expect(w!.find('[data-readout]').text()).toContain('300 kW · 離峰')
    await pointer('pointerleave', 0)
    expect(w!.find('[data-readout]').text()).toBe('')
    await w!.find('[data-view="timeline"]').trigger('click')
    expect(w!.emitted('update:view')![1]).toEqual(['timeline'])
    expect(w!.find('[data-line]').exists()).toBe(true)
    // 外部改 view
    await w!.setProps({ view: 'overlay' })
    expect(w!.find('[data-days]').exists()).toBe(true)
  })

  it('時間軸讀值', async () => {
    mountIt({ width: 900 })
    await pointer('pointermove', 9999)
    expect(w!.find('[data-readout]').text()).toContain('300 kW')
    await pointer('pointermove', 0)
    expect(w!.find('[data-readout]').text()).toMatch(/00:00 · 300 kW · 離峰$/)
  })

  it('單日、沒有電價、沒有契約、空資料、自訂時段顏色、格式、expose、英文', async () => {
    mountIt({ data: oneDay, view: 'overlay', tou: [], contractKw: null, width: 340 })
    expect(w!.find('[data-view]').exists()).toBe(false)
    expect(w!.find('[data-line]').exists()).toBe(true)
    expect(w!.find('[data-cost]').exists()).toBe(false)
    expect(w!.find('[data-periods]').exists()).toBe(false)
    expect(w!.find('[data-band]').exists()).toBe(false)
    expect(w!.find('[data-over]').exists()).toBe(false)
    expect(w!.find('[data-contract]').exists()).toBe(false)
    expect(w!.find('[data-plot]').text()).toContain(':00')
    const vm = w!.vm as unknown as { stats: () => { maxKw: number }; cost: () => { cost: number }; over: () => { count: number } }
    expect(vm.stats().maxKw).toBe(800)
    expect(vm.cost().cost).toBe(0)
    expect(vm.over().count).toBe(0)
    w!.unmount()
    mountIt({ data: oneDay, width: 1400, tou: [{ key: 'flat', label: 'Flat', rate: 2, ranges: [[0, 24]] }], costFormat: (v: number) => `$${v}` })
    expect(w!.find('[data-cost]').text()).toBe(`$${11700 * 2}`)
    expect(w!.find('[data-period="flat"]').text()).toContain('Flat')
    w!.unmount()
    mountIt({ data: twoDays, width: 400, height: 200 })
    await w!.find('[data-view="overlay"]').trigger('click')
    expect(w!.find('[data-plot]').text()).toContain('24:00')
    w!.unmount()
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有用電資料')
    expect(w!.find('[data-plot]').exists()).toBe(false)
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(EnergyLoadChart, { data: oneDay, intervalMinutes: 60 }) }) })
    expect(w.find('[data-kwh]').text()).toBe('11,700 kWh')
    expect(w.find('[data-period="off"]').text()).toContain('Off-peak')
  })
})
