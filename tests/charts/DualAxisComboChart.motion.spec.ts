import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import DualAxisComboChart from '@/components/library/charts/DualAxisComboChart.vue'

interface Row { m: string; n: number; y: number | null }
const ROWS: Row[] = [{ m: '一月', n: 10, y: 5 }, { m: '二月', n: 20, y: 8 }, { m: '三月', n: 30, y: 6 }]
const x = (d: Row) => d.m
const bar = (data: Row[] = ROWS, extra = {}) => ({ type: 'bar', name: '產量', data, xValue: x, yValue: (d: Row) => d.n, ...extra })
const line = (data: Row[] = ROWS) => ({ type: 'line', name: '良率', data, xValue: x, yValue: (d: Row) => d.y, showDots: true })
const scatter = (data: Row[] = ROWS) => ({ type: 'scatter', name: '抽樣', data, xValue: x, yValue: (d: Row) => d.y })
const BASE = { width: 600, height: 400, yLeftDomain: [0, 40], animationDuration: 750 }

let wrapper: VueWrapper
let reduce = false
beforeEach(() => {
  reduce = false
  vi.stubGlobal('matchMedia', () => ({ matches: reduce }))
})
afterEach(() => {
  wrapper.unmount()
  vi.unstubAllGlobals()
})

async function mountChart(props: Record<string, unknown>) {
  wrapper = mount(DualAxisComboChart as never, { props: { ...BASE, ...props } as never, attachTo: document.body })
  await flushPromises()
  await nextTick()
}
async function update(props: Record<string, unknown>) {
  await wrapper.setProps(props as never)
  await nextTick()
}
const all = (selector: string) => wrapper.findAll(selector).map((w) => w.element as SVGElement)
const read = (selector: string, name: string) => all(selector).map((el) => Number(el.getAttribute(name)))
/**
 * 等動畫跑完：d3 跑完會拿掉元素上的 __transition。
 * 不等固定的時間：機器忙的時候，動畫的一格就可能算超過 200 毫秒，讀到的是中途的高度
 */
const settle = () =>
  vi.waitFor(
    () => {
      if (all('svg *').some((el) => '__transition' in el)) throw new Error('動畫還沒跑完')
    },
    { timeout: 4000, interval: 10 }
  )

