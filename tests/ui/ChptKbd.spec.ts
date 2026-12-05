import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { h } from 'vue'
import ChptKbd from '@/components/library/ui/ChptKbd.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const visibleKeys = (w: ReturnType<typeof mount>) => w.findAll('kbd kbd').map((k) => k.text())
const srText = (w: ReturnType<typeof mount>) => (w.find('.sr-only').exists() ? w.find('.sr-only').text() : null)

describe('ChptKbd', () => {
  it('其他平台：Ctrl + K，文字本身念得出來，不另放一份', () => {
    const w = mount(ChptKbd, { props: { hotkey: 'mod+k', platform: 'other' } })
    expect(w.element.tagName).toBe('KBD')
    expect(visibleKeys(w)).toEqual(['Ctrl', 'K'])
    expect(w.text()).toBe('Ctrl+K')
    expect(srText(w)).toBeNull()
    expect(w.find('[aria-hidden]').exists()).toBe(false)
  })

  it('Mac：⌘⇧P 連在一起；符號 aria-hidden，另放「Command + Shift + P」', () => {
    const w = mount(ChptKbd, { props: { hotkey: 'mod+shift+p', platform: 'mac' } })
    expect(visibleKeys(w)).toEqual(['⌘', '⇧', 'P'])
    expect(w.find('[aria-hidden="true"]').text()).toBe('⌘⇧P')
    expect(srText(w)).toBe('Command + Shift + P')
  })

  it('方向鍵、Enter 念中文；英文語系念英文', () => {
    const w = mount(ChptKbd, { props: { hotkey: 'alt+up', platform: 'other' } })
    expect(visibleKeys(w)).toEqual(['Alt', '↑'])
    expect(srText(w)).toBe('Alt + 上方向鍵')
    const en = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptKbd, { hotkey: 'mod+enter', platform: 'mac' })) })
    expect(en.find('.sr-only').text()).toBe('Command + Enter')
  })

  it('沒給 hotkey 時顯示插槽（單一按鍵）', () => {
    const w = mount(ChptKbd, { slots: { default: () => 'Esc' } })
    expect(visibleKeys(w)).toEqual(['Esc'])
    expect(srText(w)).toBeNull()
  })

  it('size md 字比較大', () => {
    const w = mount(ChptKbd, { props: { hotkey: 'esc', size: 'md' } })
    expect(w.find('kbd kbd').classes()).toContain('text-xs')
    expect(visibleKeys(w)).toEqual(['Esc'])
  })
})
