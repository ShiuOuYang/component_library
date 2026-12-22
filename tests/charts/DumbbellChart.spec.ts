import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import DumbbellChart from '@/components/library/charts/DumbbellChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { DumbbellRow } from '@/components/library/charts/utils/dumbbell'

const data = [
  { label: '印刷', before: 1850, after: 620 },
  { label: '手焊', before: 980, after: 1040 },
  { label: '包裝', before: 120, after: 120 },
  { label: '燒錄', before: 300, after: null },
  { label: '新站', before: undefined, after: 400, color: 'purple' },
]

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
function mountIt(props: Record<string, unknown> = {}, wrap?: (n: ReturnType<typeof h>) => ReturnType<typeof h>) {
  const clicks: DumbbellRow[] = []
  const node = () => h(DumbbellChart, { data, width: 640, direction: 'lower', unit: 'ppm', ...props, onItemClick: (r: DumbbellRow) => clicks.push(r) })
  const w = mount({ render: () => (wrap ? wrap(node()) : node()) }, { attachTo: document.body })
  mounted.push(w)
  const row = (label: string) => w.find(`[data-row="${label}"]`)
  // 數值與變化欄在按鈕旁邊的 g（aria-hidden）
  const vals = (label: string) => w.find(`[data-row-values="${label}"]`)
  const order = () => w.findAll('[data-row]').map((r) => r.attributes('data-row'))
  return { w, row, vals, order, clicks, vm: () => w.findComponent(DumbbellChart).vm as unknown as { rows: () => DumbbellRow[]; summary: () => Record<string, unknown> } }
}

