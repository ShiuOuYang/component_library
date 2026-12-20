import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import EventDropChart from '@/components/library/charts/EventDropChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const MIN = 60000
const BASE = new Date(2026, 2, 2, 8, 0).getTime()
const ev = (m: string, min: number, k: string, label = '') => ({ m, at: BASE + min * MIN, k, label })
const data = [
  ev('M1', 0, '過溫'),
  ev('M1', 30, '卡料'),
  ev('M1', 35, '卡料'),
  ev('M1', 40, '過溫'),
  ev('M1', 300, '卡料'),
  ev('M2', 10, '過溫'),
  ev('M2', 200, '過溫'),
  ev('M3', 38, '卡料'),
  ev('M3', 600, '過溫', '急停'),
]
// 版面：寬 640 → 左邊界 70、繪圖寬 554、第一列中心 y = 69；時間範圍 −12～612 分
const xOf = (min: number) => 70 + ((min + 12) / 624) * 554
const ROW_Y = (r: number) => 69 + r * 26

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
function mountIt(props: Record<string, unknown> = {}) {
  const evs: Record<string, unknown[]> = {}
  const push = (n: string) => (...v: unknown[]) => (evs[n] ??= []).push(v.length > 1 ? v : v[0])
  const w = mount(EventDropChart, {
    attachTo: document.body,
    props: {
      data,
      timeField: 'at',
      sourceField: 'm',
      typeField: 'k',
      labelField: 'label',
      bins: 12,
      width: 640,
      ...props,
      onEventHover: push('hover'),
      onEventClick: push('click'),
      'onUpdate:selected': push('selected'),
      'onUpdate:range': push('range'),
      onTypeToggle: push('toggle'),
    },
  })
  mounted.push(w)
  return { w, evs }
}
async function move(w: VueWrapper, x: number, y: number) {
  w.find('[data-hit]').element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y }))
  await nextTick()
}
async function press(w: VueWrapper, sel: string, x0: number, y: number, x1 = x0) {
  w.find(sel).element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0, clientX: x0, clientY: y }))
  if (x1 !== x0) window.dispatchEvent(new MouseEvent('mousemove', { clientX: x1 }))
  await nextTick()
  window.dispatchEvent(new MouseEvent('mouseup'))
  await nextTick()
}

