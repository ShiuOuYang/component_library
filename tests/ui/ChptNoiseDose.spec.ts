import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptNoiseDose from '@/components/library/ui/ChptNoiseDose.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { NoiseRecord, NoiseSegment } from '@/components/library/shared/noiseDose'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 17, 0).getTime()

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

type Api = { addSegment: (s?: Partial<NoiseSegment>) => NoiseSegment | null; removeSegment: (i: number) => void; record: () => NoiseRecord | null }

function mountIt(props: Record<string, unknown> = {}) {
  const records = ref<NoiseRecord[]>([])
  const worker = ref((props.worker as string | undefined) ?? '')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptNoiseDose, {
          operator: 'IH01',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: NoiseRecord[]) => (records.value = v),
          worker: worker.value,
          'onUpdate:worker': (v: string) => (worker.value = v),
          onRecord: (r: NoiseRecord) => events.push(['record', r.id, r.pct, r.level]),
          onOver: (r: NoiseRecord) => events.push(['over', r.worker]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptNoiseDose).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-noise-dose]')
  return { records, worker, events, api, root }
}

async function num(root: () => ReturnType<VueWrapper['find']>, sel: string, v: string) {
  const i = root().find(`${sel} input`)
  await i.setValue(v)
  await i.trigger('blur')
}

describe('ChptNoiseDose', () => {
  it('adds segments from the form and records the dose', async () => {
    const { records, worker, events, root } = mountIt()
    await root().find('[data-nd-worker] input').setValue('A123')
    expect(worker.value).toBe('A123')
    await root().find('[data-nd-new-label] input').setValue('沖床旁')
    await num(root, '[data-nd-new-level]', '95')
    await num(root, '[data-nd-new-minutes]', '120')
    await root().find('[data-nd-add-form]').trigger('submit')
    await num(root, '[data-nd-new-level]', '85')
    await num(root, '[data-nd-new-minutes]', '240')
    await root().find('[data-nd-add-form]').trigger('submit')
    expect(root().find('[data-nd-segment="0"] th').text()).toBe('沖床旁')
    expect(root().find('[data-nd-segment="1"] th').text()).toBe('第 2 段')
    expect(root().find('[data-nd-segment-dose="1"]').text()).toBe('25%')
    expect(root().find('[data-nd-pct]').text()).toBe('75%')
    expect(root().find('[data-nd-twa]').text()).toBe('87.9')
    expect(root().find('[data-nd-total]').text()).toBe('合計 6 小時 0 分')
    expect(root().find('[data-nd-result]').attributes('data-level')).toBe('action')
    expect(root().find('[data-nd-message]').text()).toContain('達行動值 50%')
    await num(root, '[data-nd-probe]', '95')
    expect(root().find('[data-nd-left-text]').text()).toBe('1 小時 0 分')
    await root().find('[data-nd-record]').trigger('click')
    expect(records.value[0]).toMatchObject({ id: 'ND-261212-001', at: START, worker: 'A123', pct: 75, twa: 87.9, level: 'action', by: 'IH01' })
    expect(records.value[0].segments).toEqual([
      { label: '沖床旁', level: 95, minutes: 120 },
      { level: 85, minutes: 240 },
    ])
    expect(root().find('[data-nd-empty]').exists()).toBe(true)
    expect(root().find('[data-nd-record-row="ND-261212-001"]').text()).toContain('75% · 87.9 dBA')
    expect(events).toEqual([['record', 'ND-261212-001', 75, 'action']])
  })

  it('flags over 100% and the ceiling, and emits over', async () => {
    const { events, api, root } = mountIt({ worker: 'B7' })
    api.addSegment({ level: 100, minutes: 180 })
    await nextTick()
    expect(root().find('[data-nd-result]').attributes('data-level')).toBe('over')
    api.addSegment({ level: 118, minutes: 2, label: '噴砂' })
    await nextTick()
    expect(root().find('[data-nd-result]').attributes('data-level')).toBe('ceiling')
    expect(root().find('[data-nd-segment="1"]').attributes('data-over-ceiling')).toBe('true')
    expect(root().find('[data-nd-message]').text()).toContain('有作業超過 115 dBA')
    api.removeSegment(1)
    api.record()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('B7 劑量 150%，超過容許暴露')
    expect(root().find('[data-nd-message]').attributes('data-level')).toBe('over')
    expect(events).toEqual([
      ['record', 'ND-261212-001', 150, 'over'],
      ['over', 'B7'],
    ])
  })

  it('shows time left for levels outside the counted range', async () => {
    const { api, root } = mountIt()
    await num(root, '[data-nd-probe]', '75')
    expect(root().find('[data-nd-left-text]').text()).toBe('低於 80 dBA 不列入劑量')
    await num(root, '[data-nd-probe]', '120')
    expect(root().find('[data-nd-left-text]').text()).toBe('超過 115 dBA 不得暴露')
    api.addSegment({ level: 90, minutes: 480 })
    await num(root, '[data-nd-probe]', '92')
    expect(root().find('[data-nd-left-text]').text()).toBe('已沒有剩餘時間')
  })

  it('rejects bad segments, a missing worker or no segments', async () => {
    const { records, events, api } = mountIt()
    api.addSegment({ minutes: 30 })
    api.addSegment({ level: 90, minutes: 0 })
    api.record()
    api.addSegment({ level: 90, minutes: 30 })
    api.record()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('請輸入人員')
    expect(records.value).toEqual([])
    expect(events).toEqual([
      ['reject', 'noLevel'],
      ['reject', 'noMinutes'],
      ['reject', 'noWorker'],
      ['reject', 'noWorker'],
    ])
  })

  it('hides editing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true, worker: 'C1' })
    expect(root().find('[data-nd-add-form]').exists()).toBe(false)
    expect(root().find('[data-nd-record]').exists()).toBe(false)
    expect(api.addSegment({ level: 90, minutes: 10 })).toBeNull()
    expect(api.record()).toBeNull()
    expect(events).toEqual([])
  })
})
