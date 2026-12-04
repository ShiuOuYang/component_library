import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTable from '@/components/library/ui/ChptTable.vue'

/** 搜尋（清除鈕、報讀筆數、遠端模式）、表格名稱、可捲動區域的鍵盤可及性 */

const columns = [
  { key: 'name', title: '工單' },
  { key: 'qty', title: '數量', sortType: 'number' as const },
]
const rows = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: `WO-${String(i + 1).padStart(3, '0')}`, qty: i }))

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
  vi.restoreAllMocks()
})
function mountTable(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptTable, { props: { columns, data: rows, defaultPageSize: 5, ...props }, attachTo: document.body })
  return wrapper
}
const search = (w: VueWrapper) => w.find('input[type="text"]')
const liveText = (w: VueWrapper) => w.find('input[type="text"] ~ span.sr-only[aria-live]').text()

describe('ChptTable 搜尋', () => {
  it('有關鍵字才出現清除鈕；按下清空、回第 1 頁、送出 search("")，焦點回到搜尋框', async () => {
    const w = mountTable()
    expect(w.find('button[aria-label="清除搜尋"]').exists()).toBe(false)
    await search(w).setValue('WO-01')
    const clear = w.find('button[aria-label="清除搜尋"]')
    expect(clear.exists()).toBe(true)
    await clear.trigger('click')
    expect((search(w).element as HTMLInputElement).value).toBe('')
    expect(w.emitted('search')!.at(-1)).toEqual([''])
    expect(document.activeElement).toBe(search(w).element)
    expect(w.findAll('tbody tr.data-row')).toHaveLength(5)
  })

  it('停止輸入 500ms 後報讀符合筆數；清空後不報讀', async () => {
    vi.useFakeTimers()
    const w = mountTable()
    await search(w).setValue('WO-01')
    expect(liveText(w)).toBe('')
    vi.advanceTimersByTime(300)
    await search(w).setValue('WO-011')
    vi.advanceTimersByTime(300)
    await nextTick()
    expect(liveText(w)).toBe('')
    vi.advanceTimersByTime(250)
    await nextTick()
    expect(liveText(w)).toBe('符合 1 筆')
    await search(w).setValue('')
    vi.advanceTimersByTime(600)
    await nextTick()
    expect(liveText(w)).toBe('')
  })

  it('遠端模式：打字不動頁碼、不報讀（何時查詢由父層決定）', async () => {
    vi.useFakeTimers()
    const w = mountTable({ remote: true, total: 40 })
    ;(w.vm as unknown as { currentPage: number }).currentPage = 3
    await nextTick()
    await search(w).setValue('WO')
    vi.advanceTimersByTime(600)
    await nextTick()
    expect((w.vm as unknown as { currentPage: number }).currentPage).toBe(3)
    expect(liveText(w)).toBe('')
  })
})

describe('ChptTable 名稱與捲動區', () => {
  it('ariaLabel 給表格命名', () => {
    const w = mountTable({ ariaLabel: '工單清單' })
    expect(w.find('table').attributes('aria-label')).toBe('工單清單')
  })

  it('內容沒有超出時捲動區不可聚焦；超出時成為可聚焦、有名稱的 region', async () => {
    const w = mountTable({ ariaLabel: '工單清單' })
    const scroller = w.find('table').element.parentElement as HTMLElement
    expect(scroller.getAttribute('tabindex')).toBeNull()
    expect(scroller.getAttribute('role')).toBeNull()

    // jsdom 沒有排版：模擬左右超出，再觸發一次重新判斷
    Object.defineProperty(scroller, 'scrollWidth', { configurable: true, value: 800 })
    Object.defineProperty(scroller, 'clientWidth', { configurable: true, value: 300 })
    await w.setProps({ virtual: true })
    await nextTick()
    await w.setProps({ virtual: false })
    await nextTick()
    await nextTick()
    expect(scroller.getAttribute('tabindex')).toBe('0')
    expect(scroller.getAttribute('role')).toBe('region')
    expect(scroller.getAttribute('aria-label')).toBe('工單清單')
  })

  it('虛擬捲動固定高度，一律可聚焦；沒給 ariaLabel 時用預設名稱', async () => {
    const w = mountTable({ virtual: true })
    await nextTick()
    const scroller = w.find('table').element.parentElement as HTMLElement
    expect(scroller.getAttribute('tabindex')).toBe('0')
    expect(scroller.getAttribute('aria-label')).toBe('資料表')
  })
})
