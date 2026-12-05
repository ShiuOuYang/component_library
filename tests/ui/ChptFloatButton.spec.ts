import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptFloatButton from '@/components/library/ui/ChptFloatButton.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const items = [
  { key: 'report', label: '回報異常', icon: 'report' },
  { key: 'scan', label: '掃描條碼', icon: 'qr_code_scanner' },
  { key: 'call', label: '呼叫支援', icon: 'call', disabled: true },
  { key: 'note', label: '新增備註' },
]

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})
function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptFloatButton, { props: { items, ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}
const trigger = (w: VueWrapper) => w.find('[data-float-trigger]')
const menu = (w: VueWrapper) => w.find('[data-float-menu]')
const isOpen = (w: VueWrapper) => trigger(w).attributes('aria-expanded') === 'true' && (menu(w).element as HTMLElement).style.display !== 'none'
const active = () => document.activeElement?.getAttribute('data-float-item')
const key = (w: VueWrapper, k: string) => w.find('[data-float-button]').trigger('keydown', { key: k })
async function clickWith(w: VueWrapper, detail: number) {
  trigger(w).element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail }))
  await nextTick()
}
async function keyOn(el: Element | null, k: string) {
  el?.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
  await nextTick()
}

describe('ChptFloatButton', () => {
  it('結構：主按鈕名稱、haspopup、選單與項目角色', () => {
    const w = mountIt()
    const t = trigger(w)
    expect(t.attributes('aria-label')).toBe('快捷動作')
    expect(t.attributes('aria-haspopup')).toBe('menu')
    expect(t.attributes('aria-expanded')).toBe('false')
    expect(t.attributes('aria-controls')).toBe(menu(w).attributes('id'))
    expect(menu(w).attributes('role')).toBe('menu')
    expect(menu(w).attributes('aria-orientation')).toBe('vertical')
    const its = w.findAll('[role="menuitem"]')
    // 沒有圖示的項目以第一個字代替圖示（aria-hidden），名稱仍是完整文字
    expect(its.map((e) => e.element.lastElementChild?.textContent)).toEqual(['回報異常', '掃描條碼', '呼叫支援', '新增備註'])
    expect(its.every((e) => e.attributes('tabindex') === '-1')).toBe(true)
    expect(its[2].attributes('aria-disabled')).toBe('true')
    expect(isOpen(w)).toBe(false)
  })

  it('滑鼠點開 / 點外面收合，v-model:open', async () => {
    const w = mountIt()
    await clickWith(w, 1)
    expect(isOpen(w)).toBe(true)
    expect(w.emitted('update:open')?.[0]).toEqual([true])
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    await nextTick()
    expect(isOpen(w)).toBe(false)
    expect(w.emitted('update:open')?.at(-1)).toEqual([false])
  })

  it('鍵盤：Enter 開啟聚焦第一項、方向鍵沿展開方向移動、Home / End、Esc 回主按鈕', async () => {
    const w = mountIt()
    ;(trigger(w).element as HTMLElement).focus()
    await clickWith(w, 0)
    await nextTick()
    expect(isOpen(w)).toBe(true)
    expect(active()).toBe('report')
    // 預設往上展開：ArrowUp 下一項，ArrowDown 上一項，會循環
    await keyOn(document.activeElement, 'ArrowUp')
    expect(active()).toBe('scan')
    await keyOn(document.activeElement, 'ArrowDown')
    await keyOn(document.activeElement, 'ArrowDown')
    expect(active()).toBe('note')
    await keyOn(document.activeElement, 'Home')
    expect(active()).toBe('report')
    await keyOn(document.activeElement, 'End')
    expect(active()).toBe('note')
    await keyOn(document.activeElement, 'Escape')
    expect(isOpen(w)).toBe(false)
    expect(document.activeElement).toBe(trigger(w).element)
  })

  it('主按鈕上按方向鍵：往展開方向開第一項、反方向開最後一項', async () => {
    const w = mountIt({ placement: 'top-left' })
    expect(menu(w).attributes('aria-orientation')).toBe('vertical')
    ;(trigger(w).element as HTMLElement).focus()
    await keyOn(trigger(w).element, 'ArrowDown')
    await nextTick()
    expect(active()).toBe('report')
    await keyOn(document.activeElement, 'Escape')
    await keyOn(trigger(w).element, 'ArrowUp')
    await nextTick()
    expect(active()).toBe('note')
  })

  it('選項目：送出 select、收合、焦點回主按鈕；停用項目不動作', async () => {
    const w = mountIt()
    await clickWith(w, 1)
    await w.find('[data-float-item="call"]').trigger('click')
    expect(w.emitted('select')).toBeUndefined()
    expect(isOpen(w)).toBe(true)
    await w.find('[data-float-item="scan"]').trigger('click')
    expect(w.emitted('select')?.[0]?.[0]).toMatchObject({ key: 'scan' })
    expect(isOpen(w)).toBe(false)
    expect(document.activeElement).toBe(trigger(w).element)
  })

  it('Tab 離開元件時收合', async () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    const w = mountIt()
    await clickWith(w, 0)
    await nextTick()
    w.find('[data-float-item="report"]').element.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: outside }))
    await nextTick()
    expect(isOpen(w)).toBe(false)
  })

  it('沒有 items：一般按鈕，送出 click、沒有選單屬性', async () => {
    const w = mountIt({ items: [], label: '回報異常', icon: 'report' })
    const t = trigger(w)
    expect(t.attributes('aria-haspopup')).toBeUndefined()
    expect(t.attributes('aria-expanded')).toBeUndefined()
    expect(t.attributes('title')).toBe('回報異常')
    expect(menu(w).exists()).toBe(false)
    await t.trigger('click')
    expect(w.emitted('click')).toHaveLength(1)
    await key(w, 'Escape')
  })

  it('位置、橫向展開只顯示圖示、strategy', () => {
    const w = mountIt({ placement: 'bottom-left', direction: 'right', strategy: 'absolute', offsetX: 16, offsetY: 8 })
    const root = w.find('[data-float-button]')
    expect(root.classes()).toContain('absolute')
    expect((root.element as HTMLElement).style.left).toBe('16px')
    expect((root.element as HTMLElement).style.bottom).toBe('8px')
    expect(menu(w).attributes('aria-orientation')).toBe('horizontal')
    const first = w.find('[data-float-item="report"]')
    expect(first.attributes('aria-label')).toBe('回報異常')
    expect(first.attributes('title')).toBe('回報異常')
    const fixed = mountIt()
    expect(fixed.find('[data-float-button]').classes()).toContain('fixed')
  })

  it('受控 open 與英文語系', async () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptFloatButton, { items, open: true })) }, { attachTo: document.body })
    mounted.push(w)
    await nextTick()
    expect(w.find('[data-float-trigger]').attributes('aria-label')).toBe('Quick actions')
    expect(w.find('[data-float-trigger]').attributes('aria-expanded')).toBe('true')
  })
})
