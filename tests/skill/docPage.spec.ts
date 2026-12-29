import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { type } from '../shared/ime'
import { pressKey } from '../shared/pressKey'
import DocPage from '../../.agents/skills/component-library/assets/DocPage.template.vue'

/** 文件頁模板寫的是 import { ChptXxx } from '@/components/library'：這裡把元件模板放進去 */
vi.mock('@/components/library', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  ChptXxx: (await import('../../.agents/skills/component-library/assets/ChptComponent.template.vue')).default,
}))

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.restoreAllMocks()
})

describe('文件頁模板', () => {
  it('畫得出來、沒有警告；Props、Events、Slots、方法都有表', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    wrapper = mount(DocPage, { attachTo: document.body })
    expect(warn.mock.calls.map((c) => String(c[0]))).toEqual([])
    expect(wrapper.find('section#chpt-xxx').exists()).toBe(true)
    // 名稱對不對得上元件由 npm run check:doc-api 檢查
    expect(wrapper.findAll('[data-api-table]').map((t) => t.element.previousElementSibling?.textContent)).toEqual(['Props', 'Events', 'Slots', '方法（ref）'])
  })

  it('範例可以操作：格式不對顯示錯誤，對了顯示查詢的內容', async () => {
    wrapper = mount(DocPage, { attachTo: document.body })
    const field = document.querySelector('input')!
    const search = [...document.querySelectorAll('button')].find((b) => b.textContent?.includes('查詢'))
    await type(field, 'A-1')
    await pressKey(search)
    expect(document.querySelector('[role="alert"]')!.textContent).toContain('WO-')
    field.value = ''
    await type(field, 'WO-1')
    await pressKey(search)
    expect(document.querySelector('[role="alert"]')).toBeNull()
    expect(wrapper.text()).toContain('查詢了：WO-1')
  })
})
