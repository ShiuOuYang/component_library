import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptExtinguisherCheck from '@/components/library/ui/ChptExtinguisherCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ExtCheckItem, ExtRecord, ExtUnit } from '@/components/library/shared/extinguisher'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const DAY = 86_400_000
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const made = (y: number) => new Date(y, 11, 18, 9, 0).getTime()
const UNITS: ExtUnit[] = [
  { id: 'A1', location: '一樓大廳', type: 'abc', size: '10P', madeAt: made(2023), lastMonthly: T0 - 10 * DAY, lastAnnual: T0 - 100 * DAY },
  { id: 'B2', location: '倉庫北門', type: 'co2', madeAt: made(2020), lastMonthly: T0 - 40 * DAY, lastAnnual: T0 - 200 * DAY },
  { id: 'C3', location: '鍋爐房', type: 'abc', madeAt: made(2024), lastMonthly: T0 - 27 * DAY, lastAnnual: T0 - 300 * DAY },
  { id: 'D4', location: '餐廳', type: 'water', madeAt: made(2025), outOfService: true },
]

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(T0)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = {
  monthly: (id: string, items?: Partial<Record<ExtCheckItem, boolean>>, note?: string) => ExtRecord | null
  service: (id: string, kind: 'annual' | 'hydro') => ExtRecord | null
  replace: (id: string) => ExtRecord | null
}

function mountIt(props: Record<string, unknown> = {}) {
  const units = ref<ExtUnit[]>(UNITS.map((u) => ({ ...u })))
  const records = ref<ExtRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptExtinguisherCheck, {
          operator: '安衛 王',
          ...props,
          modelValue: units.value,
          records: records.value,
          'onUpdate:modelValue': (v: ExtUnit[]) => (units.value = v),
          'onUpdate:records': (v: ExtRecord[]) => (records.value = v),
          onCheck: (r: ExtRecord) => events.push(['check', r.kind, r.pass]),
          onFail: (r: ExtRecord, u: ExtUnit) => events.push(['fail', u.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptExtinguisherCheck)
  return { units, records, events, w, api: w.vm as unknown as Api }
}

describe('ChptExtinguisherCheck', () => {
  it('依急迫程度排序並顯示到期天數', () => {
    const { w } = mountIt()
    expect(w.findAll('[data-ext-unit]').map((li) => `${li.attributes('data-ext-unit')}:${li.attributes('data-state')}`)).toEqual(['D4:out', 'B2:overdue', 'C3:soon', 'A1:ok'])
    expect(w.find('[data-ext-count="overdue"]').text()).toBe('逾期 1')
    expect(w.find('[data-ext-message]').attributes('data-tone')).toBe('bad')
    expect(w.find('[data-ext-message]').text()).toContain('1 具停用待更換、1 具檢查逾期')
    expect(w.find('[data-ext-unit="B2"] [data-ext-due="monthly"]').text()).toBe('月檢 逾期 10 天')
    expect(w.find('[data-ext-unit="B2"] [data-ext-due="hydro"]').text()).toBe('水壓測試 逾期 365 天')
    expect(w.find('[data-ext-unit="A1"]').text()).toContain('A1・ABC 乾粉 10P')
    expect(w.find('[data-ext-hydro="B2"]').exists()).toBe(true)
    expect(w.find('[data-ext-annual="B2"]').exists()).toBe(false)
  })

  it('月檢全部合格', async () => {
    const { w, units, records, events } = mountIt()
    await w.find('[data-ext-open="B2"]').trigger('click')
    expect(w.find('[data-ext-form="B2"]').text()).toContain('秤重在標示範圍內')
    await w.find('[data-ext-cancel]').trigger('click')
    await w.find('[data-ext-open="C3"]').trigger('click')
    await w.find('[data-ext-form="C3"]').trigger('submit')
    expect(records.value[0]).toMatchObject({ id: 'EX-261218-001', unit: 'C3', kind: 'monthly', pass: true, by: '安衛 王' })
    expect(Object.values(records.value[0].items ?? {}).every(Boolean)).toBe(true)
    expect(units.value.find((u) => u.id === 'C3')?.lastMonthly).toBe(T0)
    expect(events).toEqual([['check', 'monthly', true]])
    expect(w.find('[data-ext-unit="C3"]').attributes('data-state')).toBe('ok')
    expect(w.find('[data-ext-message]').text()).toContain('鍋爐房 月檢合格')
  })

  it('月檢不合格需說明、自動停用；更換後恢復', async () => {
    const { w, units, events } = mountIt()
    await w.find('[data-ext-open="A1"]').trigger('click')
    await w.find('[data-ext-item="gauge"] button, [data-ext-item="gauge"] input').trigger('click')
    expect(w.find('[data-ext-save]').text()).toContain('不合格，停用')
    await w.find('[data-ext-form="A1"]').trigger('submit')
    expect(events).toEqual([['reject', 'noNote']])
    await w.find('[data-ext-note] input').setValue('壓力錶指針在紅區')
    await w.find('[data-ext-form="A1"]').trigger('submit')
    expect(units.value.find((u) => u.id === 'A1')).toMatchObject({ outOfService: true, lastMonthly: T0 })
    expect(events.slice(1)).toEqual([
      ['check', 'monthly', false],
      ['fail', 'A1'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('一樓大廳 不合格已停用：壓力錶指針在紅區')
    await w.find('[data-ext-replace="A1"]').trigger('click')
    expect(units.value.find((u) => u.id === 'A1')).toEqual({ id: 'A1', location: '一樓大廳', type: 'abc', size: '10P', madeAt: T0 + 200, lastMonthly: T0 + 200, lastAnnual: T0 + 200 })
    expect(w.find('[data-ext-unit="A1"]').attributes('data-state')).toBe('ok')
  })

  it('保養、停用中拒絕、找不到；停用元件唯讀', async () => {
    const { w, api, units, events } = mountIt()
    await w.find('[data-ext-hydro="B2"]').trigger('click')
    expect(units.value.find((u) => u.id === 'B2')?.lastHydro).toBe(T0)
    expect(w.find('[data-ext-unit="B2"] [data-ext-due="hydro"]').text()).toBe('水壓測試 剩 1826 天')
    expect(api.monthly('D4')).toBeNull()
    expect(api.service('ZZ', 'annual')).toBeNull()
    expect(api.monthly('C3', { pin: false })).toBeNull()
    expect(events).toEqual([
      ['check', 'hydro', true],
      ['reject', 'outOfService'],
      ['reject', 'notFound'],
      ['reject', 'noNote'],
    ])
    wrapper?.unmount()
    const d = mountIt({ disabled: true })
    expect(d.w.find('[data-ext-open]').exists()).toBe(false)
    expect(d.api.replace('D4')).toBeNull()
    expect(d.events).toEqual([])
  })
})
