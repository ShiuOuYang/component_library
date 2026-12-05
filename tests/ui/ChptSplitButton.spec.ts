import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptSplitButton from '@/components/library/ui/ChptSplitButton.vue'
import ChptDropdown from '@/components/library/ui/ChptDropdown.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const items = [
  { key: 'save-as', label: '另存新檔', icon: 'save_as' },
  { key: 'template', label: '存成範本' },
  { key: 'draft', label: '存成草稿', disabled: true },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

async function mountIt(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptSplitButton, { props: { label: '儲存', icon: 'save', items, ...props }, attachTo: document.body })
  await nextTick()
  return wrapper
}
const main = (w: VueWrapper) => w.find('[data-split-main]')
const toggle = (w: VueWrapper) => w.find('[data-split-toggle]')
const active = () => document.activeElement?.textContent?.trim()

describe('ChptSplitButton', () => {
  it('兩顆真正的按鈕：主動作有文字，箭頭是 menu button 並有名稱', async () => {
    const w = await mountIt()
    expect(w.findAll('button')).toHaveLength(2)
    expect(main(w).text()).toContain('儲存')
    expect(main(w).attributes('aria-haspopup')).toBeUndefined()
    const t = toggle(w)
    expect(t.element.tagName).toBe('BUTTON')
    expect(t.attributes('aria-label')).toBe('更多動作')
    expect(t.attributes('aria-haspopup')).toBe('menu')
    expect(t.attributes('aria-expanded')).toBe('false')
    expect(t.attributes('type')).toBe('button')
  })

  it('按主動作只送 click，不開選單', async () => {
    const w = await mountIt()
    await main(w).trigger('click')
    expect(w.emitted('click')).toHaveLength(1)
    expect(w.find('[role="menu"]').exists()).toBe(false)
    expect(w.emitted('select')).toBeUndefined()
  })

  it('按箭頭開選單；選項送 select、關閉並把焦點還給箭頭', async () => {
    const w = await mountIt()
    await toggle(w).trigger('click')
    expect(toggle(w).attributes('aria-expanded')).toBe('true')
    const menu = w.find('[role="menu"]')
    expect(menu.attributes('aria-labelledby')).toBe(toggle(w).attributes('id'))
    expect(w.emitted('open')).toHaveLength(1)
    await w.findAll('[role="menuitem"]')[1].trigger('click')
    await nextTick()
    expect(w.emitted('select')?.[0]).toEqual([items[1]])
    expect(w.emitted('click')).toBeUndefined()
    expect(w.find('[role="menu"]').exists()).toBe(false)
    expect(document.activeElement).toBe(toggle(w).element)
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('鍵盤：箭頭上按 ↓ 開啟並聚焦第一項、↑ 聚焦最後一個可用項、Esc 關閉還焦點', async () => {
    const w = await mountIt()
    await toggle(w).trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(active()).toContain('另存新檔')
    await w.find('[role="menu"]').trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(document.activeElement).toBe(toggle(w).element)
    await toggle(w).trigger('keydown', { key: 'ArrowUp' })
    await nextTick()
    expect(active()).toContain('存成範本') // 最後一項停用，跳過
  })

  it('loading：主動作轉圈、兩顆都不能按', async () => {
    const w = await mountIt({ loading: true })
    expect(main(w).attributes('disabled')).toBeDefined()
    expect(main(w).attributes('aria-busy')).toBe('true')
    expect(toggle(w).attributes('disabled')).toBeDefined()
    await toggle(w).trigger('click')
    expect(w.find('[role="menu"]').exists()).toBe(false)
  })

  it('disabled 停用全部；menuDisabled 只停用箭頭', async () => {
    const w = await mountIt({ disabled: true })
    expect(main(w).attributes('disabled')).toBeDefined()
    expect(toggle(w).attributes('disabled')).toBeDefined()
    await w.setProps({ disabled: false, menuDisabled: true })
    expect(main(w).attributes('disabled')).toBeUndefined()
    expect(toggle(w).attributes('disabled')).toBeDefined()
    await main(w).trigger('click')
    expect(w.emitted('click')).toHaveLength(1)
  })

  it('外觀：主動作右側、箭頭左側不圓角；實心有分隔線，輪廓樣式邊框重疊', async () => {
    const w = await mountIt()
    expect(main(w).classes()).toContain('rounded-r-none')
    expect(toggle(w).classes()).toEqual(expect.arrayContaining(['rounded-l-none', 'border-l-white/40']))
    await w.setProps({ isOutline: true })
    expect(toggle(w).classes()).toContain('-ml-px')
    expect(toggle(w).classes()).not.toContain('border-l-white/40')
  })

  it('size 傳給兩顆按鈕與選單；type=submit 只套在主動作', async () => {
    const w = await mountIt({ size: 'sm', type: 'submit' })
    expect(main(w).classes()).toContain('h-control-sm')
    expect(toggle(w).classes()).toContain('h-control-sm')
    expect(main(w).attributes('type')).toBe('submit')
    expect(toggle(w).attributes('type')).toBe('button')
    expect(w.findComponent(ChptDropdown).props('size')).toBe('sm')
    expect(w.findComponent(ChptDropdown).props('placement')).toBe('bottom-end')
    // 選單以整組按鈕定位（外層 relative、ChptDropdown 根節點 static）
    expect(w.find('[data-chpt-split-button]').classes()).toContain('relative')
    expect(w.findComponent(ChptDropdown).classes()).toContain('!static')
  })

  it('menuLabel 覆寫箭頭名稱；英文語系', async () => {
    const w = await mountIt({ menuLabel: '其他儲存方式' })
    expect(toggle(w).attributes('aria-label')).toBe('其他儲存方式')
    const en = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptSplitButton, { label: 'Save', items })) },
      { attachTo: document.body },
    )
    expect(en.find('[data-split-toggle]').attributes('aria-label')).toBe('More actions')
    en.unmount()
  })
})

describe('ChptDropdown #trigger 插槽的 onKeydown', () => {
  it('自訂觸發鈕綁上 onKeydown 後，↓ 開啟並聚焦第一項', async () => {
    const w = mount(ChptDropdown, {
      props: { items },
      attachTo: document.body,
      slots: {
        trigger: ({ toggle: tg, attrs, onKeydown }: { toggle: () => void; attrs: Record<string, unknown>; onKeydown: (e: KeyboardEvent) => void }) =>
          h('button', { type: 'button', ...attrs, 'aria-label': '列操作', onClick: tg, onKeydown }, '⋯'),
      },
    })
    await w.find('button[aria-label="列操作"]').trigger('keydown', { key: 'ArrowDown' })
    await nextTick()
    expect(active()).toContain('另存新檔')
    w.unmount()
  })
})
