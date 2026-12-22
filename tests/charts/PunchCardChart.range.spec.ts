import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import PunchCardChart from '@/components/library/charts/PunchCardChart.vue'
import { punchBlockSummary, punchCardGrid, punchScaleMax, type PunchBlockSummary } from '@/components/library'

const DATA = [
  { row: '一', col: 8, value: 6 },
  { row: '一', col: 14, value: 2 },
  { row: '一', col: 20, value: 4 },
  { row: '二', col: 8, value: 1 },
  { row: '二', col: 14, value: 9 },
  { row: '二', col: 20, value: 0 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(PunchCardChart, { props: { data: DATA, width: 600, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const key = (k: string, shiftKey = false) => plot().trigger('keydown', { key: k, shiftKey })
const live = () => w!.find('p[aria-live]').text()
const dotR = (id: string) => Number(w!.find(`[data-cell="${id}"] [data-dot]`).attributes('r'))
/** 格子中心（jsdom 的 svg 在 0,0，clientX 就是圖內座標） */
const center = (id: string) => {
  const r = w!.find(`[data-cell="${id}"] rect`)
  const n = (a: string) => Number(r.attributes(a))
  return { clientX: n('x') + n('width') / 2, clientY: n('y') + n('height') / 2 }
}
const fire = async (target: EventTarget, type: string, at: { clientX: number; clientY: number }) => {
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0, ...at }))
  await w!.vm.$nextTick()
}

describe('PunchCardChart 圈選與大小基準', () => {
  it('拖出去又拖回原來那格：什麼都沒選，也不算點了那格', async () => {
    mountIt({ rangeSelectable: true })
    await fire(plot().element, 'pointerdown', center('0-0'))
    await fire(window, 'pointermove', center('1-1'))
    await fire(window, 'pointermove', center('0-0'))
    await fire(window, 'pointerup', center('0-0'))
    await w!.find('[data-cell="0-0"]').trigger('click')
    expect(w!.emitted('update:range')).toBeUndefined()
    expect(w!.emitted('update:selected')).toBeUndefined()
    expect(w!.find('[data-range-rect]').exists()).toBe(false)
  })

  it('工具函式：各列／各欄基準、一塊格子的合計與集中倍數', () => {
    const g = punchCardGrid(DATA)
    expect([punchScaleMax(g)(0, 0), punchScaleMax(g, 'row')(0, 2), punchScaleMax(g, 'col')(0, 2)]).toEqual([9, 6, 4])
    // 起訖顛倒也一樣
    const s = punchBlockSummary(g, { r0: 1, r1: 0, c0: 1, c1: 0 })
    expect(s).toMatchObject({ cells: 4, total: 18, peak: { row: '二', col: '14', value: 9 } })
    expect(s.share).toBeCloseTo(18 / 22)
    expect(s.lift).toBeCloseTo(18 / 22 / (4 / 6))
    expect(punchBlockSummary(punchCardGrid([{ row: 'a', col: 1, value: 0 }]), { r0: 0, r1: 0, c0: 0, c1: 0 }).lift).toBeNull()
  })

  it('大小改以各列為準：每列最大的圓一樣大，並註明不能跨列比較', async () => {
    mountIt({ showSizeBy: true })
    expect(dotR('0-0')).toBeLessThan(dotR('1-1'))
    expect(w!.find('[data-size-note]').exists()).toBe(false)
    await w!.find('[data-size="row"]').trigger('click')
    expect(w!.emitted('update:sizeBy')).toEqual([['row']])
    expect(dotR('0-0')).toBe(dotR('1-1'))
    expect(w!.find('[data-size="row"]').attributes('aria-pressed')).toBe('true')
    expect(w!.find('[data-size-note]').text()).toBe('每列以自己的最大值為準，不同列的圓點不能互相比大小')
  })

  it('拖曳圈選：放開才發事件，拖曳後的 click 不會變成選取', async () => {
    mountIt({ rangeSelectable: true, unit: '次', colFormat: (c: string) => `${c}時` })
    expect(w!.find('[data-range-hint]').exists()).toBe(true)
    await fire(plot().element, 'pointerdown', center('0-0'))
    await fire(window, 'pointermove', center('1-1'))
    expect(w!.find('[data-range-rect]').exists()).toBe(true)
    expect(w!.emitted('update:range')).toBeUndefined()
    await fire(window, 'pointerup', center('1-1'))
    expect(w!.emitted('update:range')).toEqual([[{ rows: ['一', '二'], cols: ['8', '14'] }]])
    expect(w!.find('[data-range-info]').text()).toBe('一～二 × 8時～14時：合計 18 次，佔全部 81.8%，格子佔 66.7%，平均每格是整體的 1.2 倍')
    await w!.find('[data-cell="1-1"]').trigger('click')
    expect(w!.emitted('update:selected')).toBeUndefined()
    // 沒有移動：一般點擊
    await fire(plot().element, 'pointerdown', center('0-2'))
    await fire(window, 'pointerup', center('0-2'))
    await w!.find('[data-cell="0-2"]').trigger('click')
    expect(w!.emitted('update:selected')).toEqual([[{ row: '一', col: '20' }]])
    expect(w!.emitted('update:range')).toHaveLength(1)
    await w!.find('[data-clear-range]').trigger('click')
    expect(w!.emitted('update:range')![1]).toEqual([null])
    expect(live()).toBe('已清除範圍')
  })

  it('沒開啟時拖曳沒有作用', async () => {
    mountIt({ range: { rows: ['一', '二'], cols: ['8', '14'] } })
    await fire(plot().element, 'pointerdown', center('0-0'))
    await fire(window, 'pointermove', center('1-1'))
    await fire(window, 'pointerup', center('1-1'))
    expect(w!.find('[data-range-rect]').exists()).toBe(false)
    expect(w!.emitted('update:range')).toBeUndefined()
  })

  it('鍵盤 Shift 加方向鍵圈選；Esc 先關提示再清除', async () => {
    mountIt({ rangeSelectable: true })
    await key('ArrowDown') // 從最大的一格（二 · 14）開始
    await key('ArrowUp', true)
    await key('ArrowLeft', true)
    expect(w!.emitted('update:range')!.at(-1)).toEqual([{ rows: ['一', '二'], cols: ['8', '14'] }])
    expect((w!.vm as unknown as { rangeSummary: () => PunchBlockSummary }).rangeSummary().total).toBe(18)
    await key('Escape')
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    expect(w!.find('[data-range-rect]').exists()).toBe(true)
    await key('Escape')
    expect(w!.emitted('update:range')!.at(-1)).toEqual([null])
  })

  it('找不到頭尾時不畫', () => {
    mountIt({ rangeSelectable: true, range: { rows: ['一', '三'], cols: ['8', '14'] } })
    expect(w!.find('[data-range-rect]').exists()).toBe(false)
  })
})
