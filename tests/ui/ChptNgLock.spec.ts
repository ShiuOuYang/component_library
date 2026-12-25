import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptNgLock from '@/components/library/ui/ChptNgLock.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { NgLockState, NgRecord } from '@/components/library/shared/ngLock'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(Date.UTC(2026, 11, 10, 8))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = { ok: (c?: string) => boolean; ng: (c?: string, r?: string) => boolean; unlock: () => boolean; state: NgLockState }

function mountLock(props: Record<string, unknown> = {}, initial: NgRecord[] = []) {
  const records = ref<NgRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptNgLock, {
          sound: false,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: NgRecord[]) => (records.value = v),
          onRecord: (r: NgRecord) => events.push(['record', r.ok, r.code]),
          onLock: (s: NgLockState, list: NgRecord[]) => events.push(['lock', s.reason, list.length]),
          onBlocked: (r: NgRecord) => events.push(['blocked', r.ok]),
          onRequestUnlock: (s: NgLockState) => events.push(['request-unlock', s.reason]),
          onUnlock: (info: { records: NgRecord[]; authorization: { approver: { id: string } } | null }) =>
            events.push(['unlock', info.records.length, info.authorization?.approver.id ?? null]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptNgLock).vm as unknown as Api
  return { records, events, api }
}
const root = () => wrapper!.get('[data-chpt-ng-lock]')

describe('ChptNgLock', () => {
  it('records OK / NG with the buttons and shows the streak', async () => {
    const { records, events } = mountLock()
    await wrapper!.get('[data-ng-ok]').trigger('click')
    await wrapper!.get('[data-ng-ng]').trigger('click')
    await wrapper!.get('[data-ng-ng]').trigger('click')
    expect(records.value.map((r) => r.ok)).toEqual([true, false, false])
    expect(events.map((e) => e[1])).toEqual([true, false, false])
    expect(wrapper!.get('[data-ng-stat="streak"]').text()).toContain('2 / 3')
    expect(wrapper!.get('[data-ng-headline]').text()).toContain('再一件不良就鎖機')
    expect(wrapper!.findAll('[data-ng-dot="ng"]')).toHaveLength(2)
    expect(wrapper!.get('[data-ng-stat="run"]').text()).toContain('1 / 3')
  })

  it('🔧 還沒有紀錄時，最近幾件與良率的位置先留著：記下第一件後按鈕不移位', async () => {
    mountLock({ recentCount: 12 })
    expect(wrapper!.get('[data-ng-recent]').classes()).toEqual(expect.arrayContaining(['min-h-4']))
    expect(wrapper!.get('[data-ng-recent]').classes()).not.toContain('flex-wrap')
    expect(wrapper!.get('[data-ng-stat="run"] dd').classes()).toContain('min-h-12')
    await wrapper!.get('[data-ng-ok]').trigger('click')
    expect(wrapper!.get('[data-ng-stat="run"] dd').text()).toContain('100')
    wrapper!.unmount()
    // 顯示的件數多：本來就會好幾行
    mountLock({ recentCount: 60 })
    expect(wrapper!.get('[data-ng-recent]').classes()).toContain('flex-wrap')
    wrapper!.unmount()
    mountLock({ recentCount: 0 })
    expect(wrapper!.find('[data-ng-recent]').exists()).toBe(false)
  })

  it('locks after N consecutive NG and blocks further results', async () => {
    const { records, events, api } = mountLock()
    // 同一個 tick 連續記錄也不會掉
    api.ng('A1')
    api.ng('A2')
    api.ng('A3')
    await nextTick()
    expect(records.value).toHaveLength(3)
    expect(root().attributes('data-locked')).toBe('true')
    expect(events.at(-1)).toEqual(['lock', 'consecutive', 3])
    expect(wrapper!.find('[data-ng-buttons]').exists()).toBe(false)
    expect(wrapper!.get('[data-ng-locked]').text()).toContain('連續 3 件不良')
    expect(wrapper!.get('[data-ng-lock-list]').text()).toContain('A3')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('已鎖機')

    expect(api.ok('A4')).toBe(false)
    expect(records.value).toHaveLength(3)
    expect(events.at(-1)).toEqual(['blocked', true])
  })

  it('locks on NG rate in the window', async () => {
    const { api, events } = mountLock({ consecutive: 0, window: 5, maxNg: 2 })
    expect(wrapper!.find('[data-ng-stat="streak"]').exists()).toBe(false)
    api.ng()
    api.ok()
    api.ok()
    await nextTick()
    expect(wrapper!.get('[data-ng-stat="window"]').text()).toContain('1 / 2')
    api.ng()
    await nextTick()
    expect(events.at(-1)).toEqual(['lock', 'rate', 4])
    expect(wrapper!.get('[data-ng-locked]').text()).toContain('最近 5 件有 2 件不良')
  })

  it('stays locked after reload because the state comes from the records', () => {
    const at = Date.now()
    mountLock({}, [
      { ok: false, at },
      { ok: false, at },
      { ok: false, at },
    ])
    expect(root().attributes('data-locked')).toBe('true')
  })

  it('emits request-unlock without verify, and unlock() clears the run', async () => {
    const at = Date.now()
    const { records, events, api } = mountLock({}, [
      { ok: true, at },
      { ok: false, at },
      { ok: false, at },
      { ok: false, at },
    ])
    await wrapper!.get('[data-ng-unlock]').trigger('click')
    expect(events.at(-1)).toEqual(['request-unlock', 'consecutive'])
    expect(api.unlock()).toBe(true)
    await nextTick()
    expect(records.value).toEqual([])
    expect(events.at(-1)).toEqual(['unlock', 4, null])
    expect(root().attributes('data-locked')).toBe('false')
    expect(api.unlock()).toBe(false)
  })

  it('unlocks through the built-in supervisor dialog when verify is given', async () => {
    const at = Date.now()
    const verify = vi.fn((code: string) => (code === 'S001' ? { id: 'S001', name: 'Lead' } : null))
    const { records, events } = mountLock({ verify, requester: 'E100' }, [
      { ok: false, at },
      { ok: false, at },
      { ok: false, at },
    ])
    await wrapper!.get('[data-ng-unlock]').trigger('click')
    await nextTick()
    const input = document.querySelector<HTMLInputElement>('[data-authorize-credential]')
    expect(input).not.toBeNull()
    input!.value = 'S001'
    input!.dispatchEvent(new Event('input'))
    await nextTick()
    document.querySelector('[data-chpt-authorize] form, form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    await nextTick()
    expect(verify).toHaveBeenCalled()
    expect(events.at(-1)).toEqual(['unlock', 3, 'S001'])
    expect(records.value).toEqual([])
  })
})
