import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptContainerLedger from '@/components/library/ui/ChptContainerLedger.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ContainerMove, ContainerMoveKind } from '@/components/library/shared/containerLedger'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

let wrapper: VueWrapper | null = null
beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 11, 11, 14, 0, 0))
})
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

const types = [
  { code: 'TOTE-B', name: '藍色周轉箱' },
  { code: 'PLT-P', name: '塑膠棧板' },
]
const partners = [
  { id: 'C1', name: '宏遠' },
  { id: 'S1', name: '永信' },
]
type Api = { scan: (c: string) => number | null; add: (c: string, n?: number) => number | null; post: () => ContainerMove[] | null; clear: () => void; kind: ContainerMoveKind }

function mountLedger(props: Record<string, unknown> = {}, initial: ContainerMove[] = []) {
  const moves = ref<ContainerMove[]>(initial)
  const partner = ref((props.partner as string | undefined) ?? 'C1')
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptContainerLedger, {
          sound: false,
          types,
          partners,
          operator: 'OP',
          ...props,
          partner: partner.value,
          'onUpdate:partner': (v: string) => (partner.value = v),
          modelValue: moves.value,
          'onUpdate:modelValue': (v: ContainerMove[]) => (moves.value = v),
          onPost: (ms: ContainerMove[]) => events.push(['post', ms.map((m) => `${m.kind}:${m.type}:${m.qty}`)]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptContainerLedger).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-container-ledger]')
  return { moves, partner, events, api, root }
}

describe('ChptContainerLedger', () => {
  it('counts scanned containers and sends them out', async () => {
    const { moves, events, api, root } = mountLedger()
    api.scan('tote-b')
    api.scan('TOTE-B')
    await root().find('[data-ledger-plus="PLT-P"]').trigger('click')
    await nextTick()
    expect(root().find('[data-ledger-qty="TOTE-B"]').text()).toBe('2')
    await root().find('[data-ledger-doc] input').setValue('DN-001')
    await root().find('[data-ledger-post]').trigger('click')
    expect(events).toEqual([['post', ['out:TOTE-B:2', 'out:PLT-P:1']]])
    expect(moves.value[0]).toMatchObject({ partner: 'C1', kind: 'out', qty: 2, doc: 'DN-001', by: 'OP', at: new Date(2026, 11, 11, 14).getTime() })
    await nextTick()
    expect(root().find('[data-ledger-qty="TOTE-B"]').text()).toBe('0')
    expect(root().find('[data-ledger-cell="C1:TOTE-B"]').text()).toBe('2')
    expect(root().find('[data-ledger-held="TOTE-B"]').text()).toContain('2')
  })

  it('blocks taking back more than the partner holds', async () => {
    const init = [{ id: 'm1', type: 'TOTE-B', partner: 'C1', kind: 'out' as const, qty: 3, at: 0 }]
    const { moves, events, api, root } = mountLedger({}, init)
    await root().find('[data-ledger-kind] [role="radio"]:nth-child(2)').trigger('click')
    expect(api.kind).toBe('in')
    api.add('TOTE-B', 4)
    await nextTick()
    expect(root().find('[data-ledger-held="TOTE-B"]').classes()).toContain('text-danger')
    expect(api.post()).toBeNull()
    expect(events).toEqual([['reject', 'over', 'TOTE-B']])
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('3')
    api.add('TOTE-B', -1)
    api.post()
    expect(moves.value[1]).toMatchObject({ kind: 'in', qty: 3 })
    await nextTick()
    expect(root().find('[data-ledger-row="C1"]').exists()).toBe(false)
  })

  it('allows an over-return when configured, and resets the draft when the partner changes', async () => {
    const { partner, events, api, root } = mountLedger({ allowOverReturn: true })
    api.add('PLT-P', 2)
    partner.value = 'S1'
    await nextTick()
    expect(root().find('[data-ledger-qty="PLT-P"]').text()).toBe('0')
    await root().find('[data-ledger-kind] [role="radio"]:nth-child(2)').trigger('click')
    api.add('PLT-P', 1)
    api.post()
    expect(events).toEqual([['post', ['in:PLT-P:1']]])
    await nextTick()
    expect(root().find('[data-ledger-cell="S1:PLT-P"]').text()).toBe('-1')
  })

  it('needs a partner and a known code', () => {
    const { events, api } = mountLedger({ partner: '' })
    expect(api.scan('TOTE-B')).toBeNull()
    wrapper!.unmount()
    const m = mountLedger()
    m.api.scan('NOPE')
    expect(events).toEqual([['reject', 'partner', 'TOTE-B']])
    expect(m.events).toEqual([['reject', 'unknown', 'NOPE']])
  })
})
