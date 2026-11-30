import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import CumulativeFlowChart from '@/components/library/charts/CumulativeFlowChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { CfdPoint, CfdSnapshot } from '@/components/library/charts/utils/cumulativeFlow'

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
  const e = new Event('pointermove', { bubbles: true })
  Object.defineProperty(e, 'clientX', { value: x })
  el.dispatchEvent(e)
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
    expect((wrapper!.find('[data-tooltip]').element as HTMLElement).style.bottom).not.toBe('') // 靠右邊界：提示框貼底
    await rect.trigger('pointerleave')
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
