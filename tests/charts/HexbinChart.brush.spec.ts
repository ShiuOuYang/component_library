import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import HexbinChart from '@/components/library/charts/HexbinChart.vue'
import { hexbinPixels, hexCore, hexOutline } from '@/components/library'

// 繪圖區 328 × 244，x、y 範圍 0～10
const DATA = [
  ...Array.from({ length: 5 }, (_, k) => ({ id: `a${k}`, x: 2, y: 2 })),
  { id: 'm', x: 5, y: 5 },
  { id: 'b0', x: 8, y: 8 },
  { id: 'b1', x: 8, y: 8 },
  { id: 'bad', x: null, y: 3 },
]
const px = (v: number) => (v / 10) * 328
const py = (v: number) => 244 - (v / 10) * 244

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(HexbinChart, { props: { data: DATA, width: 400, height: 300, xDomain: [0, 10], yDomain: [0, 10], xLabel: '厚度', yLabel: '比例', ...props }, attachTo: document.body }))
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const key = (k: string, shiftKey = false) => w!.find('[data-plot]').trigger('keydown', { key: k, shiftKey })
const live = () => w!.find('p[aria-live]').text()
const ev = (type: string, x: number, y: number) => new MouseEvent(type, { clientX: x, clientY: y, button: 0, bubbles: true })
async function drag(a: [number, number], b: [number, number]): Promise<void> {
  const hit = w!.find('[data-overlay]').element
  hit.dispatchEvent(ev('pointerdown', px(a[0]), py(a[1])))
  window.dispatchEvent(ev('pointermove', px(b[0]), py(b[1])))
  window.dispatchEvent(ev('pointerup', px(b[0]), py(b[1])))
  hit.dispatchEvent(ev('click', px(b[0]), py(b[1])))
  await nextTick()
}

describe('HexbinChart 格子大小、涵蓋範圍、框選、迴歸線', () => {
  it('hexCore 從最密的開始加到夠；hexOutline 只畫外圍的邊', () => {
    const bins = hexbinPixels(DATA.map((d) => ({ x: d.x === null ? NaN : px(d.x), y: py(d.y) })), 10)
    expect(hexCore(bins, 0.5)).toMatchObject({ count: 5, share: 0.625 })
    expect(hexCore(bins, 0.8)!.bins).toHaveLength(2)
    expect(hexCore(bins, 1)!.share).toBe(1)
    expect(hexCore(bins, 0)).toBeNull()
    expect(hexCore([], 0.5)).toBeNull()
    const edges = (cells: [number, number][]) => hexOutline(cells.map(([i, j]) => ({ key: `${i},${j}`, i, j, cx: 0, cy: 0, indices: [], count: 1 })), 10).split('M').length - 1
    expect(edges([[0, 0]])).toBe(6)
    // 相鄰兩格共用一邊；奇數列往右錯開半格，所以 (0,1) 與 (0,0)、(1,0) 都相鄰
    expect(edges([[0, 0], [1, 0]])).toBe(10)
    expect(edges([[0, 0], [1, 0], [0, 1]])).toBe(12)
    expect(edges([[0, 0], [1, 1]])).toBe(12)
  })

  it('涵蓋範圍切換：畫外框、列出格數與兩軸範圍；取消', async () => {
    mountIt({ coreSwitchable: true })
    expect(w!.find('[data-core="none"]').attributes('aria-pressed')).toBe('true')
    expect(w!.find('[data-core-outline]').exists()).toBe(false)
    await w!.find('[data-core="0.8"]').trigger('click')
    expect(emitted('update:core')).toEqual([0.8])
    expect(w!.find('[data-core-text]').text()).toBe('最密的 2 格涵蓋 88% 的點：厚度 2～8，比例 2～8')
    expect(w!.find('[data-core-outline]').exists()).toBe(true)
    await w!.find('[data-core="none"]').trigger('click')
    expect(emitted('update:core')[1]).toBeNull()
    expect(live()).toBe('已取消涵蓋範圍')
  })

  it('調格子大小：按鈕與 + −，選取換成原位置的新格子；到最小時不能再按', async () => {
    mountIt({ radiusAdjustable: true, radius: 10 })
    await w!.find('[data-overlay]').trigger('click', { clientX: px(2), clientY: py(2) })
    const before = emitted('update:selectedBin')[0]
    await w!.find('[data-radius-up]').trigger('click')
    expect(emitted('update:radius')).toEqual([13])
    expect(live()).toBe('格子半徑 13')
    const after = emitted('update:selectedBin')[1]
    expect(after).not.toBe(before)
    expect(w!.find(`path[data-bin="${after}"]`).attributes('data-count')).toBe('5')
    expect(w!.find('[data-selected-text]').text()).toBe('已選取一格，5 點')
    await key('-')
    expect(emitted('update:radius')).toEqual([13, 10])
    await w!.setProps({ radius: 4 })
    expect((w!.find('[data-radius-down]').element as HTMLButtonElement).disabled).toBe(true)
    // 沒開時 + − 不動作
    await w!.setProps({ radiusAdjustable: false })
    await key('+')
    expect(emitted('update:radius')).toHaveLength(2)
  })

  it('拖曳框選：放開才發出、不會同時選取格子；點一下仍是選取；清除', async () => {
    mountIt({ brushable: true, xUnit: 'µm' })
    expect(w!.find('[data-brush-hint]').exists()).toBe(true)
    await drag([10, 10], [4, 4])
    const b = emitted('update:brush')[0] as { x: number[]; y: number[] }
    expect([...b.x, ...b.y].map((v) => Math.round(v))).toEqual([4, 10, 4, 10])
    expect(w!.find('[data-brush-text]').text()).toContain('框選 3 點（37.5%）：厚度平均 7 µm、比例平均 7、r = 1.00')
    expect(w!.emitted('update:selectedBin')).toBeUndefined()
    await w!.find('[data-overlay]').trigger('click', { clientX: px(2), clientY: py(2) })
    expect(emitted('update:selectedBin')).toHaveLength(1)
    await w!.setProps({ title: 'x' })
    expect(w!.find('[data-brush]').exists()).toBe(true)
    await w!.find('[data-clear-brush]').trigger('click')
    expect(emitted('update:brush')[1]).toBeNull()
    expect(live()).toBe('已取消框選')
    await w!.setProps({ brush: { x: [3, 4], y: [3, 4] } })
    expect(w!.find('[data-brush-text]').text()).toContain('框選範圍內沒有點')
  })

  it('Shift + 方向鍵框選，Esc 分層：提示 → 框選 → 選取；迴歸線與相關係數', async () => {
    mountIt({ brushable: true, showRegression: true })
    expect(w!.find('[data-fit-text]').text()).toBe('r = 1.00（n 8）')
    const line = w!.find('[data-regression]')
    expect(Number(line.attributes('y1'))).toBeCloseTo(244)
    expect(Number(line.attributes('y2'))).toBeCloseTo(0)
    await key('Home')
    await key('Enter')
    await key('ArrowRight', true)
    expect(w!.find('[data-brush-text]').text()).toContain('框選 6 點')
    await key('ArrowRight', true)
    expect(w!.find('[data-brush-text]').text()).toContain('框選 8 點')
    await key('Escape')
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    expect(w!.find('[data-brush-text]').exists()).toBe(true)
    await key('Escape')
    expect(w!.find('[data-brush-text]').exists()).toBe(false)
    expect(w!.find('[data-selected-text]').exists()).toBe(true)
    await key('Escape')
    expect(w!.find('[data-selected-text]').exists()).toBe(false)
  })
})
