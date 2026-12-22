import { describe, expect, it, beforeEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import ParetoChart from '@/components/library/charts/ParetoChart.vue'
import type { ParetoInputItem } from '@/components/library/charts/ParetoChart.vue'

/**
 * 這個元件用一連串 setTimeout 延遲繪製（為了等 Modal 裡的容器定尺寸），
 * 因此測試要自己推進時間；容器尺寸在 jsdom 一律為 0，也必須先 stub，
 * 否則 drawParetoChart 會一直重試而畫不出東西。
 */
const VIEWPORT = { width: 600, height: 400 }

function stubContainerSize(): void {
  Element.prototype.getBoundingClientRect = function (): DOMRect {
    return {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      top: 0,
      left: 0,
      right: VIEWPORT.width,
      bottom: VIEWPORT.height,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect
  }
}

const ROWS: ParetoInputItem[] = [
  { name: 'B類', count: 30 },
  { name: 'A類', count: 50 },
  { name: 'D類', count: 5 },
  { name: 'C類', count: 15 },
]

/**
 * 掛載並推進所有延遲繪製。
 *
 * 掛載後的流程是 setTimeout(300) → updateParetoData
 * → setTimeout(150) → drawParetoChart，所以要多推幾輪。
 */
async function mountPareto(props: Record<string, unknown> = {}) {
  const wrapper = mount(ParetoChart, {
    props: { paretoInputData: ROWS, ...props },
    attachTo: document.body,
  })
  await settle()
  return wrapper
}

/** 把所有待處理的 timer 與 microtask 跑完 */
async function settle(): Promise<void> {
  for (let i = 0; i < 6; i++) {
    await vi.advanceTimersByTimeAsync(400)
    await nextTick()
  }
}

beforeEach(() => {
  stubContainerSize()
  vi.useFakeTimers()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('ParetoChart', () => {
  describe('資料處理', () => {
    it('依數量降序排列，並把尾巴歸為 Other', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 80 })

      const data = wrapper.emitted('update:paretoData')!.at(-1)![0] as Array<{
        name: string
        cumulative: number
      }>
      // A(50) B(累積 80 達標) 之後的 C、D 併成 Other
      expect(data.map((d) => d.name)).toEqual(['A類', 'B類', 'Other'])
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
      await settle()

      // A 一項就達到 50%，其餘併成 Other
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
      expect(wrapper.find('svg').attributes('width')).toBe(String(VIEWPORT.width))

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
      await settle()
      expect(onChartRendered).toHaveBeenCalled()
      wrapper.unmount()
    })

    it('資料換掉後重新發出 update:paretoData', async () => {
      const wrapper = await mountPareto({ cumulativeThreshold: 100 })
      const before = wrapper.emitted('update:paretoData')!.length

      await wrapper.setProps({ paretoInputData: [{ name: 'X', count: 1 }] })
      await settle()

      expect(wrapper.emitted('update:paretoData')!.length).toBeGreaterThan(before)
      expect(wrapper.findAll('rect.bar')).toHaveLength(1)
      wrapper.unmount()
    })
  })

  describe('生命週期', () => {
    it('卸載後不再有待處理的延遲繪製', async () => {
      const wrapper = await mountPareto()
      wrapper.unmount()

      // 卸載時所有 timer 都該被取消
      expect(vi.getTimerCount()).toBe(0)
    })

    it('容器一直沒有尺寸時，重試不會在卸載後繼續', async () => {
      // 讓容器永遠是 0 尺寸，逼 drawParetoChart 走重試分支
      Element.prototype.getBoundingClientRect = function (): DOMRect {
        return { width: 0, height: 0, toJSON: () => ({}) } as DOMRect
      }

      const wrapper = mount(ParetoChart, {
        props: { paretoInputData: ROWS },
        attachTo: document.body,
      })
      await settle()

      // 重試迴圈確實在跑
      expect(vi.getTimerCount()).toBeGreaterThan(0)

      wrapper.unmount()
      expect(vi.getTimerCount()).toBe(0)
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
      expect(await bottomOf('空焊', 400)).toBe(48)
      // 10px 的字 12 個，旋轉 45 度後高約 85
      expect(await bottomOf('連接器端子共平面度不良品', 400)).toBeGreaterThan(85)
      expect(await bottomOf('很長的不良原因名稱'.repeat(6), 240)).toBe(120)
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
})
