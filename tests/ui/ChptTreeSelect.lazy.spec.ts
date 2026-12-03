import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ChptTreeSelect from '@/components/library/ui/ChptTreeSelect.vue'
import type { TreeNode } from '@/components/library/ui/ChptTree.vue'

const ROOTS: TreeNode[] = [
  { key: 'fab-a', label: 'FAB-A' },
  { key: 'office', label: 'Office', isLeaf: true },
]

function deferredLoad() {
  const pending: { node: TreeNode; resolve: (v: TreeNode[]) => void; reject: (e: unknown) => void }[] = []
  const load = vi.fn((node: TreeNode) => new Promise<TreeNode[]>((resolve, reject) => pending.push({ node, resolve, reject })))
  return { load, pending }
}

let wrapper: ReturnType<typeof mount> | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountTs(props: Record<string, unknown> = {}) {
  const w = mount(ChptTreeSelect, {
    props: { data: ROOTS, label: '產線', ...props, 'onUpdate:modelValue': (v: unknown) => w.setProps({ modelValue: v }) },
    attachTo: document.body,
  })
  wrapper = w
  return w
}
type W = ReturnType<typeof mount>
const trigger = (w: W) => w.find(`#${w.find('label').attributes('for')}`)
const item = (w: W, label: string) => w.findAll('[role="treeitem"]').find((r) => r.find('.truncate').text() === label)!
const chevron = (w: W, label: string) => item(w, label).find('span[aria-hidden="true"]')

describe('ChptTreeSelect 懶載入', () => {
  it('展開時載入；關掉再打開不重新載入（結果留在 TreeSelect）；可選取載入回來的節點並顯示路徑', async () => {
    const { load, pending } = deferredLoad()
    const w = mountTs({ load, showPath: true })
    await trigger(w).trigger('click')
    await flushPromises()
    await chevron(w, 'FAB-A').trigger('click')
    expect(load).toHaveBeenCalledTimes(1)
    pending[0].resolve([{ key: 'smt', label: 'SMT', isLeaf: true }])
    await flushPromises()
    expect(w.emitted('load')![0][1]).toHaveLength(1)
    // 關掉再打開：已展開、子節點還在、不再呼叫 load
    await trigger(w).trigger('click')
    await trigger(w).trigger('click')
    await flushPromises()
    expect(load).toHaveBeenCalledTimes(1)
    expect(item(w, 'SMT')).toBeTruthy()
    await item(w, 'SMT').trigger('click')
    expect(w.props('modelValue')).toBe('smt')
    expect(trigger(w).text()).toContain('FAB-A / SMT')
  })

  it('面板關著時才回來的結果也會留著；載入失敗轉發 load-error', async () => {
    const { load, pending } = deferredLoad()
    const w = mountTs({ load })
    await trigger(w).trigger('click')
    await flushPromises()
    await chevron(w, 'FAB-A').trigger('click')
    await trigger(w).trigger('click') // 關掉（ChptTree 卸載）
    pending[0].resolve([{ key: 'smt', label: 'SMT', isLeaf: true }])
    await flushPromises()
    await trigger(w).trigger('click')
    await flushPromises()
    expect(load).toHaveBeenCalledTimes(1)
    expect(item(w, 'SMT')).toBeTruthy()
    wrapper!.unmount()

    const d = deferredLoad()
    const w2 = mountTs({ load: d.load })
    await trigger(w2).trigger('click')
    await flushPromises()
    await chevron(w2, 'FAB-A').trigger('click')
    d.pending[0].reject(new Error('timeout'))
    await flushPromises()
    expect(w2.emitted('load-error')![0][1]).toBeInstanceOf(Error)
    expect(w2.find('[data-load-error]').exists()).toBe(true)
  })

  it('cacheData：還沒載入的已選值也有文字（含路徑）；多選與 displayStrategy', async () => {
    const { load } = deferredLoad()
    const w = mountTs({
      load,
      showPath: true,
      modelValue: 'l1',
      cacheData: [{ key: 'fab-a', label: 'FAB-A', children: [{ key: 'l1', label: 'Line 1' }] }],
    })
    expect(trigger(w).text()).toContain('FAB-A / Line 1')
    expect(load).not.toHaveBeenCalled()
    // 沒給 cacheData：退回顯示 key
    await w.setProps({ cacheData: [], modelValue: 'x9' })
    expect(trigger(w).text()).toContain('x9')
    wrapper!.unmount()
    const m = mountTs({ load, multiple: true, modelValue: ['l1', 'l2'], cacheData: [{ key: 'l1', label: 'Line 1' }, { key: 'l2', label: 'Line 2' }] })
    expect(trigger(m).text()).toContain('Line 1')
    expect(trigger(m).text()).toContain('Line 2')
  })

  it('靜態資料與懶載入混用', async () => {
    const data: TreeNode[] = [
      { key: 'static', label: 'Static', children: [{ key: 's1', label: 'S1' }] },
      { key: 'lazy', label: 'Lazy' },
    ]
    const { load, pending } = deferredLoad()
    const w = mountTs({ data, load, defaultExpandAll: true })
    await trigger(w).trigger('click')
    await flushPromises()
    expect(item(w, 'S1')).toBeTruthy()
    await chevron(w, 'Lazy').trigger('click')
    pending[0].resolve([{ key: 'z1', label: 'Z1', isLeaf: true }])
    await flushPromises()
    expect(item(w, 'Z1')).toBeTruthy()
    expect(item(w, 'S1')).toBeTruthy()
  })
})
