import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptBulkActionBar from '@/components/library/ui/ChptBulkActionBar.vue'
import ChptTable from '@/components/library/ui/ChptTable.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

const actions = [
  { key: 'export', label: '匯出', icon: 'download' },
  { key: 'delete', label: '刪除', icon: 'delete', danger: true },
]
function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptBulkActionBar, { props: { count: 0, actions, ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}
const bar = (w: VueWrapper) => w.find('[data-bulk-action-bar]')
const live = (w: VueWrapper) => w.find('[data-bulk-live]').text()
const esc = (target: EventTarget = document.body, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init })
  target.dispatchEvent(e)
  return e
}

describe('ChptBulkActionBar', () => {
  it('count 為 0 時不顯示，也不報讀', () => {
    const w = mountIt()
    expect(bar(w).exists()).toBe(false)
    expect(live(w)).toBe('')
  })

  it('有勾選時顯示：具名群組、筆數、取消選取鈕、動作工具列', () => {
    const w = mountIt({ count: 3, class: 'my-bar' })
    expect(bar(w).attributes('role')).toBe('group')
    expect(bar(w).attributes('aria-label')).toBe('批次操作')
    expect(bar(w).classes()).toContain('my-bar')
    expect(bar(w).classes()).toContain('fixed')
    expect(w.find('[data-bulk-count]').text()).toBe('已選 3 筆')
    expect(w.find('[data-bulk-clear]').attributes('aria-label')).toBe('取消選取')
    expect(w.find('[data-chpt-toolbar]').attributes('aria-label')).toBe('批次動作')
    expect(w.findAll('[data-toolbar-item]').map((b) => b.text().replace(/^(download|delete)/, ''))).toEqual(['匯出', '刪除'])
    expect(w.find('[data-bulk-select-all]').exists()).toBe(false)
  })

  it('按動作送 action、按 × 送 clear', async () => {
    const w = mountIt({ count: 2 })
    await w.findAll('[data-toolbar-item]')[1].trigger('click')
    expect(w.emitted('action')?.[0]?.[0]).toMatchObject({ key: 'delete' })
    await w.find('[data-bulk-clear]').trigger('click')
    expect(w.emitted('clear')).toHaveLength(1)
  })

  it('total：還沒全選時顯示「全選 N 筆」，全選後消失', async () => {
    const w = mountIt({ count: 2, total: 40 })
    const btn = w.find('[data-bulk-select-all]')
    expect(btn.text()).toBe('全選 40 筆')
    await btn.trigger('click')
    expect(w.emitted('select-all')).toHaveLength(1)
    await w.setProps({ count: 40 })
    expect(w.find('[data-bulk-select-all]').exists()).toBe(false)
  })

  it('報讀：筆數變動時更新，取消時讀「已取消選取」（報讀區不跟著列消失）', async () => {
    const w = mountIt()
    await w.setProps({ count: 1 })
    expect(live(w)).toBe('已選 1 筆')
    await w.setProps({ count: 5 })
    expect(live(w)).toBe('已選 5 筆')
    await w.setProps({ count: 0 })
    expect(bar(w).exists()).toBe(false)
    expect(live(w)).toBe('已取消選取')
    await w.setProps({ announce: false })
    expect(w.find('[data-bulk-live]').exists()).toBe(false)
  })

  it('Esc 取消選取；輸入框裡、已被處理掉、關閉選項、沒顯示時都不算', async () => {
    const w = mountIt({ count: 2 })
    esc()
    expect(w.emitted('clear')).toHaveLength(1)

    const input = document.createElement('input')
    document.body.appendChild(input)
    esc(input)
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    document.body.appendChild(checkbox)
    esc(checkbox)
    expect(w.emitted('clear')).toHaveLength(2) // 勾選框上按 Esc 算，文字框不算

    const handled = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    handled.preventDefault()
    document.body.dispatchEvent(handled)
    esc(document.body, { isComposing: true })
    expect(w.emitted('clear')).toHaveLength(2)

    await w.setProps({ clearOnEscape: false })
    esc()
    await w.setProps({ clearOnEscape: true, count: 0 })
    esc()
    expect(w.emitted('clear')).toHaveLength(2)
  })

  it('卸載後不再監聽 Esc', () => {
    const w = mountIt({ count: 2 })
    w.unmount()
    mounted.splice(mounted.indexOf(w), 1)
    esc()
    expect(w.emitted('clear')).toBeUndefined()
  })

  it('焦點在列上時列消失，焦點回到進來之前的位置', async () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    const w = mountIt({ count: 2 })
    const clearBtn = w.find('[data-bulk-clear]').element as HTMLElement
    clearBtn.focus()
    clearBtn.dispatchEvent(new FocusEvent('focusin', { bubbles: true, relatedTarget: outside }))
    expect(document.activeElement).toBe(clearBtn)
    await w.setProps({ count: 0 })
    await nextTick()
    expect(document.activeElement).toBe(outside)
  })

  it('焦點不在列上時不搶焦點', async () => {
    const other = document.createElement('button')
    document.body.appendChild(other)
    const w = mountIt({ count: 2 })
    other.focus()
    await w.setProps({ count: 0 })
    await nextTick()
    expect(document.activeElement).toBe(other)
  })

  it('strategy 決定定位與「更多」選單方向', async () => {
    const w = mountIt({ count: 1, strategy: 'sticky' })
    const tb = () => w.findComponent({ name: 'ChptToolbar' })
    expect(bar(w).classes()).toContain('sticky')
    expect(tb().props('menuSide')).toBe('top')
    await w.setProps({ strategy: 'static' })
    expect(bar(w).classes()).not.toContain('sticky')
    expect(bar(w).classes()).not.toContain('fixed')
    expect(tb().props('menuSide')).toBe('bottom')
  })

  it('summary 插槽、自訂名稱、沒有動作時不放工具列', () => {
    const w = mount(ChptBulkActionBar, {
      props: { count: 4, label: '工單批次操作' },
      slots: { summary: ({ count }: { count: number }) => `已選 ${count} 張工單` },
      attachTo: document.body,
    })
    mounted.push(w)
    expect(bar(w).attributes('aria-label')).toBe('工單批次操作')
    expect(w.find('[data-bulk-count]').text()).toBe('已選 4 張工單')
    expect(w.find('[data-chpt-toolbar]').exists()).toBe(false)
  })

  it('英文語系', async () => {
    const w = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptBulkActionBar, { count: 3, total: 9, actions })) },
      { attachTo: document.body },
    )
    mounted.push(w)
    await nextTick()
    expect(bar(w).attributes('aria-label')).toBe('Bulk actions')
    expect(w.find('[data-bulk-count]').text()).toBe('3 selected')
    expect(w.find('[data-bulk-select-all]').text()).toBe('Select all 9')
    expect(w.find('[data-bulk-clear]').attributes('aria-label')).toBe('Clear selection')
  })

  it('ChptTable selectionSummary=false 時不顯示表格自己的「已選 N 筆」', () => {
    const columns = [{ key: 'name', title: '名稱' }]
    const data = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }]
    const on = mount(ChptTable, { props: { columns, data, selectable: true, selectedKeys: [1] }, attachTo: document.body })
    const off = mount(ChptTable, { props: { columns, data, selectable: true, selectedKeys: [1], selectionSummary: false }, attachTo: document.body })
    mounted.push(on, off)
    expect(on.text()).toContain('已選 1 筆')
    expect(off.text()).not.toContain('已選 1 筆')
  })
})
