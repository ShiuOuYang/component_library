import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChordDiagram from '@/components/library/charts/ChordDiagram.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { chordLinksBelow, chordMatrix, chordMaxLink } from '@/components/library/charts/utils/chord'

const LINKS = [
  { source: '組裝', target: '測試', value: 30 },
  { source: '測試', target: '組裝', value: 12 },
  { source: '包裝', target: '組裝', value: 8 },
  { source: '測試', target: '包裝', value: 6 },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(ChordDiagram, { props: { links: LINKS, unit: 'h', ...props }, attachTo: document.body }))
const chart = () => w!.findComponent(ChordDiagram)
const ribbons = () => w!.findAll('path[data-ribbon]').map((r) => r.attributes('data-ribbon'))
const opacity = (k: string) => w!.find(`path[data-ribbon="${k}"]`).attributes('fill-opacity')

describe('ChordDiagram 明細面板', () => {
  it('選取對象後列出流出、流入、淨流量與往來對象；沒選時沒有面板', async () => {
    mountIt()
    expect(w!.find('[data-chord-detail]').exists()).toBe(false)
    await w!.find('path[data-group="0"]').trigger('click')
    expect(w!.find('[data-detail-totals]').text().replace(/\s+/g, ' ')).toBe('流出 30 h · 流入 20 h · 淨流量 \u221210 h')
    const partners = w!.findAll('[data-partner]')
    expect(partners.map((p) => p.attributes('data-partner'))).toEqual(['測試', '包裝'])
    expect(partners[0].attributes('aria-label')).toBe('測試：送出 30 h，收到 12 h')
    expect(partners[1].text().replace(/\s+/g, '')).toBe('包裝→0←8')
    await w!.find('path[data-group="2"]').trigger('click')
    expect(w!.find('[data-detail-totals]').text().replace(/\s+/g, ' ')).toBe('流出 8 h · 流入 6 h · 淨流量 \u22122 h')
  })

  it('點往來對象固定高亮兩者之間的帶子並送出 link-click；再點取消；換選取時清掉', async () => {
    mountIt({ selected: '組裝' })
    const p = w!.find('[data-partner="測試"]')
    await p.trigger('click')
    expect(p.attributes('aria-pressed')).toBe('true')
    expect(chart().emitted('link-click')![0][0]).toEqual({ source: '組裝', target: '測試', value: 30, reverse: 12 })
    expect(opacity('0|1')).toBe('0.9')
    expect(opacity('1|0')).toBe('0.9')
    expect(opacity('2|0')).toBe('0.08')
    expect(w!.find('p[aria-live]').text()).toBe('組裝 → 測試：30 h；測試 → 組裝：12 h')
    // 滑過其他對象時讓位
    await w!.find('path[data-group="2"]').trigger('mouseenter')
    expect(opacity('2|0')).toBe('0.85')
    await w!.find('[data-plot]').trigger('mouseleave')
    expect(opacity('2|0')).toBe('0.08')
    await p.trigger('click')
    expect(p.attributes('aria-pressed')).toBe('false')
    expect(opacity('2|0')).toBe('0.85')
    await p.trigger('click')
    await w!.setProps({ selected: '包裝' })
    expect(w!.find('[data-partner][aria-pressed="true"]').exists()).toBe(false)
  })

  it('Esc 分層：先收掉鍵盤所在，再取消固定的往來，最後取消選取；取消選取連結', async () => {
    mountIt({ selected: '組裝' })
    await w!.find('[data-partner="測試"]').trigger('click')
    const plot = w!.find('[data-plot]')
    await plot.trigger('keydown', { key: 'ArrowRight' })
    expect(w!.find('[data-tooltip]').exists()).toBe(true)
    await plot.trigger('keydown', { key: 'Escape' })
    expect(w!.find('[data-tooltip]').exists()).toBe(false)
    expect(w!.find('[data-partner][aria-pressed="true"]').exists()).toBe(true)
    await plot.trigger('keydown', { key: 'Escape' })
    expect(w!.find('[data-partner][aria-pressed="true"]').exists()).toBe(false)
    expect(chart().emitted('update:selected')).toBeUndefined()
    await plot.trigger('keydown', { key: 'Escape' })
    expect(chart().emitted('update:selected')![0]).toEqual([null])
    expect(w!.find('[data-chord-detail]').exists()).toBe(false)

    await w!.find('path[data-group="1"]').trigger('click')
    await w!.find('[data-clear-selection]').trigger('click')
    expect(chart().emitted('update:selected')!.at(-1)).toEqual([null])
    expect(w!.find('[data-chord-detail]').exists()).toBe(false)
  })

  it('detailPanel=false 不顯示面板', async () => {
    mountIt({ selected: '組裝', detailPanel: false })
    expect(w!.find('[data-chord-detail]').exists()).toBe(false)
  })
})

