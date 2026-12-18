import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptLeakTest from '@/components/library/ui/ChptLeakTest.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { LeakReadings, LeakRecord } from '@/components/library/shared/leakTest'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()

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

type Api = { record: () => LeakRecord | null; setReadings: (r: Partial<LeakReadings> & { serial?: string }) => void }

function mountIt(props: Record<string, unknown> = {}, initial: LeakRecord[] = []) {
  const records = ref<LeakRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLeakTest, {
          volume: 250,
          seconds: 10,
          limit: 5,
          fill: 300,
          operator: '測漏站 1',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: LeakRecord[]) => (records.value = v),
          onRecord: (r: LeakRecord) => events.push(['record', r.serial, r.result.verdict]),
          onFail: (r: LeakRecord) => events.push(['fail', r.serial, r.result.rate]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const lk = wrapper.findComponent(ChptLeakTest)
  return { records, events, lk, api: lk.vm as unknown as Api }
}

describe('ChptLeakTest', () => {
  it('從表單輸入壓力判定合格並記錄', async () => {
    const { lk, records, events } = mountIt()
    expect(lk.find('[data-lk-message]').text()).toContain('輸入序號與起始、結束壓力')
    await lk.find('[data-lk-serial] input').setValue('VB-0001')
    for (const [sel, v] of [['[data-lk-p1] input', '299.6'], ['[data-lk-p2] input', '299.4']]) {
      const i = lk.find(sel)
      await i.setValue(v)
      await i.trigger('blur')
    }
    expect(lk.find('[data-lk-rate]').text()).toBe('2.96 sccm')
    expect(lk.find('[data-lk-dp]').text()).toContain('壓降 0.2 kPa · 允許 0.338 kPa')
    expect(lk.find('[data-lk-result]').attributes('data-tone')).toBe('ok')
    expect(lk.find('[data-lk-chart] [data-lk-actual]').exists()).toBe(true)
    await lk.find('[data-lk-record]').trigger('click')
    expect(events).toEqual([['record', 'VB-0001', 'pass']])
    expect(records.value[0]).toMatchObject({ id: 'LK-261218-001', serial: 'VB-0001', by: '測漏站 1', readings: { p1: 299.6, p2: 299.4 } })
    expect(lk.find('[data-lk-message]').text()).toContain('已記錄 VB-0001：2.96 sccm 合格')
    expect((lk.find('[data-lk-serial] input').element as HTMLInputElement).value).toBe('')
    expect(lk.find('[data-lk-stat="pass"]').text()).toContain('1')
    expect(lk.find('[data-lk-yield]').text()).toBe('良率 100%')
  })

  it('洩漏時發出 fail 並以 assertive 播報', async () => {
    const { lk, api, events } = mountIt()
    api.setReadings({ serial: 'VB-0002', p1: 299.6, p2: 299.2 })
    await lk.vm.$nextTick()
    expect(lk.find('[data-lk-message]').text()).toContain('洩漏率 5.92 sccm 超過上限 5 sccm')
    expect(api.record()?.result.verdict).toBe('fail')
    expect(events).toEqual([
      ['record', 'VB-0002', 'fail'],
      ['fail', 'VB-0002', 5.92],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('已記錄 VB-0002：洩漏，請隔離不良品')
    expect(lk.find('[data-lk-entry="LK-261218-001"]').attributes('data-verdict')).toBe('fail')
  })

  it('起始壓力保不住時判為大漏', async () => {
    const { lk, api } = mountIt()
    api.setReadings({ serial: 'VB-0003', p1: 250, p2: 249.99 })
    await lk.vm.$nextTick()
    expect(lk.find('[data-lk-message]').text()).toContain('起始壓力 250 kPa 遠低於填充壓力 300 kPa')
    api.record()
    await lk.vm.$nextTick()
    expect(lk.find('[data-lk-entry="LK-261218-001"]').text()).toContain('大漏')
    expect(lk.find('[data-lk-stat="gross"]').text()).toContain('1')
  })

  it('欄位不完整或壓力上升時拒絕', async () => {
    const { lk, api, events, records } = mountIt()
    expect(api.record()).toBeNull()
    api.setReadings({ serial: 'VB-0004' })
    expect(api.record()).toBeNull()
    api.setReadings({ p1: 299, p2: 299.3 })
    // 等前一則拒絕訊息消失，看即時狀態
    await vi.advanceTimersByTimeAsync(5000)
    expect(lk.find('[data-lk-result]').attributes('data-tone')).toBe('warn')
    expect(api.record()).toBeNull()
    expect(events).toEqual([
      ['reject', 'noSerial'],
      ['reject', 'noReadings'],
      ['reject', 'pressureRise'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('結束壓力高於起始壓力')
    expect(records.value).toHaveLength(0)
  })

  it('可調整測試條件，未設容積時要求設定', async () => {
    const { lk, api, events } = mountIt({ volume: undefined })
    api.setReadings({ serial: 'X', p1: 100, p2: 99.9 })
    expect(api.record()).toBeNull()
    expect(events).toEqual([['reject', 'noConditions']])
    const v = lk.find('[data-lk-volume] input')
    await v.setValue('500')
    await v.trigger('blur')
    // 500 × (0.1 ÷ 101.325) ÷ (10 ÷ 60) = 2.96
    expect(lk.find('[data-lk-rate]').text()).toBe('2.96 sccm')
  })

  it('停用時不能記錄，並顯示既有統計', () => {
    const initial = [
      { id: 'A', at: T0 - 60_000, serial: 'S1', conditions: { volume: 250, seconds: 10, limit: 5 }, readings: { p1: 1, p2: 1 }, result: { dp: 0, rate: 0, maxDp: 0.338, verdict: 'pass' } },
      { id: 'B', at: T0, serial: 'S2', conditions: { volume: 250, seconds: 10, limit: 5 }, readings: { p1: 1, p2: 0.5 }, result: { dp: 0.5, rate: 7.4, maxDp: 0.338, verdict: 'fail' } },
    ] as LeakRecord[]
    const { lk, api, events } = mountIt({ disabled: true }, initial)
    expect(lk.find('[data-lk-record]').exists()).toBe(false)
    expect(api.record()).toBeNull()
    expect(events).toEqual([])
    expect(lk.find('[data-lk-yield]').text()).toBe('良率 50%')
    expect(lk.findAll('[data-lk-entry]').map((e) => e.attributes('data-lk-entry'))).toEqual(['B', 'A'])
  })
})
