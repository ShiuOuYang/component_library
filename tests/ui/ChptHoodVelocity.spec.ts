import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptHoodVelocity from '@/components/library/ui/ChptHoodVelocity.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { HoodRecord } from '@/components/library/shared/hoodVelocity'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()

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

type Api = { setPoint: (i: number, v: number | null) => void; record: () => HoodRecord | null }

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<HoodRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptHoodVelocity, {
          operator: 'IH',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: HoodRecord[]) => (records.value = v),
          onRecord: (r: HoodRecord) => events.push(['record', r.hood, r.pass]),
          onFail: (r: HoodRecord) => events.push(['fail', r.min]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const hv = wrapper.findComponent(ChptHoodVelocity)
  return { records, events, hv, api: hv.vm as unknown as Api }
}

const fill = (api: Api, vals: number[]) => vals.forEach((v, i) => api.setPoint(i, v))

describe('ChptHoodVelocity', () => {
  it('包圍式依有機溶劑 0.4 m/s 判定，並算排氣量', async () => {
    const { hv, api } = mountIt({ initial: { width: 1.2, height: 0.6 } })
    expect(hv.findAll('[data-hv-point]')).toHaveLength(4)
    expect(hv.find('[data-hv-required]').text()).toContain('包圍式控制風速 0.40 m/s')
    fill(api, [0.5, 0.6, 0.45, 0.7])
    await hv.vm.$nextTick()
    expect(hv.find('[data-hv-min]').text()).toBe('0.45 m/s')
    expect(hv.find('[data-hv-avg]').text()).toBe('0.56')
    expect(hv.find('[data-hv-flow]').text()).toBe('24.3 m³/min')
    expect(hv.find('[data-hv-result]').attributes('data-tone')).toBe('ok')
    api.setPoint(2, 0.3)
    await hv.vm.$nextTick()
    expect(hv.find('[data-hv-point="2"]').attributes('data-low')).toBe('true')
    expect(hv.find('[data-hv-message]').text()).toContain('1 點低於控制風速 0.40 m/s')
  })

  it('切換型式與法規改變門檻，外裝式提示量最遠位置', async () => {
    const { hv } = mountIt()
    const [std, type] = hv.findAllComponents({ name: 'ChptSelect' })
    type.vm.$emit('update:modelValue', 'up')
    await hv.vm.$nextTick()
    expect(hv.find('[data-hv-required]').text()).toContain('上方外裝式控制風速 1.00 m/s')
    expect(hv.find('[data-hv-hint]').text()).toContain('最遠的作業位置')
    std.vm.$emit('update:modelValue', 'specificGas')
    type.vm.$emit('update:modelValue', 'enclosing')
    await hv.vm.$nextTick()
    expect(hv.find('[data-hv-required]').text()).toContain('0.50 m/s')
  })

  it('可覆寫控制風速並改變點數', async () => {
    const { hv } = mountIt({ required: { organic: { enclosing: 0.6 } } })
    expect(hv.find('[data-hv-required]').text()).toContain('0.60 m/s')
    await hv.findAll('[data-hv-count] [role="radio"]')[3].trigger('click')
    expect(hv.findAll('[data-hv-point]')).toHaveLength(9)
  })

  it('記錄合格與不合格', async () => {
    const { hv, api, events, records } = mountIt({ initial: { hood: '調漆台', width: 1, height: 0.5 } })
    fill(api, [0.5, 0.5, 0.6, 0.55])
    api.record()
    expect(records.value[0]).toMatchObject({ id: 'HV-261218-001', hood: '調漆台', type: 'enclosing', standard: 'organic', required: 0.4, min: 0.5, flow: 16.1, pass: true, by: 'IH' })
    await hv.vm.$nextTick()
    expect(hv.find('[data-hv-min]').text()).toBe('—')
    expect(hv.find('[data-hv-message]').text()).toContain('調漆台 最低 0.50 m/s，符合')
    fill(api, [0.3, 0.5, 0.6, 0.55])
    api.record()
    expect(events).toEqual([
      ['record', '調漆台', true],
      ['record', '調漆台', false],
      ['fail', 0.3],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('未達 0.40 m/s')
    expect(hv.findAll('[data-hv-history] [data-hv-entry]')).toHaveLength(2)
  })

  it('欄位不完整時拒絕', async () => {
    const { hv, api, events } = mountIt()
    await hv.find('[data-hv-record]').trigger('click')
    await hv.find('[data-hv-hood] input').setValue('H1')
    api.setPoint(0, 0.5)
    await hv.find('[data-hv-record]').trigger('click')
    expect(events).toEqual([['reject', 'noHood'], ['reject', 'incomplete']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('還有點位沒有填風速')
  })

  it('停用時不能記錄或填寫', () => {
    const { hv, api } = mountIt({ disabled: true })
    api.setPoint(0, 1)
    expect(api.record()).toBeNull()
    expect(hv.find('[data-hv-record]').exists()).toBe(false)
  })
})
