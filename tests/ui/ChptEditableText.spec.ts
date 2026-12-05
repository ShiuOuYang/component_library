import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, ref } from 'vue'
import ChptEditableText from '@/components/library/ui/ChptEditableText.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
})

/** 掛一個受控的 ChptEditableText（v-model 真的會更新），旁邊放一顆外部按鈕當「點到外面」 */
function mountIt(props: Record<string, unknown> = {}, initial = '一號線') {
  const value = ref(initial)
  const events: Record<string, unknown[][]> = {}
  const rec = (n: string) => (...a: unknown[]) => (events[n] ??= []).push(a)
  const Host = defineComponent({
    setup: () => () =>
      h('div', [
        h(ChptEditableText, {
          label: '產線名稱',
          ...props,
          modelValue: value.value,
          'onUpdate:modelValue': (v: string) => (value.value = v),
          onChange: rec('change'),
          onEdit: rec('edit'),
          onCancel: rec('cancel'),
        }),
        h('button', { type: 'button', 'data-outside': '' }, '外部'),
      ]),
  })
  const w = mount(Host, { attachTo: document.body })
  mounted.push(w)
  const displayBtn = () => w.find('[data-editable-display]')
  const field = () => w.find<HTMLInputElement>('[data-editable-field]')
  const startEdit = async () => {
    await displayBtn().trigger('click')
    await nextTick()
  }
  return { w, value, events, displayBtn, field, startEdit }
}
const active = () => document.activeElement
/** 無障礙名稱：不含 aria-hidden 的內容（圖示的字型文字不算） */
function accName(el: Element): string {
  const clone = el.cloneNode(true) as Element
  clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove())
  return (clone.textContent ?? '').trim()
}

