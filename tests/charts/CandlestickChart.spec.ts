import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import CandlestickChart from '@/components/library/charts/CandlestickChart.vue'
import type { Candle } from '@/components/library'

const DATA = [
  { day: 'D1', open: 10, high: 12, low: 9, close: 11 },
  { day: 'D2', open: 11, high: 13, low: 10, close: 10 },
  { day: 'D3', open: 10, high: 16, low: 9.5, close: 12 },
  { day: 'D4', open: 12, high: 12.5, low: 7, close: 8 },
]
const BASE = { data: DATA, periodField: 'day', width: 600, height: 280 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(CandlestickChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const live = () => w!.find('p[aria-live]').text()
const candle = (k: string) => w!.find(`[data-candle="${k}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })
const last = <T>(name: string) => {
  const list = w!.emitted(name) ?? []
  return list[list.length - 1]?.[0] as T
}

describe('CandlestickChart', () => {
  it('每期一根：影線、實體（收高於開實心、低於開空心）；標題列最新收值；資料表', () => {
    mountIt({ title: '溫度', unit: '°C' })
    expect(w!.findAll('[data-candle]')).toHaveLength(4)
    expect(candle('D1').attributes('data-direction')).toBe('up')
    expect(candle('D2').attributes('data-direction')).toBe('down')
    const body = (k: string) => candle(k).find('[data-body]')
    expect(body('D1').attributes('style')).not.toBe(body('D2').attributes('style'))
    // 影線從最高到最低：D3 的影線最長
    const len = (k: string) => Number(candle(k).find('[data-wick]').attributes('y2')) - Number(candle(k).find('[data-wick]').attributes('y1'))
    expect(len('D3')).toBeGreaterThan(len('D1'))
    expect(w!.find('[data-last]').text()).toBe('最新 D4：收 8 °C（較前期 −4 °C）')
    expect(w!.findAll('[data-x-label]').map((t) => t.text())).toEqual(['D1', 'D2', 'D3', 'D4'])
    expect(w!.findAll('tbody tr')[2].findAll('th, td').map((c) => c.text())).toEqual(['D3', '10 °C', '16 °C', '9.5 °C', '12 °C'])
    expect(plot().attributes('aria-label')).toContain('溫度：4 期')
    expect((w!.vm as unknown as { candles: () => Candle[] }).candles()).toHaveLength(4)
  })

  it('管制界限：超出的期別標出並計數；目標線；移動平均', () => {
    mountIt({ upperLimit: 15, lowerLimit: 8, target: 11, movingAverage: 2 })
    expect(candle('D3').attributes('data-breach')).toBe('upper')
    expect(candle('D4').attributes('data-breach')).toBe('lower')
    expect(candle('D1').attributes('data-breach')).toBeUndefined()
    expect(candle('D3').findAll('[data-breach-mark]')).toHaveLength(1)
    expect(w!.find('[data-breach-count]').text()).toBe('超出上限 1 期、低於下限 1 期')
    expect(w!.findAll('[data-limit]').map((l) => l.attributes('data-limit'))).toEqual(['upper', 'lower', 'target'])
    expect(w!.find('[data-ma]').attributes('d')).toMatch(/^M[\d.]+,[\d.]+L[\d.]+,[\d.]+L[\d.]+,[\d.]+$/)
    expect(w!.find('[data-ma-legend]').text()).toContain('2 期移動平均')
    expect(plot().attributes('aria-label')).toContain('超出上限 1 期、低於下限 1 期')
  })

  it('滑過一期：十字線、提示框列出開高低收、振幅、較前期變化；離開送出 null', async () => {
    mountIt({ unit: '°C', upperLimit: 15 })
    await candle('D3').trigger('mouseenter')
    expect(w!.find('[data-crosshair]').exists()).toBe(true)
    const text = tip().text()
    expect(text).toContain('D3')
    expect(text).toContain('開10 °C')
    expect(text).toContain('高16 °C')
    expect(text).toContain('收12 °C')
    expect(text).toContain('振幅 6.5 °C，較前期 +2 °C')
    expect(text).toContain('最高點超出上限')
    expect(last<Candle>('candle-hover').key).toBe('D3')
    await plot().trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(last('candle-hover')).toBeNull()
  })

  it('鍵盤：左右換期（從最新開始）、Home、Enter 選取、Esc；點一期選取、再點取消、清除', async () => {
    mountIt()
    await key('ArrowLeft')
    expect(live()).toBe('D4：開 12、高 12.5、低 7、收 8')
    await key('ArrowLeft')
    expect(live()).toContain('D3')
    await key('Home')
    expect(live()).toContain('D1')
    await key('Enter')
    expect(last<Candle>('candle-click').key).toBe('D1')
    expect(last('update:selected')).toBe('D1')
    await key('Escape')
    expect(tip().exists()).toBe(false)
    await w!.setProps({ selected: 'D2' })
    expect(candle('D2').attributes('data-selected')).toBe('')
    expect(w!.find('[data-selected-band]').exists()).toBe(true)
    expect(w!.find('[data-selected-text]').text()).toContain('已選 D2')
    await candle('D2').trigger('click')
    expect(last('update:selected')).toBeNull()
    await w!.find('[data-clear-selection]').trigger('click')
    expect(live()).toBe('已清除選取')
  })

  it('series 模式由原始量測彙總（提示框有筆數）；期別多時 x 軸標籤間隔顯示；沒有資料', async () => {
    mountIt({
      mode: 'series',
      periodField: 'p',
      valueField: 'v',
      data: [
        { p: 'S1', v: 5 },
        { p: 'S1', v: 7 },
        { p: 'S1', v: 4 },
        { p: 'S2', v: 6 },
      ],
    })
    expect(w!.findAll('[data-candle]')).toHaveLength(2)
    await candle('S1').trigger('mouseenter')
    expect(tip().text()).toContain('3 筆')
    await w!.setProps({ data: Array.from({ length: 60 }, (_, i) => ({ p: `第${i + 1}期`, v: i })), width: 300 })
    expect(w!.findAll('[data-candle]')).toHaveLength(60)
    expect(w!.findAll('[data-x-label]').length).toBeLessThan(60)
    await w!.setProps({ data: [] })
    expect(w!.text()).toContain('沒有資料')
  })
})
