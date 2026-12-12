import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptHeatStress from '@/components/library/ui/ChptHeatStress.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { HeatInput, HeatReading, HeatWorkload } from '@/components/library/shared/heatStress'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 6, 3, 14, 5).getTime()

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

type Api = { record: (v?: HeatInput & { area?: string; workload?: HeatWorkload }) => HeatReading | null }

function mountIt(props: Record<string, unknown> = {}) {
  const readings = ref<HeatReading[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptHeatStress, {
          areas: ['鍋爐房', '屋頂'],
          operator: 'S01',
          ...props,
          modelValue: readings.value,
          'onUpdate:modelValue': (v: HeatReading[]) => (readings.value = v),
          onRecord: (r: HeatReading) => events.push(['record', r.id, r.wbgt, r.level]),
          onStop: (r: HeatReading) => events.push(['stop', r.area]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptHeatStress).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-heat-stress]')
  return { readings, events, api, root }
}

async function type(root: () => ReturnType<VueWrapper['find']>, sel: string, v: string) {
  const i = root().find(`${sel} input`)
  await i.setValue(v)
  await i.trigger('blur')
}

describe('ChptHeatStress', () => {
  it('computes WBGT live and records a reading', async () => {
    const { readings, events, root } = mountIt()
    await root().find('[data-heat-area] select').setValue('鍋爐房')
    await type(root, '[data-heat-dry]', '32')
    await type(root, '[data-heat-wet]', '26')
    await type(root, '[data-heat-globe]', '33')
    expect(root().find('[data-heat-wbgt]').text()).toBe('28.1')
    expect(root().find('[data-heat-regime]').text()).toContain('每小時作業 45 分、休息 15 分')
    expect(root().find('[data-heat-live]').attributes('data-level')).toBe('regime')
    expect(root().find('[data-heat-row="75"]').attributes('data-current')).toBe('true')
    await root().find('[data-heat-workload] [role="radio"]:nth-child(1)').trigger('click')
    expect(root().find('[data-heat-regime]').text()).toContain('可連續作業')
    await root().find('form').trigger('submit')
    expect(readings.value[0]).toEqual({ id: 'HS-260703-001', at: START, area: '鍋爐房', workload: 'light', dry: 32, wet: 26, globe: 33, sun: false, wbgt: 28.1, level: 'ok', workMinutes: 60, by: 'S01' })
    expect(root().find('[data-heat-wbgt]').text()).toBe('—')
    expect(root().find('[data-heat-regime-of="鍋爐房"]').text()).toBe('可連續作業')
    expect(events).toEqual([['record', 'HS-260703-001', 28.1, 'ok']])
  })

  it('uses the outdoor formula with sun', async () => {
    const { root } = mountIt()
    await root().find('[data-heat-sun] input').setValue(true)
    await type(root, '[data-heat-wet]', '26')
    await type(root, '[data-heat-globe]', '45')
    expect(root().find('[data-heat-wbgt]').text()).toBe('—')
    await type(root, '[data-heat-dry]', '33')
    expect(root().find('[data-heat-wbgt]').text()).toBe('30.5')
  })

  it('emits stop when over every limit', async () => {
    const { events, api, root } = mountIt({ workload: 'heavy' })
    api.record({ area: '屋頂', dry: 36, wet: 30, globe: 38 })
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('屋頂 WBGT 32.4 超過標準，請立即停止作業')
    expect(root().find('[data-heat-stop-count]').text()).toBe('1 區要停止作業')
    expect(root().find('[data-heat-area-row="屋頂"]').attributes('data-level')).toBe('stop')
    expect(events).toEqual([
      ['record', 'HS-260703-001', 32.4, 'stop'],
      ['stop', '屋頂'],
    ])
  })

  it('rejects a missing area, missing values and wet above dry', async () => {
    const { readings, events, api, root } = mountIt()
    api.record({ dry: 30, wet: 25, globe: 35 })
    api.record({ area: '鍋爐房', globe: null })
    api.record({ globe: 35, wet: 31 })
    await nextTick()
    expect(root().find('[data-heat-wbgt]').text()).toBe('—')
    expect(root().text()).toContain('濕球溫度不會高於乾球溫度')
    expect(readings.value).toEqual([])
    expect(events).toEqual([
      ['reject', 'noArea'],
      ['reject', 'noValue'],
      ['reject', 'wetAboveDry'],
    ])
  })

  it('hides the form when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(root().find('form').exists()).toBe(false)
    expect(root().find('[data-heat-table]').exists()).toBe(true)
    expect(api.record({ area: '屋頂', dry: 30, wet: 25, globe: 35 })).toBeNull()
    expect(events).toEqual([])
  })
})
