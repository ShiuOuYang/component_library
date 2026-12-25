import { afterEach, describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptModal from '@/components/library/ui/ChptModal.vue'

/** 開啟時的初始焦點、window 模式的焦點陷阱與歸還、巢狀對話框 */

const wrappers: VueWrapper[] = []
afterEach(() => {
  wrappers.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})
const flush = async () => {
  await nextTick()
  await nextTick()
}
function trigger() {
  const btn = document.createElement('button')
  btn.className = 'trigger'
  document.body.appendChild(btn)
  btn.focus()
  return btn
}
async function mountModal(props: Record<string, unknown> = {}) {
  const w = mount(ChptModal, {
    props: { modelValue: true, title: '編輯', ...props },
    slots: { default: () => h('input', { class: 'field' }), footer: () => h('button', { class: 'ok' }, 'ok') },
    attachTo: document.body,
  })
  wrappers.push(w)
  await flush()
  return w
}
function tab(shift = false) {
  const ev = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: shift, bubbles: true, cancelable: true })
  document.dispatchEvent(ev)
  return ev
}

describe('ChptModal 焦點', () => {
  it('dialog：聚焦內容的第一個欄位，而不是標題列的關閉鈕', async () => {
    trigger()
    await mountModal()
    expect(document.activeElement?.className).toBe('field')
  })

  it('內容裡的 autofocus 優先', async () => {
    trigger()
    const w = mount(ChptModal, {
      props: { modelValue: true, title: '編輯' },
      slots: { default: () => [h('input', { class: 'field' }), h('input', { class: 'pick', autofocus: true })] },
      attachTo: document.body,
    })
    wrappers.push(w)
    await flush()
    expect(document.activeElement?.className).toBe('pick')
  })

  it('window（有遮罩）：焦點移進視窗、Tab 困在裡面、關閉後還給觸發鈕', async () => {
    const btn = trigger()
    const w = await mountModal({ mode: 'window', backdropOpacity: 0.3 })
    expect(document.activeElement?.className).toBe('field')
    // 最後一個是右下角改大小的把手
    ;(document.querySelector('.cursor-se-resize') as HTMLElement).focus()
    expect(tab().defaultPrevented).toBe(true)
    await w.setProps({ modelValue: false })
    await flush()
    expect(document.activeElement).toBe(btn)
  })

  it('window（無遮罩、非模態）：焦點移進去但不困住 Tab；關閉後還回去', async () => {
    const btn = trigger()
    const w = await mountModal({ mode: 'window', backdropOpacity: 0 })
    expect(document.querySelector('[role="dialog"]')!.getAttribute('aria-modal')).toBe('false')
    expect(document.activeElement?.className).toBe('field')
    ;(document.querySelector('.ok') as HTMLElement).focus()
    expect(tab().defaultPrevented).toBe(false)
    await w.setProps({ modelValue: false })
    await flush()
    expect(document.activeElement).toBe(btn)
  })

  it('標題列預設用主題色（深色模式會跟著翻）', async () => {
    await mountModal({ mode: 'window' })
    const header = document.querySelector('[role="dialog"] .cursor-move') as HTMLElement
    expect(header.className).toContain('from-accent-subtle')
    expect(header.className).toContain('to-surface-secondary')
    expect(header.className).not.toMatch(/primary-(50|100)\b/)
  })
})

describe('巢狀對話框', () => {
  it('Escape 只關最上層，焦點回到下層對話框裡開啟它的按鈕；再按一次才關下層', async () => {
    const outerOpen = ref(true)
    const innerOpen = ref(false)
    const Host = defineComponent({
      setup() {
        return () => [
          h(ChptModal, { modelValue: outerOpen.value, 'onUpdate:modelValue': (v: boolean) => (outerOpen.value = v), title: '外層' }, {
            default: () => h('button', { class: 'open-inner', onClick: () => (innerOpen.value = true) }, 'open'),
          }),
          h(ChptModal, { modelValue: innerOpen.value, 'onUpdate:modelValue': (v: boolean) => (innerOpen.value = v), title: '內層' }, {
            default: () => h('input', { class: 'inner-field' }),
          }),
        ]
      },
    })
    trigger()
    wrappers.push(mount(Host, { attachTo: document.body }))
    await flush()
    expect(document.activeElement?.className).toBe('open-inner')
    ;(document.activeElement as HTMLElement).click()
    await flush()
    expect(document.activeElement?.className).toBe('inner-field')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(innerOpen.value).toBe(false)
    expect(outerOpen.value).toBe(true)
    expect(document.activeElement?.className).toBe('open-inner')

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(outerOpen.value).toBe(false)
    expect(document.activeElement?.className).toBe('trigger')
  })
})