describe('DualAxisComboChart：動畫', () => {
  it('第一次畫：長條從基準線長出來，圓點、散點、參考線一開始就在自己的位置', async () => {
    await mountChart({
      layers: [bar(), line(), scatter()],
      triggerLines: [{ value: 20, label: '目標' }],
      animationDuration: 60,
    })
    const at = () => ({ dots: [read('.line-dot', 'cx'), read('.line-dot', 'cy')], scatter: [read('.scatter-dot', 'cx'), read('.scatter-dot', 'cy')], line: read('.trigger-line', 'y1'), label: [read('.trigger-label', 'x'), read('.trigger-label', 'y')] })
    expect(read('.bar', 'height')).toEqual([0, 0, 0])
    const first = at()
    await settle()
    expect(at()).toEqual(first)
    // 不是全部擠在左上角
    expect(new Set(first.dots[0]).size).toBe(3)
    expect(first.line[0]).toBeGreaterThan(50)
    expect(read('.bar', 'height').every((h) => h > 20)).toBe(true)
  })

  it('改大小：長條留在原地直接到新的位置，不會從 0 重新長', async () => {
    await mountChart({ layers: [bar(), line()], animationDuration: 40 })
    await settle()
    const bars = all('.bar')
    const heights = read('.bar', 'height')
    const xs = read('.bar', 'x')
    await update({ width: 900 })
    expect(all('.bar')).toEqual(bars)
    expect(read('.bar', 'height')).toEqual(heights)
    expect(read('.bar', 'x')[2]).toBeGreaterThan(xs[2])
    // 圓點跟著一起到位
    const dots = read('.line-dot', 'cx')
    await settle()
    expect(read('.line-dot', 'cx')).toEqual(dots)
  })

  it('資料更新：同一筆是同一根長條，從原本的高度變過去；新的才從基準線長出來，少掉的馬上移除', async () => {
    await mountChart({ layers: [bar()], animationDuration: 60 })
    await settle()
    const before = all('.bar')
    const heights = read('.bar', 'height')
    await update({ layers: [bar([{ m: '二月', n: 40, y: 1 }, { m: '三月', n: 30, y: 1 }, { m: '四月', n: 10, y: 1 }])] })
    const after = all('.bar')
    expect(after.slice(0, 2)).toEqual(before.slice(1))
    expect(read('.bar', 'height')).toEqual([heights[1], heights[2], 0])
    await settle()
    const last = read('.bar', 'height')
    expect(last[0]).toBeCloseTo(heights[1] * 2)
    expect(last[1]).toBeCloseTo(heights[2])
    expect(last[2]).toBeCloseTo(heights[0])
  })

  it('隱藏一層：另一層的長條是同一組，只是變寬', async () => {
    await mountChart({ layers: [bar(ROWS, { name: 'A' }), bar(ROWS, { name: 'B' })], animationDuration: 0 })
    const b = all('.bar').slice(3)
    const [width] = read('.bar', 'width')
    await update({ hiddenLayers: ['A'] })
    expect(all('.bar')).toEqual(b)
    expect(read('.bar', 'width')[0]).toBeGreaterThan(width * 1.9)
  })

  it('同一個 X 有兩筆：兩根都畫，重畫後還是原本那兩根', async () => {
    const rows = [{ m: '一月', n: 10, y: 1 }, { m: '一月', n: 20, y: 1 }]
    await mountChart({ layers: [bar(rows)], animationDuration: 0 })
    const bars = all('.bar')
    expect(bars).toHaveLength(2)
    await update({ width: 700 })
    expect(all('.bar')).toEqual(bars)
  })

  it('堆疊長條：每一段也對得回原本的那一段', async () => {
    const stacked = (rows: { m: string; a: number; b: number }[]) => ({ type: 'stacked-bar', data: rows, xValue: (d: { m: string }) => d.m, stackKeys: ['a', 'b'] })
    await mountChart({ layers: [stacked([{ m: '一月', a: 10, b: 5 }, { m: '二月', a: 8, b: 4 }])], animationDuration: 0 })
    const segments = all('.stacked-bar')
    const heights = read('.stacked-bar', 'height')
    await update({ layers: [stacked([{ m: '一月', a: 20, b: 5 }, { m: '二月', a: 8, b: 4 }])] })
    expect(all('.stacked-bar')).toEqual(segments)
    expect(read('.stacked-bar', 'height')).toEqual([heights[0] * 2, heights[1], heights[2], heights[3]])
  })

  it('重畫後事件用的是新資料', async () => {
    await mountChart({ layers: [bar()], animationDuration: 0 })
    await update({ layers: [bar([{ m: '一月', n: 33, y: 1 }])] })
    await wrapper.find('.bar').trigger('click')
    expect(wrapper.emitted('layer-click')![0][0]).toMatchObject({ data: { m: '一月', n: 33 }, key: '一月' })
  })

  it('系統設定「減少動態效果」：長條直接到位', async () => {
    reduce = true
    await mountChart({ layers: [bar()] })
    expect(read('.bar', 'height').every((h) => h > 20)).toBe(true)
    await update({ layers: [bar([{ m: '一月', n: 40, y: 1 }])] })
    expect(read('.bar', 'height')[0]).toBeGreaterThan(200)
  })

  it('散點的 Y 沒有值：不畫（原本會畫在繪圖區最上緣）', async () => {
    await mountChart({ layers: [scatter([...ROWS.slice(0, 2), { m: '三月', n: 1, y: null }])], animationDuration: 0 })
    expect(all('.scatter-dot')).toHaveLength(2)
  })
})

describe('DualAxisComboChart：參考線', () => {
  const click = () => wrapper.find('.trigger-line').trigger('click')

  it('同一條線換了數值：線和文字移過去，點下去送新的數值', async () => {
    await mountChart({ layers: [bar()], triggerLines: [{ id: 'ucl', value: 20, label: 'UCL' }], animationDuration: 0 })
    const y = read('.trigger-line', 'y1')[0]
    await update({ triggerLines: [{ id: 'ucl', value: 30, label: 'UCL' }] })
    expect(read('.trigger-line', 'y1')[0]).toBeLessThan(y)
    await click()
    expect(wrapper.emitted('layer-click')![0][0]).toMatchObject({ data: { value: 30, label: 'UCL' } })
  })

  it('拿掉 label：文字跟著移除', async () => {
    await mountChart({ layers: [bar()], triggerLines: [{ id: 'ucl', value: 20, label: 'UCL' }], animationDuration: 0 })
    expect(wrapper.find('.trigger-label').text()).toBe('UCL')
    await update({ triggerLines: [{ id: 'ucl', value: 20 }] })
    expect(wrapper.find('.trigger-label').exists()).toBe(false)
    expect(wrapper.find('.trigger-line').exists()).toBe(true)
  })

  it('interactive 改成 false：不再送事件，游標也變回一般的', async () => {
    await mountChart({ layers: [bar()], triggerLines: [{ id: 'ucl', value: 20 }], animationDuration: 0 })
    await wrapper.find('.trigger-line').trigger('mouseenter')
    expect(read('.trigger-line', 'stroke-width')).toEqual([3])
    await wrapper.find('.trigger-line').trigger('mouseleave')
    expect(read('.trigger-line', 'stroke-width')).toEqual([2])
    const hovers = wrapper.emitted('layer-hover')!.length
    await update({ triggerLines: [{ id: 'ucl', value: 20, interactive: false }] })
    await wrapper.find('.trigger-line').trigger('mouseenter')
    await click()
    expect(wrapper.emitted('layer-hover')!.length).toBe(hovers)
    expect(wrapper.emitted('layer-click')).toBeUndefined()
    expect((wrapper.find('.trigger-line').element as SVGElement).style.cursor).toBe('default')
  })
})
