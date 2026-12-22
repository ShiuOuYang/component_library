import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import EnterprisePareto from '@/components/library/charts/EnterprisePareto.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locales/enUS'
import type { ChartDatum } from '@/components/library/charts/types/chart.types'

/** 柏拉圖：滑過、鍵盤、提示框、留白與重畫（jsdom 沒有版面，clientX / clientY 就是繪圖區座標） */

const ROWS: ChartDatum[] = [['刮傷', 50], ['異色', 30], ['氣泡', 15], ['偏移', 5]].map(([category, value]) => ({ category, value }))
/** 繪圖區 400 × 300：4 欄，每欄 400 / 4.2 寬 */
const BASE = { data: ROWS, width: 420, height: 320, margin: { top: 10, right: 10, bottom: 10, left: 10 }, animationDuration: 0, enableThresholdFilter: false }

let wrapper: VueWrapper
async function show(props: Record<string, unknown> = {}, options: Record<string, unknown> = {}) {
  wrapper = mount(EnterprisePareto, { props: { ...BASE, ...props } as never, attachTo: document.body, ...options })
  await nextTick()
  await nextTick()
  return wrapper
}
afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const bar = (category: string) => wrapper.find(`.pareto-bar[data-category="${category}"]`)
const tip = () => (wrapper.find('[data-tooltip]').exists() ? wrapper.find('[data-tooltip]').text() : null)
const num = (selector: string, attr: string) => Number(wrapper.find(selector).attributes(attr))
const ticks = (axis: string) => wrapper.findAll(`${axis} .tick text`).map((t) => t.text())
/** 繪圖區的留白，從 g 的 transform 讀 */
const margins = () => {
  const [left, top] = wrapper.find('svg > g').attributes('transform')!.match(/-?[\d.]+/g)!.map(Number)
  return { left, top, right: Number(wrapper.find('svg').attributes('width')) - left - num('.pareto-hit', 'width'), bottom: Number(wrapper.find('svg').attributes('height')) - top - num('.pareto-hit', 'height') }
}
async function hover(x: number, y: number) {
  await wrapper.find('svg').trigger('mousemove', { clientX: x, clientY: y })
}

