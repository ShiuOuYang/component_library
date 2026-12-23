import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import EnterpriseHeatmap, { type HeatmapCell, type HeatmapCellLayout, type HeatmapDatum } from '@/components/library/charts/EnterpriseHeatmap.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locales/enUS'
import { clickOn, dragOn, mouse, touch } from './plotMouse'

/** 熱力圖：滑過、鍵盤、框選、選取、版面與自訂畫法（jsdom 沒有版面，clientX / clientY 就是繪圖區座標） */

const XS = ['W1', 'W2', 'W3', 'W4']
const YS = ['印刷', '貼片', '迴焊']
/** W1：10、11、12；W2：20、21、22… */
const ROWS: HeatmapDatum[] = XS.flatMap((x, i) => YS.map((y, k) => ({ x, y, value: 10 * (i + 1) + k })))
/** 繪圖區 400 × 300：每格 100 × 100，框選層開著（預設） */
const BASE = { data: ROWS, yDomain: YS, width: 420, height: 320, margin: { top: 10, right: 10, bottom: 10, left: 10 }, animationDuration: 0 }
const auto = { margin: undefined, width: 640, height: 400 }

let wrapper: VueWrapper
async function show(props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) {
  wrapper = mount(EnterpriseHeatmap, { props: { ...BASE, ...props } as never, attachTo: document.body, ...options })
  await nextTick()
  await nextTick()
  return wrapper
}
afterEach(() => {
  wrapper?.unmount()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const svg = () => wrapper.find('svg')
const overlay = () => wrapper.find('.brush-layer .overlay').element
const cell = (x: string, y: string) => wrapper.findAll('.heatmap-cell').find((c) => c.attributes('aria-label')!.startsWith(`${x}，${y}：`))!
const tip = () => (wrapper.find('[data-tooltip]').exists() ? wrapper.find('[data-tooltip]').text() : null)
const rows = () => wrapper.findAll('[data-tooltip-row]').map((r) => r.text())
const tick = (axis: string, text: string) => wrapper.findAll(`${axis} .tick text`).find((t) => t.text() === text)!
const ticks = (axis: string) => wrapper.findAll(`${axis} .tick text`).map((t) => t.text())
const box = (selector: string) => ['x', 'y', 'width', 'height'].map((k) => Number(wrapper.find(selector).attributes(k)))
const veils = () => wrapper.findAll('.hm-veil rect').map((r) => ['x', 'y', 'width', 'height'].map((k) => Number(r.attributes(k))))
const last = <T>(event: string) => wrapper.emitted(event)!.at(-1)![0] as T
/** 繪圖區的留白，從 g 的 transform 讀 */
const margins = () => {
  const [left, top] = wrapper.find('svg > g').attributes('transform')!.match(/-?[\d.]+/g)!.map(Number)
  const [w, h] = ['width', 'height'].map((k) => Number(wrapper.find('clipPath rect').attributes(k)))
  return { left, top, right: Number(svg().attributes('width')) - left - w, bottom: Number(svg().attributes('height')) - top - h }
}
async function hover(x: number, y: number, init: MouseEventInit = {}) {
  mouse(overlay(), 'mousemove', x, y, init)
  await nextTick()
}
const press = async (key: string) => {
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  ;(document.activeElement ?? document.body).dispatchEvent(e)
  await nextTick()
  return e.defaultPrevented
}
const focusOn = async (x: string, y: string) => {
  ;(cell(x, y).element as SVGElement).focus()
  await nextTick()
}

describe('滑過', () => {
  it('框選層蓋在上面照樣讀得到數值；同一格裡移動只發一次事件', async () => {
    await show()
    await hover(110, 10)
    expect(tip()).toContain('W2・印刷')
    expect(rows()).toEqual(['數值20.0'])
    await hover(195, 95)
    expect(wrapper.emitted('cell-hover')).toHaveLength(1)
    expect(wrapper.emitted('tooltip-show')).toHaveLength(1)
    await hover(205, 95)
    expect(tip()).toContain('W3・印刷')
    expect(wrapper.emitted('tooltip-hide'), '換一格不算離開').toBeUndefined()
    await svg().trigger('mouseleave')
    expect(tip()).toBeNull()
    expect(wrapper.emitted('tooltip-hide')).toHaveLength(1)
  })

  it('cell-hover、tooltip-show 帶哪一格、多少、原始資料與座標，欄位叫什麼名稱都一樣', async () => {
    const data = [{ wk: 1, st: 'A', yield: 97.5, lot: 'L-01' }]
    await show({ data, yDomain: null, xField: 'wk', yField: 'st', valueField: 'yield' })
    await hover(30, 40)
    expect(last('cell-hover')).toMatchObject({ x: '1', y: 'A', value: 97.5, data: data[0], rows: data, clientX: 30, clientY: 40 })
    expect(last('tooltip-show')).toEqual({ data: data[0], position: { pageX: 30, pageY: 40, containerX: 30, containerY: 40 } })
  })

  it('按著拖曳時不讀數；繪圖區外面沒有格子', async () => {
    await show()
    await hover(110, 10, { buttons: 1 })
    expect(tip()).toBeNull()
    await hover(110, 10)
    for (const [x, y] of [[-3, 10], [401, 10], [110, 301]]) {
      await hover(110, 10)
      await hover(x, y)
      expect(tip(), `${x},${y}`).toBeNull()
    }
  })

  it('沒有資料的格子寫「無資料」；不畫的格子指過去沒有反應', async () => {
    const data = ROWS.filter((r) => !(r.x === 'W2' && r.y === '印刷'))
    await show({ data })
    await hover(110, 10)
    expect(rows()).toEqual(['數值無資料'])
    await wrapper.setProps({ showMissingValues: false })
    await hover(10, 10)
    await hover(110, 10)
    expect(tip()).toBeNull()
  })

  it('指著的時候資料更新：數值換成新的；格子不見了就收起來', async () => {
    await show()
    await hover(110, 10)
    await wrapper.setProps({ data: ROWS.map((r) => ({ ...r, value: Number(r.value) + 0.5 })) })
    expect(rows()).toEqual(['數值20.5'])
    await wrapper.setProps({ data: [{ x: 'Z9', y: '印刷', value: 1 }] })
    await nextTick()
    expect(tip()).toBeNull()
    expect(wrapper.emitted('tooltip-hide')).toHaveLength(1)
  })

  it('圖例上標出指到的數值，超出範圍的停在兩端', async () => {
    await show({ ...auto, valueDomain: [10, 30] })
    const marker = () => wrapper.find('[data-legend-marker]')
    const y = () => Number(marker().attributes('d')!.match(/^M[-\d.]+,([-\d.]+)/)![1])
    const [, top, , height] = box('[data-legend-bar]')
    expect(marker().exists()).toBe(false)
    await cell('W2', '印刷').trigger('mousemove')
    expect(y()).toBeCloseTo(top + height / 2)
    await cell('W4', '印刷').trigger('mousemove')
    expect(y()).toBeCloseTo(top)
    await cell('W1', '印刷').trigger('mousemove')
    expect(y()).toBeCloseTo(top + height)
  })

  it('滑過、選取都不重畫整張圖', async () => {
    await show({ selectable: true })
    const before = wrapper.emitted('chart-rendered')!.length
    await hover(110, 10)
    await clickOn(overlay(), 110, 10)
    await hover(210, 10)
    expect(wrapper.emitted('chart-rendered')).toHaveLength(before)
    expect(wrapper.findAll('[data-selected-rings] rect')).toHaveLength(1)
    await wrapper.setProps({ cellBorderRadius: 0 })
    expect(wrapper.emitted('chart-rendered')).toHaveLength(before + 1)
  })
})

describe('提示框', () => {
  it('用了插槽，或自己監聽 tooltip-show，就不顯示內建的；明確給 true 一定顯示', async () => {
    await show({}, { slots: { tooltip: (p: { tooltipVisible: boolean; tooltipData: HeatmapDatum | null; position: { containerX: number } | null }) => h('i', { class: 'own' }, p.tooltipVisible ? `${p.tooltipData?.value}@${p.position?.containerX}` : `-${p.tooltipData?.value}`) } })
    await hover(110, 10)
    expect(wrapper.find('.own').text()).toBe('20@110')
    expect(tip()).toBeNull()
    await svg().trigger('mouseleave')
    expect(wrapper.find('.own').text(), '離開後保留內容，自己的提示框才能淡出').toBe('-20')
    wrapper.unmount()

    await show({ onTooltipShow: () => {} })
    await hover(110, 10)
    expect(tip()).toBeNull()
    await wrapper.setProps({ enableTooltip: true })
    expect(tip()).toContain('W2・印刷')
  })

  it('enableTooltip=false：不顯示、也不發事件，框線照樣有', async () => {
    await show({ enableTooltip: false })
    await hover(110, 10)
    await svg().trigger('mouseleave')
    expect(tip()).toBeNull()
    expect(wrapper.emitted('tooltip-show')).toBeUndefined()
    expect(wrapper.emitted('tooltip-hide')).toBeUndefined()
    await hover(110, 10)
    expect(wrapper.find('[data-active-ring]').exists()).toBe(true)
    await tick('.x-axis', 'W2').trigger('mousemove')
    expect(tip()).toBeNull()
  })

  it('數值的名稱用圖例標題，格式用 cellValueFormat，名稱用軸的格式', async () => {
    await show({ colorLegendTitle: '良率', cellValueFormat: (v: number) => `${v}%`, xAxisFormat: (v: string) => `第 ${v.slice(1)} 週` })
    await hover(110, 10)
    expect(tip()).toContain('第 2 週・印刷')
    expect(rows()).toEqual(['良率20%'])
    // 圖例不要標題時，提示框裡還是要有名稱
    await wrapper.setProps({ colorLegendTitle: '' })
    expect(rows()).toEqual(['數值20%'])
  })

  it('指到軸上的名稱：強調整欄或整列，寫出合計、平均與最大、最小在哪裡；不發事件', async () => {
    await show()
    await tick('.x-axis', 'W2').trigger('mousemove', { clientX: 150, clientY: 305 })
    expect(wrapper.find('[data-tooltip-x]').text()).toBe('W2')
    expect(rows()).toEqual(['合計63.0', '平均21.0', '最大22.0（迴焊）', '最小20.0（印刷）'])
    expect(veils()).toEqual([[0, 0, 100, 300], [200, 0, 200, 300]])
    await tick('.y-axis', '貼片').trigger('mousemove', { clientX: 5, clientY: 150 })
    expect(rows()).toEqual(['合計104.0', '平均26.0', '最大41.0（W4）', '最小11.0（W1）'])
    expect(veils()).toEqual([[0, 0, 400, 100], [0, 200, 400, 100]])
    for (const e of ['cell-hover', 'tooltip-show', 'tooltip-hide']) expect(wrapper.emitted(e), e).toBeUndefined()
    // 從名稱移到格子上
    await hover(110, 10)
    expect(veils()).toEqual([])
    expect(tip()).toContain('W2・印刷')
    await tick('.y-axis', '貼片').trigger('mousemove')
    expect(wrapper.emitted('tooltip-hide')).toHaveLength(1)
    expect(wrapper.find('[data-active-ring]').exists()).toBe(false)
  })

  it('整列都沒有資料時，指到名稱寫「無資料」', async () => {
    await show({ yDomain: [...YS, '測試'] })
    await tick('.y-axis', '測試').trigger('mousemove')
    expect(rows()).toEqual(['數值無資料'])
  })

  it('截短的名稱：沒有用內建提示框時，瀏覽器的提示寫完整的', async () => {
    const long = '錫膏印刷偏移超過規格上限（全廠統計）'
    const data = [{ x: 'W1', y: long, value: 1 }]
    const text = () => wrapper.find('.y-axis .tick text')
    await show({ ...auto, width: 360, data, yDomain: null }, { slots: { tooltip: '<i />' } })
    expect(text().find('title').text()).toBe(long)
    wrapper.unmount()

    await show({ ...auto, width: 360, data, yDomain: null, onTooltipShow: () => {} })
    expect(text().element.firstChild!.textContent).toMatch(/…$/)
    expect(text().find('title').text()).toBe(long)
    await wrapper.setProps({ enableTooltip: true, data: [...data] })
    expect(wrapper.find('.y-axis .tick title').exists()).toBe(false)
  })
})

describe('同一格有好幾列', () => {
  const data = [{ x: 'W1', y: '印刷', value: 10 }, { x: 'W1', y: '印刷', value: 30 }, { x: 'W2', y: '印刷', value: 50 }]
  const base = { data, yDomain: null, showCellValues: true }
  const values = () => wrapper.findAll('.cell-value').map((t) => t.text())

  it('預設用最後一列，提示框說明有幾筆', async () => {
    await show(base)
    expect(values()).toEqual(['30.0', '50.0'])
    await hover(10, 10)
    expect(wrapper.find('[data-tooltip-note]').text()).toBe('共 2 筆，取最後一筆')
    expect(last<{ data: HeatmapDatum; rows: HeatmapDatum[] }>('cell-hover')).toMatchObject({ data: data[1], rows: data.slice(0, 2) })
    await hover(390, 10)
    expect(wrapper.find('[data-tooltip-note]').exists(), '只有一筆不用說明').toBe(false)
  })

  it.each([['mean', '20.0', '2 筆平均'], ['sum', '40.0', '2 筆合計'], ['min', '10.0', '2 筆中最小'], ['max', '30.0', '2 筆中最大']])('aggregate=%s', async (aggregate, text, note) => {
    await show({ ...base, aggregate })
    expect(values()).toEqual([text, '50.0'])
    await hover(10, 10)
    expect(wrapper.find('[data-tooltip-note]').text()).toBe(note)
    // 沒有哪一列能代表這一格：data 是這一格，rows 是全部
    const detail = last<{ data: HeatmapCell; rows: HeatmapDatum[] }>('cell-hover')
    expect(detail.data).toMatchObject({ x: 'W1', y: '印刷', value: Number(text) })
    expect(detail.rows).toEqual(data.slice(0, 2))
    expect(last<{ data: HeatmapDatum }>('tooltip-show').data).toEqual({ x: 'W1', y: '印刷', value: Number(text) })
  })

  it('全部都沒有數值：平均、合計不說明是幾筆算出來的；取最後一筆的照樣說明', async () => {
    const blank = [{ x: 'W1', y: '印刷', value: null }, { x: 'W1', y: '印刷', value: '' }, data[2]]
    await show({ ...base, data: blank, aggregate: 'mean' })
    await hover(10, 10)
    expect(rows()).toEqual(['數值無資料'])
    expect(wrapper.find('[data-tooltip-note]').exists()).toBe(false)
    await wrapper.setProps({ aggregate: 'last' })
    expect(wrapper.find('[data-tooltip-note]').exists()).toBe(true)
  })

  it('count 是整數筆數，不看數值；不用另外說明', async () => {
    await show({ ...base, aggregate: 'count', data: [...data, { x: 'W1', y: '印刷', value: null }] })
    expect(values()).toEqual(['3', '1'])
    await hover(10, 10)
    expect(wrapper.find('[data-tooltip-note]').exists()).toBe(false)
  })
})

describe('鍵盤', () => {
  it('停到格子上就顯示提示框，方向鍵、Home、End 移動；離開就收起來', async () => {
    await show()
    await focusOn('W1', '印刷')
    expect(tip()).toContain('W1・印刷')
    expect(last<{ position: { containerX: number; containerY: number } }>('tooltip-show').position).toMatchObject({ containerX: 60, containerY: 60 })
    for (const [key, at] of [['ArrowRight', 'W2・印刷'], ['ArrowDown', 'W2・貼片'], ['End', 'W4・貼片'], ['ArrowRight', 'W4・貼片'], ['ArrowUp', 'W4・印刷'], ['Home', 'W1・印刷']]) {
      expect(await press(key), key).toBe(true)
      expect(tip(), key).toContain(at)
    }
    expect(await press('x')).toBe(false)
    expect(wrapper.emitted('cell-hover'), '鍵盤移動不是滑過').toBeUndefined()
    ;(document.activeElement as SVGElement).blur()
    await nextTick()
    expect(tip()).toBeNull()
  })

  it('用滑鼠點的格子不畫焦點框；提示框留在游標旁邊', async () => {
    await show({ enableBrush: false })
    const target = cell('W2', '貼片')
    await target.trigger('mousemove', { clientX: 120, clientY: 130 })
    const at = wrapper.find('[data-tooltip]').attributes('style')
    vi.spyOn(target.element, 'matches').mockReturnValue(false)
    await focusOn('W2', '貼片')
    expect(wrapper.find('[data-focus-ring]').exists()).toBe(false)
    expect(wrapper.find('[data-tooltip]').attributes('style')).toBe(at)
    expect(wrapper.emitted('tooltip-show')).toHaveLength(1)
  })

  it('焦點框跟著格子；縮放後格子不見、再重設回來時不會又出現', async () => {
    await show({ cellPadding: 0 })
    // jsdom 沒有分滑鼠或鍵盤：:focus-visible 由這裡決定
    vi.spyOn(cell('W4', '迴焊').element, 'matches').mockReturnValue(true)
    await focusOn('W4', '迴焊')
    expect(box('[data-focus-ring] .hm-ring')).toEqual([300, 200, 100, 100])
    await dragOn(overlay(), [10, 10], [150, 150])
    expect(wrapper.find('[data-focus-ring]').exists()).toBe(false)
    // 用方法重設：按鈕會把焦點移到格子上，本來就不會有舊的框
    ;(wrapper.vm as unknown as { resetZoom: () => void }).resetZoom()
    await nextTick()
    expect(cell('W4', '迴焊')).toBeTruthy()
    expect(wrapper.find('[data-focus-ring]').exists()).toBe(false)
  })

  it('C 選整欄、R 選整列，再按一次取消；已經選了一部分時補滿', async () => {
    await show({ selectable: true, selected: [{ x: 'W2', y: '貼片' }] })
    await focusOn('W2', '印刷')
    expect(await press('c')).toBe(true)
    expect(last<unknown[]>('update:selected')).toEqual([{ x: 'W2', y: '印刷' }, { x: 'W2', y: '貼片' }, { x: 'W2', y: '迴焊' }])
    await press('R')
    expect(last<unknown[]>('update:selected')).toHaveLength(6)
    await press('C')
    expect(last<{ x: string }[]>('update:selected').map((c) => c.x)).toEqual(['W1', 'W3', 'W4'])
    await wrapper.setProps({ selectable: false })
    expect(await press('c')).toBe(false)
  })

  it('Enter、空白鍵和點擊一樣：發 cell-click 並選取', async () => {
    await show({ selectable: true })
    await focusOn('W3', '貼片')
    await press('Enter')
    expect(last<{ event: Event }>('cell-click')).toMatchObject({ x: 'W3', y: '貼片', value: 31, data: ROWS[7] })
    expect(last<{ event: Event }>('cell-click').event).toBeInstanceOf(KeyboardEvent)
    expect(last('update:selected')).toEqual([{ x: 'W3', y: '貼片' }])
    await press(' ')
    expect(last('update:selected')).toEqual([])
  })

  it('Esc 依序收提示框、清除選取、重設縮放，都沒有時放行', async () => {
    await show({ selectable: true })
    await dragOn(overlay(), [10, 10], [150, 150])
    await focusOn('W1', '印刷')
    await press('Enter')
    expect(await press('Escape')).toBe(true)
    expect(tip()).toBeNull()
    expect(wrapper.find('[data-heatmap-selection]').exists()).toBe(true)
    expect(await press('Escape')).toBe(true)
    expect(wrapper.find('[data-heatmap-selection]').exists()).toBe(false)
    expect(wrapper.emitted('zoom-reset')).toBeUndefined()
    expect(await press('Escape')).toBe(true)
    expect(wrapper.emitted('zoom-reset')).toHaveLength(1)
    expect(await press('Escape')).toBe(false)
  })

  it('用鍵盤按清除、重設：焦點回到格子，不會掉到頁面開頭；用滑鼠按就不跳', async () => {
    await show({ selectable: true, selected: [{ x: 'W2', y: '印刷' }] })
    const push = async (selector: string, detail: number) => {
      const button = wrapper.find<HTMLButtonElement>(selector).element
      if (!detail) button.focus()
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }))
      await nextTick()
      await nextTick()
    }
    await push('[data-clear-selection]', 0)
    expect(document.activeElement!.getAttribute('aria-label')).toBe('W1，印刷：10.0')
    ;(document.activeElement as SVGElement).blur()
    await dragOn(overlay(), [110, 10], [250, 150])
    await push('[data-reset-zoom]', 0)
    expect(document.activeElement!.classList.contains('heatmap-cell')).toBe(true)
    ;(document.activeElement as SVGElement).blur()
    await dragOn(overlay(), [110, 10], [250, 150])
    await push('[data-reset-zoom]', 1)
    expect(document.activeElement).toBe(document.body)
  })

  it('右上角的按鈕失去焦點時，滑鼠指著的格子照樣顯示', async () => {
    await show({ selectable: true, selected: [{ x: 'W2', y: '印刷' }] })
    const button = wrapper.find<HTMLButtonElement>('[data-clear-selection]').element
    button.focus()
    await hover(110, 10)
    button.blur()
    await nextTick()
    expect(tip()).toContain('W2・印刷')
  })

  it('svg 自己不掛焦點事件：不然 Chrome 會讓整張 svg 取得焦點，點一下就多一圈外框', async () => {
    const add = vi.spyOn(SVGElement.prototype, 'addEventListener')
    await show()
    const types = add.mock.calls.filter((_c, i) => add.mock.contexts[i] === svg().element).map(([type]) => type)
    expect(types).toContain('mousemove')
    expect(types.filter((t) => t.startsWith('focus') || t === 'blur')).toEqual([])
  })
})

