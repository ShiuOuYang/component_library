import { afterEach, describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptDrawer from '@/components/library/ui/ChptDrawer.vue'

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  document.body.innerHTML = ''
})
function mountIt(props: Record<string, unknown> = {}) {
  w = mount(ChptDrawer, {
    props: { modelValue: true, title: '詳細資訊', ...props, 'onUpdate:modelValue': (v: boolean) => w!.setProps({ modelValue: v }) },
    slots: { default: () => h('input', { class: 'field' }), footer: () => h('button', { class: 'ok' }, '確認') },
    attachTo: document.body,
  })
  return w
}
const panel = () => document.querySelector('[role="dialog"]') as HTMLElement | null
const flush = async () => {
  await nextTick()
  await nextTick()
}

describe('ChptDrawer', () => {
  it('開啟時聚焦內容第一個欄位；dialog 名稱、四個方向的位置與尺寸上限', async () => {
    mountIt()
    await flush()
    expect(document.activeElement?.className).toBe('field')
    const p = panel()!
    expect(p.getAttribute('aria-modal')).toBe('true')
    expect(document.getElementById(p.getAttribute('aria-labelledby')!)!.textContent).toBe('詳細資訊')
    expect(p.className).toContain('right-0')
    expect(p.className).toEqual(expect.stringContaining('max-w-full'))
    expect(p.style.width).toBe('360px')
    await w!.setProps({ placement: 'bottom', size: '40%' })
    expect(panel()!.className).toContain('bottom-0')
    expect(panel()!.style.height).toBe('40%')
    await w!.setProps({ placement: 'left' })
    expect(panel()!.className).toContain('left-0')
    await w!.setProps({ placement: 'top' })
    expect(panel()!.className).toContain('top-0')
  })

  it('沒有標題時用 ariaLabel / 預設名稱', async () => {
    mountIt({ title: '', ariaLabel: '篩選條件' })
    await flush()
    expect(panel()!.getAttribute('aria-label')).toBe('篩選條件')
    await w!.setProps({ ariaLabel: undefined })
    expect(panel()!.getAttribute('aria-label')).toBeTruthy()
  })

  it('Escape、關閉鈕、遮罩都能關；maskClosable / closeOnEscape 可關掉', async () => {
    mountIt()
    await flush()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flush()
    expect(w!.emitted('close')).toHaveLength(1)
    expect(w!.props('modelValue')).toBe(false)
    await w!.setProps({ modelValue: true, maskClosable: false, closeOnEscape: false })
    await flush()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    ;(document.querySelector('[aria-hidden="true"].absolute') as HTMLElement).click()
    expect(w!.emitted('close')).toHaveLength(1)
    ;(document.querySelector('[role="dialog"] h3 + button') as HTMLElement).click()
    expect(w!.emitted('close')).toHaveLength(2)
  })

  it('關閉後外層不擋點擊；面板離場後整塊移除', async () => {
    mountIt()
    await flush()
    await w!.setProps({ modelValue: false })
    await flush()
    const wrap = document.querySelector('.fixed.inset-0.z-50')
    // 測試環境的 Transition 立即結束；瀏覽器裡要等滑出動畫。兩種情況下都不會留下擋點擊的外層
    expect(!wrap || wrap.classList.contains('pointer-events-none')).toBe(true)
    expect(panel()).toBeNull()
  })
})
