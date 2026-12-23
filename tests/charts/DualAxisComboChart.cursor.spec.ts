import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { schemeCategory10 } from 'd3'
import DualAxisComboChart from '@/components/library/charts/DualAxisComboChart.vue'
import type { ChartLayerEvent, TooltipPayload } from '@/components/library/charts/types/chart.types'
import { clearUnder, clickOn, mouse, setUnder } from './plotMouse'

/**
 * 內建提示框、鍵盤逐筆查看、點擊。
 *
 * 圖表 600×400、固定 margin → 繪圖區 440×280；jsdom 裡 clientX / clientY 就是繪圖區座標（見 plotMouse）。
 */
const PLOT_MARGIN = { top: 60, right: 80, bottom: 60, left: 80 }

let wrapper: VueWrapper | null = null
afterEach(() => {
  clearUnder()
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

type Row = { m: string; a: number; b: number; r: number }
const ROWS: Row[] = [
  { m: '1 月', a: 120, b: 80, r: 25 },
  { m: '2 月', a: 140, b: 88, r: 32 },
  { m: '3 月', a: 160, b: 96, r: 26 },
]
const stacked = { type: 'stacked-bar', name: '銷售', data: ROWS, stackKeys: ['a', 'b'], xValue: (d: Row) => d.m, colorScale: (key: string) => (key === 'a' ? '#111111' : '#222222') }
const rate = { type: 'line', yAxis: 'right', name: '利潤率', lineColor: '#eab308', showDots: true, data: ROWS, xValue: (d: Row) => d.m, yValue: (d: Row) => d.r }

type Pt = { x: number; y: number }
const POINTS: Pt[] = Array.from({ length: 11 }, (_, i) => ({ x: i * 10, y: i }))
/** 沒有圓點的線：沒有東西可以滑到 */
const bare = { type: 'line', name: '溫度', data: POINTS, xValue: (d: Pt) => d.x, yValue: (d: Pt) => d.y }
const bare2 = { ...bare, name: '壓力', yAxis: 'right', yValue: (d: Pt) => 10 - d.y }
const LINES = { layers: [bare, bare2], xScaleType: 'linear', yLeftDomain: [0, 10], yRightDomain: [0, 10] }

async function mountChart(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  wrapper = mount(DualAxisComboChart, {
    props: { width: 600, height: 400, margin: PLOT_MARGIN, animationDuration: 0, layers: [stacked, rate], ...props } as never,
    slots: slots as never,
    attachTo: document.body,
  })
  await nextTick()
  await nextTick()
  return wrapper
}

const overlay = (w: VueWrapper) => w.find('.brush-layer .overlay').element
const box = (w: VueWrapper) => w.find('[data-tooltip]')
const rows = (w: VueWrapper) => w.findAll('[data-tooltip-row]').map((r) => `${r.attributes('data-active') ? '*' : ''}${r.findAll('span').slice(1).map((s) => s.text()).join(' ')}`)
const live = (w: VueWrapper) => w.find('[data-layer-announce]').text()
const last = <T>(w: VueWrapper, event: string) => w.emitted(event)!.at(-1)![0] as T
async function hoverAt(w: VueWrapper, x: number, y: number) {
  mouse(overlay(w), 'mousemove', x, y)
  await nextTick()
}
async function press(w: VueWrapper, key: string, init: KeyboardEventInit = {}) {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
  w.element.dispatchEvent(e)
  await nextTick()
  return e.defaultPrevented
}

describe('內建提示框', () => {
  it('軸的範圍很窄時多留幾位小數，看得出差別', async () => {
    const near = { ...bare, showDots: true, yValue: (d: Pt) => 10000 + d.y / 1000 }
    const w = await mountChart({ layers: [near], xScaleType: 'linear', yLeftDomain: [10000, 10000.01], tooltipTrigger: 'axis' })
    await hoverAt(w, 44, 100)
    expect(rows(w).join()).toContain('10,000.001')
    await hoverAt(w, 88, 100)
    expect(rows(w).join()).toContain('10,000.002')
  })

  it('滑到一段長條：列出同一個 X 的每一筆與合計，指到的那一筆標出來', async () => {
    const w = await mountChart()
    setUnder(w.findAll('rect.stacked-bar')[1].element) // a 的 2 月
    await hoverAt(w, 220, 200)
    expect(w.find('[data-tooltip-x]').text()).toBe('2 月')
    expect(rows(w)).toEqual(['*a 140', 'b 88', '利潤率 32'])
    expect(w.find('[data-tooltip-total]').text()).toContain('228')
    // 顏色與圖上一樣
    expect(w.findAll('[data-tooltip-row] span:first-child').map((s) => (s.element as HTMLElement).style.background)).toEqual(['rgb(17, 17, 17)', 'rgb(34, 34, 34)', 'rgb(234, 179, 8)'])
    expect(w.findAll('[data-cursor-mark]'), '只框指到的那一段').toHaveLength(1)

    setUnder(null)
    await hoverAt(w, 5, 5)
    expect(box(w).exists()).toBe(false)
    expect(w.emitted('tooltip-hide')).toHaveLength(1)
    await hoverAt(w, 6, 5)
    expect(w.emitted('tooltip-hide'), '已經收起來不重複送').toHaveLength(1)
  })

  it('只有一段的堆疊不附合計；散點只列自己，不混進別的線', async () => {
    const w = await mountChart({ layers: [{ ...stacked, stackKeys: ['a'] }, rate] })
    setUnder(w.find('rect.stacked-bar').element)
    await hoverAt(w, 70, 200)
    expect(rows(w)).toEqual(['*a 120', '利潤率 25'])
    expect(w.find('[data-tooltip-total]').exists()).toBe(false)

    await w.setProps({ layers: [{ ...bare, showDots: true }, { ...bare, type: 'scatter', name: '量測', yValue: (d: Pt) => d.y + 0.5 }], xScaleType: 'linear' } as never)
    setUnder(w.findAll('.scatter-dot')[3].element)
    await hoverAt(w, 132, 100)
    expect(rows(w)).toEqual(['*量測 3.5'])
  })

  it('沒指定顏色的長條：提示框的顏色和圖上一樣，隱藏前面那組之後也不會換', async () => {
    const plain = (name: string) => ({ type: 'bar', name, data: ROWS, xValue: (d: Row) => d.m, yValue: (d: Row) => d.a })
    const w = await mountChart({ layers: [plain('A 線'), plain('B 線')], hiddenLayers: ['A 線'] })
    const bar = w.find('rect.bar')
    setUnder(bar.element)
    await hoverAt(w, 70, 200)
    expect(rows(w)).toEqual(['*B 線 120'])
    expect(bar.attributes('fill')).toBe(schemeCategory10[1])
    expect(last<TooltipPayload>(w, 'tooltip-show').items![0].color).toBe(schemeCategory10[1])
  })

  it('圓點壓在參考線上時，讀圓點', async () => {
    const w = await mountChart({ layers: [{ ...bare, showDots: true }], xScaleType: 'linear', yLeftDomain: [0, 10], triggerLines: [{ value: 5, label: '目標' }] })
    setUnder(w.findAll('.line-dot')[5].element)
    await hoverAt(w, 220, 140)
    expect(rows(w)).toEqual(['*溫度 5'])
  })

  it('按著鍵拖曳時收起來；點一下放開之後照常顯示', async () => {
    const w = await mountChart()
    setUnder(w.findAll('.line-dot')[0].element)
    await hoverAt(w, 80, 100)
    expect(rows(w)).toHaveLength(3)
    mouse(overlay(w), 'mousemove', 82, 100, { buttons: 1 })
    await nextTick()
    expect(box(w).exists()).toBe(false)
    await clickOn(overlay(w), 80, 100)
    await hoverAt(w, 80, 100)
    expect(rows(w)).toHaveLength(3)
  })

  it('數值與 X 用座標軸的格式', async () => {
    const w = await mountChart({ yLeftAxisFormat: (v: number) => `${v} 萬`, yRightAxisFormat: (v: number) => `${v}%`, xAxisFormat: (m: string) => `2026/${m}` })
    setUnder(w.findAll('.line-dot')[0].element)
    await hoverAt(w, 80, 100)
    expect(w.find('[data-tooltip-x]').text()).toBe('2026/1 月')
    expect(rows(w)).toEqual(['a 120 萬', 'b 80 萬', '*利潤率 25%'])
  })

  it('tooltip-show 帶出同一個 X 的每一筆（items）；data 就是呼叫端的物件', async () => {
    const w = await mountChart()
    setUnder(w.findAll('.line-dot')[2].element)
    await hoverAt(w, 370, 100)
    const p = last<TooltipPayload>(w, 'tooltip-show')
    expect(p.data).toBe(ROWS[2])
    expect(p.items!.map((i) => [i.label, i.value, i.text, i.active])).toEqual([['a', 160, '160', false], ['b', 96, '96', false], ['利潤率', 26, '26', true]])
    expect(p.items![1]).toMatchObject({ seriesKey: 'b', color: '#222222' })
    expect(p.items![2]).not.toHaveProperty('seriesKey')
  })

  it('用了 tooltip 插槽、或自己監聽 tooltip-show 時不顯示，才不會出現兩個', async () => {
    const show = async (props: Record<string, unknown>, slots = {}) => {
      wrapper?.unmount()
      const w = await mountChart(props, slots)
      setUnder(w.findAll('.line-dot')[0].element)
      await hoverAt(w, 80, 100)
      return box(w).exists()
    }
    expect(await show({})).toBe(true)
    expect(await show({}, { tooltip: () => h('i', '自己的') })).toBe(false)
    expect(wrapper!.find('i').text()).toBe('自己的')
    expect(await show({ onTooltipShow: () => {} })).toBe(false)
    expect(await show({ onTooltipShow: () => {}, enableTooltip: true }), '明確打開').toBe(true)
    expect(await show({ enableTooltip: false }), '明確關閉').toBe(false)
    expect(wrapper!.emitted('tooltip-show'), '事件照樣送').toHaveLength(1)
  })

  it('參考線：框選開著時也滑得到（原本被蓋住），水平與垂直都可以', async () => {
    const w = await mountChart({ layers: [bare], xScaleType: 'linear', yLeftDomain: [0, 10], tooltipTrigger: 'item', triggerLines: [{ value: 5, label: '目標' }, { value: 50, type: 'vertical', label: '換線' }, { value: 9, label: '不互動', interactive: false }] })
    await hoverAt(w, 30, 142) // y = 140
    expect(rows(w)).toEqual(['目標 5'])
    expect(last<ChartLayerEvent>(w, 'layer-hover').layer.type).toBe('trigger-line')
    await hoverAt(w, 218, 20) // x = 220
    expect(rows(w)).toEqual(['換線 50'])
    await hoverAt(w, 30, 28)
    expect(box(w).exists()).toBe(false)
  })

  it('系列很多時只列一部分，指到的一定在裡面', async () => {
    const many = Array.from({ length: 15 }, (_, i) => ({ ...bare, name: `S${i}`, showDots: true, yValue: (d: Pt) => d.y + i }))
    const w = await mountChart({ layers: many, xScaleType: 'linear' })
    setUnder(w.findAll('.line-dot').at(-1)!.element)
    await hoverAt(w, 440, 10)
    expect(rows(w)).toHaveLength(12)
    expect(rows(w).at(-1)).toBe('*S14 24')
    expect(w.find('[data-tooltip-more]').text()).toBe('還有 3 項')
  })
})

describe('圖層的 tooltip: false', () => {
  // 同一份資料畫線又畫點：線只用來把點連起來
  const link = { ...bare, tooltip: false }
  const dots = { ...bare, type: 'scatter', name: '量測' }

  it('不列進提示框與鍵盤讀數，圖表名稱裡也沒有；線不算「沒有圓點的線」', async () => {
    const w = await mountChart({ ...LINES, layers: [link, dots] })
    expect(w.attributes('aria-label')).toBe('雙軸圖：量測，從 0 到 100')
    await hoverAt(w, 90, 230)
    expect(box(w).exists(), '沒滑到點就不顯示').toBe(false)
    await press(w, 'ArrowRight')
    expect(rows(w)).toEqual(['*量測 0'])

    await w.setProps({ layers: [link, { ...bare2, showDots: true }] } as never)
    await press(w, 'Escape')
    await hoverAt(w, 90, 230)
    expect(box(w).exists(), '另一條有圓點：維持滑到點才顯示').toBe(false)
  })

  it('滑到它的圓點：只送 layer-hover、點擊照送，原本的提示框收起來', async () => {
    const w = await mountChart({ ...LINES, layers: [{ ...link, showDots: true }, { ...bare2, showDots: true }] })
    const [own, other] = [w.findAll('.line-dot')[3], w.findAll('.line-dot')[14]]
    setUnder(other.element)
    await hoverAt(w, 132, 200)
    expect(rows(w)).toEqual(['*壓力 7'])
    setUnder(own.element)
    await hoverAt(w, 132, 196)
    expect(box(w).exists()).toBe(false)
    expect(w.emitted('tooltip-hide')).toHaveLength(1)
    expect(last<ChartLayerEvent>(w, 'layer-hover')).toMatchObject({ data: POINTS[3], key: '30' })
    await clickOn(overlay(w), 132, 196)
    expect(last<ChartLayerEvent>(w, 'layer-click').data).toEqual(POINTS[3])
  })
})

describe('axis 模式：滑鼠在哪裡都讀最近的 X', () => {
  it('線沒有圓點時自動用；畫導引線與每條線的位置，離得近的那條標出來', async () => {
    const w = await mountChart(LINES)
    await hoverAt(w, 90, 230) // x = 20.5 → 20；溫度在 y = 224
    expect(w.find('[data-tooltip-x]').text()).toBe('20')
    expect(rows(w)).toEqual(['*溫度 2', '壓力 8'])
    expect(w.find('[data-cursor-line]').attributes('x1')).toBe('88')
    expect(w.findAll('[data-cursor-mark]')).toHaveLength(2)
    expect(w.findAll('[data-cursor-mark][data-active]')).toHaveLength(1)

    await hoverAt(w, 90, 140) // 離兩條都遠：列出全部、不強調
    expect(rows(w)).toEqual(['溫度 2', '壓力 8'])
  })

  it('同一筆只送一次 layer-hover，tooltip-show 跟著滑鼠送', async () => {
    const w = await mountChart(LINES)
    for (const x of [88, 90, 92]) await hoverAt(w, x, 230)
    expect(w.emitted('layer-hover')).toHaveLength(1)
    expect(w.emitted('tooltip-show')).toHaveLength(3)
  })

  it('點一下：對標出來的那一筆送 layer-click；離得遠時不送', async () => {
    const w = await mountChart(LINES)
    await hoverAt(w, 90, 230)
    await clickOn(overlay(w), 90, 230)
    expect(last<ChartLayerEvent>(w, 'layer-click')).toMatchObject({ data: { x: 20, y: 2 }, key: '20' })
    await hoverAt(w, 90, 140)
    await clickOn(overlay(w), 90, 140)
    expect(w.emitted('layer-click')).toHaveLength(1)
  })

  it('散點不算進最近的 X：導引線停在線的點上', async () => {
    const line = { ...bare, data: [0, 50, 100].map((x) => ({ x, y: 5 })) }
    const dots = { ...bare, type: 'scatter', name: '量測', data: [{ x: 40, y: 2 }] }
    const w = await mountChart({ layers: [line, dots], xScaleType: 'linear' })
    await hoverAt(w, 180, 100) // x = 40.9，離散點比較近
    expect(w.find('[data-cursor-line]').attributes('x1')).toBe('220')
    expect(rows(w)).toEqual(['溫度 5'])
  })

  it('資料中間缺一段時，離得遠就不顯示', async () => {
    const gap = { ...bare, data: [0, 1, 2, 3, 100].map((x) => ({ x, y: 5 })) }
    const w = await mountChart({ layers: [gap], xScaleType: 'linear' })
    await hoverAt(w, 10, 100)
    expect(box(w).exists()).toBe(true)
    await hoverAt(w, 220, 100)
    expect(box(w).exists()).toBe(false)
  })

  it('有圓點、或自己做提示框時維持滑到才顯示；可以指定', async () => {
    const at = async (props: Record<string, unknown>) => {
      wrapper?.unmount()
      const w = await mountChart({ ...LINES, ...props })
      await hoverAt(w, 90, 230)
      return !!w.emitted('tooltip-show')
    }
    expect(await at({ layers: [{ ...bare, showDots: true }] })).toBe(false)
    expect(await at({ onTooltipShow: () => {} })).toBe(false)
    expect(await at({ onTooltipShow: () => {}, tooltipTrigger: 'axis' })).toBe(true)
    expect(await at({ layers: [{ ...bare, showDots: true }], tooltipTrigger: 'axis' })).toBe(true)
    expect(await at({ tooltipTrigger: 'item' })).toBe(false)
  })

  it('類別軸：整格都算，底色標出那一格；框選關著時一樣', async () => {
    const w = await mountChart({ tooltipTrigger: 'axis', enableBrush: false })
    mouse(w.find('svg').element, 'mousemove', 155, 20) // 2 月那一格的最左邊
    await nextTick()
    expect(w.find('[data-tooltip-x]').text()).toBe('2 月')
    const band = w.find('[data-cursor-band]')
    expect(Number(band.attributes('x'))).toBeGreaterThan(130)
    expect(Number(band.attributes('width'))).toBeGreaterThan(130)
    mouse(w.find('svg').element, 'mouseleave', 0, 0)
    await nextTick()
    expect(w.find('[data-cursor-band]').exists()).toBe(false)
  })

  it('資料更新時滑鼠沒動也讀到新的值；那裡沒有資料了就收起來', async () => {
    const w = await mountChart(LINES)
    await hoverAt(w, 90, 230)
    const layer = (f: (d: Pt) => Pt) => ({ ...bare, data: POINTS.map(f) })
    await w.setProps({ layers: [layer((d) => ({ ...d, y: d.y + 0.5 })), bare2] } as never)
    await nextTick()
    expect(rows(w)).toEqual(['*溫度 2.5', '壓力 8'])
    // 範圍換了：同一個位置底下是別的 X
    await w.setProps({ xDomain: [50, 100] } as never)
    await nextTick()
    expect(w.find('[data-tooltip-x]').text()).toBe('60')
    await w.setProps({ layers: [{ ...bare, data: [] }] } as never)
    await nextTick()
    expect(box(w).exists()).toBe(false)
    expect(w.emitted('tooltip-hide')).toHaveLength(1)
  })

  it('滑到圓點時整批資料換新：用同一個系列、同一個鍵找回來', async () => {
    const w = await mountChart()
    setUnder(w.findAll('.line-dot')[1].element)
    await hoverAt(w, 220, 100)
    await w.setProps({ layers: [{ ...stacked, data: ROWS.map((d) => ({ ...d, a: d.a + 1 })) }, { ...rate, data: ROWS.map((d) => ({ ...d, r: d.r + 1 })) }] } as never)
    expect(rows(w)).toEqual(['a 141', 'b 88', '*利潤率 33'])
  })
})

describe('鍵盤逐筆查看', () => {
  it('圖表是一個 Tab 停駐點，名稱說明有哪些系列與範圍', async () => {
    const w = await mountChart()
    expect(w.attributes()).toMatchObject({ role: 'group', tabindex: '0', 'aria-label': '雙軸圖：a、b、利潤率，從 1 月 到 3 月' })
    expect(w.attributes('aria-description')).toContain('← →')
    await w.setProps({ title: '月度銷售', hiddenLayers: ['利潤率'] } as never)
    expect(w.attributes('aria-label')).toBe('月度銷售：a、b，從 1 月 到 3 月')
    await w.setProps({ hiddenLayers: ['利潤率', '銷售'] } as never)
    expect(w.attributes('aria-label'), '全部隱藏時不留空的一項').toBe('月度銷售，從 1 月 到 3 月')
  })

  it('← → Home End 換 X，唸出那個 X 的全部；到底了停住', async () => {
    const w = await mountChart()
    expect(await press(w, 'ArrowRight')).toBe(true)
    expect(live(w)).toBe('1 月：a 120、b 80、利潤率 25')
    expect(rows(w)).toEqual(['*a 120', 'b 80', '利潤率 25'])
    await press(w, 'End')
    expect(live(w)).toContain('3 月')
    await press(w, 'ArrowRight')
    expect(w.find('[data-tooltip-x]').text()).toBe('3 月')
    await press(w, 'ArrowLeft')
    expect(w.find('[data-tooltip-x]').text()).toBe('2 月')
    await press(w, 'Home')
    expect(w.find('[data-tooltip-x]').text()).toBe('1 月')
  })

  it('↑ ↓ 換系列，左右移動時留在同一條；Enter 送 layer-click', async () => {
    const w = await mountChart()
    await press(w, 'ArrowRight')
    await press(w, 'ArrowDown')
    expect(live(w)).toBe('b 80（1 月，第 2 項，共 3 項）')
    await press(w, 'ArrowUp')
    await press(w, 'ArrowUp') // 繞到最後
    expect(live(w)).toBe('利潤率 25（1 月，第 3 項，共 3 項）')
    await press(w, 'ArrowRight')
    expect(rows(w)).toEqual(['a 140', 'b 88', '*利潤率 32'])
    expect(await press(w, 'Enter')).toBe(true)
    expect(last<ChartLayerEvent>(w, 'layer-click')).toMatchObject({ data: ROWS[1], key: '2 月' })
    expect(last<ChartLayerEvent>(w, 'layer-hover')).toMatchObject({ data: ROWS[1], key: '2 月' })
  })

  it('標記畫在指到的那一段上：堆疊的第二段從第一段頂端開始', async () => {
    const w = await mountChart()
    await press(w, 'ArrowRight')
    await press(w, 'ArrowDown')
    const mark = w.find('rect[data-cursor-mark]')
    const drawn = w.findAll('rect.stacked-bar').find((r) => (r.element as unknown as { __data__: { rawData: Row; seriesKey: string } }).__data__.seriesKey === 'b')!
    for (const a of ['x', 'y', 'width', 'height']) expect(Number(mark.attributes(a)), a).toBeCloseTo(Number(drawn.attributes(a)))
  })

  it('PageDown、PageUp 一次跳十分之一；兩條線時間差一點點時不會卡在同一筆', async () => {
    const data = Array.from({ length: 101 }, (_, i) => ({ x: i, y: i }))
    const w = await mountChart({ layers: [{ ...bare, data }], xScaleType: 'linear' })
    await press(w, 'Home')
    await press(w, 'PageDown')
    expect(w.find('[data-tooltip-x]').text()).toBe('10')
    await press(w, 'PageUp')
    expect(w.find('[data-tooltip-x]').text()).toBe('0')

    await w.setProps({ layers: [{ ...bare, data: POINTS }, { ...bare2, data: POINTS.map((d) => ({ ...d, x: d.x + 0.2 })) }] } as never)
    await press(w, 'Home')
    await press(w, 'ArrowRight')
    expect(rows(w)[0]).toBe('*溫度 1')
  })

  it('Esc 先收游標、再回到全覽，都沒有時放行；離開焦點也收起來', async () => {
    const w = await mountChart({ ...LINES, brushMode: 'x' })
    await press(w, 'ArrowRight')
    await press(w, 'ArrowRight')
    w.find('svg').element.dispatchEvent(new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: -100, clientX: 44, clientY: 140 }))
    await new Promise((r) => setTimeout(r, 40))
    await nextTick()
    expect(box(w).exists(), '縮放後游標留在同一個 X').toBe(true)
    expect(await press(w, 'Escape')).toBe(true)
    expect(box(w).exists()).toBe(false)
    expect(w.emitted('zoom-reset')).toBeUndefined()
    expect(await press(w, 'Escape')).toBe(true)
    expect(w.emitted('zoom-reset')).toHaveLength(1)
    expect(await press(w, 'Escape')).toBe(false)

    await press(w, 'ArrowRight')
    w.element.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(box(w).exists()).toBe(false)
  })

  it('按著 Ctrl、Alt 的組合鍵、圖例上的 Enter、keyboard 關掉、沒有資料時都不處理', async () => {
    const w = await mountChart()
    expect(await press(w, 'ArrowRight', { ctrlKey: true })).toBe(false)
    expect(await press(w, 'ArrowRight', { altKey: true })).toBe(false)
    expect(await press(w, 'a')).toBe(false)
    expect(await press(w, 'Enter'), '還沒指到任何一筆').toBe(false)
    const legend = w.find('.legend-item[tabindex]')
    const e = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })
    legend.element.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)

    await w.setProps({ keyboard: false } as never)
    expect(w.attributes('tabindex')).toBeUndefined()
    expect(await press(w, 'ArrowRight')).toBe(false)
    await w.setProps({ keyboard: true, layers: [{ ...rate, data: [] }] } as never)
    expect(w.attributes('tabindex')).toBeUndefined()
    expect(await press(w, 'ArrowRight')).toBe(false)
  })

  it('隱藏的圖層不在裡面；正在看的那條被隱藏時換到同一個 X 的別條', async () => {
    const w = await mountChart()
    await press(w, 'ArrowRight')
    await press(w, 'ArrowUp')
    expect(rows(w).at(-1)).toBe('*利潤率 25')
    await w.setProps({ hiddenLayers: ['利潤率'] } as never)
    await nextTick()
    expect(rows(w)).toEqual(['*a 120', 'b 80'])
  })

  it('同一個 X 有好幾個散點時都列出來；沒有值的不算', async () => {
    const data = [{ x: 10, y: NaN }, { x: 10, y: 3 }, { x: 10, y: 4 }, { x: 20, y: NaN }, { x: 30, y: 5 }]
    const w = await mountChart({ layers: [{ ...bare, type: 'scatter', name: '量測', data }], xScaleType: 'linear' })
    await press(w, 'ArrowRight')
    expect(rows(w)).toEqual(['*量測 3', '量測 4'])
    await press(w, 'ArrowRight')
    expect(w.find('[data-tooltip-x]').text(), '20 沒有值，跳過').toBe('30')
  })

  it('線中間缺值：鍵盤跳過，滑鼠滑到那裡就收起來', async () => {
    const data = POINTS.map((d) => ({ ...d, y: d.x >= 30 && d.x <= 50 ? null : d.y }))
    const w = await mountChart({ layers: [{ ...bare, data }], xScaleType: 'linear' })
    for (let i = 0; i < 3; i++) await press(w, 'ArrowRight')
    expect(w.find('[data-tooltip-x]').text()).toBe('20')
    await press(w, 'ArrowRight')
    expect(w.find('[data-tooltip-x]').text()).toBe('60')
    await press(w, 'ArrowLeft')
    expect(w.find('[data-tooltip-x]').text()).toBe('20')
    await press(w, 'Escape')
    await hoverAt(w, 176, 100) // x = 40
    expect(box(w).exists()).toBe(false)
    await hoverAt(w, 264, 100)
    expect(rows(w)).toHaveLength(1)
  })

  it('滑鼠只是經過空白處時，鍵盤的游標不收；滑鼠指著的，離開焦點時也不收', async () => {
    const w = await mountChart()
    await press(w, 'ArrowRight')
    setUnder(null)
    await hoverAt(w, 5, 5)
    mouse(overlay(w), 'mouseleave', 0, 0)
    await nextTick()
    expect(rows(w)).toHaveLength(3)

    await press(w, 'Escape')
    setUnder(w.findAll('.line-dot')[0].element)
    await hoverAt(w, 80, 100)
    w.element.dispatchEvent(new FocusEvent('blur'))
    await nextTick()
    expect(rows(w)).toHaveLength(3)
  })

  it('正在看的 X 不見了（資料換一批）就收起來，不會跳到旁邊那一筆', async () => {
    const w = await mountChart(LINES)
    for (let i = 0; i < 3; i++) await press(w, 'ArrowRight')
    expect(w.find('[data-tooltip-x]').text()).toBe('20')
    const shift = (l: typeof bare, by: number) => ({ ...l, data: POINTS.map((d) => ({ ...d, x: d.x + by })) })
    await w.setProps({ layers: [shift(bare, 10), shift(bare2, 10)] } as never)
    await nextTick()
    expect(w.find('[data-tooltip-x]').text(), '20 還在').toBe('20')
    await w.setProps({ layers: [shift(bare, 3), shift(bare2, 3)] } as never)
    await nextTick()
    expect(box(w).exists()).toBe(false)
  })

  it('滑鼠指著一筆時按方向鍵，從那裡開始走', async () => {
    const w = await mountChart()
    setUnder(w.findAll('.line-dot')[1].element)
    await hoverAt(w, 220, 100)
    await press(w, 'ArrowRight')
    expect(w.find('[data-tooltip-x]').text()).toBe('3 月')
  })
})

