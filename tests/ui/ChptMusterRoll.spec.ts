import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, ref } from 'vue'
import ChptMusterRoll from '@/components/library/ui/ChptMusterRoll.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { MusterDrill, MusterMark, MusterPerson, MusterSummary } from '@/components/library/shared/musterRoll'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const T0 = new Date(2026, 11, 18, 10, 0).getTime()
const ROSTER: MusterPerson[] = [
  { id: 'E01', name: '王小明', area: '組裝區' },
  { id: 'E02', name: '王大同', area: '組裝區' },
  { id: 'E03', name: '李美玲', area: '倉庫' },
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
  start: (reason?: string) => MusterDrill | null
  mark: (q: string, status?: 'safe' | 'away') => MusterMark | null
  undo: (id: string) => boolean
  end: () => MusterSummary | null
}

function mountIt(props: Record<string, unknown> = {}, initial: MusterDrill[] = []) {
  const drills = ref<MusterDrill[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptMusterRoll, {
          roster: ROSTER,
          operator: '安衛 陳',
          ...props,
          modelValue: drills.value,
          'onUpdate:modelValue': (v: MusterDrill[]) => (drills.value = v),
          onStart: (d: MusterDrill) => events.push(['start', d.id]),
          onMark: (p: MusterPerson, m: MusterMark) => events.push(['mark', p.id, m.status]),
          onUndo: (p: MusterPerson) => events.push(['undo', p.id]),
          onEnd: (d: MusterDrill, s: MusterSummary) => events.push(['end', d.id, s.missing]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const mr = wrapper.findComponent(ChptMusterRoll)
  return { drills, events, mr, api: mr.vm as unknown as Api }
}

describe('ChptMusterRoll', () => {
  it('開始後計時，掃工號確認到全員到齊', async () => {
    const { mr, drills, events } = mountIt({ points: ['東側停車場', '南門'] })
    expect(mr.find('[data-ev-roster-count]').text()).toBe('目前在場 3 人')
    await mr.find('[data-ev-start]').trigger('click')
    expect(events).toEqual([['start', 'EV-261218-01']])
    expect(drills.value[0]).toMatchObject({ startedAt: T0, drill: true })
    expect(mr.find('[data-ev-count="missing"]').text()).toContain('3')
    expect(mr.find('[data-ev-area="組裝區"]').findAll('[data-ev-missing]')).toHaveLength(2)
    await vi.advanceTimersByTimeAsync(65_000)
    expect(mr.find('[data-ev-elapsed]').text()).toBe('01:05')
    await mr.find('[data-ev-query] input').setValue('E03')
    await mr.find('[data-ev-form]').trigger('submit')
    expect(drills.value[0].marks.E03).toMatchObject({ status: 'safe', point: '東側停車場', by: '安衛 陳' })
    expect(mr.find('[data-ev-message]').text()).toContain('李美玲 已到，尚有 2 人')
    expect(mr.find('[data-ev-area="倉庫"]').exists()).toBe(false)
    expect(mr.find('[data-ev-marked="E03"]').text()).toContain('01:05 · 東側停車場')
    await mr.find('[data-ev-away="E02"]').trigger('click')
    await vi.advanceTimersByTimeAsync(10_000)
    await mr.find('[data-ev-safe="E01"]').trigger('click')
    expect(events.slice(1)).toEqual([
      ['mark', 'E03', 'safe'],
      ['mark', 'E02', 'away'],
      ['mark', 'E01', 'safe'],
    ])
    expect(mr.find('[data-ev-status]').attributes('data-tone')).toBe('ok')
    expect(mr.find('[data-ev-message]').text()).toContain('全員確認完畢，用時 01:15')
    expect(mr.find('[data-ev-none-missing]').exists()).toBe(true)
    await mr.find('[data-ev-end]').trigger('click')
    expect(events[events.length - 1]).toEqual(['end', 'EV-261218-01', 0])
    expect(drills.value[0].endedAt).toBe(T0 + 75_000)
    expect(mr.find('[data-ev-idle]').exists()).toBe(true)
    expect(mr.find('[data-ev-entry="EV-261218-01"]').text()).toContain('3／3 人 · 01:15')
  })

  it('姓名符合多人時列出候選；重複確認與找不到時拒絕', async () => {
    const { mr, api, events } = mountIt()
    expect(api.mark('E01')).toBeNull()
    api.start()
    expect(api.mark('王')).toBeNull()
    await mr.vm.$nextTick()
    expect(mr.findAll('[data-ev-candidate]')).toHaveLength(2)
    await mr.find('[data-ev-candidate="E02"]').trigger('click')
    expect(mr.find('[data-ev-candidates]').exists()).toBe(false)
    expect(api.mark('王大同')).toBeNull()
    expect(api.mark('張三')).toBeNull()
    expect(events).toEqual([
      ['reject', 'notStarted'],
      ['start', 'EV-261218-01'],
      ['reject', 'ambiguous'],
      ['mark', 'E02', 'safe'],
      ['reject', 'already'],
      ['reject', 'notFound'],
    ])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('名單裡找不到這個人')
  })

  it('超過目標時間轉為警示；可復原；有人未到時結束列為未完成', async () => {
    const { mr, api, events } = mountIt({ targetMinutes: 3 })
    api.start('火警誤報')
    api.mark('E01')
    await vi.advanceTimersByTimeAsync(5000)
    expect(mr.find('[data-ev-status]').attributes('data-tone')).toBe('warn')
    await vi.advanceTimersByTimeAsync(180_000)
    expect(mr.find('[data-ev-status]').attributes('data-tone')).toBe('bad')
    expect(mr.find('[data-ev-message]').text()).toContain('已超過 3 分鐘仍有 2 人未確認')
    await mr.find('[data-ev-undo="E01"]').trigger('click')
    expect(mr.find('[data-ev-count="missing"]').text()).toContain('3')
    expect(api.undo('E01')).toBe(false)
    const s = api.end()
    expect(s?.missing).toBe(3)
    expect(events.slice(-2)).toEqual([
      ['undo', 'E01'],
      ['end', 'EV-261218-01', 3],
    ])
    await mr.vm.$nextTick()
    expect(mr.find('[data-ev-result]').attributes('data-tone')).toBe('bad')
    expect(mr.find('[data-ev-result]').text()).toContain('點名結束，仍有 3 人未確認')
    expect(mr.find('[data-ev-entry="EV-261218-01"]').text()).toContain('火警誤報')
  })

  it('沒有名單時不能開始；實際疏散；停用時唯讀', async () => {
    const { api, events } = mountIt({ roster: [] })
    expect(api.start()).toBeNull()
    expect(events).toEqual([['reject', 'noRoster']])
    wrapper?.unmount()
    const m2 = mountIt()
    await m2.mr.find('[data-ev-drill] button, [data-ev-drill] input').trigger('click')
    expect(m2.api.start()?.drill).toBeUndefined()
    await m2.mr.vm.$nextTick()
    expect(m2.mr.find('[data-ev-elapsed]').exists()).toBe(true)
    wrapper?.unmount()
    const m3 = mountIt({ disabled: true }, [{ id: 'EV-1', startedAt: T0, roster: ROSTER, marks: {} }])
    expect(m3.mr.find('[data-ev-form]').exists()).toBe(false)
    expect(m3.mr.find('[data-ev-safe="E01"]').exists()).toBe(false)
    expect(m3.api.mark('E01')).toBeNull()
    expect(m3.api.end()).toBeNull()
    expect(m3.events).toEqual([])
  })
})
