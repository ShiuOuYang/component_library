import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptNearMiss from '@/components/library/ui/ChptNearMiss.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { NearMissDraft, NearMissReport, NearMissStatus } from '@/components/library/shared/nearMiss'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 10, 15).getTime()
const DAY = 86_400_000

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const categories = [
  { id: 'slip', label: '滑倒絆倒' },
  { id: 'vehicle', label: '車輛碰撞' },
]
type Api = { submit: (v?: Partial<NearMissDraft>) => NearMissReport | null; setStatus: (id: string, s: Exclude<NearMissStatus, 'open'>, note?: string) => NearMissReport | null }
const filled: Partial<NearMissDraft> = { location: '倉庫', category: 'vehicle', severity: 'high', description: '堆高機倒車沒按喇叭，差點撞到人' }

function mountIt(props: Record<string, unknown> = {}, initial: NearMissReport[] = []) {
  const reports = ref<NearMissReport[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptNearMiss, {
          locations: ['倉庫', '產線 A'],
          categories,
          reporter: '王小明',
          ...props,
          modelValue: reports.value,
          'onUpdate:modelValue': (v: NearMissReport[]) => (reports.value = v),
          onReport: (r: NearMissReport) => events.push(['report', r.id, r.severity]),
          onAction: (r: NearMissReport) => events.push(['action', r.id, r.action]),
          onClose: (r: NearMissReport) => events.push(['close', r.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptNearMiss).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-near-miss]')
  return { reports, events, api, root }
}

describe('ChptNearMiss', () => {
  it('submits a report with a due date from the severity', async () => {
    const { reports, events, api, root } = mountIt()
    expect(root().find('[data-nm-empty]').exists()).toBe(true)
    await root().find('[data-nm-description] textarea').setValue('地上有油漬，差點滑倒')
    await root().find('[data-nm-immediate] input').setValue('已放警示牌')
    api.submit({ location: '產線 A', category: 'slip', severity: 'low' })
    await nextTick()
    expect(reports.value[0]).toMatchObject({ id: 'NM-261212-01', location: '產線 A', severity: 'low', immediate: '已放警示牌', reporter: '王小明', status: 'open', at: START })
    expect(reports.value[0].dueAt).toBe(new Date(2026, 11, 26, 23, 59, 59, 999).getTime())
    expect(root().find('[data-nm-message]').text()).toContain('已送出 NM-261212-01，改善期限 12/26')
    expect(root().find('[data-nm-report="NM-261212-01"]').text()).toContain('產線 A · 滑倒絆倒 · 12/12 10:15 · 王小明')
    expect((root().find('[data-nm-description] textarea').element as HTMLTextAreaElement).value).toBe('')
    api.submit({ ...filled, anonymous: true })
    await nextTick()
    expect(reports.value[1]).toMatchObject({ id: 'NM-261212-02', anonymous: true })
    expect(reports.value[1].reporter).toBeUndefined()
    expect(root().find('[data-nm-high-count]').text()).toBe('嚴重未結 1')
    expect(events).toEqual([
      ['report', 'NM-261212-01', 'low'],
      ['report', 'NM-261212-02', 'high'],
    ])
  })

  it('rejects missing fields', async () => {
    const { events, api } = mountIt()
    api.submit()
    api.submit({ location: '倉庫' })
    api.submit({ category: 'slip', description: '滑' })
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('請描述經過（至少 5 個字）')
    expect(events).toEqual([
      ['reject', 'noLocation'],
      ['reject', 'noCategory'],
      ['reject', 'noDescription'],
    ])
  })

  it('records a fix and closes the report', async () => {
    const { reports, events, api, root } = mountIt()
    api.submit(filled)
    await nextTick()
    expect(api.setStatus('NM-261212-01', 'closed')).toBeNull()
    await root().find('[data-nm-act="NM-261212-01"]').trigger('click')
    await root().find('[data-nm-action-input] input').setValue('倒車警示改為強制鳴響')
    await root().find('[data-nm-action-submit]').trigger('click')
    expect(root().find('[data-nm-status-of="NM-261212-01"]').text()).toBe('已改善待結案')
    expect(root().find('[data-nm-action-of="NM-261212-01"]').text()).toContain('倒車警示改為強制鳴響')
    await root().find('[data-nm-close="NM-261212-01"]').trigger('click')
    expect(reports.value[0]).toMatchObject({ status: 'closed', closedBy: '王小明', closedAt: START })
    expect(root().find('[data-nm-empty]').exists()).toBe(true)
    expect(events).toEqual([
      ['report', 'NM-261212-01', 'high'],
      ['reject', 'notActioned'],
      ['action', 'NM-261212-01', '倒車警示改為強制鳴響'],
      ['close', 'NM-261212-01'],
    ])
  })

  it('flags overdue reports and hides close without permission', async () => {
    const old: NearMissReport = { id: 'NM-261201-01', at: START - 11 * DAY, location: '倉庫', category: 'slip', severity: 'medium', description: '樓梯扶手鬆脫', status: 'open', dueAt: START - 2 * DAY }
    const done: NearMissReport = { ...old, id: 'NM-261201-02', status: 'actioned', action: '已鎖緊' }
    const { root } = mountIt({ canClose: false }, [old, done])
    expect(root().find('[data-nm-report="NM-261201-01"]').attributes('data-overdue')).toBe('true')
    expect(root().find('[data-nm-due-of="NM-261201-01"]').text()).toBe('逾期 2 天')
    expect(root().find('[data-nm-overdue-count]').text()).toBe('逾期 1')
    expect(root().find('[data-nm-close="NM-261201-02"]').exists()).toBe(false)
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.submit(filled)).toBeNull()
    await nextTick()
    expect(root().find('[data-nm-form]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
