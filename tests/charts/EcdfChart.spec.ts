import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import EcdfChart from '@/components/library/charts/EcdfChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

// A：1～10；B：6～15（只重疊一半）
const A = Array.from({ length: 10 }, (_, i) => ({ s: 'A 廠', v: i + 1 }))
const B = Array.from({ length: 10 }, (_, i) => ({ s: 'B 廠', v: i + 6 }))
const C = Array.from({ length: 10 }, (_, i) => ({ s: 'C 廠', v: i + 3 }))

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))

function mountIt(props: Record<string, unknown> = {}) {
  const ev: Record<string, unknown[]> = {}
  const push = (n: string) => (v: unknown) => (ev[n] ??= []).push(v)
  const w = mount(EcdfChart, {
    attachTo: document.body,
    props: {
      data: [...A, ...B],
      valueField: 'v',
      groupField: 's',
      width: 640,
      height: 340,
      ...props,
      onValueHover: push('hover'),
      onGroupClick: push('group'),
      'onUpdate:selected': push('selected'),
      'onUpdate:probe': push('probe'),
    },
  })
  mounted.push(w)
  return { w, ev }
}

function at(w: VueWrapper, x: number, type = 'mousemove') {
  w.find('[data-hit]').element.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX: x, clientY: 100 }))
  return nextTick()
}
/** 數值 v 在畫面上的 x（從刻度反推） */
function xOf(w: VueWrapper, v: number): number {
  const ticks = w.findAll('[data-x-tick]').map((t) => ({ v: Number(t.text()), x: Number(t.attributes('x')) }))
  const [a, b] = [ticks[0], ticks[ticks.length - 1]]
  return a.x + ((v - a.v) / (b.v - a.v)) * (b.x - a.x)
}

