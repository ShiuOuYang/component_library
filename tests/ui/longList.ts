/**
 * 很長的清單共用的測試：掛上假的排版（tests/shared/fakeList），捲動、按鍵盤，
 * 再確認只畫一部分時跟每一列都畫出來一樣。用在 longLists.spec.ts（選單、樹）、longCards.spec.ts（現場的卡片與清單）
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref, type Component } from 'vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { fakeList, type FakeListOptions } from '../shared/fakeList'

export const range = <T,>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i))
export const find = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
/** 看得到的文字；圖示的名稱（`chevron_right`）不算 */
export const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim().replace(/^[a-z_]+|[a-z_]+$/g, '')
export const settled = async () => {
  for (let i = 0; i < 6; i++) await nextTick()
}
export async function press(key: string, times = 1) {
  for (let i = 0; i < times; i++) {
    ;(document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await settled()
  }
}
export const click = async (el: HTMLElement) => {
  el.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
  el.focus({ preventScroll: true })
  el.click()
  await settled()
}

export interface Case {
  name: string
  component: Component
  props: (n: number) => Record<string, unknown>
  /** 清單、一列 */
  box: string
  row: string
  open?: () => HTMLElement
  /** 每一列都告訴報讀器總共幾項 */
  counts?: boolean
}
let wrapper: VueWrapper | undefined
export async function show(c: Case, n: number, props: Record<string, unknown> = {}, renderAll?: boolean, options?: FakeListOptions) {
  const layout = fakeList(options)
  const all = ref<Record<string, unknown>>({ ...c.props(n), ...props })
  const inner = () =>
    h(c.component as never, {
      ...all.value,
      'onUpdate:modelValue': (modelValue: unknown) => (all.value = { ...all.value, modelValue }),
      'onUpdate:checked': (checked: unknown) => (all.value = { ...all.value, checked }),
    })
  wrapper = mount({ render: () => (renderAll === undefined ? inner() : h(ChptConfigProvider, { renderAll }, inner)) }, { attachTo: document.body })
  await settled()
  if (c.open) await click(c.open())
  await layout.resized()
  await settled()
  const box = () => find(c.box)
  expect(box().closest('.hidden, [style*="display: none"]'), '清單有打開').toBeNull()
  return { wrapper, layout, all, box, rows: () => [...box().querySelectorAll<HTMLElement>(c.row)], to: async (y: number) => (layout.scroll(box(), y), await settled()) }
}
afterEach(() => {
  wrapper?.unmount()
  document.head.querySelectorAll('style').forEach((style) => style.remove())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

/** 每一個長清單都要做到的 */
export function drawsOnlyNearby(cases: Case[]): void {
  describe.each(cases)('$name', (c) => {
    it('一千筆只畫幾十列；捲動軸一樣長，捲到哪裡都不會露出空白', async () => {
      const { layout, box, rows, to } = await show(c, 1000)
      expect(rows().length).toBeGreaterThan(5)
      expect(rows().length).toBeLessThan(80)
      expect(layout.total(box())).toBe(32_000)
      for (const y of [300, 5000, 31_700, 0]) {
        await to(y)
        expect(layout.blank(box()), `捲到 ${y}`).toBe(0)
        expect(rows().length, `捲到 ${y}`).toBeLessThan(80)
      }
    })

    it('100 筆以內照樣全部畫，不多加屬性', async () => {
      const { box, rows } = await show(c, 100)
      expect(rows()).toHaveLength(100)
      expect(box().querySelector('[data-window-row], [data-window-gap]')).toBeNull()
      if (c.counts) expect(box().querySelector('[aria-setsize]')).toBeNull()
    })

    it('外面寫了 render-all：每一列都畫', async () => {
      const { rows } = await show(c, 300, {}, true)
      expect(rows()).toHaveLength(300)
    })

    it.runIf(c.counts)('報讀器知道總共幾項、現在第幾項', async () => {
      const { box, rows, to } = await show(c, 1000)
      await to(16_000)
      for (const row of rows()) {
        expect(row.getAttribute('aria-setsize')).toBe('1000')
        expect(Number(row.getAttribute('aria-posinset'))).toBe(Number(row.dataset.windowRow) + 1)
      }
      expect([...box().querySelectorAll('[data-window-gap]')].every((gap) => gap.getAttribute('aria-hidden') === 'true')).toBe(true)
    })
  })
}
