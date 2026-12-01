import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptMrpGrid from '@/components/library/ui/ChptMrpGrid.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const gross = ref([50, 100, 0, 120])
  const scheduled = ref([0, 40, 0, 0])
  const comp = () =>
    h(ChptMrpGrid, {
      periods: ['P1', 'P2', 'P3', 'P4'],
      gross: gross.value,
      'onUpdate:gross': (v: number[]) => (gross.value = v),
      scheduled: scheduled.value,
      'onUpdate:scheduled': (v: number[]) => (scheduled.value = v),
      onHand: 80,
      safetyStock: 20,
      leadTime: 1,
      partNo: 'PCB-1',
      description: '主機板',
      unit: '片',
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { gross, scheduled, inner: () => wrapper!.findComponent(ChptMrpGrid) }
}
const row = (k: string) => wrapper!.findAll(`[data-row="${k}"] td`).map((td) => td.text())

describe('ChptMrpGrid', () => {
  it('參數、六列數字、下單建議', () => {
    mountIt()
    expect(wrapper!.text()).toContain('PCB-1')
    expect(wrapper!.find('[data-params]').text()).toContain('80 片')
    expect(wrapper!.find('[data-rule]').text()).toBe('逐批（缺多少開多少）')
    expect(row('projected')).toEqual(['30', '20', '20', '20'])
    expect(row('net')).toEqual(['', '50', '', '120'])
    expect(row('plannedReceipt')).toEqual(['', '50', '', '120'])
    expect(row('plannedRelease')).toEqual(['50', '', '120', ''])
    expect(wrapper!.find('[data-cell="net:1"]').classes()).toContain('bg-warning-subtle')
    expect(wrapper!.find('[data-past-due]').exists()).toBe(false)
    expect(wrapper!.findAll('[data-action="release"] span:last-child').map((a) => a.text())).toEqual(['P1 下單 50 片（P2 收料）', 'P3 下單 120 片（P4 收料）'])
    expect(wrapper!.find('[data-input="gross:0"]').attributes('aria-label')).toBe('P1 毛需求')
  })

  it('修改毛需求與預計到貨', async () => {
    const { gross, scheduled } = mountIt()
    const g = wrapper!.find('[data-input="gross:2"]')
    ;(g.element as HTMLInputElement).value = '30'
    await g.trigger('change')
    expect(gross.value).toEqual([50, 100, 30, 120])
    expect(row('net')[2]).toBe('30')
    const s = wrapper!.find('[data-input="scheduled:3"]')
    ;(s.element as HTMLInputElement).value = '-5'
    await s.trigger('change')
    expect(scheduled.value).toEqual([0, 40, 0, 0])
    ;(s.element as HTMLInputElement).value = 'abc'
    await s.trigger('change')
    expect(scheduled.value[3]).toBe(0)
    ;(s.element as HTMLInputElement).value = '200'
    await s.trigger('change')
    expect(row('plannedReceipt')[3]).toBe('')
    expect(wrapper!.find('[data-actions]').text()).toContain('P1 下單')
  })

  it('逾期下單、批量規則文字、不能編輯', () => {
    mountIt({ leadTime: 2, lotRule: { kind: 'fixed', qty: 100 }, editable: ['scheduled'] })
    expect(wrapper!.find('[data-past-due] span:last-child').text()).toBe('照前置時間已經來不及下單：P2 的需求共 100 片，需要催料或趕工')
    expect(wrapper!.find('[data-action="past-due"]').text()).toContain('應該在第一期之前 1 期下單')
    expect(wrapper!.find('[data-rule]').text()).toBe('固定批量 100')
    expect(wrapper!.find('[data-input="gross:0"]').exists()).toBe(false)
    expect(wrapper!.find('[data-input="scheduled:0"]').exists()).toBe(true)
    wrapper!.unmount()
    mountIt({ lotRule: { kind: 'min', min: 200, multiple: 50 } })
    expect(wrapper!.find('[data-rule]').text()).toBe('最小批量 200，以 50 為倍數')
    wrapper!.unmount()
    mountIt({ lotRule: { kind: 'min', min: 200 }, unit: '' })
    expect(wrapper!.find('[data-rule]').text()).toBe('最小批量 200')
    expect(wrapper!.find('[data-params]').text()).toContain('80')
    wrapper!.unmount()
    mountIt({ lotRule: { kind: 'poq', periods: 2 } })
    expect(wrapper!.find('[data-rule]').text()).toBe('期間訂購量（一次開 2 期）')
  })

  it('不需要下單、沒有期間、expose、英文', () => {
    const { inner } = mountIt({ onHand: 10000 })
    expect(wrapper!.find('[data-actions]').text()).toContain('不需要下單')
    expect((inner().vm as unknown as { result: () => { actions: unknown[] } }).result().actions).toEqual([])
    wrapper!.unmount()
    mountIt({ periods: [] })
    expect(wrapper!.text()).toContain('沒有期間資料')
    wrapper!.unmount()
    mountIt({ leadTime: 2 }, enUS)
    expect(wrapper!.find('[data-action="past-due"]').text()).toContain('1 period before')
    expect(wrapper!.find('[data-params]').text()).toContain('2 periods')
  })
})
