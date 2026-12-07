import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptShortcutHelp from '@/components/library/ui/ChptShortcutHelp.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { useHotkey } from '@/components/library/shared/useHotkey'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

/** 一個註冊了快捷鍵的畫面 + 說明面板 */
function mountPage(props: Record<string, unknown> = {}, register = true) {
  const enabled = ref(true)
  const w = mount(
    {
      setup() {
        if (register) {
          useHotkey('mod+s', () => {}, { description: '儲存', group: '編輯' })
          useHotkey(['mod+z'], () => {}, { description: '復原', group: '編輯' })
          useHotkey(['/', 'mod+k'], () => {}, { description: '搜尋', group: '導覽' })
          useHotkey('mod+p', () => {}, { description: '列印', group: '編輯', enabled })
          useHotkey('x', () => {}) // 沒有 description：不列出
        }
        return () => h(ChptShortcutHelp, props)
      },
    },
    { attachTo: document.body },
  )
  mounted.push(w)
  return { w, enabled }
}
const press = (key: string, target: EventTarget = window) => target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
const dialog = () => document.querySelector('[data-shortcut-help]')
const groupNames = () => [...document.querySelectorAll('[data-shortcut-group] h3')].map((e) => e.textContent?.trim())
const descriptions = () => [...document.querySelectorAll('[data-shortcut-entry] dt')].map((e) => e.textContent?.trim())

describe('ChptShortcutHelp', () => {
  it('按 ? 開啟，依分組列出有 description 的快捷鍵（沒有說明的不列）；再按 ? 關閉', async () => {
    mountPage()
    expect(dialog()).toBeNull()
    press('?')
    await nextTick()
    await nextTick()
    expect(dialog()).not.toBeNull()
    expect(groupNames()).toEqual(['編輯', '導覽', '一般'])
    expect(descriptions()).toEqual(['儲存', '復原', '列印', '搜尋', '顯示快捷鍵說明'])
    // 多個按鍵之間有「或」
    const search = [...document.querySelectorAll('[data-shortcut-entry]')].find((e) => e.textContent?.includes('搜尋'))!
    expect(search.textContent).toContain('或')
    expect(search.querySelectorAll('kbd').length).toBeGreaterThanOrEqual(2)
    press('?')
    await nextTick()
    await nextTick()
    expect(dialog()).toBeNull()
  })

  it('輸入框裡打 ? 不會開啟', async () => {
    mountPage()
    const input = document.createElement('input')
    document.body.appendChild(input)
    input.focus()
    press('?', input)
    await nextTick()
    expect(dialog()).toBeNull()
  })

  it('showDisabled 列出停用中的；啟用狀態改變即時反映', async () => {
    const { enabled } = mountPage({ modelValue: true })
    await nextTick()
    expect(descriptions()).toContain('列印')
    enabled.value = false
    await nextTick()
    expect(descriptions()).not.toContain('列印')
    mounted.splice(0).forEach((w) => w.unmount())
    document.body.innerHTML = ''
    const { enabled: e2 } = mountPage({ modelValue: true, showDisabled: true })
    e2.value = false
    await nextTick()
    expect(descriptions()).toContain('列印')
  })

  it('extra 補充項目、groupOrder 排序、hotkey="" 關閉', async () => {
    mountPage({ modelValue: true, hotkey: '', extra: [{ hotkeys: ['up', 'down'], description: '上下移動一列', group: '表格' }], groupOrder: ['表格', '導覽'] })
    await nextTick()
    expect(groupNames()).toEqual(['表格', '導覽', '編輯'])
    expect(descriptions()).not.toContain('顯示快捷鍵說明')
  })

  it('超過 searchThreshold 筆時顯示搜尋框，開啟時聚焦，可搜說明與分組；找不到有提示', async () => {
    const open = ref(false)
    const w = mount(
      {
        setup() {
          useHotkey('mod+s', () => {}, { description: '儲存', group: '編輯' })
          useHotkey('mod+k', () => {}, { description: '搜尋', group: '導覽' })
          return () => h(ChptShortcutHelp, { modelValue: open.value, 'onUpdate:modelValue': (v: boolean) => (open.value = v), searchThreshold: 2 })
        },
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    open.value = true
    await nextTick()
    await nextTick()
    const input = document.querySelector('[data-shortcut-help-search]') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(document.activeElement).toBe(input)
    input.value = '導覽'
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(descriptions()).toEqual(['搜尋'])
    input.value = 'zzz'
    input.dispatchEvent(new Event('input'))
    await nextTick()
    expect(document.querySelector('[data-shortcut-help-empty]')?.textContent?.trim()).toBe('找不到符合的快捷鍵')
  })

  it('v-model：關閉時送出 update:modelValue', async () => {
    const { w } = mountPage({ modelValue: true })
    await nextTick()
    const help = w.findComponent(ChptShortcutHelp)
    press('?')
    expect(help.emitted('update:modelValue')?.[0]).toEqual([false])
  })

  it('沒有快捷鍵時顯示提示；英文語系', async () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptShortcutHelp, { modelValue: true, hotkey: '' })) }, { attachTo: document.body })
    mounted.push(w)
    await nextTick()
    expect(document.querySelector('[data-shortcut-help-empty]')?.textContent?.trim()).toBe('No shortcuts on this screen')
    expect(document.body.textContent).toContain('Keyboard shortcuts')
  })
})
