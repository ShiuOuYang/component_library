import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptEyewashCheck from '@/components/library/ui/ChptEyewashCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import { EW_ITEMS, type EwRecord, type EwStation } from '@/components/library/shared/eyewashCheck'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const D = 86_400_000
const STATIONS: EwStation[] = [
  { id: 'E1', name: '洗眼器 1', kind: 'eyewash', location: '化學品倉' },
  { id: 'S1', name: '沖淋 1', kind: 'combo' },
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

function mountIt(props: Record<string, unknown> = {}, initial: EwRecord[] = []) {
  const records = ref<EwRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptEyewashCheck, {
          stations: STATIONS,
          operator: 'EHS',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: EwRecord[]) => (records.value = v),
          onRecord: (r: EwRecord) => events.push(['record', r.station, r.pass]),
          onFail: (r: EwRecord) => events.push(['fail', r.failed]),
          onOverdue: (s: EwStation) => events.push(['overdue', s.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const ew = wrapper.findComponent(ChptEyewashCheck)
  return { records, events, ew }
}

type W = ReturnType<typeof mountIt>['ew']
async function markAll(ew: W, ng: string[] = []) {
  for (const k of EW_ITEMS) await ew.findAll(`[data-ew-item="${k}"] [role="radio"]`)[ng.includes(k) ? 1 : 0].trigger('click')
}
async function num(ew: W, key: string, v: number) {
  const inp = ew.find(`[data-ew-${key}] input`)
  await inp.setValue(String(v))
  await inp.trigger('blur')
}

describe('ChptEyewashCheck', () => {
  it('列出各站狀態並對逾期站發一次 overdue', async () => {
    const old: EwRecord = { id: 'EW-1', at: T0 - 8 * D, station: 'S1', failed: [], pass: true }
    const { ew, events } = mountIt({}, [old])
    expect(ew.find('[data-ew-station="E1"]').attributes('data-status')).toBe('never')
    expect(ew.find('[data-ew-station="S1"]').attributes('data-status')).toBe('overdue')
    expect(ew.find('[data-ew-summary]').text()).toContain('待檢查 2 站')
    expect(events).toEqual([['overdue', 'S1']])
    await vi.advanceTimersByTimeAsync(120_000)
    expect(events).toHaveLength(1)
    expect(ew.find('[data-ew-pick]').exists()).toBe(true)
  })

  it('逐項勾選後記錄合格', async () => {
    const { ew, events, records } = mountIt()
    await ew.find('[data-ew-station="E1"]').trigger('click')
    expect(ew.find('[data-ew-station="E1"]').attributes('aria-pressed')).toBe('true')
    expect(ew.find('[data-ew-message]').text()).toContain('還有 6 個項目')
    await markAll(ew)
    await num(ew, 'temp', 25)
    await num(ew, 'flow', 1.6)
    expect(ew.find('[data-ew-message]').attributes('data-tone')).toBe('ok')
    await ew.find('[data-ew-record]').trigger('click')
    expect(records.value[0]).toMatchObject({ id: 'EW-261218-001', station: 'E1', failed: [], temp: 25, flow: 1.6, pass: true, by: 'EHS' })
    expect(events).toEqual([['record', 'E1', true]])
    expect(ew.find('[data-ew-station="E1"]').attributes('data-status')).toBe('ok')
    expect(ew.find('[data-ew-item="activated"]').attributes('data-mark')).toBeUndefined()
    expect(ew.findAll('[data-ew-history] [data-ew-entry]')).toHaveLength(1)
  })

  it('項目不通過或量測不符即不合格', async () => {
    const { ew, events } = mountIt()
    await ew.find('[data-ew-station="S1"]').trigger('click')
    await markAll(ew, ['covers'])
    await num(ew, 'flow', 60)
    expect(ew.find('[data-ew-message]').text()).toContain('防塵蓋在位且可自動脫落、流量不足')
    await ew.find('[data-ew-record]').trigger('click')
    expect(events).toEqual([['record', 'S1', false], ['fail', ['covers']]])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('沖淋 1 檢查不合格')
    expect(ew.find('[data-ew-station="S1"]').attributes('data-status')).toBe('failed')
    expect(ew.find('[data-ew-history] [data-pass="false"]').text()).toContain('流量不足')
  })

  it('只量測不符時也不合格', async () => {
    const { ew, events } = mountIt()
    await ew.find('[data-ew-station="E1"]').trigger('click')
    await markAll(ew)
    await num(ew, 'temp', 12)
    await ew.find('[data-ew-record]').trigger('click')
    expect(events).toEqual([['record', 'E1', false], ['fail', []]])
  })

  it('欄位不完整時拒絕', async () => {
    const { ew, events } = mountIt()
    expect((ew.vm as unknown as { record: () => EwRecord | null }).record()).toBeNull()
    await ew.find('[data-ew-station="E1"]').trigger('click')
    await ew.findAll('[data-ew-item="activated"] [role="radio"]')[0].trigger('click')
    await ew.find('[data-ew-record]').trigger('click')
    expect(events).toEqual([['reject', 'noStation'], ['reject', 'unchecked']])
  })

  it('換站時清空表單', async () => {
    const { ew } = mountIt()
    await ew.find('[data-ew-station="E1"]').trigger('click')
    await markAll(ew)
    await ew.find('[data-ew-station="S1"]').trigger('click')
    expect(ew.find('[data-ew-message]').text()).toContain('還有 6 個項目')
    expect(ew.find('[data-ew-form]').text()).toContain('75.7 L/min')
  })

  it('停用時不能記錄', async () => {
    const { ew } = mountIt({ disabled: true })
    await ew.find('[data-ew-station="E1"]').trigger('click')
    expect(ew.find('[data-ew-record]').exists()).toBe(false)
  })
})
