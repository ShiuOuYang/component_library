import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { slideNames, slideTo, zoomFactor, zoomItems, zoomNames, zoomSpan } from '@/components/library/charts/utils/keyZoom'
import { slideXDomain, zoomXDomain } from '@/components/library/charts/composables/dualAxis/helpers'
import { mountSample } from './mountSample'

/** 滑鼠可以縮放的圖，鍵盤也可以：＋ − 以正在看的那一點為中心，0 看全部，方向鍵走到畫面外面時跟著平移 */

let w: VueWrapper
afterEach(() => {
  w?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

const one = <T extends Element = HTMLElement>(sel: string) => (w.element.matches(sel) ? w.element : w.element.querySelector(sel)) as T
/** 唸給螢幕閱讀器的 */
const live = () => [...w.element.querySelectorAll('[aria-live]')].map((el) => el.textContent!.trim()).filter(Boolean).join('｜')

async function open(name: string, extra: Record<string, unknown>, surface = '[tabindex="0"]'): Promise<void> {
  w = await mountSample(name, extra)
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  one(surface).focus()
  await flushPromises()
}
/** 在有焦點的東西上按鍵；回傳有沒有被攔下來 */
async function press(...keys: string[]): Promise<boolean> {
  let used = false
  for (const key of keys) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    document.activeElement!.dispatchEvent(event)
    used = event.defaultPrevented
    await flushPromises()
    await nextTick()
  }
  return used
}

describe('縮放與平移的計算', () => {
  it('哪些鍵是縮放', () => {
    expect(['+', '=', '-', '_', '0', '1', 'a'].map(zoomFactor)).toEqual([0.5, 0.5, 2, 2, Infinity, null, null])
  })

  it('連續的軸：中心還在原來的位置；縮小到超出全部時是看全部；不會比 minSpan 更窄', () => {
    expect(zoomSpan([0, 100], 20, 0.5, [0, 100])).toEqual([10, 60])
    expect(zoomSpan([10, 60], 20, 2, [0, 100])).toBeNull()
    expect(zoomSpan([40, 50], 45, 2, [0, 100])).toEqual([35, 55])
    expect(zoomSpan([40, 50], 45, 0.5, [0, 100], 8)).toEqual([41, 49])
    expect(zoomSpan([10, 60], 20, Infinity, [0, 100])).toBeNull()
  })

  it('一筆一格的軸：至少留三筆，已經更少的不會反而變多', () => {
    expect(zoomItems([0, 9], 2, 0.5, 10)).toEqual([1, 5])
    expect(zoomItems([1, 5], 2, 2, 10)).toBeNull()
    expect(zoomItems([4, 7], 5, 0.5, 10)).toEqual([4, 6])
    expect(zoomItems([4, 5], 4, 0.5, 10)).toEqual([4, 5])
    expect(zoomItems([4, 7], 5, Infinity, 10)).toBeNull()
  })

  it('平移：只移到剛好看得到，倍率不變、不超出全部；比畫面長的對齊開頭', () => {
    expect(slideTo([10, 20], 15, 15)).toEqual([10, 20])
    expect(slideTo([10, 20], 23, 23)).toEqual([13, 23])
    expect(slideTo([10, 20], 5, 5)).toEqual([5, 15])
    expect(slideTo([10, 20], 23, 23, [0, 100], 2)).toEqual([15, 25])
    expect(slideTo([80, 90], 100, 100, [0, 100], 2)).toEqual([90, 100])
    expect(slideTo([10, 20], 18, 40)).toEqual([18, 28])
  })

  it('類別軸', () => {
    const all = [...'ABCDEFGH']
    expect(zoomNames(all, all, 'B', 0.5)).toEqual([...'BCDE'])
    expect(zoomNames(all, all, null, 0.5)).toEqual([...'CDEF'])
    expect(zoomNames(all, [...'BCDE'], 'B', 2)).toBeNull()
    expect(slideNames(all, [...'BCDE'], 'G')).toEqual([...'DEFG'])
    expect(slideNames(all, [...'BCDE'], 'A')).toEqual([...'ABCD'])
    const shown = [...'BCDE']
    expect(slideNames(all, shown, 'C')).toBe(shown)
  })

  it('雙軸圖的 X 軸：時間軸傳回日期，對數軸在畫面上等距的位置算，反過來的軸還是反的', () => {
    const at = (h: number) => new Date(2026, 0, 1, h)
    expect(zoomXDomain([at(0), at(8)], +at(2), 0.5, [at(0), at(8)], 'time')).toEqual([at(1), at(5)])
    expect(zoomXDomain([1, 10000], 100, 0.5, [1, 10000], 'log')!.map((v) => Math.round(Number(v)))).toEqual([10, 1000])
    expect(zoomXDomain([100, 0], 50, 0.5, [100, 0], 'linear')).toEqual([75, 25])
    // 最多放大幾倍
    expect(zoomXDomain([0, 10], 5, 0.5, [0, 100], 'linear', 10)).toEqual([0, 10])
    expect(slideXDomain([0, 50], 80, [0, 100], 'linear')).toEqual([32, 82])
    expect(slideXDomain([100, 50], 20, [100, 0], 'linear')).toEqual([68, 18])
    const now: [number, number] = [0, 50]
    expect(slideXDomain(now, 40, [0, 100], 'linear')).toBe(now)
    expect(slideXDomain(['A', 'B'], 'D', ['A', 'B', 'C', 'D'], 'band')).toEqual(['C', 'D'])
  })
})

const T0 = Date.UTC(2026, 2, 1)
const MIN = 60_000
const DAY = 86_400_000

/** 每一種圖怎麼看出目前的範圍：不能縮放的時候是 null */
interface Case {
  props: Record<string, unknown>
  /** 不能縮放的設定；一直都可以的不寫 */
  off?: Record<string, unknown>
  focus?: string
  /** 範圍改變時送出的事件（雙軸圖縮放與平移是兩個） */
  event: string | string[]
  /** 事件 → 範圍 */
  range: (payload: never) => [number, number] | null
  /** 走到第三點 */
  walk: string[]
  /** 停在哪裡（第三點），與頭尾 */
  at: number
  ends: [number, number]
}
const times = ({ timeDomain }: { timeDomain: [Date, Date] }): [number, number] => [+timeDomain[0], +timeDomain[1]]
const LINE = Array.from({ length: 12 }, (_, i) => ({ x: i + 1, y: (i * 7) % 5 }))
const layer = { name: '產量', type: 'line', yAxis: 'left', data: LINE, xValue: (d: { x: number }) => d.x, yValue: (d: { y: number }) => d.y }
const plain = (r: [number, number] | null) => r && ([Number(r[0]), Number(r[1])] as [number, number])

const CASES: Record<string, Case> = {
  ControlChart: {
    props: { zoomable: true, data: Array.from({ length: 12 }, (_, i) => ({ value: 10 + (i % 3) * 0.1, label: `S${i + 1}` })) },
    off: { zoomable: false },
    event: 'update:range',
    range: plain as never,
    walk: ['ArrowRight', 'ArrowRight', 'ArrowRight'],
    at: 2,
    ends: [0, 11],
  },
  TimeSeriesChart: {
    props: { zoomable: true, xType: 'linear', series: [{ name: 'SMT 1', data: LINE }] },
    off: { zoomable: false },
    event: 'zoom-change',
    range: plain as never,
    walk: ['ArrowRight', 'ArrowRight', 'ArrowRight'],
    at: 3,
    ends: [1, 12],
  },
  EventDropChart: {
    props: { data: Array.from({ length: 12 }, (_, i) => ({ m: 'M1', at: T0 + i * 10 * MIN, k: '過溫' })) },
    event: 'update:range',
    range: plain as never,
    walk: ['ArrowRight', 'ArrowRight', 'ArrowRight'],
    at: T0 + 20 * MIN,
    ends: [T0, T0 + 110 * MIN],
  },
  DualAxisComboChart: {
    props: { layers: [layer], xScaleType: 'linear' },
    off: { enableBrush: false, enableWheelZoom: false },
    event: ['selection-change', 'axis-drag'],
    range: (({ xDomain, domain }: { xDomain?: [number, number]; domain: [number, number] }) => plain(xDomain ?? domain)) as never,
    walk: ['ArrowRight', 'ArrowRight', 'ArrowRight'],
    at: 3,
    ends: [1, 12],
  },
  FacetedChart: {
    props: { facets: ['產量', '停機'].map((title) => ({ id: title, title, layers: [layer] })), xScaleType: 'linear' },
    off: { enableBrush: false },
    event: 'update:zoom',
    range: plain as never,
    walk: ['ArrowRight', 'ArrowRight', 'ArrowRight'],
    at: 3,
    ends: [1, 12],
  },
  StateTimeline: {
    props: { enableZoom: true, minVisibleSpan: MIN, data: Array.from({ length: 12 }, (_, i) => ({ machine: 'M1', state: i % 2 ? 'run' : 'idle', start: T0 + i * 10 * MIN })), timeDomain: [T0, T0 + 120 * MIN] },
    off: { enableZoom: false },
    event: 'zoom-change',
    range: times as never,
    walk: ['Home', 'ArrowRight', 'ArrowRight'],
    at: T0 + 25 * MIN,
    ends: [T0, T0 + 120 * MIN],
  },
  GanttChart: {
    props: { enableZoom: true, data: Array.from({ length: 12 }, (_, i) => ({ id: `t${i}`, row: 'M1', name: `T${i}`, start: T0 + i * 2 * DAY, end: T0 + (i * 2 + 1) * DAY })) },
    off: { enableZoom: false },
    focus: '[data-key="t0"]',
    event: 'zoom-change',
    range: times as never,
    walk: ['ArrowRight', 'ArrowRight'],
    at: T0 + 4.5 * DAY,
    ends: [T0, T0 + 23 * DAY],
  },
}

describe.each(Object.entries(CASES))('%s', (name, c) => {
  /** 每次通知的範圍 */
  let told: ([number, number] | null)[] = []
  const start = (extra: Record<string, unknown> = {}) => {
    told = []
    const heard = [c.event].flat().map((e) => [`on${e[0].toUpperCase()}${e.slice(1).replace(/-(\w)/g, (_, l: string) => l.toUpperCase())}`, (p: never) => told.push(c.range(p))])
    return open(name, { ...c.props, ...extra, ...Object.fromEntries(heard) }, c.focus)
  }
  const range = () => told[told.length - 1]
  const width = (r: [number, number]) => r[1] - r[0]

  it('＋ 放大，正在看的那一點還在原來的位置；− 縮回來', async () => {
    await start()
    await press(...c.walk)
    expect(await press('+')).toBe(true)
    const first = range()!
    expect(first[0]).toBeLessThanOrEqual(c.at)
    expect(first[1]).toBeGreaterThanOrEqual(c.at)
    await press('+')
    const second = range()!
    expect(width(second)).toBeLessThan(width(first))
    // 左邊佔的比例跟著不變（一筆一格的軸只能取整）
    if (name !== 'ControlChart') expect((c.at - second[0]) / width(second)).toBeCloseTo((c.at - first[0]) / width(first), 2)
    expect(live() + w.text()).toMatch(/顯示.+(到|～)/)
    await press('-')
    expect(width(range()!)).toBeCloseTo(width(first), -1)
  })

  it('放大後按 End、Home 走得到全部的頭尾，畫面跟著平移，倍率不變；再往回走一步不動', async () => {
    await start()
    await press(...c.walk, '+', '+')
    const size = width(range()!)
    await press('End')
    const end = range()!
    expect(end[1]).toBeGreaterThanOrEqual(c.ends[1] - size * 0.1)
    expect(width(end)).toBeCloseTo(size, -1)
    const said = told.length
    await press('ArrowLeft')
    expect(told).toHaveLength(said)
    await press('Home')
    expect(range()![0]).toBeLessThanOrEqual(c.ends[0] + size * 0.1)
    expect(width(range()!)).toBeCloseTo(size, -1)
  })

  it('0 看全部；還沒放大時按 0、− 不通知；Esc 先收提示再回到全部，之後放行給外層', async () => {
    await start()
    await press('0', '-')
    expect(told).toEqual([])
    await press(...c.walk, '+')
    const zoomed = range()!
    await press('0')
    expect(live()).toMatch(/顯示全部/)
    await press('+')
    expect(width(range()!)).toBeCloseTo(width(zoomed), -1)
    let last = true
    let times = 0
    while (last && times++ < 6) last = await press('Escape')
    expect(times).toBeGreaterThan(1)
    expect(last).toBe(false)
    // 回到全部了：再按 − 沒有事做
    const said = told.length
    await press('-')
    expect(told).toHaveLength(said)
  })

  if (c.off)
    it('不能縮放時不攔這幾個鍵，說明也不提', async () => {
      await start(c.off)
      expect(await press('+')).toBe(false)
      expect(await press('0')).toBe(false)
      expect(w.html()).not.toContain('− 縮放、0 重設')
      w.unmount()
      await start()
      expect(w.html()).toContain('− 縮放、0 重設')
    })
})

describe('EnterpriseHeatmap', () => {
  const X = [...'ABCDEFGH']
  const Y = ['1', '2', '3', '4', '5', '6']
  const data = X.flatMap((x, i) => Y.map((y, k) => ({ x, y, value: i * 10 + k })))
  const cell = () => document.activeElement!.getAttribute('aria-label') ?? ''
  const shown = () => (w.emitted('selection-change')!.at(-1)![0] as { xDomain: string[]; yDomain: string[] })
  const text = () => `${shown().xDomain.join('')}/${shown().yDomain.join('')}`

  it('以停著的格子為中心，欄列一起放大；走到畫面外時平移；0 回到全部，焦點與提示都還在同一格', async () => {
    await open('EnterpriseHeatmap', { data, xDomain: X, yDomain: Y })
    await press('ArrowRight', 'ArrowRight', 'ArrowDown')
    expect(cell()).toMatch(/C.*2/)
    expect(await press('+')).toBe(true)
    expect(text()).toBe('BCDE/234')
    expect(cell()).toMatch(/C.*2/)
    expect(one('[data-tooltip]').textContent).toContain('21')
    expect(live()).toMatch(/B.*E/)

    // 往右走三格就到畫面外：一次只移一欄
    await press('ArrowRight', 'ArrowRight', 'ArrowRight')
    expect(cell()).toMatch(/F.*2/)
    expect(shown().xDomain.join('')).toBe('CDEF')
    await press('End')
    expect(cell()).toMatch(/H.*2/)
    expect(shown().xDomain.join('')).toBe('EFGH')
    await press('Home')
    expect(cell()).toMatch(/A.*2/)
    await press('0')
    expect(w.emitted('zoom-reset')).toHaveLength(1)
    expect(cell()).toMatch(/A.*2/)
    expect(live()).toContain('已顯示全部')
  })

  it('已經全部顯示時按 −、0 沒有事；不能框選縮放的圖不攔', async () => {
    await open('EnterpriseHeatmap', { data })
    await press('-', '0')
    expect(w.emitted('selection-change') ?? w.emitted('zoom-reset')).toBeUndefined()
    w.unmount()
    await open('EnterpriseHeatmap', { data, enableBrush: false })
    expect(await press('+')).toBe(false)
    expect(w.html()).not.toContain('− 縮放、0 重設')
  })
})

describe('NetworkGraph', () => {
  it('以停著的節點為中心縮放：它在畫面上的位置不變；0 回到剛好放得下', async () => {
    await open('NetworkGraph', {})
    const id = document.activeElement!.getAttribute('data-node')!
    const numbers = (el: Element) => el.getAttribute('transform')!.match(/-?[\d.]+(e-?\d+)?/g)!.map(Number)
    const spot = () => {
      const [x, y, k] = numbers(one('svg > g'))
      const [nx, ny] = numbers(one(`[data-node="${id}"]`))
      return { k, at: [nx * k + x, ny * k + y].map((v) => Math.round(v)) }
    }
    const before = spot()
    expect(await press('+')).toBe(true)
    expect(spot().k).toBeGreaterThan(before.k)
    expect(spot().at).toEqual(before.at)
    expect(live()).toMatch(/\d+%/)
    expect(document.activeElement!.getAttribute('data-node')).toBe(id)
    await press('0')
    expect(spot().k).toBeCloseTo(before.k, 5)
    expect(live()).toContain('已顯示全部')
  })
})

/** 這一格目前的 X 刻度。舊的刻度淡出要一點時間，用 settled 等 */
const ticks = (chart: Element) => [...chart.querySelectorAll('.x-axis .tick text')].map((t) => t.textContent).join()
const settled = (check: () => void) => vi.waitFor(check, { timeout: 3000 })
const charts = () => [...w.element.querySelectorAll<HTMLElement>('.dual-axis-chart')]
const line = (name: string, k: number) => ({ name, type: 'line', yAxis: 'left', data: LINE.map((d) => ({ ...d, y: d.y * k })), xValue: layer.xValue, yValue: layer.yValue })
const resetOf = (el: Element) => [...el.querySelectorAll('button')].filter((b) => b.textContent!.includes('重設縮放') || b.textContent!.includes('重置'))

describe('FacetedChart', () => {
  const facets = [{ id: 'a', title: '產量', layers: [line('產量', 1)] }, { id: 'b', title: '停機', layers: [line('停機', 10)] }]
  const readout = () => [...w.element.querySelectorAll('.facet-readout')].map((el) => el.textContent!.replace(/\s+/g, ' ').trim())

  it('同步的（預設）是一張圖：一個停駐點，沒開讀數也看得到每一格的值；離開就收起來', async () => {
    await open('FacetedChart', { facets })
    expect(w.element.getAttribute('tabindex')).toBe('0')
    expect(charts().every((c) => !c.hasAttribute('tabindex'))).toBe(true)
    expect(readout()).toEqual([])
    await press('ArrowRight', 'ArrowRight')
    expect(readout()).toHaveLength(2)
    expect(readout()[0]).toContain('2')
    expect(readout()[1]).toContain('20')
    expect(live()).toMatch(/2.*產量.*2.*停機.*20/)
    ;(w.element as HTMLElement).blur()
    await nextTick()
    expect(readout()).toEqual([])
  })

  it('滑鼠停著不動時，鍵盤移動的游標不會跳回滑鼠那裡；真的移動才換成滑鼠的', async () => {
    await open('FacetedChart', { facets, readout: true })
    const move = (x: number) => w.element.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: 80 }))
    move(400)
    await nextTick()
    await press('Home')
    const at = live()
    move(400)
    await nextTick()
    expect(readout()[0]).toContain('0')
    expect(live()).toBe(at)
    w.element.dispatchEvent(new MouseEvent('mouseleave'))
    await nextTick()
    expect(readout()).toHaveLength(2)
    move(420)
    await nextTick()
    await press('Escape')
    expect(readout()).toEqual([])
  })

  it('各自縮放的（syncBrush: false）是好幾張圖：每一格自己是停駐點、自己有重設鈕，別格不動', async () => {
    await open('FacetedChart', { facets, syncBrush: false }, '.dual-axis-chart')
    expect(w.element.hasAttribute('tabindex')).toBe(false)
    expect(charts().map((c) => c.getAttribute('tabindex'))).toEqual(['0', '0'])
    const all = ticks(charts()[1])
    await press('ArrowRight', 'ArrowRight', '+')
    expect(ticks(charts()[0])).not.toBe(all)
    expect(ticks(charts()[1])).toBe(all)
    expect(charts().map((c) => resetOf(c).length)).toEqual([1, 0])
    resetOf(charts()[0])[0].click()
    await settled(() => expect(ticks(charts()[0])).toBe(all))
    expect(w.emitted('zoom-reset')).toHaveLength(1)
    expect(w.emitted('update:zoom')).toBeUndefined()
  })
})

