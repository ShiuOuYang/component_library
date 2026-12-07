import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, reactive, ref } from 'vue'
import ChptFormFooter from '@/components/library/ui/ChptFormFooter.vue'
import ChptForm from '@/components/library/ui/ChptForm.vue'
import ChptFormItem from '@/components/library/ui/ChptFormItem.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
function mountFooter(props: Record<string, unknown> = {}) {
  const w = mount(ChptFormFooter, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
const ctrlS = (target: EventTarget = window) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, bubbles: true, cancelable: true }))
const save = (w: VueWrapper) => w.find('[data-form-footer-save]')

describe('ChptFormFooter', () => {
  it('有變更時顯示提示與「捨棄變更」；按儲存送出 save；沒有變更時都不顯示', async () => {
    const w = mountFooter({ dirty: true })
    expect(w.find('[data-form-footer-dirty]').text()).toBe('有未儲存的變更')
    expect(w.find('[data-form-footer-discard]').text()).toBe('捨棄變更')
    expect(save(w).attributes('type')).toBe('button')
    await save(w).trigger('click')
    expect(w.emitted('save')).toHaveLength(1)
    await w.setProps({ dirty: false })
    expect(w.find('[data-form-footer-dirty]').exists()).toBe(false)
    expect(w.find('[data-form-footer-discard]').exists()).toBe(false)
    expect(w.find('[data-form-footer-cancel]').exists()).toBe(false)
  })

  it('Ctrl+S 儲存（輸入框裡也有效）並攔下瀏覽器的另存；hotkey="" 關閉', async () => {
    const w = mountFooter({ dirty: true })
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    const ev = new KeyboardEvent('keydown', { key: 's', code: 'KeyS', ctrlKey: true, bubbles: true, cancelable: true })
    input.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(true)
    expect(w.emitted('save')).toHaveLength(1)
    expect(save(w).attributes('aria-keyshortcuts')).toBe('Control+S')
    expect(save(w).attributes('title')).toBe('儲存（Ctrl+S）')
    await w.setProps({ hotkey: '' })
    ctrlS()
    expect(w.emitted('save')).toHaveLength(1)
    expect(save(w).attributes('aria-keyshortcuts')).toBeUndefined()
  })

  it('儲存中：轉圈與「儲存中…」、aria-disabled 擋重複送出，焦點留在按鈕上', async () => {
    const w = mountFooter({ dirty: true, cancelable: true })
    ;(save(w).element as HTMLElement).focus()
    await w.setProps({ saving: true })
    expect(save(w).text()).toContain('儲存中…')
    expect(save(w).attributes('aria-disabled')).toBe('true')
    expect(save(w).attributes('aria-busy')).toBe('true')
    expect(save(w).attributes('disabled')).toBeUndefined()
    expect(document.activeElement).toBe(save(w).element)
    await save(w).trigger('click')
    ctrlS()
    await w.find('[data-form-footer-cancel]').trigger('click')
    await w.find('[data-form-footer-discard]').trigger('click')
    expect(w.emitted('save')).toBeUndefined()
    expect(w.emitted('cancel')).toBeUndefined()
    expect(w.emitted('discard')).toBeUndefined()
  })

  it('saveDisabled：按了不送出，但按鈕仍可聚焦', async () => {
    const w = mountFooter({ saveDisabled: true })
    ;(save(w).element as HTMLElement).focus()
    expect(document.activeElement).toBe(save(w).element)
    await save(w).trigger('click')
    ctrlS()
    expect(w.emitted('save')).toBeUndefined()
  })

  it('捨棄變更：先確認，取消就不送；確認後送出 discard，按鈕消失時焦點移到「儲存」', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    const Host = {
      setup() {
        const dirty = ref(true)
        return () => h(ChptFormFooter, { dirty: dirty.value, onDiscard: () => (dirty.value = false) })
      },
    }
    const w = mount(Host, { attachTo: document.body })
    mounted.push(w)
    const discard = () => w.find('[data-form-footer-discard]')
    ;(discard().element as HTMLElement).focus()
    await discard().trigger('click')
    await nextTick()
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(discard().exists()).toBe(true)
    await discard().trigger('click')
    await nextTick()
    await nextTick()
    await nextTick()
    expect(discard().exists()).toBe(false)
    expect(document.activeElement).toBe(save(w).element)
  })

  it('confirmDiscard=false 直接捨棄；取消送出 cancel', async () => {
    const confirm = vi.spyOn(window, 'confirm')
    const w = mountFooter({ dirty: true, confirmDiscard: false, cancelable: true })
    await w.find('[data-form-footer-discard]').trigger('click')
    await w.find('[data-form-footer-cancel]').trigger('click')
    expect(confirm).not.toHaveBeenCalled()
    expect(w.emitted('discard')).toHaveLength(1)
    expect(w.emitted('cancel')).toHaveLength(1)
  })

  it('放在 ChptForm 裡：儲存是送出鈕，驗證通過才 submit；Ctrl+S 也走表單驗證', async () => {
    const onSubmit = vi.fn()
    const Host = {
      setup() {
        const model = reactive({ wo: '' })
        return () =>
          h(
            ChptForm,
            { model, rules: { wo: [{ required: true, message: '請輸入工單號' }] }, onSubmit },
            {
              default: () => [
                h(ChptFormItem, { label: '工單號', prop: 'wo' }, { default: () => h('input', { value: model.wo, onInput: (e: Event) => (model.wo = (e.target as HTMLInputElement).value) }) }),
                h(ChptFormFooter, { dirty: true }),
              ],
            },
          )
      },
    }
    const w = mount(Host, { attachTo: document.body })
    mounted.push(w)
    await nextTick()
    expect(save(w).attributes('type')).toBe('submit')
    await save(w).trigger('click')
    await nextTick()
    await nextTick()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(w.text()).toContain('請輸入工單號')
    await w.find('input').setValue('WO-1')
    ctrlS(w.find('input').element)
    await new Promise((r) => setTimeout(r, 0))
    await nextTick()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    expect(w.findComponent(ChptFormFooter).emitted('save')).toBeUndefined()
  })

  it('form：不在表單裡也能指定要送出的表單', async () => {
    const form = document.createElement('form')
    form.id = 'wo-form'
    const onSubmit = vi.fn((e: Event) => e.preventDefault())
    form.addEventListener('submit', onSubmit)
    document.body.appendChild(form)
    const w = mountFooter({ form: 'wo-form' })
    expect(save(w).attributes('form')).toBe('wo-form')
    expect(save(w).attributes('type')).toBe('submit')
    await save(w).trigger('click')
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('#status 插槽與英文語系', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptFormFooter, { dirty: true, cancelable: true }, { status: ({ dirty }: { dirty: boolean }) => h('span', { 'data-custom': '' }, dirty ? 'draft' : 'clean') }) },
      attachTo: document.body,
    })
    mounted.push(w)
    expect(w.find('[data-custom]').text()).toBe('draft')
    expect(w.find('[data-form-footer-dirty]').exists()).toBe(false)
    expect(save(w).text()).toBe('Save')
    expect(w.find('[data-form-footer-discard]').text()).toBe('Discard changes')
    expect(w.find('[data-form-footer-cancel]').text()).toBe('Cancel')
  })
})
