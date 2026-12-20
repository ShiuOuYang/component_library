import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import BulletChart from '@/components/library/charts/BulletChart.vue'
import YieldFunnel from '@/components/library/charts/YieldFunnel.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { bandOf, bandSegments, computeFunnel, funnelWhatIf, niceMax, ratioOf } from '@/components/library/charts/utils/bullet'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})

const bands = [
  { to: 60, label: '未達標', status: 'critical' as const },
  { to: 85, label: '注意', status: 'warning' as const },
  { to: 100, label: '達標', status: 'good' as const },
]

describe('bullet utils', () => {
  it('ratioOf 夾在 0～1；min ≥ max 或非數字時為 0', () => {
    expect(ratioOf(50, 0, 200)).toBe(0.25)
    expect(ratioOf(-5, 0, 10)).toBe(0)
    expect(ratioOf(15, 0, 10)).toBe(1)
    expect(ratioOf(5, 10, 10)).toBe(0)
    expect(ratioOf(NaN, 0, 10)).toBe(0)
  })

  it('bandSegments：依 to 排序、從 min 開始、截掉超出範圍的部分', () => {
    const segs = bandSegments([bands[2], bands[0], bands[1]], 0, 100)
    expect(segs.map((s) => [s.from, s.to])).toEqual([[0, 0.6], [0.6, 0.85], [0.85, 1]])
    expect(bandSegments([{ to: 150 }, { to: 200 }], 0, 100).map((s) => [s.from, s.to])).toEqual([[0, 1]])
    expect(bandSegments(null, 0, 1)).toEqual([])
  })

  it('bandOf：落在哪個區間；超過最後一個算最後一個', () => {
    expect(bandOf(bands, 60)?.label).toBe('未達標')
    expect(bandOf(bands, 61)?.label).toBe('注意')
    expect(bandOf(bands, 130)?.label).toBe('達標')
    expect(bandOf(bands, null)).toBeNull()
    expect(bandOf([], 5)).toBeNull()
  })

  it('niceMax 取好看的上限', () => {
    expect(niceMax([87, 95])).toBe(100)
    expect(niceMax([1180])).toBe(1200)
    expect(niceMax([0.42])).toBe(0.5)
    expect(niceMax([null, undefined, -3])).toBe(1)
    expect(niceMax([9.5])).toBe(10)
  })

  it('computeFunnel：站良率、累計、損失、直通率、最大損失', () => {
    const r = computeFunnel([
      { label: '投入', count: 1000 },
      { label: 'SMT', count: 980 },
      { label: 'AOI', count: 930 },
      { label: 'ICT', count: 920 },
      { label: 'FCT', count: 870 },
    ])
    expect(r.rty).toBe(0.87)
    expect(r.totalLoss).toBe(130)
    expect(r.rows.map((x) => x.loss)).toEqual([0, 20, 50, 10, 50])
    expect(r.rows[1].stepYield).toBe(0.98)
    expect(r.rows[0].stepYield).toBeNull()
    expect(r.rows[2].cumulative).toBe(0.93)
    // AOI 與 FCT 都損失 50：取良率較低的 FCT（870/920 < 930/980）
    expect(r.worstIndex).toBe(4)
    expect(r.rows[2].lossShare).toBeCloseTo(50 / 130)
  })

  it('computeFunnel：沒有損失、空資料、數量增加（重工回流）、非數字', () => {
    expect(computeFunnel([{ label: 'a', count: 10 }, { label: 'b', count: 10 }]).worstIndex).toBe(-1)
    const empty = computeFunnel([])
    expect(empty).toEqual({ rows: [], rty: null, totalLoss: 0, worstIndex: -1 })
    const r = computeFunnel([{ label: 'a', count: 0 }, { label: 'b', count: 5 }, { label: 'c', count: NaN }])
    expect(r.rty).toBeNull()
    expect(r.rows[1].stepYield).toBeNull()
    expect(r.rows[1].loss).toBe(0)
    expect(r.rows[2].count).toBe(0)
  })
})