describe('滑過', () => {
  it('整欄都可以指：很矮的長條不用對準；移到圖外就收起來', async () => {
    await show()
    // 最後一根只有 5，長條上方的空白處也算
    await hover(360, 20)
    expect(tip()).toContain('偏移')
    expect(tip()).toContain('5 （佔 5.0%）')
    expect(tip()).toContain('100.0%')
    expect(wrapper.find('[data-active-column]').exists()).toBe(true)
    expect(bar('偏移').attributes('data-active')).toBe('')
    await hover(360, 305)
    expect(tip()).toBeNull()
    expect(wrapper.emitted('tooltip-hide')).toHaveLength(1)
  })

  it('同一欄裡移動只發一次事件，提示框跟著游標', async () => {
    await show()
    await hover(30, 20)
    const at = wrapper.find('[data-tooltip]').attributes('style')
    await hover(40, 60)
    expect(wrapper.emitted('bar-hover')).toHaveLength(1)
    expect(wrapper.emitted('tooltip-show')).toHaveLength(1)
    expect(wrapper.find('[data-tooltip]').attributes('style')).not.toBe(at)
    await hover(140, 60)
    expect((wrapper.emitted('bar-hover')![1][0] as { data: ChartDatum }).data.category).toBe('異色')
    expect(wrapper.emitted('tooltip-hide'), '換一欄不算離開').toBeUndefined()
  })

  it('滑到 X 標籤也算那一欄', async () => {
    await show()
    await wrapper.findAll('.x-axis .tick text')[2].trigger('mousemove', { clientX: 0, clientY: 310 })
    expect(tip()).toContain('氣泡')
  })

  it('累積點拉一條線到右軸；沒有累積線就不拉', async () => {
    await show()
    await hover(30, 20)
    expect(num('[data-guide]', 'x2')).toBe(400)
    expect(num('[data-guide]', 'y1')).toBeCloseTo(150)
    expect(num('[data-active-point]', 'cx')).toBeCloseTo(num('[data-guide]', 'x1'))
    await wrapper.setProps({ showCumulativeLine: false })
    expect(wrapper.find('[data-guide]').exists()).toBe(false)
    expect(tip()).not.toContain('累積')
  })

  it('「其他」列出併進去的項目，最多 5 項', async () => {
    const data = [{ category: 'A', value: 200 }, ...Array.from({ length: 7 }, (_, i) => ({ category: `B${i}`, value: 7 - i }))]
    await show({ data, enableThresholdFilter: true })
    await hover(300, 20)
    const members = wrapper.find('[data-tooltip-members]').text()
    expect(members).toContain('B0')
    expect(members).toContain('B4')
    expect(members).not.toContain('B5')
    expect(wrapper.find('[data-tooltip-more]').text()).toBe('還有 2 項')
  })

  it('指著的時候資料更新：提示框換成新的；類別不見了就收起來', async () => {
    await show()
    await hover(30, 20)
    await wrapper.setProps({ data: [{ category: '刮傷', value: 70 }, { category: '異色', value: 30 }] })
    expect(tip()).toContain('70 （佔 70.0%）')
    await wrapper.setProps({ data: [{ category: '短路', value: 70 }] })
    await nextTick()
    expect(tip()).toBeNull()
    expect(wrapper.emitted('tooltip-hide')).toHaveLength(1)
  })

  it('用了插槽，或自己監聽 tooltip-show，就不顯示內建的；明確給 true 一定顯示', async () => {
    await show({}, { slots: { tooltip: (p: { tooltipVisible: boolean; tooltipData: ChartDatum | null; position: { containerX: number } | null }) => h('i', { class: 'own' }, p.tooltipVisible ? `${p.tooltipData?.category}@${p.position?.containerX}` : '-') } })
    await hover(30, 20)
    expect(wrapper.find('.own').text()).toBe('刮傷@30')
    expect(tip()).toBeNull()
    wrapper.unmount()

    await show({ onTooltipShow: () => {} })
    await hover(30, 20)
    expect(tip()).toBeNull()
    await wrapper.setProps({ enableTooltip: true })
    expect(tip()).toContain('刮傷')
  })
})

