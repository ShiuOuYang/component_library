import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import BlandAltmanChart from '@/components/library/charts/BlandAltmanChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const pairs = [
  [10.1, 10.0],
  [12.3, 12.0],
  [9.8, 9.9],
  [15.2, 14.8],
  [11.0, 10.7],
  [13.4, 13.1],
  [8.9, 8.8],
  [14.1, 13.7],
]
const base = pairs.map(([a, b], i) => ({ id: `G${i + 1}`, a, b, line: i % 2 ? '二線' : '一線' }))
// 加一點偏很多的樣品，讓它落在界限外
const withOutlier = [...base, ...Array.from({ length: 12 }, (_, i) => ({ id: `H${i + 1}`, a: 10 + i * 0.4 + 0.2, b: 10 + i * 0.4, line: '一線' })), { id: 'X', a: 13, b: 11, line: '二線' }]

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

function mountIt(props: Record<string, unknown> = {}) {
  const ev: Record<string, unknown[]> = {}
  const push = (n: string) => (v: unknown) => (ev[n] ??= []).push(v)
  const w = mount(BlandAltmanChart, {
    attachTo: document.body,
    props: {
      data: base,
      labelField: 'id',
      width: 640,
      height: 360,
      ...props,
      onPointHover: push('hover'),
      onPointClick: push('click'),
      onGroupClick: push('group'),
      'onUpdate:selected': push('selected'),
    },
  })
  mounted.push(w)
  return { w, ev }
}

function move(w: VueWrapper, x: number, y: number, type = 'mousemove') {
  w.find('[data-hit]').element.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }))
  return nextTick()
}
const posOf = (w: VueWrapper, i: number) => {
  const c = w.find(`[data-point="${i}"]`)
  return [Number(c.attributes('cx')), Number(c.attributes('cy'))] as const
}