describe('點擊', () => {
  it('框選開著時點長條、點、參考線都有反應（原本被覆蓋層擋住）', async () => {
    const w = await mountChart({ triggerLines: [{ value: 100, label: '目標' }] })
    setUnder(w.findAll('rect.stacked-bar')[0].element)
    await clickOn(overlay(w), 70, 260)
    expect(last<ChartLayerEvent>(w, 'layer-click')).toMatchObject({ data: ROWS[0], seriesKey: 'a', series: 'a' })
    setUnder(w.findAll('.line-dot')[1].element)
    await clickOn(overlay(w), 220, 100)
    expect(last<ChartLayerEvent>(w, 'layer-click')).toMatchObject({ data: ROWS[1], key: '2 月' })
    setUnder(null)
    const y = Number(w.find('line.trigger-line').attributes('y1'))
    await clickOn(overlay(w), 5, y + 2)
    expect(last<ChartLayerEvent>(w, 'layer-click').layer.type).toBe('trigger-line')
    expect(w.emitted('selection-change')).toBeUndefined()

    await clickOn(overlay(w), 5, 5)
    expect(w.emitted('layer-click'), '空白處不送').toHaveLength(3)
  })

  it('大量資料畫在 Canvas 上也點得到，框選開著關著都可以', async () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const data = Array.from({ length: 3001 }, (_, i) => ({ x: i, y: 50 }))
    const dots = { type: 'scatter', data, xValue: (d: Pt) => d.x, yValue: (d: Pt) => d.y }
    const w = await mountChart({ layers: [dots], xScaleType: 'linear', yLeftDomain: [0, 100] })
    await clickOn(overlay(w), 220, 140)
    expect(last<ChartLayerEvent>(w, 'layer-click').data).toEqual({ x: 1500, y: 50 })
    await w.setProps({ enableBrush: false } as never)
    mouse(w.find('svg').element, 'click', 440, 140)
    expect(last<ChartLayerEvent>(w, 'layer-click').data).toEqual({ x: 3000, y: 50 })
    mouse(w.find('svg').element, 'click', 440, 10)
    expect(w.emitted('layer-click')).toHaveLength(2)
  })
})
