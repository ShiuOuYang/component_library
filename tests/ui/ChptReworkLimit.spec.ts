import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptReworkLimit from '@/components/library/ui/ChptReworkLimit.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ReworkCheck, ReworkEntry } from '@/components/library/shared/reworkLimit'

const T0 = new Date(2026, 11, 10, 8, 0, 0).getTime()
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

type Api = { scan: (code: string) => ReworkCheck | null; record: (why?: string) => ReworkEntry | null }
const reasons = ['Solder bridge', 'Missing part']

function mountRework(props: Record<string, unknown> = {}, initial: ReworkEntry[] = []) {
  const history = ref<ReworkEntry[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptReworkLimit, {
          sound: false,
          reasons,
          station: 'RW-1',
          operator: 'E100',
          ...props,
          modelValue: history.value,
          'onUpdate:modelValue': (v: ReworkEntry[]) => (history.value = v),
          onScan: (s: string, c: ReworkCheck) => events.push(['scan', s, c.state]),
          onRework: (e: ReworkEntry, c: ReworkCheck) => events.push(['rework', e.serial, e.reason, c.count, e.override ?? false]),
          onExceeded: (c: ReworkCheck) => events.push(['exceeded', c.serial]),
          onScrap: (c: ReworkCheck) => events.push(['scrap', c.serial]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptReworkLimit).vm as unknown as Api
  return { history, events, api }
}
const root = () => wrapper!.get('[data-chpt-rework-limit]')
async function scanKeys(code: string) {
  for (const key of [...code, 'Enter']) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
    vi.advanceTimersByTime(5)
  }
  await nextTick()
}

describe('ChptReworkLimit', () => {
  it('looks up a serial from the scanner and records a rework with a reason', async () => {
    const { history, events } = mountRework()
    expect(root().attributes('data-state')).toBe('idle')
    await scanKeys('SN100')
    expect(root().attributes('data-state')).toBe('ok')
    expect(wrapper!.get('[data-rework-count]').text()).toBe('已重工 0 / 2 次')
    expect(wrapper!.get('[data-rework-headline]').text()).toBe('可以重工（還剩 2 次）')
    expect(wrapper!.get('[data-rework-record]').attributes('disabled')).toBeDefined()
    await wrapper!.findAll('[data-rework-reasons] button')[0].trigger('click')
    await wrapper!.get('[data-rework-record]').trigger('click')
    expect(history.value).toEqual([{ serial: 'SN100', at: expect.any(Number), reason: 'Solder bridge', station: 'RW-1', operator: 'E100' }])
    expect(events).toEqual([
      ['scan', 'SN100', 'ok'],
      ['rework', 'SN100', 'Solder bridge', 1, false],
    ])
    expect(root().attributes('data-state')).toBe('idle')
  })

  it('warns on the last allowed rework and lists the history', async () => {
    const { api } = mountRework({}, [{ serial: 'SN200', at: T0 - 3_600_000, reason: 'Missing part', station: 'RW-2' }])
    api.scan('sn200')
    await nextTick()
    expect(root().attributes('data-state')).toBe('last')
    expect(wrapper!.get('[data-rework-headline]').text()).toBe('這是最後一次可以重工')
    expect(wrapper!.get('[data-rework-history]').text()).toContain('12/10 07:00')
    expect(wrapper!.get('[data-rework-history]').text()).toContain('Missing part')
  })

  it('blocks a serial at the limit and offers scrap', async () => {
    const at = T0 - 1000
    const { events, api, history } = mountRework({}, [
      { serial: 'SN300', at },
      { serial: 'SN300', at },
    ])
    api.scan('SN300')
    await nextTick()
    expect(root().attributes('data-state')).toBe('exceeded')
    expect(wrapper!.find('[data-rework-record]').exists()).toBe(false)
    expect(wrapper!.find('[data-rework-override]').exists()).toBe(false)
    expect(api.record('Solder bridge')).toBeNull()
    expect(history.value).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('已達重工上限 2 次')
    await wrapper!.get('[data-rework-scrap]').trigger('click')
    expect(events.at(-1)).toEqual(['scrap', 'SN300'])
    expect(events).toContainEqual(['exceeded', 'SN300'])
  })

  it('lets a supervisor override the limit, and records who approved it', async () => {
    const at = T0 - 1000
    const verify = vi.fn((code: string) => (code === '1234' ? { id: 'S001', name: 'Lead' } : null))
    const { history, events, api } = mountRework({ verify, max: 1 }, [{ serial: 'SN400', at }])
    api.scan('SN400')
    await nextTick()
    await wrapper!.get('[data-rework-override]').trigger('click')
    await nextTick()
    // 原因在授權視窗裡選
    const reason = [...document.querySelectorAll<HTMLElement>('[data-chpt-authorize] label, [data-chpt-authorize] button')].find((el) => el.textContent?.includes('Missing part'))
    reason?.click()
    const input = document.querySelector<HTMLInputElement>('[data-authorize-credential]')!
    input.value = '1234'
    input.dispatchEvent(new Event('input'))
    await nextTick()
    document.querySelector('[data-chpt-authorize] form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
    expect(history.value.at(-1)).toMatchObject({ serial: 'SN400', override: true, approver: 'Lead', reason: 'Missing part' })
    expect(events.at(-1)).toEqual(['rework', 'SN400', 'Missing part', 2, true])
  })

  it('takes manual input and works without a limit', async () => {
    const { events } = mountRework({ max: 0, reasons: [] })
    await wrapper!.get('[data-rework-manual] input').setValue('ABC-1')
    await wrapper!.get('[data-rework-manual]').element.closest('form')!.dispatchEvent(new Event('submit'))
    await nextTick()
    expect(wrapper!.get('[data-rework-count]').text()).toBe('已重工 0 次')
    expect(wrapper!.get('[data-rework-headline]').text()).toBe('可以重工')
    await wrapper!.get('[data-rework-record]').trigger('click')
    expect(events.at(-1)).toEqual(['rework', 'ABC-1', undefined, 1, false])
  })
})
