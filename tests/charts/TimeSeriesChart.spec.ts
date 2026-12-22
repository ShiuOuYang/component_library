import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import TimeSeriesChart from '@/components/library/charts/TimeSeriesChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const day = (d: number) => `2026-03-${String(d).padStart(2, '0')}`
const SERIES = [
  { name: 'SMT 1', data: [1, 2, 3, 4, 5, 6].map((d, i) => ({ x: day(d), y: [100, 120, 90, 130, 110, 140][i] })) },
  { name: 'SMT 2', data: [1, 2, 3, 4, 5, 6].map((d, i) => ({ x: day(d), y: [80, null, 70, 60, 90, 85][i] })) },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(TimeSeriesChart, { props: { series: SERIES, width: 640, height: 320, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const overlay = () => w!.find('[data-overlay]')

function pointer(el: Element, type: string, x: number, y: number) {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperties(e, {
    clientX: { value: x },
    clientY: { value: y },
    pointerId: { value: 1 },
    button: { value: 0 },
    pointerType: { value: 'mouse' },
  })
  el.dispatchEvent(e)
}
/** 繪圖區 580 寬（640 − 左 44 − 右 16）：第 k 個點（共 6 個）的 x 像素 */
const px = (k: number) => (580 / 5) * k

describe('TimeSeriesChart', () => {
  it('每條線一條路徑（缺值斷開）、點、圖例、摘要與資料表', () => {
    mountIt({ title: '日產量', unit: '片' })
    expect(w!.findAll('path[data-line]')).toHaveLength(2)
    expect(w!.find('path[data-line="SMT 2"]').attributes('d')!.match(/M/g)).toHaveLength(2)
    expect(w!.findAll('path[data-area]')).toHaveLength(0)
    expect(w!.findAll('[data-legend-item]')).toHaveLength(2)
    expect(plot().attributes('tabindex')).toBe('0')
    expect(plot().attributes('aria-label')).toBe('日產量：SMT 1，SMT 2，從 2026-03-01 到 2026-03-06。數值見下方資料表。可用左右鍵逐點查看、上下鍵切換線條，Enter 選取')
    const rows = w!.findAll('.sr-only tbody tr').map((r) => r.findAll('th, td').map((c) => c.text()))
    expect(rows[1]).toEqual(['2026-03-02', '120 片', '—'])
  })

  it('X 刻度用 24 小時制與語系的月份（原本中文畫面裡也是 08 AM、March）', async () => {
    const ticks = () => w!.findAll('text').map((t) => t.text())
    mountIt({ series: [{ name: 'A', data: [6, 14, 22].map((hh) => ({ x: `2026-03-01T${String(hh).padStart(2, '0')}:00:00Z`, y: 1 })) }] })
    expect(ticks()).toContain('15:00')
    expect(ticks().join()).not.toMatch(/AM|PM/)
    await w!.setProps({ series: [{ name: 'A', data: ['2026-01-01', '2026-09-01'].map((x) => ({ x, y: 1 })) }] })
    expect(ticks()).toEqual(expect.arrayContaining(['2026 年', '7 月']))
  })

  it('滑過：十字線對齊最近的點、tooltip 依值排序、hover-change；點擊 point-click 最近的線', async () => {
    mountIt()
    pointer(overlay().element, 'pointermove', px(3) + 10, 50)
    await nextTick()
    expect(w!.find('[data-crosshair]').exists()).toBe(true)
    expect(tip().text()).toContain('2026-03-04')
    expect(w!.findAll('[data-tooltip-row]').map((r) => r.text().replace(/\s+/g, ''))).toEqual(['SMT1130', 'SMT260'])
    expect(w!.emitted('hover-change')![0][0]).toMatchObject({ index: 3, total: 190 })
    pointer(overlay().element, 'pointerdown', px(3), 260)
    pointer(overlay().element, 'pointerup', px(3), 260)
    await nextTick()
    expect(w!.emitted('point-click')![0][0]).toMatchObject({ series: 'SMT 2', y: 60, index: 3 })
    pointer(overlay().element, 'pointerleave', 0, 0)
    await nextTick()
    expect(tip().exists()).toBe(false)
  })

  it('框選放大、重設縮放、zoom-change；框太小不放大', async () => {
    mountIt()
    pointer(overlay().element, 'pointerdown', px(1) - 5, 100)
    pointer(overlay().element, 'pointermove', px(3) + 5, 100)
    await nextTick()
    expect(w!.find('[data-brush]').exists()).toBe(true)
    pointer(overlay().element, 'pointerup', px(3) + 5, 100)
    await nextTick()
    const z = w!.emitted('zoom-change')![0][0] as [number, number]
    expect(z[0]).toBeLessThan(Date.UTC(2026, 2, 2))
    expect(z[1]).toBeGreaterThan(Date.UTC(2026, 2, 4))
    expect(w!.find('[data-zoom-reset]').exists()).toBe(true)
    const api = w!.vm as unknown as { zoomDomain: () => [number, number] | null }
    expect(api.zoomDomain()).toEqual(z)
    await w!.find('[data-zoom-reset]').trigger('click')
    expect(w!.emitted('zoom-change')![1][0]).toBeNull()
    expect(w!.find('[data-zoom-reset]').exists()).toBe(false)
    // 框裡只有一個點：不放大
    pointer(overlay().element, 'pointerdown', px(2) - 20, 100)
    pointer(overlay().element, 'pointerup', px(2) + 20, 100)
    await nextTick()
    expect(w!.emitted('zoom-change')).toHaveLength(2)
  })

  it('堆疊與百分比：面積、tooltip 合計與比例', async () => {
    mountIt({ mode: 'stack' })
    expect(w!.findAll('path[data-area]')).toHaveLength(2)
    pointer(overlay().element, 'pointermove', px(0), 50)
    await nextTick()
    expect(w!.find('[data-tooltip-total]').text().replace(/\s+/g, '')).toBe('合計180')
    // 堆疊時依堆疊順序由上到下
    expect(w!.findAll('[data-tooltip-row]').map((r) => r.text().replace(/\s+/g, ''))).toEqual(['SMT280', 'SMT1100'])
    await w!.setProps({ mode: 'percent' })
    expect(w!.findAll('[data-tooltip-row]')[1].text()).toContain('55.6%')
  })

  it('圖例：隱藏（v-model:hidden-series，至少留一條）、滑過只亮那一條', async () => {
    mountIt()
    await w!.find('[data-legend-item="1"]').trigger('mouseenter')
    expect(w!.find('path[data-line="SMT 1"]').attributes('stroke-opacity')).toBe('0.2')
    expect(w!.find('path[data-line="SMT 2"]').attributes('stroke-width')).toBe('3')
    await w!.find('[data-legend-item="1"]').trigger('mouseleave')
    await w!.find('[data-legend-item="0"]').trigger('click')
    expect(w!.emitted('update:hiddenSeries')![0]).toEqual([['SMT 1']])
    expect((w!.find('path[data-line="SMT 1"]').element as SVGElement).style.display).toBe('none')
    await w!.find('[data-legend-item="1"]').trigger('click')
    expect(w!.emitted('update:hiddenSeries')).toHaveLength(1)
    await w!.setProps({ hiddenSeries: [] })
    expect((w!.find('path[data-line="SMT 1"]').element as SVGElement).style.display).toBe('')
  })

  it('鍵盤：左右逐點、上下切換線、Enter、Esc；念出', async () => {
    mountIt({ unit: '片' })
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('2026-03-01：SMT 1 100 片，SMT 2 80 片')
    await plot().trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toBe('2026-03-02：SMT 1 120 片，SMT 2 —')
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('2026-03-02：SMT 1 120 片')
    expect(w!.find('path[data-line="SMT 2"]').attributes('stroke-opacity')).toBe('0.2')
    await plot().trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toBe('2026-03-02：SMT 2 —')
    await plot().trigger('keydown', { key: 'End' })
    expect(live()).toBe('2026-03-06：SMT 2 85 片')
    await plot().trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('point-click')![0][0]).toMatchObject({ series: 'SMT 2', y: 85, index: 5 })
    await plot().trigger('keydown', { key: 'Home' })
    expect(live()).toContain('2026-03-01')
    await plot().trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
  })

  it('參考線、事件標記、數字 x、slot、空資料', async () => {
    w = mount(TimeSeriesChart, {
      props: {
        series: [{ name: 'T', data: [{ x: 0, y: 20 }, { x: 10, y: 25 }, { x: 20, y: 23 }] }],
        referenceLines: [{ value: 24, label: '上限' }],
        xMarkers: [{ x: 10, label: '換線' }, { x: 99, label: '範圍外' }],
        enableTooltip: false,
      },
      slots: { tooltip: `<template #tooltip="{ tooltipData, tooltipVisible }"><i data-custom>{{ tooltipVisible ? tooltipData.x : '' }}</i></template>` },
    })
    expect(w.find('[data-reference]').text()).toBe('上限')
    expect(w.findAll('[data-x-marker]').map((m) => m.text())).toEqual(['換線'])
    expect(w.find('[data-legend]').exists()).toBe(false)
    await w.find('[data-plot]').trigger('keydown', { key: 'End' })
    expect(w.find('[data-tooltip]').exists()).toBe(false)
    expect(w.find('[data-custom]').text()).toBe('20')
    w.unmount()
    mountIt({ series: [], emptyText: '尚無資料' })
    expect(w!.text()).toContain('尚無資料')
  })

  it('英文', () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(TimeSeriesChart, { series: SERIES.slice(0, 1) }) }) })
    expect(w.find('[data-plot]').attributes('aria-label')).toBe(
      'Time series chart: SMT 1, from 2026-03-01 to 2026-03-06. Values are in the table below. Use left/right arrow keys to step through points, up/down to switch lines, Enter to select',
    )
  })
})
