import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptPressureVessel from '@/components/library/ui/ChptPressureVessel.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { PressureInspection, PressureItem } from '@/components/library/shared/pressureVessel'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const DAY = 86_400_000
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const ITEMS = (): PressureItem[] => [
  { id: 'v1', tag: 'PV-01', name: '空壓儲氣槽', kind: 'vessel', location: '空壓機房', interval: 365, lastAt: T0 - 100 * DAY, lastResult: 'pass' },
  { id: 'b1', tag: 'BL-01', name: '蒸汽鍋爐', kind: 'boiler', interval: 365, lastAt: T0 - 370 * DAY, lastResult: 'pass' },
  { id: 's1', tag: 'SV-01', name: '儲氣槽安全閥', kind: 'valve', interval: 365, lastAt: T0 - 350 * DAY, lastResult: 'pass' },
  { id: 'g1', tag: 'PG-01', name: '鍋爐壓力錶', kind: 'gauge', interval: 180 },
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

type Api = { inspect: (id: string, res?: 'pass' | 'conditional' | 'fail', note?: string) => PressureInspection | null }

function mountIt(props: Record<string, unknown> = {}, initial = ITEMS()) {
  const items = ref<PressureItem[]>(initial)
  const records = ref<PressureInspection[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptPressureVessel, {
          operator: '檢查員 吳',
          ...props,
          modelValue: items.value,
          'onUpdate:modelValue': (v: PressureItem[]) => (items.value = v),
          records: records.value,
          'onUpdate:records': (v: PressureInspection[]) => (records.value = v),
          onInspect: (r: PressureInspection, i: PressureItem) => events.push(['inspect', i.tag, r.result]),
          onFail: (r: PressureInspection, i: PressureItem) => events.push(['fail', i.tag]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptPressureVessel)
  return { items, records, events, w, api: w.vm as unknown as Api }
}

describe('ChptPressureVessel', () => {
  it('依急迫程度排序並顯示到期', () => {
    const { w } = mountIt()
    expect(w.findAll('[data-pv-item]').map((r) => `${r.attributes('data-pv-item')}:${r.attributes('data-state')}`)).toEqual(['b1:overdue', 'g1:new', 's1:soon', 'v1:ok'])
    expect(w.find('[data-pv-item="b1"] [data-pv-due]').text()).toBe('2026/12/13 到期（逾期 5 天）')
    expect(w.find('[data-pv-item="s1"] [data-pv-due]').text()).toBe('2027/01/02 到期（剩 15 天）')
    expect(w.find('[data-pv-item="g1"] [data-pv-due]').text()).toBe('尚未檢查')
    expect(w.find('[data-pv-count="overdue"]').text()).toBe('逾期 1')
  })

  it('登錄合格後更新到期日與紀錄', async () => {
    const { w, items, records, events } = mountIt()
    await w.find('[data-pv-open="b1"]').trigger('click')
    expect(w.find('[data-pv-form="b1"]').exists()).toBe(true)
    await w.find('[data-pv-note] input').setValue('水壓試驗 15 bar')
    await w.find('[data-pv-form="b1"]').trigger('submit')
    expect(events).toEqual([['inspect', 'BL-01', 'pass']])
    expect(items.value[1]).toMatchObject({ lastAt: T0, lastResult: 'pass' })
    expect(records.value[0]).toMatchObject({ id: 'PV-261218-001', item: 'b1', result: 'pass', note: '水壓試驗 15 bar', by: '檢查員 吳' })
    expect(w.find('[data-pv-item="b1"]').attributes('data-state')).toBe('ok')
    expect(w.find('[data-pv-message]').text()).toContain('BL-01 檢查合格，下次 2027/12/18')
    expect(w.find('[data-pv-entry="PV-261218-001"]').text()).toContain('BL-01 · 水壓試驗 15 bar')
  })

  it('不合格需填說明，之後列為停用並排最前面', async () => {
    const { w, api, events } = mountIt()
    await w.find('[data-pv-open="v1"]').trigger('click')
    w.findComponent({ name: 'ChptSegmented' }).vm.$emit('update:modelValue', 'fail')
    await w.vm.$nextTick()
    expect(w.find('[data-pv-note]').text()).toContain('說明（必填）')
    await w.find('[data-pv-form="v1"]').trigger('submit')
    expect(events).toEqual([['reject', 'noNote']])
    expect(api.inspect('v1', 'fail', '槽壁腐蝕減薄')).not.toBeNull()
    expect(events.slice(1)).toEqual([
      ['inspect', 'PV-01', 'fail'],
      ['fail', 'PV-01'],
    ])
    await w.vm.$nextTick()
    expect(w.findAll('[data-pv-item]')[0].attributes('data-pv-item')).toBe('v1')
    expect(w.find('[data-pv-item="v1"]').attributes('data-state')).toBe('failed')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('PV-01 檢查不合格，停止使用直到複檢合格')
    expect(api.inspect('nope')).toBeNull()
    expect(events[events.length - 1]).toEqual(['reject', 'notFound'])
  })

  it('依類別篩選；停用時唯讀', async () => {
    const { w, api, events } = mountIt({ disabled: true })
    w.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', 'valve')
    await w.vm.$nextTick()
    expect(w.findAll('[data-pv-item]').map((r) => r.attributes('data-pv-item'))).toEqual(['s1'])
    expect(w.find('[data-pv-open="s1"]').exists()).toBe(false)
    expect(api.inspect('s1')).toBeNull()
    expect(events).toEqual([])
  })
})
