import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptHearingShift from '@/components/library/ui/ChptHearingShift.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Ear, HearingFreq, HearingTest } from '@/components/library/shared/hearingShift'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const DAY = 86_400_000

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

type Levels = Partial<Record<HearingFreq, number | null>>
type Api = { record: () => HearingTest | null; setLevels: (ear: Ear, v: Levels, who?: string) => void }

function mountIt(props: Record<string, unknown> = {}, initial: HearingTest[] = []) {
  const tests = ref<HearingTest[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptHearingShift, {
          operator: '職醫',
          ...props,
          modelValue: tests.value,
          'onUpdate:modelValue': (v: HearingTest[]) => (tests.value = v),
          onRecord: (t: HearingTest) => events.push(['record', t.id]),
          onSts: (t: HearingTest) => events.push(['sts', t.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const hs = wrapper.findComponent(ChptHearingShift)
  return { tests, events, hs, api: hs.vm as unknown as Api }
}

const lv = (a: number, b: number, c: number): Levels => ({ 500: 10, 1000: 10, 2000: a, 3000: b, 4000: c })
const base = (person: string, at: number, r: [number, number, number], l: [number, number, number]): HearingTest => ({
  id: `B-${person}-${at}`,
  person,
  at,
  audiogram: { right: lv(...r) as HearingTest['audiogram']['right'], left: lv(...l) as HearingTest['audiogram']['left'] },
  baseline: true,
})

describe('ChptHearingShift', () => {
  it('第一次檢查自動成為基準', async () => {
    const { hs, api, tests, events } = mountIt()
    expect(hs.find('[data-hs-message]').text()).toContain('輸入受測人員開始')
    await hs.find('[data-hs-person] input').setValue('王小明')
    expect(hs.find('[data-hs-baseline]').text()).toBe('尚無基準，本次將作為基準聽力圖')
    expect(hs.find('[data-hs-message]').text()).toContain('請填入兩耳 2k、3k、4k 的聽閾')
    const f = hs.find('[data-hs-level="right-2000"] input')
    await f.setValue('15')
    await f.trigger('blur')
    api.setLevels('right', { 3000: 20, 4000: 25 })
    api.setLevels('left', lv(10, 15, 20))
    await hs.vm.$nextTick()
    expect(hs.find('[data-hs-message]').text()).toContain('第一次檢查')
    expect(hs.find('[data-hs-chart]').exists()).toBe(true)
    expect(hs.find('[data-hs-as-baseline]').exists()).toBe(false)
    await hs.find('[data-hs-record]').trigger('click')
    expect(events).toEqual([['record', 'HR-261218-001']])
    expect(tests.value[0]).toMatchObject({ person: '王小明', baseline: true, by: '職醫', at: T0 })
    expect(tests.value[0].audiogram.right).toEqual({ 2000: 15, 3000: 20, 4000: 25 })
    expect(tests.value[0].shift).toBeUndefined()
    expect(hs.find('[data-hs-message]').text()).toContain('已記錄 王小明 的基準聽力圖')
    expect((hs.find('[data-hs-person] input').element as HTMLInputElement).value).toBe('')
    expect(hs.find('[data-hs-entry="HR-261218-001"]').text()).toContain('基準')
  })

  it('偏移且平均達門檻時列為需記錄並發出 sts', async () => {
    const { hs, api, tests, events } = mountIt({}, [base('王小明', T0 - 365 * DAY, [10, 15, 20], [0, 5, 10])])
    api.setLevels('right', lv(25, 30, 35), '王小明')
    api.setLevels('left', lv(10, 15, 20))
    await hs.vm.$nextTick()
    expect(hs.find('[data-hs-baseline]').text()).toBe(`基準：2025/12/18（B-王小明-${T0 - 365 * DAY}）`)
    expect(hs.find('[data-hs-shift="right"] [data-hs-delta]').text()).toBe('+15 dB')
    expect(hs.find('[data-hs-shift="right"]').text()).toContain('15 dB → 30 dB')
    expect(hs.find('[data-hs-shift="left"]').text()).toContain('閾值偏移')
    expect(hs.find('[data-hs-result]').attributes('data-tone')).toBe('bad')
    expect(hs.find('[data-hs-message]').text()).toContain('右耳閾值偏移且平均達 25 dB')
    expect(hs.find('[data-hs-base-line="right"]').exists()).toBe(true)
    const rec = api.record()
    expect(rec?.shift?.recordable).toBe(true)
    expect(rec?.baseline).toBeUndefined()
    expect(events).toEqual([
      ['record', 'HR-261218-001'],
      ['sts', 'HR-261218-001'],
    ])
    expect(tests.value).toHaveLength(2)
    await hs.vm.$nextTick()
    expect(hs.find('[data-hs-entry="HR-261218-001"]').attributes('data-sts')).toBe('true')
    expect(hs.find('[data-hs-entry="HR-261218-001"]').text()).toContain('需記錄')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('已記錄 王小明 的閾值偏移')
  })

  it('偏移未達記錄門檻時為警示；兩耳都偏移時一起列出', async () => {
    const { hs, api } = mountIt({}, [base('A', T0 - DAY, [0, 5, 10], [0, 5, 10])])
    api.setLevels('right', lv(10, 15, 20), 'A')
    api.setLevels('left', lv(10, 15, 20))
    await hs.vm.$nextTick()
    expect(hs.find('[data-hs-result]').attributes('data-tone')).toBe('warn')
    expect(hs.find('[data-hs-message]').text()).toContain('右耳、左耳平均升高達 10 dB')
    expect(hs.find('[data-hs-level="right-2000"]').find('[aria-invalid="true"]').exists()).toBe(true)
    expect(hs.find('[data-hs-level="right-500"]').find('[aria-invalid="true"]').exists()).toBe(false)
  })

  it('無偏移；可設為新基準', async () => {
    const { hs, api, tests, events } = mountIt({}, [base('A', T0 - DAY, [10, 15, 20], [10, 15, 20])])
    api.setLevels('right', lv(15, 15, 20), 'A')
    api.setLevels('left', lv(10, 15, 20))
    await hs.vm.$nextTick()
    expect(hs.find('[data-hs-result]').attributes('data-tone')).toBe('ok')
    expect(hs.find('[data-hs-message]').text()).toContain('與基準相比無閾值偏移')
    await hs.find('[data-hs-as-baseline] button, [data-hs-as-baseline] input').trigger('click')
    const rec = api.record()
    expect(rec).toMatchObject({ baseline: true })
    expect(rec?.shift?.sts).toBe(false)
    expect(events).toEqual([['record', 'HR-261218-001']])
    await hs.vm.$nextTick()
    expect(hs.find('[data-hs-message]').text()).toContain('已記錄 A 的檢查')
    await hs.find('[data-hs-person] input').setValue('A')
    expect(hs.find('[data-hs-baseline]').text()).toContain('HR-261218-001')
    expect(tests.value).toHaveLength(2)
  })

  it('缺人員、讀值不齊或超出範圍時拒絕', async () => {
    const { hs, api, events } = mountIt()
    await hs.find('[data-hs-record]').trigger('click')
    api.setLevels('right', lv(10, 10, 10), 'A')
    expect(api.record()).toBeNull()
    api.setLevels('left', { 2000: 10, 3000: 10, 4000: 130 })
    await vi.advanceTimersByTimeAsync(5000)
    expect(hs.find('[data-hs-message]').text()).toContain('聽閾需在 -10 到 120 dB 之間')
    expect(api.record()).toBeNull()
    expect(events).toEqual([
      ['reject', 'noPerson'],
      ['reject', 'incomplete'],
      ['reject', 'outOfRange'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('聽閾需在 -10 到 120 dB 之間')
  })

  it('最近紀錄依時間排序並限制筆數；停用時不能記錄', () => {
    const list = [1, 2, 3, 4].map((i) => base(`P${i}`, T0 - i * DAY, [0, 0, 0], [0, 0, 0]))
    const { hs, api, events } = mountIt({ recentCount: 3, disabled: true }, list)
    const rows = hs.findAll('[data-hs-entry]')
    expect(rows).toHaveLength(3)
    expect(rows.map((e) => e.attributes('data-hs-entry'))).toEqual(list.slice(0, 3).map((t) => t.id))
    expect(hs.find('[data-hs-record]').exists()).toBe(false)
    api.setLevels('right', lv(0, 0, 0), 'X')
    api.setLevels('left', lv(0, 0, 0))
    expect(api.record()).toBeNull()
    expect(events).toEqual([])
  })
})
