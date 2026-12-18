import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptVibrationExposure from '@/components/library/ui/ChptVibrationExposure.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { VibRecord } from '@/components/library/shared/vibrationExposure'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const TOOLS = [
  { id: 'g', name: '砂輪機', magnitude: 5 },
  { id: 'd', name: '電鑽', magnitude: 3 },
]

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 18, 14, 0))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

type Api = { setMinutes: (id: string, m: number | null) => void; record: () => VibRecord | null }

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<VibRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptVibrationExposure, {
          tools: TOOLS,
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: VibRecord[]) => (records.value = v),
          onRecord: (r: VibRecord) => events.push(['record', r.worker, r.a8]),
          onOver: (r: VibRecord) => events.push(['over', r.worker]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptVibrationExposure).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-vibration-exposure]')
  return { records, events, api, root }
}
async function minutes(root: () => ReturnType<VueWrapper['find']>, id: string, v: string) {
  const i = root().find(`[data-vb-minutes="${id}"] input`)
  await i.setValue(v)
  await i.trigger('blur')
}

describe('ChptVibrationExposure', () => {
  it('lists tools with how long each can be used from zero', () => {
    const { root } = mountIt()
    expect(root().findAll('[data-vb-tool]')).toHaveLength(2)
    expect(root().find('[data-vb-rule]').text()).toBe('A(8) 行動值 2.5、限值 5 m/s²')
    expect(root().find('[data-vb-a8]').text()).toBe('0.00')
    expect(root().find('[data-vb-left="g"]').text()).toBe('到行動值 2 小時，到限值 8 小時')
    expect(root().find('[data-vb-message]').text()).toContain('填入每項工具今天的扳機時間')
  })

  it('updates A(8), points and remaining time as minutes are entered', async () => {
    const { root } = mountIt()
    await minutes(root, 'g', '120')
    expect(root().find('[data-vb-a8]').text()).toBe('2.50')
    expect(root().find('[data-vb-points]').text()).toBe('100')
    expect(root().find('[data-vb-result]').attributes('data-level')).toBe('action')
    expect(root().find('[data-vb-left="g"]').text()).toBe('已達行動值，到限值 6 小時')
    await minutes(root, 'd', '60')
    expect(root().find('[data-vb-a8]').text()).toBe('2.72')
    expect(root().find('[data-vb-total]').text()).toBe('扳機時間 3 小時')
  })

  it('requires a worker and a use, then records and clears', async () => {
    const { root, records, events } = mountIt({ operator: 'EHS1' })
    await root().find('[data-vb-record]').trigger('click')
    await root().find('[data-vb-worker] input').setValue('E101')
    await root().find('[data-vb-record]').trigger('click')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('請至少填一項工具的扳機時間')
    await minutes(root, 'd', '90')
    await root().find('[data-vb-record]').trigger('click')
    expect(events).toEqual([['reject', 'noWorker'], ['reject', 'noUse'], ['record', 'E101', 1.3]])
    expect(records.value[0]).toMatchObject({ id: 'HAV-261218-001', worker: 'E101', points: 27, level: 'ok', by: 'EHS1' })
    expect(records.value[0].uses).toEqual([{ tool: 'd', name: '電鑽', magnitude: 3, minutes: 90 }])
    await nextTick()
    expect(root().find('[data-vb-message]').text()).toContain('已記錄 E101：A(8) 1.30 m/s²')
    expect(root().find('[data-vb-a8]').text()).toBe('0.00')
    expect(root().find('[data-vb-record-row="HAV-261218-001"]').text()).toContain('1.30 m/s² · 27')
  })

  it('emits over and blocks further use past the limit', async () => {
    const { api, root, events } = mountIt({ worker: 'E202' })
    api.setMinutes('g', 600)
    await nextTick()
    expect(root().find('[data-vb-left="d"]').text()).toBe('已達限值，不可再使用')
    expect(api.record()?.level).toBe('over')
    expect(events).toEqual([['record', 'E202', 5.59], ['over', 'E202']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('E202 的 A(8) 5.59 m/s² 超過限值')
  })

  it('honours custom values and the disabled state', async () => {
    const { api, root } = mountIt({ eav: 2, elv: 4, worker: 'X', disabled: true })
    expect(root().find('[data-vb-rule]').text()).toBe('A(8) 行動值 2、限值 4 m/s²')
    expect(root().find('[data-vb-left="d"]').text()).toBe('到行動值 3 小時 33 分，到限值 14 小時 13 分')
    expect(root().find('[data-vb-record]').exists()).toBe(false)
    api.setMinutes('g', 60)
    await nextTick()
    expect(api.record()).toBeNull()
    expect(root().find('[data-vb-a8]').text()).toBe('0.00')
  })
})
