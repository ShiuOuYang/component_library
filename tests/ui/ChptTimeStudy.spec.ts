import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptTimeStudy from '@/components/library/ui/ChptTimeStudy.vue'
import type { StudyElement, StudyReading, StudyResult } from '@/components/library/shared/timeStudy'

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 11, 9, 0, 0))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const elements: StudyElement[] = [
  { id: 'pick', name: '取件' },
  { id: 'fit', name: '組裝', rating: 120 },
]
type Api = { start: () => boolean; next: () => StudyReading | null; stop: () => void; reset: () => void; toggleExclude: (c: number, e: string) => StudyReading | null; result: StudyResult }

function mountStudy(props: Record<string, unknown> = {}, initial: StudyReading[] = []) {
  const readings = ref<StudyReading[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptTimeStudy, {
          elements,
          targetCycles: 2,
          allowance: 10,
          ...props,
          modelValue: readings.value,
          'onUpdate:modelValue': (v: StudyReading[]) => (readings.value = v),
          onReading: (r: StudyReading) => events.push(['reading', r.cycle, r.element, r.ms]),
          onExclude: (r: StudyReading) => events.push(['exclude', r.cycle, r.element, !!r.excluded]),
          onComplete: (r: StudyResult) => events.push(['complete', r.cycles]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptTimeStudy).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-time-study]')
  return { readings, events, api, root }
}

describe('ChptTimeStudy', () => {
  it('times elements cycle after cycle and computes the standard time', async () => {
    const { readings, events, root } = mountStudy()
    await root().find('[data-study-start]').trigger('click')
    expect(root().attributes('data-running')).toBe('true')
    await vi.advanceTimersByTimeAsync(2000)
    expect(root().find('[data-study-elapsed]').text()).toBe('2.00')
    await root().find('[data-study-next]').trigger('click')
    await vi.advanceTimersByTimeAsync(5000)
    expect(root().find('[data-study-next]').text()).toContain('完成')
    await root().find('[data-study-next]').trigger('click')
    await vi.advanceTimersByTimeAsync(3000)
    await root().find('[data-study-next]').trigger('click')
    await vi.advanceTimersByTimeAsync(5000)
    await root().find('[data-study-next]').trigger('click')
    expect(events).toEqual([
      ['reading', 1, 'pick', 2000],
      ['reading', 1, 'fit', 5000],
      ['reading', 2, 'pick', 3000],
      ['reading', 2, 'fit', 5000],
      ['complete', 2],
    ])
    expect(readings.value).toHaveLength(4)
    await nextTick()
    expect(root().find('[data-study-mean="pick"]').text()).toBe('2.50')
    expect(root().find('[data-study-normal]').text()).toBe('8.50 s')
    expect(root().find('[data-study-standard]').text()).toBe('9.35 s')
    expect(root().find('[data-study-per-hour]').text()).toBe('385')
    await root().find('[data-study-stop]').trigger('click')
    expect(root().attributes('data-running')).toBeUndefined()
  })

  it('excludes a reading by clicking its cell', async () => {
    const init = [
      { cycle: 1, element: 'pick', ms: 2000 },
      { cycle: 1, element: 'fit', ms: 4000 },
      { cycle: 2, element: 'pick', ms: 6000 },
      { cycle: 2, element: 'fit', ms: 4000 },
    ]
    const { readings, events, root } = mountStudy({}, init)
    await root().find('[data-study-cell="2:pick"]').trigger('click')
    expect(events).toEqual([['exclude', 2, 'pick', true]])
    expect(readings.value[2]!.excluded).toBe(true)
    await nextTick()
    expect(root().find('[data-study-mean="pick"]').text()).toBe('2.00')
    expect(root().find('[data-study-cell="2:pick"]').attributes('data-excluded')).toBe('true')
    await root().find('[data-study-cell="2:pick"]').trigger('click')
    expect(readings.value[2]!.excluded).toBeUndefined()
  })

  it('uses the space bar and resumes after the last cycle', async () => {
    const { readings, api } = mountStudy({}, [
      { cycle: 1, element: 'pick', ms: 2000 },
      { cycle: 1, element: 'fit', ms: 4000 },
    ])
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    await vi.advanceTimersByTimeAsync(1500)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' }))
    expect(readings.value[2]).toEqual({ cycle: 2, element: 'pick', ms: 1500 })
    api.stop()
    api.reset()
    expect(readings.value).toEqual([])
  })

  it('does nothing when disabled', () => {
    const { api, root } = mountStudy({ disabled: true })
    expect(api.start()).toBe(false)
    expect(api.next()).toBeNull()
    expect(root().find('[data-study-start]').attributes('disabled')).toBeDefined()
  })
})
