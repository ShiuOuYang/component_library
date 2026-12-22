import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import MultiVariChart from '@/components/library/charts/MultiVariChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { MultiVariComparison, MultiVariData, MVPosition } from '@/components/library/charts/utils/multiVari'

const rows: Record<string, unknown>[] = []
for (const day of ['D1', 'D2'])
  for (const machine of ['M1', 'M2'])
    for (const cavity of ['C1', 'C2'])
      for (const k of [0, 1]) rows.push({ day, machine, cavity, v: (day === 'D2' ? 1 : 0) + (machine === 'M2' ? 2 : 0) + (cavity === 'C2' ? 4 : 0) + k * 0.5 })

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
function mountIt(props: Record<string, unknown> = {}, wrap?: (n: ReturnType<typeof h>) => ReturnType<typeof h>) {
  const emitted: Record<string, unknown[]> = {}
  const node = () =>
    h(MultiVariChart, {
      data: rows,
      value: 'v',
      factors: ['day', 'machine', 'cavity'],
      factorLabels: { day: '日期', machine: '機台', cavity: '模穴' },
      width: 700,
      ...props,
      onPositionClick: (p: MVPosition) => (emitted.click ??= []).push(p),
    })
  const w = mount({ render: () => (wrap ? wrap(node()) : node()) }, { attachTo: document.body })
  mounted.push(w)
  return { w, emitted, vm: () => w.findComponent(MultiVariChart).vm as unknown as { result: () => MultiVariData } }
}

