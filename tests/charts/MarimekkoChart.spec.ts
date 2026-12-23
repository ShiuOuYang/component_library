import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import MarimekkoChart from '@/components/library/charts/MarimekkoChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { MekkoCell, MekkoData } from '@/components/library/charts/utils/marimekko'

const rows = [
  { x: 'L1', y: '錫橋', value: 30 },
  { x: 'L1', y: '空焊', value: 10 },
  { x: 'L2', y: '錫橋', value: 10 },
  { x: 'L2', y: '空焊', value: 50 },
]

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
function mountIt(props: Record<string, unknown> = {}, wrap?: (n: ReturnType<typeof h>) => ReturnType<typeof h>) {
  const selected = ref<string | null>((props.selected as string) ?? null)
  const emitted: Record<string, unknown[]> = {}
  const node = () =>
    h(MarimekkoChart, {
      data: rows,
      width: 500,
      unit: '件',
      ...props,
      selected: selected.value,
      'onUpdate:selected': (v: string | null) => ((emitted.selected ??= []).push(v), (selected.value = v)),
      onCellClick: (c: MekkoCell) => (emitted.click ??= []).push(c),
    })
  const w = mount({ render: () => (wrap ? wrap(node()) : node()) }, { attachTo: document.body })
  mounted.push(w)
  return { w, emitted, selected, vm: () => w.findComponent(MarimekkoChart).vm as unknown as { result: () => MekkoData } }
}
const cell = (w: VueWrapper, k: string) => w.find(`[data-cell="${k}"]`)

