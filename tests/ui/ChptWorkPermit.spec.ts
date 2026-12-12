import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptWorkPermit from '@/components/library/ui/ChptWorkPermit.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { PermitDraft, PermitTemplate, WorkPermit } from '@/components/library/shared/workPermit'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 8, 0).getTime()
const MIN = 60_000

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(START)
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const templates: PermitTemplate[] = [
  {
    id: 'hot',
    name: '動火作業',
    checks: [
      { id: 'ext', label: '滅火器就位' },
      { id: 'clear', label: '清除可燃物', hint: '半徑 10 m' },
    ],
    gases: [
      { id: 'O2', label: 'O2', unit: '%', min: 19.5, max: 23.5 },
      { id: 'LEL', label: 'LEL', unit: '%', max: 10 },
    ],
    validHours: 2,
    needWatcher: true,
  },
  { id: 'height', name: '高處作業', checks: [{ id: 'belt', label: '安全帶' }], validHours: 4 },
]
const locations = ['A 棟 2F', '鍋爐房']
type Api = { issue: (v?: Partial<PermitDraft>) => WorkPermit | null; close: (id: string, note?: string) => WorkPermit | null; tick: () => void }
const hotDraft: Partial<PermitDraft> = { type: 'hot', location: '鍋爐房', work: '焊接管線', checks: ['ext', 'clear'], gas: { O2: 20.9, LEL: 0 }, watcher: '王小明' }

function mountIt(props: Record<string, unknown> = {}, initial: WorkPermit[] = []) {
  const permits = ref<WorkPermit[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptWorkPermit, {
          templates,
          locations,
          applicant: 'E07',
          ...props,
          modelValue: permits.value,
          'onUpdate:modelValue': (v: WorkPermit[]) => (permits.value = v),
          onIssue: (p: WorkPermit) => events.push(['issue', p.id, p.type]),
          onClose: (p: WorkPermit) => events.push(['close', p.id, p.closeNote]),
          onExpire: (p: WorkPermit) => events.push(['expire', p.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptWorkPermit).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-work-permit]')
  return { permits, events, api, root }
}

describe('ChptWorkPermit', () => {
  it('issues a permit from the form', async () => {
    const { permits, events, root } = mountIt()
    await root().find('[data-permit-type] [role="radio"]:nth-child(2)').trigger('click')
    expect(root().find('[data-permit-valid-hint]').text()).toBe('有效 4 小時，現在開立到 12:00')
    await root().find('[data-permit-location] select').setValue('A 棟 2F')
    await root().find('[data-permit-work] input').setValue('更換燈具')
    await root().find('[data-permit-checks] input[value="belt"]').setValue(true)
    expect(root().text()).toContain('安全措施 1/1')
    await root().find('[data-permit-form]').trigger('submit')
    expect(permits.value[0]).toEqual({
      id: 'PTW-261212-01',
      type: 'height',
      location: 'A 棟 2F',
      work: '更換燈具',
      checks: ['belt'],
      gas: {},
      applicant: 'E07',
      issuedAt: START,
      expiresAt: START + 4 * 60 * MIN,
      status: 'active',
    })
    expect(root().find('[data-permit="PTW-261212-01"]').text()).toContain('A 棟 2F · 更換燈具')
    expect(root().find('[data-permit-time-of="PTW-261212-01"]').text()).toBe('剩 4 小時 0 分')
    expect(root().find('[data-permit-active-count]').text()).toBe('1 張有效')
    expect(events).toEqual([['issue', 'PTW-261212-01', 'height']])
  })

  it('blocks missing items, failed gas tests and a missing watcher', async () => {
    const { permits, events, api, root } = mountIt()
    api.issue({ type: 'hot' })
    api.issue({ location: '鍋爐房' })
    api.issue({ work: '焊接管線' })
    api.issue({ checks: ['ext', 'clear'] })
    api.issue({ gas: { O2: 18, LEL: 12 } })
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('氣體偵測不合格：O2、LEL，不能開立')
    expect(root().find('[data-permit-gas="O2"]').attributes('data-out')).toBe('true')
    api.issue({ gas: { O2: 20.9, LEL: 0 } })
    const p = api.issue({ watcher: '王小明' })
    expect(p?.watcher).toBe('王小明')
    expect(p?.gas).toEqual({ O2: 20.9, LEL: 0 })
    expect(permits.value).toHaveLength(1)
    expect(events.map((e) => e[1])).toEqual(['noLocation', 'noWork', 'checksIncomplete', 'noGas', 'gasOut', 'noWatcher', 'PTW-261212-01'])
  })

  it('marks expiring and overdue permits and emits expire once', async () => {
    const { events, api, root } = mountIt({ warnMinutes: 30 })
    api.issue(hotDraft)
    await vi.advanceTimersByTimeAsync(95 * MIN)
    expect(root().find('[data-permit="PTW-261212-01"]').attributes('data-state')).toBe('expiring')
    expect(root().find('[data-permit-expiring-count]').text()).toBe('1 張快到期')
    expect(root().find('[data-permit-time-of="PTW-261212-01"]').text()).toBe('剩 25 分')
    await vi.advanceTimersByTimeAsync(25 * MIN)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('PTW-261212-01（鍋爐房）已逾時')
    expect(root().find('[data-permit="PTW-261212-01"]').attributes('data-state')).toBe('expired')
    expect(root().find('[data-permit-expired-count]').text()).toBe('1 張逾時')
    await vi.advanceTimersByTimeAsync(5 * MIN)
    expect(root().find('[data-permit-time-of="PTW-261212-01"]').text()).toBe('逾時 5 分')
    api.tick()
    expect(events).toEqual([
      ['issue', 'PTW-261212-01', 'hot'],
      ['expire', 'PTW-261212-01'],
    ])
  })

  it('closes a permit with a note', async () => {
    const { permits, events, api, root } = mountIt()
    api.issue(hotDraft)
    await vi.advanceTimersByTimeAsync(40 * MIN)
    await root().find('[data-permit-close="PTW-261212-01"]').trigger('click')
    await root().find('[data-permit-close-note] input').setValue('現場已清理')
    await root().find('[data-permit-close-submit]').trigger('click')
    expect(permits.value[0]).toMatchObject({ status: 'closed', closedAt: START + 40 * MIN, closeNote: '現場已清理' })
    expect(root().find('[data-permit-state-of="PTW-261212-01"]').text()).toBe('已關閉')
    expect(root().find('[data-permit-time-of="PTW-261212-01"]').text()).toBe('08:40 關閉')
    expect(api.close('PTW-261212-01')).toBeNull()
    expect(events).toEqual([
      ['issue', 'PTW-261212-01', 'hot'],
      ['close', 'PTW-261212-01', '現場已清理'],
      ['reject', 'unknown'],
    ])
  })

  it('hides the form when disabled', async () => {
    const existing: WorkPermit = { id: 'PTW-261212-01', type: 'hot', location: '鍋爐房', work: '焊接', checks: [], gas: {}, issuedAt: START, expiresAt: START + 60 * MIN, status: 'active' }
    const { events, api, root } = mountIt({ disabled: true }, [existing])
    expect(root().find('[data-permit-form]').exists()).toBe(false)
    expect(root().find('[data-permit-close="PTW-261212-01"]').exists()).toBe(false)
    expect(api.issue(hotDraft)).toBeNull()
    expect(events).toEqual([])
  })
})
