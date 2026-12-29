import { readdirSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import { mountSample } from './mountSample'
import { CHART_SAMPLES, TEMPLATE_CHART } from './samples'

/** 不是圖表，或只是圖表的內部零件 */
const NOT_CHARTS = ['ChptChartFrame', 'ChptKpiCard', 'ChartAxisPin', 'ChartDataTable', 'ChartHiddenTable', 'FreshnessNote']
const NAMES = CHART_SAMPLES.map((s) => s.name)

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

describe('圖表共用測試資料', () => {
  it('每個圖表都有一份', () => {
    const files = readdirSync('src/components/library/charts')
      .filter((f) => f.endsWith('.vue'))
      .map((f) => f.replace('.vue', ''))
      .filter((n) => !NOT_CHARTS.includes(n))
    expect([...NAMES].sort()).toEqual([...files, TEMPLATE_CHART.name].sort())
  })

  it.each(NAMES)('%s：prop 名稱正確、沒有警告、畫得出來', async (name) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { component, props } = CHART_SAMPLES.find((c) => c.name === name)!
    const declared = Object.keys((component as { props: Record<string, unknown> }).props)
    expect(Object.keys(props).filter((k) => !declared.includes(k))).toEqual([])
    wrapper = await mountSample(name)
    expect(warn.mock.calls.map((c) => String(c[0])).filter((m) => m.includes('[Vue warn]'))).toEqual([])
    const drawn = 'path, rect, circle, line, polygon, canvas, [role=meter], [role=gridcell], [style*=width]'
    expect(wrapper.element.querySelectorAll(drawn).length).toBeGreaterThan(0)
  })
})
