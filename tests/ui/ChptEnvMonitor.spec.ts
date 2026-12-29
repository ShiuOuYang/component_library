import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptEnvMonitor from '@/components/library/ui/ChptEnvMonitor.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { EnvLevel, EnvSensor } from '@/components/library/shared/envMonitor'

const T0 = Date.UTC(2026, 11, 10, 8)
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''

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

type Api = { acknowledge: (id: string) => boolean; acknowledgeAll: () => number }

function mountMonitor(initial: EnvSensor[], props: Record<string, unknown> = {}) {
  const sensors = ref<EnvSensor[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptEnvMonitor, {
          sound: false,
          ...props,
          sensors: sensors.value,
          onAlarm: (s: EnvSensor, level: EnvLevel) => events.push(['alarm', s.id, level]),
          onWarn: (s: EnvSensor) => events.push(['warn', s.id]),
          onRecover: (s: EnvSensor, from: EnvLevel) => events.push(['recover', s.id, from]),
          onAcknowledge: (s: EnvSensor) => events.push(['ack', s.id]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptEnvMonitor).vm as unknown as Api
  return { sensors, events, api }
}
const card = (id: string) => wrapper!.get(`[data-sensor="${id}"]`)
const setValue = (sensors: { value: EnvSensor[] }, id: string, value: number | null) => {
  sensors.value = sensors.value.map((s) => (s.id === id ? { ...s, value, updatedAt: Date.now() } : s))
}

const base = (): EnvSensor[] => [
  { id: 't', label: 'Room temp', unit: '°C', value: 22, updatedAt: T0, min: 18, max: 26, warnMin: 19, warnMax: 25, history: [21, 22, 22.4] },
  { id: 'h', label: 'Room RH', unit: '%RH', value: 45, updatedAt: T0, min: 30, max: 60, decimals: 0 },
]

describe('ChptEnvMonitor', () => {
  it('shows each sensor with value, unit, range, trend and summary', () => {
    mountMonitor(base())
    expect(card('t').attributes('data-level')).toBe('ok')
    expect(card('t').get('[data-env-value]').text()).toBe('22.0')
    expect(card('t').text()).toContain('°C')
    expect(card('t').get('[data-env-range]').text()).toBe('範圍 18.0–26.0 °C')
    expect(card('t').find('[data-env-trend] polyline').exists()).toBe(true)
    expect(card('h').get('[data-env-value]').text()).toBe('45')
    expect(card('h').find('[data-env-trend]').exists()).toBe(false)
    expect(wrapper!.get('[data-env-summary]').text()).toContain('正常 2')
    expect(card('t').get('[data-env-age]').text()).toBe('更新於 0 秒前')
  })

  it('alarms when a value leaves the range, then recovers', async () => {
    const { sensors, events } = mountMonitor(base())
    setValue(sensors, 't', 27.4)
    await nextTick()
    expect(card('t').attributes('data-level')).toBe('alarm')
    expect(card('t').get('[data-env-deviation]').text()).toBe('高 1.4 °C')
    expect(card('t').get('[data-env-value]').classes()).toContain('text-danger')
    expect(events).toEqual([['alarm', 't', 'alarm']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('Room temp 超限：27.4 °C')
    expect(wrapper!.get('[data-env-summary]').text()).toContain('超限 1')

    setValue(sensors, 't', 22)
    await nextTick()
    expect(card('t').attributes('data-level')).toBe('ok')
    expect(events[1]).toEqual(['recover', 't', 'alarm'])
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('Room temp 已恢復')
  })

  it('emits warn once when entering the warning band', async () => {
    const { sensors, events } = mountMonitor(base())
    setValue(sensors, 't', 25.4)
    await nextTick()
    setValue(sensors, 't', 25.6)
    await nextTick()
    expect(card('t').attributes('data-level')).toBe('warn')
    expect(events).toEqual([['warn', 't']])
  })

  it('treats a sensor that stopped updating as offline', async () => {
    const { sensors, events } = mountMonitor(base(), { staleAfter: 60_000 })
    vi.advanceTimersByTime(30_000)
    setValue(sensors, 'h', 46)
    await nextTick()
    vi.advanceTimersByTime(32_000)
    await nextTick()
    expect(card('t').attributes('data-level')).toBe('stale')
    expect(card('t').classes()).toContain('border-dashed')
    expect(card('t').get('[data-env-age]').text()).toBe('更新於 1 分鐘前')
    expect(card('h').attributes('data-level')).toBe('ok')
    expect(events).toEqual([['alarm', 't', 'stale']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('Room temp 沒有更新')

    // 新的讀值進來就恢復
    setValue(sensors, 't', 22)
    await nextTick()
    expect(card('t').attributes('data-level')).toBe('ok')
    expect(events[1]).toEqual(['recover', 't', 'stale'])
  })

  it('mutes an alarm until the sensor alarms again', async () => {
    const { sensors, events, api } = mountMonitor(base(), { alarmInterval: 5000 })
    setValue(sensors, 't', 30)
    await nextTick()
    expect(card('t').find('[data-env-ack]').exists()).toBe(true)
    await card('t').get('[data-env-ack]').trigger('click')
    expect(events.at(-1)).toEqual(['ack', 't'])
    expect(card('t').find('[data-env-ack]').exists()).toBe(false)
    expect(api.acknowledge('t')).toBe(false)
    expect(api.acknowledge('h')).toBe(false)

    // 回到正常再超限：要重新確認
    setValue(sensors, 't', 22)
    await nextTick()
    setValue(sensors, 't', 10)
    await nextTick()
    expect(card('t').find('[data-env-ack]').exists()).toBe(true)
  })

  it('sorts by severity and mutes everything at once', async () => {
    const { sensors, api, events } = mountMonitor(base(), { sortBySeverity: true })
    expect(wrapper!.findAll('[data-sensor]').map((x) => x.attributes('data-sensor'))).toEqual(['t', 'h'])
    setValue(sensors, 'h', 80)
    await nextTick()
    expect(wrapper!.findAll('[data-sensor]').map((x) => x.attributes('data-sensor'))).toEqual(['h', 't'])
    setValue(sensors, 't', 5)
    await nextTick()
    expect(wrapper!.find('[data-env-ack-all]').exists()).toBe(true)
    expect(api.acknowledgeAll()).toBe(2)
    await nextTick()
    expect(wrapper!.find('[data-env-ack-all]').exists()).toBe(false)
    expect(events.filter((e) => e[0] === 'ack')).toHaveLength(2)
  })

  it('測站很多時，全部靜音、每秒更新時間都不用把走勢重算一次', async () => {
    let read = 0
    const many = Array.from({ length: 50 }, (_, i) => ({
      id: `s${i}`,
      label: `測站 ${i}`,
      value: 99,
      max: 30,
      updatedAt: T0,
      get history() {
        read++
        return [20, 25, 99]
      },
    }))
    const { api, events } = mountMonitor(many)
    expect(read).toBe(50)
    expect(wrapper!.findAll('[data-env-trend]')).toHaveLength(50)
    expect(api.acknowledgeAll()).toBe(50)
    await nextTick()
    expect(events.filter((e) => e[0] === 'ack').map((e) => e[1])).toEqual(many.map((s) => s.id))
    expect(wrapper!.find('[data-env-ack]').exists()).toBe(false)
    expect(api.acknowledgeAll()).toBe(0)
    vi.advanceTimersByTime(3000)
    await nextTick()
    expect(card('s0').get('[data-env-age]').text()).toContain('3')
    expect(read).toBe(50)
  })
})
