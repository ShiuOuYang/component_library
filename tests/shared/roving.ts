import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, shallowRef, type Component } from 'vue'

/**
 * 節點、卡片、一列一列用方向鍵走的元件：停在某一個上時資料更新了，焦點還在它身上；
 * 它不見了就停在外框，方向鍵從它的位置接著走，不回到第一個（shared/useKeepFocus.ts）
 */
export interface Roving {
  component: unknown
  /** 用這幾個編號（K1、K2…）組出資料 */
  props: (ids: string[]) => Record<string, unknown>
  /** 停得住的那一種 */
  item: string
  /** 下一個、上一個 */
  next: string
  prev: string
  /** 先按這個，才走到有編號的那一排 */
  first?: string
  /** 畫出來之前要準備的（卡片的位置） */
  before?: () => void
}

const ID = /K\d/
const settle = async () => {
  await flushPromises()
  for (let i = 0; i < 4; i++) await nextTick()
}

export function describeRoving(cases: Record<string, Roving>): void {
  let wrapper: VueWrapper | undefined
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200)
    vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(600)
    Element.prototype.scrollIntoView ??= () => {}
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  /** 停在哪一個；沒有焦點是空字串，停在外面那一層是「外框」 */
  function at(c: Roving): string {
    const el = document.activeElement
    if (!el || el === document.body) return ''
    if (!el.matches(c.item)) return '外框'
    const name = [el.getAttribute('aria-label'), el.closest('tr, li')?.textContent, el.textContent].find((text) => text && ID.test(text))
    return name?.match(ID)?.[0] ?? '沒有編號的'
  }
  async function press(key: string): Promise<void> {
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    await settle()
  }
  /** 用鍵盤走到 K3 */
  async function stopAtK3(c: Roving): Promise<(ids: string[]) => Promise<void>> {
    c.before?.()
    const ids = shallowRef(['K1', 'K2', 'K3', 'K4', 'K5'])
    wrapper = mount({ render: () => h(c.component as Component, c.props(ids.value)) }, { attachTo: document.body })
    await settle()
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    ;[...document.querySelectorAll<HTMLElement>(c.item)].find((el) => el.tabIndex === 0)!.focus()
    if (c.first) await press(c.first)
    for (let i = 0; i < 7 && at(c) !== 'K3'; i++) await press(c.next)
    expect(at(c)).toBe('K3')
    return async (now) => {
      ids.value = now
      await settle()
    }
  }

  describe.each(Object.entries(cases))('%s', (_, c) => {
    it('前面多了一個、順序倒過來：還是停在同一個', async () => {
      const update = await stopAtK3(c)
      const el = document.activeElement
      await update(['K0', 'K1', 'K2', 'K3', 'K4', 'K5'])
      expect([at(c), document.activeElement === el]).toEqual(['K3', true])
      await update(['K5', 'K4', 'K3', 'K2', 'K1'])
      expect(at(c)).toBe('K3')
    })

    it('停著的那一個不見了：停在外框，方向鍵從它的位置接著走', async () => {
      for (const [key, to] of [[c.next, 'K4'], [c.prev, 'K2']]) {
        const update = await stopAtK3(c)
        await update(['K0', 'K1', 'K2', 'K4', 'K5'])
        expect(at(c)).toBe('外框')
        await press(key)
        expect(at(c)).toBe(to)
        wrapper!.unmount()
        wrapper = undefined
      }
    })

    it('停著的那一個不見了：Tab 也從那裡接著走', async () => {
      const update = await stopAtK3(c)
      await update(['K0', 'K1', 'K2', 'K4', 'K5'])
      await press('Tab')
      expect(at(c)).toBe('K4')
    })
  })
}
