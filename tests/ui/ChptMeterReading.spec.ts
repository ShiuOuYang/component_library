import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptMeterReading from '@/components/library/ui/ChptMeterReading.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Meter, MeterReadingEntry } from '@/components/library/shared/meterReading'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 8, 0).getTime()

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

const meters: Meter[] = [
  { id: 'E-01', name: '總電錶', unit: 'kWh', last: 1200, lastAt: new Date(2026, 10, 12).getTime(), multiplier: 40, maxUsage: 8000 },
  { id: 'W-01', name: '自來水', unit: 'm³', last: 99_980, rollover: 99_999 },
]
type Api = { scan: (c: string) => Meter | null; submit: (v?: number, note?: string) => MeterReadingEntry | null; cancel: () => void; undo: () => MeterReadingEntry | null }

function mountIt(props: Record<string, unknown> = {}) {
  const readings = ref<MeterReadingEntry[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptMeterReading, {
          sound: false,
          meters,
          operator: 'U12',
          ...props,
          modelValue: readings.value,
          'onUpdate:modelValue': (v: MeterReadingEntry[]) => (readings.value = v),
          onRead: (x: MeterReadingEntry) => events.push(['read', x.meter, x.value, x.usage]),
          onHighUsage: (x: MeterReadingEntry) => events.push(['high', x.meter, x.remark]),
          onUndo: (x: MeterReadingEntry) => events.push(['undo', x.meter]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
          onComplete: (xs: MeterReadingEntry[]) => events.push(['complete', xs.length]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptMeterReading).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-meter-reading]')
  return { readings, events, api, root }
}

describe('ChptMeterReading', () => {
  it('reads each meter, previews usage and completes the round', async () => {
    const { readings, events, api, root } = mountIt()
    expect(root().find('[data-meter-message]').text()).toContain('下一個：總電錶')
    api.scan('e-01')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('enter')
    expect(root().find('[data-meter-last]').text()).toBe('上次 1200 kWh (11/12)')
    await root().find('[data-meter-value] input').setValue('1350')
    await root().find('[data-meter-value] input').trigger('blur')
    expect(root().find('[data-meter-preview]').text()).toBe('用量 6000 kWh')
    await root().find('[data-meter-record]').trigger('click')
    api.scan('W-01')
    api.submit(15)
    await nextTick()
    expect(readings.value[1]).toMatchObject({ meter: 'W-01', value: 15, usage: 35, rolled: true, by: 'U12', at: START })
    expect(root().find('[data-meter-usage="W-01"]').text()).toContain('用量 35 m³ · 歸零')
    expect(root().find('[data-meter-totals]').text()).toContain('6000 kWh')
    expect(root().attributes('data-complete')).toBe('true')
    expect(events).toEqual([
      ['read', 'E-01', 1350, 6000],
      ['read', 'W-01', 15, 35],
      ['complete', 2],
    ])
  })

  it('needs a reason when usage is above the limit', async () => {
    const { events, api, root } = mountIt()
    api.scan('E-01')
    expect(api.submit(1450)).toBeNull()
    await nextTick()
    expect(root().find('[data-meter-high-hint]').text()).toContain('8000 kWh')
    expect(root().find('[data-meter-record]').attributes('disabled')).toBeDefined()
    await root().find('[data-meter-remark] input').setValue('加班趕工')
    await root().find('[data-meter-record]').trigger('click')
    await nextTick()
    expect(root().find('[data-meter="E-01"]').attributes('data-state')).toBe('high')
    expect(root().find('[data-meter-high-count]').text()).toBe('用量偏高 1')
    expect(events).toEqual([
      ['read', 'E-01', 1450, 10000],
      ['high', 'E-01', '加班趕工'],
    ])
  })

  it('rejects unknown meters, repeats, missing and lower readings', async () => {
    const { events, api } = mountIt()
    api.scan('ZZ')
    api.scan('E-01')
    api.submit(1100)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('總電錶 讀數比上次 1200 kWh 小，請再確認')
    api.cancel()
    api.scan('E-01')
    api.submit()
    api.submit(1300)
    api.scan('E-01')
    expect(events).toEqual([
      ['reject', 'unknown', 'ZZ'],
      ['reject', 'backward', 'E-01'],
      ['reject', 'noValue', 'E-01'],
      ['read', 'E-01', 1300, 4000],
      ['reject', 'duplicate', 'E-01'],
    ])
  })

  it('cancels, undoes and does nothing when disabled', async () => {
    const { readings, events, api, root } = mountIt()
    api.scan('W-01')
    api.cancel()
    await nextTick()
    expect(root().attributes('data-phase')).toBe('scan')
    api.scan('W-01')
    api.submit(99_990)
    await nextTick()
    await root().find('[data-meter-undo]').trigger('click')
    expect(readings.value).toEqual([])
    expect(events).toEqual([
      ['read', 'W-01', 99_990, 10],
      ['undo', 'W-01'],
    ])
    wrapper?.unmount()
    const d = mountIt({ disabled: true })
    expect(d.api.scan('W-01')).toBeNull()
    await nextTick()
    expect(d.root().find('[data-meter-manual]').exists()).toBe(false)
  })

  it('accepts a code typed by hand', async () => {
    const { root } = mountIt()
    await root().find('[data-meter-manual] input').setValue('w-01')
    await root().find('form').trigger('submit')
    expect(root().attributes('data-phase')).toBe('enter')
    expect(root().find('[data-meter="W-01"]').attributes('data-state')).toBe('current')
  })
})
