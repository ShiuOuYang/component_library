import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import DendrogramChart from '@/components/library/charts/DendrogramChart.vue'
import type { DendrogramLeaf } from '@/components/library'

/** 兩堆：a、b、c 在 0 附近，x、y 在 10 附近（不標準化，距離好算） */
const DATA = [
  { m: 'a', t: 0, p: 0 },
  { m: 'b', t: 1, p: 0 },
  { m: 'c', t: 0, p: 1.5 },
  { m: 'x', t: 10, p: 10 },
  { m: 'y', t: 11, p: 10 },
]
const BASE = { data: DATA, labelField: 'm', fields: ['t', 'p'], standardize: false, clusters: 2, width: 640 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(DendrogramChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const plot = () => w!.find('[data-plot]')
const tip = () => w!.find('[data-tooltip]')
const leaf = (k: string) => w!.find(`[data-leaf="${k}"]`)
const key = (k: string, extra: Record<string, unknown> = {}) => plot().trigger('keydown', { key: k, ...extra })
const last = <T>(name: string) => {
  const list = w!.emitted(name) ?? []
  return list[list.length - 1]?.[0] as T
}

describe('DendrogramChart', () => {
  it('每個項目一列、每次合併一條樹枝；切成兩群並上色；送出 clusters-change；附資料表', () => {
    mountIt({ title: '機台分群' })
    expect(w!.findAll('[data-leaf]')).toHaveLength(5)
    expect(w!.findAll('[data-node]')).toHaveLength(4)
    expect(w!.find('[data-cluster-count]').text()).toContain('2 群')
    expect(leaf('a').attributes('data-cluster')).toBe(leaf('b').attributes('data-cluster'))
    expect(leaf('a').attributes('data-cluster')).not.toBe(leaf('x').attributes('data-cluster'))
    const groups = last<string[][]>('clusters-change').map((g) => [...g].sort())
    expect(groups).toContainEqual(['a', 'b', 'c'])
    expect(groups).toContainEqual(['x', 'y'])
    expect(w!.find('[data-cut-line]').exists()).toBe(true)
    expect(w!.findAll('table tbody tr')).toHaveLength(5)
    expect(plot().attributes('aria-label')).toContain('機台分群：5 個項目分成 2 群')
  })

  it('− ＋ 調整群數；到 1 群時「−」停用', async () => {
    mountIt()
    await w!.find('[data-clusters-inc]').trigger('click')
    expect(typeof last<number>('update:cutHeight')).toBe('number')
    expect(w!.find('[data-cluster-count]').text()).toContain('3 群')
    await w!.find('[data-clusters-dec]').trigger('click')
    await w!.find('[data-clusters-dec]').trigger('click')
    expect(w!.find('[data-cluster-count]').text()).toContain('1 群')
    expect(w!.find('[data-clusters-dec]').attributes('disabled')).toBeDefined()
    expect(w!.find('p[aria-live]').text()).toContain('1 群')
  })

  it('滑過一列：所屬群、最相近的項目與原始數值；滑過樹枝：成員與合併距離，其他淡化', async () => {
    mountIt({ fieldLabels: { t: '溫度' } })
    await leaf('a').find('[data-leaf-hit]').trigger('mouseenter')
    expect(tip().text()).toContain('最相近：b（距離 1）')
    expect(tip().text()).toContain('溫度')
    expect(last<DendrogramLeaf>('leaf-hover').key).toBe('a')
    await w!.find('[data-node="n0"] .dg-branch-hit').trigger('mouseenter')
    expect(tip().text()).toContain('2 個項目')
    expect(tip().text()).toContain('合併距離 1')
    expect(w!.find('[data-node="n0"]').attributes('data-highlighted')).toBe('')
    expect(leaf('x').attributes('style')).toContain('opacity: 0.4')
  })

  it('鍵盤：↓ 逐項、Enter 選取；選取後到樹根的路徑加粗；清除按鈕與 Esc', async () => {
    mountIt()
    await key('ArrowDown')
    const first = w!.findAll('[data-leaf]')[0].attributes('data-leaf')
    expect(w!.find('p[aria-live]').text()).toContain(`${first}，第`)
    await key('Enter')
    expect(last<string>('update:selected')).toBe(first)
    await w!.setProps({ selected: 'a' })
    expect(w!.find('[data-selected-text]').text()).toContain('已選 a：第')
    const thick = w!.findAll('[data-node] path[stroke-width="2.5"]')
    expect(thick.length).toBeGreaterThanOrEqual(2)
    await w!.find('[data-clear-selection]').trigger('click')
    expect(last<string | null>('update:selected')).toBeNull()
    await key('Escape')
    await key('Escape')
    expect(last<string | null>('update:selected')).toBeNull()
  })

  it('點距離軸設定切線、← → 移動、＋ 鍵增加群數；受控的 cutHeight', async () => {
    mountIt()
    const axis = w!.find('[data-cut-axis]').element
    axis.dispatchEvent(new MouseEvent('pointerdown', { clientX: 620, clientY: 10, button: 0, bubbles: true }))
    window.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }))
    await nextTick()
    const cut = last<number>('update:cutHeight')
    expect(w!.find('[data-cluster-count]').text()).toContain('1 群')
    await key('ArrowLeft')
    expect(last<number>('update:cutHeight')).toBeLessThan(cut)
    await key('+')
    await w!.setProps({ cutHeight: 0.5 })
    expect(w!.find('[data-cluster-count]').text()).toContain('5 群')
  })

  it('沒給 fields 時用第一列的數值欄位；沒有資料時顯示提示', async () => {
    mountIt({ fields: [] })
    expect(w!.findAll('[data-leaf]')).toHaveLength(5)
    await w!.setProps({ data: [] })
    expect(w!.text()).toContain('沒有資料')
  })
})
