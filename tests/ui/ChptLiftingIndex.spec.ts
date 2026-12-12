import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptLiftingIndex from '@/components/library/ui/ChptLiftingIndex.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { LiftAssessment, LiftResult, LiftTask } from '@/components/library/shared/liftingIndex'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 9, 15).getTime()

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

const task: LiftTask = {
  load: 15,
  origin: { h: 40, v: 30, a: 0 },
  dest: { h: 40, v: 100, a: 30 },
  freq: 2,
  duration: 'moderate',
  coupling: 'fair',
}
type Api = { setTask: (t: Partial<LiftTask>) => void; record: (name?: string) => LiftAssessment | null; reset: () => void; result: LiftResult | null }

function mountIt(props: Record<string, unknown> = {}) {
  const list = ref<LiftAssessment[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLiftingIndex, {
          assessor: 'EHS1',
          ...props,
          modelValue: list.value,
          'onUpdate:modelValue': (v: LiftAssessment[]) => (list.value = v),
          onRecord: (e: LiftAssessment) => events.push(['record', e.name, e.li, e.risk]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptLiftingIndex).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-lifting-index]')
  return { list, events, api, root }
}

describe('ChptLiftingIndex', () => {
  it('shows a dash until the task is complete, then the index and multipliers', async () => {
    const { root } = mountIt()
    expect(root().find('[data-li-value]').text()).toBe('—')
    expect(root().find('[data-li-result]').attributes('data-risk')).toBe('none')
    wrapper!.unmount()
    const m = mountIt({ task })
    await nextTick()
    const r = m.root()
    expect(r.find('[data-li-value]').text()).toBe('1.71')
    expect(r.find('[data-li-rwl]').text()).toBe('8.77 kg')
    expect(r.find('[data-li-risk]').text()).toBe('需改善')
    expect(r.find('[data-li-advice]').text()).toBe('優先改善水平 HM：讓物品更靠近身體')
    expect(r.find('[data-li-factor="fm"]').text()).toContain('0.84')
    expect(r.findAll('[data-li-factors] thead th')).toHaveLength(2)
  })

  it('adds the destination column when control is needed', async () => {
    const { root } = mountIt({ task })
    await root().find('[data-li-dest-control] input').setValue(true)
    expect(root().findAll('[data-li-factors] thead th')).toHaveLength(3)
    expect(root().find('[data-li-factor="am"]').text()).toContain('0.90')
  })

  it('updates live as inputs change and flags postures outside the equation', async () => {
    const { api, root } = mountIt({ task })
    api.setTask({ load: 5 })
    await nextTick()
    expect(root().find('[data-li-result]').attributes('data-risk')).toBe('low')
    expect(root().find('[data-li-advice]').exists()).toBe(false)
    api.setTask({ origin: { h: 70, v: 30, a: 0 } })
    await nextTick()
    expect(root().find('[data-li-value]').text()).toBe('∞')
    expect(root().find('[data-li-outside]').text()).toContain('超出公式適用範圍：水平 HM')
    expect(api.result?.risk).toBe('high')
  })

  it('saves assessments and lists them', async () => {
    const { api, root, list, events } = mountIt({ task })
    await root().find('[data-li-name] input').setValue('紙箱上棧板')
    await root().find('[data-li-record]').trigger('click')
    expect(events).toEqual([['record', '紙箱上棧板', 1.71, 'moderate']])
    expect(list.value[0]).toMatchObject({ id: 'LI-261212-01', by: 'EHS1', rwl: 8.77 })
    api.setTask({ load: 30 })
    api.record('搬模具')
    await nextTick()
    expect(root().find('[data-li-high-count]').text()).toBe('1 項高風險')
    expect(root().findAll('[data-li-entry]').map((e) => e.text())[0]).toContain('搬模具')
    expect(root().find('[data-li-message]').text()).toBe('已存 搬模具：LI 3.42，高風險')
  })

  it('rejects incomplete tasks and resets to the initial task', async () => {
    const { api, root, events } = mountIt({ task })
    expect(api.record()).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('請輸入作業名稱')
    api.setTask({ freq: 0 })
    expect(api.record('A')).toBeNull()
    expect(events).toEqual([['reject', 'noName'], ['reject', 'noFreq']])
    api.reset()
    await nextTick()
    expect(root().find('[data-li-value]').text()).toBe('1.71')
    expect((root().find('[data-li-name] input').element as HTMLInputElement).value).toBe('')
  })
})
