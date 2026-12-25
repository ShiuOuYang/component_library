import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import DualAxisComboChart from '@/components/library/charts/DualAxisComboChart.vue'
import FacetedChart from '@/components/library/charts/FacetedChart.vue'
import GridFacetChart from '@/components/library/charts/GridFacetChart.vue'
import type { ChartMargin } from '@/components/library/charts/types/chart.types'

/** 圖表外框：沒有給 margin 時的留白、軸標題、圖例換列、刻度文字、空資料 */
let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

type Cat = { k: string; v: number }
type Pt = { x: number; y: number }
const bar = (cats: string[], extra: Record<string, unknown> = {}) => ({ type: 'bar', name: '產量', data: cats.map((k, i) => ({ k, v: i + 1 })), xValue: (d: Cat) => d.k, yValue: (d: Cat) => d.v, ...extra })
const line = (extra: Record<string, unknown> = {}) => ({ type: 'line', name: '良率', data: [0, 5, 10].map((x) => ({ x, y: x })), xValue: (d: Pt) => d.x, yValue: (d: Pt) => d.y, ...extra })

async function mountChart(props: Record<string, unknown> = {}) {
  wrapper = mount(DualAxisComboChart, {
    props: { width: 600, height: 400, animationDuration: 0, layers: [bar(['A', 'B', 'C'])], ...props } as never,
    attachTo: document.body,
  })
  await nextTick()
  await nextTick()
  // 座標軸的刻度文字由 d3 的 transition 畫，要等一下
  await new Promise((r) => setTimeout(r, 30))
  return wrapper
}
/** 四周的留白 */
function margins(w: VueWrapper): ChartMargin {
  const [, left, top] = w.find('svg > g').attributes('transform')!.match(/translate\(([\d.]+), ([\d.]+)\)/)!.map(Number)
  const clip = w.find('clipPath rect')
  return { top, left, right: w.props('width') - left - Number(clip.attributes('width')), bottom: w.props('height') - top - Number(clip.attributes('height')) } as ChartMargin
}
const xTicks = (w: VueWrapper) => w.findAll('.x-axis .tick text').map((t) => t.text())
const legendY = (w: VueWrapper) => w.findAll('.legend-item').map((g) => Number(g.attributes('transform')!.match(/, ([\d.-]+)\)/)![1]))

describe('沒有給 margin 時的留白', () => {
  it('上方：有標題才留（原本一律 60px）', async () => {
    const w = await mountChart()
    expect(margins(w)).toMatchObject({ top: 20, left: 80, right: 80 })
    await w.setProps({ title: '月產量' } as never)
    expect(margins(w).top).toBe(60)
  })

  it('只給其中一邊：其他邊維持自動', async () => {
    const w = await mountChart({ margin: { left: 120 } })
    expect(margins(w)).toMatchObject({ top: 20, left: 120, right: 80 })
  })

  it('下方：標籤轉了角度就加高，最多佔圖高的四成，再長就截短；完全放得下圖例', async () => {
    const w = await mountChart()
    const flat = margins(w).bottom
    await w.setProps({ layers: [bar(['北區第一產線', '北區第二產線', '南區第一產線'])], xAxisLabelRotate: -45 } as never)
    const rotated = margins(w).bottom
    expect(rotated).toBeGreaterThan(flat + 20)
    await w.setProps({ layers: [bar(['非常長的產線名稱'.repeat(8), 'B', 'C'])] } as never)
    await new Promise((r) => setTimeout(r, 30))
    expect(margins(w).bottom).toBeGreaterThan(rotated)
    expect(margins(w).bottom).toBeLessThan(400 * 0.4 + 60)
    expect(xTicks(w)[0]).toMatch(/…$/)
    // 圖例（15px 高）的底邊在圖內
    const { top, bottom } = margins(w)
    expect(top + legendY(w)[0] + 15).toBeLessThanOrEqual(400)
    expect(legendY(w)[0]).toBeGreaterThan(400 - top - bottom)
  })

  it('沒有圖例時下方只留刻度文字', async () => {
    const w = await mountChart({ layers: [bar(['A'], { legend: { show: false } })] })
    expect(w.findAll('.legend-item')).toHaveLength(0)
    expect(margins(w).bottom).toBe(32)
  })

  it('窄圖：左右依刻度文字的寬度縮小，兩邊一樣寬', async () => {
    const w = await mountChart({ width: 320 })
    expect(margins(w)).toMatchObject({ left: 36, right: 36 })
    await w.setProps({ yLeftAxisFormat: (v: number) => `${v} 百萬` } as never)
    expect(margins(w).left).toBeGreaterThan(36)
    expect(margins(w).left).toBe(margins(w).right)
    await w.setProps({ width: 480 } as never)
    expect(margins(w).left, '480px 以上固定 80，上下排的圖才對得齊').toBe(80)
  })
})

