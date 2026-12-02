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
