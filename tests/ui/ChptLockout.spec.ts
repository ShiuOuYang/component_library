import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptLockout from '@/components/library/ui/ChptLockout.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { EnergyPoint, LockoutEntry, LockoutLock } from '@/components/library/shared/lockout'

const T0 = new Date(2026, 11, 11, 9, 0, 0).getTime()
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

const points: EnergyPoint[] = [
  { id: 'E1', name: '主電源', type: 'electrical' },
  { id: 'A1', name: '氣源', type: 'pneumatic', hint: '關閉並洩壓' },
]
type Api = { lock: (p: string, l?: string) => LockoutLock | null; unlock: (p: string) => LockoutLock | null; verify: () => unknown }

function mountLo(props: Record<string, unknown> = {}, initial: LockoutEntry[] = []) {
  const entries = ref<LockoutEntry[]>(initial)
  const person = ref((props.person as string) ?? 'Amy')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLockout, {
          sound: false,
          points,
          ...props,
          person: person.value,
          modelValue: entries.value,
          'onUpdate:modelValue': (v: LockoutEntry[]) => (entries.value = v),
          onLock: (e: LockoutLock) => events.push(['lock', e.point, e.person, e.lock]),
          onUnlock: (e: LockoutLock) => events.push(['unlock', e.point, e.person]),
          onVerify: () => events.push(['verify']),
          onSafe: () => events.push(['safe']),
          onReleased: () => events.push(['released']),
          onReject: (k: string, p: string) => events.push(['reject', k, p]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptLockout).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-lockout]')
  return { entries, person, events, api, root }
}

describe('ChptLockout', () => {
  it('locks every point, verifies zero energy and becomes safe', async () => {
    const { entries, events, root } = mountLo()
    expect(root().attributes('data-phase')).toBe('idle')
    await root().find('[data-lockout-lock-btn="E1"]').trigger('click')
    expect(root().attributes('data-phase')).toBe('locking')
    expect(root().find('[data-lockout-detail]').text()).toContain('1 / 2 個能源點已上鎖')
    await root().find('[data-lockout-lock-btn="A1"]').trigger('click')
    expect(root().attributes('data-phase')).toBe('locked')
    expect(root().find('[data-lockout-point="A1"] [data-lockout-lock="Amy"]').exists()).toBe(true)
    vi.setSystemTime(T0 + 1000)
    await root().find('[data-lockout-verify]').trigger('click')
    expect(root().attributes('data-phase')).toBe('safe')
    expect(root().find('[data-lockout-banner]').text()).toContain('可以作業')
    expect(entries.value.map((e) => e.type)).toEqual(['lock', 'lock', 'verify'])
    expect(events).toEqual([['lock', 'E1', 'Amy', 'Amy'], ['lock', 'A1', 'Amy', 'Amy'], ['verify'], ['safe']])
  })

  it('needs every person on every point and only lets owners unlock', async () => {
    const { events, person, api, root } = mountLo()
    api.lock('E1')
    api.lock('A1')
    person.value = 'Ben'
    await nextTick()
    api.lock('E1')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('locking')
    expect(root().find('[data-lockout-detail]').text()).toContain('Ben 還有 1 個點沒上鎖')
    expect(root().find('[data-lockout-point="A1"]').text()).toContain('你還沒在這裡上鎖')
    api.lock('A1')
    api.verify()
    await nextTick()
    expect(root().attributes('data-phase')).toBe('safe')
    expect(root().find('[data-lockout-detail]').text()).toContain('Amy、Ben')
    // Ben 解自己的鎖；不能解 Amy 的
    vi.setSystemTime(T0 + 5000)
    api.unlock('E1')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('unlocking')
    expect(api.lock('E1')).toBeNull()
    api.unlock('A1')
    person.value = 'Amy'
    await nextTick()
    api.unlock('E1')
    api.unlock('A1')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('idle')
    expect(events.filter((e) => e[0] === 'released')).toHaveLength(1)
    expect(events).toContainEqual(['reject', 'notReady', 'E1'])
  })

  it('rejects unlocking someone else’s lock', async () => {
    const { events, person, api } = mountLo()
    api.lock('E1')
    person.value = 'Ben'
    await nextTick()
    expect(api.unlock('E1')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('只能解自己的鎖')
    expect(events.at(-1)).toEqual(['reject', 'notOwner', 'E1'])
  })

  it('asks for a lock tag when requireLockId and rejects a lock already in use', async () => {
    const { entries, events, person, root } = mountLo({ requireLockId: true })
    await root().find('[data-lockout-lock-btn="E1"]').trigger('click')
    expect(root().find('[data-lockout-lock-btn="E1"]').text()).toContain('請掃描鎖具')
    for (const ch of 'LK-07') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await nextTick()
    expect(entries.value[0]).toMatchObject({ point: 'E1', person: 'Amy', lock: 'LK-07' })
    expect(root().find('[data-lockout-lock="Amy"]').text()).toContain('LK-07')
    person.value = 'Ben'
    await nextTick()
    await root().find('[data-lockout-lock-btn="A1"]').trigger('click')
    for (const ch of 'LK-07') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await nextTick()
    expect(events.at(-1)).toEqual(['reject', 'lockInUse', 'A1'])
  })

  it('is read only without a person', () => {
    const { entries, api, root } = mountLo({ person: '' })
    expect(root().find('[data-lockout-no-person]').exists()).toBe(true)
    expect(root().find('[data-lockout-lock-btn="E1"]').exists()).toBe(false)
    expect(api.lock('E1')).toBeNull()
    expect(entries.value).toHaveLength(0)
  })
})
