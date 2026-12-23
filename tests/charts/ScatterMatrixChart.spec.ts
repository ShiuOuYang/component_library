import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import ScatterMatrixChart from '@/components/library/charts/ScatterMatrixChart.vue'
import type { MatrixBrush, ScatterMatrixPair, ScatterMatrixRowEvent } from '@/components/library'

const DATA = [
  { label: 'L1', x: 1, y: 2, z: 5, g: 'M1' },
  { label: 'L2', x: 2, y: 4, z: 3, g: 'M1' },
  { label: 'L3', x: 3, y: 6, z: 4, g: 'M2' },
  { label: 'L4', x: 4, y: 8, z: 1, g: 'M2' },
  { label: 'L5', x: 5, y: 10, z: 2, g: 'M2' },
]
const FIELDS = [{ key: 'x', label: '溫度' }, { key: 'y', label: '壓力' }, { key: 'z', label: '厚度' }]
// 寬 300、3 欄：格子 (300 − 34) / 3 ≈ 88.7 px；格子 1-0 的範圍是 x 30～118.7、y 92.7～181.3
const BASE = { data: DATA, fields: FIELDS, width: 300 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(ScatterMatrixChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const live = () => w!.find('p[aria-live]').text()
const cell = (id: string) => w!.find(`[data-cell="${id}"]`)
const key = (k: string) => plot().trigger('keydown', { key: k })
const last = <T>(name: string) => {
  const list = w!.emitted(name) ?? []
  return list[list.length - 1]?.[0] as T
}
// 🔧 jsdom 的 trigger 不能設定 pointer 事件的 clientX：直接建立事件（jsdom 的 svg 位置是 0，clientX 就是圖內座標）
const fire = async (el: Element, type: string, x: number, y: number) => {
  el.dispatchEvent(new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true, cancelable: true }))
  await w!.vm.$nextTick()
}
async function drag(x0: number, y0: number, x1: number, y1: number) {
  await fire(cell('1-0').find('[data-cell-bg]').element, 'pointerdown', x0, y0)
  await fire(plot().element, 'pointermove', x1, y1)
  await fire(plot().element, 'pointerup', x1, y1)
}

