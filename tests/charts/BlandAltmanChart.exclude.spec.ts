import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import BlandAltmanChart from '@/components/library/charts/BlandAltmanChart.vue'
import type { BlandAltmanStats } from '@/components/library'

// 甲的差值約 +1、乙約 0；最後一筆是抄錯的
const DATA = [
  ...Array.from({ length: 6 }, (_, i) => ({ id: `J${i + 1}`, who: '甲', a: 10 + i + 1 + (i % 2 ? 0.1 : -0.1), b: 10 + i })),
  ...Array.from({ length: 6 }, (_, i) => ({ id: `Y${i + 1}`, who: '乙', a: 10 + i + (i % 2 ? 0.1 : -0.1), b: 10 + i })),
  { id: 'X', who: '乙', a: 30, b: 12 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(BlandAltmanChart, { props: { data: DATA, labelField: 'id', groupField: 'who', width: 640, height: 360, unit: 'mm', ...props }, attachTo: document.body }))
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const live = () => w!.find('p[aria-live]').text()
const key = (k: string) => w!.find('[data-plot]').trigger('keydown', { key: k })
const stats = () => (w!.vm as unknown as { stats: () => BlandAltmanStats }).stats()

describe('BlandAltmanChart 排除樣品、各組統計、模式切換', () => {
  it('選取後排除：重新計算、對照前後、點留在圖上；恢復', async () => {
    mountIt({ excludable: true, selected: 12 })
    expect(stats().n).toBe(13)
    const bias = stats().bias
    expect(w!.find('[data-toggle-exclude]').text()).toBe('排除')
    await w!.find('[data-toggle-exclude]').trigger('click')
    expect(emitted('update:excluded')).toEqual([[12]])
    expect(stats().n).toBe(12)
    expect(stats().bias).toBeCloseTo(0.5)
    expect(bias).toBeGreaterThan(1.8)
    expect(w!.find('[data-excluded-text]').text()).toMatch(/^排除 1 個樣品：偏差 \+1\.846 → \+0\.5，界限寬度 /)
    expect(live()).toMatch(/^已排除 X，排除 1 個樣品/)
    expect(w!.find('[data-point="12"]').attributes('data-excluded')).toBe('')
    expect(w!.find('[data-selected-text]').text()).toContain('已排除，不列入計算')
    // 排除的點不算界限外
    expect(w!.find('[data-outside-count]').exists()).toBe(false)
    expect(w!.find('[data-toggle-exclude]').text()).toBe('恢復')
    await w!.find('[data-include-all]').trigger('click')
    expect(emitted('update:excluded')[1]).toEqual([])
    expect(stats().n).toBe(13)
  })

  it('鍵盤 x 排除目前的點；沒開 excludable 時無效；excluded 內容沒變時保留', async () => {
    mountIt({ excludable: true, excluded: [12] })
    await key('ArrowRight')
    await key('x')
    const list = emitted('update:excluded')[0] as number[]
    expect(list).toHaveLength(2)
    expect(list).toContain(12)
    await w!.setProps({ excluded: [12], title: 'x' })
    expect(stats().n).toBe(11)
    await key('x')
    expect(emitted('update:excluded')[1]).toEqual([12])
    expect(live()).toContain('已恢復')
    w!.unmount()
    mountIt()
    await key('ArrowRight')
    await key('x')
    expect(w!.emitted('update:excluded')).toBeUndefined()
  })

  it('各組分開計算偏差與界限，並標出有系統性偏差的組', () => {
    mountIt({ showGroupStats: true, excluded: [12] })
    const rows = w!.findAll('[data-group-stat]').map((e) => e.text())
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatch(/^甲（n = 6）偏差 \+1，界限 /)
    expect(rows[0]).toContain('有系統性偏差')
    expect(rows[1]).toMatch(/^乙（n = 6）/)
    expect(rows[1]).not.toContain('有系統性偏差')
  })

  it('切換差值與百分比；prop 改變會同步；預設不顯示切換', async () => {
    mountIt()
    expect(w!.find('[data-mode-switch]').exists()).toBe(false)
    await w!.setProps({ modeSwitchable: true })
    await w!.find('[data-mode="percent"]').trigger('click')
    expect(emitted('update:mode')).toEqual(['percent'])
    expect(w!.find('[data-y-tick]').text()).toContain('%')
    expect(w!.find('[data-mode="percent"]').attributes('aria-pressed')).toBe('true')
    await w!.find('[data-mode="percent"]').trigger('click')
    expect(w!.emitted('update:mode')).toHaveLength(1)
    await w!.setProps({ mode: 'percent' })
    await w!.setProps({ mode: 'absolute' })
    expect(w!.find('[data-y-tick]').text()).not.toContain('%')
  })
})
