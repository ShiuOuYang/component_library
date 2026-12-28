import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptSwimlane from '@/components/library/ui/ChptSwimlane.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { SwimEdge, SwimLane, SwimNode } from '@/components/library/shared/swimlane'

const exportChart = vi.fn(async () => new Blob(['png'], { type: 'image/png' }))
const downloadBlob = vi.fn()
vi.mock('@/components/library/charts/utils/chartExport', () => ({ exportChart: (...a: unknown[]) => exportChart(...(a as [])) }))
vi.mock('@/components/library/shared/download', () => ({ downloadBlob: (...a: unknown[]) => downloadBlob(...(a as [])) }))

const LANES: SwimLane[] = [
  { id: 'line', label: '產線' },
  { id: 'qa', label: '品保' },
  { id: 'eng', label: '工程部門很長的名稱需要換行顯示' },
]
const NODES: SwimNode[] = [
  { id: 's', lane: 'line', type: 'start', label: '發現不良' },
  { id: 'c', lane: 'qa', label: '確認不良現象與數量並且記錄在異常單上的欄位', owner: 'QE', minutes: 20 },
  { id: 'd', lane: 'qa', type: 'decision', label: '影響出貨？', minutes: 5 },
  { id: 'n', lane: 'line', label: '通知', minutes: 90, description: '24 小時內回覆' },
  { id: 'r', lane: 'eng', type: 'document', label: '報告', owner: 'PE', minutes: 60 },
  { id: 'e', lane: 'qa', type: 'end', label: '結案' },
]
const EDGES: SwimEdge[] = [
  { from: 's', to: 'c' },
  { from: 'c', to: 'd' },
  { from: 'd', to: 'r', label: '否' },
  { from: 'd', to: 'n', label: '是' },
  { from: 'n', to: 'r' },
  { from: 'r', to: 'e' },
  { from: 'r', to: 'c' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const comp = () => h(ChptSwimlane, { lanes: LANES, nodes: NODES, edges: EDGES, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return () => wrapper!.findComponent(ChptSwimlane)
}
const node = (id: string) => wrapper!.find(`[data-node="${id}"]`)

describe('ChptSwimlane', () => {
  it('泳道、節點形狀、時間與連線', () => {
    mountIt({ title: 'NCR' })
    expect(wrapper!.findAll('[data-lane]')).toHaveLength(3)
    expect(wrapper!.findAll('[data-node]').map((n) => n.attributes('data-type'))).toEqual(['start', 'step', 'decision', 'step', 'document', 'end'])
    expect(node('c').attributes('aria-label')).toBe('確認不良現象與數量並且記錄在異常單上的欄位（步驟，品保），QE，20 分')
    // 長標籤換行並截斷
    expect(node('c').findAll('tspan').length).toBe(2)
    expect(node('c').text()).toContain('…')
    expect(node('c').text()).toContain('QE · 20 分')
    expect(wrapper!.find('[data-lane="eng"]').findAll('tspan').length).toBe(3)
    expect(wrapper!.find('[data-total]').text()).toBe('2 小時 55 分')
    expect(wrapper!.find('[data-longest]').text()).toBe('2 小時 55 分')
    expect(wrapper!.find('[data-lane="line"] [data-lane-total]').text()).toBe('1 小時 30 分')
    expect(wrapper!.find('[data-edge="r-c"]').attributes('data-back')).toBe('true')
    expect(wrapper!.find('[data-edge="r-c"]').text()).toBe('退回')
    expect(wrapper!.find('[data-edge="d-n"]').text()).toBe('是')
    expect(wrapper!.find('[data-edge="d-r"] path').attributes('d')).not.toBe(wrapper!.find('[data-edge="d-n"] path').attributes('d'))
    // 只有一個節點在 tab 順序裡
    expect(wrapper!.findAll('[data-node][tabindex="0"]')).toHaveLength(1)
  })

  it('選取：點擊與 Enter；詳細內容與相連的線高亮', async () => {
    const inner = mountIt()
    await node('n').trigger('click')
    expect(inner().emitted('update:selected')![0]).toEqual(['n'])
    expect((inner().emitted('select')![0][0] as SwimNode).id).toBe('n')
    expect(node('n').attributes('aria-pressed')).toBe('true')
    const detail = wrapper!.find('[data-detail]')
    expect(detail.text()).toContain('步驟 · 產線 · 1 小時 30 分')
    expect(detail.text()).toContain('24 小時內回覆')
    expect(detail.text()).toContain('下一步：報告')
    expect(wrapper!.find('[data-edge="n-r"] path').attributes('stroke')).toBe('rgb(var(--t-accent))')
    expect(wrapper!.find('[data-edge="s-c"] path').attributes('stroke')).toBe('rgb(var(--t-content-tertiary))')
    await node('s').trigger('keydown', { key: 'Enter' })
    expect(inner().emitted('update:selected')![1]).toEqual(['s']) // 焦點在哪個節點就選哪個
  })

  it('方向鍵沿著流程與泳道移動', async () => {
    mountIt()
    ;(node('s').element as unknown as HTMLElement).focus()
    const press = async (key: string) => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      await nextTick()
      return document.activeElement?.getAttribute('data-node')
    }
    expect(await press('ArrowRight')).toBe('c') // s → c
    expect(await press('ArrowRight')).toBe('d')
    expect(await press('ArrowRight')).toBe('r') // 第一條分支
    expect(await press('ArrowLeft')).toBe('d') // 第一個前一步
    expect(await press('ArrowUp')).toBe('n') // 上一條泳道最近的
    expect(await press('ArrowUp')).toBe('n') // 沒有更上面的泳道：不動
    expect(await press('ArrowDown')).toBe('d')
    expect(await press('ArrowDown')).toBe('r')
    expect(await press('End')).toBe('e')
    expect(await press('ArrowRight')).toBe('e')
    expect(await press('Home')).toBe('s')
    expect(await press('ArrowLeft')).toBe('s')
    await press(' ')
    expect(node('s').attributes('aria-pressed')).toBe('true')
    expect(await press('a')).toBe('s')
  })

  it('標示最長路徑；受控 props', async () => {
    const inner = mountIt()
    expect(wrapper!.findAll('[data-longest="true"]').map((n) => n.attributes('data-node'))).toEqual(['s', 'c', 'd', 'n', 'r', 'e'])
    await wrapper!.find('[data-toggle-longest]').trigger('click')
    expect(inner().emitted('update:highlightLongest')![0]).toEqual([true])
    expect(wrapper!.find('[data-toggle-longest]').attributes('aria-pressed')).toBe('true')
    expect(node('n').attributes('aria-label')).toContain('在最長路徑上')
    expect(wrapper!.find('[data-edge="d-n"] path').attributes('stroke')).toBe('rgb(var(--t-accent))')
    wrapper!.unmount()
    mountIt({ selected: 'r', highlightLongest: false, exportable: false })
    expect(node('r').attributes('aria-pressed')).toBe('true')
    expect(node('r').attributes('tabindex')).toBe('0')
    expect(wrapper!.find('[data-export]').exists()).toBe(false)
  })

  it('匯出 PNG 與 expose', async () => {
    const inner = mountIt({ exportName: 'ncr' })
    await wrapper!.find('[data-export]').trigger('click')
    await vi.waitFor(() => expect(downloadBlob).toHaveBeenCalled())
    expect(downloadBlob.mock.calls[0][1]).toBe('ncr.png')
    const api = inner().vm as unknown as { layout: () => { cols: number }; longestPath: () => { minutes: number }; focusNode: (id: string) => void }
    expect(api.layout().cols).toBe(6)
    expect(api.longestPath().minutes).toBe(175)
    api.focusNode('e')
    await nextTick()
    expect(document.activeElement?.getAttribute('data-node')).toBe('e')
  })

  it('沒有節點；同泳道跨過、英文', async () => {
    mountIt({ nodes: [] })
    expect(wrapper!.text()).toContain('沒有流程步驟')
    const inner = (wrapper!.findComponent(ChptSwimlane).vm as unknown as { exportPng: () => Promise<unknown> })
    expect(await inner.exportPng()).toBeNull()
    wrapper!.unmount()
    const nodes: SwimNode[] = [
      { id: 'a', lane: 'line', label: 'A' },
      { id: 'b', lane: 'qa', label: 'B', col: 0 },
      { id: 'u', lane: 'qa', label: 'U', col: 0 },
      { id: 'm', lane: 'line', label: 'M', col: 1 },
      { id: 'z', lane: 'line', label: 'Z', col: 2 },
    ]
    mountIt({ nodes, edges: [{ from: 'b', to: 'a' }, { from: 'a', to: 'm' }, { from: 'a', to: 'z' }] }, enUS)
    // b、u 都指定第 0 欄、同泳道 → u 被推開；b → a 同一欄以外的連線
    expect(wrapper!.find('[data-edge="a-z"] path').attributes('d')).toContain('V')
    expect(node('a').attributes('aria-label')).toBe('A (Step, 產線)')
    expect(wrapper!.find('[data-summary]').text()).toContain('Total work time')
  })
})
