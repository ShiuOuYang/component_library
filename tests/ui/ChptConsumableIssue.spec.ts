import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptConsumableIssue from '@/components/library/ui/ChptConsumableIssue.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Consumable, IssueRecord } from '@/components/library/shared/consumableIssue'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 11, 9, 5, 0))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const items: Consumable[] = [
  { code: 'GLV-M', name: '手套 M', unit: '雙', quota: 2 },
  { code: 'BLADE', name: '刀片', quota: 1, exchange: true },
  { code: 'WIPE', name: '擦拭布' },
]
type Api = { scan: (c: string) => IssueRecord | null; issue: (c: string) => IssueRecord | null; undo: () => IssueRecord | null }

function mountIssue(props: Record<string, unknown> = {}, initial: IssueRecord[] = []) {
  const records = ref<IssueRecord[]>(initial)
  const person = ref((props.person as string | undefined) ?? 'Amy')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptConsumableIssue, {
          sound: false,
          items,
          ...props,
          person: person.value,
          modelValue: records.value,
          'onUpdate:modelValue': (v: IssueRecord[]) => (records.value = v),
          onIssue: (x: IssueRecord) => events.push(['issue', x.code, x.person, x.returnedOld ?? false]),
          onUndo: (x: IssueRecord) => events.push(['undo', x.code]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptConsumableIssue).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-consumable-issue]')
  return { records, person, events, api, root }
}

describe('ChptConsumableIssue', () => {
  it('issues within the quota and blocks the rest', async () => {
    const { records, events, api, root } = mountIssue()
    api.scan('glv-m')
    await nextTick()
    expect(root().find('[data-issue-item="GLV-M"]').attributes('data-left')).toBe('1')
    await root().find('[data-issue-item="GLV-M"]').trigger('click')
    expect(records.value).toHaveLength(2)
    expect(records.value[0]).toMatchObject({ code: 'GLV-M', person: 'Amy', qty: 1 })
    await nextTick()
    expect(root().find('[data-issue-item="GLV-M"]').attributes('disabled')).toBeDefined()
    api.scan('GLV-M')
    expect(events[2]).toEqual(['reject', 'quota', 'GLV-M'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('手套 M')
    api.scan('XX-1')
    expect(events[3]).toEqual(['reject', 'unknown', 'XX-1'])
    expect(root().find('[data-issue-record]').text()).toContain('09:05')
  })

  it('needs the used one back for exchange items', async () => {
    const { records, events, api, root } = mountIssue()
    api.scan('BLADE')
    await nextTick()
    expect(records.value).toHaveLength(0)
    expect(root().attributes('data-exchange')).toBe('BLADE')
    expect(root().find('[data-issue-panel]').attributes('data-tone')).toBe('info')
    await root().find('[data-issue-cancel]').trigger('click')
    expect(root().attributes('data-exchange')).toBeUndefined()
    api.scan('BLADE')
    api.scan('blade')
    expect(events).toEqual([['issue', 'BLADE', 'Amy', true]])
    api.scan('WIPE')
    api.scan('WIPE')
    expect(records.value.map((r) => r.code)).toEqual(['BLADE', 'WIPE', 'WIPE'])
  })

  it('counts quota per person and per period, and undoes the last one', async () => {
    const yesterday = new Date(2026, 11, 10, 15, 0).getTime()
    const earlier = [
      { id: 'y1', code: 'GLV-M', person: 'Amy', qty: 2, at: yesterday },
      { id: 'b1', code: 'GLV-M', person: 'Bob', qty: 2, at: Date.now() - 1000 },
    ]
    const { records, person, events, api, root } = mountIssue({}, earlier)
    expect(root().find('[data-issue-item="GLV-M"]').attributes('data-left')).toBe('2')
    person.value = 'Bob'
    await nextTick()
    expect(root().find('[data-issue-item="GLV-M"]').attributes('data-left')).toBe('0')
    person.value = 'Amy'
    await nextTick()
    api.issue('WIPE')
    await nextTick()
    await root().find('[data-issue-undo]').trigger('click')
    expect(events).toEqual([['issue', 'WIPE', 'Amy', false], ['undo', 'WIPE']])
    expect(records.value).toEqual(earlier)
  })

  it('requires a person and respects disabled', async () => {
    const { events, api, root } = mountIssue({ person: '' })
    expect(root().find('[data-issue-person]').text()).toBeTruthy()
    api.scan('WIPE')
    expect(events).toEqual([['reject', 'person', 'WIPE']])
    expect(root().find('[data-issue-item="WIPE"]').attributes('disabled')).toBeDefined()
    wrapper!.unmount()
    const d = mountIssue({ disabled: true })
    expect(d.api.scan('WIPE')).toBeNull()
    expect(d.root().find('form').exists()).toBe(false)
  })
})