describe('ScatterMatrixChart', () => {
  it('下三角散佈圖、上三角相關係數、對角線分布；標題列寫出相關最強的一對', () => {
    mountIt({ title: '參數' })
    expect(w!.findAll('[data-cell]')).toHaveLength(9)
    expect(w!.findAll('[data-kind="lower"]')).toHaveLength(3)
    expect(w!.findAll('[data-kind="upper"]')).toHaveLength(3)
    expect(w!.findAll('[data-kind="diag"]')).toHaveLength(3)
    expect(cell('1-0').findAll('[data-point]')).toHaveLength(5)
    expect(w!.findAll('[data-diag-label]').map((t) => t.text())).toEqual(['溫度', '壓力', '厚度'])
    expect(cell('0-1').find('[data-r]').text()).toBe('1.00')
    expect(cell('0-2').find('[data-r]').text()).toMatch(/^−0\.\d\d$/)
    expect(w!.find('[data-strongest]').text()).toBe('相關最強：溫度 × 壓力（r = 1.00）')
    expect(plot().attributes('aria-label')).toContain('參數：3 個參數、5 筆')
    expect(w!.findAll('tbody tr')).toHaveLength(3)
  })

  it('拖曳框選：選到的列送出 selection-change 與 update:brush；只點一下會清除', async () => {
    mountIt()
    await drag(31, 93, 117, 180)
    expect(last<number[]>('selection-change')).toEqual([0, 1, 2, 3, 4])
    expect(last<MatrixBrush>('update:brush')).toMatchObject({ x: 'x', y: 'y' })
    expect(w!.find('[data-brush-count]').text()).toContain('框選 5 / 5 筆')
    // 對角線分布疊上選到的部分
    expect(w!.findAll('[data-sel-bin]').length).toBeGreaterThan(0)
    // 只框左邊（溫度 ≤ 約 2.5）
    await drag(31, 93, 64, 180)
    expect(last<number[]>('selection-change')).toEqual([0, 1])
    expect(live()).toBe('框選 2 / 5 筆')
    expect((w!.vm as unknown as { selectedIndices: () => number[] }).selectedIndices()).toEqual([0, 1])
    await drag(50, 120, 50, 120)
    expect(last('update:brush')).toBeNull()
    expect(last<number[]>('selection-change')).toEqual([])
    expect(w!.find('[data-brush-count]').exists()).toBe(false)
  })

  it('v-model:brush 由外部帶入；清除按鈕', async () => {
    mountIt({ brush: { x: 'x', y: 'z', x0: 2.5, x1: 9, y0: 0, y1: 3.5 } })
    expect((w!.vm as unknown as { selectedIndices: () => number[] }).selectedIndices()).toEqual([3, 4])
    expect(w!.find('[data-brush-count]').text()).toContain('框選 2 / 5 筆')
    await w!.find('[data-clear-brush]').trigger('click')
    expect(last('update:brush')).toBeNull()
    expect(live()).toBe('已清除框選')
  })

  it('滑過一點送出 point-hover；點上三角送出 pair-click', async () => {
    mountIt()
    await cell('1-0').find('[data-point="2"]').trigger('mouseenter')
    expect(last<ScatterMatrixRowEvent>('point-hover')).toMatchObject({ index: 2, label: 'L3' })
    expect(w!.find('[data-tooltip]').text()).toContain('L3')
    expect(live()).toContain('L3')
    await plot().trigger('mouseleave')
    expect(last('point-hover')).toBeNull()
    await cell('0-2').find('[data-cell-bg]').trigger('click')
    const p = last<ScatterMatrixPair>('pair-click')
    expect(p).toMatchObject({ x: 'z', y: 'x', n: 5 })
    expect(p.r).toBeLessThan(0)
  })

  it('離開點一段距離後，換回這一格的相關係數；剛離開（12px 內）不換', async () => {
    mountIt()
    const dot = cell('1-0').find('[data-point="2"]')
    const bg = cell('1-0').find('[data-cell-bg]')
    const [x, y] = [Number(dot.attributes('cx')), Number(dot.attributes('cy'))]
    const tip = () => w!.find('[data-tooltip]').text()
    await dot.trigger('mouseenter')
    await bg.trigger('mouseenter')
    await fire(bg.element, 'mousemove', x + 10, y)
    expect(tip()).toContain('L3')
    await fire(bg.element, 'mousemove', x + 30, y)
    expect(tip()).toContain('r = ')
    expect(last('point-hover')).toBeNull()
  })

  it('鍵盤：方向鍵在格子間移動並朗讀、Enter 送出這一對、Esc 清除框選', async () => {
    mountIt({ brush: { x: 'x', y: 'y', x0: 0, x1: 9, y0: 0, y1: 99 } })
    await key('ArrowDown')
    expect(live()).toBe('溫度 × 壓力：r = 1.00，強相關（n = 5）')
    await key('ArrowUp')
    expect(live()).toContain('溫度，最小 1')
    await key('ArrowRight')
    await key('Enter')
    expect(last<ScatterMatrixPair>('pair-click')).toMatchObject({ x: 'y', y: 'x' })
    await key('Escape')
    expect(last('update:brush')).toBeNull()
  })

  it('群組圖例；不給 fields 時自動取數值欄位；少於兩欄顯示空狀態', async () => {
    mountIt({ fields: [], groupField: 'g' })
    expect(w!.findAll('[data-legend] li')).toHaveLength(2)
    expect(w!.findAll('[data-diag-label]').map((t) => t.text())).toEqual(['x', 'y', 'z'])
    await w!.setProps({ fields: [{ key: 'x' }] })
    expect(w!.findAll('[data-cell]')).toHaveLength(0)
    expect(w!.text()).toContain('至少需要兩個數值欄位')
  })
})