describe('DumbbellChart', () => {
  it('啞鈴圖：每列兩個點、變化欄、好壞顏色與符號、缺值、圖例摘要、aria、資料表', () => {
    const { w, row, vals, vm } = mountIt({ title: '不良率' })
    expect(w.findAll('[data-row]')).toHaveLength(5)
    expect(row('印刷').find('[data-bar]').exists()).toBe(true)
    // 按鈕裡的可見文字只剩列名，跟無障礙名稱的開頭一致（WCAG 2.5.3）
    expect(row('印刷').text()).toBe('印刷')
    expect(vals('印刷').find('[data-change]').text()).toBe('▲−1,230')
    expect(vals('印刷').find('[data-change]').attributes('style')).toContain('success-solid')
    expect(vals('手焊').find('[data-change]').text()).toBe('▼+60')
    expect(vals('手焊').find('[data-change]').attributes('style')).toContain('danger-solid')
    expect(vals('包裝').find('[data-change]').text()).toBe('0')
    // 缺值：只畫有的點、沒有線
    expect(row('燒錄').find('[data-bar]').exists()).toBe(false)
    expect(row('燒錄').find('[data-before]').exists()).toBe(true)
    expect(row('燒錄').find('[data-after]').exists()).toBe(false)
    expect(vals('燒錄').find('[data-change]').text()).toBe('無資料')
    expect(row('新站').find('[data-after]').attributes('style')).toContain('purple')
    expect(w.find('[data-summary]').text()).toBe('▲改善 1▼變差 1=持平 1')
    expect(w.find('svg[role="group"]').attributes('aria-label')).toBe('不良率：5 個項目，改善 1、變差 1、持平 1')
    expect(row('手焊').attributes('aria-label')).toBe('手焊，前：980 ppm，後：1,040 ppm，變化：+60 ppm (+6.1%) 變差')
    expect(row('燒錄').attributes('aria-label')).toBe('燒錄，前：300 ppm，後：無資料')
    expect(w.findAll('tbody tr')[0].text()).toBe('印刷1,850 ppm620 ppm▲−1,230 改善')
    expect(vm().summary()).toMatchObject({ better: 1, worse: 1, same: 1, compared: 3 })
    // 高度依列數
    expect(w.find('svg[role="group"]').attributes('height')).toBe(String(22 + 22 + 5 * 28))
    // 數值：前值在遠離後值的一側
    const values = vals('印刷').findAll('[data-value]')
    expect(values.map((v) => [v.text(), v.attributes('text-anchor')])).toEqual([
      ['1,850', 'start'],
      ['620', 'end'],
    ])
  })

  it('排序、百分比、不顯示變化欄與數值、參考線、指定範圍', async () => {
    const a = mountIt({ sort: 'change' })
    expect(a.order()).toEqual(['印刷', '包裝', '手焊', '燒錄', '新站'])
    expect(a.vm().rows().map((r) => r.label)).toEqual(a.order())
    const b = mountIt({ sort: 'after', sortDescending: false, showChange: 'percent', reference: 500, referenceLabel: '目標' })
    expect(b.order()).toEqual(['包裝', '新站', '印刷', '手焊', '燒錄'])
    expect(b.vals('印刷').find('[data-change]').text()).toBe('▲−66.5%')
    expect(b.w.find('[data-reference]').exists()).toBe(true)
    expect(b.w.text()).toContain('目標')
    // before 為 0 時百分比改顯示數值
    const zero = mountIt({ data: [{ label: 'z', before: 0, after: 5 }], showChange: 'percent', direction: 'higher' })
    expect(zero.vals('z').find('[data-change]').text()).toBe('▲+5')
    const c = mountIt({ showChange: 'none', showValues: false, domain: [0, 3000], reference: 700 })
    expect(c.w.find('[data-change]').exists()).toBe(false)
    expect(c.w.find('[data-value]').exists()).toBe(false)
    expect(c.w.find('[data-reference]').exists()).toBe(true)
    expect(c.w.text()).toContain('700')
    // 刻度依 domain
    expect(c.w.findAll('svg > g[aria-hidden] text').map((t) => t.text())).toContain('3,000')
  })

  it('direction none：不判斷好壞、沒有摘要；includeZero；valueFormat；空資料', () => {
    const { w, row, vals } = mountIt({ direction: 'none', includeZero: true, valueFormat: (v: number) => `${v / 1000}k`, beforeLabel: '甲', afterLabel: '乙' })
    expect(w.find('[data-summary]').exists()).toBe(false)
    expect(vals('手焊').find('[data-change]').text()).toBe('+0.06k')
    expect(row('手焊').find('[data-after]').attributes('style')).toContain('chart-1')
    expect(w.find('[data-legend="before"]').text()).toBe('甲')
    expect(w.find('svg[role="group"]').attributes('aria-label')).toBe('啞鈴圖：5 個項目')
    const empty = mountIt({ data: [], emptyText: '空' })
    expect(empty.w.text()).toContain('空')
    expect(empty.w.find('svg[role="group"]').exists()).toBe(false)
  })

  it('斜率圖：兩條軸、每項一條線、標籤避讓、缺值只畫一端、參考線', () => {
    const { w, row } = mountIt({ mode: 'slope', height: 300, beforeLabel: '10 月', afterLabel: '11 月', reference: 500 })
    expect(w.find('svg[role="group"]').attributes('height')).toBe('300')
    expect(w.text()).toContain('10 月')
    expect(row('印刷').findAll('[data-bar]')).toHaveLength(1)
    expect(row('燒錄').find('[data-bar]').exists()).toBe(false)
    expect(row('燒錄').find('[data-after]').exists()).toBe(false)
    expect(row('新站').find('[data-before]').exists()).toBe(false)
    expect(w.find('[data-reference]').exists()).toBe(true)
    // 左側標籤彼此至少 13px
    const ys = w.findAll('[data-row] text[text-anchor="end"]').map((t) => Number(t.attributes('y'))).sort((a, b) => a - b)
    for (let i = 1; i < ys.length; i++) expect(ys[i] - ys[i - 1]).toBeGreaterThanOrEqual(12.99)
    // 自動高度
    const auto = mountIt({ mode: 'slope' })
    expect(auto.w.find('svg[role="group"]').attributes('height')).toBe('220')
  })

  it('滑過：tooltip、其他列淡化；鍵盤 ↑↓ Home End Enter Escape；點擊', async () => {
    const { w, row, clicks } = mountIt()
    await row('手焊').trigger('mouseenter')
    expect(w.find('.pointer-events-none.absolute').text()).toContain('變化：+60 ppm (+6.1%) 變差')
    expect(row('印刷').attributes('style')).toContain('opacity: 0.35')
    await w.find('svg[role="group"]').trigger('mouseleave')
    expect(w.find('.pointer-events-none.absolute').exists()).toBe(false)
    await row('印刷').trigger('click')
    expect(clicks.map((c) => c.label)).toEqual(['印刷'])
    const first = w.find('[data-row][tabindex="0"]')
    expect(first.attributes('data-row')).toBe('印刷')
    await first.trigger('focus')
    expect(w.find('[aria-live="polite"]').text()).toContain('印刷')
    await first.trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-row')).toBe('手焊')
    expect(w.find('[data-row][tabindex="0"]').attributes('data-row')).toBe('手焊')
    await row('手焊').trigger('keydown', { key: 'End' })
    await nextTick()
    expect(document.activeElement?.getAttribute('data-row')).toBe('新站')
    await row('新站').trigger('keydown', { key: 'ArrowDown' })
    await row('新站').trigger('keydown', { key: 'Home' })
    await nextTick()
    await row('印刷').trigger('keydown', { key: 'ArrowUp' })
    await row('印刷').trigger('keydown', { key: 'Enter' })
    await row('印刷').trigger('keydown', { key: 'q' })
    expect(clicks).toHaveLength(2)
    await row('印刷').trigger('focus')
    await row('印刷').trigger('keydown', { key: 'Escape' })
    expect(w.find('.pointer-events-none.absolute').exists()).toBe(false)
    await row('印刷').trigger('blur')
    // 斜率圖的 tooltip
    const s = mountIt({ mode: 'slope', height: 300 })
    await s.row('燒錄').trigger('mouseenter')
    expect(s.w.find('.pointer-events-none.absolute').text()).toContain('後：無資料')
    await s.row('新站').trigger('mouseenter')
    expect(s.w.find('.pointer-events-none.absolute').text()).toContain('前：無資料')
  })

  it('長名稱截斷；英文語系', () => {
    const long = mountIt({ data: [{ label: '非常非常非常非常非常非常非常非常非常長的工站名稱', before: 1, after: 2 }], width: 300 })
    expect(long.w.find('[data-row] text').text()).toMatch(/…$/)
    const en = mountIt({}, (n) => h(ChptConfigProvider, { locale: enUS }, () => n))
    expect(en.w.find('svg[role="group"]').attributes('aria-label')).toBe('Dumbbell chart: 5 items, 1 better, 1 worse, 1 unchanged')
    expect(en.row('手焊').attributes('aria-label')).toBe('手焊, Before: 980 ppm, After: 1,040 ppm, Change: +60 ppm (+6.1%) Worse')
    const one = mountIt({ data: [{ label: 'x', before: 1, after: 2 }], direction: 'none' }, (n) => h(ChptConfigProvider, { locale: enUS }, () => n))
    expect(one.w.find('svg[role="group"]').attributes('aria-label')).toBe('Dumbbell chart: 1 item')
  })
})