describe('框選縮放', () => {
  it('框到的類別留下來；只往一個方向拖時，另一個方向不變', async () => {
    await show()
    await dragOn(overlay(), [110, 50], [250, 50]) // 剛好水平：D3 當作沒有框到
    expect(last('selection-change')).toEqual({ xDomain: ['W2', 'W3'], yDomain: YS })
    expect(ticks('.x-axis')).toEqual(['W2', 'W3'])
    // 放大後每欄 200 寬
    await dragOn(overlay(), [10, 120], [13, 180])
    expect(last('selection-change')).toEqual({ xDomain: ['W2', 'W3'], yDomain: ['貼片'] })
    expect(wrapper.emitted('cell-click')).toBeUndefined()
  })

  it('手抖拖了幾 px 當作點一下；框到全部等於沒有縮放', async () => {
    await show()
    await dragOn(overlay(), [110, 50], [114, 53])
    expect(last<{ x: string }>('cell-click')).toMatchObject({ x: 'W2', y: '印刷' })
    await dragOn(overlay(), [1, 1], [399, 299])
    expect(wrapper.emitted('selection-change')).toBeUndefined()
    expect(wrapper.find('[data-reset-zoom]').exists()).toBe(false)
  })

  it('縮放後顏色不變，前後才能比較；選取的格子跟著移動', async () => {
    await show({ selectable: true, selected: [{ x: 'W2', y: '貼片' }], cellPadding: 0 })
    const fill = () => (cell('W2', '貼片').element as SVGElement).style.fill
    const before = fill()
    await dragOn(overlay(), [110, 110], [250, 250])
    expect(fill()).toBe(before)
    expect(box('[data-selected-rings] rect')).toEqual([0, 0, 200, 150])
  })

  it('資料換掉、框到的類別一個都不剩時畫全部，不是空的圖', async () => {
    await show({ yDomain: null })
    await dragOn(overlay(), [110, 10], [150, 290])
    expect(ticks('.x-axis')).toEqual(['W2'])
    await wrapper.setProps({ data: [{ x: 'Z1', y: '印刷', value: 1 }, { x: 'Z2', y: '印刷', value: 2 }] })
    expect(ticks('.x-axis')).toEqual(['Z1', 'Z2'])
    expect(wrapper.find('[data-reset-zoom]').exists()).toBe(false)
  })

  it('resetZoom：有縮放才發 zoom-reset', async () => {
    await show()
    const vm = wrapper.vm as unknown as { resetZoom: () => void }
    vm.resetZoom()
    expect(wrapper.emitted('zoom-reset')).toBeUndefined()
    await dragOn(overlay(), [110, 10], [150, 290])
    vm.resetZoom()
    await nextTick()
    expect(wrapper.emitted('zoom-reset')).toHaveLength(1)
    expect(ticks('.x-axis')).toEqual(XS)
  })

  it('手指上下滑是捲動頁面，不會縮放、也不算點一下；點一下照樣選取', async () => {
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, value: 1 })
    try {
      await show({ selectable: true })
      expect(wrapper.find<SVGGElement>('.brush-layer').element.style.touchAction).toBe('var(--chart-pan, pan-y)')
      touch(overlay(), 'touchstart', [[150, 50]])
      expect(touch(overlay(), 'touchmove', [[152, 200]]).defaultPrevented).toBe(false)
      touch(overlay(), 'touchend', [], [[152, 200]])
      expect(wrapper.emitted('cell-click')).toBeUndefined()
      expect(wrapper.emitted('selection-change')).toBeUndefined()
      touch(overlay(), 'touchstart', [[150, 50]])
      touch(overlay(), 'touchend', [], [[150, 50]])
      expect(last<unknown>('update:selected')).toEqual([{ x: 'W2', y: '印刷' }])
      touch(overlay(), 'touchstart', [[110, 50]])
      touch(overlay(), 'touchmove', [[250, 60]])
      touch(overlay(), 'touchend', [], [[250, 60]])
      expect(last<{ xDomain: string[] }>('selection-change').xDomain).toEqual(['W2', 'W3'])
    } finally {
      Reflect.deleteProperty(navigator, 'maxTouchPoints')
    }
  })
})

