import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptSpillResponse from '@/components/library/ui/ChptSpillResponse.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { SpillRecord, SpillStepKey } from '@/components/library/shared/spillResponse'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const CHEMS = [
  { id: 'HCL', name: '鹽酸 35%', classes: ['acid' as const, 'toxic' as const] },
  { id: 'IPA', name: '異丙醇', classes: ['flammable' as const] },
]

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

type Api = {
  start: (i?: { chemical: string; volume: number; indoor?: boolean }) => SpillRecord | null
  check: (k: SpillStepKey) => boolean
  reset: () => void
}

function mountIt(props: Record<string, unknown> = {}) {
  const rec = ref<SpillRecord | null>(null)
  const history = ref<SpillRecord[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptSpillResponse, {
          chemicals: CHEMS,
          operator: '王安衛',
          ...props,
          modelValue: rec.value,
          history: history.value,
          'onUpdate:modelValue': (v: SpillRecord | null) => (rec.value = v),
          'onUpdate:history': (v: SpillRecord[]) => (history.value = v),
          onStart: (r: SpillRecord) => events.push(['start', r.id]),
          onEscalate: (r: SpillRecord) => events.push(['escalate', r.id]),
          onComplete: (r: SpillRecord) => events.push(['complete', r.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptSpillResponse)
  return { rec, history, events, w, api: w.vm as unknown as Api }
}

describe('ChptSpillResponse', () => {
  it('選化學品與洩漏量後顯示計畫，依序完成小量應變', async () => {
    const { w, rec, history, events } = mountIt()
    expect(w.find('[data-spill-message]').text()).toContain('選擇洩漏的化學品')
    w.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', 'IPA')
    const vol = w.find('[data-spill-volume] input')
    await vol.setValue('3')
    await vol.trigger('blur')
    expect(w.find('[data-spill-plan]').attributes('data-size')).toBe('small')
    expect(w.find('[data-spill-isolation]').text()).toContain('半徑 10 公尺')
    expect(w.find('[data-spill-kit]').text()).toContain('有機溶劑吸附棉')
    expect(w.find('[data-spill-message]').text()).toContain('未超過 5 L')
    await w.find('[data-spill-start]').trigger('click')
    expect(rec.value).toMatchObject({ id: 'SP-261218-001', chemical: 'IPA', volume: 3, size: 'small', by: '王安衛', steps: [] })
    expect(events).toEqual([['start', 'SP-261218-001']])
    expect(w.find('[data-spill-form]').exists()).toBe(false)
    const keys = w.findAll('[data-spill-step]').map((li) => li.attributes('data-spill-step'))
    expect(keys).toEqual(['alert', 'isolate', 'ignition', 'ppe', 'contain', 'absorb', 'collect', 'decon', 'report'])
    for (const k of keys) {
      await vi.advanceTimersByTimeAsync(30_000)
      await w.find(`[data-spill-check="${k}"]`).trigger('click')
    }
    expect(rec.value?.doneAt).toBe(T0 + 270_000)
    expect(history.value).toHaveLength(1)
    expect(events[events.length - 1]).toEqual(['complete', 'SP-261218-001'])
    expect(w.find('[data-spill-elapsed]').text()).toContain('4:30')
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-spill-message]').attributes('data-tone')).toBe('ok')
    expect(w.find('[data-spill-message]').text()).toContain('應變完成，歷時 4:30')
    await w.find('[data-spill-reset]').trigger('click')
    expect(rec.value).toBeNull()
    expect(w.find('[data-spill-form]').exists()).toBe(true)
  })

  it('大量毒性洩漏：通報、撤離並以 assertive 播報', async () => {
    const { w, api, events, rec } = mountIt()
    api.start({ chemical: 'HCL', volume: 5 })
    await w.vm.$nextTick()
    expect(rec.value?.size).toBe('large')
    expect(events).toEqual([
      ['start', 'SP-261218-001'],
      ['escalate', 'SP-261218-001'],
    ])
    expect(w.find('[data-spill-evacuate]').exists()).toBe(true)
    expect(w.find('[data-spill-ppe]').text()).toContain('自攜式呼吸器')
    expect(w.find('[data-spill-message]').attributes('data-tone')).toBe('bad')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('大量洩漏：已通報')
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-spill-message]').text()).toContain('下一步：大聲警告周圍人員')
  })

  it('未選、洩漏量不合理、未開始或跳步時拒絕', async () => {
    const { w, api, events } = mountIt()
    expect(api.start()).toBeNull()
    expect(api.start({ chemical: 'IPA', volume: 0 })).toBeNull()
    expect(api.check('alert')).toBe(false)
    api.start({ chemical: 'IPA', volume: 1 })
    expect(api.check('isolate')).toBe(false)
    expect(events.filter((e) => e[0] === 'reject')).toEqual([
      ['reject', 'noChemical'],
      ['reject', 'badVolume'],
      ['reject', 'notStarted'],
      ['reject', 'order'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('請依序完成，下一步是：大聲警告周圍人員')
    await w.vm.$nextTick()
    expect(w.find('[data-spill-step="alert"]').attributes('data-state')).toBe('next')
    expect(w.find('[data-spill-step="isolate"]').attributes('data-state')).toBe('todo')
  })

  it('停用時唯讀', async () => {
    const { w, api, events } = mountIt({ disabled: true })
    expect(w.find('[data-spill-form]').exists()).toBe(false)
    expect(api.start({ chemical: 'IPA', volume: 1 })).toBeNull()
    expect(events).toEqual([])
  })
})
