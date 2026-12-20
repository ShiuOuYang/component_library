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

  it('象限篩選：圖例按鈕、淡化其他象限、依停機時間列出設備並可選取、v-model:quadrant、Esc 分層', async () => {
    const { selected, inner } = mountIt({ targetMtbf: 60, targetMttr: 2 })
    const f = wrapper!.find('[data-quadrant-filter="critical"]')
    expect(f.text()).toContain('優先處理')
    expect(f.text()).toContain('1')
    await f.trigger('click')
    expect(inner().emitted('update:quadrant')![0]).toEqual(['critical'])
    expect(f.attributes('aria-pressed')).toBe('true')
    expect(pt('REL').attributes('data-dimmed')).toBe('true')
    expect(pt('CRIT').attributes('data-dimmed')).toBeUndefined()
    expect(wrapper!.find('[data-quadrant-title]').text()).toBe('常壞又難修：1 台，依停機時間')
    expect(wrapper!.find('[data-list-eq="CRIT"]').text()).toBe('CRIT（停機 20.0 h）')
    expect(wrapper!.text()).toContain('只看優先處理')
    await wrapper!.find('[data-list-eq="CRIT"]').trigger('click')
    expect(selected.value).toBe('CRIT')
    await pt('CRIT').trigger('focus')
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(true)
    await pt('CRIT').trigger('keydown', { key: 'Escape' })
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    await pt('CRIT').trigger('keydown', { key: 'Escape' })
    expect(selected.value).toBeNull()
    await pt('CRIT').trigger('keydown', { key: 'Escape' })
    expect(inner().emitted('update:quadrant')!.slice(-1)[0]).toEqual([null])
    expect(wrapper!.find('[data-quadrant-list]').exists()).toBe(false)
    await wrapper!.find('[data-quadrant-filter="good"]').trigger('click')
    await wrapper!.find('[data-clear-quadrant]').trigger('click')
    expect(wrapper!.text()).toContain('顯示全部象限')
    const api = inner().vm as unknown as { filterQuadrant: (q: string | null) => void; members: (q: string) => { equipment: string }[] }
    expect(api.members('reliability').map((s) => s.equipment)).toEqual(['REL'])
    api.filterQuadrant('maintainability')
    await wrapper!.vm.$nextTick()
    expect(wrapper!.find('[data-quadrant-filter="maintainability"]').attributes('aria-pressed')).toBe('true')
    await wrapper!.setProps({})
  })

  it('拖曳界線（放開才送出）、方向鍵調整、draggableTargets=false', async () => {
    const { inner } = mountIt({ targetMtbf: 60, targetMttr: 2 })
    const fire = (type: string, x: number, y: number) => {
      const e = new Event(type)
      Object.defineProperties(e, { clientX: { value: x }, clientY: { value: y } })
      window.dispatchEvent(e)
    }
    const h = wrapper!.find('[data-target-handle="mtbf"]')
    expect(h.attributes('aria-valuetext')).toBe('60.0 h')
    await h.trigger('pointerdown')
    // 拖到最左邊：界線低於所有設備的 MTBF，沒有「常壞」
    fire('pointermove', 0, 0)
    await wrapper!.vm.$nextTick()
    expect(pt('CRIT').attributes('data-quadrant')).toBe('maintainability')
    expect(inner().emitted('update:targetMtbf')).toBeUndefined()
    fire('pointerup', 0, 0)
    await wrapper!.vm.$nextTick()
    const v = inner().emitted('update:targetMtbf')![0][0] as number
    expect(v).toBeGreaterThan(0)
    expect(v).toBeLessThan(45)
    expect(wrapper!.text()).toContain('MTBF 界線設為')
    fire('pointermove', 600, 0)
    expect(inner().emitted('update:targetMtbf')).toHaveLength(1)
    const m = wrapper!.find('[data-target-handle="mttr"]')
    await m.trigger('keydown', { key: 'ArrowUp' })
    expect(inner().emitted('update:targetMttr')![0]).toEqual([2.2])
    await m.trigger('keydown', { key: 'ArrowDown' })
    expect(inner().emitted('update:targetMttr')![1]).toEqual([2])
    await m.trigger('keydown', { key: 'x' })
    expect(inner().emitted('update:targetMttr')).toHaveLength(2)
    // 拖曳 MTTR 到最下面：界線 0，全部都算難修
    await m.trigger('pointerdown')
    fire('pointermove', 0, 10_000)
    fire('pointerup', 0, 10_000)
    await wrapper!.vm.$nextTick()
    expect(inner().emitted('update:targetMttr')![2]).toEqual([0])
    expect(pt('GOOD').attributes('data-quadrant')).toBe('maintainability')
    wrapper!.unmount()
    mountIt({ draggableTargets: false })
    expect(wrapper!.find('[data-target-handles]').exists()).toBe(false)
  })
})
