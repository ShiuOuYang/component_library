import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptScrapLog from '@/components/library/ui/ChptScrapLog.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ScrapEntry, ScrapPart } from '@/components/library/shared/scrapLog'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const START = new Date(2026, 11, 12, 13, 5).getTime()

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

const parts: ScrapPart[] = [
  { id: 'PCB-100', name: '主機板', unitCost: 850, unit: 'pcs' },
  { id: 'SCR-M3', name: 'M3 螺絲', unitCost: 0.35 },
]
const reasons = [
  { code: 'solder', label: '焊接不良' },
  { code: 'damage', label: '撞傷' },
]
type Values = { qty?: number; reason?: string; approver?: string; remark?: string }
type Api = { scan: (c: string) => ScrapPart | null; submit: (v?: Values) => ScrapEntry | null; cancel: () => void; undo: () => ScrapEntry | null }

function mountIt(props: Record<string, unknown> = {}) {
  const entries = ref<ScrapEntry[]>([])
  const station = ref('')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptScrapLog, {
          sound: false,
          parts,
          reasons,
          operator: 'Q11',
          currency: 'NT$',
          ...props,
          modelValue: entries.value,
          'onUpdate:modelValue': (v: ScrapEntry[]) => (entries.value = v),
          station: station.value,
          'onUpdate:station': (v: string) => (station.value = v),
          onScrap: (e: ScrapEntry) => events.push(['scrap', e.id, e.part, e.qty, e.cost]),
          onUndo: (e: ScrapEntry) => events.push(['undo', e.id]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptScrapLog).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-scrap-log]')
  return { entries, station, events, api, root }
}

describe('ChptScrapLog', () => {
  it('records scrap with quantity, reason and cost', async () => {
    const { entries, events, api, root } = mountIt({ stations: ['SMT', 'DIP'] })
    api.scan('pcb-100')
    await nextTick()
    expect(root().find('[data-scrap-message]').text()).toContain('主機板（PCB-100）：填數量與原因')
    await root().find('[data-scrap-qty] input').setValue('2')
    await root().find('[data-scrap-qty] input').trigger('blur')
    expect(root().find('[data-scrap-submit]').attributes('disabled')).toBeDefined()
    await root().find('[data-scrap-reason="solder"]').trigger('click')
    await root().find('[data-scrap-remark] input').setValue('錫橋')
    expect(root().find('[data-scrap-preview]').text()).toBe('報廢金額 NT$1,700')
    await root().find('[data-scrap-submit]').trigger('click')
    expect(entries.value[0]).toEqual({ id: 'SC-261212-001', at: START, part: 'PCB-100', qty: 2, reason: 'solder', cost: 1700, station: 'SMT', remark: '錫橋', by: 'Q11' })
    expect(root().find('[data-scrap-summary]').text()).toBe('1 筆 · NT$1,700')
    expect(root().find('[data-scrap-entry="SC-261212-001"]').text()).toContain('主機板 × 2')
    expect(events).toEqual([['scrap', 'SC-261212-001', 'PCB-100', 2, 1700]])
  })

  it('needs an approver above the threshold', async () => {
    const { entries, events, api, root } = mountIt({ approvalThreshold: 5000, approvers: ['M02'] })
    api.scan('PCB-100')
    expect(api.submit({ qty: 6, reason: 'damage' })).toBeNull()
    await nextTick()
    expect(root().find('[data-scrap-preview]').text()).toContain('達 NT$5,000 需主管核准')
    expect(api.submit({ approver: 'M01' })).toBeNull()
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('M01 沒有核准權限')
    api.submit({ approver: 'm02' })
    await nextTick()
    expect(entries.value[0].approvedBy).toBe('m02')
    expect(root().find('[data-scrap-approved-of="SC-261212-001"]').text()).toBe('核准：m02')
    expect(events).toEqual([
      ['reject', 'needApproval', 'PCB-100'],
      ['reject', 'notApprover', 'PCB-100'],
      ['scrap', 'SC-261212-001', 'PCB-100', 6, 5100],
    ])
  })

  it('shows reasons ordered by value', async () => {
    const { api, root } = mountIt()
    api.scan('PCB-100')
    api.submit({ qty: 1, reason: 'damage' })
    api.scan('SCR-M3')
    api.submit({ qty: 100, reason: 'solder' })
    api.scan('PCB-100')
    api.submit({ qty: 2, reason: 'solder' })
    await nextTick()
    const rows = root().findAll('[data-scrap-pareto-row]').map((r) => r.attributes('data-scrap-pareto-row'))
    expect(rows).toEqual(['solder', 'damage'])
    expect(root().find('[data-scrap-pareto-row="solder"]').text()).toContain('NT$1,735 · 67.1%')
  })

  it('rejects unknown parts and missing fields, cancels and undoes', async () => {
    const { entries, events, api, root } = mountIt()
    api.scan('ZZ')
    api.scan('SCR-M3')
    api.submit()
    api.submit({ qty: 10 })
    api.cancel()
    await nextTick()
    expect(root().attributes('data-phase')).toBe('scan')
    api.scan('SCR-M3')
    api.submit({ qty: 10, reason: 'damage' })
    await nextTick()
    await root().find('[data-scrap-undo]').trigger('click')
    expect(entries.value).toEqual([])
    expect(events).toEqual([
      ['reject', 'unknownPart', 'ZZ'],
      ['reject', 'noQty', 'SCR-M3'],
      ['reject', 'noReason', 'SCR-M3'],
      ['scrap', 'SC-261212-001', 'SCR-M3', 10, 3.5],
      ['undo', 'SC-261212-001'],
    ])
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.scan('PCB-100')).toBeNull()
    await nextTick()
    expect(root().find('[data-scrap-manual]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
