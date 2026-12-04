import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import SmedChart from '@/examples/SmedChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { SmedElement } from '@/examples/utils/smed'

const EL: SmedElement[] = [
  { id: 'a', name: '找模具', duration: 12, type: 'internal' },
  { id: 'b', name: '拆舊模', duration: 10, type: 'internal', fixed: true },
  { id: 'c', name: '清潔', duration: 4, type: 'internal' },
  { id: 'd', name: '送回', duration: 6, type: 'external', phase: 'after' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const elements = ref<SmedElement[]>(structuredClone(EL))
  const comp = () => h(SmedChart, { elements: elements.value, 'onUpdate:elements': (v: SmedElement[]) => (elements.value = v), width: 640, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { elements, inner: () => wrapper!.findComponent(SmedChart) }
}
const bar = (id: string) => wrapper!.find(`[data-item="${id}"]`)

describe('SmedChart', () => {
  it('摘要、停機區間、作業條、無障礙', () => {
    mountIt({ title: '換模', baseline: EL })
    expect(wrapper!.find('[data-downtime]').text()).toBe('26 分 → 26 分')
    expect(wrapper!.find('[data-reduction]').exists()).toBe(false)
    expect(wrapper!.find('[data-internal-share]').text()).toBe('81%')
    expect(wrapper!.find('[data-downtime-band]').exists()).toBe(true)
    expect(wrapper!.find('svg').attributes('aria-label')).toBe('換模：停機 26 分')
    expect(bar('a').attributes('role')).toBe('button')
    expect(bar('a').attributes('aria-pressed')).toBe('false')
    expect(bar('a').attributes('aria-label')).toBe('找模具，內部作業（要停機），12 分，人員 1。按 Enter 轉成外部作業')
    expect(bar('b').attributes('role')).toBe('img')
    expect(bar('b').attributes('tabindex')).toBeUndefined()
    expect(bar('b').attributes('aria-label')).toContain('無法轉成外部')
    expect(bar('d').attributes('data-type')).toBe('external')
    expect(bar('a').find('title').text()).toBe('找模具（12 分）')
    // 條上的文字在按鈕外（可能截斷，放在裡面會跟名稱對不上，WCAG 2.5.3）
    expect(bar('a').find('text').exists()).toBe(false)
    expect(wrapper!.find('[data-label="a"]').attributes('aria-hidden')).toBe('true')
    expect(wrapper!.find('[data-legend]').text()).toContain('點選或按 Enter')
  })

  it('點選與鍵盤切換、縮短比例、滑過', async () => {
    const { elements, inner } = mountIt({ baseline: EL })
    await bar('a').trigger('click')
    expect(elements.value.find((e) => e.id === 'a')!.type).toBe('external')
    expect((inner().emitted('toggle')![0][0] as { type: string }).type).toBe('external')
    expect(wrapper!.find('[data-downtime]').text()).toContain('26 分 → 14 分')
    expect(wrapper!.find('[data-reduction]').text()).toBe('縮短 46%')
    expect(wrapper!.text()).toContain('找模具 改為外部作業（不停機），停機時間 14 分')
    await bar('a').trigger('keydown', { key: 'Enter' })
    expect(elements.value.find((e) => e.id === 'a')!.type).toBe('internal')
    await bar('c').trigger('keydown', { key: ' ' })
    expect(elements.value.find((e) => e.id === 'c')!.type).toBe('external')
    // 改成變長：縮短比例是負的
    wrapper!.unmount()
    mountIt({ baseline: [{ id: 'x', name: 'x', duration: 10, type: 'internal' }] })
    expect(wrapper!.find('[data-reduction]').text()).toBe('增加 160%')
    // 固定作業點了沒反應
    await bar('b').trigger('click')
    expect(inner().emitted('toggle')).toBeUndefined()
    await bar('a').trigger('mouseenter')
    expect(bar('c').find('rect').attributes('fill-opacity')).toBe('0.55')
    expect(bar('a').find('rect').attributes('fill-opacity')).toBe('1')
    await bar('a').trigger('mouseleave')
    expect(bar('c').find('rect').attributes('fill-opacity')).toBe('1')
  })

  it('唯讀、人員名稱、空狀態、expose、英文', async () => {
    const { inner } = mountIt({ readonly: true, crewLabels: ['阿明'], elements: [...EL, { id: 'z', name: 'B 做', duration: 3, type: 'internal', crew: 1 }] })
    expect(bar('a').attributes('role')).toBe('img')
    await bar('a').trigger('click')
    expect(inner().emitted('update:elements')).toBeUndefined()
    expect(wrapper!.find('svg').text()).toContain('阿明')
    expect(wrapper!.find('svg').text()).toContain('人員 2')
    expect(wrapper!.find('[data-legend]').text()).not.toContain('點選')
    const api = inner().vm as unknown as { layout: () => { lanes: number }; reduction: () => number | null }
    expect(api.layout().lanes).toBe(2)
    expect(api.reduction()).toBeNull()
    wrapper!.unmount()
    mountIt({ elements: [] })
    expect(wrapper!.text()).toContain('沒有換線作業')
    wrapper!.unmount()
    mountIt({ elements: [], emptyText: '—' })
    expect(wrapper!.text()).toContain('—')
    wrapper!.unmount()
    mountIt({ autoResize: true, unit: 's' }, enUS)
    expect(wrapper!.find('[data-downtime]').text()).toBe('26 s')
    // 範例只有繁中文字：外層是英文語系時，範例自己的文字仍是中文
    expect(wrapper!.text()).toMatch(/[\u4e00-\u9fff]/)
  })
})