describe('鍵盤', () => {
  const press = async (key: string) => {
    const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    ;(document.activeElement ?? document.body).dispatchEvent(e)
    await nextTick()
    return e.defaultPrevented
  }
  const focused = () => document.activeElement?.getAttribute('data-category')

  it('整張圖一個 Tab 停駐點，方向鍵逐欄、Home、End 到頭尾，停下來就顯示提示框', async () => {
    await show()
    expect(wrapper.findAll('.pareto-bar[tabindex="0"]')).toHaveLength(1)
    ;(bar('刮傷').element as SVGElement).focus()
    await nextTick()
    expect(tip()).toContain('刮傷')
    const shown = wrapper.emitted('tooltip-show')![0][0] as { position: { containerX: number; containerY: number } }
    // 留白 10 + 長條中心、頂端
    expect(shown.position.containerX).toBeCloseTo(10 + num('.pareto-bar', 'x') + num('.pareto-bar', 'width') / 2)
    expect(shown.position.containerY).toBeCloseTo(10 + num('.pareto-bar', 'y'))
    for (const [key, at] of [['ArrowLeft', '刮傷'], ['ArrowRight', '異色'], ['ArrowDown', '氣泡'], ['ArrowUp', '異色'], ['End', '偏移'], ['ArrowRight', '偏移'], ['Home', '刮傷']]) {
      expect(await press(key)).toBe(true)
      expect(focused(), key).toBe(at)
      expect(tip()).toContain(at)
    }
    expect(await press('a')).toBe(false)
    expect(wrapper.findAll('.pareto-bar[tabindex="0"]')).toHaveLength(1)
    // 離開圖表就收起來；下次 Tab 回到剛才那一根
    await press('ArrowRight')
    ;(document.activeElement as SVGElement).blur()
    await nextTick()
    expect(tip()).toBeNull()
    expect(bar('異色').attributes('tabindex')).toBe('0')
  })

  it('Enter、空白鍵和點擊一樣：發 bar-click 並選取', async () => {
    await show()
    ;(bar('刮傷').element as SVGElement).focus()
    await press('Enter')
    const { event, data } = wrapper.emitted('bar-click')![0][0] as { event: Event; data: ChartDatum }
    expect(event).toBeInstanceOf(KeyboardEvent)
    expect(data.category).toBe('刮傷')
    expect(wrapper.emitted('update:selected')).toEqual([[['刮傷']]])
    await press(' ')
    expect(wrapper.emitted('update:selected')![1]).toEqual([[]])
  })

  it('Esc 先收提示框，再清除選取，都沒有時放行', async () => {
    await show()
    ;(bar('刮傷').element as SVGElement).focus()
    await press('Enter')
    expect(tip()).not.toBeNull()
    expect(await press('Escape')).toBe(true)
    expect(tip()).toBeNull()
    expect(wrapper.find('[data-selection-summary]').exists()).toBe(true)
    expect(await press('Escape')).toBe(true)
    expect(wrapper.find('[data-selection-summary]').exists()).toBe(false)
    expect(await press('Escape')).toBe(false)
  })

  it('用鍵盤按清除鈕：焦點回到長條，不會掉到頁面開頭；用滑鼠按就不跳出提示框', async () => {
    await show({ selected: ['異色'] })
    /** 瀏覽器用 detail 區分：鍵盤按的是 0，滑鼠是點擊次數 */
    const clear = async (detail: number) => {
      const button = wrapper.find<HTMLButtonElement>('[data-clear-selection]').element
      if (!detail) button.focus()
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }))
      await nextTick()
      await nextTick()
    }
    await clear(0)
    expect(focused()).toBe('刮傷')
    ;(document.activeElement as SVGElement).blur()
    await bar('刮傷').trigger('click')
    await clear(1)
    expect(focused()).toBeFalsy()
    expect(tip()).toBeNull()
  })

  it('清除鈕失去焦點時，滑鼠指著的那一欄照樣顯示', async () => {
    await show({ selected: ['異色'] })
    const button = wrapper.find<HTMLButtonElement>('[data-clear-selection]').element
    button.focus()
    await hover(30, 20)
    button.blur()
    await nextTick()
    expect(tip()).toContain('刮傷')
  })

  it('滑鼠點長條時焦點也會過去：提示框留在游標旁邊，不跳走', async () => {
    await show()
    await bar('異色').trigger('mousemove', { clientX: 120, clientY: 250 })
    const at = wrapper.find('[data-tooltip]').attributes('style')
    ;(bar('異色').element as SVGElement).focus()
    await nextTick()
    expect(wrapper.find('[data-tooltip]').attributes('style')).toBe(at)
    expect(wrapper.emitted('tooltip-show')).toHaveLength(1)
  })
})

