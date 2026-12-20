import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ReliabilityGrowthChart from '@/components/library/charts/ReliabilityGrowthChart.vue'
import ChptInputNumber from '@/components/library/ui/ChptInputNumber.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const FAILS = [4, 62, 110, 164, 223, 286, 352, 422, 495, 571, 649, 730, 866, 960, 1141, 1340, 1709, 1961, 2235, 2530, 2847]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(ReliabilityGrowthChart, { props: { failures: FAILS, endTime: 3000, changePoints: [900], mtbfTarget: 500, ...props }, attachTo: document.body }))
const changes = () => w!.emitted('update:changePoints') ?? []

describe('ReliabilityGrowthChart', () => {
  it('摘要、目標推估、分段、擬合線、改善點、推估線', () => {
    mountIt({ title: 'B2' })
    expect(w!.find('h3').text()).toBe('B2')
    expect(w!.find('[data-summary]').text()).toContain('21')
    expect(w!.find('[data-beta]').text()).toBe('0.41（成長中）')
    expect(w!.find('[data-inst-mtbf]').text()).toBe('355 小時')
    expect(w!.find('[data-cum-mtbf]').text()).toBe('143 小時')
    expect(w!.find('[data-target]').text()).toMatch(/^照目前趨勢，累積到 5,3\d\d 小時 可達目標 MTBF 500 小時/)
    expect(w!.findAll('[data-segment]')).toHaveLength(2)
    expect(w!.find('[data-segment="0"]').text()).toContain('0.73')
    expect(w!.findAll('[data-fit]')).toHaveLength(2)
    expect(w!.findAll('[data-change-mark]')).toHaveLength(1)
    expect(w!.findAll('[data-point]')).toHaveLength(21)
    expect(w!.find('[data-projection]').attributes('d')).toMatch(/^M/)
    expect(w!.find('[data-target-mark]').text()).toBe('MTBF 500 小時')
    expect(w!.find('[data-plot]').attributes('aria-label')).toContain('1 個改善點')
  })

  it('移除、輸入、點圖面加入改善點', async () => {
    mountIt()
    await w!.find('[data-remove-change]').trigger('click')
    expect(changes()[0]).toEqual([[]])
    expect(w!.text()).toContain('已移除 900 小時 的改善點')
    const input = w!.findComponent(ChptInputNumber)
    const btn = () => w!.find('[data-add-change-btn]')
    expect(btn().attributes('disabled')).toBeDefined()
    for (const bad of [900, 3000, 0]) {
      input.vm.$emit('update:modelValue', bad)
      await nextTick()
      expect(btn().attributes('disabled')).toBeDefined()
    }
    input.vm.$emit('update:modelValue', 300)
    await nextTick()
    await btn().trigger('click')
    expect(changes()[1]).toEqual([[300, 900]])
    // 點圖面：jsdom 的 getBoundingClientRect 是 0，clientX 對應到繪圖區的 x
    const ev = new MouseEvent('click')
    Object.defineProperty(ev, 'clientX', { value: 0 })
    w!.find('[data-hit]').element.dispatchEvent(ev)
    await nextTick()
    expect(changes()[2]).toEqual([[2.7, 900]])
  })

  it('目標已達到、達不到、無法推估；持平', () => {
    mountIt({ mtbfTarget: 100 })
    expect(w!.find('[data-target]').text()).toBe('已達到目標 MTBF 100 小時')
    w!.unmount()
    // 只用一段時 β < 1；把改善點放在最後一次故障之後，最後一段沒有故障
    mountIt({ changePoints: [2900] })
    expect(w!.find('[data-target]').text()).toBe('最後一段故障太少，無法推估何時達到目標')
    expect(w!.find('[data-beta]').text()).toBe('—')
    expect(w!.find('[data-inst-mtbf]').text()).toBe('—')
    expect(w!.find('[data-segment="1"]').text()).toContain('故障太少')
    w!.unmount()
    // β ≈ 1：兩次故障 100、200，終點 385
    mountIt({ failures: [100, 200], endTime: 385, changePoints: [], mtbfTarget: 1000 })
    expect(w!.find('[data-beta]').text()).toContain('持平')
    expect(w!.find('[data-target]').text()).toContain('達不到目標')
    w!.unmount()
    mountIt({ failures: [500, 800, 900], endTime: null, changePoints: [], mtbfTarget: null })
    expect(w!.find('[data-beta]').text()).toContain('惡化中')
    expect(w!.find('[data-target]').exists()).toBe(false)
  })

  it('唯讀、空狀態、expose、英文', () => {
    mountIt({ readonly: true, unit: 'h' })
    expect(w!.find('[data-hit]').exists()).toBe(false)
    expect(w!.find('[data-add-change]').exists()).toBe(false)
    expect(w!.find('[data-remove-change]').exists()).toBe(false)
    expect(w!.find('[data-cum-mtbf]').text()).toBe('143 h')
    const vm = w!.vm as unknown as { segments: () => unknown[]; current: () => { beta: number } }
    expect(vm.segments()).toHaveLength(2)
    expect(vm.current().beta).toBeCloseTo(0.414, 2)
    w!.unmount()
    mountIt({ failures: [] })
    expect(w!.text()).toContain('沒有故障資料')
    expect(w!.find('[data-plot]').exists()).toBe(false)
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(ReliabilityGrowthChart, { failures: FAILS, endTime: 3000 }) }) })
    expect(w.find('[data-beta]').text()).toMatch(/\(improving\)$/)
  })
})

