import { describe, expect, it } from 'vitest'
import * as d3 from 'd3'
import { bandTicks, fitBandLabels, fitTickCount, rotatedHeight, rotatedRoom, TICK_HEIGHT, tickSpace, tiltTickText, widestTick } from '@/components/library/charts/utils/axisLabels'

describe('X 刻度文字', () => {
  it('轉的角度越大佔越高；90 度時約為文字寬度；正負角度一樣', () => {
    const h = [0, 30, 45, 90].map((a) => rotatedHeight(100, a))
    expect(h[0]).toBe(TICK_HEIGHT)
    expect(h[1]).toBeLessThan(h[2])
    expect(h[2]).toBeLessThan(h[3])
    expect(h[3]).toBeCloseTo(100 + 9.6)
    expect(rotatedHeight(100, -45)).toBeCloseTo(h[2])
  })

  it('反過來算放得下多寬：往下或往旁邊哪一個先碰到為準', () => {
    const h = rotatedHeight(100, 45)
    expect(rotatedRoom(h, 1000, 45)).toBeCloseTo(100)
    expect(rotatedRoom(h, 40, 45)).toBeLessThan(60)
    expect(rotatedRoom(h, 0, 90), '直的不往旁邊佔').toBeCloseTo(h - 9.6)
    expect(rotatedRoom(0, 0, 45)).toBe(0)
  })

  it('類別標籤：放得下照原樣；放不下截短；連四個字都放不下時隔幾個標一個', () => {
    expect(fitBandLabels([20, 30], 40)).toEqual({ every: 1, max: Infinity })
    expect(fitBandLabels([20, 120], 60)).toEqual({ every: 1, max: 54 })
    expect(fitBandLabels([120, 120, 120], 20)).toEqual({ every: 3, max: 54 })
    expect(fitBandLabels([], 0)).toEqual({ every: 1, max: Infinity })
  })

  it('連續軸：標籤會疊在一起就減少刻度', () => {
    const ticks = (width: number) => (n: number) => Array.from({ length: n }, (_, i) => ({ at: (i * width) / n, text: '2026-12-22' }))
    expect(fitTickCount(8, ticks(800))).toBe(8)
    expect(fitTickCount(8, ticks(300))).toBe(3)
    expect(fitTickCount(8, ticks(20))).toBe(2)
    expect(fitTickCount(1, ticks(20))).toBe(1)
  })

  it('留多高：沒轉角度固定一行；轉了角度看最寬的那個，最多佔圖高的四成', () => {
    expect(tickSpace(200, 0, 400)).toBe(TICK_HEIGHT)
    expect(tickSpace(100, -45, 400)).toBeCloseTo(rotatedHeight(100, 45))
    expect(tickSpace(1000, -45, 400)).toBe(160)
    expect(tickSpace(1, 10, 400)).toBe(TICK_HEIGHT)
    expect(widestTick(['A', '良率', 'ABC'])).toBe(24)
    expect(widestTick([])).toBe(0)
  })
})

describe('類別軸要標哪幾個', () => {
  const scale = (n: number, width: number) =>
    d3
      .scaleBand<string>()
      .domain(Array.from({ length: n }, (_, i) => String(i)))
      .range([0, width])
  const base = { text: (c: string) => c, rotate: 0, room: 60, left: 40, right: 40 }

  it('放得下就全部標；類別太多時依寬度取一部分', () => {
    expect(bandTicks({ ...base, scale: scale(4, 400) }).shown).toEqual(['0', '1', '2', '3'])
    const many = bandTicks({ ...base, scale: scale(1000, 400) }).shown
    expect(many.length).toBeLessThanOrEqual(20)
    expect(many[0]).toBe('0')
    // 圖很窄時至少標 maxTicks 個
    expect(bandTicks({ ...base, rotate: -45, scale: scale(1000, 40), maxTicks: 5 }).shown).toHaveLength(5)
  })

  it('沒轉角度：比一格寬就截短；連四個字都放不下時隔幾個標一個', () => {
    const text = () => '一二三四五六七八'
    const cut = bandTicks({ ...base, scale: scale(4, 280), text })
    expect(cut.shown).toHaveLength(4)
    expect(cut.label('0')).toBe('一二三四…')
    const sparse = bandTicks({ ...base, scale: scale(8, 280), text })
    expect(sparse.shown).toEqual(['0', '2', '4', '6'])
  })

  it('轉了角度：越靠邊能用的寬度越小；往下的空間也算', () => {
    const text = () => '一二三四五六七八九十'
    const { shown, label } = bandTicks({ ...base, scale: scale(4, 400), text, rotate: -45, room: 200, left: 0 })
    expect(shown).toHaveLength(4)
    // 往左下斜：第一個離左緣最近
    expect(label('0').length).toBeLessThan(label('1').length)
    expect(label('3')).toBe(text())
    const right = bandTicks({ ...base, scale: scale(4, 400), text, rotate: 45, room: 200, right: 0 })
    expect(right.label('3').length).toBeLessThan(right.label('2').length)
    expect(bandTicks({ ...base, scale: scale(4, 400), text, rotate: -45, room: 30 }).label('3').length).toBeLessThan(5)
  })

  it('套到刻度文字上：角度、對齊、位移；改回 0 度時還原', () => {
    const texts = d3.select(document.createElementNS('http://www.w3.org/2000/svg', 'g')).append('text')
    const now = () => [texts.style('text-anchor'), texts.attr('dx'), texts.attr('dy'), texts.attr('transform')]
    tiltTickText(texts, -30)
    expect(now()).toEqual(['end', '-.8em', '.15em', 'rotate(-30)'])
    tiltTickText(texts, 30)
    expect(now()).toEqual(['start', '.8em', '.15em', 'rotate(30)'])
    tiltTickText(texts, 0)
    expect(now()).toEqual(['middle', '0', '.71em', 'rotate(0)'])
  })
})
