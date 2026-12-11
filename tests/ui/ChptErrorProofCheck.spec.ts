import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptErrorProofCheck from '@/components/library/ui/ChptErrorProofCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ErrorProofDevice, ErrorProofRecord } from '@/components/library/shared/errorProof'

const T0 = new Date(2026, 11, 11, 8, 0, 0).getTime()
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

const devices: ErrorProofDevice[] = [
  { id: 'screw', name: 'Screw height', station: 'ST-1' },
  { id: 'cap', name: 'Cap presence', samples: ['ng'] },
]

function mountEp(props: Record<string, unknown> = {}, initial: ErrorProofRecord[] = []) {
  const records = ref<ErrorProofRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptErrorProofCheck, {
          sound: false,
          devices,
          operator: 'E1',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: ErrorProofRecord[]) => (records.value = v),
          onRecord: (r: ErrorProofRecord, s: { status: string }) => events.push(['record', r.deviceId, r.sample, r.correct, s.status]),
          onFail: (d: ErrorProofDevice) => events.push(['fail', d.id]),
          onVerified: (d: ErrorProofDevice) => events.push(['verified', d.id]),
          onReady: () => events.push(['ready']),
        }),
    },
    { attachTo: document.body },
  )
  return { records, events }
}
const dev = (id: string) => wrapper!.get(`[data-error-proof-device="${id}"]`)

describe('ChptErrorProofCheck', () => {
  it('verifies each device with OK and NG samples, then becomes ready', async () => {
    const { records, events } = mountEp()
    expect(wrapper!.get('[data-chpt-error-proof]').attributes('data-ready')).toBe('false')
    expect(wrapper!.get('[data-error-proof-headline]').text()).toContain('2')
    expect(dev('cap').findAll('[data-error-proof-sample]')).toHaveLength(1)
    await dev('screw').get('[data-error-proof-correct="ok"]').trigger('click')
    expect(dev('screw').attributes('data-status')).toBe('partial')
    await dev('screw').get('[data-error-proof-correct="ng"]').trigger('click')
    expect(dev('screw').attributes('data-status')).toBe('verified')
    expect(events).toContainEqual(['verified', 'screw'])
    await dev('cap').get('[data-error-proof-correct="ng"]').trigger('click')
    expect(events.at(-1)).toEqual(['ready'])
    expect(wrapper!.get('[data-chpt-error-proof]').attributes('data-ready')).toBe('true')
    expect(wrapper!.get('[data-error-proof-count]').text()).toBe('2 / 2')
    expect(records.value[0]).toEqual({ deviceId: 'screw', sample: 'ok', correct: true, at: T0, operator: 'E1' })
  })

  it('a wrong result marks the device failed; a correct re-test clears it', async () => {
    const { events } = mountEp()
    await dev('cap').get('[data-error-proof-wrong="ng"]').trigger('click')
    expect(dev('cap').attributes('data-status')).toBe('failed')
    expect(dev('cap').find('[data-error-proof-failed]').exists()).toBe(true)
    expect(events).toContainEqual(['fail', 'cap'])
    expect(wrapper!.get('[data-error-proof-headline]').text()).toContain('失效')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('Cap presence')
    await dev('cap').get('[data-error-proof-correct="ng"]').trigger('click')
    expect(dev('cap').attributes('data-status')).toBe('verified')
  })

  it('only counts records since the shift start (survives reload)', async () => {
    const old: ErrorProofRecord[] = [{ deviceId: 'cap', sample: 'ng', correct: true, at: T0 - 9 * 3600_000 }]
    mountEp({ since: T0 - 3600_000 }, old)
    expect(dev('cap').attributes('data-status')).toBe('pending')
    wrapper!.unmount()
    mountEp({ since: T0 - 3600_000 }, [{ deviceId: 'cap', sample: 'ng', correct: true, at: T0 - 600_000 }])
    expect(dev('cap').attributes('data-status')).toBe('verified')
    expect(dev('cap').text()).toContain('07:50')
  })

  it('record() API ignores unknown devices / samples and disabled state', async () => {
    mountEp()
    const api = wrapper!.findComponent(ChptErrorProofCheck).vm as unknown as { record: (d: string, s: 'ok' | 'ng', c: boolean) => unknown }
    expect(api.record('nope', 'ok', true)).toBeNull()
    expect(api.record('cap', 'ok', true)).toBeNull()
    expect(api.record('cap', 'ng', true)).not.toBeNull()
    await nextTick()
    wrapper!.unmount()
    mountEp({ disabled: true })
    expect(wrapper!.find('[data-error-proof-correct="ok"]').exists()).toBe(false)
  })
})
