/* eslint-disable vue/one-component-per-file -- 測試裡就地定義多個浮層元件 */
import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref, useTemplateRef } from 'vue'
import { mount } from '@vue/test-utils'
import { useOverlay } from '@/components/library/shared/useOverlay'

const mounted = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

/** 標題列（關閉鈕）+ 內容 + 頁尾，跟 Modal / Drawer 的結構相同 */
function makeOverlay(options = {}, { body = () => [h('input', { class: 'field' })], footer = true } = {}) {
  const open = ref(false)
  const Component = defineComponent({
    setup() {
      const panel = useTemplateRef('panel')
      useOverlay(() => open.value, panel, options)
      return () =>
        open.value
          ? h('div', { ref: 'panel', tabindex: '-1', class: 'panel' }, [
              h('button', { class: 'close' }, 'x'),
              h('div', { 'data-overlay-body': '' }, body()),
              footer ? h('div', { 'data-overlay-body': '' }, [h('button', { class: 'ok' }, 'ok')]) : null,
            ])
          : null
    },
  })
  const wrapper = mount(Component, { attachTo: document.body })
  mounted.push(wrapper)
  return { wrapper, open }
}
function trigger() {
  const btn = document.createElement('button')
  btn.className = 'trigger'
  document.body.appendChild(btn)
  btn.focus()
  return btn
}
const active = () => document.activeElement?.className

describe('useOverlay 初始焦點與 moveFocus', () => {
  it('優先聚焦 data-overlay-body 裡第一個元素（不是標題列的關閉鈕）；內容沒有時退到頁尾', async () => {
    trigger()
    const a = makeOverlay()
    a.open.value = true
    await nextTick()
    await nextTick()
    expect(active()).toBe('field')
    a.open.value = false
    await nextTick()
    const b = makeOverlay({}, { body: () => [h('p', '說明')] })
    b.open.value = true
    await nextTick()
    await nextTick()
    expect(active()).toBe('ok')
  })

  it('autofocus / data-autofocus 優先於一切；沒有 data-overlay-body 時照舊聚焦第一個', async () => {
    trigger()
    const a = makeOverlay({}, { body: () => [h('input', { class: 'field' }), h('input', { class: 'pick', 'data-autofocus': '' })] })
    a.open.value = true
    await nextTick()
    await nextTick()
    expect(active()).toBe('pick')
    a.open.value = false
    await nextTick()
    const Plain = defineComponent({
      setup() {
        const panel = useTemplateRef('panel')
        const open = ref(true)
        useOverlay(() => open.value, panel, {})
        return () => h('div', { ref: 'panel' }, [h('button', { class: 'close' }, 'x'), h('input', { class: 'field' })])
      },
    })
    mounted.push(mount(Plain, { attachTo: document.body }))
    await nextTick()
    await nextTick()
    expect(active()).toBe('close')
  })

  it('moveFocus: true + trapFocus: false：移入並歸還焦點，但不困住 Tab', async () => {
    const btn = trigger()
    const a = makeOverlay({ trapFocus: false, moveFocus: true })
    a.open.value = true
    await nextTick()
    await nextTick()
    expect(active()).toBe('field')
    const last = document.querySelector('.ok')
    last.focus()
    const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    document.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(false)
    a.open.value = false
    await nextTick()
    expect(document.activeElement).toBe(btn)
  })

  it('trapFocus: false 且沒指定 moveFocus：照舊不動焦點', async () => {
    const btn = trigger()
    const a = makeOverlay({ trapFocus: false })
    a.open.value = true
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(btn)
  })

  it('關閉時焦點已經在浮層外（使用者點了別處）就不搶回來', async () => {
    const btn = trigger()
    const other = document.createElement('input')
    document.body.appendChild(other)
    const a = makeOverlay({ trapFocus: false, moveFocus: true })
    a.open.value = true
    await nextTick()
    await nextTick()
    other.focus()
    a.open.value = false
    await nextTick()
    expect(document.activeElement).toBe(other)
    expect(document.activeElement).not.toBe(btn)
  })
})
