import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptPmSchedule from '@/components/library/ui/ChptPmSchedule.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { PmPlan, PmRecord } from '@/components/library/shared/pm'

const day = (n: number) => new Date(2026, 10, 20 + n, 9, 0).getTime() // 2026-11-20 + n
const NOW = day(0)
const PLANS: PmPlan[] = [
  { id: 'clean', equipment: '印刷機', title: '鋼板清洗', everyDays: 7, owner: '小明' },
  { id: 'nozzle', equipment: '貼片機', title: '吸嘴保養', everyUsage: 1000, usageUnit: '次', currentUsage: 1950, usagePerDay: 100 },
  { id: 'oven', equipment: '回焊爐', title: '爐膛清潔', everyDays: 30 },
]
const RECORDS: PmRecord[] = [
  { id: 'c1', planId: 'clean', date: day(-12), by: '小明', result: 'ok' },
  { id: 'c2', planId: 'clean', date: day(-4), by: '小明', result: 'issue', note: '缺角' }, // 晚 1 天
  { id: 'n1', planId: 'nozzle', date: day(-8), usage: 1000 },
  { id: 'o1', planId: 'oven', date: day(-40) },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const model = ref<PmRecord[]>(structuredClone(RECORDS))
  const view = ref<string | undefined>(undefined)
  const comp = () =>
    h(ChptPmSchedule, {
      plans: PLANS,
      modelValue: model.value,
      'onUpdate:modelValue': (v: PmRecord[]) => (model.value = v),
      now: NOW,
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  const inner = () => wrapper!.findComponent(ChptPmSchedule)
  return { model, view, inner }
}
const plan = (id: string) => wrapper!.find(`[data-plan="${id}"]`)

describe('ChptPmSchedule', () => {
  it('依設備分組，狀態、摘要與達成率', () => {
    mountIt()
    expect(wrapper!.findAll('[data-equipment]').map((s) => s.attributes('data-equipment'))).toEqual(['印刷機', '貼片機', '回焊爐'])
    expect(plan('clean').attributes('data-status')).toBe('due') // 下次 11-23，剩 3 天
    expect(plan('clean').find('[data-next-date]').text()).toContain('2026-11-23 · 剩 3 天')
    expect(plan('clean').text()).toContain('每 7 天 · 負責：小明')
    expect(plan('nozzle').attributes('data-status')).toBe('due')
    expect(plan('nozzle').find('[data-next-usage]').text()).toContain('1,950 / 2,000 次 · 剩 50')
    expect(plan('oven').attributes('data-status')).toBe('overdue')
    expect(plan('oven').find('[data-next-date]').text()).toContain('逾期 10 天')
    expect(wrapper!.find('[data-count="overdue"]').text()).toBe('逾期 1')
    expect(wrapper!.find('[data-count="due"]').text()).toBe('即將到期 2')
    // 達成率：nozzle n1 在 1,000 次時完成（準時）、clean c2 晚 1 天、oven 逾期未做 → 1 / 3
    expect(wrapper!.find('[data-compliance]').text()).toContain('1 / 3 次準時')
    expect(wrapper!.find('[data-rate]').text()).toBe('33.3%')
  })

  it('寬限天數讓晚 1 天的算準時；紀錄顯示每次是否準時', async () => {
    mountIt({ toleranceDays: 1 })
    expect(wrapper!.find('[data-compliance]').text()).toContain('2 / 3 次準時')
    await plan('clean').find('[data-history]').trigger('click')
    const rows = plan('clean').findAll('[data-record]')
    expect(rows.map((r) => r.attributes('data-record'))).toEqual(['c2', 'c1'])
    expect(rows[0].text()).toContain('發現異常')
    expect(rows[0].find('[data-ontime]').text()).toBe('準時')
    await wrapper!.setProps({})
    await plan('clean').find('[data-history]').trigger('click')
    expect(plan('clean').find('[data-records]').exists()).toBe(false)
  })

  it('登錄完成：表單預填，寫回紀錄並更新狀態', async () => {
    const { model, inner } = mountIt()
    await plan('nozzle').find('[data-complete]').trigger('click')
    const form = plan('nozzle').find('[data-form]')
    expect((form.find('[data-date]').element as HTMLInputElement).value).toBe('2026-11-20')
    expect((form.find('[data-usage]').element as HTMLInputElement).value).toBe('1950')
    await form.find('[data-by]').setValue(' 志豪 ')
    await form.find('[data-result]').setValue('issue')
    await form.find('[data-note]').setValue('更換 3 支')
    await form.trigger('submit')
    const rec = model.value[model.value.length - 1]
    expect(rec).toMatchObject({ planId: 'nozzle', usage: 1950, by: '志豪', result: 'issue', note: '更換 3 支', date: NOW })
    expect(inner().emitted('complete')![0][1]).toMatchObject({ id: 'nozzle' })
    await nextTick()
    expect(plan('nozzle').attributes('data-status')).toBe('ok')
    expect(plan('nozzle').find('[data-form]').exists()).toBe(false)
    expect(wrapper!.text()).toContain('已登錄「吸嘴保養」完成')
  })

  it('檢查日期與用量；不合法時不寫回', async () => {
    const { model, inner } = mountIt()
    await plan('nozzle').find('[data-complete]').trigger('click')
    const form = plan('nozzle').find('[data-form]')
    await form.find('[data-usage]').setValue('900')
    await form.trigger('submit')
    expect(form.find('[role="alert"]').text()).toBe('用量讀值不能小於上一次保養')
    await form.find('[data-usage]').setValue('')
    await form.find('[data-date]').setValue('2026-11-01')
    await form.trigger('submit')
    expect(form.find('[role="alert"]').text()).toBe('完成日期不能早於上一次保養')
    expect(model.value).toHaveLength(RECORDS.length)
    const api = inner().vm as unknown as { complete: (id: string, i?: object) => unknown; states: () => unknown[]; compliance: () => { total: number } }
    expect(api.complete('clean', { date: day(2) })).toBeNull()
    expect(api.complete('missing')).toBeNull()
    expect(api.complete('clean', { date: 'bad' })).toBeNull()
    expect(api.states()).toHaveLength(3)
    expect(api.compliance().total).toBe(3)
    // 過去的日期（不是今天）照原樣記
    const ok = api.complete('oven', { date: '2026-11-18' }) as PmRecord
    expect(ok.date).toBe(new Date(2026, 10, 18).getTime())
    expect(ok.usage).toBeNull()
    // 取消
    await plan('clean').find('[data-complete]').trigger('click')
    await plan('clean').findAll('[data-form] button').at(1)!.trigger('click')
    expect(plan('clean').find('[data-form]').exists()).toBe(false)
  })

  it('月曆：預定、推估、逾期與已完成；換月', async () => {
    const { inner } = mountIt()
    await wrapper!.find('[data-view="month"]').trigger('click')
    expect(inner().emitted('update:view')![0]).toEqual(['month'])
    expect(wrapper!.find('[data-month-title]').text()).toBe('2026 年 11 月')
    const cell = (k: string) => wrapper!.find(`td[data-day="${k}"]`)
    expect(cell('2026-11-16').find('[data-item="done"]').text()).toContain('鋼板清洗')
    expect(cell('2026-11-23').find('[data-item="planned"]').text()).toContain('鋼板清洗')
    expect(cell('2026-11-21').find('[data-item="estimated"]').text()).toContain('吸嘴保養') // 剩 50 次、每天 100
    expect(cell('2026-11-10').find('[data-item="overdue"]').text()).toContain('爐膛清潔')
    expect(cell('2026-11-23').attributes('aria-label')).toBe('2026-11-23，1 項')
    // 窄螢幕的清單只列有項目的日子
    expect(wrapper!.findAll('[data-agenda]').map((d) => d.attributes('data-agenda'))).toContain('2026-11-23')
    await wrapper!.find('[data-next-month]').trigger('click')
    expect(inner().emitted('update:month')![0]).toEqual(['2026-12'])
    expect(wrapper!.find('[data-month-title]').text()).toBe('2026 年 12 月')
    expect(wrapper!.find('td[data-day="2026-11-30"]').exists()).toBe(true)
    await wrapper!.find('[data-prev]').trigger('click')
    await wrapper!.find('[data-prev]').trigger('click')
    expect(wrapper!.find('[data-month-title]').text()).toBe('2026 年 10 月')
    expect(wrapper!.find('td[data-day="2026-10-11"] [data-item="done"]').text()).toContain('爐膛清潔')
    await wrapper!.find('[data-prev]').trigger('click')
    expect(wrapper!.text()).toContain('這個月沒有預定或完成的保養')
  })

  it('受控的 view / month；唯讀；空資料', async () => {
    mountIt({ view: 'month', month: '2026-02', readonly: true })
    expect(wrapper!.find('[data-month-title]').text()).toBe('2026 年 2 月')
    expect(wrapper!.findAll('tbody tr')).toHaveLength(4) // 2026-02 從週日開始、28 天：剛好 4 週
    wrapper!.unmount()
    mountIt({ readonly: true, plans: [] })
    expect(wrapper!.find('[data-complete]').exists()).toBe(false)
    expect(wrapper!.text()).toContain('沒有保養項目')
    expect(wrapper!.text()).toContain('尚無可評估的保養')
  })

  it('英文語系', async () => {
    mountIt({}, enUS)
    expect(plan('oven').find('[data-badge]').text()).toBe('Overdue')
    expect(plan('oven').find('[data-next-date]').text()).toContain('10 days overdue')
    expect(plan('nozzle').text()).toContain('Every 1,000 次')
    await wrapper!.find('[data-view="month"]').trigger('click')
    expect(wrapper!.find('[data-month-title]').text()).toBe('November 2026')
  })
})
