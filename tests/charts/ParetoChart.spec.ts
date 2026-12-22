import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ParetoChart from '@/components/library/charts/ParetoChart.vue'
import type { ParetoChartDatum, ParetoInputItem } from '@/components/library/charts/ParetoChart.vue'
import { ChptConfigProvider, enUS } from '@/components/library'
import { installFakeLayout, type FakeLayout } from './fakeLayout'

/** 容器的寬度（jsdom 沒有版面，用假版面） */
const WIDTH = 600

const ROWS: ParetoInputItem[] = [
  { name: 'B類', count: 30 },
  { name: 'A類', count: 50 },
  { name: 'D類', count: 5 },
  { name: 'C類', count: 15 },
]

let layout: FakeLayout
let warn: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  layout = installFakeLayout()
  layout.setWidth(WIDTH)
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

async function mountPareto(props: Record<string, unknown> = {}) {
  const wrapper = mount(ParetoChart, {
    props: { paretoInputData: ROWS, ...props },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

describe('ParetoChart', () => {
  describe('資料處理', () => {
    it('依數量降序排列，並把尾巴併成「其他」', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 80 })

      const data = wrapper.emitted('update:paretoData')!.at(-1)![0] as Array<{
        name: string
        cumulative: number
      }>
      // A(50) B(累積 80 達標) 之後的 C、D 併成「其他」
      expect(data.map((d) => d.name)).toEqual(['A類', 'B類', '其他'])
      expect(data.map((d) => d.cumulative)).toEqual([50, 80, 100])
      wrapper.unmount()
    })

    it('percentage 是個別佔比，cumulative 是累積百分比', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })

      const data = wrapper.emitted('update:paretoData')!.at(-1)![0] as Array<{
        name: string
        percentage: number
        cumulative: number
      }>
      expect(data.map((d) => d.percentage)).toEqual([50, 30, 15, 5])
      expect(data.map((d) => d.cumulative)).toEqual([50, 80, 95, 100])
      wrapper.unmount()
    })

    it('閾值改變後重新分組', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      expect(wrapper.findAll('rect.bar')).toHaveLength(4)

      await wrapper.setProps({ cumulativeThreshold: 50 })
      await flushPromises()

      // A 一項就達到 50%，其餘併成「其他」
      expect(wrapper.findAll('rect.bar')).toHaveLength(2)
      wrapper.unmount()
    })

    it('過濾掉沒有名稱或數量不合法的資料', async () => {
      const wrapper = await mountPareto({
        cumulativeThreshold: 100,
        paretoInputData: [
          { name: 'ok', count: 10 },
          { name: '', count: 5 },
          { name: 'negative', count: -3 },
          { name: 'notNumber', count: 'x' },
        ] as unknown as ParetoInputItem[],
      })

      const data = wrapper.emitted('update:paretoData')!.at(-1)![0] as Array<{ name: string }>
      expect(data.map((d) => d.name)).toEqual(['ok'])
      wrapper.unmount()
    })

    it('名稱是數字時會轉成字串（否則算標籤空間會得到 NaN）', async () => {
      const wrapper = await mountPareto({
        cumulativeThreshold: 100,
        paretoInputData: [{ name: 12, count: 10 }] as unknown as ParetoInputItem[],
      })

      const data = wrapper.emitted('update:paretoData')!.at(-1)![0] as Array<{ name: string }>
      expect(data[0].name).toBe('12')
      // margin 沒有變成 NaN，圖表照樣畫出來
      expect(wrapper.findAll('rect.bar')).toHaveLength(1)
      wrapper.unmount()
    })
  })

  describe('渲染', () => {
    it('每筆資料一根長條，並標上數量', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })

      expect(wrapper.findAll('rect.bar')).toHaveLength(4)
      expect(wrapper.findAll('text.bar-label').map((t) => t.text())).toEqual([
        '50',
        '30',
        '15',
        '5',
      ])
      wrapper.unmount()
    })

    it('畫出累積折線、點與百分比標籤', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })

      expect(wrapper.find('path.cumulative-line').exists()).toBe(true)
      expect(wrapper.findAll('circle.cumulative-dot')).toHaveLength(4)
      expect(wrapper.findAll('text.cumulative-label').map((t) => t.text())).toEqual([
        '50.0%',
        '80.0%',
        '95.0%',
        '100.0%',
      ])
      wrapper.unmount()
    })

    it('畫出閾值參考線與標籤', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 75, thresholdLabel: '門檻' })

      expect(wrapper.find('line.threshold-line').exists()).toBe(true)
      expect(wrapper.find('text.threshold-label').text()).toBe('75% 門檻')
      wrapper.unmount()
    })

    it('X 軸刻度為類別名稱，右軸為百分比', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })

      expect(wrapper.findAll('.x-axis .tick text').map((t) => t.text())).toEqual([
        'A類',
        'B類',
        'C類',
        'D類',
      ])
      const right = wrapper.findAll('.y-axis-right .tick text').map((t) => t.text())
      expect(right).toContain('100%')
      wrapper.unmount()
    })

    it('chartWidth 為 0 時採用容器寬度', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      expect(wrapper.find('svg').attributes('width')).toBe(String(WIDTH))

      const fixed = await mountPareto({ cumulativeThreshold: 100, chartWidth: 300 })
      expect(fixed.find('svg').attributes('width')).toBe('300')

      wrapper.unmount()
      fixed.unmount()
    })

    it('colorScheme 決定長條顏色，依序輪替', async () => {
      const wrapper = await mountPareto({
        cumulativeThreshold: 100,
        colorScheme: ['#111111', '#222222'],
      })

      const fills = wrapper.findAll('rect.bar').map((b) => b.attributes('fill'))
      expect(fills[0]).toBe('#111111')
      expect(fills[1]).toBe('#222222')
      // 顏色用完會從頭再來
      expect(fills[2]).toBe('#111111')
      wrapper.unmount()
    })

    it('hover 長條會改變不透明度（感應區是整欄，滑過時其他長條變淡）', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      const bar = wrapper.find('rect.bar')
      const other = wrapper.findAll('rect.bar')[1]

      expect(bar.attributes('opacity')).toBe('0.8')
      await wrapper.findAll('rect.bar-hit')[0].trigger('mousemove')
      expect(bar.attributes('opacity')).toBe('1')
      expect(other.attributes('opacity')).toBe('0.3')
      await wrapper.find('svg.pc-svg').trigger('mouseleave')
      expect(bar.attributes('opacity')).toBe('0.8')
      expect(other.attributes('opacity')).toBe('0.8')
      wrapper.unmount()
    })
  })

  describe('互動', () => {
    it('滑過顯示 tooltip（數量、佔比、累積），發 bar-hover；點擊切換選取並發 bar-click', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      await wrapper.findAll('rect.bar-hit')[1].trigger('mousemove')
      const tip = wrapper.find('[data-tooltip]')
      expect(tip.text()).toContain('B類')
      expect(wrapper.find('[data-tooltip-count]').text()).toBe('數量：30 （佔 30%）')
      expect(wrapper.find('[data-tooltip-cumulative]').text()).toBe('累積百分比：80%')
      expect(wrapper.emitted('bar-hover')!.at(-1)![0]).toMatchObject({ name: 'B類', index: 1, count: 30 })
      expect(wrapper.find('line.cumulative-guide').attributes('opacity')).toBe('0.8')

      await wrapper.findAll('rect.bar-hit')[1].trigger('click')
      expect(wrapper.emitted('update:selected')!.at(-1)).toEqual(['B類'])
      expect(wrapper.emitted('bar-click')!.at(-1)![0]).toMatchObject({ name: 'B類', cumulative: 80 })
      await wrapper.find('svg.pc-svg').trigger('mouseleave')
      expect(wrapper.find('[data-tooltip]').exists()).toBe(false)
      expect(wrapper.emitted('bar-hover')!.at(-1)).toEqual([null])
      // 選取的長條保持亮、加框，其他變淡
      const bars = wrapper.findAll('rect.bar')
      expect(bars[1].attributes('opacity')).toBe('1')
      expect(bars[1].attributes('stroke-width')).toBe('2')
      expect(bars[0].attributes('opacity')).toBe('0.3')
      // 再點一次取消
      await wrapper.findAll('rect.bar-hit')[1].trigger('click')
      expect(wrapper.emitted('update:selected')!.at(-1)).toEqual([null])
      wrapper.unmount()
    })

    it('鍵盤：可聚焦、方向鍵逐項、Enter 選取、Esc 先關提示再取消選取；selected prop 同步', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      const svg = wrapper.find('svg.pc-svg')
      expect(svg.attributes('tabindex')).toBe('0')
      expect(svg.attributes('aria-label')).toBe('柏拉圖：共 4 項，最多為 A類，前 3 項佔 95.0%。可用左右鍵逐項查看，Enter 選取，Esc 取消')
      await svg.trigger('keydown', { key: 'ArrowRight' })
      expect(wrapper.find('p[aria-live]').text()).toBe('A類：50，佔 50%，累積 50%')
      await svg.trigger('keydown', { key: 'End' })
      expect(wrapper.find('p[aria-live]').text()).toBe('D類：5，佔 5%，累積 100%')
      await svg.trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('update:selected')!.at(-1)).toEqual(['D類'])
      await svg.trigger('keydown', { key: 'Escape' })
      expect(wrapper.find('[data-tooltip]').exists()).toBe(false)
      await svg.trigger('keydown', { key: 'Escape' })
      expect(wrapper.emitted('update:selected')!.at(-1)).toEqual([null])

      await wrapper.setProps({ selected: 'C類' })
      expect(wrapper.findAll('rect.bar')[2].attributes('stroke-width')).toBe('2')
      expect((wrapper.vm as unknown as { selected: () => string | null }).selected()).toBe('C類')
      wrapper.unmount()
    })
  })

  describe('空狀態', () => {
    it('沒有資料時顯示 emptyText，不畫圖', async () => {
      const wrapper = await mountPareto({ paretoInputData: [], emptyText: '沒有資料' })

      expect(wrapper.text()).toContain('沒有資料')
      expect(wrapper.find('svg.bar').exists()).toBe(false)
      expect(wrapper.findAll('rect.bar')).toHaveLength(0)
      wrapper.unmount()
    })

    it('數量全為 0 時視為空資料', async () => {
      const wrapper = await mountPareto({ paretoInputData: [{ name: 'A', count: 0 }] })

      expect(wrapper.findAll('rect.bar')).toHaveLength(0)
      wrapper.unmount()
    })
  })

  describe('統計資訊', () => {
    it('顯示總量、類型數、閾值與 Top3 佔比', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100, showStatistics: true })

      const text = wrapper.text()
      expect(text).toContain('100') // 總數量
      expect(text).toContain('A類') // 最大項
      // Top3 = 50 + 30 + 15 = 95
      expect(text).toContain('95.0%')
      wrapper.unmount()
    })

    it('showStatistics=false 時不顯示', async () => {
      const wrapper = await mountPareto({ showStatistics: false, statisticsTitle: '統計區' })
      expect(wrapper.text()).not.toContain('統計區')
      wrapper.unmount()
    })

    it('標籤文字可自訂', async () => {
      const wrapper = await mountPareto({
        countLabel: '缺陷總數',
        typeLabel: '缺陷種類',
        maxLabel: '最嚴重',
      })

      const text = wrapper.text()
      expect(text).toContain('缺陷總數')
      expect(text).toContain('缺陷種類')
      expect(text).toContain('最嚴重')
      wrapper.unmount()
    })
  })

  describe('事件', () => {
    it('繪製完成後發出 chart-rendered，帶上處理後的資料', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })

      const rendered = wrapper.emitted('chart-rendered')!
      expect(rendered).toBeTruthy()
      const data = rendered.at(-1)![0] as Array<{ name: string }>
      expect(data).toHaveLength(4)
      wrapper.unmount()
    })

    it('事件改名為 kebab-case 後，舊的 @chartRendered 監聽仍接得到', async () => {
      // 模板裡 @chartRendered 與 @chart-rendered 都編譯成 onChartRendered
      const onChartRendered = vi.fn()
      const wrapper = mount(ParetoChart, {
        props: { paretoInputData: ROWS, cumulativeThreshold: 100 },
        attrs: { onChartRendered },
        attachTo: document.body,
      })
      await flushPromises()
      expect(onChartRendered).toHaveBeenCalled()
      wrapper.unmount()
    })

    it('資料換掉後重新發出 update:paretoData', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      const before = wrapper.emitted('update:paretoData')!.length

      await wrapper.setProps({ paretoInputData: [{ name: 'X', count: 1 }] })
      await flushPromises()

      expect(wrapper.emitted('update:paretoData')!.length).toBeGreaterThan(before)
      expect(wrapper.findAll('rect.bar')).toHaveLength(1)
      wrapper.unmount()
    })
  })

  describe('生命週期', () => {
    it('卸載時取消還沒做的重畫，也不再監看容器', async () => {
      const wrapper = await mountPareto()
      vi.useFakeTimers()
      layout.setWidth(500)
      await layout.frames(1)
      expect(vi.getTimerCount()).toBe(1)
      wrapper.unmount()
      expect(vi.getTimerCount()).toBe(0)
      expect(layout.observing()).toBe(0)
    })

    it('掛載時容器藏著：先照預設寬度畫，顯示時馬上換成容器的寬度', async () => {
      layout.setWidth(0)
      const wrapper = await mountPareto()
      expect(wrapper.find('.pc-svg').attributes('width')).toBe('600')
      vi.useFakeTimers()
      layout.setWidth(380)
      await layout.frames(1)
      await vi.advanceTimersByTimeAsync(0)
      expect(wrapper.find('.pc-svg').attributes('width')).toBe('380')
      wrapper.unmount()
    })
  })

  describe('版面', () => {
    const shift = (el: Element) => (el.getAttribute('transform') ?? '').match(/translate\((-?[\d.]+),\s*(-?[\d.]+)\)/)!.slice(1).map(Number)
    const ticks = (wrapper: Awaited<ReturnType<typeof mountPareto>>, side: string) =>
      wrapper.findAll(`.y-axis-${side} .tick`).map((t) => shift(t.element)[1]).sort((a, b) => a - b)

    it('圖矮的時候刻度變少，相鄰的數字不會疊在一起', async () => {
      for (const chartHeight of [180, 240, 400]) {
        const wrapper = await mountPareto({ chartHeight })
        for (const side of ['left', 'right']) {
          const at = ticks(wrapper, side)
          expect(at.length).toBeGreaterThanOrEqual(2)
          const gaps = at.slice(1).map((y, i) => y - at[i])
          expect(Math.min(...gaps), `${chartHeight} ${side}`).toBeGreaterThanOrEqual(12)
        }
        wrapper.unmount()
      }
    })

    it('項目名稱長時下緣留得夠；非常長也至少留一半給長條', async () => {
      const bottomOf = async (name: string, chartHeight: number) => {
        const wrapper = await mountPareto({ chartHeight, paretoInputData: [{ name, count: 9 }, { name: '其他', count: 3 }] })
        const innerHeight = shift(wrapper.find('.x-axis').element)[1]
        const bottom = Number(wrapper.find('.pc-svg').attributes('height')) - 20 - innerHeight
        wrapper.unmount()
        return bottom
      }
      // 放得下就橫著寫，不必斜
      expect(await bottomOf('空焊', 400)).toBeLessThan(40)
      const long = await bottomOf('連接器端子共平面度不良品'.repeat(3), 400)
      expect(long).toBeGreaterThan(85)
      expect(await bottomOf('很長的不良原因名稱'.repeat(6), 240)).toBeLessThanOrEqual(120)
    })

    it('數字很大時，左邊的軸標題讓開刻度', async () => {
      const wrapper = await mountPareto({ paretoInputData: [{ name: '空焊', count: 12_500_000 }, { name: '短路', count: 3_000_000 }] })
      const title = wrapper.findAll('.pc-svg text').find((t) => t.attributes('transform') === 'rotate(-90)')!
      const widest = Math.max(...wrapper.findAll('.y-axis-left .tick text').map((t) => t.text().length)) * 5
      expect(Math.abs(Number(title.attributes('y')))).toBeGreaterThan(widest + 9)
      const left = shift(wrapper.find('.pc-svg > g').element)[0]
      expect(left).toBeGreaterThan(Math.abs(Number(title.attributes('y'))))
      wrapper.unmount()
    })
  })

  describe('對外方法', () => {
    it('defineExpose 提供 forceRerender / updateParetoData / paretoData', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      const vm = wrapper.vm as unknown as Record<string, unknown>

      expect(typeof vm.forceRerender).toBe('function')
      expect(typeof vm.updateParetoData).toBe('function')
      expect(Array.isArray(vm.paretoData)).toBe(true)
      expect((vm.paretoData as unknown[]).length).toBe(4)
      wrapper.unmount()
    })
  })

  describe('跟著大小與參數重畫', () => {
    const fills = (w: VueWrapper) => w.findAll('rect.bar').map((b) => b.attributes('fill'))

    it('第一個畫面就是容器的寬度；容器變了，停下來之後跟著重畫', async () => {
      layout.setWidth(437)
      const wrapper = mount(ParetoChart, { props: { paretoInputData: ROWS }, attachTo: document.body })
      await nextTick()
      const svg = wrapper.find('.pc-svg')
      expect(svg.attributes('width')).toBe('437')
      await layout.frames(1)

      vi.useFakeTimers()
      layout.setWidth(800)
      await layout.frames(1)
      expect(svg.attributes('width')).toBe('437')
      await vi.advanceTimersByTimeAsync(100)
      expect(svg.attributes('width')).toBe('800')
      wrapper.unmount()
    })

    it('chartWidth、chartHeight、門檻、顏色、文字改了馬上重畫，圖還是同一個（鍵盤焦點不會掉）', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      const svg = wrapper.find('.pc-svg').element as SVGSVGElement
      svg.focus()
      await wrapper.setProps({ chartWidth: 320, chartHeight: 300 })
      expect([svg.getAttribute('width'), svg.getAttribute('height')]).toEqual(['320', '300'])
      await wrapper.setProps({ colorScheme: ['#123456'] })
      expect(new Set(fills(wrapper))).toEqual(new Set(['#123456']))
      await wrapper.setProps({ yAxisLeftLabel: '件數', thresholdLabel: '目標' })
      expect(wrapper.find('.y-axis-left .axis-title').text()).toBe('件數')
      expect(wrapper.find('.threshold-label').text()).toBe('100% 目標')
      const y = Number(wrapper.find('.threshold-line').attributes('y1'))
      await wrapper.setProps({ cumulativeThreshold: 50, paretoInputData: [{ name: 'A', count: 6 }, { name: 'B', count: 4 }] })
      expect(Number(wrapper.find('.threshold-line').attributes('y1'))).toBeGreaterThan(y)
      expect(wrapper.findAll('.x-axis .tick text').map((t) => t.text())).toEqual(['A', 'B'])
      expect(document.activeElement).toBe(svg)
      expect(wrapper.find('.pc-svg').element).toBe(svg)
      wrapper.unmount()
    })

    it('換語系：軸標題、「其他」、摘要一起換', async () => {
      const locale = ref<unknown>(undefined)
      const wrapper = mount({ render: () => h(ChptConfigProvider, { locale: locale.value as never }, () => h(ParetoChart, { paretoInputData: ROWS })) }, { attachTo: document.body })
      await flushPromises()
      const names = () => wrapper.findAll('.x-axis .tick text').map((t) => t.text())
      expect(names()).toEqual(['A類', 'B類', '其他'])
      locale.value = enUS
      await flushPromises()
      expect(names()).toEqual(['A類', 'B類', 'Other'])
      expect(wrapper.find('.y-axis-left .axis-title').text()).toBe(enUS.pareto.count)
      wrapper.unmount()
    })

    it('容器放大：chart-rendered 與新的寬度一起發；內容沒變不再發 update:paretoData', async () => {
      const wrapper = await mountPareto()
      const updates = wrapper.emitted('update:paretoData')!.length
      expect(updates).toBe(1)
      expect(wrapper.emitted('chart-rendered')).toHaveLength(1)
      await wrapper.setProps({ chartWidth: 900 })
      expect(wrapper.emitted('chart-rendered')).toHaveLength(2)
      expect(wrapper.emitted('update:paretoData')).toHaveLength(updates)
      wrapper.unmount()
    })

    it('使用端每次渲染都給新陣列、又把結果存回去：不會一直重發', async () => {
      const seen: ParetoChartDatum[][] = []
      const last = ref<ParetoChartDatum[]>([])
      let renders = 0
      const Parent = {
        render() {
          renders += 1
          return h('div', { 'data-n': last.value.length }, [
            h(ParetoChart, {
              paretoInputData: ROWS.map((r) => ({ ...r })),
              colorScheme: ['#111111'],
              'onUpdate:paretoData': (rows: ParetoChartDatum[]) => {
                seen.push(rows)
                last.value = rows
              },
            }),
          ])
        },
      }
      const wrapper = mount(Parent, { attachTo: document.body })
      await flushPromises()
      await flushPromises()
      expect(seen).toHaveLength(1)
      expect(renders).toBeLessThan(5)
      wrapper.unmount()
    })
  })

  describe('併起來的那一項', () => {
    const names = (w: VueWrapper) => (w.emitted('update:paretoData')!.at(-1)![0] as ParetoChartDatum[]).map((d) => d.name)

    it('otherLabel 可以換名稱', async () => {
      const wrapper = await mountPareto({ otherLabel: '其餘項目' })
      expect(names(wrapper)).toEqual(['A類', 'B類', '其餘項目'])
      wrapper.unmount()
    })

    it('統計用併起來之前的項目算：類型數、最大項、前三項都不受影響', async () => {
      const rows = [{ name: '其他', count: 40 }, { name: 'A', count: 30 }, { name: 'B', count: 15 }, { name: 'C', count: 10 }, { name: 'D', count: 5 }]
      const wrapper = await mountPareto({ cumulativeThreshold: 30, paretoInputData: rows })
      expect(names(wrapper)).toEqual(['A', '其他'])
      const stats = wrapper.find('.statistics').text()
      expect(stats).toMatch(/類型數:\s*5/)
      expect(stats).toMatch(/最大項:\s*A/)
      expect(stats).toMatch(/55\.0%/) // A + B + C
      expect(wrapper.find('.pc-svg').attributes('aria-label')).toContain('共 5 項，最多為 A')
      wrapper.unmount()
    })
  })

  describe('載入中', () => {
    it('loading：顯示載入文字、不畫圖；載完才發 chart-rendered', async () => {
      const wrapper = await mountPareto({ loading: true, loadingText: '讀取中' })
      expect(wrapper.find('[data-loading]').attributes('role')).toBe('status')
      expect(wrapper.text()).toContain('讀取中')
      expect(wrapper.find('.pc-svg').exists()).toBe(false)
      expect(wrapper.emitted('chart-rendered')).toBeUndefined()
      await wrapper.setProps({ loading: false })
      expect(wrapper.find('.pc-svg').attributes('width')).toBe(String(WIDTH))
      expect(wrapper.emitted('chart-rendered')).toHaveLength(1)
      wrapper.unmount()
    })
  })

  describe('提示框', () => {
    it('enableTooltip=false 又沒有插槽：什麼都不顯示（原本會有一個空的框）', async () => {
      const wrapper = await mountPareto({ enableTooltip: false })
      await wrapper.findAll('rect.bar-hit')[0].trigger('mousemove')
      expect(wrapper.findAll('[data-export-ignore].absolute')).toHaveLength(0)
      expect(wrapper.emitted('bar-hover')).toHaveLength(1)
      wrapper.unmount()
    })

    it('enableTooltip=false 但有插槽：照樣顯示插槽的內容', async () => {
      const wrapper = mount(ParetoChart, {
        props: { paretoInputData: ROWS, enableTooltip: false },
        slots: { tooltip: ({ tooltipData }: { tooltipData: { name: string } }) => h('b', { 'data-own': '' }, tooltipData.name) },
        attachTo: document.body,
      })
      await flushPromises()
      await wrapper.findAll('rect.bar-hit')[1].trigger('mousemove')
      expect(wrapper.find('[data-own]').text()).toBe('B類')
      wrapper.unmount()
    })

    it('滑過的那一項在新資料裡不見了：收起提示並通知離開；還在的話維持同一項', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      await wrapper.findAll('rect.bar-hit')[1].trigger('mousemove')
      await wrapper.setProps({ paretoInputData: [{ name: 'B類', count: 90 }, { name: 'A類', count: 5 }] })
      expect(wrapper.find('[data-tooltip]').text()).toContain('B類')
      expect(wrapper.find('[data-tooltip-count]').text()).toContain('90')
      await wrapper.setProps({ paretoInputData: [{ name: 'A類', count: 5 }] })
      expect(wrapper.find('[data-tooltip]').exists()).toBe(false)
      expect(wrapper.emitted('bar-hover')!.at(-1)).toEqual([null])
      wrapper.unmount()
    })
  })

  describe('文字放得下才標', () => {
    const MANY = Array.from({ length: 30 }, (_, i) => ({ name: `項目${i + 1}`, count: 3000 - i * 37 }))
    const labels = (w: VueWrapper, name: string) => w.findAll(`text.${name}`).length

    it('長條多、圖窄時，數字與百分比隔幾個標一個，不會疊在一起', async () => {
      const wide = await mountPareto({ paretoInputData: MANY, cumulativeThreshold: 100, chartWidth: 2400 })
      expect([labels(wide, 'bar-label'), labels(wide, 'cumulative-label')]).toEqual([30, 30])
      wide.unmount()
      const narrow = await mountPareto({ paretoInputData: MANY, cumulativeThreshold: 100, chartWidth: 500 })
      const shown = narrow.findAll('text.bar-label')
      expect(shown.length).toBeLessThan(15)
      const xs = shown.map((t) => Number(t.attributes('x')))
      const gap = Math.min(...xs.slice(1).map((v, i) => v - xs[i]))
      expect(gap).toBeGreaterThan(28) // 「3,000」11px 約 28 寬
      narrow.unmount()
    })

    it('累積點剛好在長條頂端時，數量改寫在長條裡，不和點、百分比疊在一起', async () => {
      const counts = [100, 66, 60, 20, 10] // 第二項：66% 高的長條、累積 64.8%
      const wrapper = await mountPareto({ cumulativeThreshold: 100, paretoInputData: counts.map((count, i) => ({ name: `N${i}`, count })) })
      const top = wrapper.findAll('rect.bar').map((b) => Number(b.attributes('y')))
      const dot = wrapper.findAll('circle.cumulative-dot').map((c) => Number(c.attributes('cy')))
      const at = wrapper.findAll('text.bar-label').map((t) => Number(t.attributes('y')))
      expect(Math.abs(dot[1] - top[1])).toBeLessThan(10)
      expect(at[1]).toBeGreaterThan(Math.max(dot[1], top[1]) + 10)
      ;[0, 2, 3, 4].forEach((i) => expect(at[i]).toBeCloseTo(top[i] - 5))
      wrapper.unmount()
    })

    it('數量都是整數時，刻度沒有小數；有小數的資料照樣標小數', async () => {
      const ticksOf = async (counts: number[]) => {
        const w = await mountPareto({ cumulativeThreshold: 100, paretoInputData: counts.map((count, i) => ({ name: `N${i}`, count })) })
        const out = w.findAll('.y-axis-left .tick text').map((t) => t.text())
        w.unmount()
        return out
      }
      expect((await ticksOf([2, 1])).every((t) => /^\d+$/.test(t))).toBe(true)
      expect((await ticksOf([1.5, 0.5])).some((t) => t.includes('.'))).toBe(true)
    })
  })

  describe('資料有問題時', () => {
    it('略過的筆數在開發模式提醒一次', async () => {
      const wrapper = await mountPareto({ paretoInputData: [...ROWS, { name: '', count: 1 }, { name: 'X', count: NaN }] })
      const mine = () => warn.mock.calls.filter(([m]) => String(m).includes('[ParetoChart]'))
      expect(mine()).toEqual([[expect.stringContaining('2 筆')]])
      await wrapper.setProps({ chartWidth: 300 })
      expect(mine()).toHaveLength(1)
      wrapper.unmount()
    })

    it('同名的合成一根（加總），不會疊在一起', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100, paretoInputData: [{ name: 'A', count: 3 }, { name: 'B', count: 4 }, { name: 'A', count: 3 }] })
      expect(wrapper.findAll('text.bar-label').map((t) => t.text())).toEqual(['6', '4'])
      wrapper.unmount()
    })
  })

  describe('手動更新', () => {
    it('直接改陣列內容後 updateParetoData()：重新計算、通知並重畫', async () => {
      const rows = ROWS.map((r) => ({ ...r }))
      const wrapper = mount(ParetoChart, { props: { paretoInputData: rows, cumulativeThreshold: 100 }, attachTo: document.body })
      await flushPromises()
      const vm = wrapper.vm as unknown as { updateParetoData: () => Promise<void>; forceRerender: () => Promise<void> }
      rows[0].count = 300
      await vm.updateParetoData()
      expect(wrapper.find('text.bar-label').text()).toBe('300')
      expect(wrapper.emitted('update:paretoData')).toHaveLength(2)

      // 內容沒變也照樣通知（使用端是主動要求更新的）
      const drawn = wrapper.emitted('chart-rendered')!.length
      await vm.updateParetoData()
      expect(wrapper.emitted('update:paretoData')).toHaveLength(3)
      expect(wrapper.emitted('chart-rendered')!.length).toBe(drawn + 1)
      await vm.forceRerender()
      expect(wrapper.emitted('chart-rendered')!.length).toBe(drawn + 2)
      wrapper.unmount()
    })
  })
})
