import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as d3 from 'd3'
import { animate, animateAxis, createMotion } from '@/components/library/charts/utils/animate'

const reduce = (matches: boolean) => vi.stubGlobal('matchMedia', () => ({ matches }))
const circle = () => d3.select(document.createElementNS('http://www.w3.org/2000/svg', 'circle')).attr('r', 0)

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('animate', () => {
  it('時長為 0 立刻套用，並停掉還在跑的動畫', async () => {
    const c = circle()
    animate(c, 40).attr('r', 10)
    animate(c, 0).attr('r', 3)
    expect(c.attr('r')).toBe('3')
    await new Promise((r) => setTimeout(r, 80))
    expect(c.attr('r')).toBe('3')
  })

  it('有時長時慢慢變；delay 之後才開始', async () => {
    const c = circle()
    animate(c, 20, undefined, 60).attr('r', 10)
    expect(c.attr('r')).toBe('0')
    await new Promise((r) => setTimeout(r, 30))
    expect(c.attr('r')).toBe('0')
    await vi.waitFor(() => expect(c.attr('r')).toBe('10'))
  })

  it('系統設定「減少動態效果」時不做動畫', () => {
    reduce(true)
    const c = circle()
    animate(c, 500).attr('r', 10)
    expect(c.attr('r')).toBe('10')
    expect(createMotion()(100, 100, 500)).toBe(0)
  })
})

describe('animateAxis', () => {
  it('第一次畫直接到位，刻度不必慢慢淡入；之後改變才慢慢移過去', async () => {
    const g = d3.select(document.createElementNS('http://www.w3.org/2000/svg', 'g'))
    const draw = (width: number, ms: number) => animateAxis(g, ms).call(d3.axisBottom(d3.scaleLinear([0, 10], [0, width])) as never)
    const lastTick = () => Math.floor(Number(/translate\(([\d.]+)/.exec(g.selectAll<SVGGElement, unknown>('.tick').nodes().at(-1)!.getAttribute('transform')!)![1]))
    draw(100, 500)
    expect(lastTick()).toBe(100)
    expect(g.selectAll<SVGGElement, unknown>('.tick').nodes().map((t) => Number(t.getAttribute('opacity')))).toEqual(Array(11).fill(1))
    draw(200, 30)
    expect(lastTick()).toBe(100)
    await vi.waitFor(() => expect(lastTick()).toBe(200))
  })
})

describe('createMotion', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1000 }))

  it('資料改變照設定；只是改大小直接到位', () => {
    const motion = createMotion()
    expect(motion(800, 400, 500)).toBe(500)
    vi.advanceTimersByTime(1000)
    expect(motion(800, 400, 500)).toBe(500)
    vi.advanceTimersByTime(1000)
    expect(motion(700, 400, 500)).toBe(0)
    expect(motion(700, 300, 500)).toBe(0)
    expect(motion(700, 300, 500)).toBe(500)
  })

  it('進場動畫還沒跑完就改大小：用剩下的時間', () => {
    const motion = createMotion()
    motion(800, 400, 500)
    vi.advanceTimersByTime(150)
    expect(motion(640, 400, 500)).toBe(350)
    vi.advanceTimersByTime(100)
    expect(motion(630, 400, 500)).toBe(250)
  })
})