describe('選取', () => {
  it('點軸上的名稱選整欄、整列，全部都選了才是取消；不能選取時沒有反應', async () => {
    await show({ selectable: true, selected: [{ x: 'W1', y: '印刷' }] })
    await tick('.y-axis', '印刷').trigger('click')
    expect(last<{ x: string }[]>('update:selected').map((c) => c.x)).toEqual(XS)
    expect(wrapper.emitted('cell-click')).toBeUndefined()
    await tick('.y-axis', '印刷').trigger('click')
    expect(last('update:selected')).toEqual([])
    await wrapper.setProps({ selectable: false, selected: [] })
    const count = wrapper.emitted('update:selected')!.length
    await tick('.x-axis', 'W2').trigger('click')
    expect(wrapper.emitted('update:selected')).toHaveLength(count)
  })

  it('圖窄的時候統計只留合計、平均，滑過看得到完整的', async () => {
    await show({ ...auto, selectable: true, selected: [{ x: 'W1', y: '印刷' }, { x: 'W2', y: '印刷' }] })
    const stats = () => wrapper.find('[data-selection-stats]')
    expect(stats().text()).toBe('合計 30.0・平均 15.0・最小 10.0・最大 20.0')
    expect(stats().attributes('title')).toBeUndefined()
    await wrapper.setProps({ width: 340 })
    expect(stats().text()).toBe('合計 30.0・平均 15.0')
    expect(stats().attributes('title')).toBe('合計 30.0・平均 15.0・最小 10.0・最大 20.0')
  })

  it('標題讓開選取統計：寬的圖讓到左邊，窄的圖排成兩行', async () => {
    const selected = [{ x: 'W1', y: '印刷' }]
    await show({ ...auto, title: '各站每週良率統計', selectable: true })
    const anchor = () => wrapper.find('.chart-title').attributes('text-anchor')
    const top = () => wrapper.find<HTMLElement>('[data-corner]').element.style.top
    expect(anchor()).toBe('middle')
    await wrapper.setProps({ selected })
    expect([anchor(), top()]).toEqual(['start', '8px'])
    await wrapper.setProps({ width: 340 })
    expect([anchor(), top()]).toEqual(['middle', '29px'])
  })

  it('傳進來的 selected 是數字也對得上；selectable=false 時不顯示', async () => {
    const sel = ref([{ x: 1, y: 2 }])
    await show({ data: [{ x: 1, y: 2, value: 5 }], yDomain: null, selectable: true, selected: sel.value })
    expect(wrapper.findAll('[data-selected-rings] rect')).toHaveLength(1)
    expect(wrapper.find('.heatmap-cell').attributes('aria-pressed')).toBe('true')
    await wrapper.setProps({ selectable: false })
    expect(wrapper.findAll('[data-selected-rings] rect')).toHaveLength(0)
    expect(wrapper.find('.heatmap-cell').attributes('aria-pressed')).toBeUndefined()
    expect(wrapper.find('[data-heatmap-selection]').exists()).toBe(false)
  })
})

