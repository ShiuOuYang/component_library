import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptGroundResistance from '@/components/library/ui/ChptGroundResistance.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { GroundPoint, GroundReadings, GroundTest } from '@/components/library/shared/groundResistance'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const DAY = 86_400_000

const points: GroundPoint[] = [
  { id: 'P1', name: '配電盤 A 設備接地', kind: 'type3' },
  { id: 'P2', name: '避雷針 B', kind: 'lightning' },
  { id: 'P3', name: '變壓器中性點', kind: 'type2', limit: 30 },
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
  record: () => GroundTest | null
  select: (id: string) => void
  setReadings: (r: Partial<Record<keyof GroundReadings, number | null>>) => void
}

function mountIt(props: Record<string, unknown> = {}, initial: GroundTest[] = []) {
  const tests = ref<GroundTest[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptGroundResistance, {
          points,
          operator: '電機 吳',
          ...props,
          modelValue: tests.value,
          'onUpdate:modelValue': (v: GroundTest[]) => (tests.value = v),
          onRecord: (r: GroundTest) => events.push(['record', r.pointId, r.resistance, r.pass]),
          onFail: (r: GroundTest) => events.push(['fail', r.resistance, r.limit]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const gr = wrapper.findComponent(ChptGroundResistance)
  return { tests, events, gr, api: gr.vm as unknown as Api }
}

describe('ChptGroundResistance', () => {
  it('選擇接地點、輸入三點讀值後合格並記錄', async () => {
    const { gr, api, tests, events } = mountIt()
    expect(gr.find('[data-gr-message]').text()).toContain('選擇接地點並輸入三個位置的讀值')
    gr.findComponent({ name: 'ChptSelect' }).vm.$emit('update:modelValue', 'P1')
    await gr.vm.$nextTick()
    expect(gr.find('[data-gr-limit]').text()).toBe('第三種接地，上限 100 Ω')
    api.setReadings({ r52: 46.5, r62: 48, r72: 49.2 })
    await gr.vm.$nextTick()
    expect(gr.find('[data-gr-value]').text()).toBe('48 Ω')
    expect(gr.find('[data-gr-spread]').text()).toBe('讀值差異 ±3.1%（容許 ±5%）')
    expect(gr.find('[data-gr-result]').attributes('data-tone')).toBe('ok')
    expect(gr.findAll('[data-gr-chart] circle')).toHaveLength(3)
    await gr.find('[data-gr-record]').trigger('click')
    expect(events).toEqual([['record', 'P1', 48, true]])
    expect(tests.value[0]).toMatchObject({ id: 'GR-261218-001', limit: 100, by: '電機 吳', readings: { r52: 46.5, r62: 48, r72: 49.2 } })
    expect(gr.find('[data-gr-message]').text()).toContain('已記錄 配電盤 A 設備接地：48 Ω 合格')
    const row = gr.find('[data-gr-point="P1"]')
    expect(row.attributes('data-due')).toBe('ok')
    expect(row.text()).toContain('48 / 100 Ω')
    expect(row.text()).toContain('下次 2027/12/18')
    expect(gr.findAll('[data-gr-entry]')).toHaveLength(1)
  })

  it('超過上限時發出 fail', async () => {
    const { gr, api, events } = mountIt()
    api.select('P2')
    await gr.vm.$nextTick()
    api.setReadings({ r52: 12.1, r62: 12.4, r72: 12.6 })
    await gr.vm.$nextTick()
    expect(gr.find('[data-gr-message]').text()).toContain('接地電阻 12.4 Ω 超過上限 10 Ω')
    expect(api.record()?.pass).toBe(false)
    expect(events).toEqual([
      ['record', 'P2', 12.4, false],
      ['fail', 12.4, 10],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('已記錄 避雷針 B：12.4 Ω 超過上限 10 Ω')
  })

  it('讀值差異過大時視為無效，不能記錄', async () => {
    const { gr, api, events, tests } = mountIt()
    api.select('P3')
    await gr.vm.$nextTick()
    expect(gr.find('[data-gr-limit]').text()).toContain('上限 30 Ω')
    api.setReadings({ r52: 18, r62: 22, r72: 25 })
    await gr.vm.$nextTick()
    expect(gr.find('[data-gr-result]').attributes('data-tone')).toBe('warn')
    expect(gr.find('[data-gr-message]').text()).toContain('讀值差異 18.2% 超過 ±5%')
    expect(api.record()).toBeNull()
    expect(events).toEqual([['reject', 'unstable']])
    expect(tests.value).toHaveLength(0)
  })

  it('未選接地點或讀值不齊時拒絕', async () => {
    const { gr, api, events } = mountIt()
    expect(api.record()).toBeNull()
    api.select('P1')
    await gr.vm.$nextTick()
    api.setReadings({ r52: 10, r62: 10 })
    expect(api.record()).toBeNull()
    expect(events).toEqual([
      ['reject', 'noPoint'],
      ['reject', 'noReadings'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('請輸入三個位置的讀值')
  })

  it('接地點清單顯示到期狀態，點選可切換並清空讀值', async () => {
    const old: GroundTest[] = [
      { id: 'GR-1', pointId: 'P1', at: T0 - 400 * DAY, readings: { r52: 40, r62: 41, r72: 42 }, limit: 100, resistance: 41, spread: 2.4, valid: true, pass: true },
      { id: 'GR-2', pointId: 'P2', at: T0 - 350 * DAY, readings: { r52: 6, r62: 6.1, r72: 6.2 }, limit: 10, resistance: 6.1, spread: 1.6, valid: true, pass: true },
    ]
    const { gr, api } = mountIt({}, old)
    expect(gr.findAll('[data-gr-point]').map((b) => b.attributes('data-due'))).toEqual(['overdue', 'soon', 'never'])
    expect(gr.find('[data-gr-point="P1"]').text()).toContain('逾期')
    expect(gr.find('[data-gr-point="P3"]').text()).toContain('未量測')
    await gr.find('[data-gr-point="P2"]').trigger('click')
    expect(gr.find('[data-gr-point="P2"]').attributes('aria-pressed')).toBe('true')
    api.setReadings({ r52: 6, r62: 6.1, r72: 6.2 })
    await gr.vm.$nextTick()
    expect(gr.find('[data-gr-value]').text()).toBe('6.1 Ω')
    await gr.find('[data-gr-point="P1"]').trigger('click')
    expect(gr.find('[data-gr-value]').text()).toBe('—')
    expect(gr.findAll('[data-gr-entry]').map((e) => e.attributes('data-gr-entry'))).toEqual(['GR-2', 'GR-1'])
  })

  it('停用時不能記錄', () => {
    const { gr, api, events } = mountIt({ disabled: true })
    expect(gr.find('[data-gr-record]').exists()).toBe(false)
    api.select('P1')
    expect(api.record()).toBeNull()
    expect(events).toEqual([])
  })
})
