import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptLabelReprint from '@/components/library/ui/ChptLabelReprint.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ReprintEntry } from '@/components/library/shared/labelReprint'

const T0 = new Date(2026, 11, 11, 10, 0, 0).getTime()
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

type Api = { scan: (code: string) => Promise<unknown>; confirm: (why?: string) => unknown }
const known: Record<string, { title: string; detail: string }> = {
  SN100: { title: 'PN-77', detail: 'WO-1' },
  SN200: { title: 'PN-88', detail: 'WO-2' },
}
const lookup = vi.fn(async (s: string) => known[s.toUpperCase()] ?? null)
const supervisor = { id: 'S1', name: 'Boss' }

function mountReprint(props: Record<string, unknown> = {}, initial: ReprintEntry[] = []) {
  const history = ref<ReprintEntry[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLabelReprint, {
          sound: false,
          lookup,
          operator: 'E1',
          ...props,
          modelValue: history.value,
          'onUpdate:modelValue': (v: ReprintEntry[]) => (history.value = v),
          onScan: (s: string, c: { state: string }) => events.push(['scan', s, c.state]),
          onUnknown: (s: string) => events.push(['unknown', s]),
          onBlocked: (c: { serial: string; state: string }) => events.push(['blocked', c.serial, c.state]),
          onReturned: (s: string) => events.push(['returned', s]),
          onReprint: (e: ReprintEntry, info: { title?: string } | null) => events.push(['reprint', e.serial, e.copy, e.reason, e.approver ?? null, e.returned ?? false, info?.title ?? null]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptLabelReprint).vm as unknown as Api
  return { history, events, api }
}
const root = () => wrapper!.get('[data-chpt-label-reprint]')
async function authorize(code: string) {
  await nextTick()
  const input = document.querySelector<HTMLInputElement>('[data-authorize-credential]')!
  input.value = code
  input.dispatchEvent(new Event('input'))
  input.closest('form')!.dispatchEvent(new Event('submit'))
  await flushPromises()
}

describe('ChptLabelReprint', () => {
  it('unknown serials are rejected', async () => {
    const { events, api } = mountReprint()
    await api.scan('SN999')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('unknown')
    expect(events).toContainEqual(['unknown', 'SN999'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('SN999')
  })

  it('free reprint with a return reason: must scan the old label first', async () => {
    const { events, api, history } = mountReprint()
    await api.scan('SN100')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('reason')
    expect(wrapper!.get('[data-reprint-info]').text()).toContain('PN-77')
    expect(wrapper!.get('[data-reprint-chip]').text()).toContain('2')
    await wrapper!.get('[data-reprint-reason="damaged"]').trigger('click')
    expect(wrapper!.get('[data-reprint-hint]').text()).toContain('舊標籤')
    await wrapper!.get('[data-reprint-confirm]').trigger('click')
    expect(root().attributes('data-phase')).toBe('return')
    await api.scan('SN200')
    await nextTick()
    expect(wrapper!.get('[data-reprint-message]').text()).toContain('SN200')
    expect(root().attributes('data-phase')).toBe('return')
    await api.scan('sn100')
    await nextTick()
    expect(events).toContainEqual(['returned', 'SN100'])
    expect(events).toContainEqual(['reprint', 'SN100', 2, 'damaged', null, true, 'PN-77'])
    expect(history.value).toEqual([{ serial: 'SN100', at: T0, reason: 'damaged', copy: 2, operator: 'E1', returned: true }])
    expect(root().attributes('data-phase')).toBe('idle')
    expect(wrapper!.get('[data-reprint-done]').text()).toContain('SN100')
  })

  it('second reprint needs supervisor approval; without verify it is blocked', async () => {
    const prior: ReprintEntry[] = [{ serial: 'SN100', at: T0 - 3600_000, reason: 'fell-off', copy: 2 }]
    const first = mountReprint({}, prior)
    await first.api.scan('SN100')
    await nextTick()
    expect(wrapper!.get('[data-reprint-chip]').text()).toContain('主管授權')
    expect(wrapper!.get('[data-reprint-history]').text()).toContain('標籤脫落')
    expect(first.api.confirm('fell-off')).toBeNull()
    expect(first.events).toContainEqual(['blocked', 'SN100', 'authorize'])
    await nextTick()
    expect(root().attributes('data-phase')).toBe('blocked')
    wrapper!.unmount()

    const verify = vi.fn(async (code: string) => (code === 'S1' ? supervisor : null))
    const second = mountReprint({ verify }, prior)
    await second.api.scan('SN100')
    await nextTick()
    second.api.confirm('fell-off')
    await authorize('S1')
    expect(verify).toHaveBeenCalled()
    expect(second.events).toContainEqual(['reprint', 'SN100', 3, 'fell-off', 'Boss', false, 'PN-77'])
  })

  it('a reason that always needs approval, and the hard limit', async () => {
    const verify = vi.fn(async () => supervisor)
    const { events, api } = mountReprint({ verify, max: 2 }, [
      { serial: 'SN200', at: T0 - 2, reason: 'lost', copy: 2 },
      { serial: 'SN200', at: T0 - 1, reason: 'lost', copy: 3 },
    ])
    await api.scan('SN200')
    await nextTick()
    expect(events).toContainEqual(['blocked', 'SN200', 'blocked'])
    expect(wrapper!.get('[data-reprint-count]').text()).toContain('上限')
    expect(wrapper!.find('[data-reprint-reasons]').exists()).toBe(false)
    await wrapper!.get('[data-reprint-cancel]').trigger('click')
    await api.scan('SN100')
    await nextTick()
    await wrapper!.get('[data-reprint-reason="lost"]').trigger('click')
    expect(wrapper!.get('[data-reprint-confirm]').text()).toContain('授權')
    await wrapper!.get('[data-reprint-confirm]').trigger('click')
    await authorize('S1')
    expect(events).toContainEqual(['reprint', 'SN100', 2, 'lost', 'Boss', false, 'PN-77'])
  })

  it('custom reasons, no lookup, scanner and manual input', async () => {
    const { events } = mountReprint({ lookup: undefined, reasons: ['Smudged'] })
    for (const key of [...'ANY-1', 'Enter']) {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
      vi.advanceTimersByTime(5)
    }
    await flushPromises()
    expect(events).toContainEqual(['scan', 'ANY-1', 'free'])
    await wrapper!.get('[data-reprint-reason="Smudged"]').trigger('click')
    await wrapper!.get('[data-reprint-confirm]').trigger('click')
    expect(events).toContainEqual(['reprint', 'ANY-1', 2, 'Smudged', null, false, null])
    await wrapper!.get('[data-reprint-manual] input').setValue('ANY-1')
    await wrapper!.get('form').trigger('submit')
    await flushPromises()
    expect(events.filter((e) => e[0] === 'scan')).toHaveLength(2)
    expect(events.at(-1)).toEqual(['scan', 'ANY-1', 'authorize'])
  })
})
