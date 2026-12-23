import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import CumulativeFlowChart from '@/components/library/charts/CumulativeFlowChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { CfdPoint, CfdSnapshot } from '@/components/library/charts/utils/cumulativeFlow'
import { mouse, pointer } from './plotMouse'

const STAGES = ['待辦', '加工', '完成']
const DATA: CfdSnapshot[] = [
  { date: '2026-01-01', counts: { 待辦: 5, 加工: 4, 完成: 0 } },
  { date: '2026-01-02', counts: { 待辦: 5, 加工: 6, 完成: 2 } },
  { date: '2026-01-03', counts: { 待辦: 5, 加工: 6, 完成: 6 } },
  { date: '2026-01-04', counts: { 待辦: 5, 加工: 5, 完成: 11 } },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const comp = () => h(CumulativeFlowChart, { data: DATA, stages: STAGES, width: 640, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return () => wrapper!.findComponent(CumulativeFlowChart)
}

async function move(el: Element, x: number) {
  mouse(el, 'mousemove', x, 60)
  await nextTick()
}

describe('CumulativeFlowChart', () => {
  it('帶狀、摘要、圖例與瓶頸', () => {
    mountIt({ title: '流量', unit: '張' })
    expect(wrapper!.findAll('[data-band]').map((b) => b.attributes('data-band'))).toEqual(STAGES)
    expect(wrapper!.find('[data-band="完成"]').attributes('d')).toMatch(/^M/)
    expect(wrapper!.find('[data-avg-wip]').text()).toBe('5.3 張')
    expect(wrapper!.find('[data-throughput]').text()).toBe('3.7 張/天')
    expect(wrapper!.find('[data-lead-time]').text()).toBe('1.4 天')
    expect(wrapper!.find('[data-bottleneck]').text()).toBe('加工（4 → 5）')
    expect(wrapper!.find('[data-stage="加工"] [data-bottleneck-tag]').exists()).toBe(true)
    expect(wrapper!.find('[data-note]').text()).toContain('1.5 天') // 圖上量到的平均交期 1.45 → 1.5
    expect(wrapper!.find('svg').attributes('aria-label')).toBe('流量')
    expect(wrapper!.find('svg').attributes('aria-valuetext')).toBe('2026-01-01：待辦 5、加工 4、完成 0。WIP 4，這天到達的完成需要 1.5 天')
    expect(wrapper!.find('[data-cursor]').exists()).toBe(false)
  })

  it('滑過顯示游標與提示框', async () => {
    mountIt()
    const rect = wrapper!.find('.cfd-focus')
    await move(rect.element, 44)
    expect(wrapper!.find('[data-cursor]').exists()).toBe(true)
    expect(wrapper!.find('[data-tooltip]').text()).toContain('2026-01-01')
    expect(wrapper!.find('[data-lead-mark]').exists()).toBe(true)
    expect(wrapper!.find('[data-cursor]').text()).toContain('WIP 4')
    expect(wrapper!.find('[data-cursor]').text()).toContain('交期 ≈ 1.5 天')
    await move(rect.element, 630)
    expect(wrapper!.find('[data-tooltip]').text()).toContain('2026-01-04')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('尚未全部完成')
    expect(wrapper!.find('[data-lead-mark]').exists()).toBe(false)
    // 靠右邊界：提示框放在游標左邊，整條 WIP 線都要讓開
    const { style } = wrapper!.find('[data-tooltip]').element as HTMLElement
    expect(style.right).not.toBe('')
    const [y1, y2] = ['y1', 'y2'].map((a) => Number(wrapper!.find('[data-wip-mark]').attributes(a)))
    expect(parseFloat(style.getPropertyValue('--tip-y'))).toBeCloseTo((y1 + y2) / 2, 3)
    expect(parseFloat(style.getPropertyValue('--tip-h'))).toBeCloseTo(y2 - y1, 3)
    await rect.trigger('mouseleave')
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    // 圖例滑過時其他帶狀變淡
    await wrapper!.find('[data-stage="加工"]').trigger('mouseenter')
    expect(wrapper!.find('[data-band="待辦"]').attributes('fill-opacity')).toBe('0.25')
    expect(wrapper!.find('[data-band="加工"]').attributes('fill-opacity')).toBe('0.85')
    await wrapper!.find('[data-stage="加工"]').trigger('mouseleave')
    expect(wrapper!.find('[data-band="待辦"]').attributes('fill-opacity')).toBe('0.85')
  })

  it('鍵盤與選取', async () => {
    const inner = mountIt()
    const svg = wrapper!.find('svg')
    await svg.trigger('focus')
    expect(wrapper!.find('[data-tooltip]').text()).toContain('2026-01-01')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(svg.attributes('aria-valuenow')).toBe('1')
    await svg.trigger('keydown', { key: 'ArrowUp' })
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect(svg.attributes('aria-valuenow')).toBe('0')
    await svg.trigger('keydown', { key: 'PageUp' })
    expect(svg.attributes('aria-valuenow')).toBe('3')
    await svg.trigger('keydown', { key: 'PageDown' })
    expect(svg.attributes('aria-valuenow')).toBe('0')
    await svg.trigger('keydown', { key: 'End' })
    await svg.trigger('keydown', { key: 'Enter' })
    expect((inner().emitted('select')![0][0] as CfdPoint).date).toBe('2026-01-04')
    await svg.trigger('keydown', { key: 'Home' })
    await svg.trigger('keydown', { key: ' ' })
    expect((inner().emitted('select')![1][0] as CfdPoint).date).toBe('2026-01-01')
    await wrapper!.find('.cfd-focus').trigger('click')
    expect(inner().emitted('select')).toHaveLength(3)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    await svg.trigger('keydown', { key: 'x' })
    await svg.trigger('focus')
    await svg.trigger('blur')
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
  })

  it('沒有資料、單日、自訂顏色、expose、英文', () => {
    mountIt({ data: [] })
    expect(wrapper!.text()).toContain('沒有流量資料')
    wrapper!.unmount()
    mountIt({ data: [], emptyText: '尚無資料' })
    expect(wrapper!.text()).toContain('尚無資料')
    wrapper!.unmount()
    mountIt({ data: DATA.slice(0, 1) })
    expect(wrapper!.find('[data-throughput]').text()).toBe('—')
    expect(wrapper!.find('[data-lead-time]').text()).toBe('—')
    expect(wrapper!.find('[data-bottleneck]').text()).toBe('沒有堆積')
    expect(wrapper!.find('[data-note]').exists()).toBe(false)
    wrapper!.unmount()
    const inner = mountIt({ stageColors: ['rgb(1, 2, 3)'], startStage: '待辦', autoResize: true }, enUS)
    expect(wrapper!.find('[data-band="待辦"]').attributes('style')).toContain('rgb(1, 2, 3)')
    expect(wrapper!.find('[data-avg-wip]').text()).toBe('10.3 pcs')
    expect(wrapper!.find('[data-bottleneck]').text()).toBe('加工 (4 → 5)')
    expect(wrapper!.find('svg').attributes('aria-label')).toBe('Cumulative flow')
    const api = inner().vm as unknown as { points: () => CfdPoint[]; summary: () => { days: number } }
    expect(api.points()).toHaveLength(4)
    expect(api.summary().days).toBe(3)
  })
})

describe('CumulativeFlowChart：區間、選定日期、圖例釘選', () => {
  async function ptr(target: EventTarget, type: string, x: number) {
    if (type.startsWith('pointer')) pointer(target, type, x, 60)
    else mouse(target, type, x, 60)
    await nextTick()
  }

  it('拖曳選取一段期間：區間帶、摘要與 range-select；拖曳後的 click 不算選定日期', async () => {
    const inner = mountIt()
    const rect = wrapper!.find('.cfd-focus').element
    await ptr(rect, 'pointerdown', 44)
    await ptr(rect, 'pointermove', 431)
    expect(wrapper!.find('[data-range-band]').classes()).toContain('is-dragging')
    await ptr(rect, 'pointerup', 431)
    await ptr(rect, 'click', 431)
    expect(inner().emitted('update:range')!.at(-1)).toEqual([['2026-01-01', '2026-01-03']])
    const s = inner().emitted('range-select')![0][0] as { arrived: number; completed: number; wipChange: number; throughput: number }
    expect(s).toMatchObject({ from: '2026-01-01', to: '2026-01-03', arrived: 8, completed: 6, wipChange: 2, throughput: 3 })
    expect(inner().emitted('select')).toBeUndefined()
    const band = wrapper!.find('[data-range-band]')
    expect(band.classes()).not.toContain('is-dragging')
    expect(Number(band.attributes('x'))).toBeCloseTo(44, 0)
    expect(wrapper!.find('[data-range-dates]').text()).toBe('2026-01-01 – 2026-01-03（2 天）')
    expect(wrapper!.find('[data-range-arrived]').text()).toBe('8 件')
    expect(wrapper!.find('[data-range-completed]').text()).toBe('6 件')
    expect(wrapper!.find('[data-range-wip]').text()).toBe('+2')
    expect(wrapper!.find('[data-range-bottleneck]').text()).toContain('加工')
    await wrapper!.find('[data-clear-range]').trigger('click')
    expect(inner().emitted('update:range')!.at(-1)).toEqual([null])
    expect(wrapper!.find('[data-range-summary]').exists()).toBe(false)
    expect(wrapper!.find('[aria-live="polite"]').text()).toBe('已清除')
  })

  it('原地點一下選定那一天（再點取消）；受控 selected 與 range', async () => {
    const inner = mountIt({ selected: '2026-01-02', range: ['2026-01-04', '2026-01-02'] })
    expect(wrapper!.find('[data-selected-day]').exists()).toBe(true)
    expect(wrapper!.find('[data-range-dates]').text()).toContain('2026-01-02 – 2026-01-04')
    const rect = wrapper!.find('.cfd-focus').element
    await ptr(rect, 'pointerdown', 237)
    await ptr(rect, 'pointerup', 237)
    await ptr(rect, 'click', 237)
    expect((inner().emitted('select')![0][0] as CfdPoint).date).toBe('2026-01-02')
    expect(inner().emitted('update:selected')!.at(-1)).toEqual([null])
    expect(wrapper!.find('[data-selected-day]').exists()).toBe(false)
    await ptr(rect, 'mousemove', 624)
    await ptr(rect, 'click', 624)
    expect(inner().emitted('update:selected')!.at(-1)).toEqual(['2026-01-04'])
    expect(wrapper!.find('[aria-live="polite"]').text()).toBe('已選定 2026-01-04')
    await wrapper!.setProps({ range: ['2099-01-01', '2026-01-02'] })
  })

  it('Shift + ←→ 延伸區間；Esc 依序收起提示、清除區間、清除日期', async () => {
    const inner = mountIt()
    const svg = wrapper!.find('svg')
    await svg.trigger('focus')
    await svg.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    await svg.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    expect(inner().emitted('update:range')!.at(-1)).toEqual([['2026-01-01', '2026-01-03']])
    await svg.trigger('keydown', { key: 'ArrowLeft', shiftKey: true })
    expect(inner().emitted('update:range')!.at(-1)).toEqual([['2026-01-01', '2026-01-02']])
    await svg.trigger('keydown', { key: 'Enter' })
    expect(inner().emitted('update:selected')!.at(-1)).toEqual(['2026-01-02'])
    await svg.trigger('keydown', { key: 'Escape' })
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    expect(wrapper!.find('[data-range-summary]').exists()).toBe(true)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(wrapper!.find('[data-range-summary]').exists()).toBe(false)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(inner().emitted('update:selected')!.at(-1)).toEqual([null])
    // 一般方向鍵後，Shift 重新以目前位置為起點
    await svg.trigger('keydown', { key: 'ArrowRight' })
    await svg.trigger('keydown', { key: 'ArrowRight', shiftKey: true })
    expect(inner().emitted('update:range')!.at(-1)).toEqual([['2026-01-03', '2026-01-04']])
  })

  it('滑鼠或手指叫出來的提示框，按 Esc 先收提示框，不連外面的對話框一起關', async () => {
    mountIt()
    await move(wrapper!.find('.cfd-focus').element, 300)
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(true)
    const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    wrapper!.find('svg').element.dispatchEvent(esc)
    await nextTick()
    expect(esc.defaultPrevented).toBe(true)
    expect(wrapper!.find('[data-tooltip]').exists()).toBe(false)
    expect(wrapper!.find('[data-cursor]').exists()).toBe(false)
  })

  it('提示框附上各階段與前一天的差異；第一天沒有', async () => {
    mountIt()
    const rect = wrapper!.find('.cfd-focus').element
    await ptr(rect, 'mousemove', 44)
    expect(wrapper!.find('[data-stage-delta]').exists()).toBe(false)
    await ptr(rect, 'mousemove', 237)
    expect(wrapper!.findAll('[data-stage-delta]').map((d) => d.text())).toEqual(['±0', '+2', '+2'])
    await ptr(rect, 'mousemove', 624)
    expect(wrapper!.findAll('[data-stage-delta]').map((d) => d.text())).toEqual(['±0', '−1', '+5'])
  })

  it('點圖例釘選一個階段（再點取消）；expose range / selectRange', async () => {
    const inner = mountIt()
    const pin = wrapper!.find('[data-pin-stage="加工"]')
    await pin.trigger('click')
    expect(pin.attributes('aria-pressed')).toBe('true')
    expect(wrapper!.find('[data-band="待辦"]').attributes('fill-opacity')).toBe('0.25')
    await pin.trigger('click')
    expect(wrapper!.find('[data-band="待辦"]').attributes('fill-opacity')).toBe('0.85')
    const vm = inner().vm as unknown as { range: () => { completed: number } | null; selectRange: (a: string | null, b?: string) => void }
    expect(vm.range()).toBeNull()
    vm.selectRange('2026-01-02', '2026-01-04')
    await nextTick()
    expect(vm.range()).toMatchObject({ completed: 9 })
    vm.selectRange(null)
    await nextTick()
    expect(vm.range()).toBeNull()
  })
})
