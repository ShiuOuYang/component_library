import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, shallowReactive, type Component } from 'vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS, zhTW, type ChptLocale } from '@/components/library/shared/locale'
import { installFakeLayout, type FakeLayout } from './fakeLayout'
import { forgetLook, look } from './hoverSpots'
import { CHART_SAMPLES } from './samples'

/**
 * 執行中切換語言（ChptConfigProvider 的 locale），畫面要跟「一開始就是那個語言」的一模一樣：
 * 文字、數字格式、依文字寬度排的留白都要重算
 */
type Props = Record<string, unknown>

let layout: FakeLayout
beforeEach(() => {
  layout = installFakeLayout()
  layout.setBody(400)
  // 逾期、「現在」的線跟時間有關
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-02T12:00:00Z') })
})
afterEach(() => {
  forgetLook()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
const settle = async () => {
  await flushPromises()
  await layout.frames(3)
}

/** 掛載後照 change 改一次，回傳改完的畫面 */
async function shown(component: Component, state: { props: Props; locale?: ChptLocale }, change?: Partial<typeof state>): Promise<string> {
  const now = shallowReactive({ locale: zhTW, ...state })
  const wrapper = mount({ render: () => h('section', h(ChptConfigProvider, { locale: now.locale }, { default: () => h(component as never, now.props) })) }, { attachTo: document.body })
  await settle()
  if (change) {
    Object.assign(now, change)
    await settle()
  }
  const html = look(wrapper.element)
  forgetLook()
  wrapper.unmount()
  return html
}

const hasProp = (component: Component, name: string) => name in (component as unknown as { props: Props }).props

/** 不比這幾張：動畫關不掉，或會接著上次的位置排 */
const MOVING = ['FacetedChart', 'GridFacetChart', 'NetworkGraph']

describe('換語言', () => {
  it.each(CHART_SAMPLES.filter((s) => !MOVING.includes(s.name)).map((s) => s.name))('%s', async (name) => {
    const { component, props: sample } = CHART_SAMPLES.find((s) => s.name === name)!
    const props = { ...sample, ...(hasProp(component, 'animationDuration') ? { animationDuration: 0 } : {}) }
    expect(await shown(component, { props }, { locale: enUS })).toBe(await shown(component, { props, locale: enUS }))
  })
})
