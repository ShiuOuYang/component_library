import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptKaizenIdea from '@/components/library/ui/ChptKaizenIdea.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { KaizenDraft, KaizenIdea } from '@/components/library/shared/kaizenIdea'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 10, 0).getTime()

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

type Api = {
  submit: (v?: Partial<KaizenDraft>) => KaizenIdea | null
  approve: (id: string, s?: Record<string, number>, note?: string) => KaizenIdea | null
  decline: (id: string, note?: string) => KaizenIdea | null
  implement: (id: string, saving?: number | null, note?: string) => KaizenIdea | null
  close: (id: string, note?: string) => KaizenIdea | null
}
const good: Partial<KaizenDraft> = { title: '治具加定位銷', problem: '放料常放歪造成壓傷', idea: '治具加兩支定位銷', benefits: ['quality', 'cost'], saving: 36000 }

function mountIt(props: Record<string, unknown> = {}, initial: KaizenIdea[] = []) {
  const ideas = ref<KaizenIdea[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptKaizenIdea, {
          proposer: 'OP12',
          currency: 'NT$',
          ...props,
          modelValue: ideas.value,
          'onUpdate:modelValue': (v: KaizenIdea[]) => (ideas.value = v),
          onSubmit: (k: KaizenIdea) => events.push(['submit', k.id]),
          onApprove: (k: KaizenIdea) => events.push(['approve', k.id, k.grade, k.reward]),
          onDecline: (k: KaizenIdea) => events.push(['decline', k.id]),
          onImplement: (k: KaizenIdea) => events.push(['implement', k.id, k.actualSaving]),
          onClose: (k: KaizenIdea) => events.push(['close', k.id]),
          onReject: (kind: string) => events.push(['reject', kind]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptKaizenIdea).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-kaizen-idea]')
  return { ideas, events, api, root }
}

describe('ChptKaizenIdea', () => {
  it('submits an idea from the form', async () => {
    const { ideas, events, root } = mountIt({ areas: ['SMT', '組裝'] })
    await root().find('[data-kz-title] input').setValue('紙箱改周轉箱')
    await root().find('[data-kz-area] select').setValue('組裝')
    await root().find('[data-kz-problem] textarea').setValue('紙箱每月用掉三百個')
    await root().find('[data-kz-idea] textarea').setValue('改用可回收的周轉箱')
    await root().find('[data-kz-benefits] input[value="cost"]').setValue(true)
    await root().find('[data-kz-saving] input').setValue('12000')
    await root().find('[data-kz-saving] input').trigger('blur')
    await root().find('[data-kz-form]').trigger('submit')
    expect(ideas.value[0]).toEqual({
      id: 'KZ-2612-001',
      title: '紙箱改周轉箱',
      problem: '紙箱每月用掉三百個',
      idea: '改用可回收的周轉箱',
      benefits: ['cost'],
      saving: 12000,
      area: '組裝',
      proposer: 'OP12',
      at: START,
      status: 'submitted',
      history: [{ status: 'submitted', at: START, by: 'OP12' }],
    })
    expect(root().find('[data-kz-status-of="KZ-2612-001"]').text()).toBe('待審核')
    expect(root().find('[data-kz-saving-of="KZ-2612-001"]').text()).toBe('預估節省 NT$12,000/年')
    expect(root().find('[data-kz-title] input').element).toHaveProperty('value', '')
    expect(events).toEqual([['submit', 'KZ-2612-001']])
  })

  it('rejects incomplete drafts', async () => {
    const { ideas, events, api } = mountIt({ minLength: 12 })
    api.submit({ title: '' })
    api.submit({ title: '定位銷', problem: '' })
    api.submit({ problem: '放歪' })
    api.submit({ idea: '加銷' })
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('問題與做法合計至少 12 個字')
    api.submit({ problem: '放料常放歪造成壓傷', idea: '治具加兩支定位銷' })
    expect(ideas.value).toEqual([])
    expect(events.map((e) => e[1])).toEqual(['noTitle', 'noProblem', 'noIdea', 'tooShort', 'noBenefit'])
  })

  it('scores and approves through the review panel', async () => {
    const { ideas, events, api, root } = mountIt({ canReview: true, reviewer: 'MGR1' })
    api.submit(good)
    await nextTick()
    await root().find('[data-kz-action="KZ-2612-001:approve"]').trigger('click')
    for (const [id, v] of [['effect', '8'], ['creativity', '3'], ['spread', '2']]) {
      const i = root().find(`[data-kz-criterion="${id}"] input`)
      await i.setValue(v)
      await i.trigger('blur')
    }
    expect(root().find('[data-kz-review-total]').text()).toBe('13/20 分 → B 級，獎金 NT$1,500')
    await root().find('[data-kz-review]').trigger('submit')
    expect(ideas.value[0]).toMatchObject({ status: 'approved', scores: { effect: 8, creativity: 3, spread: 2 }, score: 13, grade: 'B', reward: 1500 })
    expect(ideas.value[0].history[1]).toEqual({ status: 'approved', at: START, by: 'MGR1' })
    expect(root().find('[data-kz-grade-of="KZ-2612-001"]').text()).toBe('B 級 · 13 分 · NT$1,500')
    expect(api.approve('KZ-2612-001', { effect: 1, creativity: 1, spread: 1 })).toBeNull()
    expect(events).toEqual([
      ['submit', 'KZ-2612-001'],
      ['approve', 'KZ-2612-001', 'B', 1500],
      ['reject', 'badMove'],
    ])
  })

  it('implements, closes and declines with summary totals', async () => {
    const { ideas, events, api, root } = mountIt({ canReview: true })
    api.submit(good)
    api.submit({ ...good, title: '第二案', saving: 5000 })
    expect(api.approve('KZ-2612-001', { effect: 20, creativity: 1, spread: 1 })).toBeNull()
    api.approve('KZ-2612-001', { effect: 10, creativity: 5, spread: 3 })
    await nextTick()
    await root().find('[data-kz-action="KZ-2612-001:implement"]').trigger('click')
    expect(root().find('[data-kz-actual] input').element).toHaveProperty('value', '36000')
    await root().find('[data-kz-actual] input').setValue('42000')
    await root().find('[data-kz-actual] input').trigger('blur')
    await root().find('[data-kz-step]').trigger('submit')
    api.close('KZ-2612-001', '已推廣到 B 線')
    api.decline('KZ-2612-002', '已有類似提案')
    await nextTick()
    expect(root().find('[data-kz-summary]').text()).toBe('2 件 · 已實施節省 NT$42,000/年 · 獎金 NT$3,000')
    expect(root().find('[data-kz-idea="KZ-2612-001"]').exists()).toBe(false)
    await root().find('[data-kz-filter] [role="radio"]:nth-child(2)').trigger('click')
    expect(root().find('[data-kz-idea="KZ-2612-001"]').text()).toContain('已結案：已推廣到 B 線')
    expect(ideas.value[1].history[1].note).toBe('已有類似提案')
    expect(events.slice(2)).toEqual([
      ['reject', 'badScore'],
      ['approve', 'KZ-2612-001', 'A', 3000],
      ['implement', 'KZ-2612-001', 42000],
      ['close', 'KZ-2612-001'],
      ['decline', 'KZ-2612-002'],
    ])
  })

  it('hides review actions without canReview and everything when disabled', async () => {
    const existing: KaizenIdea = { id: 'KZ-2612-001', title: 't', problem: 'p', idea: 'i', benefits: ['safety'], at: START, status: 'submitted', history: [] }
    const { api, root } = mountIt({}, [existing])
    expect(root().find('[data-kz-action="KZ-2612-001:approve"]').exists()).toBe(false)
    expect(api.approve('KZ-2612-001', { effect: 1, creativity: 1, spread: 1 })).toBeNull()
    wrapper?.unmount()
    const d = mountIt({ disabled: true, canReview: true }, [existing])
    expect(d.root().find('[data-kz-form]').exists()).toBe(false)
    expect(d.root().find('[data-kz-action="KZ-2612-001:approve"]').exists()).toBe(false)
    expect(d.api.submit(good)).toBeNull()
    expect(d.events).toEqual([])
  })
})
