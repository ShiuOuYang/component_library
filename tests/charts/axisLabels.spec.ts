import { describe, expect, it } from 'vitest'
import * as d3 from 'd3'
import {
  axisRoom,
  bandNameAttrs,
  bandNames,
  bandTicks,
  fitBandLabels,
  fitTickCount,
  pointTicks,
  rotatedHeight,
  rotatedRoom,
  sideRoom,
  strongTicks,
  TICK_HEIGHT,
  tickSpace,
  tickX,
  tiltedLabels,
  tiltTickText,
  widestTick,
  type PointTick,
} from '@/components/library/charts/utils/axisLabels'
import { estimateTextWidth } from '@/components/library/charts/utils/chartText'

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
    // 再多隔一點就能整個寫，而且標得出三個：不截短
    expect(fitBandLabels(Array.from({ length: 20 }, () => 80), 20)).toEqual({ every: 5, max: Infinity })
    expect(fitBandLabels(Array.from({ length: 10 }, () => 80), 20)).toEqual({ every: 3, max: 54 })
    // 只有少數幾個太長：截那幾個就好
    expect(fitBandLabels(Array.from({ length: 20 }, (_, i) => (i % 9 ? 40 : 80)), 20)).toEqual({ every: 3, max: 54 })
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
    expect(widestTick(['A', '良率', 'AB'])).toBe(24)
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
    const sparse = bandTicks({ ...base, scale: scale(6, 210), text })
    expect(sparse.shown).toEqual(['0', '2', '4'])
    expect(sparse.label('2')).toBe('一二三四…')
    // 隔三個標一個就能整個寫
    const whole = bandTicks({ ...base, scale: scale(8, 280), text })
    expect(whole.shown).toEqual(['0', '3', '6'])
    expect(whole.label('3')).toBe(text())
  })

  it('前面都一樣的名稱截短後仍分得出是哪一個；平放、轉角度都一樣', () => {
    const text = (c: string) => `SMT_LINE_02_REFLOW_${c}`
    const flat = bandTicks({ ...base, scale: scale(4, 280), text })
    expect(flat.shown.map(flat.label)).toEqual(['…FLOW_0', '…FLOW_1', '…FLOW_2', '…FLOW_3'])
    const tilted = bandTicks({ ...base, scale: scale(4, 280), text, rotate: -45 })
    expect(tilted.shown.map(tilted.label)).toEqual([0, 1, 2, 3].map((n) => expect.stringMatching(new RegExp(`^….*_${n}$`))))
    expect(flat.label('9'), '沒有標的：完整名稱').toBe(text('9'))
  })

  it('沒轉角度：頭尾的名稱不超出圖的邊緣', () => {
    const text = (c: string) => `${c}一二三四五六`
    const { label } = bandTicks({ ...base, left: 4, right: 4, scale: scale(3, 264), text })
    expect(label('1')).toBe('1一二三四五六')
    const edge = bandTicks({ ...base, left: 4, right: 4, scale: scale(9, 270), text })
    expect(edge.shown).toEqual(['0', '3', '6'])
    expect(edge.label('3')).toBe('3一二三四五六')
    // 第一個的中心離圖的左緣 19px
    expect(edge.label('0')).toBe('0一…')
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
    expect(bandNames([item(50, '投板', 60), item(110, '鎖螺絲', 60)], opts)).toEqual({ tilted: false, height: 24, texts: ['投板', '鎖螺絲'], full: [null, null] })
    expect(bandNames([], opts)).toEqual({ tilted: false, height: 24, texts: [], full: [] })
  })

  it('有一個放不下就全部斜著寫，照原文；留的高度跟著最長的名稱', () => {
    const { tilted, height, texts } = bandNames([item(60, '投板', 60), item(110, '外觀檢查', 30)], opts)
    expect(tilted).toBe(true)
    expect(texts).toEqual(['投板', '外觀檢查'])
    expect(height).toBe(Math.ceil(rotatedHeight(40, 45)))
  })

  it('最高占圖高的四成，再長就截短', () => {
    const long = '很長很長很長很長很長的站名'
    const { height, texts, full } = bandNames([item(300, long, 40), item(340, '投板', 40)], { ...opts, chartHeight: 100 })
    expect(height).toBe(40)
    expect(texts[0]).toMatch(/^很長.*…$/)
    expect(full, '截短的才給完整名稱').toEqual([long, null])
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

  it('斜著寫也截不下時，前面都一樣的留後面', () => {
    const texts = tiltedLabels([1, 2, 3].map((n) => ({ at: n * 80, text: `SMT_LINE_02_REFLOW_${n}` })), { fontSize: 12, room: 70, left: -200 })
    expect(texts).toEqual([1, 2, 3].map((n) => expect.stringMatching(new RegExp(`^….*_${n}$`))))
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

describe('等距的點（樣本、期別）的名稱', () => {
  /** n 個點，頭尾離邊緣 pad */
  const ticksOf = (names: string[], width: number, pad = 20, extra: Partial<Parameters<typeof pointTicks>[1]> = {}) => {
    const step = names.length > 1 ? (width - pad * 2) / (names.length - 1) : 0
    return pointTicks(names, { at: (i) => pad + i * step, step, fontSize: 10, width, ...extra })
  }
  const span = (t: PointTick) => [t.x - estimateTextWidth(t.label, 10) / 2, t.x + estimateTextWidth(t.label, 10) / 2]
  const dates = Array.from({ length: 30 }, (_, i) => `2026-01-${String(i + 1).padStart(2, '0')}`)

  it('放得下就全部寫完整，位置不動', () => {
    expect(ticksOf(['W1', 'W2', 'W3'], 200)).toEqual([
      { i: 0, x: 20, label: 'W1', full: null },
      { i: 1, x: 100, label: 'W2', full: null },
      { i: 2, x: 180, label: 'W3', full: null },
    ])
  })

  it('日期放不下：隔幾個標一個，寫的都完整（截成「2026-…」就分不出是哪一天）', () => {
    const list = ticksOf(dates, 400)
    expect(list.length).toBeGreaterThan(2)
    expect(list.every((t) => t.label === dates[t.i])).toBe(true)
    const gaps = new Set(list.slice(1).map((t, k) => t.i - list[k].i))
    expect(gaps.size, '間隔一樣').toBe(1)
  })

  it('名稱很長、點不多：每個都標，截短並附完整名稱', () => {
    const names = ['一號', '二號', '三號', '四號'].map((s) => `${s} 二期東側高速貼片生產線設備`)
    const list = ticksOf(names, 300)
    expect(list.map((t) => t.i)).toEqual([0, 1, 2, 3])
    list.forEach((t, k) => {
      expect(t.label).toMatch(new RegExp(`^${names[k].slice(0, 2)}.*…$`))
      expect(t.full).toBe(names[k])
    })
  })

  it('前面都一樣的長名稱：截短會變成同一個字，改成隔幾個標一個', () => {
    const names = Array.from({ length: 6 }, (_, i) => `SMT_LINE_02_REFLOW_${i + 1}`)
    const list = ticksOf(names, 400)
    expect(list.every((t) => t.label === names[t.i])).toBe(true)
    expect(list.length).toBeLessThan(names.length)
    // 圖更窄，整個寫只標得出一兩個：截短，留後面
    const narrow = ticksOf(names, 285)
    expect(narrow.map((t) => t.i)).toEqual([0, 2, 4])
    narrow.forEach((t) => {
      expect(t.label).toMatch(new RegExp(`^….*${t.i + 1}$`))
      expect(t.full).toBe(names[t.i])
    })
  })

  it('大多放得下、只有少數幾個太長：照放得下的間隔標，只截長的', () => {
    const names = Array.from({ length: 30 }, (_, i) => (i === 10 ? '換線後第一批試產的樣本' : `第${i + 1}批`))
    const list = ticksOf(names, 400)
    expect(list.length).toBeGreaterThan(5)
    expect(list.filter((t) => t.full).map((t) => t.i)).toEqual([10])
  })

  it('不寫到圖外面、不相疊；頭尾往裡移', () => {
    for (const width of [180, 260, 285, 400, 640, 900])
      for (const names of [dates, dates.slice(0, 7), ['品質 二期東側高速貼片', '交期 二期東側高速貼片', '成本'], ['North building', 'South building', 'East', 'West building 2']]) {
        const list = ticksOf(names, width, 6)
        const spans = list.map(span)
        expect(spans.length).toBeGreaterThan(0)
        for (const [i, [left, right]] of spans.entries()) {
          expect(left).toBeGreaterThanOrEqual(1.99)
          expect(right).toBeLessThanOrEqual(width - 1.99)
          if (i) expect(left - spans[i - 1][1]).toBeGreaterThanOrEqual(5.99)
        }
      }
  })

  it('隔幾個標一個時，相鄰兩個至少隔 least；放大時只標看得到的那一段', () => {
    const names = Array.from({ length: 40 }, (_, i) => `S${i + 1}`)
    const gap = (list: PointTick[]) => Math.min(...list.slice(1).map((t, k) => t.x - list[k].x))
    expect(gap(ticksOf(names, 440, 20, { least: 60 }))).toBeGreaterThanOrEqual(60)
    // 截短的也一樣
    const long = ticksOf(Array.from({ length: 12 }, (_, i) => `${i + 1}號機 二期東側高速貼片生產線設備`), 300, 20, { least: 90 })
    expect(long.some((t) => t.full)).toBe(true)
    expect(gap(long)).toBeGreaterThanOrEqual(80)
    expect(ticksOf(['甲', '乙', '丙', '丁'], 200, 20, { from: 1, to: 2 }).map((t) => t.label)).toEqual(['乙', '丙'])
    expect(ticksOf(['只有一個點，名稱比圖還要寬很多很多'], 100, 50)).toEqual([expect.objectContaining({ i: 0, label: expect.stringMatching(/^只有一個.*…$/) })])
    expect(ticksOf([], 200)).toEqual([])
  })

  it('滑到的、選取的一定標，寫完整；壓到的讓開，前面的優先', () => {
    const at = (i: number) => 20 + i * 5
    const opts = { name: (i: number) => dates[i], at, fontSize: 10, width: 200 }
    const ticks = pointTicks(dates, { at, step: 5, fontSize: 10, width: 200 })
    expect(strongTicks(ticks, [null, undefined], opts)).toEqual(ticks)
    const list = strongTicks(ticks, [15, 16, null], opts)
    expect(list.filter((t) => t.strong).map((t) => t.label), '第二個壓到第一個，不標').toEqual([dates[15]])
    const spans = list.map(span).sort((a, b) => a[0] - b[0])
    spans.slice(1).forEach(([left], k) => expect(left - spans[k][1]).toBeGreaterThanOrEqual(5.99))
    const long = strongTicks([], [0], { ...opts, name: () => 'SMT_LINE_02_REFLOW_OVEN_ZONE5_NORTH_BUILDING' })
    expect(long[0], '比圖還寬才截短').toMatchObject({ i: 0, label: expect.stringMatching(/…$/), full: 'SMT_LINE_02_REFLOW_OVEN_ZONE5_NORTH_BUILDING' })
  })

  it('從 x 往左、往右或兩邊寫，到圖的邊緣還有多寬', () => {
    expect(sideRoom(30, 'end', 200)).toBe(28)
    expect(sideRoom(30, 'start', 200)).toBe(168)
    expect(sideRoom(30, 'middle', 200)).toBe(56)
    expect(sideRoom(180, 'middle', 200)).toBe(36)
  })
})
