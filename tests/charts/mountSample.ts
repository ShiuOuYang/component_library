import { expect, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { CHART_SAMPLES } from './samples'

/**
 * 掛載一份圖表（測試自己負責 unmount）
 * @param extra 另外要給的 props；`update:*` 會接回來，像 v-model 一樣
 */
export async function mountSample(name: string, extra: Record<string, unknown> = {}): Promise<VueWrapper> {
  // jsdom 沒有版面；要等容器有大小才畫的圖表需要一個尺寸
  if (name === 'ParetoChart') vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 400))
  const s = CHART_SAMPLES.find((c) => c.name === name)!
  const sync = Object.fromEntries(Object.keys(extra).map((k) => [`onUpdate:${k}`, (v: unknown) => wrapper.setProps({ [k]: v })]))
  const wrapper: VueWrapper = mount(s.component, { props: { ...s.props, ...extra, ...sync }, attachTo: document.body })
  await flushPromises()
  if (name === 'ParetoChart') await vi.waitFor(() => expect(wrapper.find('.pc-svg').exists()).toBe(true), 3000)
  return wrapper
}
