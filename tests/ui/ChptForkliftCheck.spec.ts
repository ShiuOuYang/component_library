import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptForkliftCheck from '@/components/library/ui/ChptForkliftCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Forklift, ForkliftAnswer, ForkliftCheckItem, ForkliftInspection } from '@/components/library/shared/forkliftCheck'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 7, 30).getTime()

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

const items: ForkliftCheckItem[] = [
  { id: 'brake', label: '煞車', critical: true, hint: '踩到底不會沉' },
  { id: 'horn', label: '喇叭', critical: true },
  { id: 'light', label: '頭燈' },
]
type Api = {
  scan: (c: string) => Forklift | null
  answer: (id: string, v: ForkliftAnswer) => void
  allOk: () => void
  submit: (hours?: number, note?: string) => ForkliftInspection | null
  cancel: () => void
  release: (id: string) => Forklift | null
}

function mountIt(props: Record<string, unknown> = {}) {
  const log = ref<ForkliftInspection[]>([])
  const fleet = ref<Forklift[]>([
    { id: 'FL-01', name: '1 號車', model: '電動 2.5 噸', hours: 1200, serviceAt: 1250 },
    { id: 'FL-02', name: '2 號車', hours: 800 },
    { id: 'FL-03', name: '3 號車', lockedOut: true, lockReason: '貨叉鏈條鬆' },
  ])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptForkliftCheck, {
          sound: false,
          items,
          operator: 'D05',
          ...props,
          modelValue: log.value,
          'onUpdate:modelValue': (v: ForkliftInspection[]) => (log.value = v),
          fleet: fleet.value,
          'onUpdate:fleet': (v: Forklift[]) => (fleet.value = v),
          onInspect: (x: ForkliftInspection) => events.push(['inspect', x.forklift, x.pass, x.failed]),
          onLockout: (f: Forklift) => events.push(['lockout', f.id, f.lockReason]),
          onRelease: (f: Forklift) => events.push(['release', f.id]),
          onServiceDue: (f: Forklift, hrs: number) => events.push(['service-due', f.id, hrs]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptForkliftCheck).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-forklift-check]')
  return { log, fleet, events, api, root }
}

describe('ChptForkliftCheck', () => {
  it('checks every item and marks the forklift ready', async () => {
    const { log, fleet, events, api, root } = mountIt()
    api.scan('fl-02')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('check')
    expect(root().find('[data-fk-message]').text()).toContain('2 號車：點檢 0 / 3 項')
    await root().find('[data-fk-hours] input').setValue('812.5')
    await root().find('[data-fk-hours] input').trigger('blur')
    for (const id of ['brake', 'horn', 'light']) await root().find(`[data-fk-ok="${id}"]`).trigger('click')
    expect(root().find('[data-fk-item="light"]').attributes('data-answer')).toBe('ok')
    await root().find('[data-fk-submit]').trigger('click')
    expect(log.value[0]).toMatchObject({ forklift: 'FL-02', hours: 812.5, pass: true, by: 'D05', at: START })
    expect(fleet.value[1].hours).toBe(812.5)
    expect(root().find('[data-fk-forklift="FL-02"]').attributes('data-state')).toBe('pass')
    expect(root().find('[data-fk-status="FL-02"]').text()).toBe('合格 · 07:30 · D05')
    expect(root().find('[data-fk-progress]').text()).toBe('今日已點檢 1 / 3 台')
    expect(events).toEqual([['inspect', 'FL-02', true, []]])
  })

  it('locks the forklift out when a critical item fails, then releases it', async () => {
    const { fleet, events, api, root } = mountIt()
    api.scan('FL-02')
    api.allOk()
    api.answer('brake', 'ng')
    await nextTick()
    expect(root().find('[data-fk-submit]').text()).toContain('送出並停用')
    expect(api.submit(813)).toBeNull()
    api.submit(813, '煞車踩下去會沉')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('2 號車 停用：煞車 不合格，請通知維修')
    expect(fleet.value[1]).toMatchObject({ lockedOut: true, lockReason: '點檢不合格：煞車' })
    expect(root().find('[data-fk-locked-count]').text()).toBe('停用 2 台')
    api.scan('FL-02')
    await root().find('[data-fk-release="FL-02"]').trigger('click')
    expect(fleet.value[1].lockedOut).toBe(false)
    expect(events).toEqual([
      ['reject', 'needRemark', 'FL-02'],
      ['inspect', 'FL-02', false, ['brake']],
      ['lockout', 'FL-02', '點檢不合格：煞車'],
      ['reject', 'lockedOut', 'FL-02'],
      ['release', 'FL-02'],
    ])
  })

  it('lets it run with minor defects and flags service when due', async () => {
    const { events, api, root } = mountIt()
    api.scan('FL-01')
    api.allOk()
    api.answer('light', 'ng')
    await nextTick()
    await root().find('[data-fk-remark] input').setValue('右頭燈不亮')
    await root().find('[data-fk-hours] input').setValue('1251')
    await root().find('[data-fk-hours] input').trigger('blur')
    expect(root().find('[data-fk-service-hint]').text()).toBe('已到 1250 h 保養點')
    await root().find('[data-fk-submit]').trigger('click')
    expect(root().find('[data-fk-forklift="FL-01"]').attributes('data-state')).toBe('defects')
    expect(root().find('[data-fk-defects="FL-01"]').text()).toBe('頭燈')
    expect(events).toEqual([
      ['inspect', 'FL-01', true, ['light']],
      ['service-due', 'FL-01', 1251],
    ])
  })

  it('rejects unknown forklifts, missing hours, lower hours and unfinished checks', async () => {
    const { events, api } = mountIt()
    api.scan('ZZ')
    api.scan('FL-03')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('3 號車 停用中（貨叉鏈條鬆），維修放行後才能使用')
    api.scan('FL-01')
    api.submit()
    api.submit(1100)
    api.answer('brake', 'ok')
    api.submit(1201)
    api.cancel()
    expect(events).toEqual([
      ['reject', 'unknown', 'ZZ'],
      ['reject', 'lockedOut', 'FL-03'],
      ['reject', 'noHours', 'FL-01'],
      ['reject', 'hoursBackward', 'FL-01'],
      ['reject', 'incomplete', 'FL-01'],
    ])
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.scan('FL-01')).toBeNull()
    expect(api.release('FL-03')).toBeNull()
    await nextTick()
    expect(root().find('[data-fk-manual]').exists()).toBe(false)
    expect(root().find('[data-fk-release="FL-03"]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
