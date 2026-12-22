import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import CorrelationMatrix from '@/components/library/charts/CorrelationMatrix.vue'
import ScatterChart from '@/components/library/charts/ScatterChart.vue'
import { correlationMatrix, correlationPairs } from '@/components/library'

let seed = 7
const noise = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
const data = Array.from({ length: 30 }, (_, i) => ({ a: i, b: i + noise() * 20, c: 100 - i * 3, d: noise() }))
const fields = ['a', 'b', 'c', 'd'].map((key) => ({ key, label: key.toUpperCase() }))

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(CorrelationMatrix, { props: { data, fields, ...props }, attachTo: document.body }))
const pairs = () => w!.findAll('[data-pair]').map((b) => b.attributes('data-pair'))
const cell = (i: number, j: number) => w!.findAll('td[role="gridcell"]')[i * 4 + j]
const key = (k: string) => w!.find('table').trigger('keydown', { key: k })

describe('CorrelationMatrix 聚焦與排行', () => {
  it('correlationPairs：依 |r| 排序、每對一次、focus、alpha', () => {
    const m = correlationMatrix(data, ['a', 'b', 'c', 'd'])
    const all = correlationPairs(m)
    expect(all).toHaveLength(6)
    expect([all[0].i, all[0].j]).toEqual([2, 0])
    expect(all[0].r).toBeCloseTo(-1)
    const abs = all.map((p) => Math.abs(p.r))
    expect(abs).toEqual([...abs].sort((x, y) => y - x))
    expect(correlationPairs(m, { focus: 1 }).every((p) => p.i === 1 && p.j !== 1)).toBe(true)
    expect(correlationPairs(m, { focus: 3, alpha: 0.0001 })).toEqual([])
    expect(correlationPairs([])).toEqual([])
  })

  it('預設不顯示排行；點參數名稱聚焦、再點取消；無關的格子淡化', async () => {
    mountIt()
    expect(w!.find('[data-ranking]').exists()).toBe(false)
    const before = cell(0, 2).attributes('style')
    await w!.find('[data-focus-row="b"]').trigger('click')
    expect(w!.emitted('update:focusField')!.at(-1)).toEqual(['b'])
    expect(w!.find('[data-ranking-title]').text()).toBe('與「B」最相關')
    expect(pairs().slice().sort()).toEqual(['b|a', 'b|c'])
    expect(cell(0, 2).attributes('style')).not.toBe(before)
    expect(w!.find('[data-focus-col="b"]').attributes('aria-pressed')).toBe('true')
    await w!.find('[data-focus-col="b"]').trigger('click')
    expect(w!.emitted('update:focusField')!.at(-1)).toEqual([null])
    expect(cell(0, 2).attributes('style')).toBe(before)
  })

  it('點排行的一對畫散佈圖；下三角時選看得到的那一格', async () => {
    mountIt({ focusField: 'a', triangle: 'lower' })
    await w!.find('[data-pair="a|c"]').trigger('click')
    expect(w!.emitted('cell-click')!.at(-1)![0]).toMatchObject({ x: 'a', y: 'c' })
    expect(cell(2, 0).attributes('aria-selected')).toBe('true')
    expect(w!.find('[data-pair="a|c"]').attributes('aria-pressed')).toBe('true')
    expect(w!.findComponent(ScatterChart).exists()).toBe(true)
  })

  it('鍵盤：對角線 Enter 聚焦；Esc 先關散佈圖、再取消聚焦', async () => {
    mountIt()
    await key('Enter')
    expect(w!.emitted('update:focusField')!.at(-1)).toEqual(['a'])
    await key('ArrowRight')
    await key('Enter')
    expect(w!.findComponent(ScatterChart).exists()).toBe(true)
    await key('Escape')
    expect(w!.findComponent(ScatterChart).exists()).toBe(false)
    expect(w!.find('[data-clear-focus]').exists()).toBe(true)
    await key('Escape')
    expect(w!.emitted('update:focusField')!.at(-1)).toEqual([null])
  })

  it('showRanking、rankingCount；沒有顯著相關；key 不存在時不套用', async () => {
    mountIt({ showRanking: true, rankingCount: 2 })
    expect(w!.find('[data-ranking-title]').text()).toBe('相關性最強的配對')
    expect(pairs()).toHaveLength(2)
    expect(w!.find('[data-pair="c|a"]').text()).toContain('C × A')
    await w!.setProps({ focusField: 'zzz' })
    expect(w!.find('[data-ranking-title]').text()).toBe('相關性最強的配對')
    await w!.setProps({ focusField: 'd', alpha: 0.0001 })
    expect(w!.find('[data-ranking-empty]').text()).toBe('沒有顯著相關的參數（p < 0.0001）')
  })
})