describe('ChptEditableText', () => {
  it('顯示：文字本身是按鈕，名稱以文字開頭再補「編輯 ○○」', () => {
    const { displayBtn } = mountIt()
    expect(displayBtn().element.tagName).toBe('BUTTON')
    expect(displayBtn().attributes('type')).toBe('button')
    expect(accName(displayBtn().element)).toBe('一號線，編輯產線名稱')
  })

  it('點一下進入編輯：輸入框聚焦並全選、名稱「編輯產線名稱」', async () => {
    const { field, events, startEdit } = mountIt()
    await startEdit()
    expect(field().exists()).toBe(true)
    expect(active()).toBe(field().element)
    expect(field().attributes('aria-label')).toBe('編輯產線名稱')
    expect(field().element.selectionStart).toBe(0)
    expect(field().element.selectionEnd).toBe(3)
    expect(events.edit).toHaveLength(1)
  })

  it('Enter 儲存（去頭尾空白）、送 change(新, 舊)、焦點回到文字', async () => {
    const { field, value, events, displayBtn, startEdit } = mountIt()
    await startEdit()
    await field().setValue('  二號線 ')
    await field().trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(value.value).toBe('二號線')
    expect(events.change).toEqual([['二號線', '一號線']])
    expect(field().exists()).toBe(false)
    expect(active()).toBe(displayBtn().element)
  })

  it('值沒變不送 change；注音選字中的 Enter 不儲存', async () => {
    const { field, events, startEdit } = mountIt()
    await startEdit()
    await field().setValue('一號')
    await field().trigger('keydown', { key: 'Enter', isComposing: true })
    expect(field().exists()).toBe(true)
    await field().setValue('一號線')
    await field().trigger('keydown', { key: 'Enter' })
    await nextTick()
    expect(events.change).toBeUndefined()
    expect(field().exists()).toBe(false)
  })

  it('Esc 取消：還原、送 cancel、不往外冒泡（Modal 不會跟著關）', async () => {
    const { w, field, value, events, displayBtn, startEdit } = mountIt()
    let bubbled = false
    w.element.addEventListener('keydown', () => (bubbled = true))
    await startEdit()
    await field().setValue('亂打')
    await field().trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(value.value).toBe('一號線')
    expect(events.cancel).toHaveLength(1)
    expect(events.change).toBeUndefined()
    expect(bubbled).toBe(false)
    expect(active()).toBe(displayBtn().element)
  })

  it('✓ / ✕ 按鈕：mousedown 不搶焦點，點了才儲存 / 取消', async () => {
    const { w, field, value, startEdit } = mountIt()
    await startEdit()
    await field().setValue('三號線')
    const save = w.find('[data-editable-save]')
    expect(save.attributes('aria-label')).toBe('儲存')
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    save.element.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    await save.trigger('click')
    expect(value.value).toBe('三號線')
    await w.find('[data-editable-display]').trigger('click')
    await nextTick()
    await field().setValue('不要')
    await w.find('[data-editable-cancel]').trigger('click')
    expect(value.value).toBe('三號線')
  })

  it('焦點移到 ✓ 不算離開（Tab 走得到）；移到外面才儲存，且不搶回焦點', async () => {
    const { w, field, value, startEdit } = mountIt()
    await startEdit()
    await field().setValue('四號線')
    const save = w.find('[data-editable-save]')
    await field().trigger('focusout', { relatedTarget: save.element })
    expect(field().exists()).toBe(true)
    const outside = w.find('[data-outside]')
    ;(outside.element as HTMLElement).focus()
    await field().trigger('focusout', { relatedTarget: outside.element })
    await nextTick()
    await nextTick()
    expect(value.value).toBe('四號線')
    expect(field().exists()).toBe(false)
    expect(active()).toBe(outside.element)
  })

  it('blurAction=cancel：點到外面就取消', async () => {
    const { field, value, events, startEdit } = mountIt({ blurAction: 'cancel' })
    await startEdit()
    await field().setValue('不算')
    await field().trigger('focusout', { relatedTarget: null })
    expect(value.value).toBe('一號線')
    expect(events.cancel).toHaveLength(1)
  })

  it('required：空白時留在編輯、錯誤以 aria-describedby 連到輸入框；修好後可存', async () => {
    const { w, field, value, startEdit } = mountIt({ required: true })
    await startEdit()
    await field().setValue('   ')
    await field().trigger('keydown', { key: 'Enter' })
    const err = w.find('[data-editable-error]')
    expect(err.text()).toBe('不可空白')
    expect(field().attributes('aria-invalid')).toBe('true')
    expect(field().attributes('aria-describedby')).toBe(err.attributes('id'))
    expect(active()).toBe(field().element)
    // 驗證不過時點到外面：留在編輯，不把焦點拉回來
    const outside = w.find('[data-outside]').element as HTMLElement
    outside.focus()
    await field().trigger('focusout', { relatedTarget: outside })
    expect(field().exists()).toBe(true)
    expect(active()).toBe(outside)
    await field().setValue('五號線')
    await field().trigger('keydown', { key: 'Enter' })
    expect(value.value).toBe('五號線')
  })

  it('validate 自訂規則', async () => {
    const { w, field, value, startEdit } = mountIt({ validate: (v: string) => (v.length > 4 ? '最多 4 個字' : true) })
    await startEdit()
    await field().setValue('非常長的產線名稱')
    await field().trigger('keydown', { key: 'Enter' })
    expect(w.find('[data-editable-error]').text()).toBe('最多 4 個字')
    expect(value.value).toBe('一號線')
  })

  it('multiline：Enter 換行不存、Ctrl+Enter 儲存，保留換行', async () => {
    const { field, value, startEdit } = mountIt({ multiline: true }, '第一行')
    await startEdit()
    expect(field().element.tagName).toBe('TEXTAREA')
    await field().setValue('第一行\n第二行')
    await field().trigger('keydown', { key: 'Enter' })
    expect(field().exists()).toBe(true)
    await field().trigger('keydown', { key: 'Enter', ctrlKey: true })
    expect(value.value).toBe('第一行\n第二行')
  })

  it('空值顯示 placeholder；disabled 不能進入編輯', async () => {
    const { displayBtn, field } = mountIt({ placeholder: '請輸入產線名稱', disabled: true }, '')
    expect(displayBtn().text()).toContain('請輸入產線名稱')
    expect(displayBtn().attributes('disabled')).toBeDefined()
    await displayBtn().trigger('click')
    expect(field().exists()).toBe(false)
    const { displayBtn: d2 } = mountIt({}, '')
    expect(d2().text()).toContain('（未填寫）')
  })

  it('tag / size：可當標題；英文語系', () => {
    const w = mount(ChptEditableText, { props: { modelValue: 'Line 1', tag: 'h2', size: 'xl' } })
    mounted.push(w)
    expect(w.element.tagName).toBe('H2')
    expect(w.classes()).toContain('text-2xl')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptEditableText, { modelValue: 'Line 1', label: 'line name' })) })
    mounted.push(en)
    expect(accName(en.find('[data-editable-display]').element)).toBe('Line 1, Edit line name')
  })
})
