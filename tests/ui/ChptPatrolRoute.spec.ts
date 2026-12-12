import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptPatrolRoute from '@/components/library/ui/ChptPatrolRoute.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { PatrolCheckpoint, PatrolHit, PatrolResult } from '@/components/library/shared/patrolRoute'

const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''
const M = 60_000
const START = new Date(2026, 11, 12, 22, 0).getTime()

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

const points: PatrolCheckpoint[] = [
  { id: 'CP1', name: '大門', hint: '鐵門上鎖' },
  { id: 'CP2', name: '倉庫', area: 'B 棟' },
  { id: 'CP3', name: '配電室' },
]
type Api = { scan: (c: string) => PatrolCheckpoint | null; record: (ok: boolean, note?: string) => PatrolHit | null; cancel: () => void; undo: () => PatrolHit | null; finish: () => PatrolResult | null }

function mountIt(props: Record<string, unknown> = {}) {
  const hits = ref<PatrolHit[]>([])
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptPatrolRoute, {
          sound: false,
          points,
          operator: 'G07',
          ...props,
          modelValue: hits.value,
          'onUpdate:modelValue': (v: PatrolHit[]) => (hits.value = v),
          onHit: (x: PatrolHit) => events.push(['hit', x.checkpoint, x.ok, x.remark ?? '']),
          onUndo: (x: PatrolHit) => events.push(['undo', x.checkpoint]),
          onReject: (k: string, c: string) => events.push(['reject', k, c]),
          onComplete: (xs: PatrolHit[]) => events.push(['complete', xs.length]),
          onFinish: (r: PatrolResult) => events.push(['finish', r.missing.map((m) => m.id), r.abnormal.length, r.minutes]),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptPatrolRoute).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-patrol-route]')
  return { hits, events, api, root }
}

describe('ChptPatrolRoute', () => {
  it('walks the route in order, recording OK and issues', async () => {
    const { hits, events, api, root } = mountIt()
    expect(root().find('[data-patrol-message]').text()).toContain('請前往 大門 掃描')
    api.scan('cp1')
    await nextTick()
    expect(root().attributes('data-phase')).toBe('confirm')
    expect(root().find('[data-patrol-hint]').text()).toBe('鐵門上鎖')
    await root().find('[data-patrol-ok]').trigger('click')
    vi.setSystemTime(START + 6 * M)
    api.scan('CP2')
    await nextTick()
    await root().find('[data-patrol-abnormal]').trigger('click')
    await root().find('[data-patrol-remark] input').setValue('側門未關')
    await root().find('[data-patrol-abnormal-submit]').trigger('click')
    vi.setSystemTime(START + 15 * M)
    api.scan('CP3')
    api.record(true)
    await nextTick()
    expect(hits.value[1]).toMatchObject({ checkpoint: 'CP2', ok: false, remark: '側門未關', by: 'G07', at: START + 6 * M })
    expect(root().find('[data-patrol-point="CP2"]').attributes('data-state')).toBe('abnormal')
    expect(root().find('[data-patrol-remark-of="CP2"]').text()).toBe('側門未關')
    expect(root().find('[data-patrol-time="CP3"]').text()).toBe('22:15')
    expect(root().attributes('data-complete')).toBe('true')
    await root().find('[data-patrol-finish]').trigger('click')
    expect(events).toEqual([
      ['hit', 'CP1', true, ''],
      ['hit', 'CP2', false, '側門未關'],
      ['hit', 'CP3', true, ''],
      ['complete', 3],
      ['finish', [], 1, 15],
    ])
  })

  it('needs a remark before recording an issue', async () => {
    const { events, api, root } = mountIt()
    api.scan('CP1')
    expect(api.record(false)).toBeNull()
    await nextTick()
    expect(root().find('[data-patrol-remark]').exists()).toBe(true)
    expect(root().find('[data-patrol-abnormal-submit]').attributes('disabled')).toBeDefined()
    api.record(false, '有異味')
    expect(events).toEqual([['hit', 'CP1', false, '有異味']])
  })

  it('rejects unknown, repeated and out-of-order checkpoints', async () => {
    const { events, api } = mountIt()
    api.scan('ZZ')
    api.scan('CP2')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('順序不對：請先到 大門，再到 倉庫')
    api.scan('CP1')
    api.record(true)
    api.scan('cp1')
    expect(events).toEqual([
      ['reject', 'unknown', 'ZZ'],
      ['reject', 'outOfOrder', 'CP2'],
      ['hit', 'CP1', true, ''],
      ['reject', 'duplicate', 'cp1'],
    ])
  })

  it('marks skipped points when order is free, undoes and ends early', async () => {
    const { events, api, root } = mountIt({ ordered: false })
    api.scan('CP3')
    api.record(true)
    await nextTick()
    expect(root().find('[data-patrol-point="CP1"]').attributes('data-state')).toBe('skipped')
    expect(root().find('[data-patrol-skipped-count]').text()).toBe('漏掃 2')
    expect(root().find('[data-patrol-finish]').text()).toContain('提前結束')
    api.scan('CP1')
    api.cancel()
    await nextTick()
    expect(root().attributes('data-phase')).toBe('scan')
    api.finish()
    await root().find('[data-patrol-undo]').trigger('click')
    expect(events).toEqual([
      ['hit', 'CP3', true, ''],
      ['finish', ['CP1', 'CP2'], 0, 0],
      ['undo', 'CP3'],
    ])
  })

  it('does nothing when disabled', async () => {
    const { events, api, root } = mountIt({ disabled: true })
    expect(api.scan('CP1')).toBeNull()
    expect(api.finish()).toBeNull()
    await nextTick()
    expect(root().find('[data-patrol-manual]').exists()).toBe(false)
    expect(events).toEqual([])
  })
})
