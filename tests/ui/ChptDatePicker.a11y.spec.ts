import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptDatePicker from '@/components/library/ui/ChptDatePicker.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

/** 標籤關聯、語系化的按鈕名稱、錯誤關聯、鍵盤關閉選單後的焦點 */

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
})
async function mountPicker(props: Record<string, unknown>, locale?: typeof enUS) {
  const picker = () => h(ChptDatePicker, props)
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, picker) : picker()) }, { attachTo: document.body })
  await vi.dynamicImportSettled()
  await flushPromises()
  await nextTick()
  return wrapper
}
const input = () => document.querySelector('input.dp__input') as HTMLInputElement

describe('ChptDatePicker 無障礙', () => {
  it('label 以 for 關聯到輸入框，輸入框名稱用 label（不是套件預設的英文）', async () => {
    await mountPicker({ label: '出貨日' })
    const label = document.querySelector('label') as HTMLLabelElement
    expect(input().id).toBeTruthy()
    expect(label.htmlFor).toBe(input().id)
    expect(input().getAttribute('aria-label')).toBe('出貨日')
  })

  it('沒有 label 時用 placeholder；選單按鈕名稱走語系', async () => {
    const w = await mountPicker({ placeholder: '選擇出貨日' })
    expect(input().getAttribute('aria-label')).toBe('選擇出貨日')
    const labels = w.findComponent({ name: 'VueDatePicker' }).props('ariaLabels') as Record<string, unknown>
    expect(labels.prevMonth).toBe('上個月')
    expect(labels.openMonthsOverlay).toBe('選擇月份')
    expect((labels.incrementValue as (u: string) => string)('minutes')).toBe('增加分鐘')
  })

  it('英文語系', async () => {
    const w = await mountPicker({}, enUS)
    const labels = w.findComponent({ name: 'VueDatePicker' }).props('ariaLabels') as Record<string, unknown>
    expect(labels.nextMonth).toBe('Next month')
    expect(labels.input).toBe('Select date')
  })

  it('errorText：輸入框 aria-invalid、aria-describedby 指向錯誤訊息；清掉錯誤後移除', async () => {
    wrapper = mount(ChptDatePicker, { props: { label: '出貨日', errorText: '必填' }, attachTo: document.body })
    await vi.dynamicImportSettled()
    await flushPromises()
    await nextTick()
    const err = document.querySelector('[role="alert"]') as HTMLElement
    expect(input().getAttribute('aria-invalid')).toBe('true')
    expect(input().getAttribute('aria-describedby')).toBe(err.id)
    expect(err.textContent).toBe('必填')

    await wrapper.setProps({ errorText: '' })
    await nextTick()
    expect(input().hasAttribute('aria-invalid')).toBe(false)
    expect(input().hasAttribute('aria-describedby')).toBe(false)
  })

  it('在選單內或用鍵盤關閉後焦點回到輸入框；滑鼠點外面關閉時不搶焦點', async () => {
    const w = await mountPicker({ label: '出貨日' })
    const dp = w.findComponent({ name: 'VueDatePicker' })
    const root = input().closest('.flex-col') as HTMLElement

    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    ;(document.activeElement as HTMLElement | null)?.blur()
    dp.vm.$emit('closed')
    expect(document.activeElement).toBe(input())

    input().blur()
    root.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    dp.vm.$emit('closed')
    expect(document.activeElement).toBe(document.body)

    // 焦點還在選單裡（在選單內關閉，滑鼠也一樣）：拉回輸入框
    const menu = document.createElement('div')
    menu.className = 'dp__menu'
    menu.tabIndex = -1
    document.body.appendChild(menu)
    menu.focus()
    dp.vm.$emit('closed')
    expect(document.activeElement).toBe(input())
    menu.remove()

    // 使用者已經 Tab 到別的欄位：不動
    const other = document.createElement('input')
    document.body.appendChild(other)
    other.focus()
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
    dp.vm.$emit('closed')
    expect(document.activeElement).toBe(other)
  })
})