describe('GridFacetChart', () => {
  const data = ['A', 'B', 'C'].flatMap((site) => ['L1', 'L2'].map((l) => ({ site, line: l, layers: [line('產量', l === 'L1' ? 1 : 10)] })))
  // B 廠的 L1 沒有資料
  data[2].layers = [{ ...data[2].layers[0], data: [] }]
  const props = { data, expandable: false }
  const id = () => document.activeElement!.closest('.grid-cell')?.getAttribute('aria-label') ?? ''

  it('整個網格一個停駐點；Shift 加方向鍵換格（沒有資料的跳過），點哪一格就從哪一格開始', async () => {
    await open('GridFacetChart', props)
    expect(charts().map((c) => c.getAttribute('tabindex'))).toEqual(['0', null, null, null, null, null])
    expect(w.element.getAttribute('aria-description')).toContain('Shift 加方向鍵')
    const shift = async (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: true, bubbles: true, cancelable: true }))
      await flushPromises()
      await nextTick()
    }
    expect(id()).toMatch(/A.*L1/)
    await press('ArrowRight')
    expect(id()).toMatch(/A.*L1/)
    await shift('ArrowRight')
    expect(id()).toMatch(/C.*L1/)
    await shift('ArrowDown')
    expect(id()).toMatch(/C.*L2/)
    await shift('ArrowLeft')
    expect(id()).toMatch(/B.*L2/)
    // 上面那一格沒有資料、下面沒有了：不動
    await shift('ArrowUp')
    await shift('ArrowDown')
    expect(id()).toMatch(/B.*L2/)
    expect(charts().filter((c) => c.getAttribute('tabindex') === '0')).toEqual([document.activeElement])
    const a2 = charts()[3]
    a2.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await nextTick()
    expect(a2.getAttribute('tabindex')).toBe('0')
  })

  it('換格時接著看同一個 X、同一條系列，前一格的提示收掉；按過 Esc、點滑鼠換格、那一格沒有這個 X 時不接著停', async () => {
    const pair = (k: number, xs = 5): object[] => ['良品', '不良'].map((name, s) => ({ ...line(name, k * (s ? 0.1 : 1)), data: LINE.slice(0, xs).map((d) => ({ ...d, y: d.y * k * (s ? 0.1 : 1) })) }))
    const cells = ['A', 'B', 'C'].flatMap((site, c) => ['L1', 'L2'].map((l, r) => ({ site, line: l, layers: pair((c + 1) * 10 ** r, site === 'C' && l === 'L2' ? 2 : 5) })))
    await open('GridFacetChart', { data: cells, expandable: false, xScaleType: 'band' })
    const shift = async (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey: true, bubbles: true, cancelable: true }))
      await flushPromises()
      await nextTick()
    }
    /** 有提示的是哪幾格、寫什麼 */
    const tips = () => [...w.element.querySelectorAll('[data-tooltip]')].map((el) => [...el.querySelectorAll('.tooltip-title, .tooltip-x, .tooltip-label, .tooltip-value')].map((x) => x.textContent!.trim()).join(' '))
    await press('ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowDown')
    expect(tips()).toEqual(['A · L1 3 不良 0.4'])
    await shift('ArrowRight')
    expect(tips()).toEqual(['B · L1 3 不良 0.8'])
    expect(live()).toBe('3：良品 8、不良 0.8')
    // 只剩這一格念過的字：回到同一格才會再念一次
    expect(live()).not.toContain('｜')
    await shift('ArrowRight')
    await shift('ArrowDown')
    // C 廠的 L2 只有 1、2：不停在別的地方
    expect(id()).toMatch(/C.*L2/)
    expect(tips()).toEqual([])
    await shift('ArrowLeft')
    expect(tips()).toEqual(['B · L2 3 不良 8'])
    await press('Escape')
    await shift('ArrowLeft')
    expect(id()).toMatch(/A.*L2/)
    expect(tips()).toEqual([])
    await press('ArrowRight')
    expect(tips()).toHaveLength(1)
    const other = charts()[0]
    other.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    await nextTick()
    expect(tips()).toEqual([])
  })

  it('一起縮放的：在這一格按 + 其他格跟著；換到別格按 0 或 Esc 全部回到全覽，焦點留在圖上', async () => {
    await open('GridFacetChart', { ...props, syncMode: 'both' })
    const all = charts().map(ticks)
    const zoomed = () => charts().filter((c, i) => ticks(c) !== all[i]).length
    await press('ArrowRight', 'ArrowRight', '+')
    // 同一欄共用 X 軸
    expect(zoomed()).toBe(2)
    const before = charts()[4]
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true, cancelable: true }))
    await flushPromises()
    await nextTick()
    const at = document.activeElement
    expect(id()).toMatch(/C.*L1/)
    await press('0')
    await settled(() => expect(zoomed()).toBe(0))
    expect(document.activeElement).toBe(at)
    expect(charts()[4]).toBe(before)
    expect(live()).toContain('已顯示全部')
    await press('+')
    expect(zoomed()).toBe(2)
    let n = 0
    while (n++ < 5 && (await press('Escape')));
    await settled(() => expect(zoomed()).toBe(0))
    expect(document.activeElement).toBe(at)
  })

  it('各格獨立縮放（syncMode: none）：放大的那一格自己有重設鈕，只還原那一格', async () => {
    await open('GridFacetChart', { ...props, syncMode: 'none' })
    const all = charts().map(ticks)
    await press('ArrowRight', 'ArrowRight', '+')
    expect(charts().filter((c, i) => ticks(c) !== all[i])).toEqual([document.activeElement])
    const el = document.activeElement!
    expect(charts().map((c) => resetOf(c).length).join('')).toBe('100000')
    resetOf(el)[0].click()
    await settled(() => expect(ticks(el)).toBe(all[0]))
    expect(charts()[0]).toBe(el)
  })
})
