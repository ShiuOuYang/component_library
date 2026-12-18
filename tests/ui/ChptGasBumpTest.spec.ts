import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptGasBumpTest from '@/components/library/ui/ChptGasBumpTest.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { GbDetector, GbRecord } from '@/components/library/shared/gasBumpTest'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const HOUR = 3_600_000
const START = new Date(2026, 11, 12, 7, 45).getTime()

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

const sensors = [
  { id: 'O2', label: 'O2', unit: '%', span: 18 },
  { id: 'H2S', label: 'H2S', unit: 'ppm', span: 25 },
]
const detectors: GbDetector[] = [
  { id: 'MX-001', name: '偵測器 1', sensors, calDueAt: START + 90 * 24 * HOUR },
  { id: 'MX-002', name: '偵測器 2', sensors, calDueAt: START - 24 * HOUR },
  { id: 'MX-003', name: '偵測器 3', sensors },
]
type Api = { scan: (c: string) => GbDetector | null; submit: (v?: Record<string, number>, a?: boolean) => GbRecord | null; cancel: () => void }

function mountIt(initial: GbRecord[] = [], props: Record<string, unknown> = {}) {
  const records = ref<GbRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptGasBumpTest, {
          detectors,
          operator: 'EHS1',
          sound: false,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: GbRecord[]) => (records.value = v),
          onTest: (r: GbRecord) => events.push(['test', r.detector, r.pass]),
          onFail: (r: GbRecord) => events.push(['fail', r.failed]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptGasBumpTest).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-gas-bump-test]')
  return { records, events, api, root }
}
async function num(root: () => ReturnType<VueWrapper['find']>, sel: string, v: string) {
  const i = root().find(`${sel} input`)
  await i.setValue(v)
  await i.trigger('blur')
}

describe('ChptGasBumpTest', () => {
  it('lists detectors by state with the problems first', () => {
    const { root } = mountIt([{ id: 'BT-261212-001', at: START - HOUR, detector: 'MX-003', readings: {}, alarm: true, pass: true, failed: [] }])
    const rows = root().findAll('[data-gb-detector]').map((r) => [r.attributes('data-gb-detector'), r.attributes('data-state')])
    expect(rows).toEqual([
      ['MX-002', 'calDue'],
      ['MX-001', 'due'],
      ['MX-003', 'ok'],
    ])
    expect(root().find('[data-gb-summary]').text()).toBe('可用 1 / 3 台')
    expect(root().find('[data-gb-last="MX-003"]').text()).toBe('上次 12/12 06:45')
    expect(root().find('[data-gb-pick="MX-002"]').exists()).toBe(false)
  })

  it('shows live deviation while entering readings and passes a good test', async () => {
    const { api, root, records, events } = mountIt()
    api.scan('mx-001')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('test')
    expect(root().find('[data-gb-dev="H2S"]').text()).toBe('標準 25 ppm')
    await num(root, '[data-gb-reading="O2"]', '18.3')
    await num(root, '[data-gb-reading="H2S"]', '23.5')
    expect(root().find('[data-gb-dev="O2"]').text()).toBe('偏差 +1.7%')
    expect(root().find('[data-gb-dev="H2S"]').text()).toBe('偏差 -6%')
    await root().find('[data-gb-alarm] input').setValue(true)
    await root().find('[data-gb-submit]').trigger('click')
    expect(events).toEqual([['test', 'MX-001', true]])
    expect(records.value[0]).toMatchObject({ id: 'BT-261212-001', readings: { O2: 18.3, H2S: 23.5 }, alarm: true, by: 'EHS1' })
    expect(root().find('[data-gb-message]').text()).toContain('偵測器 1 通過，可使用到 12/13 07:45')
    expect(root().find('[data-gb-state="MX-001"]').text()).toBe('可用')
  })

  it('fails a test with a sensor out of tolerance or no alarm', async () => {
    const { api, root, events } = mountIt()
    api.scan('MX-001')
    api.submit({ O2: 18, H2S: 19 }, false)
    await nextTick()
    expect(events).toEqual([
      ['test', 'MX-001', false],
      ['fail', ['H2S']],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('偵測器 1 不合格：H2S 偏差 -24%、警報未作動，請校正後再用')
    expect(root().find('[data-gb-detector="MX-001"]').attributes('data-state')).toBe('failed')
  })

  it('rejects unknown, overdue and incomplete tests', async () => {
    const { api, events } = mountIt()
    expect(api.scan('ZZ')).toBeNull()
    expect(api.scan('MX-002')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('偵測器 2 校正已於 12/11 到期，請送校正')
    api.scan('MX-003')
    expect(api.submit({ O2: 18 })).toBeNull()
    expect(events).toEqual([
      ['reject', 'unknownDetector', 'ZZ'],
      ['reject', 'calDue', 'MX-002'],
      ['reject', 'incomplete', 'MX-003'],
    ])
  })

  it('honours the tolerance and expires tests after the interval', async () => {
    const { api, root } = mountIt([], { tolerance: 0.25, intervalHours: 8 })
    api.scan('MX-003')
    expect(api.submit({ O2: 18, H2S: 19.5 }, true)?.pass).toBe(true)
    await vi.advanceTimersByTimeAsync(8 * HOUR + 60_000)
    await nextTick()
    expect(root().find('[data-gb-detector="MX-003"]').attributes('data-state')).toBe('due')
    await root().find('[data-gb-pick="MX-003"]').trigger('click')
    await root().find('[data-gb-cancel]').trigger('click')
    expect(root().attributes('data-phase')).toBe('scan')
  })
})
