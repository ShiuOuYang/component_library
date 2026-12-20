import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import RadialHeatmapChart from '@/components/library/charts/RadialHeatmapChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const shifts = ['早班', '中班', '夜班']
const hours = ['0', '6', '12', '18']
// 值：ri * 10 + si + 1（夜班 18 時最高 = 24）
const data = shifts.flatMap((ring, ri) => hours.map((sector, si) => ({ ring, sector, n: ri * 10 + si + 1 })))

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

function mountIt(props: Record<string, unknown> = {}) {
  const ev: Record<string, unknown[]> = {}
  const push = (n: string) => (v: unknown) => (ev[n] ??= []).push(v)
  const w = mount(RadialHeatmapChart, {
    attachTo: document.body,
    props: {
      data,
      valueField: 'n',
      width: 520,
      height: 420,
      ...props,
      onCellHover: push('hover'),
      onCellClick: push('click'),
      onRingClick: push('ring'),
      onSectorClick: push('sector'),
      'onUpdate:selected': push('selected'),
    },
  })
  mounted.push(w)
  return { w, ev }
}

describe('RadialHeatmapChart', () => {
  it('畫出圈 × 扇區的格子、扇區標籤、中心合計、最高格', () => {
    const { w } = mountIt({ title: '異常次數', sectorFormat: (s: string) => `${s} 時` })
    expect(w.findAll('[data-cell]')).toHaveLength(12)
    expect(w.findAll('[data-sector]').map((t) => t.text())).toEqual(['0 時', '6 時', '12 時', '18 時'])
    // 合計 = 3×(1+2+3+4) + 4×(0+10+20) = 30 + 120 = 150
    expect(w.find('[data-center]').text()).toContain('150')
    expect(w.find('[data-peak]').text()).toBe('最高：夜班 18 時（24）')
    expect(w.find('[data-cell="2-3"]').attributes('data-level')).toBe('4')
    expect(w.find('[data-cell="0-0"]').attributes('data-level')).toBe('0')
    expect(w.findAll('[data-ring]').map((b) => b.text())).toEqual(shifts)
    expect(w.find('svg').attributes('aria-label')).toContain('異常次數：3 圈 × 4 個扇區，合計 150')
    expect(w.find('table').text()).toContain('夜班')
  })

  it('滑過格子：提示、中心改顯示該格、外框', async () => {
    const { w, ev } = mountIt({ unit: '次' })
    await w.find('[data-cell="1-2"]').trigger('mouseenter')
    expect((ev.hover[0] as { ring: string; sector: string; value: number })).toMatchObject({ ring: '中班', sector: '12', value: 13 })
    expect(w.find('[data-tooltip]').text()).toContain('13 次')
    expect(w.find('[data-tooltip]').text()).toContain('1 筆')
    expect(w.find('[data-center]').text()).toContain('中班 12')
    expect(w.find('[data-hover-cell]').exists()).toBe(true)
    await w.find('svg').trigger('mouseleave')
    expect(ev.hover[1]).toBeNull()
    expect(w.find('[data-tooltip]').exists()).toBe(false)
  })

  it('點格子選取（不綁 v-model 也可以）、再點取消、清除鈕', async () => {
    const { w, ev } = mountIt()
    await w.find('[data-cell="0-1"]').trigger('click')
    expect(ev.click).toHaveLength(1)
    expect(ev.selected).toEqual([{ ring: '早班', sector: '6' }])
    expect(w.find('[data-selected-text]').text()).toContain('已選 早班 6：2')
    expect(w.find('[data-cell="0-1"]').attributes('stroke-width')).toBe('2')
    await w.find('[data-cell="0-1"]').trigger('click')
    expect(ev.selected[1]).toBeNull()
    expect(w.find('[data-selected-text]').exists()).toBe(false)
    await w.setProps({ selected: { ring: '夜班', sector: '0' } })
    expect(w.find('[data-selected-text]').text()).toContain('夜班 0：21')
    await w.find('[data-clear-selection]').trigger('click')
    expect(ev.selected[2]).toBeNull()
  })

  it('強調整圈或整個扇區，其他格變淡；色階圖例只看某級', async () => {
    const { w, ev } = mountIt()
    await w.find('[data-ring="中班"]').trigger('click')
    expect(ev.ring).toEqual(['中班'])
    expect(w.find('[data-focus-text]').text()).toContain('中班：合計 50，最高在 18')
    expect(w.find('[data-cell="0-0"]').attributes('opacity')).toBe('0.18')
    expect(w.find('[data-cell="1-0"]').attributes('opacity')).toBe('1')
    expect(w.find('[data-center]').text()).toContain('50')
    await w.find('[data-sector="18"]').trigger('click')
    expect(ev.sector).toEqual(['18'])
    // 18 時：4 + 14 + 24 = 42，佔 150 的 28%
    expect(w.find('[data-focus-text]').text()).toBe('18：合計 42，佔全部 28% 清除')
    expect(w.find('[data-cell="1-0"]').attributes('opacity')).toBe('0.18')
    await w.find('[data-clear-focus]').trigger('click')
    expect(w.find('[data-focus-text]').exists()).toBe(false)
    const levels = w.findAll('[data-legend-level]')
    expect(levels).toHaveLength(5)
    await levels[4].trigger('click')
    expect(levels[4].attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-cell="2-3"]').attributes('opacity')).toBe('1')
    expect(w.find('[data-cell="0-0"]').attributes('opacity')).toBe('0.18')
  })

  it('鍵盤：左右換扇區（循環）、上下換圈、Enter 選取、Esc 分層', async () => {
    const { w, ev } = mountIt()
    const svg = w.find('svg')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    // 第一次從最外圈第一格開始
    expect(ev.hover[0]).toMatchObject({ ring: '夜班', sector: '0' })
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    expect(ev.hover[1]).toMatchObject({ ring: '夜班', sector: '18' })
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect(ev.hover[2]).toMatchObject({ ring: '中班', sector: '18' })
    await svg.trigger('keydown', { key: 'ArrowUp' })
    await svg.trigger('keydown', { key: 'ArrowUp' })
    expect(ev.hover[ev.hover.length - 1]).toMatchObject({ ring: '夜班' })
    expect(w.find('p[aria-live]').text()).toBe('夜班 18，24')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(ev.selected).toEqual([{ ring: '夜班', sector: '18' }])
    await w.find('[data-ring="早班"]').trigger('click')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.selected[1]).toBeNull()
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-focus-text]').exists()).toBe(false)
  })

  it('count 彙總、給定順序、沒有值的格、空資料、expose', () => {
    const { w } = mountIt({ valueField: undefined, aggregate: 'count', sectors: ['6', '0', '12', '18', '23'] })
    expect(w.findAll('[data-sector]').map((t) => t.text())).toEqual(['6', '0', '12', '18', '23'])
    expect(w.find('[data-cell="0-4"]').attributes('data-level')).toBe('-1')
    const r = (w.vm as unknown as { result: () => { cells: { value: number | null }[] } }).result()
    expect(r.cells).toHaveLength(15)
    expect(r.cells[0].value).toBe(1)
    expect(r.cells[4].value).toBeNull()
    expect(mountIt({ data: [] }).w.text()).toContain('沒有資料')
    expect(mountIt({ data: [], emptyText: '本週無異常' }).w.text()).toContain('本週無異常')
  })

  it('英文語系', () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(RadialHeatmapChart, { data, valueField: 'n' })) }, { attachTo: document.body })
    mounted.push(w)
    expect(w.find('[data-peak]').text()).toMatch(/^Peak/)
  })
})
