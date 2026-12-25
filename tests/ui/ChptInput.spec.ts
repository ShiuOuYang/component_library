import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  vi.unstubAllGlobals()
})
function mountIt(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}, init: string | number = '') {
  const model = ref<string | number>(init)
  w = mount(
    { render: () => h(ChptInput, { modelValue: model.value, 'onUpdate:modelValue': (v: string) => (model.value = v), ...props }, slots) },
    { attachTo: document.body },
  )
  return { model }
}
const input = () => w!.find('input')

describe('ChptInput', () => {
  it('showPassword：切換 type、aria-pressed、按鈕停用；非 password 不顯示', async () => {
    mountIt({ type: 'password', showPassword: true, label: '密碼' }, {}, 'secret')
    expect(input().attributes('type')).toBe('password')
    const btn = w!.find('[data-reveal]')
    expect(btn.attributes('aria-label')).toBe('顯示密碼')
    expect(btn.attributes('aria-pressed')).toBe('false')
    expect(btn.attributes('aria-controls')).toBe(input().attributes('id'))
    await btn.trigger('click')
    expect(input().attributes('type')).toBe('text')
    expect(btn.attributes('aria-label')).toBe('隱藏密碼')
    expect(btn.attributes('aria-pressed')).toBe('true')
    w!.unmount()
    mountIt({ type: 'password', showPassword: true, disabled: true })
    expect(w!.find('[data-reveal]').attributes('disabled')).toBeDefined()
    w!.unmount()
    mountIt({ showPassword: true })
    expect(w!.find('[data-reveal]').exists()).toBe(false)
    expect(w!.find('[data-suffix]').exists()).toBe(false)
  })

  it('showCount：n / max、超過上限變紅、aria-describedby 指向字數與錯誤', async () => {
    const { model } = mountIt({ showCount: true, maxlength: 10, errorText: '格式錯誤' }, {}, 'abc')
    const count = w!.find('[data-count]')
    expect(count.find('[aria-hidden="true"]').text()).toBe('3 / 10')
    expect(count.find('.sr-only').text()).toBe('已輸入 3 字，上限 10 字')
    const ids = input().attributes('aria-describedby')!.split(' ')
    expect(ids).toContain(count.attributes('id'))
    expect(ids).toHaveLength(2)
    await input().setValue('abcdef')
    expect(model.value).toBe('abcdef')
    expect(w!.find('[data-count] [aria-hidden="true"]').text()).toBe('6 / 10')
    model.value = 'x'.repeat(12) // 程式設定超過上限
    await nextTick()
    expect(w!.find('[data-count]').classes()).toContain('text-danger')
    w!.unmount()
    mountIt({ showCount: true }, {}, 42)
    expect(w!.find('[data-count] [aria-hidden="true"]').text()).toBe('2')
    expect(w!.find('[data-count] .sr-only').text()).toBe('已輸入 2 字')
    expect(input().attributes('aria-describedby')).toBe(w!.find('[data-count]').attributes('id'))
  })

  it('前後綴插槽、suffixIcon、prefixIcon；清除鈕：0 也算有值、唯讀不顯示', async () => {
    mountIt({ suffixIcon: 'mail', prefixIcon: 'search' })
    expect(w!.find('[data-prefix]').text()).toBe('search')
    expect(w!.find('[data-suffix]').text()).toBe('mail')
    expect(input().classes()).toEqual(expect.arrayContaining(['pl-8', 'pr-8']))
    w!.unmount()
    mountIt({}, { prefix: () => h('span', { class: 'px' }, 'https://'), suffix: () => h('span', { class: 'sx' }, 'mm') })
    expect(w!.find('[data-prefix] .px').text()).toBe('https://')
    expect(w!.find('[data-suffix] .sx').text()).toBe('mm')
    w!.unmount()
    const { model } = mountIt({ clearable: true }, {}, 0)
    expect(w!.find('[data-clear]').exists()).toBe(true)
    await w!.find('[data-clear]').trigger('click')
    expect(model.value).toBe('')
    expect(document.activeElement).toBe(input().element)
    expect(w!.find('[data-clear]').exists()).toBe(false)
    w!.unmount()
    mountIt({ clearable: true, readonly: true }, {}, 'x')
    expect(w!.find('[data-clear]').exists()).toBe(false)
  })

  it('左右留白依量到的寬度；ResizeObserver 變動時重算、卸載時斷開', async () => {
    const observed: Element[] = []
    let cb: (() => void) | null = null
    const disconnect = vi.fn()
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(fn: () => void) {
          cb = fn
        }
        observe(el: Element) {
          observed.push(el)
        }
        disconnect = disconnect
      },
    )
    const spy = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(40)
    mountIt({ prefixIcon: 'search', showCount: true }, {}, 'ab')
    await nextTick()
    expect(observed).toHaveLength(2)
    expect(input().attributes('style')).toContain('padding-left: 56px')
    expect(input().attributes('style')).toContain('padding-right: 56px')
    spy.mockReturnValue(60)
    cb!()
    await nextTick()
    expect(input().attributes('style')).toContain('padding-right: 76px')
    w!.unmount()
    w = null
    expect(disconnect).toHaveBeenCalled()
    spy.mockRestore()
  })

  it('inputAttrs 加在 input 上；expose focus / select / blur；英文', async () => {
    mountIt({ inputAttrs: { name: 'pwd', autocomplete: 'current-password', id: 'nope' }, label: '帳號' }, {}, 'hello')
    expect(input().attributes('name')).toBe('pwd')
    expect(input().attributes('autocomplete')).toBe('current-password')
    expect(input().attributes('id')).not.toBe('nope') // 元件自己的 id 優先（label for 才對得上）
    const api = w!.findComponent(ChptInput).vm as unknown as { focus: () => void; blur: () => void; select: () => void; input: HTMLInputElement }
    api.focus()
    expect(document.activeElement).toBe(input().element)
    api.select()
    expect((input().element as HTMLInputElement).selectionEnd).toBe(5)
    api.blur()
    expect(document.activeElement).not.toBe(input().element)
    expect(api.input).toBe(input().element)
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(ChptInput, { type: 'password', showPassword: true, showCount: true, maxlength: 8, modelValue: 'abc' }) }) })
    await nextTick()
    expect(w.find('[data-reveal]').attributes('aria-label')).toBe('Show password')
    expect(w.find('[data-count] .sr-only').text()).toBe('3 of 8 characters')
  })

  it('code：手機鍵盤照打不改字；搜尋框一律如此；inputAttrs 給的優先', () => {
    const attrs = () => ['autocomplete', 'autocapitalize', 'autocorrect', 'spellcheck'].map((name) => input().attributes(name))
    mountIt({ code: true })
    expect(attrs()).toEqual(['off', 'none', 'off', 'false'])
    w!.unmount()
    mountIt({ type: 'search' })
    expect(attrs()).toEqual(['off', 'none', 'off', 'false'])
    w!.unmount()
    mountIt({ code: true, inputAttrs: { autocapitalize: 'characters', name: 'lot' } })
    expect(attrs()).toEqual(['off', 'characters', 'off', 'false'])
    expect(input().attributes('name')).toBe('lot')
    w!.unmount()
    mountIt()
    expect(attrs()).toEqual([undefined, undefined, undefined, undefined])
  })

  it('外面接了 @keydown 時手機鍵盤送出 Enter（不換成「下一個」）；沒接的不改', () => {
    mountIt()
    expect(input().attributes('enterkeyhint')).toBeUndefined()
    w!.unmount()
    mountIt({ onKeydown: () => {} })
    expect(input().attributes('enterkeyhint')).toBe('enter')
    w!.unmount()
    mountIt({ onKeydown: () => {}, inputAttrs: { enterkeyhint: 'search' } })
    expect(input().attributes('enterkeyhint')).toBe('search')
  })
})
