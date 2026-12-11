import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptReelSplice from '@/components/library/ui/ChptReelSplice.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { FeedPoint, ReelLabel, SpliceRecord } from '@/components/library/shared/reelSplice'

const T0 = new Date(2026, 11, 11, 9, 0, 0).getTime()
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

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

const points: FeedPoint[] = [
  { id: 'S01', label: 'Slot 1', part: 'CAP-10U', reel: 'R-100' },
  { id: 'S02', part: 'RES-1K', reel: 'R-200' },
  { id: 'S03', part: 'RES-1K' },
  { id: 'S04', part: 'LED-R' },
]
type Api = { scan: (c: string) => SpliceRecord | null; select: (id: string) => boolean; clear: () => void }

function mountRs(props: Record<string, unknown> = {}, initial: SpliceRecord[] = []) {
  const records = ref<SpliceRecord[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptReelSplice, {
          sound: false,
          points,
          operator: 'OP1',
          ...props,
          modelValue: records.value,
          'onUpdate:modelValue': (v: SpliceRecord[]) => (records.value = v),
          onSplice: (r: SpliceRecord, p: FeedPoint) => events.push(['splice', p.id, r.fromReel, r.toReel]),
          onReject: (k: string, c: string, p: FeedPoint | null) => events.push(['reject', k, c, p?.id ?? null]),
          onSelect: (p: FeedPoint | null) => events.push(['select', p?.id ?? null]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptReelSplice).vm as unknown as Api
  const sel = () => wrapper!.find('[data-chpt-reel-splice]').attributes('data-selected')
  return { records, events, api, sel }
}

describe('ChptReelSplice', () => {
  it('select a point, then scan the new reel', async () => {
    const { records, events, api, sel } = mountRs()
    await wrapper!.find('[data-splice-point="S01"]').trigger('click')
    expect(sel()).toBe('S01')
    expect(wrapper!.find('[data-splice-selected]').text()).toBe('Slot 1')
    const rec = api.scan('R-101|CAP-10U|L7|4000')
    await nextTick()
    expect(rec).toMatchObject({ point: 'S01', fromReel: 'R-100', toReel: 'R-101', part: 'CAP-10U', lot: 'L7', at: T0, by: 'OP1' })
    expect(events).toEqual([
      ['select', 'S01'],
      ['splice', 'S01', 'R-100', 'R-101'],
    ])
    expect(records.value).toHaveLength(1)
    expect(sel()).toBe('')
    expect(wrapper!.find('[data-splice-current="S01"]').text()).toBe('R-101')
    expect(wrapper!.find('[data-splice-message]').text()).toContain('R-101')
    expect(wrapper!.find('[data-splice-summary]').text()).toContain('1')
    expect(wrapper!.findAll('[data-splice-row]')).toHaveLength(1)
  })

  it('scanning a point code selects it', async () => {
    const { api, sel } = mountRs()
    api.scan('s04')
    await nextTick()
    expect(sel()).toBe('S04')
    api.clear()
    await nextTick()
    expect(sel()).toBe('')
  })

  it('rejects wrong part, same reel, used reel and unreadable labels', async () => {
    const initial: SpliceRecord[] = [{ id: 'x', point: 'S01', fromReel: 'R-100', toReel: 'R-101', part: 'CAP-10U', at: T0 - 1000 }]
    const { events, api, sel } = mountRs({}, initial)
    api.select('S01')
    api.scan('R-300|RES-1K')
    api.scan('R-101|CAP-10U')
    api.scan('R-100|CAP-10U')
    api.scan('garbage')
    await nextTick()
    expect(events.slice(1)).toEqual([
      ['reject', 'part', 'R-300|RES-1K', 'S01'],
      ['reject', 'same', 'R-101|CAP-10U', 'S01'],
      ['reject', 'used', 'R-100|CAP-10U', 'S01'],
      ['reject', 'unreadable', 'garbage', 'S01'],
    ])
    expect(sel()).toBe('S01')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('garbage')
  })

  it('custom parse can report expiry', async () => {
    const parse = (code: string): ReelLabel | null => {
      const [reel, part, exp] = code.split('/')
      return reel && part ? { reel, part, expiresAt: Number(exp) } : null
    }
    const { events, api } = mountRs({ parse })
    api.select('S04')
    api.scan(`R-9/LED-R/${T0 - 1}`)
    expect(events.at(-1)).toEqual(['reject', 'expired', `R-9/LED-R/${T0 - 1}`, 'S04'])
    api.scan(`R-9/LED-R/${T0 + 1}`)
    expect(events.at(-1)).toEqual(['splice', 'S04', '', 'R-9'])
  })

  it('without a selected point, a unique part number finds its point', async () => {
    const { events, api } = mountRs()
    api.scan('R-102|CAP-10U')
    expect(events).toEqual([['splice', 'S01', 'R-100', 'R-102']])
  })

  it('without a selected point: ambiguous part, unknown part and unreadable are rejected', async () => {
    const { events, api } = mountRs()
    api.scan('R-5|RES-1K')
    await nextTick()
    expect(wrapper!.find('[data-splice-message]').text()).toContain('RES-1K')
    api.scan('R-6|NOPE')
    api.scan('junk')
    expect(events).toEqual([
      ['reject', 'point', 'R-5|RES-1K', null],
      ['reject', 'point', 'R-6|NOPE', null],
      ['reject', 'unreadable', 'junk', null],
    ])
  })

  it('cancel button clears the selection; flash fades', async () => {
    const { events, api, sel } = mountRs()
    api.select('S02')
    await nextTick()
    await wrapper!.find('[data-splice-cancel]').trigger('click')
    expect(sel()).toBe('')
    expect(events).toEqual([
      ['select', 'S02'],
      ['select', null],
    ])
    api.scan('junk')
    await nextTick()
    expect(wrapper!.find('[data-splice-message]').exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(6000)
    expect(wrapper!.find('[data-splice-message]').exists()).toBe(false)
  })

  it('log is newest first and limited', async () => {
    const initial: SpliceRecord[] = [1, 2, 3].map((i) => ({ id: `r${i}`, point: 'S04', fromReel: '', toReel: `L-${i}`, part: 'LED-R', at: T0 - i * 1000 }))
    mountRs({ logLimit: 2 }, initial)
    await nextTick()
    const rows = wrapper!.findAll('[data-splice-row]')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toContain('L-1')
  })

  it('manual entry and the scan listener feed scan()', async () => {
    const { events } = mountRs()
    await wrapper!.find('[data-splice-manual] input').setValue('S04')
    await wrapper!.find('form').trigger('submit')
    for (const ch of 'R-7|LED-R') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await flushPromises()
    expect(events).toEqual([
      ['select', 'S04'],
      ['splice', 'S04', '', 'R-7'],
    ])
  })

  it('disabled ignores input; empty log text', async () => {
    const { events, api } = mountRs({ disabled: true })
    expect(api.select('S01')).toBe(false)
    expect(api.scan('R-1|CAP-10U')).toBeNull()
    expect(events).toEqual([])
    expect(wrapper!.find('form').exists()).toBe(false)
    expect(wrapper!.find('[data-splice-log]').text()).toContain('還沒有接料紀錄')
  })
})