describe('MarimekkoChart', () => {
  it('欄寬依總量、格高依比例、標籤、圖例、合計、隱藏表', () => {
    const { w, vm } = mountIt({ title: '不良' })
    expect(w.find('h3').text()).toBe('不良')
    expect(w.find('[data-total]').text()).toBe('合計 100 件，2 欄')
    expect(w.findAll('[data-seg]').map((b) => b.text())).toEqual(['錫橋', '空焊'])
    const r1 = cell(w, 'L1|錫橋').find('rect')
    const r2 = cell(w, 'L2|錫橋').find('rect')
    // 可用寬 500 − 40 − 8 − 2 = 450：L1 40%、L2 60%
    expect(Number(r1.attributes('width'))).toBeCloseTo(180)
    expect(Number(r2.attributes('width'))).toBeCloseTo(270)
    expect(Number(r2.attributes('x'))).toBeCloseTo(182)
    expect(cell(w, 'L1|錫橋').find('text').text()).toBe('75.0%')
    expect(w.text()).toContain('40.0%')
    expect(w.find('svg').attributes('aria-label')).toBe('不良：2 欄、2 類')
    expect(w.findAll('tbody tr')[1].text()).toBe('L210 件（16.7%）50 件（83.3%）60 件')
    expect(vm().result().total).toBe(100)
  })

  it('滑過：tooltip 與外框；點格子送出；圖例標示淡化其他類別、v-model:selected', async () => {
    const { w, emitted, selected } = mountIt()
    await cell(w, 'L2|空焊').trigger('mouseenter')
    expect(w.find('[data-tip]').text()).toBe('L2 · 空焊50 件占 L2 的 83.3%，占全部的 50.0%')
    expect(w.find('[data-active]').exists()).toBe(true)
    await cell(w, 'L2|空焊').trigger('click')
    expect((emitted.click[0] as MekkoCell).value).toBe(50)
    await w.find('svg').trigger('mouseleave')
    expect(w.find('[data-tip]').exists()).toBe(false)
    await w.find('[data-seg="空焊"]').trigger('mouseenter')
    expect(cell(w, 'L1|錫橋').attributes('style')).toContain('opacity: 0.25')
    await w.find('[data-seg="空焊"]').trigger('mouseleave')
    await w.find('[data-seg="空焊"]').trigger('click')
    expect(selected.value).toBe('空焊')
    expect(w.find('[data-seg="空焊"]').attributes('aria-pressed')).toBe('true')
    expect(cell(w, 'L1|空焊').attributes('style')).toContain('opacity: 1')
    await w.find('[data-seg="空焊"]').trigger('click')
    expect(emitted.selected).toEqual(['空焊', null])
    selected.value = '錫橋'
    await nextTick()
    expect(cell(w, 'L1|空焊').attributes('style')).toContain('opacity: 0.25')
  })

  it('殘差模式：色階圖例、tooltip 含殘差、不淡化', async () => {
    const { w } = mountIt({ mode: 'residual', selected: '錫橋' })
    expect(w.find('[data-seg]').exists()).toBe(false)
    expect(w.find('[data-legend]').text()).toContain('比預期少')
    expect(w.find('[data-mode]').text()).toContain('Pearson')
    expect(cell(w, 'L1|空焊').attributes('style')).toContain('opacity: 1')
    // L1 錫橋：期望 40 × 40 / 100 = 16、殘差 (30 − 16) / 4 = 3.5 → 紅
    expect(cell(w, 'L1|錫橋').find('rect').attributes('style')).toContain('--t-danger-solid')
    expect(cell(w, 'L2|錫橋').find('rect').attributes('style')).toContain('--t-accent')
    await cell(w, 'L1|錫橋').trigger('mouseenter')
    expect(w.find('[data-tip]').text()).toContain('殘差 +3.50（預期 16 件）')
    // 數量是工時（不到 1）時，預期也要寫得出來：0.4 × 0.4 = 0.16
    const hours = mountIt({ mode: 'residual', unit: '小時', data: rows.map((r) => ({ ...r, value: r.value / 100 })) }).w
    await cell(hours, 'L1|錫橋').trigger('mouseenter')
    expect(hours.find('[data-tip]').text()).toContain('（預期 0.16 小時）')
  })

  it('鍵盤：←→ 欄、↑↓ 類別、Home / End、Enter 送出、Esc 取消標示', async () => {
    const { w, emitted, selected } = mountIt({ selected: '錫橋' })
    const svg = w.find('svg')
    const live = () => w.find('[data-live]').text()
    await svg.trigger('focus')
    expect(live()).toBe('L1 · 錫橋；30 件；占 L1 的 75.0%，占全部的 30.0%')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toMatch(/^L2 · 錫橋/)
    await svg.trigger('keydown', { key: 'ArrowUp' })
    expect(live()).toMatch(/^L2 · 空焊/)
    await svg.trigger('keydown', { key: 'ArrowUp' })
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(live()).toMatch(/^L2 · 空焊/)
    await svg.trigger('keydown', { key: 'Home' })
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect(live()).toMatch(/^L1 · 錫橋/)
    await svg.trigger('keydown', { key: 'End' })
    await svg.trigger('keydown', { key: 'ArrowLeft' })
    expect(live()).toMatch(/^L1 · 錫橋/)
    await svg.trigger('keydown', { key: 'Enter' })
    expect((emitted.click[0] as MekkoCell).x).toBe('L1')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(selected.value).toBeNull()
    await svg.trigger('keydown', { key: 'Escape' })
    await svg.trigger('keydown', { key: 'x' })
    // 鍵盤操作中滑鼠離開不清掉
    await svg.trigger('mouseleave')
    expect(w.find('[data-tip]').exists()).toBe(true)
    await svg.trigger('blur')
    expect(w.find('[data-tip]').exists()).toBe(false)
  })

  it('併成其他（灰色）、自訂顏色、窄欄的欄名斜著寫、空資料、數值格式、英文語系', () => {
    const many = ['a', 'b', 'c', 'd'].map((y, i) => ({ x: 'X', y, value: 10 - i }))
    const f = mountIt({ data: [...many, { x: 'Y', y: 'a', value: 1 }], maxSegments: 3 })
    expect(f.w.findAll('[data-seg]').map((b) => b.text())).toEqual(['a', 'b', '其他'])
    expect(f.w.find('[data-seg="其他"] span').attributes('style')).toContain('stroke-dark')
    const names = (w: typeof f.w) => w.findAll('[data-col-name]').map((t) => [t.text(), !!t.attributes('transform')?.includes('rotate(-45)')])
    // Y 欄只有 21px：欄名放得下就寫，占比放不下不寫
    expect(names(f.w)).toEqual([['X', false], ['Y', false]])
    expect(f.w.findAll('[data-col-share]').map((t) => t.text())).toEqual(['97.1%'])
    // 有一欄的名稱放不下：全部斜著寫，不切成「包…」
    const tilt = mountIt({ data: [...many, { x: '包裝線', y: 'a', value: 1 }] })
    expect(names(tilt.w)).toEqual([['X', true], ['包裝線', true]])
    const c = mountIt({ colors: ['red', 'blue'] })
    expect(c.w.find('[data-seg="空焊"] span').attributes('style')).toContain('blue')
    expect(mountIt({ data: [] }).w.text()).toContain('沒有資料')
    expect(mountIt({ data: [], emptyText: '無' }).w.text()).toContain('無')
    expect(mountIt({ valueFormat: (v: number) => `${v}!`, unit: '' }).w.find('[data-total]').text()).toBe('合計 100!，2 欄')
    const en = mountIt({}, (n) => h(ChptConfigProvider, { locale: enUS }, () => n))
    expect(en.w.find('[data-total]').text()).toBe('Total 100 件, 2 columns')
    expect(en.w.find('svg').attributes('aria-label')).toBe('Marimekko chart: 2 columns, 2 categories')
  })

  it('資料更新：標示的類別暫時沒有時不淡化其他的，再出現時還標著；選取的欄不在了才通知，先清空再填回來不算', async () => {
    const w = mount(MarimekkoChart, { props: { data: rows, width: 400 }, attachTo: document.body })
    mounted.push(w)
    const faint = () => w.findAll('[data-cell]').filter((c) => c.attributes('style')!.includes('0.25')).length
    await w.find('[data-seg="空焊"]').trigger('click')
    expect(faint()).toBe(2)
    await w.setProps({ data: rows.filter((r) => r.y === '錫橋') })
    expect(faint()).toBe(0)
    await w.setProps({ data: rows })
    expect(w.find('[data-seg="空焊"]').attributes('aria-pressed')).toBe('true')
    expect(faint()).toBe(2)
    expect(w.emitted('update:selected')).toEqual([['空焊']])

    await w.find('[data-seg="空焊"]').trigger('click')
    await w.find('[data-col-label="L2"]').trigger('click')
    await w.setProps({ data: [] })
    await w.setProps({ data: rows.map((r) => ({ ...r, value: r.value + 1 })) })
    expect(w.findAll('[data-col-selected]')).toHaveLength(1)
    expect(w.emitted('update:columns')).toEqual([[['L2']]])
    await w.setProps({ data: rows.filter((r) => r.x === 'L1') })
    expect(faint()).toBe(0)
    expect(w.emitted('update:columns')!.slice(1)).toEqual([[[]]])
  })

  it('選取欄：點欄名切換、一欄看組成與全部的差、兩欄比較組成、淡化其他欄、清除', async () => {
    const { w } = mountIt()
    const chart = () => w.findComponent(MarimekkoChart)
    const lastCols = () => chart().emitted('update:columns')!.slice(-1)[0][0]
    await w.find('[data-col-label="L1"]').trigger('click')
    expect(lastCols()).toEqual(['L1'])
    expect(w.findAll('[data-col-selected]')).toHaveLength(1)
    expect(w.find('[data-column-title]').text()).toBe('L1：合計 40 件，占全部 40.0%')
    expect(w.find('[data-column-hint]').text()).toBe('再選一欄可以比較組成')
    expect(w.find('[data-profile-row="錫橋"]').text()).toBe('錫橋 75.0%（全部 40.0%，+35.0 個百分點）')
    expect(w.find('[data-profile-row="空焊"]').text()).toBe('空焊 25.0%（全部 60.0%，\u221235.0 個百分點）')
    expect(cell(w, 'L2|錫橋').attributes('style')).toContain('opacity: 0.25')
    expect(cell(w, 'L1|錫橋').attributes('style')).toContain('opacity: 1')
    expect(w.find('[data-live]').text()).toBe('已選 L1')
    await w.find('[data-col-label="L2"]').trigger('click')
    expect(lastCols()).toEqual(['L1', 'L2'])
    expect(w.find('[data-column-title]').text()).toBe('L2 相對 L1')
    expect(w.find('[data-column-total]').text()).toBe('合計 40 件 → 60 件')
    expect(w.find('[data-compare-row="錫橋"]').text()).toBe('錫橋 75.0% → 16.7%（\u221258.3 個百分點）')
    expect(w.find('[data-compare-row="空焊"]').text()).toBe('空焊 25.0% → 83.3%（+58.3 個百分點）')
    await w.find('[data-col-label="L1"]').trigger('click')
    expect(lastCols()).toEqual(['L2'])
    expect(w.find('[data-live]').text()).toBe('取消選取 L1')
    await w.find('[data-clear-columns]').trigger('click')
    expect(lastCols()).toEqual([])
    expect(w.find('[data-column-panel]').exists()).toBe(false)
    expect(w.find('[data-live]').text()).toBe('已清除欄的選取')
  })

  it('鍵盤 C 選取欄、Esc 先清欄再取消類別、v-model:columns、對外方法、columnSelectable=false', async () => {
    const { w, selected } = mountIt({ selected: '空焊', columns: ['L2', 'nope'] })
    expect(w.find('[data-column-title]').text()).toBe('L2：合計 60 件，占全部 60.0%')
    const svg = w.find('svg')
    expect(w.find(`#${svg.attributes('aria-describedby')}`).text()).toContain('按 C 選取欄')
    await svg.trigger('focus')
    await svg.trigger('keydown', { key: 'c' })
    expect(w.find('[data-column-title]').text()).toBe('L1 相對 L2')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(w.find('[data-column-panel]').exists()).toBe(false)
    expect(selected.value).toBe('空焊')
    await svg.trigger('keydown', { key: 'Escape' })
    expect(selected.value).toBeNull()
    const vm = w.findComponent(MarimekkoChart).vm as unknown as {
      selectColumns: (k: string[]) => void
      columnSelection: () => { key: string }[]
      columnComparison: () => { rows: { diff: number }[] } | null
    }
    vm.selectColumns(['L2', 'zzz', 'L1'])
    await nextTick()
    expect(vm.columnSelection().map((c) => c.key)).toEqual(['L2', 'L1'])
    expect(vm.columnComparison()!.rows[0].diff).toBeCloseTo(0.75 - 1 / 6, 6)
    const off = mountIt({ columnSelectable: false })
    await off.w.find('[data-col-label="L1"]').trigger('click')
    await off.w.find('svg').trigger('focus')
    await off.w.find('svg').trigger('keydown', { key: 'C' })
    expect(off.w.findComponent(MarimekkoChart).emitted('update:columns')).toBeUndefined()
    expect(off.w.find(`#${off.w.find('svg').attributes('aria-describedby')}`).text()).not.toContain('按 C')
  })

  it('殘差模式：列出殘差最大的格子，點一下顯示該格；topResiduals=0 不顯示；換資料移除不存在的欄', async () => {
    const { w } = mountIt({ mode: 'residual' })
    expect(w.find('[data-top-residuals]').text()).toBe('殘差最大： L1 · 錫橋 +3.5L1 · 空焊 \u22122.9L2 · 錫橋 \u22122.9')
    await w.find('[data-top-residual="L2|錫橋"]').trigger('click')
    expect(w.find('[data-tip]').text()).toContain('L2 · 錫橋')
    expect(w.find('[data-live]').text()).toMatch(/^L2 · 錫橋；10 件/)
    expect(mountIt({ mode: 'residual', topResiduals: 0 }).w.find('[data-top-residuals]').exists()).toBe(false)
    expect(mountIt().w.find('[data-top-residuals]').exists()).toBe(false)
    const wrap = mount(MarimekkoChart, { props: { data: rows, width: 400, columns: ['L1', 'L2'] }, attachTo: document.body })
    mounted.push(wrap)
    await wrap.setProps({ data: rows.filter((r) => r.x === 'L2') })
    expect(wrap.emitted('update:columns')!.slice(-1)[0][0]).toEqual(['L2'])
  })
})
