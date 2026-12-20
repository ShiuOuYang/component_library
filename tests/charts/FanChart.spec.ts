import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import FanChart from '@/components/library/charts/FanChart.vue'
import type { FanPeriod } from '@/components/library'

const DATA = ['W1', 'W2', 'W3', 'W4', 'W5', 'W6'].map((wk, i) => ({
  wk,
  p5: 9 - i * 0.1,
  p25: 9.6,
  p50: 10,
  p75: 10.4,
  p95: 11 + i * 0.1,
  // W3 偏高、W5 偏低
  act: i === 2 ? 12 : i === 4 ? 8 : 10.1,
}))
const BASE = {
  data: DATA,
  xField: 'wk',
  bandFields: [
    ['p5', 'p95'],
    ['p25', 'p75'],
  ],
  medianField: 'p50',
  actualField: 'act',
  width: 640,
  height: 300,
}

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(FanChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const key = (k: string) => plot().trigger('keydown', { key: k })
const last = <T>(name: string) => {
  const list = w!.emitted(name) ?? []
  return list[list.length - 1]?.[0] as T
}

describe('FanChart', () => {
  it('兩層分位數帶、中位數、實際值；跑出最外層的點標紅並計數；圖例與資料表', () => {
    mountIt({ title: '外徑' })
    expect(w!.findAll('[data-band]').map((b) => b.attributes('data-band'))).toEqual(['5-95', '25-75'])
    expect(w!.find('[data-median]').exists()).toBe(true)
    expect(w!.findAll('[data-actual-dot]')).toHaveLength(6)
    expect(w!.find('[data-actual-dot="W3"]').attributes('data-status')).toBe('above')
    expect(w!.find('[data-actual-dot="W5"]').attributes('data-status')).toBe('below')
    expect(w!.find('[data-outside-count]').text()).toBe('實際值跑出 P5–P95：2 期（偏高 1、偏低 1）')
    expect(w!.findAll('[data-legend-band]')).toHaveLength(2)
    expect(w!.findAll('table tbody tr')).toHaveLength(6)
    expect(plot().attributes('aria-label')).toContain('外徑：6 期，實際值有 2 期跑出 P5–P95')
  })

  it('滑過：十字線與該期的中位數、各層範圍、實際值狀態', async () => {
    mountIt()
    await w!.find('[data-hit]').trigger('mousemove', { clientX: 635, clientY: 50 })
    expect(w!.find('[data-crosshair]').exists()).toBe(true)
    expect(tip().text()).toContain('W6')
    expect(tip().text()).toContain('P5–P95')
    expect(tip().text()).toContain('在範圍內')
    expect(last<FanPeriod>('period-hover').key).toBe('W6')
    await w!.find('[data-hit]').trigger('mousemove', { clientX: 0, clientY: 50 })
    expect(tip().text()).toContain('W1')
  })

  it('點一期選取、清除；受控的 selected 畫出打底', async () => {
    mountIt()
    await w!.find('[data-hit]').trigger('click', { clientX: 635, clientY: 50 })
    expect(last<string>('update:selected')).toBe('W6')
    expect(last<FanPeriod>('period-click').key).toBe('W6')
    await w!.setProps({ selected: 'W3' })
    expect(w!.find('[data-selected-band]').exists()).toBe(true)
    expect(w!.find('[data-selected-text]').text()).toContain('已選 W3')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(last<string | null>('update:selected')).toBeNull()
  })

  it('鍵盤：← 從最後一期開始、→ 換期、Enter 選取、Esc 先關提示框再清選取', async () => {
    mountIt({ selected: null })
    await key('ArrowLeft')
    expect(tip().text()).toContain('W6')
    await key('Home')
    await key('ArrowRight')
    expect(tip().text()).toContain('W2')
    expect(w!.find('p[aria-live]').text()).toContain('W2：中位數 10')
    await key('Enter')
    expect(last<string>('update:selected')).toBe('W2')
    await w!.setProps({ selected: 'W2' })
    await key('Escape')
    expect(tip().exists()).toBe(false)
    await key('Escape')
    expect(last<string | null>('update:selected')).toBeNull()
  })

  it('樣本模式：由樣本算分位數與樣本數；forecastStart 之後標成預測', async () => {
    const samples = ['1', '2', '3'].map((d) => ({ d, s: Array.from({ length: 50 }, (_, i) => i) }))
    mountIt({ data: samples, xField: 'd', samplesField: 's', bandFields: [], medianField: '', actualField: '', forecastStart: '3' })
    expect(w!.find('[data-forecast]').exists()).toBe(true)
    expect(w!.find('[data-outside-count]').exists()).toBe(false)
    await w!.find('[data-hit]').trigger('mousemove', { clientX: 635, clientY: 50 })
    expect(tip().text()).toContain('樣本 50')
    expect(tip().text()).toContain('預測')
    expect(plot().attributes('aria-label')).toContain('分布最寬的是')
  })

  it('沒有資料時顯示提示', () => {
    mountIt({ data: [] })
    expect(w!.text()).toContain('沒有資料')
  })
})
