import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import DualAxisComboChart from '@/components/library/charts/DualAxisComboChart.vue'
import { dragOn } from './plotMouse'

/**
 * 座標軸的範圍：資料換一批、負值、對數軸、某一側的軸不見了。
 *
 * 圖表 600×400、固定 margin → 繪圖區 440×280；jsdom 裡 clientX / clientY 就是繪圖區座標（見 plotMouse）。
 */
const PLOT_MARGIN = { top: 60, right: 80, bottom: 60, left: 80 }
const H = 280

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

async function mountChart(props: Record<string, unknown>) {
  wrapper = mount(DualAxisComboChart, {
    props: { width: 600, height: 400, margin: PLOT_MARGIN, animationDuration: 0, ...props } as never,
    attachTo: document.body,
  })
  await nextTick()
  await nextTick()
  return wrapper
}

type Cat = { k: string; v: number }
type Pt = { x: number; y: number }
const bars = (cats: string[], v: (i: number) => number = (i) => i + 1) => ({ type: 'bar', data: cats.map((k, i) => ({ k, v: v(i) })), xValue: (d: Cat) => d.k, yValue: (d: Cat) => d.v })
const line = (from: number, extra: Record<string, unknown> = {}) => ({ type: 'line', showDots: true, data: Array.from({ length: 11 }, (_, i) => ({ x: from + i, y: from + i })), xValue: (d: Pt) => d.x, yValue: (d: Pt) => d.y, ...extra })
const overlay = (w: VueWrapper) => w.find('.brush-layer .overlay').element
const axis = (w: VueWrapper, cls: string) => w.find(`.${cls} rect.axis-drag-overlay`).element
const num = (el: { attributes: (n: string) => string | undefined }, name: string) => Number(el.attributes(name))
const last = <T>(w: VueWrapper, event: string) => w.emitted(event)!.at(-1)![0] as T
const ticks = (w: VueWrapper, cls: string) => w.findAll(`.${cls} .tick`).length

describe('資料換一批之後', () => {
  it('框選選得到新的類別（原本只認得第一次的）', async () => {
    const w = await mountChart({ layers: [bars(['A', 'B', 'C', 'D'])], brushMode: 'x' })
    await w.setProps({ layers: [bars(['C', 'D', 'E', 'F'])] } as never)
    await dragOn(overlay(w), [0, 100], [440, 100])
    expect(last<{ xDomain: string[] }>(w, 'selection-change').xDomain).toEqual(['C', 'D', 'E', 'F'])
  })

  it('拖曳座標軸從畫面上的範圍開始（原本一拖就跳回舊資料的範圍）', async () => {
    const w = await mountChart({ layers: [line(0)], xScaleType: 'linear' })
    await w.setProps({ layers: [line(100)] } as never)
    await dragOn(axis(w, 'x-axis'), [200, 290], [244, 290]) // 往右 44px＝一成
    expect(last<{ domain: number[] }>(w, 'axis-drag').domain.map((v) => +v.toFixed(3))).toEqual([99, 109])
    await dragOn(axis(w, 'y-axis-left'), [-20, 100], [-20, 128]) // 全覽 0～121 取整為 0～130，往下 28px＝一成
    expect(last<{ domain: number[] }>(w, 'axis-drag').domain.map((v) => +v.toFixed(3))).toEqual([13, 143])
  })

  it('放大中的範圍都不在新資料裡：回到全覽；還有重疊時維持放大', async () => {
    const w = await mountChart({ layers: [bars(['A', 'B', 'C', 'D'])], brushMode: 'x' })
    await dragOn(overlay(w), [0, 100], [200, 100]) // A、B
    await w.setProps({ layers: [bars(['B', 'C', 'D', 'E'])] } as never)
    expect(w.findAll('rect.bar')).toHaveLength(1) // 只剩 B
    expect(w.emitted('zoom-reset')).toBeUndefined()
    await w.setProps({ layers: [bars(['W', 'X', 'Y', 'Z'])] } as never)
    await nextTick()
    expect(w.emitted('zoom-reset')).toHaveLength(1)
    expect(w.findAll('rect.bar')).toHaveLength(4)
  })

  it('連續軸也是', async () => {
    const w = await mountChart({ layers: [line(0)], xScaleType: 'linear', brushMode: 'x' })
    await dragOn(overlay(w), [44, 100], [220, 100]) // 1～5
    await w.setProps({ layers: [line(3)] } as never)
    expect(w.emitted('zoom-reset')).toBeUndefined()
    await w.setProps({ layers: [line(50)] } as never)
    await nextTick()
    expect(w.emitted('zoom-reset')).toHaveLength(1)
    expect(w.findAll('.line-dot')).toHaveLength(11)
  })
})

