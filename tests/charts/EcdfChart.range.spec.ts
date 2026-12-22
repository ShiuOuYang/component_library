import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import EcdfChart from '@/components/library/charts/EcdfChart.vue'
import { ecdfBetween } from '@/components/library'

const DATA = [...Array.from({ length: 10 }, (_, i) => ({ s: 'A', v: i + 1 })), ...Array.from({ length: 10 }, (_, i) => ({ s: 'B', v: i + 6 }))]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) =>
  (w = mount(EcdfChart, { props: { data: DATA, groupField: 's', valueField: 'v', width: 640, height: 340, xDomain: [0, 20], unit: 'mm', ...props }, attachTo: document.body }))
const emitted = (n: string) => (w!.emitted(n) ?? []).map((e) => e[0])
const live = () => w!.find('p[aria-live]').text()
const text = () => w!.find('[data-range-text]').text()
const key = (k: string, shiftKey = false) => w!.find('[data-plot]').trigger('keydown', { key: k, shiftKey })
function xOf(v: number): number {
  const ticks = w!.findAll('[data-x-tick]').map((t) => ({ v: Number(t.text()), x: Number(t.attributes('x')) }))
  const [a, b] = [ticks[0], ticks[ticks.length - 1]]
  return a.x + ((v - a.v) / (b.v - a.v)) * (b.x - a.x)
}
const ev = (type: string, clientX: number) => new MouseEvent(type, { clientX, clientY: 100, button: 0, bubbles: true })
async function drag(a: number, b: number): Promise<void> {
  const hit = w!.find('[data-hit]').element
  hit.dispatchEvent(ev('pointerdown', a))
  window.dispatchEvent(ev('pointermove', b))
  window.dispatchEvent(ev('pointerup', b))
  hit.dispatchEvent(ev('click', b))
  await nextTick()
}

describe('EcdfChart 分位數線、數值範圍', () => {
  it('ecdfBetween 含兩端，重複值也算對', () => {
    const s = [1, 2, 2, 2, 3, 5]
    expect(ecdfBetween(s, 2, 3)).toBeCloseTo(4 / 6)
    expect(ecdfBetween(s, 2, 2)).toBeCloseTo(3 / 6)
    expect(ecdfBetween(s, 1, 5)).toBe(1)
    expect(ecdfBetween(s, 3.5, 4)).toBe(0)
    expect(ecdfBetween(s, 5, 1)).toBe(0)
    expect(ecdfBetween([], 0, 1)).toBe(0)
  })

  it('分位數切換：各組的值與最大相差、每組一條落線；再點一次取消；不合理的分位數忽略', async () => {
    mountIt({ quantileSelectable: true, quantiles: [0.9, 0.5, 0.5, 2] })
    expect(w!.findAll('[data-quantile]').map((b) => b.text())).toEqual(['P50', 'P90'])
    await w!.find('[data-quantile="0.9"]').trigger('click')
    expect(emitted('update:quantile')).toEqual([0.9])
    expect(w!.find('[data-quantile-text]').text()).toBe('P90：A 9 mm、B 14 mm，最大相差 5 mm')
    expect(live()).toBe('P90：A 9 mm、B 14 mm，最大相差 5 mm')
    expect(w!.findAll('[data-quantile-drop]')).toHaveLength(2)
    await w!.find('[data-quantile="0.9"]').trigger('click')
    expect(emitted('update:quantile')).toEqual([0.9, null])
    expect(w!.find('[data-quantile-line]').exists()).toBe(false)
    await w!.setProps({ quantile: 1 })
    expect(w!.find('[data-quantile-text]').exists()).toBe(false)
  })

  it('拖曳選一段（吸附到資料值），不會同時放數值線；只是點一下仍放數值線', async () => {
    mountIt({ rangeSelectable: true })
    expect(w!.find('[data-range-hint]').exists()).toBe(true)
    await drag(xOf(10) + 2, xOf(6) - 2)
    expect(emitted('update:range')).toEqual([[6, 10]])
    expect(text()).toBe('6～10 mm 之間：A 50%、B 50%')
    expect(w!.find('[data-range-band]').exists()).toBe(true)
    expect(w!.emitted('update:probe')).toBeUndefined()
    // 手抖 2px 不算拖曳
    await drag(xOf(8), xOf(8) + 2)
    expect(emitted('update:range')).toHaveLength(1)
    expect(emitted('update:probe')).toEqual([8])
    await w!.find('[data-clear-range]').trigger('click')
    expect(emitted('update:range')[1]).toBeNull()
    expect(live()).toBe('已取消選段')
  })

  it('Shift + 方向鍵選段、Esc 分層取消；range 內容沒變時保留使用者選的；between 與 setRange', async () => {
    mountIt({ rangeSelectable: true, range: [1, 3] })
    expect(text()).toBe('1～3 mm 之間：A 30%、B 0%')
    await key('Home')
    await key('ArrowRight', true)
    await w!.setProps({ range: [1, 3], title: 'x' })
    expect(text()).toContain('1～2 mm')
    await key('Escape')
    expect(w!.find('[data-range-text]').exists()).toBe(true)
    await key('Escape')
    expect(w!.find('[data-range-text]').exists()).toBe(false)
    const vm = w!.vm as unknown as { between: (a: number, b: number) => unknown; setRange: (r: [number, number] | null) => void }
    expect(vm.between(6, 10)).toEqual([{ key: 'A', share: 0.5 }, { key: 'B', share: 0.5 }])
    vm.setRange([11, 20])
    await nextTick()
    expect(text()).toBe('11～20 mm 之間：A 0%、B 50%')
    // 沒開選段時拖曳等同一般點擊
    w!.unmount()
    mountIt()
    await drag(xOf(6), xOf(10))
    expect(w!.emitted('update:range')).toBeUndefined()
    expect(emitted('update:probe')).toEqual([10])
  })
})
