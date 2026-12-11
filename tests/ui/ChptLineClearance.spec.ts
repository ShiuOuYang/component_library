import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptLineClearance from '@/components/library/ui/ChptLineClearance.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { ClearanceArea, ClearanceConfirm, ClearanceEntry, ClearanceFinding } from '@/components/library/shared/lineClearance'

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

const areas: ClearanceArea[] = [
  { id: 'rack', name: '料架', hint: '上一張工單的料盤' },
  { id: 'bench', name: '工作台' },
]
type Api = {
  scan: (c: string) => ClearanceFinding | null
  confirm: (a: string) => ClearanceConfirm | null
  remove: (id: string) => ClearanceFinding | null
  selectArea: (a: string | null) => void
}

function mountLc(props: Record<string, unknown> = {}, initial: ClearanceEntry[] = []) {
  const entries = ref<ClearanceEntry[]>(initial)
  const events: unknown[][] = []
  wrapper = mount(
    {
      render: () =>
        h(ChptLineClearance, {
          sound: false,
          areas,
          operator: 'OP',
          ...props,
          modelValue: entries.value,
          'onUpdate:modelValue': (v: ClearanceEntry[]) => (entries.value = v),
          onConfirm: (e: ClearanceConfirm) => events.push(['confirm', e.area]),
          onFound: (e: ClearanceFinding) => events.push(['found', e.code, e.area]),
          onRemoved: (e: ClearanceFinding) => events.push(['removed', e.code]),
          onCleared: () => events.push(['cleared']),
        }),
    },
    { attachTo: document.body },
  )
  const api = wrapper.findComponent(ChptLineClearance).vm as unknown as Api
  const root = () => wrapper!.find('[data-chpt-line-clearance]')
  const status = (a: string) => root().find(`[data-clearance-area="${a}"]`).attributes('data-status')
  return { entries, events, api, root, status }
}

describe('ChptLineClearance', () => {
  it('confirms every area and emits cleared once', async () => {
    const { entries, events, root, status } = mountLc()
    expect(root().find('[data-clearance-progress]').text()).toBe('0 / 2 區確認清空')
    await root().find('[data-clearance-confirm="rack"]').trigger('click')
    expect(status('rack')).toBe('clear')
    expect(root().find('[data-clearance-area="rack"]').text()).toContain('09:00 由 OP 確認')
    await root().find('[data-clearance-confirm="bench"]').trigger('click')
    expect(root().attributes('data-done')).toBe('true')
    expect(root().find('[data-clearance-banner]').text()).toContain('清線完成')
    expect(entries.value).toHaveLength(2)
    expect(entries.value[0]).toMatchObject({ type: 'confirm', area: 'rack', at: T0, by: 'OP' })
    expect(events).toEqual([['confirm', 'rack'], ['confirm', 'bench'], ['cleared']])
  })

  it('records a leftover in the selected area and blocks its confirmation until removed', async () => {
    const { entries, events, api, root, status } = mountLc()
    await root().find('[data-clearance-select="bench"]').trigger('click')
    expect(root().find('[data-clearance-panel]').text()).toContain('正在檢查 工作台')
    api.scan('REEL-0042')
    await nextTick()
    expect(status('bench')).toBe('leftover')
    expect(root().find('[data-clearance-confirm="bench"]').attributes('disabled')).toBeDefined()
    expect(root().find('[data-clearance-banner]').text()).toContain('還有 1 件殘留沒移除')
    await vi.advanceTimersByTimeAsync(200)
    expect(assertive()).toContain('工作台 找到殘留：REEL-0042')
    expect(api.confirm('bench')).toBeNull()
    const id = entries.value[0]!.id
    await root().find(`[data-clearance-remove="${id}"]`).trigger('click')
    expect(root().find('[data-clearance-finding="REEL-0042"]').attributes('data-removed')).toBe('true')
    expect(status('bench')).toBe('pending')
    expect(api.confirm('bench')).not.toBeNull()
    expect(events).toEqual([['found', 'REEL-0042', 'bench'], ['removed', 'REEL-0042'], ['confirm', 'bench']])
  })

  it('invalidates a confirmed area when a leftover is scanned there later', async () => {
    const { api, status } = mountLc()
    api.confirm('rack')
    vi.setSystemTime(T0 + 60_000)
    api.selectArea('rack')
    api.scan('LBL-9')
    await nextTick()
    expect(status('rack')).toBe('leftover')
  })

  it('ignores codes that belong to the new order and keeps unassigned leftovers open', async () => {
    const { entries, api, root } = mountLc({ belongs: (c: string) => c.startsWith('NEW') })
    expect(api.scan('NEW-1')).toBeNull()
    await nextTick()
    expect(root().find('[data-clearance-message]').text()).toContain('屬於新工單')
    api.scan('OLD-1')
    api.confirm('rack')
    api.confirm('bench')
    await nextTick()
    expect(entries.value[0]).toMatchObject({ code: 'OLD-1', area: null })
    expect(root().attributes('data-done')).toBe('false')
    expect(root().find('[data-clearance-finding="OLD-1"]').text()).toContain('未指定區域')
  })

  it('scans from the scanner listener', async () => {
    const { entries } = mountLc()
    for (const ch of 'TRAY-7') document.dispatchEvent(new KeyboardEvent('keydown', { key: ch }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
    await nextTick()
    expect(entries.value[0]).toMatchObject({ type: 'found', code: 'TRAY-7' })
  })

  it('does nothing when disabled', () => {
    const { entries, api } = mountLc({ disabled: true })
    expect(api.scan('X-1')).toBeNull()
    expect(api.confirm('rack')).toBeNull()
    expect(entries.value).toHaveLength(0)
  })
})
