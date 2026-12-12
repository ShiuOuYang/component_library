import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptVisitorLog from '@/components/library/ui/ChptVisitorLog.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { VisitorForm, VisitorVisit } from '@/components/library/shared/visitorLog'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const M = 60_000
const START = new Date(2026, 11, 11, 9, 5).getTime()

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

type Api = { checkIn: (f: VisitorForm) => VisitorVisit | null; checkOut: (b: string) => VisitorVisit | null; scan: (c: string) => VisitorVisit | null }

function mountIt(props: Record<string, unknown> = {}) {
  const visits = ref<VisitorVisit[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptVisitorLog, {
          sound: false,
          ...props,
          modelValue: visits.value,
          'onUpdate:modelValue': (v: VisitorVisit[]) => (visits.value = v),
          onCheckIn: (v: VisitorVisit) => events.push(['check-in', v.name, v.badge]),
          onCheckOut: (v: VisitorVisit) => events.push(['check-out', v.name, v.outAt! - v.inAt]),
          onReject: (k: string, d: string) => events.push(['reject', k, d]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptVisitorLog).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-visitor-log]')
  return { visits, events, api, root }
}

describe('ChptVisitorLog', () => {
  it('checks a visitor in from the form after the safety briefing', async () => {
    const { visits, events, root } = mountIt({ briefing: ['全程配戴訪客證', '禁止拍照'] })
    expect(root().findAll('[data-visitor-briefing] li').map((l) => l.text())).toEqual(['全程配戴訪客證', '禁止拍照'])
    await root().find('[data-visitor-name] input').setValue('陳大文')
    await root().find('[data-visitor-company] input').setValue('大成電子')
    await root().find('[data-visitor-host] input').setValue('林經理')
    await root().find('[data-visitor-badge] input').setValue('V-07')
    await root().find('[data-visitor-form]').trigger('submit')
    expect(events).toEqual([['reject', 'notBriefed', '']])
    await root().find('[data-visitor-briefed] input[type="checkbox"]').setValue(true)
    await root().find('[data-visitor-form]').trigger('submit')
    expect(visits.value[0]).toMatchObject({ name: '陳大文', company: '大成電子', host: '林經理', badge: 'V-07', briefed: true, inAt: START })
    expect(visits.value[0].purpose).toBeUndefined()
    await nextTick()
    expect((root().find('[data-visitor-name] input').element as HTMLInputElement).value).toBe('')
    expect(root().find('[data-visitor="V-07"]').text()).toContain('陳大文 · 大成電子')
    expect(root().find('[data-visitor-stay="V-07"]').text()).toBe('09:05 入廠 · 0 分')
    expect(root().find('[data-visitor-summary]').text()).toBe('在廠 1 人 · 已離廠 0 人')
  })

  it('checks out by scanning the badge, and fills the badge field otherwise', async () => {
    const { events, api, root } = mountIt({ requireBriefing: false })
    api.checkIn({ name: '王', host: '林', badge: 'V-01' })
    vi.setSystemTime(START + 47 * M)
    api.scan('v-01')
    api.scan('V-02')
    await nextTick()
    expect((root().find('[data-visitor-badge] input').element as HTMLInputElement).value).toBe('V-02')
    expect(root().find('[data-visitor-message]').text()).toContain('王 離廠（停留 47 分鐘）')
    expect(events).toEqual([
      ['check-in', '王', 'V-01'],
      ['check-out', '王', 47 * M],
    ])
    expect(root().find('[data-visitor-summary]').text()).toBe('在廠 0 人 · 已離廠 1 人')
  })

  it('rejects missing fields and badges in use', async () => {
    const { events, api } = mountIt({ requireBriefing: false })
    api.checkIn({ name: '', host: '林', badge: 'V-01' })
    api.checkIn({ name: '王', host: ' ', badge: 'V-01' })
    api.checkIn({ name: '王', host: '林', badge: '' })
    api.checkIn({ name: '王', host: '林', badge: 'V-01' })
    api.checkIn({ name: '張', host: '林', badge: 'v-01' })
    api.checkOut('V-99')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('訪客證 V-99 沒有在廠紀錄')
    expect(events).toEqual([
      ['reject', 'noName', ''],
      ['reject', 'noHost', ''],
      ['reject', 'noBadge', ''],
      ['check-in', '王', 'V-01'],
      ['reject', 'badgeInUse', 'v-01'],
      ['reject', 'unknownBadge', 'V-99'],
    ])
  })

  it('flags visitors who stay too long and checks out with the row button', async () => {
    const { events, api, root } = mountIt({ requireBriefing: false, maxStay: 60 })
    api.checkIn({ name: '王', host: '林', badge: 'V-01', purpose: '稽核' })
    vi.setSystemTime(START + 61 * M)
    await vi.advanceTimersByTimeAsync(30_000)
    expect(root().find('[data-visitor="V-01"]').attributes('data-overstay')).toBe('true')
    expect(root().find('[data-visitor-overstay-count]').text()).toBe('逾時 1 人')
    expect(root().find('[data-visitor="V-01"]').text()).toContain('拜訪 林 · 稽核')
    await root().find('[data-visitor-out="V-01"]').trigger('click')
    expect(events[events.length - 1][0]).toBe('check-out')
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.checkIn({ name: '王', host: '林', badge: 'V-01', briefed: true })).toBeNull()
    expect(api.scan('V-01')).toBeNull()
    await nextTick()
    expect(root().find('[data-visitor-form]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
