import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptStockCount from '@/components/library/ui/ChptStockCount.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { StockCounts, StockItem } from '@/components/library/shared/stockCount'

vi.mock('@/components/library/shared/download', () => ({ downloadBlob: vi.fn() }))
import { downloadBlob } from '@/components/library/shared/download'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

const items: StockItem[] = [
  { code: 'R-0402-10K', name: 'Resistor 10K', location: 'A-01', systemQty: 5000, unit: 'pcs', barcodes: ['BOX-778'] },
  { code: 'C-0603-1U', name: 'Capacitor 1uF', location: 'A-02', systemQty: 3000, unit: 'pcs' },
  { code: 'IC-MCU-32', name: 'MCU', location: 'B-01', systemQty: 120, unit: 'pcs' },
]

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  vi.mocked(downloadBlob).mockClear()
  document.body.innerHTML = ''
})

function mountCount(props: Record<string, unknown> = {}, initial: StockCounts = {}) {
  const counts = ref<StockCounts>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptStockCount, {
          items,
          sound: false,
          ...props,
          modelValue: counts.value,
          'onUpdate:modelValue': (v: StockCounts) => (counts.value = v),
          onCount: (i: StockItem, q: number | null) => events.push(['count', i.code, q]),
          onScan: (c: string, i?: StockItem) => events.push(['scan', c, i?.code]),
          onComplete: (s: { exceptions: number }) => events.push(['complete', s.exceptions]),
        }),
    },
    { attachTo: document.body },
  )
  return { counts, events }
}

async function scan(code: string) {
  for (const key of code) {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await vi.advanceTimersByTimeAsync(5)
  }
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await vi.advanceTimersByTimeAsync(0)
  await nextTick()
}

const row = (code: string) => wrapper!.get(`[data-stock-count-row="${code}"]`)
const codes = () => wrapper!.findAll('[data-stock-count-row]').map((r) => r.attributes('data-stock-count-row'))

async function typeQty(code: string, value: string) {
  const input = row(code).get('input')
  await input.setValue(value)
  await input.trigger('blur')
  await nextTick()
}

describe('ChptStockCount', () => {
  it('shows progress and variance as quantities are entered', async () => {
    const { counts, events } = mountCount({ tolerance: { abs: 5 } })
    expect(wrapper!.get('[data-stock-count-progress]').text()).toBe('0')
    expect(row('R-0402-10K').get('[data-stock-count-system]').text()).toContain('5,000')
    await typeQty('R-0402-10K', '5000')
    await typeQty('C-0603-1U', '2997')
    await typeQty('IC-MCU-32', '118')
    expect(counts.value).toEqual({ 'R-0402-10K': 5000, 'C-0603-1U': 2997, 'IC-MCU-32': 118 })
    expect(row('R-0402-10K').attributes('data-status')).toBe('match')
    expect(row('C-0603-1U').attributes('data-status')).toBe('within')
    expect(row('IC-MCU-32').attributes('data-status')).toBe('within')
    expect(row('C-0603-1U').get('[data-stock-count-variance]').text()).toContain('−3')
    expect(wrapper!.get('[data-stock-count-progress]').text()).toBe('3')
    expect(events).toContainEqual(['complete', 0])
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('3')
  })

  it('flags over / short and filters exceptions and pending', async () => {
    mountCount({}, { 'R-0402-10K': 5010, 'C-0603-1U': 2990 })
    expect(row('R-0402-10K').get('[data-stock-count-variance]').text()).toMatch(/盤盈 \+10/)
    expect(row('C-0603-1U').get('[data-stock-count-variance]').text()).toMatch(/盤虧 −10/)
    expect(wrapper!.get('[data-stock-count-chips]').text()).toContain('盤盈 1')
    const buttons = wrapper!.findAll('[role="radio"], [role="tab"], button').filter((b) => /異常|未盤/.test(b.text()))
    await buttons.find((b) => b.text().includes('異常'))!.trigger('click')
    expect(codes()).toEqual(['R-0402-10K', 'C-0603-1U'])
    await buttons.find((b) => b.text().includes('未盤'))!.trigger('click')
    expect(codes()).toEqual(['IC-MCU-32'])
  })

  it('searches by code, name, location or barcode', async () => {
    mountCount()
    await wrapper!.get('[data-stock-count-search] input').setValue('b-01')
    expect(codes()).toEqual(['IC-MCU-32'])
    await wrapper!.get('[data-stock-count-search] input').setValue('box-778')
    expect(codes()).toEqual(['R-0402-10K'])
    await wrapper!.get('[data-stock-count-search] input').setValue('zzz')
    expect(wrapper!.get('[data-stock-count-empty]').text()).toContain('沒有符合')
  })

  it('scan locates the item and focuses its quantity input', async () => {
    const { events } = mountCount()
    await wrapper!.get('[data-stock-count-search] input').setValue('MCU')
    await scan('BOX-778')
    await nextTick()
    expect(events).toContainEqual(['scan', 'BOX-778', 'R-0402-10K'])
    expect(codes()).toHaveLength(3)
    expect(row('R-0402-10K').classes()).toContain('bg-primary/10')
    expect(document.activeElement).toBe(row('R-0402-10K').get('input').element)
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('A-01')
  })

  it('warns when the scanned code is not on the list', async () => {
    const { events } = mountCount()
    await scan('UNKNOWN-1')
    expect(events).toContainEqual(['scan', 'UNKNOWN-1', undefined])
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('UNKNOWN-1')
  })

  it('increment mode adds one per scan', async () => {
    const { counts, events } = mountCount({ scanMode: 'increment' })
    await scan('IC-MCU-32')
    await scan('IC-MCU-32')
    await scan('IC-MCU-32')
    expect(counts.value['IC-MCU-32']).toBe(3)
    expect(events.filter((e) => e[0] === 'count')).toHaveLength(3)
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('MCU 3')
  })

  it('blind mode hides book quantities and variance, and exports without them', async () => {
    mountCount({ blind: true }, { 'IC-MCU-32': 100 })
    expect(wrapper!.find('[data-stock-count-system]').exists()).toBe(false)
    expect(wrapper!.find('[data-stock-count-variance]').exists()).toBe(false)
    expect(wrapper!.find('[data-stock-count-chips]').exists()).toBe(false)
    expect(wrapper!.text()).toContain('已盤 1')
    await wrapper!.get('[data-stock-count-export]').trigger('click')
    const blob = vi.mocked(downloadBlob).mock.calls[0][0] as Blob
    const text = await blob.text()
    expect(text).not.toContain('帳面')
    expect(text).toContain('實盤數量')
    expect(vi.mocked(downloadBlob).mock.calls[0][1]).toBe('stock-count.csv')
  })

  it('exports book, counted, variance and result', async () => {
    mountCount({ filename: 'count-2412' }, { 'C-0603-1U': 2990 })
    await wrapper!.get('[data-stock-count-export]').trigger('click')
    const text = await (vi.mocked(downloadBlob).mock.calls[0][0] as Blob).text()
    expect(text).toContain('帳面數量')
    expect(text).toMatch(/C-0603-1U.*3000.*2990.*-10.*盤虧/)
    expect(vi.mocked(downloadBlob).mock.calls[0][1]).toBe('count-2412.csv')
  })

  it('does not listen or edit when disabled', async () => {
    const { events } = mountCount({ disabled: true })
    await scan('IC-MCU-32')
    expect(events).toHaveLength(0)
    expect(row('IC-MCU-32').get('input').attributes('disabled')).toBeDefined()
  })
})
