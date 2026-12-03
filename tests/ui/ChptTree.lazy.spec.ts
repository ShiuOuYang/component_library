import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptTree, { type TreeNode } from '@/components/library/ui/ChptTree.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const ROOTS: TreeNode[] = [
  { key: 'fab-a', label: 'FAB-A' },
  { key: 'fab-b', label: 'FAB-B' },
  { key: 'office', label: 'Office', isLeaf: true },
]

/** 可以手動決定何時回應的 load */
function deferredLoad() {
  const pending: { node: TreeNode; resolve: (v: TreeNode[]) => void; reject: (e: unknown) => void }[] = []
  const load = vi.fn((node: TreeNode) => new Promise<TreeNode[]>((resolve, reject) => pending.push({ node, resolve, reject })))
  return { load, pending }
}

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
function mountTree(props: Record<string, unknown> = {}) {
  const tree = mount(ChptTree, {
    props: {
      data: ROOTS,
      ariaLabel: '廠區',
      ...props,
      'onUpdate:checked': (v: unknown) => tree.setProps({ checked: v }),
    },
    attachTo: document.body,
  })
  w = tree
  return tree
}
const item = (label: string) => w!.findAll('[role="treeitem"]').find((r) => r.text().includes(label))!
const labels = () => w!.findAll('[role="treeitem"]').map((r) => r.find('.truncate').text())
const chevron = (label: string) => item(label).find('span[aria-hidden="true"]')
const key = async (k: string) => {
  ;(document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
  await flushPromises()
}

describe('ChptTree 懶載入', () => {
  it('沒有 children 的節點可以展開；展開時呼叫 load，載入中轉圈與 aria-busy，回來後顯示子節點', async () => {
    const { load, pending } = deferredLoad()
    mountTree({ load })
    expect(item('FAB-A').attributes('aria-expanded')).toBe('false')
    expect(item('Office').attributes('aria-expanded')).toBeUndefined() // isLeaf
    await chevron('FAB-A').trigger('click')
    expect(load).toHaveBeenCalledTimes(1)
    expect(load.mock.calls[0][0].key).toBe('fab-a')
    expect(item('FAB-A').attributes('aria-busy')).toBe('true')
    expect(item('FAB-A').find('[data-loading]').exists()).toBe(true)
    pending[0].resolve([{ key: 'smt', label: 'SMT' }, { key: 'aoi', label: 'AOI', isLeaf: true }])
    await flushPromises()
    expect(item('FAB-A').attributes('aria-busy')).toBeUndefined()
    expect(labels()).toEqual(['FAB-A', 'SMT', 'AOI', 'FAB-B', 'Office'])
    expect(item('SMT').attributes('aria-level')).toBe('2')
    expect(w!.emitted('load')![0][1]).toHaveLength(2)
    // 收合再展開：用快取，不再呼叫
    await chevron('FAB-A').trigger('click')
    await chevron('FAB-A').trigger('click')
    expect(load).toHaveBeenCalledTimes(1)
    // 子節點也能再往下載
    await chevron('SMT').trigger('click')
    expect(load).toHaveBeenCalledTimes(2)
    pending[1].resolve([{ key: 'l1', label: 'Line 1' }])
    await flushPromises()
    expect(item('Line 1').attributes('aria-level')).toBe('3')
  })

  it('回傳空陣列變成葉節點；失敗顯示重試，不自動重打；重試、收合再展開、→ 都會重新載入', async () => {
    const { load, pending } = deferredLoad()
    mountTree({ load })
    await chevron('FAB-B').trigger('click')
    pending[0].resolve([])
    await flushPromises()
    expect(item('FAB-B').attributes('aria-expanded')).toBeUndefined()

    await chevron('FAB-A').trigger('click')
    pending[1].reject(new Error('timeout'))
    await flushPromises()
    expect(w!.emitted('load-error')![0][1]).toBeInstanceOf(Error)
    const err = item('FAB-A').find('[data-load-error]')
    expect(err.text()).toContain('載入失敗')
    expect(err.find('[data-retry]').attributes('aria-label')).toBe('重新載入 FAB-A')
    expect(load).toHaveBeenCalledTimes(2)
    // 重試鈕
    await err.find('[data-retry]').trigger('click')
    expect(load).toHaveBeenCalledTimes(3)
    expect(item('FAB-A').find('[data-load-error]').exists()).toBe(false)
    pending[2].reject(new Error('again'))
    await flushPromises()
    // 鍵盤 →（已展開、失敗）= 重試
    ;(item('FAB-A').element as HTMLElement).focus()
    await key('ArrowRight')
    expect(load).toHaveBeenCalledTimes(4)
    pending[3].reject(new Error('again'))
    await flushPromises()
    // 收合再展開 = 重試
    await chevron('FAB-A').trigger('click')
    await chevron('FAB-A').trigger('click')
    expect(load).toHaveBeenCalledTimes(5)
    pending[4].resolve([{ key: 'smt', label: 'SMT', isLeaf: true }])
    await flushPromises()
    expect(labels()).toContain('SMT')
    // → 已展開、有子節點：移到第一個子節點
    ;(item('FAB-A').element as HTMLElement).focus()
    await key('ArrowRight')
    expect(document.activeElement).toBe(item('SMT').element)
  })

  it('載入中按 → 不會跳到下一個兄弟節點；舊的回應晚到會被丟掉（reload）', async () => {
    const { load, pending } = deferredLoad()
    mountTree({ load, defaultExpandAll: true })
    expect(load).not.toHaveBeenCalled() // 預設全部展開只算已有子節點的
    ;(item('FAB-A').element as HTMLElement).focus()
    await key('ArrowRight') // 展開並開始載入
    await key('ArrowRight') // 還在載入：不動
    expect(document.activeElement).toBe(item('FAB-A').element)
    const api = w!.vm as unknown as { reload: (k: string) => void; getNode: (k: string) => TreeNode | null }
    api.reload('fab-a') // 展開中：重新載入
    expect(load).toHaveBeenCalledTimes(2)
    pending[0].resolve([{ key: 'old', label: 'Old' }])
    await flushPromises()
    expect(labels()).not.toContain('Old')
    expect(item('FAB-A').attributes('aria-busy')).toBe('true')
    pending[1].resolve([{ key: 'new', label: 'New', isLeaf: true }])
    await flushPromises()
    expect(labels()).toContain('New')
    expect(api.getNode('new')!.label).toBe('New')
    expect(api.getNode('nope')).toBeNull()
    // 收合狀態下 reload：只清掉快取，下次展開才載
    await chevron('FAB-A').trigger('click')
    api.reload('fab-a')
    expect(load).toHaveBeenCalledTimes(2)
    api.reload('office') // 不是懶載入節點：忽略
    await chevron('FAB-A').trigger('click')
    expect(load).toHaveBeenCalledTimes(3)
  })

  it('受控 expanded 與 * 也會觸發載入；已勾選的父節點載入後子節點跟著勾', async () => {
    const { load, pending } = deferredLoad()
    mountTree({ load, checkable: true, selectable: false, checked: ['fab-a'], expanded: ['fab-a'] })
    expect(load).toHaveBeenCalledTimes(1)
    expect(item('FAB-A').attributes('aria-checked')).toBe('true')
    pending[0].resolve([{ key: 'smt', label: 'SMT', isLeaf: true }, { key: 'aoi', label: 'AOI', isLeaf: true }, { key: 'lock', label: 'Lock', isLeaf: true, disabled: true }])
    await flushPromises()
    expect(w!.props('checked')).toEqual(['fab-a', 'smt', 'aoi'])
    expect(item('SMT').attributes('aria-checked')).toBe('true')
    // 取消一個子節點：父節點變半選
    await item('AOI').trigger('click')
    expect(item('FAB-A').attributes('aria-checked')).toBe('mixed')
    // 沒勾的父節點載入後不動 checked
    await w!.setProps({ expanded: undefined })
    ;(item('FAB-B').element as HTMLElement).focus()
    await key('*')
    expect(load).toHaveBeenCalledTimes(2)
    pending[1].resolve([{ key: 'b1', label: 'Bonding', isLeaf: true }])
    await flushPromises()
    expect(w!.props('checked')).toEqual(['smt'])
    expect(w!.emitted('update:checked')).toHaveLength(2)
  })

  it('篩選只看已載入的節點；卸載後晚到的回應不處理；英文', async () => {
    const { load, pending } = deferredLoad()
    mountTree({ load })
    await chevron('FAB-A').trigger('click')
    pending[0].resolve([{ key: 'smt', label: 'SMT', isLeaf: true }])
    await flushPromises()
    await w!.setProps({ filterText: 'smt' })
    expect(labels()).toEqual(['FAB-A', 'SMT'])
    expect(load).toHaveBeenCalledTimes(1)
    await w!.setProps({ filterText: '' })
    await chevron('FAB-B').trigger('click')
    w!.unmount()
    w = null
    pending[1].reject(new Error('late'))
    await flushPromises()

    const { load: load2, pending: p2 } = deferredLoad()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(ChptTree, { data: ROOTS, load: load2, expanded: ['fab-a'] }) }) })
    await nextTick()
    p2[0].reject(new Error('x'))
    await flushPromises()
    expect(w.find('[data-load-error]').text()).toContain('Failed to load')
    expect(w.find('[data-retry]').attributes('aria-label')).toBe('Reload FAB-A')
  })
})
