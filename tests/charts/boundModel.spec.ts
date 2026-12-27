import { afterEach, describe, expect, it } from 'vitest'
import type { Component } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { CyclePlotChart, DendrogramChart, DotPlotChart, StackedBarChart, SurvivalChart } from '@/components/library/charts'
import { CHART_SAMPLES } from './samples'

/** 綁了 v-model 的圖表：外面把值傳回來時，選到一半的、念出來的都要對 */
let w: VueWrapper | undefined
afterEach(() => w?.unmount())
function bind(component: Component, model: string, props: Record<string, unknown> = {}) {
  const sample = CHART_SAMPLES.find((s) => s.component === component)!
  const chart = mount(component, { props: { ...sample.props, [model]: null, ...props, [`onUpdate:${model}`]: (v: unknown) => chart.setProps({ [model]: v }) }, attachTo: document.body })
  w = chart
  return chart
}

describe('綁了 v-model 的圖表', () => {
  it.each([
    ['StackedBarChart', StackedBarChart],
    ['DotPlotChart', DotPlotChart],
    ['CyclePlotChart', CyclePlotChart],
  ] as [string, Component][])('%s：兩個比較只清掉一邊，另一邊還在；清除才兩邊都空', async (_, component) => {
    const chart = bind(component, 'compare', { comparable: true })
    const side = (name: 'from' | 'to') => chart.find<HTMLSelectElement>(`[data-compare-${name}]`)
    const options = [...side('from').element.options].map((o) => o.value).filter(Boolean)
    const [a, b] = [options[0], options.at(-1)!]
    const now = () => [side('from').element.value, side('to').element.value]
    await side('from').setValue(a)
    await side('to').setValue(b)
    expect(chart.props('compare')).toEqual([a, b])
    await side('from').setValue('')
    await flushPromises()
    expect(chart.props('compare')).toBeNull()
    expect(now()).toEqual(['', b])
    await side('from').setValue(a)
    expect(chart.props('compare')).toEqual([a, b])
    await chart.find('[data-clear-compare]').trigger('click')
    await flushPromises()
    expect(now()).toEqual(['', ''])
  })

  it('DendrogramChart：移動切線後念的是新的群數', async () => {
    const chart = bind(DendrogramChart, 'cutHeight', { cuttable: true })
    const groups = (text: string) => /(\d+) 群/.exec(text)?.[1]
    const said = new Set<string | undefined>()
    for (const key of ['+', '-', '-']) {
      await chart.find('[data-plot]').trigger('keydown', { key })
      await flushPromises()
      const shown = groups(chart.find('[data-cluster-count]').text())
      expect(shown).toBeDefined()
      expect(groups(chart.find('[aria-live]').text())).toBe(shown)
      said.add(shown)
    }
    expect(said.size).toBeGreaterThan(1)
  })

  it('SurvivalChart：:selected="null" 只送事件、圖上不標；沒寫就會標', async () => {
    const { props } = CHART_SAMPLES.find((s) => s.component === SurvivalChart)!
    const pressed = async (extra: Record<string, unknown>) => {
      const chart = mount(SurvivalChart, { props: { ...props, ...extra } })
      const legend = chart.find('[data-legend="A"]')
      await legend.trigger('click')
      expect(chart.emitted('update:selected')).toEqual([['A']])
      return legend.attributes('aria-pressed')
    }
    expect(await pressed({ selected: null })).toBe('false')
    expect(await pressed({})).toBe('true')
  })
})
