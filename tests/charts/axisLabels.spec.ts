import { describe, expect, it } from 'vitest'
import * as d3 from 'd3'
import { axisRoom, bandNameAttrs, bandNames, bandTicks, fitBandLabels, fitTickCount, rotatedHeight, rotatedRoom, TICK_HEIGHT, tickSpace, tickX, tiltedLabels, tiltTickText, widestTick } from '@/components/library/charts/utils/axisLabels'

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

describe('長條下方的名稱', () => {
  const item = (at: number, text: string, width: number, priority?: number) => ({ at, text, width, priority })
  const opts = { fontSize: 10, left: 0, chartHeight: 300, flat: 24 }

  it('全部放得下就平放', () => {
    expect(bandNames([item(50, '投板', 60), item(110, '鎖螺絲', 60)], opts)).toEqual({ tilted: false, height: 24, texts: ['投板', '鎖螺絲'] })
    expect(bandNames([], opts)).toEqual({ tilted: false, height: 24, texts: [] })
  })

  it('有一個放不下就全部斜著寫，照原文；留的高度跟著最長的名稱', () => {
    const { tilted, height, texts } = bandNames([item(60, '投板', 60), item(110, '外觀檢查', 30)], opts)
    expect(tilted).toBe(true)
    expect(texts).toEqual(['投板', '外觀檢查'])
    expect(height).toBe(Math.ceil(rotatedHeight(40, 45)))
  })

  it('最高占圖高的四成，再長就截短', () => {
    const long = '很長很長很長很長很長的站名'
    const { height, texts } = bandNames([item(300, long, 40)], { ...opts, chartHeight: 100 })
    expect(height).toBe(40)
    expect(texts[0]).toMatch(/^很長.*…$/)
  })

  it('斜著寫：太擠的不寫，大的先寫；靠左邊能用的寬度比較小', () => {
    const names = [
      { at: 60, text: '甲', priority: 1 },
      { at: 70, text: '乙', priority: 5 },
      { at: 90, text: '丙', priority: 2 },
    ]
    expect(tiltedLabels(names, { fontSize: 10, room: 80, left: 0 })).toEqual([null, '乙', '丙'])
    expect(tiltedLabels(names.map(({ at, text }) => ({ at, text })), { fontSize: 10, room: 80, left: 0 }), '沒給大小就由左到右').toEqual(['甲', null, '丙'])
    expect(tiltedLabels([{ at: 30, text: '外觀檢查站' }, { at: 90, text: '外觀檢查站' }], { fontSize: 10, room: 80, left: 0 })).toEqual([expect.stringMatching(/^外.*…$/), '外觀檢查站'])
  })

  it('文字的屬性：平放置中寫在下面；斜著寫時右上角對到長條', () => {
    expect(bandNameAttrs(false, 50, 200, 16)).toEqual({ x: 50, y: 216, 'text-anchor': 'middle' })
    expect(bandNameAttrs(true, 50, 200, 16)).toMatchObject({ transform: 'translate(50, 200) rotate(-45)', 'text-anchor': 'end' })
  })
})

describe('軸旁邊的留白', () => {
  it('照最長的刻度文字留；不少於 min，不超過 max', () => {
    // 數字一個字算 0.6 個字高：9 個字 × 6 = 54
    expect(axisRoom(['0', '1,234,567'], 10, { min: 44 })).toBe(64)
    expect(axisRoom(['0', '1,234,567'], 10, { min: 44, beside: 30 })).toBe(84)
    expect(axisRoom(['0', '50'], 10, { min: 44 })).toBe(44)
    expect(axisRoom([], 10, { min: 44 })).toBe(44)
    expect(axisRoom(['0', '1,234,567'], 10, { min: 44, max: 50 })).toBe(50)
    expect(axisRoom(['0', '1,234,567'], 10, { min: 44, max: 20 }), '圖很窄時還是有 min').toBe(44)
  })

  it('兩端的刻度會超出圖時往裡移，中間的不動', () => {
    // 6 個字 × 6 = 36，一半 18
    expect(tickX(100, '10,000', 10, 200)).toBe(100)
    expect(tickX(195, '10,000', 10, 200)).toBe(182)
    expect(tickX(5, '10,000', 10, 200)).toBe(18)
    expect(tickX(0, '10,000', 10, 200, -40), '左邊還有留白').toBe(0)
  })
})
