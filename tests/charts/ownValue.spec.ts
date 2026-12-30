import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { modelsOf, twin, useTwinClock, type Props } from '../shared/twin'
import { CHART_SAMPLES } from './samples'

/**
 * 沒綁 v-model:selected、v-model:hidden-series… 的圖表，點了一樣有反應：畫面、送出的事件都跟有綁的相同
 */
type Sample = (typeof CHART_SAMPLES)[number]
const defs = (s: Sample) => (s.component as unknown as { props: Record<string, { type: unknown; default?: unknown }> }).props
/** 可以開的功能都打開，才有按鈕、圖形可以按 */
function everythingOn(s: Sample): Props {
  const off = Object.entries(defs(s)).filter(([name, def]) => [def.type].flat().includes(Boolean) && def.default === false && !/^(auto|include|loading|readonly|clustered|directed|flip|reverse|limit|animat)/.test(name))
  const many = defs(s).selectable?.type === String ? { selectable: 'multiple' } : {}
  return { ...Object.fromEntries(off.map(([name]) => [name, true])), ...many, ...s.props }
}
/** 只能用拖的 */
const DRAGGED = ['GaugeChart']
const PLAN: Record<string, { seed?: number }> = { ControlChart: { seed: 2 } }
const samples = CHART_SAMPLES.filter((s) => modelsOf(s.component).length && !DRAGGED.includes(s.name)).map((s) => [s.name, s] as const)

describe('圖表沒寫 v-model 也能用', () => {
  beforeEach(() => {
    useTwinClock()
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 640, 360))
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('有樣本可以看', () => expect(samples.length).toBeGreaterThan(70))

  it.each(samples)('%s', async (name, sample) => {
    const { changes, difference } = await twin(sample.component, everythingOn(sample), PLAN[name])
    expect(difference).toBeNull()
    expect(changes).toBeGreaterThan(2)
  }, 20_000)
})
