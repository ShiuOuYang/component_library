import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, reactive, ref } from 'vue'
import ChptAsnReceive from '@/components/library/ui/ChptAsnReceive.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { Asn, AsnLineStatus, AsnReceipt } from '@/components/library/shared/asnReceive'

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

const asn: Asn = {
  asn: 'ASN-7788',
  supplier: '大成電子',
  po: 'PO-1',
  lines: [
    { part: 'R-0402', qty: 100, name: '電阻', unit: 'pcs' },
    { part: 'C-0603', qty: 40 },
  ],
}
type Api = {
  scan: (c: string) => AsnReceipt | null
  confirmQty: () => AsnReceipt | null
  cancel: () => void
  undo: () => AsnReceipt | null
  finish: () => { receipts: AsnReceipt[]; discrepancies: AsnLineStatus[] } | null
}

function mountIt(props: Record<string, unknown> = {}) {
  const receipts = ref<AsnReceipt[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptAsnReceive, {
          sound: false,
          asn,
          operator: 'E01',
          ...props,
          modelValue: receipts.value,
          'onUpdate:modelValue': (v: AsnReceipt[]) => (receipts.value = v),
          onReceive: (r: AsnReceipt) => events.push(['receive', r.part, r.qty, r.damaged ?? 0, r.lot ?? '']),
          onUndo: (r: AsnReceipt) => events.push(['undo', r.part]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
          onComplete: (rs: AsnReceipt[]) => events.push(['complete', rs.length]),
          onFinish: (res: { discrepancies: AsnLineStatus[] }) => events.push(['finish', res.discrepancies.map((d) => d.line.part)]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptAsnReceive).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-asn-receive]')
  return { receipts, events, api, root }
}

describe('ChptAsnReceive', () => {
  it('等著填數量時收貨單更新了：收得下去，數量照現在的', async () => {
    const props = reactive({ asn })
    const { events, api, root } = mountIt(props)
    api.scan('R-0402')
    await nextTick()
    expect(root().find('[data-asn-qty-form]').exists()).toBe(true)
    // 每次更新都是新的物件；這一行改成 150，料號的大小寫也不一樣
    const change = async (lines: Asn['lines']) => {
      props.asn = { ...asn, lines }
      await nextTick()
    }
    await change([{ part: 'C-0603', qty: 40 }, { part: 'r-0402', qty: 150, name: '電阻', unit: 'pcs' }])
    expect(api.confirmQty()?.qty).toBe(100)
    await nextTick()
    expect(root().find('[data-asn-message]').text()).toContain('100 / 150')
    // 那一行從收貨單上拿掉了：擋下，不是出錯
    api.scan('C-0603')
    await change([{ part: 'r-0402', qty: 150 }])
    expect(api.confirmQty()).toBeNull()
    expect(events).toEqual([['receive', 'R-0402', 100, 0, ''], ['reject', 'notOnAsn', 'C-0603']])
  })

  it('receives labelled boxes and completes the ASN', async () => {
    const { receipts, events, api, root } = mountIt()
    api.scan('r-0402|60|L1')
    api.scan('R-0402|40')
    await nextTick()
    expect(root().find('[data-asn-line="R-0402"]').attributes('data-state')).toBe('ok')
    expect(root().find('[data-asn-received="R-0402"]').text()).toBe('100 / 100 pcs')
    api.scan('C-0603|40')
    await nextTick()
    expect(receipts.value.map((r) => [r.part, r.qty, r.by])).toEqual([
      ['R-0402', 60, 'E01'],
      ['R-0402', 40, 'E01'],
      ['C-0603', 40, 'E01'],
    ])
    expect(events).toEqual([
      ['receive', 'R-0402', 60, 0, 'L1'],
      ['receive', 'R-0402', 40, 0, ''],
      ['receive', 'C-0603', 40, 0, ''],
      ['complete', 3],
    ])
    expect(root().attributes('data-complete')).toBe('true')
    expect(root().find('[data-asn-lines-done]').text()).toBe('已收齊 2 / 2 行')
    api.finish()
    expect(events[events.length - 1]).toEqual(['finish', []])
  })

  it('asks for quantity and damage when the label has none', async () => {
    const { events, api, root } = mountIt()
    api.scan('C-0603')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('qty')
    expect(root().find('[data-asn-message]').text()).toContain('C-0603')
    const qty = root().find('[data-asn-qty] input')
    expect((qty.element as HTMLInputElement).value).toBe('40')
    await qty.setValue('30')
    await qty.trigger('blur')
    const dmg = root().find('[data-asn-damaged] input')
    await dmg.setValue('2')
    await dmg.trigger('blur')
    await root().find('[data-asn-confirm]').trigger('click')
    await nextTick()
    expect(events).toEqual([['receive', 'C-0603', 30, 2, '']])
    expect(root().find('[data-asn-line="C-0603"]').attributes('data-state')).toBe('short')
    expect(root().find('[data-asn-line-damaged="C-0603"]').text()).toBe('破損 2')
    api.scan('R-0402')
    api.cancel()
    await nextTick()
    expect(root().attributes('data-phase')).toBe('scan')
  })

  it('rejects parts not on the ASN and quantities over tolerance', async () => {
    const { events, receipts, api, root } = mountIt({ tolerance: { over: 10 } })
    api.scan('X-999|5')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('X-999')
    api.scan('C-0603|45')
    api.scan('C-0603|44')
    await nextTick()
    expect(events).toEqual([
      ['reject', 'notOnAsn', 'X-999|5'],
      ['reject', 'overLimit', 'C-0603|45'],
      ['receive', 'C-0603', 44, 0, ''],
    ])
    expect(receipts.value).toHaveLength(1)
    expect(root().find('[data-asn-line="C-0603"]').attributes('data-state')).toBe('over')
  })

  it('undoes the last box and finishes with discrepancies', async () => {
    const { events, receipts, api, root } = mountIt()
    api.scan('R-0402|50')
    api.scan('C-0603|40')
    await nextTick()
    await root().find('[data-asn-undo]').trigger('click')
    expect(receipts.value.map((r) => r.part)).toEqual(['R-0402'])
    await nextTick()
    expect(root().find('[data-asn-finish]').text()).toContain('結案（有短收）')
    await root().find('[data-asn-finish]').trigger('click')
    expect(events.slice(-2)).toEqual([
      ['undo', 'C-0603'],
      ['finish', ['R-0402', 'C-0603']],
    ])
    expect(root().find('[data-asn-message]').text()).toContain('收貨完成，有 2 行差異')
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.scan('R-0402|1')).toBeNull()
    expect(api.finish()).toBeNull()
    await nextTick()
    expect(root().find('[data-asn-manual]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