describe('負值與 0', () => {
  it('負的長條從 0 往下畫，看得到整根', async () => {
    const w = await mountChart({ layers: [bars(['A', 'B'], (i) => (i ? -20 : 10))] })
    const [a, b] = w.findAll('rect.bar')
    expect(num(a, 'y') + num(a, 'height'), '正的底端就是負的頂端').toBeCloseTo(num(b, 'y'))
    expect(num(b, 'height')).toBeCloseTo(num(a, 'height') * 2)
    expect(num(b, 'y') + num(b, 'height')).toBeLessThanOrEqual(H)
  })

  it('堆疊長條的負值段往下疊（原本整段不見）', async () => {
    const st = { type: 'stacked-bar', data: [{ k: 'A', a: 5, b: -3, c: 2 }], stackKeys: ['a', 'b', 'c'], xValue: (d: Cat) => d.k }
    const w = await mountChart({ layers: [st] })
    const [a, b, c] = w.findAll('rect.stacked-bar').map((r) => ({ top: num(r, 'y'), bottom: num(r, 'y') + num(r, 'height') }))
    expect(b.top, 'b 從 0 往下').toBeCloseTo(a.bottom)
    expect(c.bottom, 'c 接在 a 上面').toBeCloseTo(a.top)
    expect(c.top).toBeGreaterThanOrEqual(0)
    expect(b.bottom).toBeLessThanOrEqual(H)
  })

  it('全部是 0：線在底部', async () => {
    const w = await mountChart({ layers: [line(0, { yValue: () => 0 })], xScaleType: 'linear' })
    expect(w.findAll('.line-dot').map((d) => num(d, 'cy'))).toEqual(Array(11).fill(H))
  })
})

