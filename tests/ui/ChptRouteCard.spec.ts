import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptRouteCard from '@/components/library/ui/ChptRouteCard.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { RouteOp } from '@/components/library/shared/routeCard'

const OPS: RouteOp[] = [
  { id: 'smt', seq: 10, name: 'SMT', workCenter: 'SMT-2', good: 98, scrap: 2, operator: '陳' },
  { id: 'aoi', seq: 20, name: 'AOI', good: 50, scrap: 3 },
  { id: 'fct', seq: 30, name: 'FCT' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const ops = ref<RouteOp[]>(structuredClone(OPS))
  const comp = () =>
    h(ChptRouteCard, {
      ops: ops.value,
      'onUpdate:ops': (v: RouteOp[]) => (ops.value = v),
      orderQty: 100,
      operator: '王',
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { ops, inner: () => wrapper!.findComponent(ChptRouteCard) }
}
const op = (id: string) => wrapper!.find(`[data-op="${id}"]`)
const kpi = (k: string) => wrapper!.find(`[data-kpi-item="${k}"] dd`).text()

describe('ChptRouteCard', () => {
  it('KPI、各站數量、狀態與目前站', () => {
    mountIt({ title: 'WO-1' })
    expect(wrapper!.text()).toContain('工單 100 pcs')
    expect(wrapper!.find('[data-progress]').text()).toBe('1 / 3 站完成')
    expect(kpi('completed')).toBe('0 / 100')
    expect(kpi('rty')).toBe(`${((0.98 * 50) / 53 * 100).toFixed(1)}%`)
    expect(kpi('scrap')).toBe('5')
    expect(kpi('wip')).toBe('95') // AOI 45 + FCT 收到的 50
    expect(op('smt').attributes('data-status')).toBe('done')
    expect(op('smt').find('[data-yield]').text()).toBe('良率 98.0%')
    expect(op('smt').find('[data-qty]').text()).toContain('作業員：陳')
    expect(op('aoi').attributes('data-status')).toBe('running')
    expect(op('aoi').find('[data-qty]').text()).toContain('投入 98')
    expect(op('aoi').find('[aria-current="step"]').exists()).toBe(true)
    expect(op('fct').attributes('data-status')).toBe('waiting')
    expect(op('fct').find('[data-yield]').text()).toBe('良率 —')
    // 只有有在製的站能報工
    expect(op('smt').find('[data-report]').exists()).toBe(false)
    expect(op('aoi').find('[data-report]').exists()).toBe(true)
    expect(op('fct').find('[data-report]').exists()).toBe(true)
  })

  it('報工：預設帶入在製、超過與不合法時擋下', async () => {
    const { ops, inner } = mountIt()
    await op('aoi').find('[data-report]').trigger('click')
    expect((op('aoi').find('[data-good]').element as HTMLInputElement).value).toBe('45')
    await op('aoi').find('[data-scrap]').setValue('1')
    await op('aoi').find('[data-report-form]').trigger('submit')
    expect(op('aoi').find('[data-error]').text()).toBe('超過可報工數量（45）')
    await op('aoi').find('[data-good]').setValue('0')
    await op('aoi').find('[data-scrap]').setValue('0')
    await op('aoi').find('[data-report-form]').trigger('submit')
    expect(op('aoi').find('[data-error]').text()).toContain('請輸入 0 以上的整數')
    await op('aoi').find('[data-good]').setValue('')
    await op('aoi').find('[data-scrap]').setValue('')
    await op('aoi').find('[data-report-form]').trigger('submit')
    expect(op('aoi').find('[data-error]').exists()).toBe(true)
    await op('aoi').find('[data-good]').setValue('40')
    await op('aoi').find('[data-scrap]').setValue('2')
    await op('aoi').find('[data-report-form]').trigger('submit')
    expect(ops.value[1]).toMatchObject({ good: 90, scrap: 5, operator: '王' })
    const ev = inner().emitted('report')![0][0] as { opId: string; good: number; summary: { wip: number } }
    expect(ev).toMatchObject({ opId: 'aoi', good: 40, scrap: 2 })
    expect(op('aoi').find('[data-report-form]').exists()).toBe(false)
    expect(wrapper!.text()).toContain('AOI 報工：良品 40、不良 2')
    // 下一站的投入跟著增加
    expect(op('fct').find('[data-qty]').text()).toContain('投入 90')
    // 取消
    await op('aoi').find('[data-report]').trigger('click')
    await op('aoi').findAll('[data-report-form] button').at(1)!.trigger('click')
    expect(op('aoi').find('[data-report-form]').exists()).toBe(false)
  })

  it('超報警示、唯讀、沒有工序、沒有作業員、英文', async () => {
    mountIt({ ops: [{ id: 'x', seq: 1, name: 'X', good: 120 }], readonly: true })
    expect(wrapper!.find('[data-over]').text()).toBe('報工超過投入 20')
    expect(wrapper!.find('[data-report]').exists()).toBe(false)
    expect(kpi('yield')).toBe('100%')
    wrapper!.unmount()
    mountIt({ ops: [] })
    expect(wrapper!.text()).toContain('沒有工序')
    expect(kpi('yield')).toBe('—')
    wrapper!.unmount()
    const { ops } = mountIt({ operator: '' })
    await op('aoi').find('[data-report]').trigger('click')
    await op('aoi').find('[data-report-form]').trigger('submit')
    expect(ops.value[1].operator).toBeUndefined()
    const api = wrapper!.findComponent(ChptRouteCard).vm as unknown as { summary: () => { completed: number } }
    expect(api.summary().completed).toBe(0)
    wrapper!.unmount()
    mountIt({}, enUS)
    expect(wrapper!.find('[data-progress]').text()).toBe('1 of 3 steps done')
    expect(op('aoi').find('[data-status-badge]').text()).toBe('In progress')
  })
})