describe('留白', () => {
  const auto = { margin: undefined, width: 600, height: 400 }

  it('上方看有沒有標題；不能選取、沒有標題時最小', async () => {
    await show(auto)
    expect(margins().top).toBe(40)
    await wrapper.setProps({ title: '缺陷' })
    expect(margins().top).toBe(60)
    await wrapper.setProps({ title: '', selectable: false })
    expect(margins().top).toBe(24)
  })

  it('左右依刻度文字與軸標題；數字變長就加寬，沒有軸標題就變窄', async () => {
    await show(auto)
    const before = margins()
    await wrapper.setProps({ data: ROWS.map((r) => ({ ...r, value: Number(r.value) * 100000 })) })
    expect(margins().left).toBeGreaterThan(before.left + 20)
    await wrapper.setProps({ data: ROWS, yAxisLeftLabel: '', yAxisRightLabel: '' })
    expect(margins().left).toBe(before.left - 20)
    expect(margins().right).toBe(before.right - 20)
    expect(wrapper.findAll('[data-axis-title]')).toHaveLength(0)
  })

  it('下方依 X 標籤的角度與軸標題；只給其中一邊時其他照舊自動', async () => {
    await show(auto)
    const flat = margins().bottom
    await wrapper.setProps({ xAxisLabel: '缺陷類型' })
    expect(margins().bottom).toBe(flat + 20)
    await wrapper.setProps({ xAxisLabel: '', xAxisAngle: -90, data: [{ category: '錫膏印刷偏移超過規格', value: 1 }, ...ROWS] })
    expect(margins().bottom).toBeGreaterThan(100)
    const { left } = margins()
    await wrapper.setProps({ margin: { bottom: 33 } })
    expect(margins()).toMatchObject({ bottom: 33, left, top: 40 })
  })

  it('X 標籤放得下就放平，放不下轉 45 度；角度改回 0 時還原', async () => {
    await show(auto)
    const text = () => wrapper.find('.x-axis .tick text')
    expect(text().attributes('transform')).toBe('rotate(0)')
    await wrapper.setProps({ width: 260, data: ROWS.map((r) => ({ ...r, category: `${r.category}超過規格` })) })
    expect(text().attributes('transform')).toBe('rotate(-45)')
    expect((text().element as SVGElement).style.textAnchor).toBe('end')
    await wrapper.setProps({ xAxisAngle: 0 })
    expect(text().attributes('transform')).toBe('rotate(0)')
    expect((text().element as SVGElement).style.textAnchor).toBe('middle')
  })

  it('給的留白放不下時：內建的軸標題不畫，自己給的照畫', async () => {
    await show({ margin: { left: 30 }, width: 600 })
    expect(wrapper.find('[data-axis-title="left"]').exists()).toBe(false)
    expect(wrapper.find('[data-axis-title="right"]').exists()).toBe(true)
    await wrapper.setProps({ yAxisLeftLabel: '件數' })
    expect(wrapper.find('[data-axis-title="left"]').text()).toBe('件數')
  })

  it('沒有累積線也沒有參考線時，百分比軸沒有用，不畫也不留位置', async () => {
    await show(auto)
    expect(ticks('.y-axis-right').length).toBeGreaterThan(2)
    await wrapper.setProps({ showCumulativeLine: false })
    expect(ticks('.y-axis-right').length, '還有參考線').toBeGreaterThan(2)
    await wrapper.setProps({ showReferenceLine: false })
    expect(ticks('.y-axis-right')).toHaveLength(0)
    expect(wrapper.find('[data-axis-title="right"]').exists()).toBe(false)
    expect(margins().right).toBe(16)
  })

  it('選取合計出現時標題讓開：寬的圖讓到左邊，窄的圖排成兩行', async () => {
    await show({ ...auto, width: 640, title: '第三季缺陷柏拉圖分析（全廠）' })
    const title = () => wrapper.find('.chart-title')
    const boxTop = () => (wrapper.find('[data-selection-summary]').element as HTMLElement).style.top
    expect(title().attributes('text-anchor')).toBe('middle')
    await wrapper.setProps({ selected: ['刮傷'] })
    expect(title().attributes('text-anchor')).toBe('start')
    expect(title().text()).toBe('第三季缺陷柏拉圖分析（全廠）')
    expect(boxTop()).toBe('8px')
    await wrapper.setProps({ width: 340 })
    expect(title().attributes('text-anchor')).toBe('middle')
    expect(margins().top + Number(title().attributes('y'))).toBe(21)
    expect(boxTop()).toBe('29px')
    // 合計那一塊（高 26）的下緣在最後一點的百分比（字高約 9）上面
    const last = wrapper.findAll('.cumulative-label').at(-1)!
    expect(last.text()).toBe('100.0%')
    expect(29 + 26).toBeLessThanOrEqual(margins().top + Number(last.attributes('y')) - 9)
    // 清除選取後留白不變，圖不會跳動；不能選取時就不用多留
    const top = margins().top
    await wrapper.setProps({ selected: [] })
    expect(margins().top).toBe(top)
    await wrapper.setProps({ selectable: false })
    expect(margins().top).toBe(60)
    await wrapper.setProps({ selectable: true, selected: ['刮傷'] })
    await wrapper.setProps({ width: 1200 })
    expect(title().attributes('text-anchor')).toBe('middle')
    expect(title().attributes('y')).toBe('-30')
  })
})