describe('BulletChart', () => {
  const items = [
    { key: 'L1', label: 'SMT-1', value: 92, target: 90, previous: 88, unit: '%' },
    { key: 'L2', label: 'SMT-2', sublabel: '夜班', value: 74, target: 90, unit: '%' },
    { key: 'L3', label: 'DIP', value: null, target: 85 },
  ]

  async function mountBullet(props: Record<string, unknown> = {}) {
    wrapper = mount(BulletChart, { props: { items, bands, max: 100, ...props }, attachTo: document.body })
    await nextTick()
    return wrapper
  }

  it('每一列：區間、實際值長條、目標線、前期值；meter 念出數值、目標與狀態', async () => {
    const w = await mountBullet()
    const rows = w.findAll('.bullet-row')
    expect(rows).toHaveLength(3)
    const first = rows[0]
    expect(first.findAll('.bullet-band')).toHaveLength(3)
    expect((first.find('.bullet-value').element as HTMLElement).style.width).toBe('92%')
    expect((first.find('.bullet-target').element as HTMLElement).style.left).toBe('calc(90% - 1.5px)')
    expect(first.find('.bullet-previous').exists()).toBe(true)
    const meter = first.find('[role="meter"]')
    expect(meter.attributes('aria-valuenow')).toBe('92')
    expect(meter.attributes('aria-valuemax')).toBe('100')
    expect(meter.attributes('aria-valuetext')).toBe('92%, 目標 90%, 達標')
    expect(first.find('.bullet-status').text()).toContain('達標')
    expect(rows[1].find('.bullet-status').text()).toContain('注意')
    expect(rows[1].text()).toContain('夜班')
  })

  it('狀態色：實際值長條依區間的 status 上色', async () => {
    const w = await mountBullet()
    const bg = (i: number) => (w.findAll('.bullet-value')[i].element as HTMLElement).style.background
    expect(bg(0)).toContain('success-solid')
    expect(bg(1)).toContain('warning-solid')
  })

  it('沒有數值時顯示 —、沒有長條；沒有區間標籤時右側顯示目標', async () => {
    const w = await mountBullet({ bands: null })
    const dip = w.findAll('.bullet-row')[2]
    expect(dip.find('.bullet-value').exists()).toBe(false)
    expect(dip.find('.bullet-value-text').text()).toBe('—')
    expect(dip.find('[role="meter"]').attributes('aria-valuenow')).toBeUndefined()
    expect(dip.text()).toContain('目標 85')
  })

  it('沒有 max 時各列自動取上限；各列的 bands / max 優先', async () => {
    const w = await mountBullet({ max: null, items: [{ label: 'A', value: 1180, target: 1000 }, { label: 'B', value: 3, max: 4, bands: [{ to: 2 }] }] })
    const meters = w.findAll('[role="meter"]')
    expect(meters[0].attributes('aria-valuemax')).toBe('1200')
    expect(meters[1].attributes('aria-valuemax')).toBe('4')
    expect(w.findAll('.bullet-row')[1].findAll('.bullet-band')).toHaveLength(1)
  })

  it('綁 @item-click 時每一列是按鈕', async () => {
    const clicked: unknown[] = []
    wrapper = mount(BulletChart, { props: { items, onItemClick: (i: unknown) => clicked.push(i) }, attachTo: document.body })
    await wrapper.findAll('button.bullet-track')[1].trigger('click')
    expect(clicked).toEqual([items[1]])
    // 按鈕不能同時是 meter：數值、目標與狀態併入按鈕名稱
    const btn = wrapper.findAll('button.bullet-track')[0]
    expect(btn.attributes('role')).toBeUndefined()
    expect(btn.attributes('aria-valuenow')).toBeUndefined()
    expect(btn.attributes('aria-label')).toBe(`${items[0].label}, 92%, 目標 90%`)
    wrapper.unmount()
    wrapper = mount(BulletChart, { props: { items }, attachTo: document.body })
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('valueFormat、title、enUS', async () => {
    wrapper = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(BulletChart, { items: [items[0]], title: 'OEE', valueFormat: (v: number) => v.toFixed(1) })) },
      { attachTo: document.body }
    )
    expect(wrapper.find('h3').text()).toBe('OEE')
    expect(wrapper.find('[role="meter"]').attributes('aria-valuetext')).toBe('92.0%, target 90.0%')
  })
})