describe('BlandAltmanChart', () => {
  it('偏差線、一致性界限、信賴區間、零線、摘要文字', () => {
    const { w } = mountIt({ title: '量規比對', unit: 'mm' })
    expect(w.findAll('[data-point]')).toHaveLength(8)
    expect(w.find('[data-bias-line]').exists()).toBe(true)
    expect(w.findAll('[data-loa]')).toHaveLength(2)
    expect(w.findAll('[data-ci]').map((r) => r.attributes('data-ci'))).toEqual(['upper', 'bias', 'lower'])
    expect(w.find('[data-zero]').exists()).toBe(true)
    // 偏差 0.225，信賴區間不含 0 → 有系統性偏差
    expect(w.find('[data-bias-text]').text()).toContain('偏差 +0.225')
    expect(w.find('[data-bias-text]').text()).toContain('有系統性偏差')
    expect(w.find('[data-loa-text]').text()).toMatch(/一致性界限 −0\.11\d+～\+0\.56\d+/)
    expect(w.find('[data-proportional]').exists()).toBe(true)
    expect(w.find('[data-outside-count]').exists()).toBe(false)
    expect(w.findAll('[data-line-label]').map((t) => t.attributes('data-line-label'))).toEqual(['upper', 'bias', 'lower'])
    expect(w.find('svg').attributes('aria-label')).toContain('量規比對：8 個樣品')
    expect(w.find('table').text()).toContain('G4')
  })

  it('界限外的點標紅並計數；可接受誤差帶與比例；迴歸線', () => {
    const { w } = mountIt({ data: withOutlier, acceptableLimit: 0.3, showRegression: true })
    const out = w.findAll('[data-point]').filter((c) => c.attributes('data-status') !== 'inside')
    expect(out.length).toBeGreaterThan(0)
    expect(w.find('[data-point="20"]').attributes('data-status')).toBe('above')
    expect(w.find('[data-outside-count]').text()).toBe(`界限外 ${out.length} 點`)
    expect(w.find('[data-accept]').exists()).toBe(true)
    expect(w.find('[data-within]').text()).toMatch(/^差值在 ±0\.3 內：\d+%$/)
    expect(w.find('[data-regression]').exists()).toBe(true)
    expect(mountIt({ showConfidence: false }).w.find('[data-ci]').exists()).toBe(false)
  })

  it('百分比模式：差值以 % 表示', () => {
    const { w } = mountIt({ mode: 'percent' })
    expect(w.find('[data-bias-text]').text()).toMatch(/偏差 \+\d\.\d+%/)
    expect(w.findAll('[data-y-tick]').some((t) => t.text().endsWith('%'))).toBe(true)
    const f = mountIt({ valueFormat: (v: number) => v.toFixed(2) })
    expect(f.w.findAll('[data-y-tick]').some((t) => t.text().startsWith('−'))).toBe(true)
    expect(f.w.findAll('[data-y-tick]').some((t) => t.text().startsWith('-'))).toBe(false)
  })

  it('滑鼠靠近點顯示提示；點擊選取、再點取消', async () => {
    const { w, ev } = mountIt({ unit: 'mm' })
    const [x, y] = posOf(w, 3)
    await move(w, x + 3, y - 2)
    expect((ev.hover[0] as { label: string }).label).toBe('G4')
    expect(w.find('[data-tooltip]').text()).toContain('G4')
    expect(w.find('[data-tooltip]').text()).toContain('15.2 mm')
    expect(w.find('[data-point="3"]').attributes('r')).toBe('5.5')
    await move(w, x, y, 'click')
    expect(ev.click).toHaveLength(1)
    expect(ev.selected).toEqual([3])
    expect(w.find('[data-selected-text]').text()).toContain('已選 G4：差值 +0.4 mm')
    expect(w.find('[data-point="3"]').attributes('r')).toBe('6')
    await move(w, x, y, 'click')
    expect(ev.selected).toEqual([3, null])
    // 離點太遠：不顯示提示
    await move(w, 5000, 5000)
    expect(ev.hover[ev.hover.length - 1]).toBeNull()
    await w.setProps({ selected: 0 })
    expect(w.find('[data-selected-text]').text()).toContain('G1')
    await w.find('[data-clear-selection]').trigger('click')
    expect(ev.selected[2]).toBeNull()
  })

  it('分組：圖例點擊強調一組，其他組變淡，滑鼠只抓強調組', async () => {
    const { w, ev } = mountIt({ groupField: 'line' })
    const legend = w.findAll('[data-legend]')
    expect(legend.map((b) => b.attributes('data-legend'))).toEqual(['一線', '二線'])
    await legend[1].trigger('click')
    expect(ev.group).toEqual(['二線'])
    expect(w.find('[data-legend="二線"]').attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-point="0"]').attributes('fill-opacity')).toBe('0.2')
    expect(w.find('[data-point="1"]').attributes('fill-opacity')).toBe('0.85')
    const [x, y] = posOf(w, 0)
    await move(w, x, y)
    expect((ev.hover?.[0] as { label: string } | undefined)?.label).not.toBe('G1')
    await legend[1].trigger('click')
    expect(w.find('[data-point="0"]').attributes('fill-opacity')).toBe('0.85')
  })

  it('鍵盤：左右依平均逐點、n / p 跳界限外、Enter 選取、Esc 分層', async () => {
    const { w, ev } = mountIt({ data: withOutlier })
    const svg = w.find('svg')
    await svg.trigger('keydown', { key: 'Home' })
    // 平均最小的是 G7（8.85）
    expect((ev.hover[0] as { label: string }).label).toBe('G7')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect((ev.hover[1] as { label: string }).label).toBe('G3')
    await svg.trigger('keydown', { key: 'n' })
    const jumped = ev.hover[2] as { label: string; index: number }
    expect(w.find(`[data-point="${jumped.index}"]`).attributes('data-status')).not.toBe('inside')
    expect(w.find('p[aria-live]').text()).toContain(jumped.label)
    await svg.trigger('keydown', { key: 'Enter' })
    expect(ev.selected).toEqual([jumped.index])
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.hover[ev.hover.length - 1]).toBeNull()
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.selected[1]).toBeNull()
    expect(w.find('p[aria-live]').text()).toBe('已清除選取')
  })

  it('expose、空資料、只有 1 點', () => {
    const { w } = mountIt()
    const vm = w.vm as unknown as { points: () => unknown[]; stats: () => { bias: number } | null }
    expect(vm.points()).toHaveLength(8)
    expect(vm.stats()!.bias).toBeCloseTo(0.225)
    expect(mountIt({ data: [] }).w.text()).toContain('沒有資料')
    expect(mountIt({ data: [], emptyText: '尚無比對' }).w.text()).toContain('尚無比對')
    const one = mountIt({ data: [{ a: 1, b: 2 }] })
    expect(one.w.text()).toContain('至少需要 2 個樣品')
    expect(one.w.find('[data-bias-line]').exists()).toBe(false)
  })

  it('英文語系', () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(BlandAltmanChart, { data: base })) }, { attachTo: document.body })
    mounted.push(w)
    expect(w.find('[data-bias-text]').text()).toMatch(/^Bias \+0\.225/)
    expect(w.find('[data-loa-text]').text()).toContain('Limits of agreement')
  })
})
