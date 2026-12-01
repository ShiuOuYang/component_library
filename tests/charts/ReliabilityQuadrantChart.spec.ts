import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ReliabilityQuadrantChart from '@/components/library/charts/ReliabilityQuadrantChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { FailureEvent } from '@/components/library/charts/utils/reliability'

const H = 3_600_000
const T0 = Date.parse('2026-01-01T00:00:00Z')
const ev = (equipment: string, startH: number, durH: number): FailureEvent => ({ equipment, start: T0 + startH * H, end: T0 + (startH + durH) * H })
// 期間 200 小時
const EVENTS: FailureEvent[] = [
  // CRIT：常壞又難修（4 次、每次 5 h）
  ev('CRIT', 10, 5), ev('CRIT', 60, 5), ev('CRIT', 110, 5), ev('CRIT', 160, 5),
  // REL：常壞但好修（5 次、每次 0.5 h）
  ev('REL', 5, 0.5), ev('REL', 40, 0.5), ev('REL', 80, 0.5), ev('REL', 120, 0.5), ev('REL', 170, 0.5),
  // MAINT：少壞但難修（1 次 8 h）
  ev('MAINT', 50, 8),
  // GOOD：少壞好修（1 次 0.5 h）
  ev('GOOD', 30, 0.5),
]
const PERIODS = [
  { label: 'P1', start: T0, end: T0 + 100 * H },
  { label: 'P2', start: T0 + 100 * H, end: T0 + 200 * H },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const selected = ref<string | null | undefined>(undefined)
  const comp = () =>
    h(ReliabilityQuadrantChart, {
      events: EVENTS,
      start: T0,
      end: T0 + 200 * H,
      width: 640,
      ...(selected.value !== undefined ? { selected: selected.value } : {}),
      'onUpdate:selected': (v: string | null) => (selected.value = v),
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { selected, inner: () => wrapper!.findComponent(ReliabilityQuadrantChart) }
}
const pt = (eq: string) => wrapper!.find(`[data-eq="${eq}"]`)

describe('ReliabilityQuadrantChart', () => {
  it('象限、摘要、圖例、未故障清單', () => {
    mountIt({ title: '可靠度', equipments: ['IDLE'], targetMtbf: 60, targetMttr: 2 })
    expect(pt('CRIT').attributes('data-quadrant')).toBe('critical')
    expect(pt('REL').attributes('data-quadrant')).toBe('reliability')
    expect(pt('MAINT').attributes('data-quadrant')).toBe('maintainability')
    expect(pt('GOOD').attributes('data-quadrant')).toBe('good')
    expect(wrapper!.find('[data-summary]').text()).toContain('60.0 h')
    expect(wrapper!.find('[data-critical-count]').text()).toBe('1 台優先處理')
    expect(wrapper!.find('[data-no-failure]').text()).toBe('期間內未故障：IDLE')
    expect(pt('CRIT').attributes('aria-label')).toBe('CRIT：常壞又難修，故障 4 次，MTBF 45.0 h，MTTR 5.0 h，可用度 90.0%')
    expect(wrapper!.find('[data-legend]').text()).toContain('優先處理')
    expect(wrapper!.find('svg').attributes('aria-label')).toBe('可靠度')
  })

  it('提示框、選取與軌跡', async () => {
    const { selected, inner } = mountIt({ periods: PERIODS })
    await pt('CRIT').trigger('mouseenter')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('CRIT')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('90.0%')
    await pt('CRIT').trigger('mouseleave')
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    await pt('GOOD').trigger('focus')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('GOOD')
    await pt('GOOD').trigger('blur')
    // 選取
    await pt('CRIT').trigger('click')
    expect(selected.value).toBe('CRIT')
    expect(pt('CRIT').attributes('aria-pressed')).toBe('true')
    expect(wrapper!.find('[data-trail]').exists()).toBe(true)
    expect(wrapper!.text()).toContain('已選取 CRIT')
    // 只有一期有故障：沒有軌跡
    await pt('MAINT').trigger('keydown', { key: 'Enter' })
    expect(selected.value).toBe('MAINT')
    expect(wrapper!.find('[data-trail]').exists()).toBe(false)
    expect(wrapper!.find('[data-no-trail]').exists()).toBe(true)
    // 再按一次取消
    await pt('MAINT').trigger('keydown', { key: ' ' })
    expect(selected.value).toBeNull()
    expect(wrapper!.text()).toContain('已取消選取')
    expect(inner().emitted('update:selected')).toHaveLength(3)
  })

  it('沒有故障、沒有資料、expose、英文', () => {
    mountIt({ events: [], equipments: ['A'] })
    expect(wrapper!.text()).toContain('觀察期間內沒有故障紀錄')
    wrapper!.unmount()
    mountIt({ events: [] })
    expect(wrapper!.text()).toContain('沒有設備資料')
    wrapper!.unmount()
    const { inner } = mountIt({ autoResize: true, selected: 'REL' }, enUS)
    expect(pt('REL').attributes('aria-pressed')).toBe('true')
    const api = inner().vm as unknown as { stats: () => unknown[]; targets: () => { mtbf: number }; quadrant: (eq: string) => string | null }
    expect(api.stats()).toHaveLength(4)
    expect(api.targets().mtbf).toBeGreaterThan(0)
    expect(api.quadrant('nope')).toBeNull()
    expect(api.quadrant('CRIT')).toBe('critical')
    expect(wrapper!.find('[data-legend]').text()).toContain('Top priority')
  })
})
