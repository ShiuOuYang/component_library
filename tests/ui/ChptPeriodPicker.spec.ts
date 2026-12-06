import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import ChptPeriodPicker from '@/components/library/ui/ChptPeriodPicker.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { PeriodRange } from '@/components/library/shared/period'

const TODAY = new Date(2026, 11, 6, 10) // 2026/12/6 週日
const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptPeriodPicker, { props: { today: TODAY, ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}
const label = (w: VueWrapper) => w.find('[data-period-label]').text().replace(/\s+/g, ' ')
const ymd = (d: Date) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
const lastChange = (w: VueWrapper) => (w.emitted('change')!.slice(-1)[0][0] as PeriodRange)

describe('ChptPeriodPicker', () => {
  it('預設看本週（ISO 週次），群組與按鈕名稱', () => {
    const w = mountIt()
    expect(w.find('[role="group"]').attributes('aria-label')).toBe('期間')
    expect(label(w)).toContain('2026 年第 49 週')
    expect(label(w)).toContain('11/30 – 12/6')
    expect(w.find('[data-period-prev]').attributes('aria-label')).toBe('上一週')
    expect(w.find('[data-period-next]').attributes('aria-label')).toBe('下一週')
    expect(w.find('[data-period-current]').text()).toBe('本週')
    expect(w.find('[data-period-current]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-period-label]').attributes('aria-live')).toBe('polite')
  })

  it('上一期 / 下一期 / 回到本期，送出 v-model 與完整期間', async () => {
    const w = mountIt()
    await w.find('[data-period-prev]').trigger('click')
    expect(label(w)).toContain('第 48 週')
    expect(ymd(w.emitted('update:modelValue')![0][0] as Date)).toBe('2026-11-23')
    const r = lastChange(w)
    expect([r.unit, ymd(r.start), ymd(r.end), ymd(r.nextStart)]).toEqual(['week', '2026-11-23', '2026-11-29', '2026-11-30'])
    expect(w.find('[data-period-current]').attributes('disabled')).toBeUndefined()
    await w.find('[data-period-next]').trigger('click')
    await w.find('[data-period-next]').trigger('click')
    expect(label(w)).toContain('第 50 週')
    await w.find('[data-period-current]').trigger('click')
    expect(label(w)).toContain('第 49 週')
  })

  it('換單位：看的是本期 → 跳到今天所在期間；不是本期 → 以期間開始日為準', async () => {
    const w = mountIt()
    const seg = () => w.findAll('[role="radio"]')
    expect(seg().map((b) => b.text())).toEqual(['日', '週', '月'])
    await seg()[0].trigger('click')
    expect(w.emitted('update:unit')![0]).toEqual(['day'])
    expect(label(w)).toContain('2026/12/06')
    expect(label(w)).toContain('星期日')
    expect(w.find('[data-period-prev]').attributes('aria-label')).toBe('前一天')

    await w.find('[data-period-prev]').trigger('click') // 12/5
    await w.find('[data-period-prev]').trigger('click') // 12/4
    await w.find('[data-period-prev]').trigger('click') // 12/3
    await w.find('[data-period-prev]').trigger('click') // 12/2
    await w.find('[data-period-prev]').trigger('click') // 12/1
    await w.find('[data-period-prev]').trigger('click') // 11/30
    await seg()[2].trigger('click')
    expect(label(w)).toBe('2026年11月')
    expect(w.find('[data-period-current]').text()).toBe('本月')
  })

  it('受控 v-model / v-model:unit', async () => {
    const w = mountIt({ modelValue: new Date(2026, 4, 20), unit: 'quarter', units: ['month', 'quarter', 'year'] })
    expect(label(w)).toContain('2026 年第 2 季')
    expect(label(w)).toContain('4/1 – 6/30')
    await w.setProps({ unit: 'year' })
    expect(label(w)).toBe('2026年')
    await w.setProps({ modelValue: '2024-03-01' })
    expect(label(w)).toBe('2024年')
  })

  it('雙向綁定 v-model + v-model:unit 時換單位，以目前期間換算（不會用舊單位算）', async () => {
    const w = mount({
      components: { ChptPeriodPicker },
      data: () => ({ start: new Date(2026, 10, 23), unit: 'week' }),
      template: `<ChptPeriodPicker v-model="start" v-model:unit="unit" :units="['week', 'quarter']" :today="today" />`,
      computed: { today: () => TODAY },
    })
    mounted.push(w)
    expect(label(w)).toContain('第 48 週')
    await w.findAll('[role="radio"]')[1].trigger('click')
    expect(label(w)).toContain('2026 年第 4 季')
    expect(ymd((w.vm as unknown as { start: Date }).start)).toBe('2026-10-1')
  })

  it('min / max 限制上一期 / 下一期', async () => {
    const w = mountIt({ unit: 'month', min: new Date(2026, 10, 15), max: new Date(2026, 11, 31) })
    expect(w.find('[data-period-next]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-period-prev]').attributes('disabled')).toBeUndefined()
    await w.find('[data-period-prev]').trigger('click')
    expect(label(w)).toBe('2026年11月')
    expect(w.find('[data-period-prev]').attributes('disabled')).toBeDefined()
  })

  it('只有一個單位時不顯示切換；showCurrent=false；自訂 format；slot 拿得到期間', () => {
    const w = mount(ChptPeriodPicker, {
      props: { today: TODAY, units: ['month'], showCurrent: false, format: (r: PeriodRange) => ({ main: `M${r.start.getMonth() + 1}`, sub: 'x' }) },
      slots: { default: ({ range, unit }: { range: PeriodRange; unit: string }) => h('span', { class: 'extra' }, `${unit}:${range.start.getDate()}`) },
    })
    mounted.push(w)
    expect(w.find('[role="radiogroup"]').exists()).toBe(false)
    expect(w.find('[data-period-current]').exists()).toBe(false)
    expect(label(w)).toBe('M12 x')
    expect(w.find('.extra').text()).toBe('month:1')
  })

  it('週日開始', () => {
    const w = mountIt({ weekStartsOn: 0 })
    expect(label(w)).toContain('第 50 週')
    expect(label(w)).toContain('12/6 – 12/12')
  })

  it('disabled', () => {
    const w = mountIt({ disabled: true })
    expect(w.find('[data-period-prev]').attributes('disabled')).toBeDefined()
    expect(w.find('[data-period-next]').attributes('disabled')).toBeDefined()
  })

  it('英文語系', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptPeriodPicker, { today: TODAY, unit: 'quarter', units: ['month', 'quarter'] }) },
    })
    mounted.push(w)
    expect(w.find('[data-period-label]').text()).toContain('Q4 2026')
    expect(w.find('[data-period-prev]').attributes('aria-label')).toBe('Previous quarter')
    expect(w.find('[data-period-current]').text()).toBe('This quarter')
  })
})
