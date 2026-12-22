import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import CandlestickChart from '@/components/library/charts/CandlestickChart.vue'
import { buildCandles, candleSpanSummary, nextCandleBreach } from '@/components/library'

const DATA = [
  { day: 'D1', open: 10, high: 12, low: 9, close: 11 },
  { day: 'D2', open: 11, high: 13, low: 10, close: 10 },
  { day: 'D3', open: 10, high: 16, low: 9.5, close: 12 },
  { day: 'D4', open: 12, high: 12.5, low: 7, close: 8 },
]
const FIELDS = { periodField: 'day', openField: 'open', highField: 'high', lowField: 'low', closeField: 'close' }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(CandlestickChart, { props: { data: DATA, periodField: 'day', width: 600, height: 280, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const key = (k: string, shiftKey = false) => plot().trigger('keydown', { key: k, shiftKey })
const live = () => w!.find('p[aria-live]').text()
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const ev = (type: string, clientX: number) => new MouseEvent(type, { clientX, button: 0, bubbles: true })

describe('CandlestickChart 選段、振幅、跳到超出界限的期別', () => {
  it('工具函式', () => {
    const cs = buildCandles(DATA, FIELDS, { upper: 15, lower: 8 })
    const s = candleSpanSummary(cs, 1, 3)!
    expect(s).toMatchObject({ periods: 3, open: 11, close: 8, change: -3, breaches: 2 })
    expect([s.highest.key, s.lowest.key]).toEqual(['D3', 'D4'])
    expect(s.meanRange).toBeCloseTo((3 + 6.5 + 5.5) / 3)
    expect(candleSpanSummary(cs, 2, 4)).toBeNull()
    expect([nextCandleBreach(cs, null, 1), nextCandleBreach(cs, 2, 1), nextCandleBreach(cs, 3, 1), nextCandleBreach(cs, null, -1)]).toEqual([2, 3, 2, 3])
    expect(nextCandleBreach(buildCandles(DATA, FIELDS), null, 1)).toBe(-1)
  })

  it('n / p 與按鈕逐一跳到超出界限的期別；沒有時不顯示按鈕', async () => {
    mountIt({ upperLimit: 15, lowerLimit: 8 })
    await key('n')
    expect(live()).toContain('D3')
    await key('n')
    expect(live()).toContain('D4')
    await w!.find('[data-prev-breach]').trigger('click')
    expect(live()).toContain('D3')
    await w!.setProps({ upperLimit: null, lowerLimit: null })
    expect(w!.find('[data-next-breach]').exists()).toBe(false)
    await key('n')
    expect(live()).toContain('D3')
  })

  it('拖曳或 Shift + 左右鍵選一段；拖曳後的 click 不算選取', async () => {
    mountIt({ rangeSelectable: true, unit: '°C' })
    const box = (k: string) => {
      const r = w!.find(`[data-candle="${k}"] [data-candle-hit]`)
      return Number(r.attributes('x')) + Number(r.attributes('width')) / 2
    }
    plot().element.dispatchEvent(ev('pointerdown', box('D4')))
    window.dispatchEvent(ev('pointermove', box('D2')))
    window.dispatchEvent(ev('pointerup', box('D2')))
    await nextTick()
    expect(emitted('update:range')).toEqual([['D2', 'D4']])
    expect(w!.find('[data-range-text]').text()).toBe('D2～D4（3 期），開到收 −3 °C，最高 16 °C（D3）、最低 7 °C（D4），平均振幅 5 °C')
    expect(Number(w!.find('[data-range-band]').attributes('width'))).toBeCloseTo(box('D4') - box('D1'))
    await w!.find('[data-candle="D2"]').trigger('click')
    expect(w!.emitted('candle-click')).toBeUndefined()
    await w!.find('[data-clear-range]').trigger('click')
    await key('Home')
    await key('ArrowRight', true)
    expect(emitted('update:range').slice(1)).toEqual([null, ['D1', 'D2']])
    await key('Escape')
    await key('Escape')
    expect(emitted('update:range')[3]).toBeNull()
  })

  it('showAmplitude：每期一條、平均線、超過上限標紅並計數；主圖讓出高度', async () => {
    mountIt()
    const yLast = () => Number(w!.find('[data-candle="D4"] [data-wick]').attributes('y2'))
    const before = yLast()
    expect(w!.find('[data-amplitude]').exists()).toBe(false)
    await w!.setProps({ showAmplitude: true, amplitudeLimit: 5 })
    expect(yLast()).toBeLessThan(before)
    expect(w!.findAll('[data-amp]')).toHaveLength(4)
    expect(w!.findAll('[data-over]').map((e) => e.attributes('data-amp'))).toEqual(['D3', 'D4'])
    expect(w!.find('[data-amplitude-text]').text()).toBe('平均振幅 4.5，振幅超過 5 有 2 期')
    expect(w!.find('[data-amp-limit]').exists()).toBe(true)
  })
})