describe('BulletChart：提示框、鍵盤、選取、排序', () => {
  const items = [
    { key: 'L1', label: 'SMT-1', value: 92, target: 90, previous: 88, unit: '%' },
    { key: 'L2', label: 'SMT-2', value: 74, target: 90, unit: '%' },
    { key: 'L3', label: 'DIP', value: 60, target: 50 },
    { key: 'L4', label: '組裝', value: 70 },
  ]
  const track = (w: ReturnType<typeof mount>, k: string) => w.find(`.bullet-row[data-key="${k}"] .bullet-track`)

  it('滑過一列：提示框顯示數值、目標、達成率、前期差；離開隱藏', async () => {
    wrapper = mount(BulletChart, { props: { items, bands, max: 100 }, attachTo: document.body })
    await wrapper.find('.bullet-row[data-key="L1"]').trigger('mouseenter')
    const tip = wrapper.find('[data-tooltip]')
    expect(tip.text()).toContain('92% / 90%')
    expect(tip.text()).toContain('達成 102.2%')
    expect(tip.text()).toContain('達標')
    expect(tip.text()).toContain('前期 88%（+4）')
    expect(wrapper.emitted('item-hover')!.at(-1)).toEqual([items[0]])
    await wrapper.find('ul').trigger('mouseleave')
    expect(wrapper.find('[data-tooltip]').exists()).toBe(false)
    expect(wrapper.emitted('item-hover')!.at(-1)).toEqual([null])
  })

  it('roving tabindex：只有一列可 Tab，↑ ↓ / End 移動焦點並顯示提示框', async () => {
    wrapper = mount(BulletChart, { props: { items, max: 100 }, attachTo: document.body })
    expect(track(wrapper, 'L1').attributes('tabindex')).toBe('0')
    expect(track(wrapper, 'L2').attributes('tabindex')).toBe('-1')
    expect(wrapper.find('ul').attributes('aria-label')).toBe('子彈圖，可用上下鍵逐列查看')
    await track(wrapper, 'L1').trigger('focus')
    await wrapper.find('ul').trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(track(wrapper, 'L2').element)
    expect(wrapper.find('[data-tooltip]').text()).toContain('SMT-2')
    await wrapper.find('ul').trigger('keydown', { key: 'End' })
    await nextTick()
    await nextTick()
    expect(wrapper.find('[data-tooltip]').text()).toContain('組裝')
    await wrapper.find('ul').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[data-tooltip]').exists()).toBe(false)
  })

  it('enableTooltip=false 且不可點：列不能聚焦', async () => {
    wrapper = mount(BulletChart, { props: { items, enableTooltip: false }, attachTo: document.body })
    expect(track(wrapper, 'L1').attributes('tabindex')).toBeUndefined()
    await wrapper.find('.bullet-row[data-key="L1"]').trigger('mouseenter')
    expect(wrapper.find('[data-tooltip]').exists()).toBe(false)
  })

  it("selectable='multiple'：列是按鈕、點擊切換選取、其他變淡", async () => {
    wrapper = mount(BulletChart, { props: { items, selectable: 'multiple' }, attachTo: document.body })
    expect(track(wrapper, 'L1').element.tagName).toBe('BUTTON')
    await track(wrapper, 'L2').trigger('click')
    await track(wrapper, 'L3').trigger('click')
    expect(wrapper.emitted('update:selectedKeys')!.at(-1)).toEqual([['L2', 'L3']])
    expect(track(wrapper, 'L2').attributes('aria-pressed')).toBe('true')
    expect(wrapper.find('.bullet-row[data-key="L2"]').attributes('data-selected')).toBe('')
    expect((wrapper.find('.bullet-row[data-key="L1"]').element as HTMLElement).style.opacity).toBe('0.45')
    await track(wrapper, 'L2').trigger('click')
    expect(wrapper.emitted('update:selectedKeys')!.at(-1)).toEqual([['L3']])
    expect(wrapper.find('p[aria-live]').text()).toBe('SMT-2，已取消選取')
    await wrapper.setProps({ selectable: 'single', selectedKeys: ['L1'] })
    await track(wrapper, 'L4').trigger('click')
    expect(wrapper.emitted('update:selectedKeys')!.at(-1)).toEqual([['L4']])
  })

  it('sort：依達成率排序，沒有目標的排最後', async () => {
    wrapper = mount(BulletChart, { props: { items, sort: 'ratio-asc' }, attachTo: document.body })
    const order = () => wrapper!.findAll('.bullet-row').map((r) => r.attributes('data-key'))
    expect(order()).toEqual(['L2', 'L1', 'L3', 'L4'])
    await wrapper.setProps({ sort: 'ratio-desc' })
    expect(order()).toEqual(['L3', 'L1', 'L2', 'L4'])
  })
})

