import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptLotHold from '@/components/library/ui/ChptLotHold.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { LotHoldEntry } from '@/components/library/shared/lotHold'

const T0 = new Date(2026, 11, 11, 11, 0, 0).getTime()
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

type Api = { scan: (c: string) => unknown; hold: (why?: string) => LotHoldEntry | null; release: (why?: string) => LotHoldEntry | null }

function mountHold(props: Record<string, unknown> = {}, initial: LotHoldEntry[] = []) {
  const history = ref<LotHoldEntry[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLotHold, {
          sound: false,
          reasons: ['Contamination', 'Wrong spec'],
          releaseReasons: ['Use as is', 'Sorted OK'],
          operator: 'Q1',
          ...props,
          modelValue: history.value,
          'onUpdate:modelValue': (v: LotHoldEntry[]) => (history.value = v),
          onScan: (lot: string, s: { held: boolean }) => events.push(['scan', lot, s.held]),
          onHold: (e: LotHoldEntry) => events.push(['hold', e.lot, e.reason ?? null, e.note ?? null]),
          onRelease: (e: LotHoldEntry) => events.push(['release', e.lot, e.reason ?? null, e.approver ?? null]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptLotHold).vm as unknown as Api
  return { history, events, api }
}
const root = () => wrapper!.get('[data-chpt-lot-hold]')

describe('ChptLotHold', () => {
  it('holds a lot with a reason and note, then lists it', async () => {
    const { history, events, api } = mountHold({ note: true })
    expect(wrapper!.get('[data-lot-hold-list]').text()).toContain('目前沒有')
    api.scan('LOT-7')
    await nextTick()
    expect(root().attributes('data-state')).toBe('free')
    expect(wrapper!.get('[data-lot-hold-hold]').attributes('disabled')).toBeDefined()
    expect(api.hold()).toBeNull()
    await wrapper!.get('[data-lot-hold-reason="Contamination"]').trigger('click')
    await wrapper!.get('[data-lot-hold-note] input').setValue('  oil on parts ')
    await wrapper!.get('[data-lot-hold-hold]').trigger('click')
    expect(events).toContainEqual(['hold', 'LOT-7', 'Contamination', 'oil on parts'])
    expect(history.value).toEqual([{ lot: 'LOT-7', action: 'hold', at: T0, reason: 'Contamination', note: 'oil on parts', by: 'Q1' }])
    expect(root().attributes('data-state')).toBe('idle')
    expect(wrapper!.get('[data-lot-hold-row="LOT-7"]').text()).toContain('Contamination')
  })

  it('scanning a held lot warns; releasing without verify is direct', async () => {
    const { events, api, history } = mountHold({}, [{ lot: 'LOT-1', action: 'hold', at: T0 - 3600_000, reason: 'Wrong spec', by: 'Q9' }])
    await wrapper!.get('[data-lot-hold-row="LOT-1"] button').trigger('click')
    expect(events).toContainEqual(['scan', 'LOT-1', true])
    expect(root().attributes('data-state')).toBe('held')
    expect(wrapper!.get('[data-lot-hold-since]').text()).toContain('10:00')
    expect(wrapper!.get('[data-lot-hold-since]').text()).toContain('Q9')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('LOT-1')
    expect(wrapper!.find('[data-lot-hold-reason="Use as is"]').exists()).toBe(true)
    expect(api.release('Sorted OK')).not.toBeNull()
    expect(events).toContainEqual(['release', 'LOT-1', 'Sorted OK', null])
    expect(history.value).toHaveLength(2)
    await nextTick()
    expect(wrapper!.get('[data-lot-hold-list]').text()).toContain('目前沒有')
  })

  it('release with verify needs supervisor approval', async () => {
    const verify = vi.fn(async (c: string) => (c === '9999' ? { id: 'M1', name: 'Manager' } : null))
    const { events, api } = mountHold({ verify }, [{ lot: 'LOT-2', action: 'hold', at: T0 - 1000 }])
    api.scan('lot-2')
    await nextTick()
    expect(wrapper!.get('[data-lot-hold-release]').text()).toContain('授權')
    expect(api.release('Use as is')).toBeNull()
    await nextTick()
    const input = document.querySelector<HTMLInputElement>('[data-authorize-credential]')!
    input.value = '9999'
    input.dispatchEvent(new Event('input'))
    input.closest('form')!.dispatchEvent(new Event('submit'))
    await flushPromises()
    expect(events).toContainEqual(['release', 'lot-2', 'Use as is', 'Manager'])
  })

  it('scanner, manual input, cancel, no-reason mode and disabled', async () => {
    const { events, api } = mountHold({ reasons: [], showList: false })
    expect(wrapper!.find('[data-lot-hold-list]').exists()).toBe(false)
    for (const key of [...'LOT-9', 'Enter']) {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      vi.advanceTimersByTime(5)
    }
    await nextTick()
    expect(events).toContainEqual(['scan', 'LOT-9', false])
    await wrapper!.get('[data-lot-hold-cancel]').trigger('click')
    expect(root().attributes('data-state')).toBe('idle')
    await wrapper!.get('[data-lot-hold-manual] input').setValue('LOT-9')
    await wrapper!.get('form').trigger('submit')
    expect(api.hold()).toMatchObject({ lot: 'LOT-9', action: 'hold' })
    wrapper!.unmount()
    const d = mountHold({ disabled: true })
    expect(d.api.scan('X')).toBeNull()
    expect(wrapper!.find('[data-lot-hold-manual]').exists()).toBe(false)
  })
})
