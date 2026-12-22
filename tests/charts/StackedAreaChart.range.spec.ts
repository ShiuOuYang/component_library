import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import StackedAreaChart from '@/components/library/charts/StackedAreaChart.vue'
import { stackSeries, stackSpanSummary } from '@/components/library'

const DATA = [
  { m: 'W1', a: 6, b: 2 },
  { m: 'W2', a: 6, b: 10 },
  { m: 'W3', a: 8, b: 12 },
  { m: 'W4', a: 6, b: 4 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(StackedAreaChart, { props: { data: DATA, xField: 'm', seriesLabels: { a: '刮傷', b: '壓傷' }, width: 640, height: 300, unit: '件', ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const key = (k: string, shiftKey = false) => plot().trigger('keydown', { key: k, shiftKey })
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const ev = (type: string, clientX: number) => new MouseEvent(type, { clientX, button: 0, bubbles: true })
const text = () => w!.find('[data-range-text]').text()
async function drag(x0: number, x1: number): Promise<void> {
  plot().element.dispatchEvent(ev('pointerdown', x0))
  window.dispatchEvent(ev('pointermove', x1))
  window.dispatchEvent(ev('pointerup', x1))
  await nextTick()
}

describe('StackedAreaChart 選段、模式切換、底層系列', () => {
  it('stackSpanSummary：段內與其他期的每期平均，依差異大小排序', () => {
    const st = stackSeries(DATA, { xField: 'm', keys: ['a', 'b'] })
    const s = stackSpanSummary(st, 1, 2)!
    expect(s).toMatchObject({ periods: 2, total: 36, mean: 18, restMean: 9 })
    expect(s.items).toEqual([
      { key: 'b', total: 22, mean: 11, restMean: 3, diff: 8 },
      { key: 'a', total: 14, mean: 7, restMean: 6, diff: 1 },
    ])
    expect(stackSpanSummary(st, 0, 3)!.items[0]).toMatchObject({ key: 'b', restMean: null, diff: null })
    expect(stackSpanSummary(st, 2, 4)).toBeNull()
    expect(stackSpanSummary(st, -1, 1)).toBeNull()
  })

  it('拖曳選一段：文字、各系列、兩側蓋淡；拖曳後的 click 不算選取', async () => {
    mountIt({ rangeSelectable: true })
    expect(w!.find('[data-range-hint]').exists()).toBe(true)
    await drag(230, 440)
    expect(emitted('update:range')).toEqual([['W2', 'W3']])
    expect(text()).toBe('W2～W3（2 期）：合計 36 件，每期平均 18 件，其他期平均 9 件')
    expect(w!.findAll('[data-range-item]').map((e) => e.text())).toEqual(['壓傷 11 件（+8）', '刮傷 7 件（+1）'])
    expect(w!.find('[data-range-band]').exists()).toBe(true)
    await w!.find('[data-layer="a"]').trigger('click')
    expect(w!.emitted('update:selected')).toBeUndefined()
    // 沒移到別期就放開：一般點擊
    await drag(230, 232)
    expect(emitted('update:range')).toHaveLength(1)
    await w!.find('[data-layer="a"]').trigger('click')
    expect(emitted('update:selected')).toEqual(['a'])
    await w!.find('[data-clear-range]').trigger('click')
    expect(emitted('update:range')[1]).toBeNull()
  })

  it('Shift + 左右鍵選一段，Esc 取消；沒開啟時只移動', async () => {
    mountIt({ rangeSelectable: true })
    await key('Home')
    await key('ArrowRight', true)
    await key('ArrowRight', true)
    expect(emitted('update:range')).toEqual([['W1', 'W2'], ['W1', 'W3']])
    await key('Escape')
    await key('Escape')
    expect(emitted('update:range')[2]).toBeNull()
    w!.unmount()
    mountIt({ range: ['W1', 'W2'] })
    expect(w!.find('[data-range]').exists()).toBe(false)
    await key('Home')
    await key('ArrowRight', true)
    expect(w!.emitted('update:range')).toBeUndefined()
  })

  it('找不到頭尾的範圍不畫；模式切換；選取的系列移到最底層', async () => {
    mountIt({ rangeSelectable: true, range: ['W2', 'W9'], modeSwitchable: true, rebaseable: true, selected: 'b' })
    expect(w!.find('[data-range-hint]').exists()).toBe(true)
    await w!.find('[data-mode="percent"]').trigger('click')
    expect(emitted('update:mode')).toEqual(['percent'])
    expect(w!.findAll('[data-y-tick]').map((e) => e.text())).toContain('100%')
    await w!.find('[data-to-base]').trigger('click')
    expect(emitted('update:baseSeries')).toEqual(['b'])
    expect(w!.findAll('[data-layer]').map((e) => e.attributes('data-layer'))).toEqual(['b', 'a'])
    expect(w!.findAll('[data-legend-toggle]').map((e) => e.text())).toEqual(['刮傷', '壓傷'])
    expect(w!.find('[data-base-text]').text()).toContain('最底層：壓傷')
    await w!.find('[data-reset-base]').trigger('click')
    expect(w!.findAll('[data-layer]').map((e) => e.attributes('data-layer'))).toEqual(['a', 'b'])
  })
})
