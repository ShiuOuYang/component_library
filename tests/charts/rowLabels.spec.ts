/**
 * 左側的名稱欄：有空間就完整顯示，放不下才截成「…」
 *
 * 欄寬與截字要用同一種估法。原本欄寬用 11px 的字估、截字用 12px 的字寬算，
 * 六個字以上的中文名稱不管圖多寬都會被截掉一兩個字。
 */
import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import type { Component } from 'vue'
import { DendrogramChart, DotPlotChart, ForestPlotChart, PunchCardChart } from '@/components/library'
import { shownText } from './svgText'

const NAMES = ['自動光學檢查機二號線', 'Reflow oven zone 7', '貼片機']

const CASES: [string, Component, Record<string, unknown>, string][] = [
  ['DotPlotChart', DotPlotChart, { data: NAMES.map((m, i) => ({ m, 早: i + 1, 晚: i + 2 })), categoryField: 'm' }, '[data-row-label]'],
  ['ForestPlotChart', ForestPlotChart, { data: NAMES.map((m, i) => ({ m, mean: 10 + i, lower: 9, upper: 14 })), labelField: 'm' }, '[data-row-label]'],
  ['DendrogramChart', DendrogramChart, { data: NAMES.map((m, i) => ({ m, t: i * i, p: i })), labelField: 'm', fields: ['t', 'p'] }, '[data-leaf-label]'],
  ['PunchCardChart', PunchCardChart, { data: NAMES.flatMap((row, r) => [8, 14].map((col, c) => ({ row, col, value: r + c + 1 }))) }, '[data-row-label]'],
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})

describe('名稱欄', () => {
  it.each(CASES)('%s：放得下就完整顯示，放不下才截短', (_, component, props, selector) => {
    const labels = (width: number) => {
      w?.unmount()
      w = mount(component, { props: { ...props, width }, attachTo: document.body })
      const texts = w.findAll(selector).map((l) => shownText(l.element))
      expect(texts).toHaveLength(NAMES.length)
      return texts
    }
    expect([...labels(900)].sort()).toEqual([...NAMES].sort())
    const narrow = labels(280)
    expect(narrow).toContain('貼片機')
    for (const text of narrow.filter((x) => x !== '貼片機')) {
      expect(text.endsWith('…')).toBe(true)
      expect(NAMES.some((n) => n.startsWith(text.slice(0, -1)))).toBe(true)
      expect(text.length).toBeGreaterThan(3)
    }
  })
})