describe('ChordDiagram 最小流量', () => {
  it('滑桿隱藏較小的往來、顯示隱藏了多少、update:minValue；弧不變', async () => {
    mountIt({ thresholdControl: true })
    expect(w!.find('[data-threshold-info]').text()).toBe('全部顯示')
    const range = w!.find('[data-min-value]')
    expect(range.attributes('max')).toBe('30')
    const arcs = w!.findAll('path[data-group]').map((g) => g.attributes('d'))
    await range.setValue('10')
    expect(chart().emitted('update:minValue')![0]).toEqual([10])
    expect(ribbons()).toEqual(['0|1', '1|0'])
    expect(w!.find('[data-min-value-text]').text()).toBe('10 h')
    expect(w!.find('[data-threshold-info]').text()).toBe('隱藏 2 條較小的往來（合計 14 h，佔 25.0%）')
    expect(w!.find('p[aria-live]').text()).toBe('隱藏 2 條較小的往來（合計 14 h，佔 25.0%）')
    expect(w!.findAll('path[data-group]').map((g) => g.attributes('d'))).toEqual(arcs)
    expect((chart().vm as unknown as { hiddenLinks: () => unknown }).hiddenLinks()).toEqual({ count: 2, value: 14 })
  })

  it('v-model:minValue 初始值與外部更新；沒方向時一對兩邊都小才隱藏；setMinValue', async () => {
    mountIt({ minValue: 10, directed: false })
    expect(ribbons()).toHaveLength(1)
    expect(w!.find('[data-threshold-bar]').exists()).toBe(false)
    await w!.setProps({ minValue: 0 })
    expect(ribbons()).toHaveLength(3)
    ;(chart().vm as unknown as { setMinValue: (v: number) => void }).setMinValue(7)
    await nextTick()
    expect(ribbons()).toHaveLength(2)
    expect(chart().emitted('update:minValue')![0]).toEqual([7])
  })

  it('英文語系', async () => {
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChordDiagram, { links: LINKS, thresholdControl: true, selected: '組裝', minValue: 7 })) }, { attachTo: document.body })
    expect(w.find('[data-threshold-info]').text()).toBe('1 smaller link hidden (6, 10.7%)')
    expect(w.find('[data-detail-totals]').text().replace(/\s+/g, ' ')).toBe('Out 30 · In 20 · Net \u221210')
    expect(w.find('[data-clear-selection]').text()).toBe('Clear selection')
  })

  it('工具函式', () => {
    const d = chordMatrix(LINKS)
    expect(chordLinksBelow(d, 0)).toEqual({ count: 0, value: 0 })
    expect(chordLinksBelow(d, 10)).toEqual({ count: 2, value: 14 })
    expect(chordLinksBelow(d, 13, false)).toEqual({ count: 2, value: 14 })
    expect(chordLinksBelow(d, 31, false)).toEqual({ count: 3, value: 56 })
    expect(chordMaxLink(d)).toBe(30)
    expect(chordMaxLink(chordMatrix([{ source: 'a', target: 'b', value: 3 }, { source: 'b', target: 'a', value: 5 }]), false)).toBe(5)
  })
})
