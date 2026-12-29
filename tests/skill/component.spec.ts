import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { ChptConfigProvider, ChptForm, ChptFormItem, enUS } from '@/components/library'
import { commit, compose, imeKey, type } from '../shared/ime'
import { focusedName, pressKey, settle } from '../shared/pressKey'
import { twin, useTwinClock } from '../shared/twin'
import ChptXxx from '../../.agents/skills/component-library/assets/ChptComponent.template.vue'

/**
 * AI 開發新元件時照抄的元件模板。規則測試（tests/shared 的 *Rules.spec.ts）看的是寫法，這裡看的是真的能用。
 *
 * 新元件的測試也照這份寫：從使用者的角度操作（打字、按鍵、焦點），用 tests/shared 的工具模擬輸入法與鍵盤。
 */
let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

/** 掛載；v-model 接起來，跟在頁面上用一樣 */
function show(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}): VueWrapper {
  const w: VueWrapper = mount(ChptXxx, {
    attachTo: document.body,
    props: { modelValue: '', 'onUpdate:modelValue': (v: string) => w.setProps({ modelValue: v }), ...props },
    slots: slots as never,
  })
  return (wrapper = w)
}
const field = () => document.querySelector('input')!
/** 在欄位裡按鍵（不是輸入法在用的）；回傳有沒有被元件用掉 */
async function press(key: string): Promise<boolean> {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  field().dispatchEvent(event)
  await settle()
  return event.defaultPrevented
}
const button = (name: string) => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent?.trim()) === name)

describe('元件模板 ChptXxx', () => {
  it('打字、按 Enter 或按鈕送出；空白時不能送', async () => {
    const w = show({}, { default: () => '查詢' })
    expect(button('查詢')!.disabled).toBe(true)
    await type(field(), 'WO-1')
    expect(w.props('modelValue')).toBe('WO-1')
    await pressKey(button('查詢'))
    await press('Enter')
    expect(w.emitted('submit')).toEqual([['WO-1'], ['WO-1']])
  })

  it('沒寫 v-model 也能用，畫面跟有寫的一樣', async () => {
    useTwinClock()
    const { changes, difference } = await twin(ChptXxx, { label: '工單號' })
    expect(difference).toBeNull()
    expect(changes).toBeGreaterThan(3)
  })

  it('外面沒收下時，維持原本的內容', async () => {
    const w = show({ modelValue: 'WO-1', 'onUpdate:modelValue': () => {} })
    await pressKey(button('清除'))
    expect(field().value).toBe('WO-1')
    expect(w.emitted('update:modelValue')).toEqual([['']])
  })

  it('注音選字的 Enter 不算送出；打到一半畫面更新，字還在', async () => {
    const w = show({ modelValue: 'A' })
    await compose(field(), 'ㄒ', 'ㄒㄧ')
    expect(await imeKey(field(), 'Enter')).toBe(false)
    await w.setProps({ label: '線別' })
    expect(field().value).toBe('Aㄒㄧ')
    await commit(field(), '線')
    expect(w.props('modelValue')).toBe('A線')
    expect(w.emitted('submit')).toBeUndefined()
  })

  it('放在表單裡按 Enter，不會連整張表單一起送出', async () => {
    show({ modelValue: 'A' })
    expect(await press('Enter')).toBe(true)
  })

  it('按 ✕ 清空後焦點在欄位；按下去才停用的按鈕，焦點留在原地', async () => {
    const w = show({ modelValue: 'A', label: '工單號' })
    await pressKey(button('清除'))
    expect(w.props('modelValue')).toBe('')
    expect(document.activeElement).toBe(field())

    await w.setProps({ modelValue: 'B', onSubmit: () => void w.setProps({ disabled: true }) })
    await pressKey(button('確定'))
    expect(focusedName()).toBe('確定')
    expect(button('確定')!.getAttribute('aria-disabled')).toBe('true')
  })

  it('停用時看得到內容，不能改、不能清、不能送', async () => {
    const w = show({ modelValue: 'A', disabled: true })
    expect(field().disabled).toBe(true)
    expect(field().value).toBe('A')
    expect(button('清除')).toBeUndefined()
    await pressKey(button('確定'))
    expect(w.emitted('submit')).toBeUndefined()
  })

  it('標籤、錯誤訊息跟欄位接在一起；class 等屬性加在最外層', async () => {
    const w = show({ label: '工單號', errorText: '找不到這張工單', class: 'mt-4', 'data-test': 'x' })
    expect(document.querySelector('label')!.htmlFor).toBe(field().id)
    expect(field().getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(field().getAttribute('aria-describedby')!)!.textContent).toBe('找不到這張工單')
    expect(document.querySelector('[role="alert"]')).not.toBeNull()
    expect(w.classes()).toContain('mt-4')
    expect(w.attributes('data-test')).toBe('x')
    await w.setProps({ errorText: '' })
    expect(field().getAttribute('aria-invalid')).toBeNull()
  })

  it('放進 ChptFormItem：標籤、必填、錯誤由它提供，自動接上', async () => {
    const model = reactive({ no: '' })
    const form = ref<{ validate: () => Promise<boolean> } | null>(null)
    const Page = defineComponent({
      render: () =>
        h(ChptForm, { ref: form, model, rules: { no: { required: true, message: '請填工單號' } } } as never, () =>
          h(ChptFormItem, { prop: 'no', label: '工單號' }, () => h(ChptXxx, { modelValue: model.no, 'onUpdate:modelValue': (v: string) => (model.no = v) })),
        ),
    })
    wrapper = mount(Page, { attachTo: document.body })
    expect(document.querySelector('label')!.htmlFor).toBe(field().id)
    expect(field().getAttribute('aria-required')).toBe('true')
    await form.value!.validate()
    await settle()
    expect(field().getAttribute('aria-invalid')).toBe('true')
    const said = field().getAttribute('aria-describedby')!.split(' ').map((id) => document.getElementById(id)?.textContent).join('')
    expect(said).toContain('請填工單號')
  })

  it('尺寸、文字跟著 ChptConfigProvider；自己給的尺寸優先', async () => {
    const at = (size?: string) => {
      wrapper?.unmount()
      wrapper = mount({ render: () => h(ChptConfigProvider, { size: 'lg', locale: enUS } as never, () => h(ChptXxx, { modelValue: 'A', size } as never)) }, { attachTo: document.body })
      return field().className
    }
    expect(at()).toContain('h-control-lg')
    expect(button('Clear')).toBeDefined()
    expect(button('OK')).toBeDefined()
    expect(at('xs')).toContain('h-control-xs')
  })

  it('focus()：從外面把游標放進欄位', () => {
    const w = show()
    ;(w.vm as unknown as { focus: () => void }).focus()
    expect(document.activeElement).toBe(field())
  })
})