describe('留白與圖例', () => {
  it('上方看有沒有標題、按鈕會不會出現；只給一邊時其他照舊自動', async () => {
    await show(auto)
    expect(margins().top).toBe(40)
    await wrapper.setProps({ enableBrush: false })
    expect(margins().top).toBe(16)
    await wrapper.setProps({ title: '良率' })
    expect(margins().top).toBe(60)
    const { left, right } = margins()
    await wrapper.setProps({ margin: { top: 12, bottom: 50 } })
    expect(margins()).toEqual({ top: 12, bottom: 50, left, right })
  })

  it('左邊依 Y 標籤與軸標題，太長的截短，縮放前後不變；沒有圖例時右邊變窄', async () => {
    await show(auto)
    const before = margins()
    await wrapper.setProps({ yAxisLabel: '工作站' })
    expect(margins().left).toBe(before.left + 20)
    await wrapper.setProps({ yAxisLabel: '', showColorLegend: false })
    expect(margins().left).toBe(before.left)
    expect(margins().right).toBe(16)
    const long = '錫膏印刷偏移超過規格上限（全廠統計）'
    await wrapper.setProps({ data: [...ROWS, { x: 'W1', y: long, value: 1 }], yDomain: [long, ...YS] })
    expect(margins().left).toBeLessThanOrEqual(640 * 0.3 + 14)
    const left = margins().left
    await dragOn(overlay(), [10, 150], [200, 250])
    expect(ticks('.y-axis')).not.toContain(long)
    expect(margins().left).toBe(left)
  })

  it('圖例：寬的圖在右邊；窄又夠高就放下面；很矮、或自己給了右邊的留白時留在右邊', async () => {
    const vertical = () => {
      const [, , w, h] = box('[data-legend-bar]')
      return h > w
    }
    await show(auto)
    expect(vertical()).toBe(true)
    await wrapper.setProps({ width: 360 })
    expect(vertical()).toBe(false)
    await wrapper.setProps({ height: 200 })
    expect(vertical()).toBe(true)
    await wrapper.setProps({ height: 400, margin: { right: 90 } })
    expect(vertical()).toBe(true)
    await wrapper.setProps({ margin: undefined, colorLegendPosition: 'right' })
    expect(vertical()).toBe(true)
    await wrapper.setProps({ width: 640, colorLegendPosition: 'bottom' })
    expect(vertical()).toBe(false)
  })

  it('右邊的圖例大的在上面；刻度用 colorLegendFormat，標題預設依語系', async () => {
    await show({ ...auto, colorLegendFormat: (v: number) => `${v}%` })
    const at = wrapper.findAll('[data-legend-tick]').map((t) => ({ y: Number(t.attributes('transform')!.match(/,\s*([\d.]+)/)![1]), text: t.text() }))
    expect(at.length).toBeGreaterThan(2)
    expect(at.every((t) => /^\d+%$/.test(t.text))).toBe(true)
    const byValue = [...at].sort((a, b) => parseInt(a.text) - parseInt(b.text))
    expect(byValue.map((t) => t.y)).toEqual([...byValue.map((t) => t.y)].sort((a, b) => b - a))
    expect(wrapper.find('linearGradient').attributes()).toMatchObject({ y1: '1', y2: '0' })
    expect(wrapper.find('[data-legend-title]').text()).toBe('數值')
    await wrapper.setProps({ colorLegendTitle: '' })
    expect(wrapper.find('[data-legend-title]').exists()).toBe(false)
  })

  it('X 標籤放得下就放平，放不下轉 45 度；圖例在下面時不蓋到標籤與軸標題', async () => {
    await show({ ...auto, xAxisLabel: '週次', colorLegendPosition: 'bottom' })
    const angle = () => wrapper.find('.x-axis .tick text').attributes('transform')
    expect(angle()).toBe('rotate(0)')
    const titleY = () => Number(wrapper.find('[data-axis-title="x"]').attributes('y'))
    expect(box('[data-legend-bar]')[1]).toBeGreaterThan(titleY() + 4)
    await wrapper.setProps({ xAxisFormat: (v: string) => `2026 年第 ${v.slice(1)} 週第一產線累計統計` })
    expect(angle()).toBe('rotate(-45)')
    expect(box('[data-legend-bar]')[1]).toBeGreaterThan(titleY() + 4)
    await wrapper.setProps({ xAxisAngle: 0 })
    expect(angle()).toBe('rotate(0)')
  })

  it('給的下方留白只差一點時，X 標籤整個照寫；差很多才截短', async () => {
    const name = '第一產線累計統計'
    const data = [{ x: name, y: 'A', value: 1 }, { x: `${name}二`, y: 'A', value: 2 }]
    await show({ ...auto, width: 200, height: 400, data, yDomain: null, showColorLegend: false, xAxisAngle: -90 })
    const full = [name, `${name}二`]
    expect(ticks('.x-axis')).toEqual(full)
    const { bottom } = margins()
    await wrapper.setProps({ margin: { bottom: bottom - 12 } })
    expect(ticks('.x-axis')).toEqual(full)
    await wrapper.setProps({ margin: { bottom: bottom - 40 } })
    // 前面都一樣，留後面才分得出來
    expect(ticks('.x-axis')[1]).toMatch(/^….+二$/)
  })

  it('列很多時隔幾列標一個名稱', async () => {
    const data = Array.from({ length: 60 }, (_, i) => ({ x: 'A', y: `T${i + 1}`, value: i }))
    await show({ ...auto, data, yDomain: null })
    const shown = ticks('.y-axis')
    expect(shown.length).toBeLessThan(30)
    expect(shown.slice(0, 2)).toEqual(['T1', 'T4'])
  })
})

