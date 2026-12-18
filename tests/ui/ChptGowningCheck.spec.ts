import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptGowningCheck from '@/components/library/ui/ChptGowningCheck.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { GownPerson, GownRecord, GownStep, GownStepDone } from '@/components/library/shared/gowningCheck'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 18, 8, 0).getTime()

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

const people: GownPerson[] = [
  { id: 'E1', name: '阿明' },
  { id: 'E2', name: '新人', trained: false },
]
const steps: GownStep[] = [
  { id: 'cap', label: '戴髮帽' },
  { id: 'wash', label: '洗手', minSeconds: 20 },
  { id: 'suit', label: '穿無塵衣' },
]
type Api = { scan: (c: string) => GownPerson | null; tap: (id: string) => GownStepDone | GownRecord | null; cancel: () => void }

function mountIt(props: Record<string, unknown> = { steps }, initial: GownRecord[] = []) {
  const records = ref<GownRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptGowningCheck, {
          people,
          operator: 'QA1',
          sound: false,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: GownRecord[]) => (records.value = v),
          onStep: (s: GownStepDone) => events.push(['step', s.step]),
          onComplete: (r: GownRecord) => events.push(['complete', r.person, r.seconds]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptGowningCheck).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-gowning-check]')
  return { records, events, api, root }
}
const click = (root: () => ReturnType<VueWrapper['find']>, id: string) => root().find(`[data-gw-step="${id}"] button`).trigger('click')

describe('ChptGowningCheck', () => {
  it('uses the ten default steps when none are given', async () => {
    const { api, root } = mountIt({})
    api.scan('E1')
    await nextTick()
    expect(root().findAll('[data-gw-step]')).toHaveLength(10)
    expect(root().find('[data-gw-message]').text()).toContain('阿明：第 1 / 10 步 換無塵室鞋')
    expect(root().find('[data-gw-timer="airShower"]').text()).toBe('至少 15 秒，點一下開始計時')
  })

  it('walks through the steps with a timed step and records the total time', async () => {
    const { api, root, events, records } = mountIt()
    api.scan('e1')
    await nextTick()
    await vi.advanceTimersByTimeAsync(5000)
    await click(root, 'cap')
    expect(root().find('[data-gw-step="cap"]').attributes('data-state')).toBe('done')
    await click(root, 'wash')
    await vi.advanceTimersByTimeAsync(12_000)
    expect(root().find('[data-gw-timer="wash"]').text()).toBe('還要 8 秒')
    expect(root().find('[data-gw-elapsed]').text()).toBe('0:17')
    await vi.advanceTimersByTimeAsync(8000)
    expect(root().find('[data-gw-timer="wash"]').text()).toBe('時間到，點一下完成')
    await click(root, 'wash')
    await vi.advanceTimersByTimeAsync(10_000)
    await click(root, 'suit')
    expect(events).toEqual([['step', 'cap'], ['step', 'wash'], ['step', 'suit'], ['complete', 'E1', 35]])
    expect(records.value[0]).toMatchObject({ id: 'GW-261218-001', by: 'QA1', startedAt: START })
    expect(root().attributes('data-phase')).toBe('scan')
    expect(root().find('[data-gw-message]').text()).toContain('阿明 著裝完成（0:35），可以進入')
    expect(root().find('[data-gw-today]').text()).toBe('今日 1 人，平均 0:35')
  })

  it('blocks skipped steps and a timed step that is too short', async () => {
    const { api, root, events } = mountIt()
    api.scan('E1')
    await nextTick()
    await click(root, 'suit')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('順序不對，下一步是 戴髮帽')
    await click(root, 'cap')
    await click(root, 'wash')
    await vi.advanceTimersByTimeAsync(5000)
    await click(root, 'wash')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('洗手 時間不足，還要 15 秒')
    expect(events.filter((e) => e[0] === 'reject')).toEqual([
      ['reject', 'outOfOrder', 'suit'],
      ['reject', 'tooShort', 'wash'],
    ])
  })

  it('rejects unknown and untrained people', async () => {
    const { api, events } = mountIt()
    expect(api.scan('Z9')).toBeNull()
    expect(api.scan('E2')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('新人 還沒受過著裝訓練')
    expect(events).toEqual([
      ['reject', 'unknownPerson', 'Z9'],
      ['reject', 'notTrained', 'E2'],
    ])
  })

  it('aborts a session and starts from the manual input', async () => {
    const { api, root } = mountIt()
    await root().find('[data-gw-manual] input').setValue('E1')
    await root().find('form').trigger('submit')
    expect(root().attributes('data-phase')).toBe('gowning')
    expect(api.tap('cap')).toMatchObject({ step: 'cap' })
    await root().find('[data-gw-cancel]').trigger('click')
    expect(root().attributes('data-phase')).toBe('scan')
    expect(api.tap('wash')).toBeNull()
  })
})