describe('EventDropChart', () => {
  it('每個來源一列、事件點、筆數、最多的來源與最密集時段', () => {
    const { w } = mountIt({ title: '警報' })
    expect(w.findAll('[data-event]')).toHaveLength(9)
    expect(w.findAll('[data-row-count]').map((c) => c.text())).toEqual(['5', '2', '2'])
    expect(w.find('[data-count-text]').text()).toBe('範圍內 9 筆事件')
    expect(w.find('[data-top-source]').text()).toBe('最多：M1（5 筆）')
    expect(w.find('[data-peak]').text()).toBe('最密集：2026/03/02 07:48 ～ 08:40（5 筆）')
    expect(w.findAll('[data-bucket]')).toHaveLength(12)
    expect(w.findAll('[data-legend]').map((b) => b.text())).toEqual(['過溫 5', '卡料 4'])
    expect(Number(w.find('[data-event="8"]').attributes('cy'))).toBe(ROW_Y(2))
    expect(w.find('[data-plot]').attributes('aria-label')).toContain('警報：9 筆事件，3 個來源')
    expect(w.findAll('.sr-only tbody tr')).toHaveLength(3)
  })

  it('滑過事件：提示時間、來源、與上一筆間隔；點擊選取', async () => {
    const { w, evs } = mountIt()
    await move(w, xOf(35), ROW_Y(0))
    expect((evs.hover[0] as { index: number }).index).toBe(2)
    const tip = w.find('[data-tooltip]').text()
    expect(tip).toContain('卡料')
    expect(tip).toContain('2026/03/02 08:35')
    expect(tip).toContain('M1')
    expect(tip).toContain('距上一筆 5 分鐘')
    expect(w.find('[data-hover-ring]').exists()).toBe(true)
    await move(w, xOf(120), ROW_Y(0))
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    await press(w, '[data-hit]', xOf(600), ROW_Y(2))
    expect(evs.selected).toEqual([8])
    expect((evs.click[0] as { label: string }).label).toBe('急停')
    expect(w.find('[data-selected-text]').text()).toContain('已選 M3 急停（2026/03/02 18:00）')
    expect(w.find('[data-event="8"]').attributes('r')).toBe('6')
    await w.find('[data-clear-selection]').trigger('click')
    expect(evs.selected).toEqual([8, null])
  })

  it('拖曳框選放大；密度條點一根放大到那一段；顯示全部', async () => {
    const { w, evs } = mountIt()
    await press(w, '[data-hit]', xOf(20), ROW_Y(0), xOf(50))
    const [a, b] = evs.range[0] as [number, number]
    expect((a - BASE) / MIN).toBeCloseTo(20, 0)
    expect((b - BASE) / MIN).toBeCloseTo(50, 0)
    expect(w.find('[data-count-text]').text()).toBe('範圍內 4 筆事件')
    expect(w.find('[data-window]').exists()).toBe(true)
    expect(w.find('[data-range-text]').text()).toMatch(/^2026\/03\/02 08:(19|20) ～ 08:(49|50)/)
    await w.find('[data-reset-range]').trigger('click')
    expect(evs.range[1]).toBeNull()
    await press(w, '[data-overview-hit]', xOf(0), 20)
    expect(evs.range[2]).toEqual([BASE - 12 * MIN, BASE + 40 * MIN])
    expect(w.findAll('[data-row-count]').map((c) => c.text())).toEqual(['4', '1', '1'])
  })

  it('圖例隱藏類型；受控 range', async () => {
    const { w, evs } = mountIt({ range: [BASE + 25 * MIN, BASE + 45 * MIN] })
    expect(w.find('[data-count-text]').text()).toBe('範圍內 4 筆事件')
    await w.find('[data-legend="卡料"]').trigger('click')
    expect(evs.toggle[0]).toEqual(['卡料', false])
    expect(w.find('[data-count-text]').text()).toBe('範圍內 1 筆事件')
    expect(w.find('[data-legend="卡料"]').attributes('aria-pressed')).toBe('false')
    await w.find('[data-legend="卡料"]').trigger('click')
    expect(evs.toggle[1]).toEqual(['卡料', true])
    await w.setProps({ range: null })
    expect(w.find('[data-count-text]').text()).toBe('範圍內 9 筆事件')
  })

  it('鍵盤：左右逐筆、上下換列、Enter 選取、+ − 縮放、Esc 分層', async () => {
    const { w, evs } = mountIt()
    const svg = w.find('[data-plot]')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect((evs.hover[1] as { index: number }).index).toBe(1)
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect((evs.hover[2] as { index: number }).index).toBe(5)
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect((evs.hover[3] as { index: number }).index).toBe(7)
    expect(w.find('p[aria-live]').text()).toContain('M3 卡料')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(evs.selected).toEqual([7])
    await svg.trigger('keydown', { key: '+' })
    expect(evs.range[0]).toEqual([BASE - 12 * MIN, BASE + 300 * MIN])
    await svg.trigger('keydown', { key: '-' })
    expect(evs.range[1]).toBeNull()
    await svg.trigger('keydown', { key: '+' })
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(evs.selected).toEqual([7, null])
    await svg.trigger('keydown', { key: 'Escape' })
    expect(evs.range[evs.range.length - 1]).toBeNull()
  })

  it('expose、空資料、英文', () => {
    const { w } = mountIt()
    const vm = w.vm as unknown as { items: () => unknown[]; visible: () => unknown[]; buckets: () => { count: number }[] }
    expect(vm.items()).toHaveLength(9)
    expect(vm.buckets().reduce((s, b) => s + b.count, 0)).toBe(9)
    const { w: e } = mountIt({ data: [] })
    expect(e.text()).toContain('沒有事件')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(EventDropChart, { data, timeField: 'at', sourceField: 'm', bins: 12 })) })
    mounted.push(en)
    expect(en.find('[data-count-text]').text()).toBe('9 events in range')
    expect(en.find('[data-top-source]').text()).toBe('Most: M1 (5)')
  })
})