describe('EcdfChart', () => {
  it('每組一條階梯線與信賴帶；圖例寫出 n 與中位數；KS 檢定與最大差距', () => {
    const { w } = mountIt({ title: '拉力' })
    expect(w.findAll('[data-line]').map((p) => p.attributes('data-line'))).toEqual(['A 廠', 'B 廠'])
    expect(w.findAll('[data-band]')).toHaveLength(2)
    expect(w.find('[data-legend="A 廠"]').text()).toBe('A 廠（n 10，中位數 5）')
    // 在 5 時 A 已 50%、B 為 0% → D = 0.5
    expect(w.find('[data-ks]').text()).toMatch(/^KS 檢定（A 廠 對 B 廠）D = 0\.500，p = 0\.\d{3}/)
    expect(w.find('[data-ks-gap]').exists()).toBe(true)
    expect(w.findAll('[data-y-tick]').map((t) => t.text())).toEqual(['0%', '25%', '50%', '75%', '100%'])
    expect(w.find('svg').attributes('aria-label')).toContain('拉力：2 組，共 20 筆')
    expect(w.find('table').text()).toContain('P50')
    expect(mountIt({ showBand: false }).w.find('[data-band]').exists()).toBe(false)
  })

  it('分得很開時 KS 顯著；只有一組時沒有 KS', () => {
    const far = mountIt({ data: [...A, ...A.map((d) => ({ s: 'X', v: d.v + 50 }))] })
    expect(far.w.find('[data-ks]').text()).toContain('分布不同')
    const one = mountIt({ data: A, groupField: '' })
    expect(one.w.find('[data-ks]').exists()).toBe(false)
    expect(one.w.find('[data-legend]').exists()).toBe(false)
    expect(one.w.findAll('[data-line]')).toHaveLength(1)
  })

  it('規格界限：線與各組實際超出比例', () => {
    const { w } = mountIt({ specLimits: { lsl: 3, usl: 12 } })
    expect(w.findAll('[data-spec]').map((g) => g.attributes('data-spec'))).toEqual(['lsl', 'usl'])
    const texts = w.findAll('[data-spec-text]').map((s) => s.text())
    // A：1、2 低於 3（20%）；B：13、14、15 超出 12（30%）
    expect(texts).toEqual(['A 廠：低於 LSL 20%、超出 USL 0%', 'B 廠：低於 LSL 0%、超出 USL 30%'])
  })

  it('滑過：游標線與各組累積比例；點圖面固定數值線', async () => {
    const { w, ev } = mountIt({ unit: 'N' })
    await at(w, xOf(w, 8))
    expect(ev.hover[0]).toBe(8)
    expect(w.findAll('[data-hover-dot]')).toHaveLength(2)
    const tip = w.find('[data-tooltip]').text()
    expect(tip).toContain('≤ 8 N')
    expect(tip).toContain('A 廠')
    expect(tip).toContain('80%')
    expect(tip).toContain('3 / 10 筆')
    await at(w, xOf(w, 8), 'click')
    expect(ev.probe).toEqual([8])
    expect(w.find('[data-probe-text]').text()).toContain('≤ 8 N：A 廠 80%、B 廠 30%')
    expect(w.findAll('[data-probe-line] circle')).toHaveLength(2)
    await w.find('[data-clear-probe]').trigger('click')
    expect(ev.probe[1]).toBeNull()
    expect(w.find('[data-probe-line]').exists()).toBe(false)
    await w.setProps({ probe: 10 })
    expect(w.find('[data-probe-text]').text()).toContain('A 廠 100%、B 廠 50%')
    w.find('svg').element.dispatchEvent(new MouseEvent('mouseleave'))
    await nextTick()
    expect(ev.hover[ev.hover.length - 1]).toBeNull()
  })

  it('圖例強調一組；三組以上時 KS 拿強調組對其餘', async () => {
    const { w, ev } = mountIt({ data: [...A, ...B, ...C] })
    expect(w.find('[data-ks]').exists()).toBe(false)
    await w.find('[data-legend="B 廠"]').trigger('click')
    expect(ev.group).toHaveLength(1)
    expect(ev.selected).toEqual(['B 廠'])
    expect(w.find('[data-legend="B 廠"]').attributes('aria-pressed')).toBe('true')
    expect(w.find('[data-line="A 廠"]').attributes('stroke-opacity')).toBe('0.25')
    expect(w.find('[data-ks]').text()).toContain('B 廠 對 其餘')
    await w.find('[data-legend="B 廠"]').trigger('click')
    expect(ev.selected[1]).toBeNull()
  })

  it('鍵盤：左右沿數值、上下換組、Enter 固定、Esc 分層', async () => {
    const { w, ev } = mountIt()
    const svg = w.find('svg')
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(ev.hover[0]).toBe(1)
    await svg.trigger('keydown', { key: 'End' })
    expect(ev.hover[1]).toBe(10)
    expect(w.find('p[aria-live]').text()).toBe('≤ 10：A 廠 100%、B 廠 50%')
    await svg.trigger('keydown', { key: 'Enter' })
    expect(ev.probe).toEqual([10])
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect(ev.selected).toEqual(['A 廠'])
    await svg.trigger('keydown', { key: 'ArrowDown' })
    expect(ev.selected[1]).toBe('B 廠')
    // 換成沿 B 的值移動：10 之後是 11
    await svg.trigger('keydown', { key: 'ArrowRight' })
    expect(ev.hover[ev.hover.length - 1]).toBe(11)
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.hover[ev.hover.length - 1]).toBeNull()
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.probe[1]).toBeNull()
    await svg.trigger('keydown', { key: 'Escape' })
    expect(ev.selected[2]).toBeNull()
  })

  it('資料更新時游標留在同一個數值，比例照新的資料算；那個數值已經在圖外才收起', async () => {
    const { w, ev } = mountIt({ groups: ['B 廠', 'A 廠'] })
    await at(w, xOf(w, 8))
    const tip = () => w.find('[role="tooltip"]')
    expect(tip().text()).toBe('≤ 8B 廠30%，3 / 10 筆A 廠80%，8 / 10 筆')
    await w.setProps({ groups: ['B 廠', 'A 廠'] })
    expect(w.find('[data-crosshair]').exists()).toBe(true)
    // C：3～12，8 以下有 6 筆
    await w.setProps({ groups: null, data: [...A, ...C] })
    expect(tip().text()).toBe('≤ 8A 廠80%，8 / 10 筆C 廠60%，6 / 10 筆')
    expect(ev.hover).toHaveLength(1)
    await w.setProps({ data: A.map((d) => ({ ...d, v: d.v + 100 })) })
    expect(w.find('[data-crosshair]').exists()).toBe(false)
    expect(tip().exists()).toBe(false)
    expect(ev.hover.slice(-1)).toEqual([null])
  })

  it('expose、空資料、英文', () => {
    const { w } = mountIt()
    const vm = w.vm as unknown as { groups: () => unknown[]; ks: () => { d: number }; at: (x: number) => { share: number }[] }
    expect(vm.groups()).toHaveLength(2)
    expect(vm.ks().d).toBe(0.5)
    expect(vm.at(8).map((r) => r.share)).toEqual([0.8, 0.3])
    expect(mountIt({ data: [] }).w.text()).toContain('沒有資料')
    expect(mountIt({ data: [], emptyText: '尚無量測' }).w.text()).toContain('尚無量測')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(EcdfChart, { data: [...A, ...B], valueField: 'v', groupField: 's' })) }, { attachTo: document.body })
    mounted.push(en)
    expect(en.find('[data-ks]').text()).toMatch(/^KS test \(A 廠 vs B 廠\) D = 0\.500/)
  })
})