describe('ReliabilityGrowthChart 互動', () => {
  const at = (k: number) => {
    const c = w!.find(`[data-point="${k}"]`)
    return [Number(c.attributes('cx')), Number(c.attributes('cy'))] as const
  }
  const mouse = async (type: string, x: number, y: number) => {
    w!.find('[data-hover-area]').element.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }))
    await nextTick()
  }

  it('滑過故障點顯示提示：第幾次、累計與瞬時 MTBF、所屬區段', async () => {
    mountIt()
    const [x, y] = at(4)
    await mouse('mousemove', x + 2, y - 2)
    const hover = w!.emitted('point-hover')![0][0] as { count: number; time: number; cumMtbf: number; segment: number; instMtbf: number }
    expect(hover).toMatchObject({ index: 4, count: 5, time: 223, segment: 0 })
    expect(hover.cumMtbf).toBeCloseTo(44.6)
    expect(hover.instMtbf).toBeGreaterThan(0)
    const tip = w!.find('[data-tooltip]').text()
    expect(tip).toContain('第 5 次故障')
    expect(tip).toContain('累積運轉 223 小時')
    expect(tip).toContain('累計 MTBF 45 小時')
    expect(tip).toContain('第 1 段')
    expect(w!.find('[data-point="4"]').attributes('r')).toBe('5.5')
    w!.find('[data-plot]').element.dispatchEvent(new MouseEvent('mouseleave'))
    await nextTick()
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
  })

  it('點故障點選取（不加改善點）、再點取消；點空白處仍加改善點', async () => {
    mountIt()
    const [x, y] = at(10)
    await mouse('click', x, y)
    expect(w!.emitted('point-click')).toHaveLength(1)
    expect(w!.emitted('update:selected')![0]).toEqual([10])
    expect(changes()).toHaveLength(0)
    expect(w!.find('[data-selected-text]').text()).toContain('已選第 11 次故障（649 小時）')
    expect(w!.find('[data-point="10"]').attributes('r')).toBe('6')
    await mouse('click', x, y)
    expect(w!.emitted('update:selected')![1]).toEqual([null])
    await w!.setProps({ selected: 2 })
    expect(w!.find('[data-selected-text]').text()).toContain('第 3 次故障')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(w!.emitted('update:selected')![2]).toEqual([null])
  })

  it('區段強調：滑過表格列或點按鈕，其他段變淡', async () => {
    mountIt()
    await w!.find('[data-segment="1"]').trigger('mouseenter')
    const fits = () => w!.findAll('[data-fit]').map((p) => p.attributes('stroke-opacity'))
    expect(fits()).toEqual(['0.2', '1'])
    expect(w!.find('[data-point="0"]').attributes('fill-opacity')).toBe('0.25')
    await w!.find('[data-segment="1"]').trigger('mouseleave')
    expect(fits()).toEqual(['1', '1'])
    await w!.find('[data-segment-focus="0"]').trigger('click')
    expect(w!.emitted('segment-click')![0]).toEqual([0])
    expect(fits()).toEqual(['1', '0.2'])
    expect(w!.find('[data-focus-text]').text()).toContain('強調第 1 段')
    await w!.find('[data-clear-focus]').trigger('click')
    expect(w!.find('[data-focus-text]').exists()).toBe(false)
  })

  it('鍵盤：左右逐次故障、Enter 選取、C 設／取消改善點、Esc 分層', async () => {
    mountIt()
    const svg = w!.find('[data-plot]')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    await svg.trigger('keydown', { key: 'ArrowRight' })
    const hovers = () => w!.emitted('point-hover')!.map((e) => (e[0] as { index: number } | null)?.index ?? null)
    expect(hovers()).toEqual([0, 1])
    expect(w!.text()).toContain('第 2 次故障：62 小時，累計 MTBF 31 小時')
    await svg.trigger('keydown', { key: 'c' })
    expect(changes()[0]).toEqual([[62, 900]])
    await svg.trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('update:selected')![0]).toEqual([1])
    await svg.trigger('keydown', { key: 'End' })
    expect(hovers().pop()).toBe(20)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(hovers().pop()).toBeNull()
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w!.emitted('update:selected')![1]).toEqual([null])
    // 改善點已存在時 C 是取消
    w!.unmount()
    mountIt({ changePoints: [649] })
    const svg2 = w!.find('[data-plot]')
    for (let i = 0; i < 11; i++) await svg2.trigger('keydown', { key: 'ArrowRight' })
    await svg2.trigger('keydown', { key: 'C' })
    expect(changes()[0]).toEqual([[]])
  })

  it('唯讀時可以滑過、選取，但鍵盤 C 不加改善點', async () => {
    mountIt({ readonly: true })
    expect(w!.find('[data-hover-area]').exists()).toBe(true)
    const svg = w!.find('[data-plot]')
    expect(svg.attributes('aria-label')).not.toContain('C 在這次故障')
    await svg.trigger('keydown', { key: 'Home' })
    await svg.trigger('keydown', { key: 'c' })
    expect(changes()).toHaveLength(0)
    await svg.trigger('keydown', { key: 'Enter' })
    expect(w!.emitted('update:selected')![0]).toEqual([0])
    const vm = w!.vm as unknown as { point: (k: number) => { time: number } | null }
    expect(vm.point(3)!.time).toBe(164)
    expect(vm.point(99)).toBeNull()
  })
})
