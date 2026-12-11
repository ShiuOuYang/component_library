import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptEsdCheck from '@/components/library/ui/ChptEsdCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { EsdRecord } from '@/components/library/shared/esdCheck'

const T0 = new Date(2026, 11, 11, 8, 0, 0).getTime()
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

type Api = { scan: (b: string) => Promise<unknown>; submit: (r?: Record<string, boolean>) => EsdRecord | null }
const people: Record<string, { id: string; name: string }> = { B1: { id: 'E1', name: 'Amy' }, B2: { id: 'E2', name: 'Ben' } }
const lookup = vi.fn(async (b: string) => people[b] ?? null)

function mountEsd(props: Record<string, unknown> = {}, initial: EsdRecord[] = []) {
  const records = ref<EsdRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptEsdCheck, {
          sound: false,
          lookup,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: EsdRecord[]) => (records.value = v),
          onScan: (o: { id: string }, s: { state: string }) => events.push(['scan', o.id, s.state]),
          onUnknown: (b: string) => events.push(['unknown', b]),
          onPass: (r: EsdRecord) => events.push(['pass', r.operator]),
          onFail: (r: EsdRecord) => events.push(['fail', r.operator, r.results]),
          onExpired: (s: { operator: string }) => events.push(['expired', s.operator]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptEsdCheck).vm as unknown as Api
  return { records, events, api }
}
const phase = () => wrapper!.get('[data-chpt-esd-check]').attributes('data-phase')

describe('ChptEsdCheck', () => {
  it('badge → test → pass records and returns to idle after resetAfter', async () => {
    const { records, events, api } = mountEsd()
    await api.scan('B1')
    await nextTick()
    expect(phase()).toBe('test')
    expect(wrapper!.get('[data-esd-name]').text()).toBe('Amy')
    expect(events).toContainEqual(['scan', 'E1', 'none'])
    expect(wrapper!.get('[data-esd-submit]').attributes('disabled')).toBeDefined()
    await wrapper!.get('[data-esd-pass="wrist"]').trigger('click')
    await wrapper!.get('[data-esd-pass="foot"]').trigger('click')
    await wrapper!.get('[data-esd-submit]').trigger('click')
    expect(records.value).toEqual([{ operator: 'E1', name: 'Amy', at: T0, results: { wrist: true, foot: true }, pass: true }])
    expect(events).toContainEqual(['pass', 'E1'])
    expect(wrapper!.get('[data-esd-result="pass"]').text()).toContain('16:00')
    expect(wrapper!.get('[data-esd-row="E1"]').attributes('data-state')).toBe('valid')
    await vi.advanceTimersByTimeAsync(5000)
    expect(phase()).toBe('idle')
  })

  it('fail shows which item failed; retry can pass', async () => {
    const { events, api } = mountEsd()
    await api.scan('B2')
    await nextTick()
    expect(api.submit({ wrist: false, foot: true })).toMatchObject({ pass: false })
    await nextTick()
    expect(events).toContainEqual(['fail', 'E2', { wrist: false, foot: true }])
    expect(wrapper!.get('[data-esd-result="fail"]').text()).toContain('靜電手環')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('不能進站')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(phase()).toBe('result')
    await wrapper!.get('[data-esd-retry]').trigger('click')
    expect(api.submit({ wrist: true, foot: true })).toMatchObject({ pass: true })
  })

  it('valid person sees allowed status; expiry emits once', async () => {
    const { events, api } = mountEsd({ validFor: 2 * H }, [{ operator: 'E1', name: 'Amy', at: T0 - H, results: { wrist: true, foot: true }, pass: true }])
    await api.scan('B1')
    await nextTick()
    expect(phase()).toBe('status')
    expect(wrapper!.get('[data-esd-allowed]').text()).toContain('09:00')
    await wrapper!.get('[data-esd-cancel]').trigger('click')
    expect(wrapper!.get('[data-esd-row="E1"]').attributes('data-state')).toBe('valid')
    await vi.advanceTimersByTimeAsync(40 * 60_000)
    expect(wrapper!.get('[data-esd-row="E1"]').attributes('data-state')).toBe('expiring')
    await vi.advanceTimersByTimeAsync(30 * 60_000)
    expect(wrapper!.get('[data-esd-row="E1"]').attributes('data-state')).toBe('expired')
    expect(events.filter((e) => e[0] === 'expired')).toEqual([['expired', 'E1']])
  })

  it('unknown badge, no-lookup mode with scanner and manual input, single kind', async () => {
    const { events, api } = mountEsd()
    await api.scan('B9')
    await nextTick()
    expect(events).toContainEqual(['unknown', 'B9'])
    expect(wrapper!.get('[data-esd-message]').text()).toContain('B9')
    wrapper!.unmount()
    const second = mountEsd({ lookup: undefined, kinds: ['wrist'], showRoster: false })
    expect(wrapper!.find('[data-esd-roster]').exists()).toBe(false)
    for (const key of [...'E777', 'Enter']) {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      vi.advanceTimersByTime(5)
    }
    await flushPromises()
    expect(second.events).toContainEqual(['scan', 'E777', 'none'])
    expect(wrapper!.findAll('[data-esd-kind]')).toHaveLength(1)
    expect(second.api.submit({ wrist: true })).toMatchObject({ operator: 'E777', pass: true })
    await nextTick()
    await wrapper!.get('[data-esd-next]').trigger('click')
    await wrapper!.get('[data-esd-manual] input').setValue('E778')
    await wrapper!.get('form').trigger('submit')
    await flushPromises()
    expect(second.events).toContainEqual(['scan', 'E778', 'none'])
  })
})
