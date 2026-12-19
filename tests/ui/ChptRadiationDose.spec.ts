import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptRadiationDose from '@/components/library/ui/ChptRadiationDose.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { DoseReading } from '@/components/library/shared/radiationDose'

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

type Api = { record: (i?: { person: string; period: string; hp10: number; hp007?: number }) => DoseReading | null }
const rd = (person: string, period: string, hp10: number): DoseReading => ({ id: `${person}-${period}`, person, period, hp10, at: 0 })

function mountIt(props: Record<string, unknown> = {}, initial: DoseReading[] = []) {
  const readings = ref<DoseReading[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptRadiationDose, {
          operator: '保健物理 周',
          ...props,
          modelValue: readings.value,
          'onUpdate:modelValue': (v: DoseReading[]) => (readings.value = v),
          onRecord: (r: DoseReading, s: string) => events.push(['record', r.id, s]),
          onAlert: (r: DoseReading, s: string) => events.push(['alert', r.person, s]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptRadiationDose)
  return { readings, events, w, api: w.vm as unknown as Api }
}

const selects = (w: ReturnType<typeof mountIt>['w']) => w.findAllComponents({ name: 'ChptSelect' })

describe('ChptRadiationDose', () => {
  it('選人員與月份登錄讀值，累計並顯示月劑量', async () => {
    const { w, readings, events } = mountIt({ people: ['林小明', '陳大文'] }, [rd('林小明', '2026-10', 0.3), rd('林小明', '2024-05', 8)])
    expect(w.find('[data-rd-message]').text()).toContain('選擇人員查看劑量累積')
    expect(w.findAll('[data-rd-row]')).toHaveLength(2)
    selects(w)[0].vm.$emit('update:modelValue', '林小明')
    await w.vm.$nextTick()
    expect(w.find('[data-rd-who]').text()).toBe('林小明 · 2026 年')
    expect(w.find('[data-rd-meter="ytd"]').text()).toContain('0.30 / 50 mSv')
    expect(w.find('[data-rd-meter="fiveYear"]').text()).toContain('8.30 / 100 mSv')
    expect(w.find('[data-rd-bar="10"]').exists()).toBe(true)
    const hp = w.find('[data-rd-hp10] input')
    await hp.setValue('0.45')
    await hp.trigger('blur')
    await w.find('[data-rd-form]').trigger('submit')
    expect(events).toEqual([['record', 'RD-202612-001', 'ok']])
    expect(readings.value[2]).toMatchObject({ person: '林小明', period: '2026-12', hp10: 0.45, at: T0, by: '保健物理 周' })
    expect(w.find('[data-rd-meter="ytd"]').text()).toContain('0.75 / 50 mSv')
    expect(w.find('[data-rd-headroom]').text()).toBe('今年剩餘可接受劑量 49.25 mSv')
    expect(w.find('[data-rd-message]').text()).toContain('已登錄 林小明 2026-12 讀值')
  })

  it('單月超過調查基準需調查；累計接近或超過限值時發出 alert', async () => {
    const { w, api, events } = mountIt({}, [rd('A', '2026-01', 10), rd('A', '2026-02', 9)])
    api.record({ person: 'A', period: '2026-03', hp10: 2.5 })
    expect(events).toEqual([
      ['record', 'RD-202603-001', 'warn'],
      ['alert', 'A', 'warn'],
    ])
    await w.vm.$nextTick()
    expect(w.find('[data-rd-status]').text()).toBe('接近限值')
    expect(w.find('[data-rd-bar="3"]').classes()).toContain('text-danger')
    api.record({ person: 'B', period: '2026-04', hp10: 3 })
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-rd-message]').text()).toContain('4 月單月超過 2 mSv 調查基準')
    api.record({ person: 'A', period: '2026-05', hp10: 30 })
    expect(events[events.length - 1]).toEqual(['alert', 'A', 'over'])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('已登錄 A：超過限值')
    await w.vm.$nextTick()
    expect(w.findAll('[data-rd-row]').map((r) => [r.attributes('data-rd-row'), r.attributes('data-status')])).toEqual([
      ['A', 'over'],
      ['B', 'investigate'],
    ])
  })

  it('點排行列可切換人員；可調整限值', async () => {
    const { w } = mountIt({ limits: { annualWarn: 0.5 } }, [rd('A', '2026-01', 0.6), rd('B', '2026-01', 0.1)])
    await w.find('[data-rd-row="B"] button').trigger('click')
    expect(w.find('[data-rd-who]').text()).toContain('B')
    expect(w.find('[data-rd-detail]').attributes('data-tone')).toBe('ok')
    expect(w.find('[data-rd-row="A"]').attributes('data-status')).toBe('warn')
  })

  it('欄位錯誤或重複時拒絕；停用時不能登錄', async () => {
    const { w, api, events } = mountIt({}, [rd('A', '2026-01', 1)])
    await w.find('[data-rd-form]').trigger('submit')
    expect(api.record({ person: 'A', period: '2026-01', hp10: 1 })).toBeNull()
    expect(api.record({ person: 'A', period: '2026-02', hp10: -1 })).toBeNull()
    expect(events).toEqual([
      ['reject', 'noPerson'],
      ['reject', 'duplicate'],
      ['reject', 'badValue'],
    ])
    wrapper?.unmount()
    const m = mountIt({ disabled: true, year: 2025 })
    expect(m.w.find('[data-rd-form]').exists()).toBe(false)
    expect(m.api.record({ person: 'A', period: '2025-01', hp10: 1 })).toBeNull()
    expect(m.events).toEqual([])
  })
})