describe('YieldFunnel', () => {
  const steps = [
    { label: '投入', count: 1000 },
    { label: 'SMT', count: 980 },
    { label: 'AOI', count: 930 },
    { label: 'FCT', count: 900 },
  ]

  it('直通率、各站數量與長條寬度、站良率與損失、最大損失', async () => {
    wrapper = mount(YieldFunnel, { props: { steps, unit: 'pcs', title: 'PCBA 良率' }, attachTo: document.body })
    expect(wrapper.find('.funnel-rty').text()).toContain('90.0%')
    expect(wrapper.find('h3').text()).toBe('PCBA 良率')
    const bars = wrapper.findAll('.funnel-bar').map((b) => (b.element as HTMLElement).style.width)
    expect(bars).toEqual(['100%', '98%', '93%', '90%'])
    const links = wrapper.findAll('.funnel-link').map((l) => l.text().replace(/\s+/g, ' '))
    expect(links[0]).toContain('站良率 98.0%')
    expect(links[0]).toContain('損失 20')
    expect(links[1]).toContain('最大損失')
    expect(wrapper.findAll('.funnel-worst')).toHaveLength(1)
    expect(wrapper.findAll('.funnel-row')[2].attributes('aria-label')).toBe('AOI, 930pcs, 站良率 94.9%, 損失 50, 累計 93.0%, 最大損失')
    expect(wrapper.findAll('.funnel-row')[0].attributes('aria-label')).toBe('投入, 1,000pcs')
  })

  it('highlightWorst=false、align=center、percentDigits、color', async () => {
    wrapper = mount(YieldFunnel, { props: { steps, highlightWorst: false, align: 'center', percentDigits: 2, color: '#123456' }, attachTo: document.body })
    expect(wrapper.find('.funnel-worst').exists()).toBe(false)
    expect(wrapper.find('.funnel-rty').text()).toContain('90.00%')
    expect((wrapper.find('.funnel-link').element as HTMLElement).style.justifyContent).toBe('center')
    expect((wrapper.find('.funnel-bar').element as HTMLElement).style.background).toBe('rgb(18, 52, 86)')
  })

  it('綁 @step-click 時每一站是按鈕；空資料', async () => {
    const got: unknown[] = []
    wrapper = mount(YieldFunnel, { props: { steps, onStepClick: (s: unknown, r: { loss: number }) => got.push([s, r.loss]) }, attachTo: document.body })
    await wrapper.findAll('button.funnel-row')[2].trigger('click')
    expect(got).toEqual([[steps[2], 50]])
    wrapper.unmount()
    wrapper = mount(YieldFunnel, { props: { steps: [] }, attachTo: document.body })
    expect(wrapper.text()).toContain('沒有資料')
    expect(wrapper.find('.funnel-rty').exists()).toBe(false)
  })

  it('enUS', async () => {
    wrapper = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(YieldFunnel, { steps })) }, { attachTo: document.body })
    expect(wrapper.find('.funnel-rty').text()).toContain('Rolled throughput yield')
    expect(wrapper.text()).toContain('20 lost')
    expect(wrapper.text()).toContain('Largest loss')
  })
})