describe('標籤與左軸', () => {
  const texts = (cls: string) => wrapper.findAll(`text.${cls}`).map((t) => t.text())

  it('長條很窄時數值、百分比隔幾個標一個；留下最大的與最後的 100%', async () => {
    const data = Array.from({ length: 40 }, (_, i) => ({ category: `D${i}`, value: 1000 - i }))
    await show({ data, showValuesOnBars: true })
    expect(texts('bar-value').length).toBeLessThan(20)
    expect(texts('bar-value')[0]).toBe('1,000')
    expect(texts('cumulative-label').length).toBeLessThan(20)
    expect(texts('cumulative-label').at(-1)).toBe('100.0%')
    // 第一個往內移，不壓到左軸的數字
    expect(num('text.bar-value', 'x')).toBeGreaterThan(num('.pareto-bar', 'x') + num('.pareto-bar', 'width'))
  })

  it('長條的數值、累積點與百分比靠在一起時互相讓開', async () => {
    // 第一根佔 85%：左軸上限從 84 到 130，累積點從長條裡面一路移到長條上方
    const data = [85, 10, 5].map((value, i) => ({ category: `D${i}`, value }))
    await show({ showValuesOnBars: true, data })
    const ys = (cls: string) => wrapper.findAll(`text.${cls}`).map((t) => Number(t.attributes('y')))
    const seen = new Set<string>()
    for (let max = 84; max <= 130; max++) {
      await wrapper.setProps({ valueDomain: [0, max] })
      const [value, percent, point, top] = [ys('bar-value')[0], ys('cumulative-label')[0], num('circle.line-point', 'cy'), num('.pareto-bar', 'y')]
      expect(Math.abs(value - percent), `上限 ${max}：兩行字`).toBeGreaterThanOrEqual(12)
      // 字的範圍約是基線往上 9、往下 2；圓點半徑 4
      expect(value + 2 <= point - 4 || value - 9 >= point + 4, `上限 ${max}：數值 ${value} 與累積點 ${point}`).toBe(true)
      const covered = point + 4 > top - 15 && point - 4 < top - 2
      expect(value, `上限 ${max}：沒被壓到就留在長條上方`).toBeCloseTo(covered ? point - 9 : top - 5)
      seen.add(covered ? '在累積點上' : point < top ? '點在長條上方、離得遠' : '點在長條裡')
      seen.add(percent > point ? '百分比在點的下面' : '百分比在點的上面')
    }
    expect([...seen].sort()).toEqual(['在累積點上', '百分比在點的上面', '百分比在點的下面', '點在長條上方、離得遠', '點在長條裡'].sort())

    // 不畫累積點時沒有東西要讓
    await wrapper.setProps({ valueDomain: [0, 102] })
    expect(ys('bar-value')[0]).toBeLessThan(num('.pareto-bar', 'y') - 5)
    await wrapper.setProps({ showLinePoints: false })
    expect(ys('bar-value')[0]).toBeCloseTo(num('.pareto-bar', 'y') - 5)
  })

  it('barCornerRadius 是 barBorderRadius 的別名，有值時優先', async () => {
    await show({ barBorderRadius: 3 })
    expect(num('.pareto-bar', 'rx')).toBe(3)
    await wrapper.setProps({ barCornerRadius: 6 })
    expect(num('.pareto-bar', 'rx')).toBe(6)
    await wrapper.setProps({ barCornerRadius: 0 })
    expect(num('.pareto-bar', 'rx')).toBe(0)
  })

  it('valueDomain="total"：兩軸對齊，累積線從第一根長條的頂端開始', async () => {
    await show({ valueDomain: 'total' })
    expect(num('.pareto-bar', 'y')).toBeCloseTo(num('circle.line-point', 'cy'))
    expect(num('.pareto-bar', 'y')).toBeCloseTo(150)
  })

  it('指定的範圍照給的畫，不取整；比範圍大的長條畫到頂，比範圍小的不畫', async () => {
    await show({ valueDomain: [10, 45] })
    const [first, , , last] = wrapper.findAll('.pareto-bar').map((b) => [Number(b.attributes('y')), Number(b.attributes('height'))])
    expect(first).toEqual([0, 300])
    expect(last).toEqual([300, 0])
    expect(Number(bar('異色').attributes('y'))).toBeCloseTo(300 - (20 / 35) * 300)
  })

  it('數值預設有千分位、最多兩位小數（原本四捨五入成整數，不良率 0.35 變成 0）', async () => {
    await show({ showValuesOnBars: true, data: [{ category: 'A', value: 12345 }, { category: 'B', value: 0.356 }] })
    expect(texts('bar-value')).toEqual(['12,345', '0.36'])
  })

  it('「其他」的名稱依語系，也可以自己給', async () => {
    await show({ enableThresholdFilter: true, referenceLinePercent: 50 })
    expect(ticks('.x-axis')).toEqual(['刮傷', '其他'])
    await wrapper.setProps({ otherLabel: '雜項' })
    expect(ticks('.x-axis')).toEqual(['刮傷', '雜項'])
    wrapper.unmount()
    wrapper = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(EnterprisePareto as never, { ...BASE, enableThresholdFilter: true, referenceLinePercent: 50 }) }, attachTo: document.body })
    await nextTick()
    await nextTick()
    expect(ticks('.x-axis')).toEqual(['刮傷', 'Other'])
  })
})

