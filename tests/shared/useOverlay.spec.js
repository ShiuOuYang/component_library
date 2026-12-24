/* eslint-disable vue/one-component-per-file -- 測試裡就地定義多個浮層元件 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, useTemplateRef } from 'vue'
import { mount } from '@vue/test-utils'
import { useOverlay } from '@/components/library/shared/useOverlay'

/** 最小的測試用浮層：一個容器 + 兩顆可聚焦按鈕 */
function makeOverlay(options = {}) {
  const onEscape = vi.fn()
  const open = ref(true)

  const Component = defineComponent({
    setup() {
      const panel = useTemplateRef('panel')
      useOverlay(() => open.value, panel, { onEscape, ...options })
      return () =>
        open.value
          ? h('div', { ref: 'panel', tabindex: '-1' }, [
              h('button', { class: 'first' }, '第一顆'),
              h('button', { class: 'last' }, '最後一顆'),
            ])
          : null
    },
  })

  const wrapper = mount(Component, { attachTo: document.body })
  return { wrapper, onEscape, open }
}

function pressKey(key, init = {}) {
  document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, ...init }))
}

describe('useOverlay', () => {
  describe('Escape 堆疊', () => {
    it('只有最上層會收到 Escape', async () => {
      const a = makeOverlay()
      const b = makeOverlay()
      await nextTick()

      pressKey('Escape')
      expect(b.onEscape).toHaveBeenCalledTimes(1)
      expect(a.onEscape).not.toHaveBeenCalled()

      a.wrapper.unmount()
      b.wrapper.unmount()
    })

    it('最上層關閉後，Escape 換由下一層接手', async () => {
      const a = makeOverlay()
      const b = makeOverlay()
      await nextTick()

      b.wrapper.unmount()
      pressKey('Escape')
      expect(a.onEscape).toHaveBeenCalledTimes(1)

      a.wrapper.unmount()
    })

    it('closeOnEscape 回傳 false 時不呼叫 onEscape', async () => {
      const { wrapper, onEscape } = makeOverlay({ closeOnEscape: () => false })
      await nextTick()

      pressKey('Escape')
      expect(onEscape).not.toHaveBeenCalled()

      wrapper.unmount()
    })

    it('closeOnEscape 每次按鍵即時求值', async () => {
      const allow = ref(false)
      const { wrapper, onEscape } = makeOverlay({ closeOnEscape: () => allow.value })
      await nextTick()

      pressKey('Escape')
      expect(onEscape).not.toHaveBeenCalled()

      allow.value = true
      pressKey('Escape')
      expect(onEscape).toHaveBeenCalledTimes(1)

      wrapper.unmount()
    })
  })

  describe('Escape：裡面的控制項先用', () => {
    /** 背景頁面的監聽器：浮層開著時不該收到 Escape */
    const background = vi.fn()
    beforeEach(() => {
      background.mockClear()
      document.addEventListener('keydown', background)
    })
    afterEach(() => {
      document.removeEventListener('keydown', background)
      document.body.innerHTML = ''
    })

    function pressOn(el, init = {}) {
      const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init })
      el.dispatchEvent(e)
      return e
    }
    const button = (o) => o.wrapper.element

    it.each(['preventDefault', 'stopPropagation'])('控制項用 %s 表示用掉了：這次不關，下一次才關', async (signal) => {
      const o = makeOverlay()
      await nextTick()
      const first = button(o).querySelector('.first')
      let menuOpen = true
      first.addEventListener('keydown', (e) => {
        if (!menuOpen) return
        menuOpen = false
        e[signal]()
      })

      pressOn(first)
      expect(menuOpen).toBe(false)
      expect(o.onEscape).not.toHaveBeenCalled()
      expect(background).not.toHaveBeenCalled()

      const second = pressOn(first)
      expect(o.onEscape).toHaveBeenCalledTimes(1)
      expect(second.defaultPrevented).toBe(true)
      expect(background).not.toHaveBeenCalled()
      o.wrapper.unmount()
    })

    it('輸入法選字中的 Escape 只取消選字', async () => {
      const o = makeOverlay()
      await nextTick()
      const first = button(o).querySelector('.first')
      pressOn(first, { isComposing: true })
      pressOn(first, { keyCode: 229 })
      expect(o.onEscape).not.toHaveBeenCalled()
      pressOn(first)
      expect(o.onEscape).toHaveBeenCalledTimes(1)
      o.wrapper.unmount()
    })

    it('巢狀：在上層按只關上層，不論上層的 DOM 在不在下層裡面', async () => {
      const outer = makeOverlay()
      const inner = makeOverlay()
      await nextTick()
      pressOn(button(inner).querySelector('.first'))
      expect([outer, inner].map((o) => o.onEscape.mock.calls.length)).toEqual([0, 1])

      button(outer).appendChild(button(inner))
      pressOn(button(inner).querySelector('.first'))
      expect([outer, inner].map((o) => o.onEscape.mock.calls.length)).toEqual([0, 2])

      // 焦點被程式移回下層：一樣歸最上層
      pressOn(button(outer).querySelector('.first'))
      expect([outer, inner].map((o) => o.onEscape.mock.calls.length)).toEqual([0, 3])
      inner.wrapper.unmount()
      outer.wrapper.unmount()
    })

    it('焦點在傳送到別處的選單裡：選單用掉就不關，沒用掉才關最上層', async () => {
      const o = makeOverlay()
      await nextTick()
      const popup = document.createElement('div')
      popup.innerHTML = '<button type="button">選項</button>'
      document.body.appendChild(popup)
      const use = (e) => e.preventDefault()
      popup.addEventListener('keydown', use)
      pressOn(popup.firstElementChild)
      expect(o.onEscape).not.toHaveBeenCalled()

      popup.removeEventListener('keydown', use)
      pressOn(popup.firstElementChild)
      expect(o.onEscape).toHaveBeenCalledTimes(1)
      o.wrapper.unmount()
    })

    it('沒有遮罩的多個視窗：關掉焦點所在的那一個', async () => {
      const a = makeOverlay({ trapFocus: false })
      const b = makeOverlay({ trapFocus: false })
      await nextTick()
      pressOn(button(a).querySelector('.first'))
      expect([a, b].map((o) => o.onEscape.mock.calls.length)).toEqual([1, 0])
      pressOn(button(b).querySelector('.first'))
      expect([a, b].map((o) => o.onEscape.mock.calls.length)).toEqual([1, 1])
      a.wrapper.unmount()
      b.wrapper.unmount()
    })

    it('不能用 Escape 關的對話框：背景頁面也收不到；沒有遮罩的視窗則讓頁面照常處理', async () => {
      const modal = makeOverlay({ closeOnEscape: () => false })
      await nextTick()
      pressOn(button(modal).querySelector('.first'))
      expect(modal.onEscape).not.toHaveBeenCalled()
      expect(background).not.toHaveBeenCalled()
      modal.wrapper.unmount()

      const tool = makeOverlay({ closeOnEscape: () => false, trapFocus: false })
      await nextTick()
      pressOn(button(tool).querySelector('.first'))
      expect(tool.onEscape).not.toHaveBeenCalled()
      expect(background).toHaveBeenCalledTimes(1)
      tool.wrapper.unmount()
    })

    it('關閉後不再攔截；重新開啟時又有作用', async () => {
      const o = makeOverlay()
      await nextTick()
      o.open.value = false
      await nextTick()
      const page = document.createElement('button')
      document.body.appendChild(page)
      expect(pressOn(page).defaultPrevented).toBe(false)
      expect(background).toHaveBeenCalledTimes(1)

      o.open.value = true
      await nextTick()
      await nextTick()
      pressOn(button(o).querySelector('.first'))
      expect(o.onEscape).toHaveBeenCalledTimes(1)
      o.wrapper.unmount()
    })
  })

  describe('背景捲動鎖', () => {
    it('開啟時鎖定，關閉後還原原本的值', async () => {
      document.body.style.overflow = 'scroll'

      const { wrapper } = makeOverlay()
      await nextTick()
      expect(document.body.style.overflow).toBe('hidden')

      wrapper.unmount()
      expect(document.body.style.overflow).toBe('scroll')

      document.body.style.overflow = ''
    })

    it('以引用計數處理巢狀浮層', async () => {
      const a = makeOverlay()
      const b = makeOverlay()
      await nextTick()

      b.wrapper.unmount()
      expect(document.body.style.overflow).toBe('hidden')

      a.wrapper.unmount()
      expect(document.body.style.overflow).toBe('')
    })

    it('lockScroll=false 時不動 body', async () => {
      const { wrapper } = makeOverlay({ lockScroll: false })
      await nextTick()
      expect(document.body.style.overflow).toBe('')
      wrapper.unmount()
    })
  })

  describe('焦點管理', () => {
    it('開啟時把焦點移入浮層第一個可聚焦元素', async () => {
      const { wrapper } = makeOverlay()
      await nextTick()
      await nextTick()

      expect(document.activeElement).toBe(document.querySelector('button.first'))
      wrapper.unmount()
    })

    it('關閉後焦點歸還給開啟前的元素', async () => {
      const trigger = document.createElement('button')
      document.body.appendChild(trigger)
      trigger.focus()
      expect(document.activeElement).toBe(trigger)

      const { wrapper } = makeOverlay()
      await nextTick()
      await nextTick()
      expect(document.activeElement).not.toBe(trigger)

      wrapper.unmount()
      expect(document.activeElement).toBe(trigger)

      trigger.remove()
    })

    it('initialFocus 可指定聚焦目標', async () => {
      const { wrapper } = makeOverlay({
        initialFocus: () => document.querySelector('button.last'),
      })
      await nextTick()
      await nextTick()

      expect(document.activeElement).toBe(document.querySelector('button.last'))
      wrapper.unmount()
    })

    it('Tab 在最後一個元素上會繞回第一個', async () => {
      const { wrapper } = makeOverlay()
      await nextTick()
      await nextTick()

      const last = document.querySelector('button.last')
      last.focus()
      pressKey('Tab')

      expect(document.activeElement).toBe(document.querySelector('button.first'))
      wrapper.unmount()
    })

    /** 回歸：原本只有 Shift+Tab 會把跑到浮層外的焦點拉回來，正向 Tab 不會 */
    it('焦點被程式移到浮層外時，Tab 也會拉回浮層第一個元素', async () => {
      const outside = document.createElement('button')
      document.body.appendChild(outside)
      const { wrapper } = makeOverlay()
      await nextTick()
      await nextTick()

      outside.focus()
      pressKey('Tab')

      expect(document.activeElement).toBe(document.querySelector('button.first'))
      wrapper.unmount()
      outside.remove()
    })

    it('Shift+Tab 在第一個元素上會繞到最後一個', async () => {
      const { wrapper } = makeOverlay()
      await nextTick()
      await nextTick()

      document.querySelector('button.first').focus()
      pressKey('Tab', { shiftKey: true })

      expect(document.activeElement).toBe(document.querySelector('button.last'))
      wrapper.unmount()
    })

    /** 回歸：一排分頁只有選中的那一個走得到，原本把後面 tabindex="-1" 的當成最後一個，Tab 就走出視窗了 */
    it('Tab 走不到的按鈕（tabindex="-1"）不列入焦點循環', async () => {
      const Component = defineComponent({
        setup() {
          const panel = useTemplateRef('panel')
          useOverlay(() => true, panel, { onEscape: vi.fn() })
          return () =>
            h('div', { ref: 'panel', tabindex: '-1' }, [
              h('button', { class: 'close' }, '關閉'),
              h('button', { role: 'tab', class: 'chosen', tabindex: '0' }, '選中的分頁'),
              h('button', { role: 'tab', tabindex: '-1' }, '另一個分頁'),
            ])
        },
      })
      const wrapper = mount(Component, { attachTo: document.body })
      await nextTick()
      await nextTick()

      document.querySelector('button.chosen').focus()
      pressKey('Tab')
      expect(document.activeElement).toBe(document.querySelector('button.close'))
      pressKey('Tab', { shiftKey: true })
      expect(document.activeElement).toBe(document.querySelector('button.chosen'))
      wrapper.unmount()
    })

    it('隱藏與停用的元素不列入焦點循環', async () => {
      // 證明改用「檢查隱藏原因」不是單純放寬條件：
      // hidden / display:none / aria-hidden / disabled 都必須被排除。
      const onEscape = vi.fn()
      const Component = defineComponent({
        setup() {
          const panel = useTemplateRef('panel')
          useOverlay(() => true, panel, { onEscape })
          return () =>
            h('div', { ref: 'panel', tabindex: '-1' }, [
              h('button', { class: 'visible-a' }, 'A'),
              h('button', { class: 'is-hidden', hidden: true }, '被 hidden 隱藏'),
              h('button', { class: 'is-none', style: 'display:none' }, '被 display:none 隱藏'),
              h('button', { class: 'is-aria', 'aria-hidden': 'true' }, '被 aria-hidden 隱藏'),
              h('button', { class: 'is-disabled', disabled: true }, '停用'),
              h('div', { style: 'display:none' }, [
                h('button', { class: 'in-hidden-parent' }, '祖先被隱藏'),
              ]),
              h('button', { class: 'visible-b' }, 'B'),
            ])
        },
      })

      const wrapper = mount(Component, { attachTo: document.body })
      await nextTick()
      await nextTick()

      // 第一個可聚焦的應該是 visible-a
      expect(document.activeElement).toBe(document.querySelector('button.visible-a'))

      // 從 visible-b（最後一個可見的）按 Tab 應繞回 visible-a，
      // 中間所有隱藏 / 停用的都被跳過
      document.querySelector('button.visible-b').focus()
      pressKey('Tab')
      expect(document.activeElement).toBe(document.querySelector('button.visible-a'))

      wrapper.unmount()
    })

    it('trapFocus=false 時不介入 Tab', async () => {
      const { wrapper } = makeOverlay({ trapFocus: false })
      await nextTick()
      await nextTick()

      const last = document.querySelector('button.last')
      last.focus()
      pressKey('Tab')

      // 沒有被攔截，焦點留在原處交給瀏覽器預設行為
      expect(document.activeElement).toBe(last)
      wrapper.unmount()
    })
  })

  it('浮層全部關閉後解除全域 keydown 監聽，再開啟時重新綁定', async () => {
    const add = vi.spyOn(document, 'addEventListener')
    const remove = vi.spyOn(document, 'removeEventListener')
    const a = makeOverlay()
    await nextTick()
    a.wrapper.unmount()
    expect(remove).toHaveBeenCalledWith('keydown', expect.any(Function), true)

    add.mockClear()
    const b = makeOverlay()
    await nextTick()
    expect(add).toHaveBeenCalledWith('keydown', expect.any(Function), true)
    pressKey('Escape')
    expect(b.onEscape).toHaveBeenCalledTimes(1)
    b.wrapper.unmount()
    add.mockRestore()
    remove.mockRestore()
  })

  it('元件卸載時會離開堆疊，不留下殘存的監聽', async () => {
    const { wrapper, onEscape } = makeOverlay()
    await nextTick()

    wrapper.unmount()
    pressKey('Escape')
    expect(onEscape).not.toHaveBeenCalled()
  })
})