describe('DumbbellChart：選取合計、類別篩選、Esc 分層', () => {
  it('點兩列：v-model:selected、前後合計與變化、其他列淡化；再點一次取消', async () => {
    const { w, row, clicks } = mountIt()
    const inner = w.findComponent(DumbbellChart)
    await row('印刷').trigger('click')
    await row('手焊').trigger('click')
    expect(clicks.map((c) => c.label)).toEqual(['印刷', '手焊'])
    expect(inner.emitted('update:selected')!.at(-1)).toEqual([['印刷', '手焊']])
    expect(row('印刷').attributes('aria-pressed')).toBe('true')
    expect(row('包裝').attributes('aria-pressed')).toBe('false')
    expect(row('印刷').find('[data-selected-mark]').exists()).toBe(true)
    expect(row('包裝').attributes('style')).toContain('opacity: 0.35')
    const panel = w.find('[data-selection-summary]')
    expect(panel.find('[data-selection-count]').text()).toBe('已選 2 項')
    expect(panel.find('[data-selection-before]').text()).toBe('前合計 2,830 ppm')
    expect(panel.find('[data-selection-after]').text()).toBe('後合計 1,660 ppm')
    expect(panel.find('[data-selection-delta]').text()).toBe('變化 −1,170 ppm（−41.3%）')
    expect(panel.find('[data-selection-mean]').text()).toBe('平均變化 −585 ppm')
    await row('手焊').trigger('click')
    expect(inner.emitted('update:selected')!.at(-1)).toEqual([['印刷']])
    expect(w.find('[data-selection-mean]').exists()).toBe(false)
    expect(w.find('[aria-live="polite"]').text()).toBe('取消選取 手焊')
    await w.find('[data-clear-selection]').trigger('click')
    expect(inner.emitted('update:selected')!.at(-1)).toEqual([[]])
    expect(w.find('[data-selection-summary]').exists()).toBe(false)
  })

  it('只選缺值的列：只列筆數，不算合計', async () => {
    const { w, row } = mountIt({ selected: ['燒錄'] })
    expect(row('燒錄').attributes('data-selected')).toBe('true')
    expect(w.find('[data-selection-count]').text()).toBe('已選 1 項')
    expect(w.find('[data-selection-before]').exists()).toBe(false)
  })

  it('點摘要的「變差」只看變差的列；再點恢復', async () => {
    const { w, row } = mountIt()
    const inner = w.findComponent(DumbbellChart)
    const chip = w.find('[data-status-filter="worse"]')
    expect(chip.attributes('type')).toBe('button')
    await chip.trigger('click')
    expect(inner.emitted('update:statusFilter')!.at(-1)).toEqual(['worse'])
    expect(chip.attributes('aria-pressed')).toBe('true')
    expect(row('手焊').attributes('style')).toContain('opacity: 1')
    expect(row('印刷').attributes('style')).toContain('opacity: 0.35')
    expect(w.find('[aria-live="polite"]').text()).toBe('只看「變差」')
    await chip.trigger('click')
    expect(inner.emitted('update:statusFilter')!.at(-1)).toEqual([null])
    expect(row('印刷').attributes('style')).toContain('opacity: 1')
    // 持平為 0 時不顯示該按鈕
    const none = mountIt({ data: [{ label: 'a', before: 1, after: 2 }] })
    expect(none.w.find('[data-status-filter="same"]').exists()).toBe(false)
  })

  it('Esc 分層：先收 tooltip、再清除選取、最後取消篩選；Enter 切換選取；selectable=false', async () => {
    const { w, row } = mountIt({ selected: ['印刷'], statusFilter: 'better' })
    const inner = w.findComponent(DumbbellChart)
    await row('手焊').trigger('focus')
    expect(w.find('.pointer-events-none.absolute').exists()).toBe(true)
    await row('手焊').trigger('keydown', { key: 'Escape' })
    expect(w.find('.pointer-events-none.absolute').exists()).toBe(false)
    expect(inner.emitted('update:selected')).toBeUndefined()
    await row('手焊').trigger('keydown', { key: 'Escape' })
    expect(inner.emitted('update:selected')!.at(-1)).toEqual([[]])
    expect(w.find('[aria-live="polite"]').text()).toBe('已清除選取')
    await row('手焊').trigger('keydown', { key: 'Escape' })
    expect(inner.emitted('update:statusFilter')!.at(-1)).toEqual([null])
    await row('手焊').trigger('keydown', { key: 'Enter' })
    expect(inner.emitted('update:selected')!.at(-1)).toEqual([['手焊']])
    const off = mountIt({ selectable: false })
    await off.row('印刷').trigger('click')
    expect(off.clicks).toHaveLength(1)
    expect(off.w.findComponent(DumbbellChart).emitted('update:selected')).toBeUndefined()
    expect(off.row('印刷').attributes('aria-pressed')).toBeUndefined()
  })

  it('expose select / selection / selectionSummary', async () => {
    const { w } = mountIt()
    const vm = w.findComponent(DumbbellChart).vm as unknown as {
      select: (l: string[]) => void
      selection: () => DumbbellRow[]
      selectionSummary: () => Record<string, unknown> | null
    }
    expect(vm.selectionSummary()).toBeNull()
    vm.select(['手焊', '不存在', '包裝'])
    await nextTick()
    expect(vm.selection().map((r) => r.label)).toEqual(['手焊', '包裝'])
    expect(vm.selectionSummary()).toMatchObject({ count: 2, compared: 2, beforeSum: 1100, afterSum: 1160, delta: 60, worse: 1 })
  })

  it('掛載後才改 height 也會跟著變（autoResize 時也一樣）', async () => {
    for (const autoResize of [false, true]) {
      const w = mount(DumbbellChart, { props: { data, height: 300, autoResize }, attachTo: document.body })
      mounted.push(w)
      const height = () => w.find('svg[role="group"]').attributes('height')
      expect(height()).toBe('300')
      await w.setProps({ height: 420 })
      expect(height()).toBe('420')
    }
  })
})
