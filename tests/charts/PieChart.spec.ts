import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import PieChart from '@/components/library/charts/PieChart.vue'
import type { PieSliceEvent, PieTooltip } from '@/components/library'

/** 圖 400×200、margin 0、右側圖例 200（+16 間距）→ 直徑 min(184, 200) = 184 */
const DATA = [
  { id: 'run', label: '生產中', value: 40 },
  { id: 'wait', label: '待料', value: 10 },
  { id: 'done', label: '已完工', value: 50 },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

async function mountPie(props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
  wrapper = mount(PieChart, {
    props: { data: DATA, width: 400, height: 200, margin: { top: 0, right: 0, bottom: 0, left: 0 }, ...props },
    slots,
    attachTo: document.body,
  })
  await nextTick()
  return wrapper
}

const slices = (w: VueWrapper) => w.findAll('.pie-slice')
const slice = (w: VueWrapper, key: string) => w.find(`.pie-slice[data-key="${key}"]`)
const fillOf = (w: VueWrapper, key: string) => (slice(w, key).find('.pie-arc').element as SVGElement).style.fill
const legend = (w: VueWrapper) => w.findAll('.pie-legend-item')

describe('PieChart：扇形與顏色', () => {
  it('由大到小，直徑扣掉右側圖例', async () => {
    const w = await mountPie()
    expect(slices(w).map((s) => s.attributes('data-key'))).toEqual(['done', 'run', 'wait'])
    expect(w.find('svg').attributes('width')).toBe('184')
  })

  /** 顏色跟著項目走（依資料順序），不跟大小排名 */
  it('顏色依資料順序：第 1 筆 chart-1、第 2 筆 chart-2…', async () => {
    const w = await mountPie()
    expect(fillOf(w, 'run')).toContain('chart-1')
    expect(fillOf(w, 'wait')).toContain('chart-2')
    expect(fillOf(w, 'done')).toContain('chart-3')
  })

  it('隱藏一塊時，其他塊不換色', async () => {
    const w = await mountPie({ hiddenKeys: ['run'] })
    expect(slice(w, 'run').exists()).toBe(false)
    expect(fillOf(w, 'wait')).toContain('chart-2')
    expect(fillOf(w, 'done')).toContain('chart-3')
  })

  it('colorMap > customRenderers.sliceColor > colors', async () => {
    const w = await mountPie({
      colors: ['#111111', '#222222', '#333333'],
      colorMap: { done: '#00ff00' },
      customRenderers: { sliceColor: (d: Record<string, unknown> | null) => (d?.id === 'wait' ? '#0000ff' : null) },
    })
    expect(fillOf(w, 'done')).toBe('rgb(0, 255, 0)')
    expect(fillOf(w, 'wait')).toBe('rgb(0, 0, 255)')
    expect(fillOf(w, 'run')).toBe('rgb(17, 17, 17)')
  })

  it('超過 maxSlices：最小的併成灰色的「其他」', async () => {
    const data = [5, 1, 9, 2, 7].map((v, i) => ({ id: `k${i}`, label: `L${i}`, value: v }))
    const w = await mountPie({ data, maxSlices: 3 })
    expect(slices(w).map((s) => s.attributes('data-key'))).toEqual(['k2', 'k4', '__others__'])
    expect(fillOf(w, '__others__')).toContain('stroke-dark')
    expect(legend(w).at(-1)!.text()).toContain('其他')
    expect(legend(w).at(-1)!.text()).toContain('8 · 33.3%')
  })

  it('扇形之間留縫；只有一塊時是完整的環', async () => {
    const w = await mountPie()
    const many = slice(w, 'done').find('.pie-arc').attributes('d')!
    await w.setProps({ data: [DATA[0]] })
    const single = slice(w, 'run').find('.pie-arc').attributes('d')!
    expect(many).not.toBe(single)
    expect(single.startsWith('M0,-')).toBe(true)
  })
})

describe('PieChart：文字', () => {
  it('扇形上標百分比；太小的扇形不標', async () => {
    const w = await mountPie({ width: 260, height: 260, legendPosition: 'none', data: [...DATA, { id: 'tiny', label: '暫停', value: 0.5 }] })
    expect(slice(w, 'done').find('.pie-slice-label').text()).toBe('49.8%')
    expect(slice(w, 'tiny').find('.pie-slice-label').exists()).toBe(false)
  })

  it('環太薄放不下一位小數：全部改用整數；整數也放不下的那幾塊才不標', async () => {
    const texts = (w: VueWrapper) => slices(w).map((s) => s.find('.pie-slice-label')).map((l) => (l.exists() ? l.text() : ''))
    // 沒有圖例時直徑就是寬度。直徑 204：環厚 38
    const pie = (width: number, props: Record<string, unknown> = {}) => mountPie({ legendPosition: 'none', width, height: width, ...props })
    expect(texts(await pie(204))).toEqual(['50.0%', '40.0%', '10.0%'])
    wrapper!.unmount()
    // 直徑 184：環厚 34，左右兩側的扇形放不下「50.0%」（粗體實際約 36px）
    expect(texts(await pie(184))).toEqual(['50%', '40%', '10%'])
    wrapper!.unmount()
    // 直徑 134：小塊那一段太短，連整數都放不下
    expect(texts(await pie(134))).toEqual(['50%', '40%', ''])
    wrapper!.unmount()
    // 直徑 122：環太薄，全部放不下
    expect(texts(await pie(122))).toEqual(['', '', ''])
    wrapper!.unmount()
    // 圓餅沒有環：照原本的寫法
    expect(texts(await pie(144, { innerRadiusRatio: 0 }))).toEqual(['50.0%', '40.0%', ''])
    wrapper!.unmount()
    // 數值沒有比較短的寫法：放不下就不標（環厚 18，「40」放得下、「1234」放不下）
    expect(texts(await pie(100, { sliceLabel: 'value', data: [{ id: 'a', label: 'A', value: 1234 }, { id: 'b', label: 'B', value: 1234 }] }))).toEqual(['', ''])
  })

  it("sliceLabel='value' / 'none'", async () => {
    const w = await mountPie({ sliceLabel: 'value' })
    expect(slice(w, 'done').find('.pie-slice-label').text()).toBe('50')
    await w.setProps({ sliceLabel: 'none' })
    expect(w.findAll('.pie-slice-label')).toHaveLength(0)
  })

  it('圖例一定有名稱、數值與百分比', async () => {
    const w = await mountPie()
    const items = legend(w).map((b) => [b.find('.pie-legend-label').text(), b.find('.pie-legend-value').text()])
    expect(items).toEqual([['已完工', '50 · 50.0%'], ['生產中', '40 · 40.0%'], ['待料', '10 · 10.0%']])
    await w.setProps({ showLegendValues: false })
    expect(legend(w)[0].find('.pie-legend-value').exists()).toBe(false)
  })

  it('環圈中央：總數；滑過時換成那一塊', async () => {
    const w = await mountPie({ centerLabel: '張工單' })
    expect(w.find('.pie-center').text()).toBe('100張工單')
    await slice(w, 'run').trigger('mouseenter')
    expect(w.find('.pie-center-value').text()).toBe('40')
    expect(w.find('.pie-center-label').text()).toBe('生產中 · 40.0%')
  })

  it('aria 摘要列出各塊佔比；扇形有 aria-label', async () => {
    const w = await mountPie({ title: '工單狀態' })
    expect(w.find('svg').attributes('aria-label')).toBe('工單狀態：已完工 50.0%、生產中 40.0%、待料 10.0%。可用方向鍵切換扇形，Enter 等同點擊')
    expect(slice(w, 'wait').attributes('aria-label')).toBe('待料：10（10.0%）')
    expect(w.find('.pie-title').text()).toBe('工單狀態')
  })

  it('center 插槽', async () => {
    const w = await mountPie({}, { center: '<template #center="{ total, active }"><b class="c">{{ active ? active.label : total }}</b></template>' })
    expect(w.find('.c').text()).toBe('100')
    await slice(w, 'wait').trigger('mouseenter')
    expect(w.find('.c').text()).toBe('待料')
  })

  it('沒有資料、全部隱藏：顯示提示', async () => {
    const w = await mountPie({ data: [{ label: 'x', value: 0 }] })
    expect(w.text()).toContain('沒有資料')
    expect(w.find('svg').attributes('aria-label')).toBe('圓餅圖：沒有資料')
    await w.setProps({ data: DATA, hiddenKeys: ['run', 'wait', 'done'] })
    expect(w.findAll('.pie-slice')).toHaveLength(0)
    expect(w.find('.pie-center').exists()).toBe(false)
  })
})

describe('PieChart：圖例與互動', () => {
  it('點圖例隱藏：百分比依剩下的重算，送出事件；再點顯示', async () => {
    const w = await mountPie()
    await legend(w)[0].trigger('click') // 已完工
    expect(slice(w, 'done').exists()).toBe(false)
    expect(w.emitted('legend-toggle')).toEqual([[{ key: 'done', hidden: true }]])
    expect(w.emitted('update:hiddenKeys')).toEqual([[['done']]])
    expect(legend(w)[0].attributes('aria-pressed')).toBe('false')
    expect(legend(w)[1].text()).toContain('80.0%')
    await legend(w)[0].trigger('click')
    expect(slice(w, 'done').exists()).toBe(true)
  })

  it('hiddenKeys 受控', async () => {
    const w = await mountPie({ hiddenKeys: ['wait'] })
    expect(slice(w, 'wait').exists()).toBe(false)
    await w.setProps({ hiddenKeys: [] })
    expect(slice(w, 'wait').exists()).toBe(true)
  })

  it('滑過圖例：對應扇形突出，其他變淡', async () => {
    const w = await mountPie()
    await legend(w)[2].trigger('mouseenter')
    expect(slice(w, 'wait').classes()).toContain('is-active')
    expect(slice(w, 'wait').attributes('transform')).toMatch(/^translate\(/)
    expect(slice(w, 'done').classes()).toContain('is-dimmed')
    await legend(w)[2].trigger('mouseleave')
    expect(slice(w, 'done').classes()).not.toContain('is-dimmed')
  })

  it('highlightKey 強調某一塊', async () => {
    const w = await mountPie({ highlightKey: 'run' })
    expect(slice(w, 'run').classes()).toContain('is-active')
    expect(slice(w, 'wait').classes()).toContain('is-dimmed')
  })

  it('環圈：滑過只換中央、不另外跳提示框（事件照送）', async () => {
    const w = await mountPie()
    await slice(w, 'run').trigger('mouseenter', { clientX: 50, clientY: 60 })
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    expect((w.emitted('slice-hover')![0][0] as PieSliceEvent)).toMatchObject({ key: 'run', share: 0.4, value: 40 })
    expect((w.emitted('tooltip-show')![0][0] as PieTooltip).position).toEqual({ containerX: 50, containerY: 60 })
  })

  it('圓餅（沒有中央）：顯示提示框；移到別塊、離開', async () => {
    const w = await mountPie({ innerRadiusRatio: 0 })
    expect(w.find('.pie-center').exists()).toBe(false)
    await slice(w, 'run').trigger('mouseenter')
    expect(w.find('[role="tooltip"]').text()).toContain('40')
    expect(w.find('[role="tooltip"]').text()).toContain('40.0%')
    await slice(w, 'run').trigger('mousemove')
    await slice(w, 'wait').trigger('mousemove')
    expect(w.emitted('slice-hover')).toHaveLength(2)
    await slice(w, 'wait').trigger('mouseleave')
    expect(w.find('[role="tooltip"]').exists()).toBe(false)
    expect(w.emitted('tooltip-hide')).toHaveLength(1)
  })

  it('「其他」的提示框顯示合計幾項；customRenderers.tooltip', async () => {
    const data = [5, 1, 9, 2].map((v, i) => ({ id: `k${i}`, label: `L${i}`, value: v }))
    const w = await mountPie({ data, maxSlices: 3, innerRadiusRatio: 0 })
    await slice(w, '__others__').trigger('mouseenter')
    expect(w.find('[role="tooltip"]').text()).toContain('合計 2 項')
    await w.setProps({ customRenderers: { tooltip: (_: unknown, s: PieSliceEvent) => [`鍵 ${s.key}`] } })
    await slice(w, 'k2').trigger('mouseenter')
    expect(w.find('[role="tooltip"]').text()).toContain('鍵 k2')
  })

  it('鍵盤聚焦等同滑過；點擊送出 slice-click（原始資料）', async () => {
    const w = await mountPie()
    await slice(w, 'wait').trigger('focus')
    expect(w.find('.pie-center-value').text()).toBe('10')
    await slice(w, 'wait').trigger('blur')
    expect(w.find('.pie-center-value').text()).toBe('100')
    await slice(w, 'wait').trigger('click')
    expect((w.emitted('slice-click')![0][0] as PieSliceEvent).datum).toBe(DATA[1])
  })

  it('enableTooltip=false 時扇形不能聚焦', async () => {
    const w = await mountPie({ enableTooltip: false })
    expect(slice(w, 'run').attributes('tabindex')).toBeUndefined()
  })

  describe('圖例放哪裡，圓才不會太小', () => {
    const size = (w: VueWrapper) => Number(w.find('svg').attributes('width'))
    const legendWidth = (w: VueWrapper) => parseInt((w.find('.pie-legend').element as HTMLElement).style.width)
    const values = (w: VueWrapper) => legend(w).map((b) => b.find('.pie-legend-value').text())

    it('照指定的寬度放右側，圓有 160 以上就不動', async () => {
      const w = await mountPie({ width: 376, height: 300 })
      expect(w.find('.pie-legend').classes()).toContain('is-right')
      expect(legendWidth(w)).toBe(200)
      expect(size(w)).toBe(160)
    })

    it('圓不到 160：右側圖例先縮到內容的寬度', async () => {
      const w = await mountPie({ width: 360, height: 300 })
      expect(w.find('.pie-legend').classes()).toContain('is-right')
      expect(legendWidth(w)).toBeLessThan(200)
      expect(size(w)).toBe(360 - 16 - legendWidth(w))
      expect(size(w)).toBeGreaterThan(160)
    })

    it('縮了還是不到 160：放下方', async () => {
      const w = await mountPie({ width: 300, height: 260 })
      expect(w.find('.pie-legend').classes()).toContain('is-bottom')
      // 一行 2 項、2 行 × 24，加上與圓的間隔 16
      expect(size(w)).toBe(260 - 2 * 24 - 16)
      expect(values(w)[0]).toBe('50 · 50.0%')
    })

    it('怎麼放都不到 120：圖例只寫百分比；showLegendValues=false 沒有東西可省，照最大的放', async () => {
      const w = await mountPie({ width: 220, height: 170 })
      expect(values(w)).toEqual(['50.0%', '40.0%', '10.0%'])
      const short = size(w)
      await w.setProps({ valueFormat: (v: number) => `${v} 片` })
      expect(size(w)).toBe(short)
      await w.setProps({ showLegendValues: false })
      expect(size(w)).toBeGreaterThanOrEqual(short)
    })

    it('名稱比整張圖還長：那一項最多佔滿一行，不撐出去', async () => {
      const w = await mountPie({ width: 300, height: 260, data: [{ label: '自動光學檢查站第三號機（含覆判人員與重工暫存區）', value: 90 }, ...DATA.slice(1)] })
      expect(w.find('.pie-legend').classes()).toContain('is-bottom')
      expect((w.find('.pie-legend li').element as HTMLElement).style.minWidth).toBe('300px')
    })

    it('點圖例隱藏一項：圓的大小與圖例的排法不變', async () => {
      const w = await mountPie({ width: 300, height: 260 })
      const widths = () => w.findAll('.pie-legend li').map((li) => (li.element as HTMLElement).style.minWidth)
      const before = [size(w), widths()]
      await legend(w)[0].trigger('click')
      expect(legend(w)[0].attributes('aria-pressed')).toBe('false')
      expect([size(w), widths()]).toEqual(before)
    })
  })

  it("legendPosition='bottom'：直徑扣掉下方圖例；'none'：沒有圖例", async () => {
    const w = await mountPie({ legendPosition: 'bottom' })
    // 寬 400 一行放 2 項，3 項 → 2 行 × 24 + 間隔 16 = 64；直徑 min(400, 200 − 64) = 136
    expect(w.find('svg').attributes('width')).toBe('136')
    expect(w.find('.pie-legend').classes()).toContain('is-bottom')
    await w.setProps({ legendPosition: 'none' })
    expect(w.find('.pie-legend').exists()).toBe(false)
  })

  it('tooltip 插槽', async () => {
    const w = await mountPie(
      { innerRadiusRatio: 0 },
      { tooltip: '<template #tooltip="{ tooltipData, tooltipVisible }"><i v-if="tooltipVisible" class="tip">{{ tooltipData.label }}</i></template>' }
    )
    await slice(w, 'done').trigger('mouseenter')
    expect(w.find('.tip').text()).toBe('已完工')
  })

  it('掛載時送出 chart-ready', async () => {
    const w = await mountPie()
    expect(w.emitted('chart-ready')).toEqual([[{ width: 400, height: 200 }]])
  })
})

describe('PieChart：鍵盤、選取、展開「其他」', () => {
  const key = (w: VueWrapper, k: string) => w.find('svg').trigger('keydown', { key: k })

  it('只有一個 Tab 停點；方向鍵順著圓周移動焦點並循環，Home / End、Esc', async () => {
    const w = await mountPie()
    expect(slices(w).map((s) => s.attributes('tabindex'))).toEqual(['0', '-1', '-1'])
    await key(w, 'ArrowRight')
    expect(document.activeElement).toBe(slice(w, 'done').element)
    expect(w.find('.pie-center-value').text()).toBe('50')
    await key(w, 'ArrowRight')
    expect(document.activeElement).toBe(slice(w, 'run').element)
    expect(slice(w, 'run').attributes('tabindex')).toBe('0')
    expect(slice(w, 'done').attributes('tabindex')).toBe('-1')
    await key(w, 'ArrowLeft')
    await key(w, 'ArrowLeft')
    expect(w.find('.pie-center-value').text()).toBe('10')
    await key(w, 'Home')
    expect(w.find('.pie-center-value').text()).toBe('50')
    await key(w, 'End')
    expect(w.find('.pie-center-value').text()).toBe('10')
    await key(w, 'Enter')
    expect((w.emitted('slice-click')![0][0] as PieSliceEvent).key).toBe('wait')
    await key(w, 'Escape')
    expect(w.find('.pie-center-value').text()).toBe('100')
  })

  it('selectable=multiple：點選切換、其他變淡、中央顯示選取合計、aria-label 標示', async () => {
    const w = await mountPie({ selectable: 'multiple' })
    await slice(w, 'run').trigger('click')
    expect(w.emitted('update:selectedKeys')![0][0]).toEqual(['run'])
    await slice(w, 'wait').trigger('click')
    expect(w.emitted('update:selectedKeys')![1][0]).toEqual(['run', 'wait'])
    await slice(w, 'wait').trigger('mouseleave')
    expect(slice(w, 'run').classes()).toContain('is-selected')
    expect(slice(w, 'done').classes()).toContain('is-dimmed')
    expect(slice(w, 'run').attributes('aria-label')).toBe('生產中：40（40.0%），已選取')
    expect(w.find('.pie-center-value').text()).toBe('50')
    expect(w.find('.pie-center-label').text()).toBe('已選 2 項 · 50.0%')
    expect(w.find('p[aria-live]').text()).toBe('待料，已選取')
    await slice(w, 'run').trigger('click')
    expect(w.emitted('update:selectedKeys')![2][0]).toEqual(['wait'])
    expect(w.find('p[aria-live]').text()).toBe('生產中，已取消選取')
  })

  it('selectable=single 只留一塊；受控的 selectedKeys', async () => {
    const w = await mountPie({ selectable: 'single', selectedKeys: ['run'] })
    expect(slice(w, 'run').attributes('data-selected')).toBe('')
    await slice(w, 'done').trigger('click')
    expect(w.emitted('update:selectedKeys')![0][0]).toEqual(['done'])
    await slice(w, 'done').trigger('click')
    expect(w.emitted('update:selectedKeys')![1][0]).toEqual([])
  })

  it('drillOthers：點「其他」展開成員、返回按鈕與 Esc 回上一層', async () => {
    const data = [5, 1, 9, 2, 3].map((v, i) => ({ id: `k${i}`, label: `L${i}`, value: v }))
    const w = await mountPie({ data, maxSlices: 3, drillOthers: true })
    expect(w.find('[data-drill]').exists()).toBe(false)
    await slice(w, '__others__').trigger('click')
    expect(slices(w).map((s) => s.attributes('data-key'))).toEqual(['k4', 'k3', 'k1'])
    expect(w.find('[data-drill]').text()).toContain('其他')
    const ev = w.emitted('drill-change')![0][0] as { path: string[]; slice: PieSliceEvent }
    expect(ev.path).toEqual(['其他'])
    expect(ev.slice.members).toHaveLength(3)
    expect(w.find('p[aria-live]').text()).toBe('已展開「其他」的 3 項')
    // 下方圖例高度 0、標題 0：直徑扣掉返回列 24px
    expect(w.find('svg').attributes('width')).toBe('176')
    await key(w, 'Escape')
    expect(slices(w)).toHaveLength(3)
    expect(w.emitted('drill-change')![1][0]).toEqual({ path: [], slice: null })
    await slice(w, '__others__').trigger('click')
    await w.find('[data-drill-back]').trigger('click')
    expect(w.find('[data-drill]').exists()).toBe(false)
  })
})
