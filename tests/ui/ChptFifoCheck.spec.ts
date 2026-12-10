import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptFifoCheck from '@/components/library/ui/ChptFifoCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FifoLot, FifoResult } from '@/components/library/shared/fifo'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

const lots: FifoLot[] = [
  { lotId: 'L-0603', date: '2026-06-03', expiry: '2026-12-01', qty: 100, location: 'A-03' },
  { lotId: 'L-0601', date: '2026-06-01', expiry: '2027-03-01', qty: 50, location: 'A-01' },
  { lotId: 'L-0602', date: '2026-06-02', expiry: '2026-11-01', qty: 80, location: 'A-02' },
  { lotId: 'L-0510', date: '2026-05-10', qty: 30, hold: true },
  { lotId: 'L-0401', date: '2026-04-01', expiry: '2026-06-01', qty: 10 },
]

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-06-15T08:00:00Z'))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountFifo(props: Record<string, unknown> = {}) {
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptFifoCheck, {
          lots,
          sound: false,
          ...props,
          onAccept: (l: FifoLot) => events.push(['accept', l.lotId]),
          onSkip: (l: FifoLot, r: FifoResult) => events.push(['skip', l.lotId, r.older.length]),
          onOverride: (l: FifoLot, reason: string) => events.push(['override', l.lotId, reason]),
          onReject: (c: string, r: FifoResult) => events.push(['reject', c, r.status]),
        }),
    },
    { attachTo: document.body },
  )
  return { events }
}

async function scan(code: string) {
  for (const key of code) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await vi.advanceTimersByTimeAsync(5)
  }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await vi.advanceTimersByTimeAsync(0)
  await nextTick()
}

const state = () => wrapper!.get('[data-chpt-fifo-check]').attributes('data-state')
const msg = () => wrapper!.get('[data-fifo-message]').text()

describe('ChptFifoCheck', () => {
  it('shows the next lot and the queue', () => {
    mountFifo()
    expect(wrapper!.get('[data-fifo-next-id]').text()).toBe('L-0601')
    expect(wrapper!.get('[data-fifo-next]').text()).toContain('A-01')
    expect(wrapper!.findAll('[data-fifo-lot]').map((l) => l.attributes('data-fifo-lot'))).toEqual(['L-0601', 'L-0602', 'L-0603'])
    expect(state()).toBe('idle')
  })

  it('accepts the oldest lot from a scan', async () => {
    const { events } = mountFifo()
    await scan('L-0601')
    expect(state()).toBe('ok')
    expect(msg()).toContain('L-0601')
    expect(events).toEqual([['accept', 'L-0601']])
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('L-0601')
  })

  it('warns when skipping older lots and lists them', async () => {
    const { events } = mountFifo()
    await scan('L-0603')
    expect(state()).toBe('skip')
    expect(msg()).toContain('L-0601')
    expect(wrapper!.findAll('[data-fifo-older] li')).toHaveLength(2)
    expect(events).toEqual([['skip', 'L-0603', 2]])
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('L-0603')
  })

  it('overrides with a typed reason', async () => {
    const { events } = mountFifo()
    await scan('L-0603')
    const submit = wrapper!.get('[data-fifo-override-submit]')
    expect(submit.attributes('disabled')).toBeDefined()
    await wrapper!.get('[data-fifo-override] input').setValue('舊批在二倉')
    await wrapper!.get('[data-fifo-override]').trigger('submit')
    expect(events.at(-1)).toEqual(['override', 'L-0603', '舊批在二倉'])
    expect(state()).toBe('ok')
  })

  it('offers reason options and can disable override', async () => {
    mountFifo({ overrideReasons: ['客戶指定批號', '舊批在別倉'] })
    await scan('L-0602')
    expect(wrapper!.find('[data-fifo-override] input[type="text"]').exists()).toBe(false)
    wrapper!.unmount()
    mountFifo({ allowOverride: false })
    await scan('L-0602')
    expect(state()).toBe('skip')
    expect(wrapper!.find('[data-fifo-override]').exists()).toBe(false)
  })

  it('uses fefo and tolerance days', async () => {
    const { events } = mountFifo({ rule: 'fefo' })
    expect(wrapper!.get('[data-fifo-next-id]').text()).toBe('L-0602')
    await scan('L-0602')
    expect(events).toEqual([['accept', 'L-0602']])
    wrapper!.unmount()
    const m = mountFifo({ toleranceDays: 2 })
    await scan('L-0603')
    expect(m.events).toEqual([['accept', 'L-0603']])
  })

  it('rejects held, expired and unknown lots; manual input works', async () => {
    const { events } = mountFifo()
    await scan('L-0510')
    expect(state()).toBe('hold')
    await scan('L-0401')
    expect(state()).toBe('expired')
    await wrapper!.get('[data-fifo-manual] input').setValue('X-999')
    await wrapper!.get('[data-fifo-manual]').element.closest('form')!.dispatchEvent(new Event('submit'))
    await nextTick()
    expect(state()).toBe('unknown')
    expect(events).toEqual([
      ['reject', 'L-0510', 'hold'],
      ['reject', 'L-0401', 'expired'],
      ['reject', 'X-999', 'unknown'],
    ])
    expect((wrapper!.get('[data-fifo-manual] input').element as HTMLInputElement).value).toBe('')
  })

  it('ignores scans when disabled and shows an empty queue message', async () => {
    const { events } = mountFifo({ disabled: true, lots: [{ lotId: 'Z', date: '2026-01-01', qty: 0 }] })
    await scan('Z-1234')
    expect(events).toEqual([])
    expect(wrapper!.get('[data-fifo-next]').text()).toContain('沒有可用的批')
  })
})