describe('格子的樣子', () => {
  it('名稱裡的數字照大小排，不是 W1、W10、W2', async () => {
    const data = [10, 2, 1].map((n) => ({ x: `W${n}`, y: 'A', value: n }))
    await show({ data, yDomain: null })
    expect(ticks('.x-axis')).toEqual(['W1', 'W2', 'W10'])
  })

  it('格子很小時間距、邊框跟著縮小，不會整格被邊框蓋掉', async () => {
    const data = Array.from({ length: 100 }, (_, i) => ({ x: i, y: 'A', value: i }))
    await show({ data, yDomain: null, cellPadding: 2, cellBorderWidth: 1 })
    const style = (wrapper.find('.heatmap-cell').element as SVGElement).style
    // 每格 4px：縮成三分之一
    expect(box('.heatmap-cell')[2]).toBeCloseTo(4 - 2 / 3)
    expect(Number(style.strokeWidth)).toBeCloseTo(1 / 3)
    await wrapper.setProps({ data: data.slice(0, 4) })
    expect(box('.heatmap-cell')[2]).toBe(98)
    expect(style.strokeWidth).toBe('1')
  })

  it('格子貼著格子時對齊像素，中間才沒有細白線；有間距或圓角時不用', async () => {
    await show({ cellPadding: 0, cellBorderRadius: 0, cellBorderWidth: 0 })
    const mode = () => wrapper.find('.heatmap-cell').attributes('shape-rendering')
    expect(mode()).toBe('crispEdges')
    await wrapper.setProps({ cellPadding: 2 })
    expect(mode()).toBeUndefined()
    await wrapper.setProps({ cellPadding: 0, cellBorderRadius: 3 })
    expect(mode()).toBeUndefined()
  })

  it('數值的字依格子大小，最長的也放得下；太小就不寫', async () => {
    await show({ showCellValues: true })
    const size = () => parseFloat((wrapper.find('.cell-value').element as SVGElement).style.fontSize)
    expect(size()).toBe(16)
    await wrapper.setProps({ cellValueFormat: (v: number) => `${v.toFixed(3)} 百萬元` })
    expect(size()).toBeLessThan(16)
    expect(size()).toBeGreaterThanOrEqual(8)
    await wrapper.setProps({ width: 140 })
    expect(wrapper.findAll('.cell-value')).toHaveLength(0)
  })

  it('沒有資料：寫一句話，不畫座標軸與圖例；emptyText 可以換掉或不寫', async () => {
    await show({ ...auto, data: [], yDomain: null, valueDomain: [0, 100], xAxisLabel: '週次', selectable: true })
    expect(wrapper.find('[data-empty]').text()).toBe('沒有資料')
    expect(wrapper.findAll('.x-axis *, .y-axis *'), '連軸線都不畫').toHaveLength(0)
    expect(wrapper.find('.color-legend').exists()).toBe(false)
    expect(wrapper.find('.brush-layer').exists()).toBe(false)
    expect(wrapper.find('[data-axis-title]').exists()).toBe(false)
    expect(svg().attributes('aria-label')).toContain('沒有資料')
    await wrapper.setProps({ emptyText: '今天還沒有量測' })
    expect(wrapper.find('[data-empty]').text()).toBe('今天還沒有量測')
    await wrapper.setProps({ emptyText: '' })
    expect(wrapper.find('[data-empty]').exists()).toBe(false)
    await wrapper.setProps({ data: ROWS })
    expect(ticks('.x-axis')).toEqual(XS)
    expect(wrapper.find('.color-legend').exists()).toBe(true)
    await wrapper.setProps({ data: [] })
    expect(wrapper.findAll('.x-axis *, .y-axis *')).toHaveLength(0)
  })

  it('超過 1500 格時不跑動畫：同時動上千個元素會卡', async () => {
    const grid = (n: number) => Array.from({ length: n * n }, (_, i) => ({ x: i % n, y: Math.floor(i / n), value: i }))
    const opacity = () => (wrapper.find('.heatmap-cell').element as SVGElement).style.opacity
    await show({ data: grid(40), yDomain: null, animationDuration: 400 })
    expect(opacity()).toBe('1')
    wrapper.unmount()
    await show({ data: grid(10), yDomain: null, animationDuration: 400 })
    expect(Number(opacity())).toBeLessThan(1)
  })

  it('改大小時直接到位，不跑動畫；改資料才有', async () => {
    await show({ animationDuration: 400 })
    await new Promise((r) => setTimeout(r, 450))
    await wrapper.setProps({ width: 820 })
    expect(Number(cell('W2', '印刷').attributes('width'))).toBe(198)
    await wrapper.setProps({ xDomain: ['W1', 'W2'] })
    expect(Number(cell('W2', '印刷').attributes('width')), '還在動').toBeLessThan(398)
  })
})

