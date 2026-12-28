import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTabs from '@/components/library/ui/ChptTabs.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { ChptTabItem } from '@/components/library/ui/ChptTabs.vue'

const TABS: ChptTabItem[] = [
  { label: '概況', content: 'A', key: 'a' },
  { label: '明細', content: 'B', key: 'b', disabled: true },
  { label: '紀錄', content: 'C', key: 'c', closable: false },
  { label: '附件', content: 'D', key: 'd', badge: 3, icon: 'attach_file' },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  vi.unstubAllGlobals()
})
function mountIt(props: Record<string, unknown> = {}) {
  const model = ref(0)
  const tabs = ref<ChptTabItem[]>(TABS.map((t) => ({ ...t })))
  w = mount(
    {
      render: () =>
        h(
          ChptTabs,
          { tabs: tabs.value, modelValue: model.value, 'onUpdate:modelValue': (v: number) => (model.value = v), ...props },
          { 'panel-0': () => h('input', { 'data-input': '' }) },
        ),
    },
    { attachTo: document.body },
  )
  return { model, tabs, inner: () => w!.findComponent(ChptTabs) }
}
const tabs = () => w!.findAll('[role="tab"]')
const key = (k: string) => (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))

describe('ChptTabs', () => {
  it('ARIA 關聯與 roving tabindex', () => {
    mountIt({ ariaLabel: '工單' })
    expect(w!.find('[role="tablist"]').attributes('aria-label')).toBe('工單')
    const panel = w!.find('[role="tabpanel"]')
    expect(tabs()[0].attributes('aria-controls')).toBe(panel.attributes('id'))
    expect(panel.attributes('aria-labelledby')).toBe(tabs()[0].attributes('id'))
    expect(tabs().map((t) => t.attributes('tabindex'))).toEqual(['0', '-1', '-1', '-1'])
    expect(w!.findAll('[role="tabpanel"]')).toHaveLength(1)
  })

  it('鍵盤：← → 略過停用並循環、Home / End，選取跟著焦點', async () => {
    const { model, inner } = mountIt()
    ;(tabs()[0].element as HTMLElement).focus()
    key('ArrowRight')
    await nextTick()
    expect(model.value).toBe(2) // 略過停用的「明細」
    expect(document.activeElement).toBe(tabs()[2].element)
    expect(tabs()[2].attributes('tabindex')).toBe('0')
    key('End')
    await nextTick()
    expect(model.value).toBe(3)
    key('ArrowRight') // 循環
    await nextTick()
    expect(model.value).toBe(0)
    key('ArrowLeft')
    await nextTick()
    expect(model.value).toBe(3)
    key('Home')
    await nextTick()
    expect(model.value).toBe(0)
    expect(inner().emitted('change')!.map((e) => e[0])).toEqual([2, 3, 0, 3, 0])
    key('Delete') // 不可關閉：沒反應
    key('Enter')
    expect(inner().emitted('close')).toBeUndefined()
  })

  it('可關閉、新增、單一頁籤覆蓋 closable', async () => {
    const { inner } = mountIt({ closable: true, addable: true })
    // 「紀錄」設了 closable: false
    expect(w!.findAll('[data-close-tab]')).toHaveLength(3)
    expect(w!.find('[data-close-tab]').attributes('aria-label')).toBe('關閉 概況')
    // tablist 底下只能有 tab：關閉鈕對輔助科技隱藏，改由 tab 宣告 Delete 快捷鍵
    expect(w!.find('[data-close-tab]').attributes('aria-hidden')).toBe('true')
    expect(tabs()[0].attributes('aria-keyshortcuts')).toBe('Delete')
    expect(tabs()[2].attributes('aria-keyshortcuts')).toBeUndefined()
    await w!.findAll('[data-close-tab]')[2].trigger('click')
    expect(inner().emitted('close')![0]).toEqual([3, expect.objectContaining({ label: '附件' })])
    ;(tabs()[0].element as HTMLElement).focus()
    key('Delete')
    expect(inner().emitted('close')![1][0]).toBe(0)
    await w!.find('[data-add-tab]').trigger('click')
    expect(inner().emitted('add')).toHaveLength(1)
    expect(w!.find('[data-add-tab]').attributes('aria-label')).toBe('新增分頁')
  })

  it('keepAlive 保留看過的分頁；分頁被刪除時焦點留在範圍內', async () => {
    const { model, tabs: list } = mountIt({ keepAlive: true })
    await w!.find('[data-input]').setValue('草稿')
    await tabs()[2].trigger('click')
    expect(w!.findAll('[role="tabpanel"]')).toHaveLength(2)
    // 第一頁還在（隱藏），輸入的內容沒有消失
    expect((w!.find('[data-input]').element as HTMLInputElement).value).toBe('草稿')
    await tabs()[0].trigger('click')
    expect(model.value).toBe(0)
    // 沒有 keepAlive：只渲染目前這頁
    w!.unmount()
    mountIt()
    await tabs()[2].trigger('click')
    expect(w!.findAll('[role="tabpanel"]')).toHaveLength(1)
    expect(w!.find('[data-input]').exists()).toBe(false)
    void list
  })

  it('徽章的數字定時更新：自己捲去看別的頁籤不會被拉回來；換了一頁才捲過去', async () => {
    const seen: string[] = []
    vi.stubGlobal('requestAnimationFrame', (draw: FrameRequestCallback) => (draw(0), 0))
    const { model, tabs: list } = mountIt()
    for (const tab of tabs()) tab.element.scrollIntoView = () => void seen.push(tab.text())
    await nextTick()
    seen.length = 0
    list.value = list.value.map((tab) => ({ ...tab, badge: 9 }))
    await nextTick()
    await nextTick()
    expect(seen).toEqual([])
    model.value = 2
    await nextTick()
    await nextTick()
    expect(seen).toEqual([expect.stringContaining('紀錄')])
  })

  it('刪掉最後一頁時焦點移回範圍內、沒有分頁時鍵盤不出錯、英文', async () => {
    const { model, tabs: list } = mountIt()
    model.value = 3
    await nextTick()
    list.value = list.value.slice(0, 2)
    model.value = 0
    await nextTick()
    await nextTick()
    expect(tabs().map((t) => t.attributes('tabindex'))).toEqual(['0', '-1'])
    list.value = []
    await nextTick()
    w!.find('[role="tablist"]').element.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, { default: () => h(ChptTabs, { tabs: TABS, closable: true, addable: true }) }) })
    expect(w.find('[data-close-tab]').attributes('aria-label')).toBe('Close 概況')
    expect(w.find('[data-add-tab]').attributes('aria-label')).toBe('Add tab')
  })
})
