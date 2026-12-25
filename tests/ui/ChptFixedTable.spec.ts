import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptFixedTable from '@/components/library/ui/ChptFixedTable.vue'

const COLUMNS = () => [
  { title: '批號', dataIndex: 'lot', width: 80, defaultFixed: true },
  { title: '機台', dataIndex: 'tool', width: 80 },
  { title: '狀態', dataIndex: 'state', width: 80 },
]
const DATA = [
  { lot: 'L1', tool: 'E01', state: 'Run' },
  { lot: 'L2', tool: 'E02', state: 'Hold' },
  { lot: 'L3', tool: 'E01', state: null },
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  document.body.innerHTML = ''
})
function mountIt(props: Record<string, unknown> = {}) {
  w = mount(ChptFixedTable as never, {
    // 掛載時就會通知一次目前固定的欄位，那時 w 還沒有值
    props: { columns: COLUMNS(), data: DATA, fixedColumns: ['lot'], 'onUpdate:fixedColumns': (v: string[]) => void w?.setProps({ fixedColumns: v } as never), ...props } as never,
    attachTo: document.body,
  })
  return w
}
const heads = () => w!.findAll('th').map((h) => h.find('span[title]').text())
const button = (kind: 'pin' | 'filter', column: string) => w!.findAll('th').find((h) => h.find('span[title]').text() === column)!.find(`[data-${kind}]`)
const rows = () => w!.findAll('tbody tr').map((r) => r.findAll('td').map((c) => c.text()).join(' '))
const panel = () => document.querySelector<HTMLElement>('[data-filter-panel]')
const options = () => [...panel()!.querySelectorAll('label')].map((l) => l.textContent!.trim())
/** 瀏覽器：用鍵盤按按鈕時 click 的 detail 是 0，滑鼠、手指是 1 */
const press = async (el: Element, detail: number) => {
  el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail, clientX: 100, clientY: 40 }))
  await nextTick()
  await nextTick()
}

describe('ChptFixedTable：固定與篩選都是按鈕', () => {
  it('每一欄有自己的名稱，鍵盤按得到；固定之後名稱變成取消', async () => {
    mountIt()
    expect(w!.findAll('[data-pin]').map((b) => b.attributes('aria-label'))).toEqual(['取消固定「批號」', '固定「機台」', '固定「狀態」'])
    expect(w!.findAll('[data-pin], [data-filter]').every((b) => b.element.tagName === 'BUTTON' && b.attributes('tabindex') === undefined)).toBe(true)
    await button('pin', '狀態').trigger('click')
    await nextTick()
    expect(heads()).toEqual(['批號', '狀態', '機台'])
    expect(button('pin', '狀態').attributes('aria-label')).toBe('取消固定「狀態」')
    expect(w!.emitted('update:fixedColumns')!.at(-1)).toEqual([['lot', 'state']])
    // 取消固定：回到原本的順序
    await button('pin', '批號').trigger('click')
    await button('pin', '狀態').trigger('click')
    await nextTick()
    expect(heads()).toEqual(['批號', '機台', '狀態'])
  })

  it('固定的圖示：平常滑過才出現，沒有滑鼠時一直在；showUnfixedIcon 的欄位一直在', () => {
    mountIt({ columns: [{ title: '批號', dataIndex: 'lot', width: 80 }, { title: '機台', dataIndex: 'tool', width: 80, showUnfixedIcon: true }], fixedColumns: [] })
    const classes = button('pin', '批號').classes()
    expect(classes).toEqual(expect.arrayContaining(['opacity-0', 'group-hover:opacity-100', 'focus-visible:opacity-100', 'no-hover:opacity-100']))
    expect(classes).not.toContain('opacity-100')
    expect(button('pin', '機台').classes()).toContain('opacity-100')
  })

  it('用鍵盤打開篩選：焦點到搜尋框；Esc 收起，焦點回到按鈕', async () => {
    mountIt()
    const filter = button('filter', '機台')
    ;(filter.element as HTMLElement).focus()
    await press(filter.element, 0)
    expect(filter.attributes('aria-expanded')).toBe('true')
    expect(panel()!.getAttribute('aria-label')).toBe('篩選「機台」')
    expect(document.activeElement).toBe(panel()!.querySelector('input[type="text"]'))
    // 輸入法選字時的 Esc 只取消選字
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, isComposing: true }))
    await nextTick()
    expect(filter.attributes('aria-expanded')).toBe('true')
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(filter.attributes('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(filter.element)
  })

  it('用滑鼠、手指打開：焦點留在原處；勾選就篩選，再按一次收起', async () => {
    mountIt()
    const filter = button('filter', '機台')
    await press(filter.element, 1)
    expect(document.activeElement).not.toBe(panel()!.querySelector('input[type="text"]'))
    expect(options()).toEqual(['E01', 'E02'])
    const box = panel()!.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')[1]
    box.click()
    await nextTick()
    await nextTick()
    expect(rows()).toEqual(['L2 E02 Hold'])
    expect(w!.emitted('update:filterColumns')!.at(-1)).toEqual([['tool']])
    expect(button('filter', '機台').attributes('aria-label')).toBe('篩選「機台」（已套用）')
    await press(button('filter', '機台').element, 1)
    expect(button('filter', '機台').attributes('aria-expanded')).toBe('false')
  })
})

describe('ChptFixedTable：資料與欄位晚到', () => {
  it('🔧 篩選的選項跟著資料：原本只記掛載時的，非同步載入的表格選單一直是空的', async () => {
    mountIt({ data: [] })
    await w!.setProps({ data: DATA } as never)
    await press(button('filter', '狀態').element, 1)
    expect(options()).toEqual(['Run', 'Hold', ''])
    // 打開著的時候來了新資料，選項跟著多
    await w!.setProps({ data: [...DATA, { lot: 'L4', tool: 'E03', state: 'Down' }] } as never)
    expect(options()).toEqual(['Run', 'Hold', '', 'Down'])
    const search = panel()!.querySelector<HTMLInputElement>('input[type="text"]')!
    search.value = 'ho'
    search.dispatchEvent(new Event('input'))
    await nextTick()
    expect(options()).toEqual(['Hold'])
  })

  it('🔧 欄位晚到或換掉：表格跟著變，使用者固定的留著', async () => {
    mountIt({ columns: [], fixedColumns: [] })
    expect(heads()).toEqual([])
    await w!.setProps({ columns: COLUMNS() } as never)
    await nextTick()
    expect(heads()).toEqual(['批號', '機台', '狀態'])
    expect(w!.emitted('update:fixedColumns')!.at(-1)).toEqual([['lot']])
    await button('pin', '狀態').trigger('click')
    await nextTick()
    await w!.setProps({ columns: [...COLUMNS().map((c) => ({ ...c, title: `${c.title}*` })), { title: '備註', dataIndex: 'note', width: 80 }] } as never)
    await nextTick()
    expect(heads()).toEqual(['批號*', '狀態*', '機台*', '備註'])
  })
})
