import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptMtbfTracker from '@/components/library/ui/ChptMtbfTracker.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { MtbfEvent } from '@/components/library/shared/mtbf'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const H = 3_600_000
const D = 24 * H
const T0 = new Date(2026, 11, 18, 9, 0).getTime()
const ASSETS = [
  { id: 'A', name: '沖床 1 號' },
  { id: 'B', name: '射出機 2 號' },
]
const BASE: MtbfEvent[] = [
  { id: 'e1', asset: 'A', downAt: T0 - 10 * D, upAt: T0 - 10 * D + 2 * H, cause: '卡料' },
  { id: 'e2', asset: 'A', downAt: T0 - 5 * D, upAt: T0 - 5 * D + 4 * H, cause: '馬達過熱' },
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

type Api = { down: (a: string, c: string) => MtbfEvent | null; up: (id: string) => MtbfEvent | null }

function mountIt(props: Record<string, unknown> = {}, initial: MtbfEvent[] = BASE) {
  const list = ref<MtbfEvent[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptMtbfTracker, {
          assets: ASSETS,
          causes: ['卡料', '換刀'],
          operator: '保全 林',
          ...props,
          modelValue: list.value,
          'onUpdate:modelValue': (v: MtbfEvent[]) => (list.value = v),
          onDown: (e: MtbfEvent) => events.push(['down', e.id]),
          onUp: (e: MtbfEvent) => events.push(['up', e.id]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const w = wrapper.findComponent(ChptMtbfTracker)
  return { list, events, w, api: w.vm as unknown as Api }
}

const kpi = (w: ReturnType<typeof mountIt>['w'], k: string) => w.find(`[data-mtbf-kpi="${k}"] dd`).text()

describe('ChptMtbfTracker', () => {
  it('依設備與期間計算 KPI', async () => {
    const { w } = mountIt()
    expect(kpi(w, 'failures')).toBe('2')
    expect(kpi(w, 'mtbf')).toContain('717.0')
    expect(kpi(w, 'mttr')).toContain('3.0')
    expect(kpi(w, 'availability')).toBe('99.6%')
    expect(w.find('[data-mtbf-message]').text()).toContain('可用率 99.6%，達到 95% 目標')
    expect(w.findAll('[data-mtbf-cause-row]').map((r) => r.attributes('data-mtbf-cause-row'))).toEqual(['馬達過熱', '卡料'])
    w.findAllComponents({ name: 'ChptSelect' })[0].vm.$emit('update:modelValue', 'A')
    await w.vm.$nextTick()
    expect(kpi(w, 'mtbf')).toContain('357.0')
    expect(kpi(w, 'availability')).toBe('99.2%')
    w.findComponent({ name: 'ChptSegmented' }).vm.$emit('update:modelValue', 7)
    await w.vm.$nextTick()
    expect(kpi(w, 'failures')).toBe('1')
    expect(kpi(w, 'mtbf')).toContain('164.0')
    expect(w.findAll('[data-mtbf-event]')).toHaveLength(1)
    w.findAllComponents({ name: 'ChptSelect' })[0].vm.$emit('update:modelValue', 'B')
    await w.vm.$nextTick()
    expect(w.find('[data-mtbf-empty]').exists()).toBe(true)
    expect(w.find('[data-mtbf-message]').text()).toContain('近 7 天沒有故障停機')
  })

  it('從表單登錄停機，停機中顯示經過時間，按復機結束', async () => {
    const { w, list, events } = mountIt({}, [])
    w.findAllComponents({ name: 'ChptSelect' })[1].vm.$emit('update:modelValue', 'B')
    await w.find('[data-mtbf-quick="換刀"]').trigger('click')
    await w.find('[data-mtbf-form]').trigger('submit')
    expect(list.value).toEqual([{ id: 'FL-261218-001', asset: 'B', downAt: T0, cause: '換刀', by: '保全 林' }])
    expect(events).toEqual([['down', 'FL-261218-001']])
    expect(w.find('[data-mtbf-message]').text()).toContain('射出機 2 號 停機：換刀')
    await vi.advanceTimersByTimeAsync(5000)
    expect(w.find('[data-mtbf-summary]').attributes('data-tone')).toBe('warn')
    expect(w.find('[data-mtbf-message]').text()).toContain('1 台設備停機中')
    await vi.advanceTimersByTimeAsync(90 * 60_000)
    expect(w.find('[data-mtbf-open-for]').text()).toBe('已停 1.5 小時')
    await w.find('[data-mtbf-up="FL-261218-001"]').trigger('click')
    expect(list.value[0].upAt).toBe(T0 + 5000 + 90 * 60_000)
    expect(events[1]).toEqual(['up', 'FL-261218-001'])
    expect(w.find('[data-mtbf-open]').exists()).toBe(false)
    expect(w.find('[data-mtbf-message]').text()).toContain('射出機 2 號 已復機，停機 1.5 小時')
    expect(kpi(w, 'mttr')).toContain('1.5')
  })

  it('沒選設備、沒填原因、重複停機或找不到時拒絕', async () => {
    const { api, events } = mountIt({}, [])
    expect(api.down('X', '卡料')).toBeNull()
    expect(api.down('A', ' ')).toBeNull()
    expect(api.down('A', '卡料')?.id).toBe('FL-261218-001')
    expect(api.down('A', '又卡')).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('沖床 1 號 已在停機中')
    expect(api.up('nope')).toBeNull()
    expect(events.filter((e) => e[0] === 'reject')).toEqual([
      ['reject', 'noAsset'],
      ['reject', 'noCause'],
      ['reject', 'alreadyDown'],
      ['reject', 'notDown'],
    ])
  })

  it('可用率低於目標時警示；停用時唯讀', async () => {
    const long: MtbfEvent[] = [{ id: 'e9', asset: 'A', downAt: T0 - 3 * D, upAt: T0 - D, cause: '主軸損壞' }]
    const { w, api, events } = mountIt({ disabled: true }, long)
    w.findAllComponents({ name: 'ChptSelect' })[0].vm.$emit('update:modelValue', 'A')
    await w.vm.$nextTick()
    expect(w.find('[data-mtbf-summary]').attributes('data-tone')).toBe('bad')
    expect(w.find('[data-mtbf-message]').text()).toContain('可用率 93.3%，低於 95% 目標')
    expect(w.find('[data-mtbf-form]').exists()).toBe(false)
    expect(api.down('A', 'x')).toBeNull()
    expect(events).toEqual([])
  })
})
