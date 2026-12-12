import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptFiveSAudit from '@/components/library/ui/ChptFiveSAudit.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FiveSAuditRecord, FiveSItem } from '@/components/library/shared/fiveSAudit'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 9, 30).getTime()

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

const items: FiveSItem[] = [
  { id: 'red', category: 'sort', label: '不要物已清除' },
  { id: 'loc', category: 'setInOrder', label: '物品定位標示', hint: '有定位線與名稱' },
  { id: 'floor', category: 'shine', label: '地面清潔' },
  { id: 'sop', category: 'standardize', label: '清掃基準' },
]
type Api = { setScore: (id: string, n: number) => void; setNote: (id: string, n: string) => void; submit: () => FiveSAuditRecord | null; reset: () => void }

function mountIt(props: Record<string, unknown> = {}, initial: FiveSAuditRecord[] = []) {
  const audits = ref<FiveSAuditRecord[]>(initial)
  const area = ref((props.area as string | undefined) ?? '')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptFiveSAudit, {
          items,
          areas: ['SMT 線', '倉庫'],
          auditor: 'QA01',
          ...props,
          modelValue: audits.value,
          'onUpdate:modelValue': (v: FiveSAuditRecord[]) => (audits.value = v),
          area: area.value,
          'onUpdate:area': (v: string) => (area.value = v),
          onSubmit: (a: FiveSAuditRecord) => events.push(['submit', a.id, a.grade, a.pct]),
          onReject: (k: string) => events.push(['reject', k]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptFiveSAudit).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-five-s-audit]')
  return { audits, area, events, api, root }
}

describe('ChptFiveSAudit', () => {
  it('scores items and submits an audit', async () => {
    const { audits, area, events, root } = mountIt()
    await root().find('[data-5s-area] select').setValue('SMT 線')
    expect(area.value).toBe('SMT 線')
    expect(root().find('[data-5s-delta]').text()).toBe('這個區域第一次稽核')
    for (const id of ['red', 'loc', 'floor', 'sop']) await root().find(`[data-5s-score="${id}"] [role="radio"]:nth-child(5)`).trigger('click')
    await root().find('[data-5s-score="sop"] [role="radio"]:nth-child(4)').trigger('click')
    expect(root().find('[data-5s-progress]').text()).toBe('已評 4/4 項')
    expect(root().find('[data-5s-pct]').text()).toBe('93.8%')
    expect(root().find('[data-5s-grade]').text()).toBe('A')
    expect(root().find('[data-5s-category="standardize"]').text()).toContain('75%')
    await root().find('form').trigger('submit')
    expect(audits.value[0]).toEqual({
      id: '5S-261212-01',
      area: 'SMT 線',
      at: START,
      auditor: 'QA01',
      scores: { red: 4, loc: 4, floor: 4, sop: 3 },
      notes: {},
      score: 15,
      max: 16,
      pct: 93.8,
      grade: 'A',
    })
    expect(root().find('[data-5s-progress]').text()).toBe('已評 0/4 項')
    expect(root().find('[data-5s-pct]').text()).toBe('—')
    expect(root().find('[data-5s-delta]').text()).toBe('上次 A 93.8%')
    expect(root().find('[data-5s-audit="5S-261212-01"]').text()).toContain('SMT 線 · 93.8%')
    expect(events).toEqual([['submit', '5S-261212-01', 'A', 93.8]])
  })

  it('requires a note for low scores', async () => {
    const { audits, events, api, root } = mountIt({ area: '倉庫' })
    api.setScore('red', 4)
    api.setScore('loc', 1)
    api.setScore('floor', 0)
    api.setScore('sop', 9)
    await nextTick()
    expect(root().find('[data-5s-note="red"]').exists()).toBe(false)
    expect(root().find('[data-5s-missing-notes]').text()).toBe('還有 2 項要寫缺失說明')
    expect(api.submit()).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('有 2 項分數偏低，請寫缺失說明')
    expect(root().find('[data-5s-note="loc"]').text()).toContain('分數偏低，請寫缺失說明')
    await root().find('[data-5s-note="loc"] input').setValue('工具未歸位')
    api.setNote('floor', '油漬')
    const a = api.submit()
    expect(a?.notes).toEqual({ loc: '工具未歸位', floor: '油漬' })
    expect(a?.scores.sop).toBe(4)
    expect(a?.grade).toBe('D')
    await nextTick()
    expect(root().find('[data-5s-findings-of="5S-261212-01"]').text()).toBe('2 項缺失')
    expect(audits.value).toHaveLength(1)
    expect(events.map((e) => e[1])).toEqual(['noteRequired', '5S-261212-01'])
  })

  it('compares with the last audit of the same area', async () => {
    const prev: FiveSAuditRecord = { id: '5S-261205-01', area: '倉庫', at: START - 7 * 86_400_000, scores: {}, notes: {}, score: 10, max: 16, pct: 62.5, grade: 'D' }
    const { api, root } = mountIt({ area: '倉庫' }, [prev])
    api.setScore('red', 4)
    api.setScore('loc', 3)
    api.setScore('floor', 3)
    api.setScore('sop', 3)
    await nextTick()
    expect(root().find('[data-5s-delta]').text()).toBe('上次 D 62.5%（+18.8）')
    expect(root().find('[data-5s-delta]').classes()).toContain('text-success-on-subtle')
    expect(root().find('[data-5s-grade]').text()).toBe('B')
  })

  it('rejects a missing area or unscored items and resets', async () => {
    const { events, api, root } = mountIt()
    api.setScore('red', 2)
    api.submit()
    await root().find('[data-5s-area] select').setValue('倉庫')
    api.submit()
    await root().find('[data-5s-reset]').trigger('click')
    expect(root().find('[data-5s-item="red"]').attributes('data-score')).toBeUndefined()
    expect(events).toEqual([
      ['reject', 'noArea'],
      ['reject', 'incomplete'],
    ])
  })

  it('shows history only when disabled', async () => {
    const prev: FiveSAuditRecord = { id: '5S-261205-01', area: '倉庫', at: START, scores: {}, notes: {}, score: 10, max: 16, pct: 62.5, grade: 'D' }
    const { events, api, root } = mountIt({ disabled: true }, [prev])
    expect(root().find('form').exists()).toBe(false)
    api.setScore('red', 4)
    expect(api.submit()).toBeNull()
    expect(root().find('[data-5s-audit="5S-261205-01"]').exists()).toBe(true)
    expect(events).toEqual([])
  })
})