describe('圖例', () => {
  it('用手指時一列 24px，上下兩項不會按錯；整項（色塊、文字與中間的空隙）都點得到，匯出的圖片沒有這塊', async () => {
    const four = ['一月', '二月', '三月', '四月'].map((name) => line({ name: `${name}的良率與目標` }))
    const rows = (w: VueWrapper) => [...new Set(legendY(w))]
    const mouse = await mountChart({ width: 320, layers: four })
    const [a, b] = rows(mouse)
    expect(b - a).toBe(20)
    const hit = mouse.find('.legend-item .legend-hit')
    expect(hit.attributes('data-export-ignore')).toBe('')
    expect(Number(hit.attributes('height'))).toBe(20)
    expect(Number(hit.attributes('width'))).toBeGreaterThan(100)
    mouse.unmount()

    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(pointer: coarse)', media: query, addEventListener() {}, removeEventListener() {} }))
    const touch = await mountChart({ width: 320, layers: four })
    const [c, d] = rows(touch)
    expect(d - c).toBe(24)
    expect(Number(touch.find('.legend-item .legend-hit').attributes('height'))).toBe(24)
    // 不能點的圖例照舊
    await touch.setProps({ layerToggle: false } as never)
    await new Promise((r) => setTimeout(r, 30))
    expect(touch.find('.legend-hit').exists()).toBe(false)
    vi.unstubAllGlobals()
  })

  const many = Array.from({ length: 8 }, (_, i) => line({ name: `第 ${i + 1} 條產線良率` }))

  it('放不下就換列，下方跟著加高；每一列都在圖內', async () => {
    const w = await mountChart({ layers: many, xScaleType: 'linear' })
    const rows = [...new Set(legendY(w))]
    expect(rows.length).toBeGreaterThan(1)
    expect(margins(w).top + rows.at(-1)! + 15).toBeLessThanOrEqual(400)
  })

  it('自己給的下方留白放不下的列不畫，不會只露出上半截；圖層設了 legend.show 時照畫，整列在圖外的不畫', async () => {
    const w = await mountChart({ layers: many, xScaleType: 'linear', margin: { bottom: 60 } })
    expect(w.findAll('.legend-item'), '兩列都放得下').toHaveLength(8)
    await w.setProps({ margin: { bottom: 40 } } as never)
    expect(w.findAll('.legend-item'), '只放得下一列').toHaveLength(4)
    expect(new Set(legendY(w)).size).toBe(1)
    await w.setProps({ margin: { bottom: 20 } } as never)
    expect(w.findAll('.legend-item')).toHaveLength(0)
    // 🔧 原本整列畫在圖外（看不到），鍵盤 Tab 卻會停在上面
    await w.setProps({ layers: [{ ...many[0], legend: { show: true } }] } as never)
    expect(w.findAll('.legend-item'), '整列都在圖外').toHaveLength(0)
    await w.setProps({ margin: { bottom: 30 } } as never)
    expect(w.findAll('.legend-item'), '露得出一部分').toHaveLength(1)
  })
})

describe('軸標題（原本設了不會畫出來）', () => {
  it('X 在刻度下方、Y 直排在兩側；沒有右軸時不畫右邊的', async () => {
    const w = await mountChart({ xAxisLabel: '產線', yLeftAxisLabel: '產量（片）', yRightAxisLabel: '良率' })
    const texts = () => w.findAll('[data-axis-title]').map((t) => [t.attributes('data-axis-title'), t.text()])
    expect(texts()).toEqual([['x', '產線'], ['y-left', '產量（片）']])
    expect(w.find('[data-axis-title="y-left"]').attributes('transform')).toContain('rotate(-90)')
    expect(margins(w).bottom).toBe(32 + 18 + 15 + 13) // 刻度、軸標題、圖例

    await w.setProps({ layers: [line(), line({ yAxis: 'right', name: '右' })], xScaleType: 'linear' } as never)
    expect(texts().map((t) => t[0])).toEqual(['x', 'y-left', 'y-right'])
    await w.setProps({ xAxisLabel: '', yLeftAxisLabel: '', yRightAxisLabel: '' } as never)
    expect(texts()).toEqual([])
  })

  it('太長時截短，完整文字在 <title>；圖表標題也是', async () => {
    const long = '非常長的軸標題'.repeat(20)
    const w = await mountChart({ title: long, yLeftAxisLabel: long })
    for (const sel of ['.chart-title', '[data-axis-title="y-left"]']) {
      expect(w.find(sel).element.firstChild!.textContent).toMatch(/…$/)
      expect(w.find(`${sel} title`).text()).toBe(long)
    }
  })
})