describe('自訂畫法', () => {
  type Draw = (selection: never, data: HeatmapCell[], color: (v: number) => string, layout: HeatmapCellLayout) => void
  const dots: Draw = (selection, _data, color, at) => {
    ;(selection as import('d3').Selection<import('d3').BaseType, HeatmapCell, SVGGElement, unknown>)
      .join('circle')
      .attr('class', 'heatmap-cell')
      .attr('cx', (c) => at.x(c) + at.width / 2)
      .attr('cy', (c) => at.y(c) + at.height / 2)
      .attr('r', at.height / 4)
      .style('fill', (c) => (c.value === null ? 'none' : color(c.value)))
  }

  it('第四個參數是每一格的位置與大小；滑過、點擊、鍵盤、選取都照樣可以用', async () => {
    await show({ cellPadding: 4, selectable: true, customRenderers: { cell: dots } })
    const dot = cell('W2', '貼片')
    expect(dot.element.tagName).toBe('circle')
    expect(['cx', 'cy', 'r'].map((k) => Number(dot.attributes(k)))).toEqual([150, 150, 24])
    expect(dot.attributes('role')).toBe('button')
    await hover(105, 105) // 圓形外面，還是這一格
    expect(tip()).toContain('W2・貼片')
    await clickOn(overlay(), 105, 105)
    expect(dot.attributes('aria-pressed')).toBe('true')
    await focusOn('W2', '貼片')
    await press('ArrowRight')
    expect(document.activeElement).toBe(cell('W3', '貼片').element)
  })

  it('換成另一種畫法時，前一種畫的圖形不留下來', async () => {
    await show({ customRenderers: { cell: dots } })
    expect(wrapper.findAll('.cell-layer circle')).toHaveLength(12)
    await wrapper.setProps({ customRenderers: {} })
    expect(wrapper.findAll('.cell-layer circle')).toHaveLength(0)
    expect(wrapper.findAll('.cell-layer rect')).toHaveLength(12)
    await wrapper.setProps({ customRenderers: { cell: dots } })
    expect(wrapper.findAll('.cell-layer rect')).toHaveLength(0)
  })
})

it('英文介面：提示框、朗讀與統計都是英文', async () => {
  wrapper = mount(ChptConfigProvider, {
    props: { locale: enUS },
    slots: { default: () => h(EnterpriseHeatmap, { ...BASE, ...auto, selectable: true, selected: [{ x: 'W1', y: '印刷' }] } as never) },
    attachTo: document.body,
  })
  await nextTick()
  await nextTick()
  expect(wrapper.find('.heatmap-cell').attributes('aria-label')).toBe('W1, 印刷: 10.0')
  expect(wrapper.find('[data-heatmap-selection]').text()).toBe('1 cell selectedSum 10.0 · Mean 10.0 · Min 10.0 · Max 10.0Clear selection')
  await wrapper.find('.heatmap-cell').trigger('mousemove')
  expect(tip()).toBe('W1 · 印刷Value10.0')
})
