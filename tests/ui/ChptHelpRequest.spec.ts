import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptHelpRequest, { type HelpCall, type HelpCategory } from '@/components/library/ui/ChptHelpRequest.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const MIN = 60_000
const T0 = new Date(2026, 11, 10, 9, 0, 0).getTime()

const categories: HelpCategory[] = [
  { value: 'maint', label: '維修', icon: 'build', tone: 'danger', description: '設備故障' },
  { value: 'quality', label: '品質', tone: 'warning' },
  { value: 'off', label: '停用', disabled: true },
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

function mountHelp(props: Record<string, unknown> = {}, initial: HelpCall[] = []) {
  const calls = ref<HelpCall[]>(initial)
  const events: Array<[string, ...unknown[]]> = []
  wrapper = mount(
    {
      render: () =>
        h(ChptHelpRequest, {
          categories,
          station: 'A-03',
          sound: false,
          ...props,
          modelValue: calls.value,
          'onUpdate:modelValue': (v: HelpCall[]) => (calls.value = v),
          onCall: (c: HelpCall) => events.push(['call', c]),
          onCancel: (c: unknown) => events.push(['cancel', c]),
          onResolve: (c: unknown) => events.push(['resolve', c]),
          onEscalate: (c: HelpCall, level: number) => events.push(['escalate', c.category, level]),
        }),
    },
    { attachTo: document.body },
  )
  const vm = () => wrapper!.findComponent(ChptHelpRequest).vm as unknown as { call: (c: string) => HelpCall | null; acknowledge: (id: string, who?: string) => void }
  return { calls, events, vm }
}
const tile = (v: string) => wrapper!.find(`[data-help-category="${v}"]`)

describe('ChptHelpRequest', () => {
  it('按下類別送出呼叫：加進 v-model、帶工站、報讀、卡片顯示等待時間', async () => {
    const { calls, events } = mountHelp()
    expect(wrapper!.find('[data-help-station]').text()).toBe('A-03')
    await tile('maint').trigger('click')
    expect(calls.value).toHaveLength(1)
    expect(calls.value[0]).toMatchObject({ category: 'maint', status: 'waiting', createdAt: T0, station: 'A-03' })
    expect(events[0][0]).toBe('call')
    expect(tile('maint').attributes('data-help-status')).toBe('waiting')
    expect(tile('maint').find('[data-help-state]').text()).toBe('等待回應')
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('已呼叫維修，等待回應')
    await vi.advanceTimersByTimeAsync(64_800)
    expect(tile('maint').find('[data-help-elapsed]').text()).toBe('1:05')
    // 同一類不會重複呼叫
    expect(wrapper!.findAll('[data-help-tile]').map((b) => b.attributes('data-help-category'))).toEqual(['quality', 'off'])
  })

  it('停用的類別不能呼叫；confirm 要按兩下，4 秒後恢復', async () => {
    const { calls } = mountHelp({ confirm: true })
    expect(tile('off').attributes('disabled')).toBeDefined()
    await tile('quality').trigger('click')
    expect(calls.value).toHaveLength(0)
    expect(tile('quality').find('[data-help-confirm]').text()).toBe('再按一次送出呼叫')
    await vi.advanceTimersByTimeAsync(4000)
    expect(tile('quality').find('[data-help-confirm]').exists()).toBe(false)
    await tile('quality').trigger('click')
    await tile('quality').trigger('click')
    expect(calls.value).toHaveLength(1)
  })

  it('等待超過門檻逐級升級，每級只送一次', async () => {
    const { events } = mountHelp({ escalateAfter: [5, 10] })
    await tile('maint').trigger('click')
    await vi.advanceTimersByTimeAsync(5 * MIN)
    expect(tile('maint').attributes('data-help-level')).toBe('1')
    expect(tile('maint').find('[data-help-escalated]').text()).toContain('第 1 級')
    await vi.advanceTimersByTimeAsync(5 * MIN)
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('維修已等待超過 10 分鐘')
    await vi.advanceTimersByTimeAsync(MIN)
    expect(events.filter((e) => e[0] === 'escalate')).toEqual([
      ['escalate', 'maint', 1],
      ['escalate', 'maint', 2],
    ])
  })

  it('掛上時已超過門檻的呼叫不補送 escalate', async () => {
    const old: HelpCall = { id: 'x', category: 'quality', status: 'waiting', createdAt: T0 - 7 * MIN }
    const { events } = mountHelp({ escalateAfter: [5, 10] }, [old])
    await nextTick()
    expect(tile('quality').attributes('data-help-level')).toBe('1')
    await vi.advanceTimersByTimeAsync(2 * MIN)
    expect(events).toEqual([])
    await vi.advanceTimersByTimeAsync(MIN)
    expect(events).toEqual([['escalate', 'quality', 2]])
  })

  it('回應後顯示誰前往、不再升級、不能取消；處理完成帶回應與全程時間', async () => {
    const { calls, events, vm } = mountHelp({ escalateAfter: [1] })
    const created = vm().call('maint')!
    await nextTick()
    vi.setSystemTime(T0 + 30_000)
    vm().acknowledge(created.id, '王大明')
    await nextTick()
    expect(tile('maint').attributes('data-help-status')).toBe('acknowledged')
    expect(tile('maint').find('[data-help-state]').text()).toBe('王大明 前往中')
    expect(tile('maint').find('[data-help-cancel]').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('維修已回應，王大明 前往中')
    await vi.advanceTimersByTimeAsync(2 * MIN)
    expect(events.some((e) => e[0] === 'escalate')).toBe(false)
    await tile('maint').find('[data-help-resolve]').trigger('click')
    expect(calls.value).toEqual([])
    const result = events.find((e) => e[0] === 'resolve')![1] as Record<string, unknown>
    expect(result).toMatchObject({ category: 'maint', responder: '王大明', responseMs: 30_000 })
    expect(result.totalMs).toBe(result.closedAt as number - T0)
  })

  it('取消呼叫：從清單移除並送出 cancel；allowCancel / allowResolve 可關閉', async () => {
    const { calls, events } = mountHelp()
    await tile('maint').trigger('click')
    await tile('maint').find('[data-help-cancel]').trigger('click')
    expect(calls.value).toEqual([])
    expect((events.find((e) => e[0] === 'cancel')![1] as Record<string, unknown>).responseMs).toBeNull()
    await wrapper!.setProps({})
    wrapper!.unmount()
    mountHelp({ allowCancel: false, allowResolve: false })
    await tile('maint').trigger('click')
    expect(tile('maint').find('[data-help-cancel]').exists()).toBe(false)
    expect(tile('maint').find('[data-help-resolve]').exists()).toBe(false)
  })

  it('後端推送的回應也會報讀', async () => {
    const { calls } = mountHelp({}, [{ id: 'a', category: 'quality', status: 'waiting', createdAt: T0 }])
    calls.value = [{ ...calls.value[0], status: 'acknowledged', acknowledgedAt: T0 + 1000 }]
    await nextTick()
    await vi.advanceTimersByTimeAsync(200)
    expect(polite()).toContain('品質已回應')
    expect(tile('quality').find('[data-help-state]').text()).toBe('已回應，人員前往中')
  })
})