describe('重畫', () => {
  it('原本漏掉的 props 改了也會重畫', async () => {
    await show({ showValuesOnBars: true })
    await wrapper.setProps({ valueFormat: (v: number) => `${v} 件`, yAxisLeftFormat: (v: number) => `${v}pcs`, yAxisRightFormat: (v: number) => `${v} 趴`, xAxisFormat: (v: string) => `〈${v}〉` })
    expect(wrapper.find('text.bar-value').text()).toBe('50 件')
    expect(ticks('.y-axis-left')[0]).toBe('0pcs')
    expect(ticks('.y-axis-right')[0]).toBe('0 趴')
    expect(ticks('.x-axis')[0]).toBe('〈刮傷〉')
    await wrapper.setProps({ lineWidth: 7, pointRadius: 9, pointFillColor: 'rgb(1, 1, 1)', referenceLineColor: 'rgb(2, 2, 2)', referenceLineWidth: 5, referenceLineDash: [1, 2], valueDomain: [0, 500], sortOrder: 'asc' })
    expect(wrapper.find<SVGPathElement>('path.cumulative-line').element.style.strokeWidth).toBe('7')
    const point = wrapper.find<SVGCircleElement>('circle.line-point')
    expect([point.attributes('r'), point.element.style.fill]).toEqual(['9', 'rgb(1, 1, 1)'])
    const line = wrapper.find<SVGLineElement>('line.reference-line-path').element.style
    expect([line.stroke, line.strokeWidth, line.strokeDasharray]).toEqual(['rgb(2, 2, 2)', '5', '1,2'])
    expect(ticks('.x-axis')[0]).toBe('〈偏移〉')
    expect(ticks('.y-axis-left')).toContain('500pcs')
  })

  it('標題、軸標題清掉，累積線關掉後不留在圖上', async () => {
    await show({ title: '標題', xAxisLabel: '缺陷' })
    await wrapper.setProps({ title: '', xAxisLabel: '', showCumulativeLine: false })
    expect(wrapper.find('.chart-title').exists()).toBe(false)
    expect(wrapper.find('[data-axis-title="x"]').exists()).toBe(false)
    expect(wrapper.find('.cumulative-label').exists()).toBe(false)
    expect(wrapper.find('.line-point').exists()).toBe(false)
  })

  it('沒有資料：顯示文字，座標軸、參考線與軸標題都不畫；資料回來再畫', async () => {
    await show({ xAxisLabel: '缺陷' })
    await wrapper.setProps({ data: [] })
    expect(wrapper.find('[data-empty]').text()).toBe('暫無數據')
    expect(wrapper.find('svg').attributes('aria-label')).toBe('暫無數據')
    for (const sel of ['.tick', '.domain', '.reference-line-path', '.reference-line-label', '.axis-label', '.pareto-bar', '.cumulative-line']) expect(wrapper.find(sel).exists(), sel).toBe(false)
    await wrapper.setProps({ emptyText: '' })
    expect(wrapper.find('[data-empty]').exists()).toBe(false)
    await wrapper.setProps({ data: ROWS })
    expect(wrapper.findAll('.pareto-bar')).toHaveLength(4)
    expect(ticks('.x-axis')).toHaveLength(4)
    expect(wrapper.find('svg').attributes('aria-label')).toContain('共 4 項')
  })

  it('滑過、選取只重新上色，不會重畫整張圖', async () => {
    const valueFormat = vi.fn(String)
    const xAxisFormat = vi.fn(String)
    await show({ valueFormat, xAxisFormat, title: '圖' })
    const axis = wrapper.find('.x-axis .tick').element
    const calls = xAxisFormat.mock.calls.length
    await hover(30, 20)
    await hover(140, 20)
    expect(xAxisFormat.mock.calls.length).toBe(calls)
    expect(wrapper.find('.x-axis .tick').element).toBe(axis)
  })

  it('折線沿著畫出來：用 pathLength，畫完拿掉；之後線變長不會少一段', async () => {
    await show({ animationDuration: 40 })
    const path = () => wrapper.find('path.cumulative-line')
    expect(path().attributes()).toMatchObject({ pathLength: '1', 'stroke-dasharray': '1 1' })
    await vi.waitFor(() => expect(path().attributes('stroke-dasharray')).toBeUndefined(), 2000)
    expect(path().attributes('pathLength')).toBeUndefined()
    expect(path().attributes('stroke-dashoffset')).toBeUndefined()
  })

  it('正在離場的長條不能再被選到，動畫跑完就移除', async () => {
    await show({ animationDuration: 40 })
    await wrapper.setProps({ data: ROWS.slice(0, 2) })
    expect(wrapper.findAll('.pareto-bar')).toHaveLength(2)
    const leaving = wrapper.findAll('.pareto-bar-leaving')
    expect(leaving).toHaveLength(2)
    expect(leaving[0].attributes('tabindex')).toBeUndefined()
    expect(leaving[0].attributes('data-category')).toBeUndefined()
    await vi.waitFor(() => expect(wrapper.find('.pareto-bar-leaving').exists()).toBe(false), 2000)
  })

  it('chart-ready 發出時長條已經畫好', async () => {
    let drawn = -1
    await show({ onChartReady: () => (drawn = document.querySelectorAll('.pareto-bar').length) })
    expect(drawn).toBe(4)
  })
})

describe('選取', () => {
  it('選到的項目併進「其他」了：不淡化、不顯示合計，v-model 照舊', async () => {
    await show({ selected: ['偏移'] })
    expect(wrapper.find('[data-selection-summary]').text()).toContain('已選 1 項')
    expect((bar('刮傷').element as SVGElement).style.opacity).toBe('0.35')
    await wrapper.setProps({ enableThresholdFilter: true })
    expect(wrapper.find('[data-selection-summary]').exists()).toBe(false)
    expect((bar('刮傷').element as SVGElement).style.opacity).toBe('1')
    expect(wrapper.emitted('update:selected')).toBeUndefined()
  })

  it('長條的名稱念得出數值、佔比與累積', async () => {
    await show()
    expect(bar('異色').attributes('aria-label')).toBe('異色：30，佔 30.0%，累積 80.0%')
    expect(wrapper.find('svg').attributes('aria-label')).toBe('柏拉圖：共 4 項，最多為 刮傷，前 3 項佔 95.0%。可用左右鍵逐項查看，Enter 選取，Esc 取消')
  })
})
