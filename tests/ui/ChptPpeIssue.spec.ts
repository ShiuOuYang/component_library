import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptPpeIssue from '@/components/library/ui/ChptPpeIssue.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { PpeIssueRecord, PpeItem, PpePerson, PpeReason, PpeRole } from '@/components/library/shared/ppeIssue'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const DAY = 86_400_000
const START = new Date(2026, 11, 12, 9, 15).getTime()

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

const items: PpeItem[] = [
  { id: 'HELMET', name: '安全帽', lifeDays: 365 },
  { id: 'GLOVE', name: '防切手套', lifeDays: 30, sizes: ['S', 'M', 'L'] },
  { id: 'PLUG', name: '耳塞', lifeDays: 7 },
]
const roles: PpeRole[] = [{ id: 'OP', name: '操作員', items: ['HELMET', 'GLOVE', 'PLUG'] }]
const people: PpePerson[] = [
  { id: 'E1001', name: '王小美', role: 'OP', sizes: { GLOVE: 'M' } },
  { id: 'E1002', name: '陳大明', role: 'OP' },
]
type Api = {
  scan: (c: string) => PpePerson | null
  issue: (item: string, o?: { size?: string; reason?: PpeReason }) => PpeIssueRecord | null
  issueAllDue: () => PpeIssueRecord[]
  cancel: () => void
}
const rec = (item: string, daysAgo: number, id: string, person = 'E1001'): PpeIssueRecord => ({ id, at: START - daysAgo * DAY, person, item, reason: 'new' })

function mountIt(props: Record<string, unknown> = {}, initial: PpeIssueRecord[] = []) {
  const records = ref<PpeIssueRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptPpeIssue, {
          items,
          roles,
          people,
          operator: 'EHS1',
          sound: false,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: PpeIssueRecord[]) => (records.value = v),
          onIssue: (e: PpeIssueRecord) => events.push(['issue', e.person, e.item, e.size, e.reason]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptPpeIssue).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-ppe-issue]')
  return { records, events, api, root }
}

describe('ChptPpeIssue', () => {
  it('shows the required PPE with status after a badge scan', async () => {
    const { api, root } = mountIt({}, [rec('HELMET', 10, 'PPE-261202-001'), rec('GLOVE', 26, 'PPE-261116-001'), rec('PLUG', 9, 'PPE-261203-001')])
    expect(root().attributes('data-phase')).toBe('scan')
    expect(api.scan('e1001')?.name).toBe('王小美')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('issue')
    const state = (id: string) => root().find(`[data-ppe-item="${id}"]`).attributes('data-state')
    expect([state('HELMET'), state('GLOVE'), state('PLUG')]).toEqual(['ok', 'dueSoon', 'due'])
    expect(root().find('[data-ppe-state-of="GLOVE"]').text()).toBe('12/16 到期，剩 4 天')
    expect(root().find('[data-ppe-state-of="PLUG"]').text()).toBe('12/10 到期，已過 2 天')
    expect(root().find('[data-ppe-message]').text()).toContain('王小美（操作員）：1 項待發')
  })

  it('issues an item with the remembered size and the suggested reason', async () => {
    const { api, root, records, events } = mountIt()
    api.scan('E1001')
    await nextTick()
    await root().find('[data-ppe-issue="GLOVE"]').trigger('click')
    await nextTick()
    expect(events).toEqual([['issue', 'E1001', 'GLOVE', 'M', 'new']])
    expect(records.value[0]).toMatchObject({ id: 'PPE-261212-001', by: 'EHS1', size: 'M' })
    expect(root().find('[data-ppe-item="GLOVE"]').attributes('data-state')).toBe('ok')
    expect(root().find('[data-ppe-message]').text()).toContain('已發 防切手套 給 王小美（首次）')
    expect(root().find('[data-ppe-today]').text()).toBe('今日已發 1 件')
    expect(root().findAll('[data-ppe-record]')).toHaveLength(1)
  })

  it('rejects unknown badges, missing sizes and early replacements', async () => {
    const { api, events } = mountIt({}, [rec('HELMET', 10, 'PPE-261202-001')])
    expect(api.scan('E9999')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('查無工號 E9999')
    api.scan('E1002')
    expect(api.issue('GLOVE')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('請選擇 防切手套 的尺寸')
    api.scan('E1001')
    expect(api.issue('HELMET', { reason: 'due' })).toBeNull()
    expect(events).toEqual([
      ['reject', 'unknownPerson', 'E9999'],
      ['reject', 'noSize', 'E1002'],
      ['reject', 'tooEarly', 'E1001'],
    ])
    expect(api.issue('HELMET', { reason: 'damaged' })?.reason).toBe('damaged')
  })

  it('replaces a valid item early when damaged is chosen', async () => {
    const { api, root, events } = mountIt({}, [rec('HELMET', 10, 'PPE-261202-001')])
    api.scan('E1001')
    await nextTick()
    await root().find('[data-ppe-issue="HELMET"]').trigger('click')
    expect(events).toEqual([['issue', 'E1001', 'HELMET', undefined, 'damaged']])
    const lost = root().findAll('[data-ppe-reason] [role="radio"]')[2]
    await lost.trigger('click')
    await root().find('[data-ppe-issue="HELMET"]').trigger('click')
    expect(events[1]).toEqual(['issue', 'E1001', 'HELMET', undefined, 'lost'])
  })

  it('issues everything due at once and ends the session', async () => {
    const { api, root, records } = mountIt({}, [rec('PLUG', 9, 'PPE-261203-001')])
    api.scan('E1001')
    await nextTick()
    await root().find('[data-ppe-issue-all]').trigger('click')
    expect(records.value.slice(1).map((r) => [r.item, r.reason])).toEqual([
      ['HELMET', 'new'],
      ['GLOVE', 'new'],
      ['PLUG', 'due'],
    ])
    await nextTick()
    expect(root().find('[data-ppe-message]').text()).toContain('已發 3 項給 王小美')
    expect(root().find('[data-ppe-issue-all]').exists()).toBe(false)
    await root().find('[data-ppe-done]').trigger('click')
    api.scan('E1002')
    expect(api.issueAllDue().map((r) => r.item)).toEqual(['HELMET'])
    await nextTick()
    expect(root().find('[data-ppe-message]').text()).toContain('請選擇 防切手套 的尺寸')
    api.cancel()
    await nextTick()
    expect(root().attributes('data-phase')).toBe('scan')
    await root().find('[data-ppe-manual] input').setValue('E1002')
    await root().find('form').trigger('submit')
    expect(root().attributes('data-phase')).toBe('issue')
  })
})
