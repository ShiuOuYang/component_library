import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptSampleRetain from '@/components/library/ui/ChptSampleRetain.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { RetainMode, RetainSample } from '@/components/library/shared/sampleRetain'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 11, 9, 0, 0))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = {
  scan: (c: string) => unknown
  disposeAll: () => RetainSample[]
  setMode: (m: RetainMode) => void
  pending: string | null
}

const old = (id: string, lot: string, until: string, location = 'R-01'): RetainSample => ({ id, lot, location, retainedAt: '2025-12-01', until })

function mountRetain(props: Record<string, unknown> = {}, initial: RetainSample[] = []) {
  const samples = ref<RetainSample[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptSampleRetain, {
          sound: false,
          operator: 'OP',
          ...props,
          modelValue: samples.value,
          'onUpdate:modelValue': (v: RetainSample[]) => (samples.value = v),
          onRegister: (x: RetainSample) => events.push(['register', x.lot, x.location, x.until]),
          onDispose: (x: RetainSample) => events.push(['dispose', x.lot, x.disposedAt]),
          onLookup: (lot: string, xs: RetainSample[]) => events.push(['lookup', lot, xs.length]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptSampleRetain).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-sample-retain]')
  return { samples, events, api, root }
}

describe('ChptSampleRetain', () => {
  it('registers a lot then its location, with the retention date', async () => {
    const { samples, events, api, root } = mountRetain({ retainDays: 730, locations: ['R-01', 'R-02'] })
    api.scan('LT-100')
    await nextTick()
    expect(api.pending).toBe('LT-100')
    expect(root().find('[data-retain-panel]').attributes('data-tone')).toBe('info')
    expect(root().find('[data-retain-pending]').text()).toBe('LT-100')
    api.scan('X-9')
    await nextTick()
    expect(events).toEqual([['reject', 'location', 'X-9']])
    expect(api.pending).toBe('LT-100')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('X-9')
    api.scan('R-02')
    await nextTick()
    expect(samples.value).toHaveLength(1)
    expect(samples.value[0]).toMatchObject({ lot: 'LT-100', location: 'R-02', retainedAt: '2026-12-11', until: '2028-12-10', by: 'OP' })
    expect(events[1]).toEqual(['register', 'LT-100', 'R-02', '2028-12-10'])
    expect(root().find('[data-retain-panel]').attributes('data-tone')).toBe('success')
    expect(root().find('[data-retain-row="LT-100"]').exists()).toBe(true)
    api.scan('lt-100')
    expect(events[2]).toEqual(['reject', 'duplicate', 'lt-100'])
  })

  it('cancels a pending lot and uses the manual input for the location', async () => {
    const { samples, api, root } = mountRetain()
    api.scan('LT-1')
    await nextTick()
    await root().find('[data-retain-cancel]').trigger('click')
    expect(api.pending).toBeNull()
    api.scan('LT-2')
    await nextTick()
    await root().find('[data-retain-manual] input').setValue('SHELF-9')
    await root().find('form').trigger('submit')
    expect(samples.value.map((s) => [s.lot, s.location, s.until])).toEqual([['LT-2', 'SHELF-9', '2027-12-11']])
  })

  it('looks up where a lot is kept', async () => {
    const { events, api, root } = mountRetain({}, [old('a', 'LT-7', '2027-06-01', 'R-05'), old('b', 'LT-8', '2026-12-20')])
    api.setMode('lookup')
    api.scan('lt-7')
    await nextTick()
    expect(events).toEqual([['lookup', 'lt-7', 1]])
    expect(root().find('[data-retain-location]').text()).toBe('R-05')
    expect(root().find('[data-retain-found="a"]').attributes('data-status')).toBe('kept')
    expect(root().find('[data-retain-message]').text()).toContain('R-05')
    api.scan('LT-8')
    await nextTick()
    expect(root().find('[data-retain-found="b"]').attributes('data-status')).toBe('dueSoon')
    api.scan('LT-404')
    await nextTick()
    expect(events[2]).toEqual(['lookup', 'LT-404', 0])
    expect(events[3]).toEqual(['reject', 'notFound', 'LT-404'])
    expect(root().find('[data-retain-none]').exists()).toBe(true)
  })

  it('disposes overdue samples by scan, button or all at once', async () => {
    const list = [old('a', 'LT-1', '2026-12-01'), old('b', 'LT-2', '2026-11-01'), old('c', 'LT-3', '2026-10-01'), old('d', 'LT-4', '2027-03-01')]
    const { samples, events, api, root } = mountRetain({}, list)
    expect(root().find('[data-retain-mode]').text()).toContain('3')
    api.setMode('due')
    await nextTick()
    expect(root().findAll('[data-retain-due-row]').map((r) => r.attributes('data-retain-due-row'))).toEqual(['c', 'b', 'a'])
    api.scan('LT-4')
    expect(events[0]).toEqual(['reject', 'notDue', 'LT-4'])
    api.scan('LT-1')
    await nextTick()
    expect(events[1]).toEqual(['dispose', 'LT-1', '2026-12-11'])
    expect(samples.value.find((s) => s.id === 'a')?.disposedBy).toBe('OP')
    await root().find('[data-retain-dispose="b"]').trigger('click')
    expect(events[2]).toEqual(['dispose', 'LT-2', '2026-12-11'])
    expect(api.disposeAll().map((s) => s.id)).toEqual(['c'])
    await nextTick()
    expect(root().find('[data-retain-none]').exists()).toBe(true)
    api.scan('LT-1')
    expect(events[4]).toEqual(['reject', 'notFound', 'LT-1'])
  })

  it('does nothing when disabled', async () => {
    const { samples, api, root } = mountRetain({ disabled: true }, [old('a', 'LT-1', '2026-01-01')])
    expect(api.scan('LT-9')).toBeNull()
    expect(api.disposeAll()).toEqual([])
    expect(samples.value[0]!.disposedAt).toBeUndefined()
    expect(root().find('form').exists()).toBe(false)
  })
})
