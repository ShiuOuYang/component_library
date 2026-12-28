import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptToolCheckout from '@/components/library/ui/ChptToolCheckout.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ToolItem, ToolLoan } from '@/components/library/shared/toolCheckout'
import type { Operator } from '@/components/library/shared/useOperator'

const T0 = new Date(2026, 11, 11, 9, 0, 0).getTime()
const H = 3600_000
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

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

const tools: ToolItem[] = [
  { id: 'TW-01', name: 'Torque wrench' },
  { id: 'CAL-02', name: 'Caliper', loanMs: 2 * H },
  { id: 'MM-03', name: 'Multimeter' },
]
const people: Record<string, Operator> = { E100: { id: 'E100', name: 'Amy' }, E200: { id: 'E200', name: 'Ben' } }
type Api = { scan: (c: string) => Promise<void>; giveBack: (id: string, c?: 'ok' | 'damaged') => ToolLoan | null; done: () => void }

function mountTc(props: Record<string, unknown> = {}, initial: ToolLoan[] = []) {
  const loans = ref<ToolLoan[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptToolCheckout, {
          sound: false,
          tools,
          operator: 'CRIB',
          lookup: (b: string) => people[b] ?? null,
          ...props,
          modelValue: loans.value,
          'onUpdate:modelValue': (v: ToolLoan[]) => (loans.value = v),
          onCheckout: (l: ToolLoan, t: ToolItem) => events.push(['checkout', t.id, l.borrower]),
          onReturn: (l: ToolLoan, t: ToolItem | null) => events.push(['return', t?.id ?? null, l.condition]),
          onBlocked: (r: string, t: ToolItem, b: Operator) => events.push(['blocked', r, t.id, b.id]),
          onUnknown: (c: string) => events.push(['unknown', c]),
          onOverdue: (l: ToolLoan) => events.push(['overdue', l.toolId]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptToolCheckout).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-tool-checkout]')
  return { loans, events, api, root }
}

describe('ChptToolCheckout', () => {
  it('問要不要歸還的時候：別站剛還的就不用問了；只是更新的還問著', async () => {
    const loan: ToolLoan = { id: 'a', toolId: 'TW-01', borrower: 'E100', borrowerName: 'Amy', at: T0 - H, dueAt: T0 + H }
    const { loans, events, api, root } = mountTc({}, [loan])
    await api.scan('TW-01')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('return')
    loans.value = [{ ...loan }]
    await nextTick()
    expect(root().attributes('data-phase')).toBe('return')
    loans.value = [{ ...loan, returnedAt: T0, condition: 'ok' }]
    await nextTick()
    await nextTick()
    expect(root().attributes('data-phase')).toBe('idle')
    // 同一支再借、再還照常
    await api.scan('E200')
    await api.scan('TW-01')
    await flushPromises()
    expect(events).toEqual([['checkout', 'TW-01', 'E200']])
  })

  it('badge then tools: checks out each tool to the borrower', async () => {
    const { loans, events, api, root } = mountTc()
    await api.scan('E100')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('borrow')
    expect(wrapper!.find('[data-tool-borrower]').text()).toBe('Amy')
    await api.scan('tw-01')
    await api.scan('CAL-02')
    await nextTick()
    expect(events).toEqual([
      ['checkout', 'TW-01', 'E100'],
      ['checkout', 'CAL-02', 'E100'],
    ])
    expect(loans.value).toHaveLength(2)
    expect(loans.value[0]).toMatchObject({ toolId: 'TW-01', borrower: 'E100', borrowerName: 'Amy', by: 'CRIB', at: T0, dueAt: T0 + 8 * H })
    expect(loans.value[1]!.dueAt).toBe(T0 + 2 * H)
    expect(wrapper!.find('[data-tool-mine]').text()).toContain('2')
    expect(wrapper!.find('[data-tool-message]').text()).toContain('Caliper')
    expect(wrapper!.find('[data-tool-summary]').text()).toContain('1')
  })

  it('tool first, then badge: checks out the pending tool', async () => {
    const { events, api, root } = mountTc()
    await api.scan('MM-03')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('needBorrower')
    expect(wrapper!.find('[data-tool-pending]').text()).toBe('Multimeter')
    await api.scan('E200')
    await nextTick()
    expect(events).toEqual([['checkout', 'MM-03', 'E200']])
    expect(root().attributes('data-phase')).toBe('borrow')
  })

  it('scanning a checked-out tool opens the return flow', async () => {
    const initial: ToolLoan[] = [{ id: 'L1', toolId: 'TW-01', borrower: 'E100', borrowerName: 'Amy', at: T0 - H, dueAt: T0 + H }]
    const { loans, events, api, root } = mountTc({}, initial)
    await api.scan('TW-01')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('return')
    expect(wrapper!.find('[data-tool-return-name]').text()).toBe('Torque wrench')
    expect(wrapper!.find('[data-tool-return-info]').text()).toContain('Amy')
    await wrapper!.find('[data-tool-return-ok]').trigger('click')
    expect(events).toEqual([['return', 'TW-01', 'ok']])
    expect(loans.value[0]).toMatchObject({ returnedAt: T0, condition: 'ok' })
    await nextTick()
    expect(root().attributes('data-phase')).toBe('idle')
    expect(wrapper!.find('[data-tool-list]').text()).not.toContain('Torque wrench')
  })

  it('damaged return is announced assertively', async () => {
    const initial: ToolLoan[] = [{ id: 'L1', toolId: 'CAL-02', borrower: 'E100', at: T0 - H, dueAt: T0 + H }]
    const { events, api } = mountTc({}, initial)
    await api.scan('CAL-02')
    await nextTick()
    await wrapper!.find('[data-tool-return-damaged]').trigger('click')
    expect(events).toEqual([['return', 'CAL-02', 'damaged']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('Caliper')
  })

  it('cancel in the return flow leaves the loan open', async () => {
    const initial: ToolLoan[] = [{ id: 'L1', toolId: 'TW-01', borrower: 'E100', at: T0, dueAt: T0 + H }]
    const { loans, events, api, root } = mountTc({}, initial)
    await api.scan('TW-01')
    await nextTick()
    await wrapper!.find('[data-tool-cancel]').trigger('click')
    expect(root().attributes('data-phase')).toBe('idle')
    expect(events).toEqual([])
    expect(loans.value[0]!.returnedAt).toBeUndefined()
  })

  it('a borrower can return a tool and keep borrowing', async () => {
    const initial: ToolLoan[] = [{ id: 'L1', toolId: 'TW-01', borrower: 'E100', at: T0, dueAt: T0 + H }]
    const { events, api, root } = mountTc({}, initial)
    await api.scan('E100')
    await api.scan('TW-01')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('return')
    api.giveBack('TW-01')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('borrow')
    await api.scan('MM-03')
    expect(events).toEqual([
      ['return', 'TW-01', 'ok'],
      ['checkout', 'MM-03', 'E100'],
    ])
  })

  it('maxPerPerson blocks extra loans', async () => {
    const { loans, events, api } = mountTc({ maxPerPerson: 1 })
    await api.scan('E100')
    await api.scan('TW-01')
    await api.scan('MM-03')
    expect(events).toEqual([
      ['checkout', 'TW-01', 'E100'],
      ['blocked', 'limit', 'MM-03', 'E100'],
    ])
    expect(loans.value).toHaveLength(1)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('1')
    // 接著掃借出中的工具進入歸還，上一則錯誤訊息清掉
    await api.scan('TW-01')
    await nextTick()
    expect(wrapper!.find('[data-tool-message]').exists()).toBe(false)
  })

  it('unknown badge is reported; without lookup any code is a badge', async () => {
    const a = mountTc()
    await a.api.scan('X999')
    expect(a.events).toEqual([['unknown', 'X999']])
    await nextTick()
    expect(wrapper!.find('[data-tool-message]').text()).toContain('X999')
    wrapper!.unmount()

    const b = mountTc({ lookup: undefined })
    await b.api.scan('E777')
    await b.api.scan('TW-01')
    expect(b.loans.value[0]).toMatchObject({ borrower: 'E777' })
    expect(b.loans.value[0]!.borrowerName).toBeUndefined()
  })

  it('lookup errors count as unknown; async lookup is supported', async () => {
    const a = mountTc({ lookup: () => Promise.reject(new Error('x')) })
    await a.api.scan('E100')
    await flushPromises()
    expect(a.events).toEqual([['unknown', 'E100']])
    wrapper!.unmount()

    const b = mountTc({ lookup: (c: string) => Promise.resolve(people[c]) })
    await b.api.scan('E200')
    await b.api.scan('CAL-02')
    expect(b.events).toEqual([['checkout', 'CAL-02', 'E200']])
  })

  it('overdue loans are emitted once and highlighted in the list', async () => {
    const initial: ToolLoan[] = [
      { id: 'L1', toolId: 'TW-01', borrower: 'E100', borrowerName: 'Amy', at: T0 - 10 * H, dueAt: T0 - H },
      { id: 'L2', toolId: 'CAL-02', borrower: 'E200', at: T0, dueAt: T0 + 60_000 },
    ]
    const { events } = mountTc({}, initial)
    await nextTick()
    expect(events).toEqual([['overdue', 'TW-01']])
    const rows = wrapper!.findAll('[data-tool-row]')
    expect(rows[0]!.attributes('data-tool-row')).toBe('TW-01')
    expect(rows[0]!.attributes('data-state')).toBe('overdue')
    expect(wrapper!.find('[data-tool-overdue-count]').text()).toContain('1')
    await vi.advanceTimersByTimeAsync(90_000)
    expect(events).toEqual([
      ['overdue', 'TW-01'],
      ['overdue', 'CAL-02'],
    ])
    await vi.advanceTimersByTimeAsync(60_000)
    expect(events).toHaveLength(2)
  })

  it('auto-resets after resetAfter and via done()', async () => {
    const { api, root } = mountTc({ resetAfter: 1000 })
    await api.scan('E100')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('borrow')
    await vi.advanceTimersByTimeAsync(1000)
    expect(root().attributes('data-phase')).toBe('idle')
    await api.scan('E100')
    await nextTick()
    await wrapper!.find('[data-tool-done]').trigger('click')
    expect(root().attributes('data-phase')).toBe('idle')
  })

  it('manual entry and the scan listener both feed scan()', async () => {
    const { events } = mountTc()
    await wrapper!.find('[data-tool-manual] input').setValue('E100')
    await wrapper!.find('form').trigger('submit')
    await flushPromises()
    for (const ch of 'TW-01') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flushPromises()
    expect(events).toEqual([['checkout', 'TW-01', 'E100']])
  })

  it('disabled ignores scans and hides actions; empty list text', async () => {
    const { events, api } = mountTc({ disabled: true })
    await api.scan('E100')
    expect(events).toEqual([])
    expect(api.giveBack('TW-01')).toBeNull()
    expect(wrapper!.find('form').exists()).toBe(false)
    expect(wrapper!.find('[data-tool-list]').text()).toContain('所有工具都在')
  })

  it('giveBack on a tool that is not out returns null', async () => {
    const { api } = mountTc()
    expect(api.giveBack('TW-01')).toBeNull()
  })

  it('a stale async lookup is ignored after reset', async () => {
    let resolve!: (o: Operator) => void
    const { events, api, root } = mountTc({ lookup: () => new Promise<Operator>((r) => (resolve = r)) })
    await api.scan('MM-03')
    const p = api.scan('E100')
    api.done()
    resolve(people.E100!)
    await p
    await nextTick()
    expect(events).toEqual([])
    expect(root().attributes('data-phase')).toBe('idle')
  })
})