describe('MultiVariChart', () => {
  it('主要變異來源、來源占比、圖例、位置與點、隱藏表', () => {
    const { w, vm } = mountIt({ title: '長度', unit: 'mm' })
    expect(w.find('h3').text()).toBe('長度')
    expect(w.find('[data-dominant]').text()).toBe('主要變異來源：模穴（75.3%）')
    expect(w.findAll('[data-source]').map((s) => s.attributes('data-source'))).toEqual(['day', 'machine', 'cavity', 'within'])
    expect(w.find('[data-source="cavity"]').classes()).toContain('border-accent')
    expect(w.find('[data-source="within"]').text()).toContain('組內（重複量測）')
    expect(w.findAll('[data-inner]').map((b) => b.text())).toEqual(['C1', 'C2'])
    expect(w.findAll('[data-pos]').map((p) => p.attributes('data-pos'))).toEqual(['D1/M1', 'D1/M2', 'D2/M1', 'D2/M2'])
    expect(w.findAll('[data-inner-mean]')).toHaveLength(8)
    expect(w.findAll('[data-pos-mean]')).toHaveLength(4)
    expect(w.findAll('[data-panel-mean]')).toHaveLength(2)
    expect(w.findAll('[data-pos] circle[r="2"]')).toHaveLength(16)
    expect(w.findAll('tbody tr')).toHaveLength(8)
    expect(w.find('tbody tr').text()).toBe('D1M1C120.250.5')
    expect(w.find('svg').attributes('aria-label')).toBe('長度：4 個位置，主要變異來源為模穴；← → 切換位置；Enter 選取位置來比較、Esc 清除')
    expect(w.text()).toContain('mm')
    expect(vm().result().dominant).toBe('cavity')
  })

  it('規格線（右側留標籤空間）、不畫個別點、不顯示占比、兩層與一層', () => {
    const { w } = mountIt({ usl: 10, lsl: -1, target: 4, showPoints: false, showSummary: false })
    expect(w.findAll('[data-spec]').map((s) => s.attributes('data-spec'))).toEqual(['usl', 'target', 'lsl'])
    expect(w.text()).toContain('USL 10')
    expect(w.findAll('[data-pos] circle[r="2"]')).toHaveLength(0)
    expect(w.find('[data-sources]').exists()).toBe(false)
    const two = mountIt({ factors: ['machine', 'cavity'] })
    expect(two.w.findAll('[data-panel-mean]')).toHaveLength(0)
    expect(two.w.findAll('[data-pos]')).toHaveLength(2)
    const one = mountIt({ factors: ['cavity'] })
    expect(one.w.find('[data-legend]').exists()).toBe(false)
    expect(one.w.findAll('[data-inner-mean]')).toHaveLength(0)
    expect(one.w.findAll('[data-pos] circle[r="2"]')).toHaveLength(16)
    expect(one.w.findAll('thead th')).toHaveLength(4)
    // 全部相同的值
    const flat = mountIt({ data: [{ a: 'x', v: 2 }, { a: 'y', v: 2 }], factors: ['a'] })
    expect(flat.w.find('[data-dominant]').exists()).toBe(false)
    expect(flat.w.findAll('[data-pos]')).toHaveLength(2)
  })

  it('滑過位置：tooltip 與底色；點選送出；圖例標示淡化其他模穴', async () => {
    const { w, emitted } = mountIt()
    const pos = w.findAll('[data-pos]')[3]
    await pos.trigger('mouseenter')
    expect(w.find('[data-tip]').text()).toBe('D2 / M2n = 4，平均 5.25，全距 4.5C1：3.25（n = 2）C2：7.25（n = 2）')
    await pos.trigger('click')
    expect((emitted.click[0] as MVPosition).cell.path).toEqual(['D2', 'M2'])
    await w.find('svg').trigger('mouseleave')
    expect(w.find('[data-tip]').exists()).toBe(false)
    const c1 = w.find('[data-inner="C1"]')
    await c1.trigger('mouseenter')
    expect(w.find('[data-inner-mean="D1/M1/C2"]').attributes('style')).toContain('opacity: 0.2')
    await c1.trigger('mouseleave')
    await c1.trigger('click')
    expect(c1.attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-inner-mean="D1/M1/C1"]').attributes('style')).toContain('opacity: 1')
    await c1.trigger('click')
    expect(c1.attributes('aria-pressed')).toBe('false')
  })

  it('第一次點位置（圖同時得到焦點）：提示框留在點的位置，不跳到第一個', async () => {
    const { w } = mountIt()
    const pos = w.findAll('[data-pos]')[3]
    await pos.trigger('mouseenter')
    const tip = w.find('[data-tip]').text()
    await w.find('svg').trigger('focus')
    await pos.trigger('click')
    expect(w.find('[data-tip]').text()).toBe(tip)
    // 接著按方向鍵：從點的位置走
    await w.find('svg').trigger('keydown', { key: 'ArrowLeft' })
    expect(w.find('[data-tip]').text()).toContain('D2 / M1')
  })

  it('鍵盤：←→ / Home / End 切換位置並念出、Enter 送出', async () => {
    const { w, emitted } = mountIt()
    const svg = w.find('svg')
    const live = () => w.find('[aria-live]').text()
    await svg.trigger('focus')
    expect(live()).toMatch(/^D1 \/ M1；n = 4/)
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toMatch(/^D1 \/ M2/)
    expect(svg.attributes('aria-valuenow')).toBe('2')
    await svg.trigger('keydown', { key: 'End' })
    expect(live()).toMatch(/^D2 \/ M2/)
    await svg.trigger('keydown', { key: 'ArrowRight' })
    await svg.trigger('keydown', { key: 'Home' })
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    expect(live()).toMatch(/^D1 \/ M1/)
    await svg.trigger('keydown', { key: 'Enter' })
    expect((emitted.click[0] as MVPosition).level).toBe('M1')
    await svg.trigger('keydown', { key: 'x' })
    await svg.trigger('blur')
    expect(w.find('[data-tip]').exists()).toBe(false)
  })

  it('位置很多時變寬、換資料清掉已標示的水準、空資料、數值格式、英文語系', async () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ m: `M${i}`, c: i % 2 ? 'A' : 'B', v: i }))
    const wide = mountIt({ data: many, factors: ['m', 'c'], width: 300 })
    expect(Number(wide.w.find('svg').attributes('width'))).toBeGreaterThan(300)
    const wrap = mount(MultiVariChart, { props: { data: rows, value: 'v', factors: ['machine', 'cavity'], width: 600 }, attachTo: document.body })
    mounted.push(wrap)
    await wrap.find('[data-inner="C2"]').trigger('click')
    await wrap.setProps({ data: rows.filter((r) => r.cavity === 'C1') })
    await nextTick()
    await wrap.setProps({ data: rows })
    expect(wrap.find('[data-inner="C2"]').attributes('aria-pressed')).toBe('false')
    expect(mountIt({ data: [] }).w.text()).toContain('沒有資料')
    expect(mountIt({ data: [], emptyText: '尚無量測' }).w.text()).toContain('尚無量測')
    const f = mountIt({ valueFormat: (v: number) => `${v.toFixed(1)}!` })
    expect(f.w.find('tbody tr').text()).toContain('0.3!')
    const en = mountIt({}, (n) => h(ChptConfigProvider, { locale: enUS }, () => n))
    expect(en.w.find('[data-dominant]').text()).toBe('Largest source of variation: 模穴 (75.3%)')
    expect(en.w.find('svg').attributes('aria-label')).toBe('Multi-vari chart: 4 positions, largest source of variation is 模穴; use ← → to move; Enter selects a position to compare, Esc clears')
  })

  it('選取比較：點位置切換選取、兩個位置出現比較、第三個換掉最早選的、清除', async () => {
    const { w, emitted } = mountIt()
    const chart = () => w.findComponent(MultiVariChart)
    const lastSel = () => chart().emitted('update:selected')!.slice(-1)[0][0]
    const pos = () => w.findAll('[data-pos]')
    await pos()[0].trigger('click')
    expect(emitted.click).toHaveLength(1)
    expect(pos()[0].attributes('data-selected')).toBe('true')
    expect(w.find('[data-selected-mark]').text()).toBe('A')
    expect(w.find('[data-compare-hint]').text()).toBe('已選 D1 / M1，再選一個位置來比較')
    expect(w.find('[aria-live]').text()).toBe('已選取 D1 / M1')
    await pos()[3].trigger('click')
    expect(lastSel()).toEqual(['D1/M1', 'D2/M2'])
    expect(w.find('[data-compare-title]').text()).toBe('比較 D1 / M1 → D2 / M2')
    expect(w.find('[data-compare-mean]').text()).toBe('平均差 +3')
    expect(w.find('[data-compare-range]').text()).toBe('全距 4.5 → 4.5')
    expect(w.findAll('[data-compare-inner]').map((x) => x.text())).toEqual(['C1 +3', 'C2 +3'])
    expect(w.findAll('[data-selected-mark]').map((x) => x.text())).toEqual(['A', 'B'])
    await pos()[1].trigger('click')
    expect(lastSel()).toEqual(['D2/M2', 'D1/M2'])
    expect(pos()[0].attributes('data-selected')).toBeUndefined()
    expect(w.find('[data-compare-title]').text()).toBe('比較 D2 / M2 → D1 / M2')
    expect(w.find('[data-compare-mean]').text()).toBe('平均差 \u22121')
    await pos()[1].trigger('click')
    expect(lastSel()).toEqual(['D2/M2'])
    expect(w.find('[aria-live]').text()).toBe('已清除選取')
    await w.find('[data-clear-selection]').trigger('click')
    expect(lastSel()).toEqual([])
    expect(w.find('[data-compare]').exists()).toBe(false)
  })

  it('v-model:selected 與 v-model:innerLevel、select／selection／comparison／pinInner、換資料移除不存在的位置', async () => {
    const sel = ref<string[] | null>(['D1/M2', 'D2/M1'])
    const lv = ref<string | null>('C2')
    const data = ref(rows)
    const w = mount(
      {
        render: () =>
          h(MultiVariChart, {
            data: data.value,
            value: 'v',
            factors: ['day', 'machine', 'cavity'],
            width: 700,
            selected: sel.value,
            'onUpdate:selected': (v: string[]) => (sel.value = v),
            innerLevel: lv.value,
            'onUpdate:innerLevel': (v: string | null) => (lv.value = v),
          }),
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    expect(w.find('[data-compare-title]').text()).toBe('比較 D1 / M2 → D2 / M1')
    expect(w.find('[data-compare-mean]').text()).toBe('平均差 \u22121')
    expect(w.find('[data-inner="C2"]').attributes('aria-pressed')).toBe('true')
    await w.find('[data-inner="C2"]').trigger('click')
    expect(lv.value).toBeNull()
    lv.value = 'C1'
    await nextTick()
    expect(w.find('[data-inner="C1"]').attributes('aria-pressed')).toBe('true')
    sel.value = ['D1/M1', 'D1/M2', 'D2/M2']
    await nextTick()
    expect(w.find('[data-compare-title]').text()).toBe('比較 D1 / M2 → D2 / M2')
    const vm = w.findComponent(MultiVariChart).vm as unknown as {
      select: (ids: string[]) => void
      selection: () => MVPosition[]
      comparison: () => MultiVariComparison | null
      pinInner: (l: string | null) => void
    }
    expect(vm.comparison()).toMatchObject({ a: 'D1/M2', b: 'D2/M2', meanDiff: 1 })
    vm.select(['D2/M2', 'nope'])
    await nextTick()
    expect(sel.value).toEqual(['D2/M2'])
    expect(vm.selection().map((p) => p.level)).toEqual(['M2'])
    expect(vm.comparison()).toBeNull()
    vm.pinInner('nope')
    expect(lv.value).toBeNull()
    vm.pinInner('C2')
    expect(lv.value).toBe('C2')
    vm.select(['D1/M1', 'D2/M2'])
    await nextTick()
    data.value = rows.filter((r) => r.day === 'D1')
    await nextTick()
    await nextTick()
    expect(sel.value).toEqual(['D1/M1'])
    expect(w.find('[data-compare-hint]').exists()).toBe(true)
  })

  it('Esc 分層（tooltip → 選取 → 標示的水準）、Enter 選取、全距最大捷徑、selectable=false、英文', async () => {
    const { w } = mountIt({ innerLevel: 'C1' })
    const svg = w.find('svg')
    expect(svg.attributes('aria-label')).toContain('Enter 選取位置來比較')
    await svg.trigger('focus')
    expect(w.find('[data-tip]').exists()).toBe(true)
    await svg.trigger('keydown', { key: 'Enter' })
    expect(w.find('[data-compare-hint]').exists()).toBe(true)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-tip]').exists()).toBe(false)
    expect(w.find('[data-compare-hint]').exists()).toBe(true)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-compare]').exists()).toBe(false)
    expect(w.find('[aria-live]').text()).toBe('已清除選取')
    expect(w.find('[data-inner="C1"]').attributes('aria-pressed')).toBe('true')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-inner="C1"]').attributes('aria-pressed')).toBe('false')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-widest]').text()).toBe('全距最大：D1 / M1（4.5）')
    await svg.trigger('keydown', { key: 'End' })
    await w.find('[data-widest]').trigger('click')
    expect(w.find('[data-pos="D1/M1"]').attributes('data-selected')).toBe('true')
    expect(svg.attributes('aria-valuenow')).toBe('1')
    expect(w.find('[aria-live]').text()).toMatch(/^D1 \/ M1；/)

    const b = mountIt({ selectable: false, showWidest: false })
    await b.w.findAll('[data-pos]')[0].trigger('click')
    expect(b.emitted.click).toHaveLength(1)
    expect(b.w.find('[data-selected]').exists()).toBe(false)
    expect(b.w.find('[data-widest]').exists()).toBe(false)
    expect(b.w.find('svg').attributes('aria-label')).not.toContain('Enter')

    const en = mountIt({}, (n) => h(ChptConfigProvider, { locale: enUS }, () => n))
    await en.w.findAll('[data-pos]')[0].trigger('click')
    expect(en.w.find('[data-compare-hint]').text()).toBe('Selected D1 / M1; pick another position to compare')
    await en.w.findAll('[data-pos]')[3].trigger('click')
    expect(en.w.find('[data-compare-mean]').text()).toBe('Mean diff +3')
    expect(en.w.find('[data-widest]').text()).toBe('Widest range: D1 / M1 (4.5)')
  })
})
