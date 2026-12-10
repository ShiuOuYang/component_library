import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptLotSplit, { type LotSplitChange, type LotSplitRow } from '@/components/library/ui/ChptLotSplit.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountSplit(props: Record<string, unknown> = {}, initial: Array<number | null> = []) {
  const rows = ref<LotSplitRow[]>(initial.map((qty, i) => ({ key: `k${i}`, qty, lotId: '' })))
  const changes: LotSplitChange[] = []
  const extra = ref<Record<string, unknown>>({})
  wrapper = mount(
    {
      render: () =>
        h(ChptLotSplit, {
          total: 1250,
          parentLot: 'L2412-001',
          unit: 'pcs',
          ...props,
          ...extra.value,
          modelValue: rows.value,
          'onUpdate:modelValue': (v: LotSplitRow[]) => (rows.value = v),
          onChange: (c: LotSplitChange) => changes.push(c),
        }),
    },
    { attachTo: document.body },
  )
  return { rows, changes, extra }
}

const qtys = (rows: { value: LotSplitRow[] }) => rows.value.map((r) => r.qty)
const ids = () => wrapper!.findAll('[data-lot-split-id]').map((w) => w.text())
const status = () => wrapper!.get('[data-lot-split-status]').text()

describe('ChptLotSplit', () => {
  it('shows the parent lot and splits by pack size', async () => {
    const { rows, changes } = mountSplit({ packSize: 300 })
    expect(wrapper!.get('[data-lot-split-parent]').text()).toContain('L2412-001')
    expect(wrapper!.get('[data-lot-split-total]').text()).toContain('1,250')
    expect(status()).toContain('還沒拆批')
    await wrapper!.get('[data-lot-split-by-pack]').trigger('click')
    expect(qtys(rows)).toEqual([300, 300, 300, 300, 50])
    expect(rows.value.map((r) => r.lotId)).toEqual(['L2412-001-01', 'L2412-001-02', 'L2412-001-03', 'L2412-001-04', 'L2412-001-05'])
    expect(ids()).toEqual(rows.value.map((r) => r.lotId))
    expect(changes.at(-1)).toMatchObject({ ok: true, sum: 1250, remaining: 0 })
    expect(status()).toContain('數量正確')
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('5')
  })

  it('splits evenly by count and by mode', async () => {
    const { rows } = mountSplit()
    const vm = wrapper!.findComponent(ChptLotSplit).vm as unknown as { byCount: (n: number) => boolean; byPack: (n: number, m: string) => boolean }
    expect(vm.byCount(4)).toBe(true)
    await nextTick()
    expect(qtys(rows)).toEqual([313, 313, 312, 312])
    expect(vm.byPack(300, 'even')).toBe(true)
    await nextTick()
    expect(qtys(rows)).toEqual([250, 250, 250, 250, 250])
    expect(vm.byPack(300, 'remainder-first')).toBe(true)
    await nextTick()
    expect(qtys(rows)).toEqual([50, 300, 300, 300, 300])
    // 超過批數上限
    expect(vm.byCount(200)).toBe(false)
    expect(vm.byPack(1, 'remainder-last')).toBe(false)
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('99')
  })

  it('edits quantities and shows short / over status', async () => {
    const { rows, changes } = mountSplit({}, [600, 600])
    expect(status()).toContain('還差 50 pcs')
    const inputs = wrapper!.findAll('[data-lot-split-qty] input')
    await inputs[1].setValue('700')
    await inputs[1].trigger('blur')
    await nextTick()
    expect(qtys(rows)).toEqual([600, 700])
    expect(status()).toContain('超過 50 pcs')
    expect(changes.at(-1)).toMatchObject({ remaining: -50, ok: false })
    // 從最後一批扣掉多的
    await wrapper!.get('[data-lot-split-fill]').trigger('click')
    expect(qtys(rows)).toEqual([600, 650])
    expect(wrapper!.find('[data-lot-split-fill]').exists()).toBe(false)
  })

  it('adds a lot with the remaining quantity and fills the last lot', async () => {
    const { rows } = mountSplit({ maxQty: 500 }, [500])
    await wrapper!.get('[data-lot-split-add]').trigger('click')
    expect(qtys(rows)).toEqual([500, 500])
    await wrapper!.get('[data-lot-split-add]').trigger('click')
    expect(qtys(rows)).toEqual([500, 500, 250])
    await wrapper!.get('[data-lot-split-add]').trigger('click')
    expect(qtys(rows)).toEqual([500, 500, 250, null])
    expect(wrapper!.text()).toContain('數量要大於 0')
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('L2412-001-04')
  })

  it('flags lots over the per-lot limit', async () => {
    const { changes } = mountSplit({ maxQty: 400 }, [850, 400])
    expect(wrapper!.text()).toContain('超過單批上限 400 pcs')
    const vm = wrapper!.findComponent(ChptLotSplit).vm as unknown as { check: { ok: boolean; overMax: number[] } }
    expect(vm.check.overMax).toEqual([0])
    expect(vm.check.ok).toBe(false)
    expect(changes).toHaveLength(0)
  })

  it('removes a lot and renumbers; keeps at least one; clears', async () => {
    const { rows } = mountSplit({}, [400, 400, 450])
    await wrapper!.findAll('[data-lot-split-remove]')[0].trigger('click')
    expect(qtys(rows)).toEqual([400, 450])
    expect(ids()).toEqual(['L2412-001-01', 'L2412-001-02'])
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('L2412-001-01')
    await wrapper!.findAll('[data-lot-split-remove]')[0].trigger('click')
    expect(qtys(rows)).toEqual([450])
    expect(wrapper!.get('[data-lot-split-remove]').attributes('disabled')).toBeDefined()
    await wrapper!.get('[data-lot-split-clear]').trigger('click')
    expect(rows.value).toEqual([])
    expect(wrapper!.find('[data-lot-split-list]').exists()).toBe(false)
  })

  it('supports partial splits, decimals, id patterns and parent changes', async () => {
    const { rows, extra } = mountSplit({ total: 12.5, unit: 'kg', decimals: 1, allowPartial: true, idPattern: '{parent}{a}' }, [5, 5])
    expect(status()).toContain('母批留 2.5 kg')
    expect(ids()).toEqual(['L2412-001A', 'L2412-001B'])
    const vm = wrapper!.findComponent(ChptLotSplit).vm as unknown as { byPack: (n: number) => boolean }
    vm.byPack(4)
    await nextTick()
    expect(qtys(rows)).toEqual([4, 4, 4, 0.5])
    extra.value = { parentLot: 'R-9' }
    await nextTick()
    await nextTick()
    expect(rows.value.map((r) => r.lotId)).toEqual(['R-9A', 'R-9B', 'R-9C', 'R-9D'])
  })

  it('hides editing controls when disabled', () => {
    mountSplit({ disabled: true }, [1250])
    expect(wrapper!.find('[data-lot-split-by-pack]').exists()).toBe(false)
    expect(wrapper!.find('[data-lot-split-add]').exists()).toBe(false)
    expect(wrapper!.find('[data-lot-split-remove]').exists()).toBe(false)
    expect(status()).toContain('數量正確')
  })
})
