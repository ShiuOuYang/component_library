import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptSignInSheet from '@/components/library/ui/ChptSignInSheet.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Attendee, SignInRecord } from '@/components/library/shared/signInSheet'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 11, 13, 30, 0).getTime()

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START - 10 * 60_000)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const roster: Attendee[] = [
  { id: 'E01', name: '王小明', dept: '製造' },
  { id: 'E02', name: '林美華', dept: '品保' },
  { id: 'E03', name: '陳志強' },
]
type Api = { scan: (c: string) => SignInRecord | null; signIn: (c: string, manual?: boolean) => SignInRecord | null; remove: (id: string) => SignInRecord | null }

function mountSheet(props: Record<string, unknown> = {}) {
  const records = ref<SignInRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptSignInSheet, {
          sound: false,
          roster,
          startAt: START,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: SignInRecord[]) => (records.value = v),
          onSignIn: (r: SignInRecord) => events.push(['sign-in', r.id, !!r.late, !!r.walkIn, !!r.manual]),
          onRemove: (r: SignInRecord) => events.push(['remove', r.id]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptSignInSheet).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-sign-in-sheet]')
  return { records, events, api, root }
}

describe('ChptSignInSheet', () => {
  it('signs in on time, late and walk-ins, and tracks attendance', async () => {
    const { records, events, api, root } = mountSheet({ resolveName: (id: string) => (id === 'V77' ? '訪客甲' : null) })
    api.scan('e01')
    vi.setSystemTime(START + 4 * 60_000)
    api.scan('E02')
    vi.setSystemTime(START + 12 * 60_000)
    api.scan('V77')
    await nextTick()
    expect(events).toEqual([
      ['sign-in', 'E01', false, false, false],
      ['sign-in', 'E02', false, false, false],
      ['sign-in', 'V77', true, true, false],
    ])
    expect(records.value[2]!.name).toBe('訪客甲')
    expect(root().find('[data-signin-count]').text()).toBe('2 / 3')
    expect(root().find('[data-signin-rate]').text()).toContain('67')
    expect(root().find('[data-signin-walkins]').exists()).toBe(true)
    expect(root().find('[data-signin-late]').exists()).toBe(false)
    expect(root().find('[data-signin-absent-id="E03"]').exists()).toBe(true)
    await root().find('[data-signin-absent-id="E03"]').trigger('click')
    expect(events[3]).toEqual(['sign-in', 'E03', true, false, true])
    await nextTick()
    expect(root().find('[data-signin-absent]').exists()).toBe(false)
    expect(root().find('[data-signin-late]').text()).toContain('1')
    expect(root().find('[data-signin-record="E03"]').text()).toContain('13:42')
    expect(root().find('[data-signin-message]').text()).toContain('12')
  })

  it('rejects duplicates and strangers when walk-ins are not allowed', async () => {
    const { events, api } = mountSheet({ allowWalkIn: false })
    api.scan('E01')
    api.scan('E01')
    api.scan('X9')
    expect(events.slice(1)).toEqual([
      ['reject', 'duplicate', 'E01'],
      ['reject', 'notOnRoster', 'X9'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('X9')
  })

  it('removes a sign-in and uses the manual input', async () => {
    const { records, events, root } = mountSheet()
    await root().find('[data-signin-manual] input').setValue('E02')
    await root().find('form').trigger('submit')
    await nextTick()
    await root().find('[data-signin-remove="E02"]').trigger('click')
    expect(events).toEqual([
      ['sign-in', 'E02', false, false, false],
      ['remove', 'E02'],
    ])
    expect(records.value).toEqual([])
  })

  it('does nothing when disabled', () => {
    const { api, root } = mountSheet({ disabled: true })
    expect(api.scan('E01')).toBeNull()
    expect(root().find('form').exists()).toBe(false)
    expect(root().find('[data-signin-absent-id="E01"]').attributes('disabled')).toBeDefined()
  })
})
