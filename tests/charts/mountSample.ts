import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { CHART_SAMPLES } from './samples'

/**
 * 掛載一份圖表（測試自己負責 unmount）
 * @param extra 另外要給的 props；`update:*` 會接回來，像 v-model 一樣（自己寫了 `onUpdate:*` 的用自己的）
 */
export async function mountSample(name: string, extra: Record<string, unknown> = {}, slots?: Record<string, unknown>): Promise<VueWrapper> {
  const s = CHART_SAMPLES.find((c) => c.name === name)!
  const sync = Object.fromEntries(Object.keys(extra).map((k) => [`onUpdate:${k}`, (v: unknown) => wrapper.setProps({ [k]: v })]))
  const wrapper: VueWrapper = mount(s.component, { props: { ...s.props, ...sync, ...extra }, slots: slots as never, attachTo: document.body })
  await flushPromises()
  return wrapper
}