describe('對數軸', () => {
  const log = (extra: Record<string, unknown> = {}) => ({ type: 'line', showDots: true, data: [1, 10, 100, 1000].map((y, x) => ({ x, y })), xValue: (d: Pt) => d.x, yValue: (d: Pt) => d.y, ...extra })

  it('沒有指定範圍也畫得出來，每一個 10 倍等距', async () => {
    const w = await mountChart({ layers: [log()], xScaleType: 'linear', yLeftScaleType: 'log' })
    const ys = w.findAll('.line-dot').map((d) => num(d, 'cy'))
    expect(ys).toHaveLength(4)
    expect(ys[0]).toBeLessThan(H)
    expect(ys[3]).toBeGreaterThan(0)
    expect(ys[0] - ys[1]).toBeCloseTo(ys[1] - ys[2])
    expect(ys[1] - ys[2]).toBeCloseTo(ys[2] - ys[3])
  })

  it('長條從底部開始，沒有 NaN', async () => {
    const w = await mountChart({ layers: [log({ type: 'bar' })], xScaleType: 'linear', yLeftScaleType: 'log' })
    expect(w.html()).not.toContain('NaN')
    for (const r of w.findAll('rect.bar')) expect(num(r, 'y') + num(r, 'height')).toBeCloseTo(H)
    expect(num(w.findAll('rect.bar')[0], 'height'), '最小的那根也看得到').toBeGreaterThan(5)
  })

  it('自訂格式只標 d3 要標的刻度，不會整排疊在一起', async () => {
    const w = await mountChart({ layers: [log()], xScaleType: 'linear', yLeftScaleType: 'log', yLeftAxisFormat: (v: number) => `${v} ppm` })
    await new Promise((r) => setTimeout(r, 30))
    const texts = w.findAll('.y-axis-left .tick text').map((t) => t.text())
    expect(texts.filter(Boolean)).toContain('100 ppm')
    expect(texts.filter(Boolean).length).toBeLessThan(texts.length / 2)
  })

  it('拖曳平移按倍數移動，不會跑到 0 以下', async () => {
    const w = await mountChart({ layers: [log()], xScaleType: 'linear', yLeftScaleType: 'log', yLeftDomain: [1, 1000] })
    await dragOn(axis(w, 'y-axis-left'), [-20, 100], [-20, 100 - H / 3]) // 往上三分之一＝少 10 倍
    const { domain } = last<{ domain: number[] }>(w, 'axis-drag')
    expect(domain[0]).toBeCloseTo(0.1)
    expect(domain[1]).toBeCloseTo(100)
  })

  it('滾輪縮放以游標所在的值為中心', async () => {
    const w = await mountChart({ layers: [log()], xScaleType: 'linear', yLeftScaleType: 'log', yLeftDomain: [1, 1000] })
    const at = (H * 2) / 3 // 10 的位置
    w.find('svg').element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100, clientX: -30, clientY: at }))
    await new Promise((r) => setTimeout(r, 40))
    await nextTick()
    const [lo, hi] = last<{ domain: number[] }>(w, 'wheel-zoom').domain
    const pos = (v: number) => H - (Math.log10(v / lo) / Math.log10(hi / lo)) * H
    expect(pos(10), '10 還在游標底下').toBeCloseTo(at)
    expect(lo).toBeGreaterThan(1)
    expect(hi).toBeLessThan(1000)
  })

  it('X 軸用對數時忽略 0 以下的值', async () => {
    const w = await mountChart({ layers: [{ ...log(), data: [0, 1, 100].map((x) => ({ x, y: 1 })) }], xScaleType: 'log' })
    expect(w.findAll('.line-dot').map((d) => num(d, 'cx'))).toEqual([0, 440])
  })
})

describe('軸不見了就清掉', () => {
  it('右軸的圖層拿掉、只剩右軸、資料清空', async () => {
    const w = await mountChart({ layers: [line(0), line(0, { yAxis: 'right' })], xScaleType: 'linear' })
    expect(ticks(w, 'y-axis-right')).toBeGreaterThan(0)
    await w.setProps({ layers: [line(0)] } as never)
    expect([ticks(w, 'y-axis-left') > 0, ticks(w, 'y-axis-right')]).toEqual([true, 0])
    await w.setProps({ layers: [line(0, { yAxis: 'right' })] } as never)
    expect([ticks(w, 'y-axis-left'), ticks(w, 'grid-left'), ticks(w, 'y-axis-right') > 0]).toEqual([0, 0, true])
    await w.setProps({ layers: [line(0, { data: [] })] } as never)
    expect(['y-axis-left', 'y-axis-right', 'x-axis'].map((c) => ticks(w, c))).toEqual([0, 0, 0])
  })

  it('拖曳用的覆蓋層也跟著收；中途關掉 enableAxisDrag 就拖不動', async () => {
    const w = await mountChart({ layers: [line(0), line(0, { yAxis: 'right' })], xScaleType: 'linear' })
    expect(w.findAll('.axis-drag-overlay')).toHaveLength(3)
    await w.setProps({ layers: [line(0)] } as never)
    expect(w.findAll('.axis-drag-overlay')).toHaveLength(2)
    await w.setProps({ enableAxisDrag: false } as never)
    expect(w.findAll('.axis-drag-overlay')).toHaveLength(0)
  })
})