describe('YieldFunnel：提示框、鍵盤、選站試算', () => {
  const steps = [
    { label: '投入', count: 1000 },
    { label: 'SMT', count: 980 },
    { label: 'AOI', count: 930 },
    { label: 'FCT', count: 900 },
  ]
  const tip = () => wrapper!.find('[data-tooltip]')
  const rows = () => wrapper!.findAll('.funnel-row')
  const live = () => wrapper!.find('p[aria-live]').text()

  it('funnelWhatIf：選取的站改善到 100% 後的直通率', () => {
    const r = computeFunnel(steps)
    expect(funnelWhatIf(r, [2])).toBeCloseTo(0.98 * (900 / 930))
    expect(funnelWhatIf(r, [1, 2, 3])).toBe(1)
    expect(funnelWhatIf(r, [])).toBeCloseTo(0.9)
    expect(funnelWhatIf(r, [0])).toBeCloseTo(0.9)
    expect(funnelWhatIf(computeFunnel([{ label: 'a', count: 0 }, { label: 'b', count: 0 }]), [1])).toBeNull()
    expect(r.rows[2].lossShare).toBeCloseTo(0.5)
  })

  it('滑過一站：提示框列出站良率、損失佔比、改善試算與 step-hover', async () => {
    const hovers: unknown[] = []
    wrapper = mount(YieldFunnel, { props: { steps, unit: 'pcs', 'onStepHover': (s: unknown) => hovers.push(s) }, attachTo: document.body })
    expect(tip().exists()).toBe(false)
    await wrapper.findAll('.funnel-step')[2].find('.relative').trigger('mouseenter')
    const text = tip().text().replace(/\s+/g, ' ')
    expect(text).toContain('AOI')
    expect(text).toContain('930pcs')
    expect(text).toContain('站良率 94.9%')
    expect(text).toContain('損失 50（佔總損失 50.0%）')
    expect(text).toContain('這站做到 100% 時直通率 94.8%')
    expect(hovers).toEqual([steps[2]])
    await wrapper.find('ol').trigger('mouseleave')
    expect(tip().exists()).toBe(false)
    expect(hovers.at(-1)).toBeNull()
    // 第一站沒有站良率與試算
    await wrapper.findAll('.funnel-step')[0].find('.relative').trigger('mouseenter')
    expect(tip().text()).not.toContain('站良率')
  })

  it('單一 Tab 停點、上下鍵逐站、Esc 關閉；清單有操作說明', async () => {
    wrapper = mount(YieldFunnel, { props: { steps, title: '良率' }, attachTo: document.body })
    expect(rows().map((r) => r.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1'])
    expect(wrapper.find('ol').attributes('aria-label')).toBe('良率，可用上下鍵逐站查看，Enter 選取')
    const ol = wrapper.find('ol')
    await ol.trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(rows()[0].element)
    expect(tip().text()).toContain('投入')
    await ol.trigger('keydown', { key: 'End' })
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(rows()[3].element)
    expect(rows().map((r) => r.attributes('tabindex'))).toEqual(['-1', '-1', '-1', '0'])
    expect(tip().text()).toContain('FCT')
    await ol.trigger('keydown', { key: 'Escape' })
    expect(tip().exists()).toBe(false)
  })

  it('選站試算：複選、v-model、標題列直通率、播報；單選會取代', async () => {
    wrapper = mount(YieldFunnel, { props: { steps, selectable: 'multiple' }, attachTo: document.body })
    expect(wrapper.find('button.funnel-row').exists()).toBe(true)
    expect(rows()[2].attributes('aria-pressed')).toBe('false')
    await rows()[2].trigger('click')
    expect(wrapper.emitted('update:selectedKeys')!.at(-1)).toEqual([['2']])
    expect(rows()[2].attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('.funnel-step')[2].attributes('data-selected')).toBe('')
    expect(wrapper.find('.funnel-what-if').text()).toBe('改善後直通率 94.8%')
    await nextTick()
    expect(live()).toContain('AOI，已選取')
    expect(live()).toContain('改善後直通率 94.8%')
    await rows()[1].trigger('click')
    expect(wrapper.emitted('update:selectedKeys')!.at(-1)).toEqual([['2', '1']])
    expect(wrapper.find('.funnel-what-if').text()).toBe('改善後直通率 96.8%')
    await rows()[2].trigger('click')
    expect(live()).toContain('AOI，已取消選取')
    await wrapper.setProps({ selectable: 'single', selectedKeys: ['3'] })
    expect(wrapper.find('.funnel-what-if').text()).toBe('改善後直通率 93.0%')
    await rows()[1].trigger('click')
    expect(wrapper.emitted('update:selectedKeys')!.at(-1)).toEqual([['1']])
  })

  it('enUS：提示框與試算文字', async () => {
    wrapper = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(YieldFunnel, { steps, selectable: 'single', selectedKeys: ['2'] })) }, { attachTo: document.body })
    expect(wrapper.find('.funnel-what-if').text()).toBe('RTY if fixed 94.8%')
    await wrapper.findAll('.funnel-step')[2].find('.relative').trigger('mouseenter')
    expect(tip().text()).toContain('50 lost (50.0% of all loss)')
    expect(tip().text()).toContain('RTY 94.8% if this step reached 100%')
  })
})