describe('X 刻度文字', () => {
  it('類別標籤放不下時截短；連四個字都放不下時隔幾個標一個，能整個寫就整個寫', async () => {
    const w = await mountChart({ layers: [bar(Array.from({ length: 6 }, (_, i) => `第 ${i + 1} 生產線（夜班支援）`))] })
    expect(xTicks(w)).toHaveLength(6)
    expect(xTicks(w).every((s) => s.endsWith('…'))).toBe(true)
    await w.setProps({ layers: [bar(Array.from({ length: 22 }, (_, i) => `2026-10-${i + 1}`))] } as never)
    await new Promise((r) => setTimeout(r, 30))
    expect(xTicks(w).length).toBeLessThan(12)
    expect(xTicks(w)[0]).toBe('2026-10-1')
  })

  it('連續軸的標籤很寬時少放幾個；時間軸用 24 小時制', async () => {
    const w = await mountChart({ layers: [line()], xScaleType: 'linear' })
    const normal = xTicks(w).length
    await w.setProps({ xAxisFormat: (v: number) => `第 ${v} 批（2026 年度）` } as never)
    await new Promise((r) => setTimeout(r, 30))
    expect(xTicks(w).length).toBeLessThan(normal)

    const t = (h: number) => new Date(2026, 8, 2, h)
    await w.setProps({ xAxisFormat: null, xScaleType: 'time', layers: [line({ data: [6, 14, 22].map((h) => ({ x: t(h), y: 1 })) })] } as never)
    await new Promise((r) => setTimeout(r, 30))
    expect(xTicks(w)).toContain('15:00')
    expect(xTicks(w).join()).not.toMatch(/AM|PM/)
  })
})

describe('沒有資料', () => {
  it('中間顯示文字，讀屏名稱也說明；可自訂或不顯示', async () => {
    const w = await mountChart({ layers: [], title: '月產量' })
    expect(w.find('[data-empty]').text()).toBe('沒有資料')
    expect(w.attributes('aria-label')).toBe('月產量：沒有資料')
    await w.setProps({ emptyText: '請先選擇產線' } as never)
    expect(w.find('[data-empty]').text()).toBe('請先選擇產線')
    await w.setProps({ emptyText: '' } as never)
    expect(w.find('[data-empty]').exists()).toBe(false)
    await w.setProps({ emptyText: undefined, layers: [bar(['A'])] } as never)
    expect(w.find('[data-empty]').exists()).toBe(false)
  })

  it('整欄都是空值：不畫、不拋錯', async () => {
    const w = await mountChart({ layers: [line({ data: [{ x: 1, y: null }, { x: 2, y: null }] })], xScaleType: 'linear' })
    expect(w.html()).not.toContain('NaN')
    expect(w.findAll('.y-axis-left .tick')).toHaveLength(0)
  })
})

describe('右軸', () => {
  it('堆疊長條掛右軸時照右軸的範圍畫', async () => {
    const stacked = { type: 'stacked-bar', yAxis: 'right', data: [{ k: 'A', a: 60, b: 40 }], stackKeys: ['a', 'b'], xValue: (d: Cat) => d.k }
    const w = await mountChart({ layers: [bar(['A']), stacked], yLeftDomain: [0, 1], yRightDomain: [0, 200] })
    const h = Number(w.find('clipPath rect').attributes('height'))
    const heights = w.findAll('rect.stacked-bar').map((r) => Number(r.attributes('height')))
    expect(heights[0]).toBeCloseTo(h * 0.3)
    expect(heights[1]).toBeCloseTo(h * 0.2)
  })
})

describe('重設縮放的按鈕', () => {
  it('上方留白太小時放進繪圖區，不會蓋住或跑出圖外', async () => {
    const w = await mountChart({ layers: [line()], xScaleType: 'linear' })
    const zoom = async () => {
      w.find('svg').element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100, clientX: 100, clientY: 100 }))
      await new Promise((r) => setTimeout(r, 40))
      await nextTick()
    }
    await zoom()
    const top = () => parseFloat((w.find('button').element as HTMLElement).style.top)
    expect(top()).toBeGreaterThanOrEqual(margins(w).top)
    await w.setProps({ title: '月產量' } as never)
    expect(top()).toBeLessThan(margins(w).top)
  })
})

describe('分面圖裡的每一格', () => {
  const layers = [{ type: 'line', name: '產量', data: [{ x: 1, y: 2 }, { x: 2, y: 3 }], xValue: (d: Pt) => d.x, yValue: (d: Pt) => d.y }]

  it('FacetedChart：整張圖一個鍵盤游標，每一格不各自停一次 Tab', async () => {
    wrapper = mount(FacetedChart as never, { props: { facets: [{ id: 'A', layers }, { id: 'B', layers }], width: 600, totalHeight: 400, autoResize: false, xScaleType: 'linear' } as never, attachTo: document.body }) as never
    await nextTick()
    const cells = wrapper!.findAll('.dual-axis-chart')
    expect(cells.length).toBe(2)
    expect(cells.map((c) => c.attributes('tabindex'))).toEqual([undefined, undefined])
  })

  it('GridFacetChart：整個網格一個 Tab 停駐點；放大一格時就是那一格', async () => {
    wrapper = mount(GridFacetChart as never, { props: { data: ['A', 'B'].map((x) => ({ x, y: 'L1', layers })), xFacetVar: 'x', yFacetVar: 'y', width: 600, height: 300, autoResize: false, xScaleType: 'linear', expandable: true } as never, attachTo: document.body }) as never
    await nextTick()
    expect(wrapper!.findAll('.dual-axis-chart').map((c) => c.attributes('tabindex'))).toEqual(['0', undefined])
    await wrapper!.setProps({ expanded: 'A-L1' } as never)
    await nextTick()
    const [one, ...rest] = wrapper!.findAll('.dual-axis-chart')
    expect(rest).toHaveLength(0)
    expect(one.attributes('tabindex')).toBe('0')
  })
})
