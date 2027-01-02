import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptTable from '@/components/library/ui/ChptTable.vue'

/** 表格最高到哪裡（maxHeight）、虛擬捲動的 height：超過的在表格裡捲，表頭、合計列留著 */

const rows = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, sn: `SN-${100 + i}`, line: i % 2 ? 'A' : 'B', ct: i }))
const columns = [
  { key: 'sn', title: '序號' },
  { key: 'line', title: '產線' },
  { key: 'ct', title: 'CT', summary: 'max' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function table(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptTable, { props: { data: rows, columns, defaultPageSize: 10, filterable: true, selectable: true, ...props }, attachTo: document.body } as never) as VueWrapper
  return wrapper
}
const root = (w: VueWrapper) => w.element as HTMLElement
/** 捲動的那一層：表格的外面 */
const box = (w: VueWrapper) => w.find('table').element.parentElement as HTMLElement
const sizes = (el: HTMLElement) => [el.style.height, el.style.maxHeight]
const sticky = (w: VueWrapper) => [w.find('thead').classes('is-sticky-head'), w.find('tfoot').classes('is-sticky-foot'), box(w).classList.contains('overflow-y-auto')]

describe('ChptTable：高度', () => {
  it('maxHeight：數字是 px，也可以給 CSS 值；表頭、合計列留著。沒給就照舊，整頁一起捲', async () => {
    const w = table({ maxHeight: 300 })
    expect(sizes(box(w))).toEqual(['', '300px'])
    expect(sticky(w)).toEqual([true, true, true])
    await w.setProps({ maxHeight: '60vh' })
    expect(sizes(box(w))).toEqual(['', '60vh'])
    expect(sizes(root(w))).toEqual(['', ''])
    await w.setProps({ maxHeight: undefined })
    expect(sizes(box(w))).toEqual(['', ''])
    expect(sticky(w)).toEqual([false, false, false])
    expect(root(w).classList.contains('mb-5')).toBe(true)
  })

  it('百分比算整個元件：寫在最外層，工具列、分頁照原本的高度，只有中間的表格縮；底下不留空', () => {
    const w = table({ maxHeight: '100%' })
    expect(sizes(root(w))).toEqual(['', '100%'])
    expect(sizes(box(w))).toEqual(['', ''])
    expect(['mb-5', 'min-h-0'].map((name) => root(w).classList.contains(name))).toEqual([false, true])
    expect(['flex', 'min-h-0', 'flex-col'].every((name) => box(w).parentElement!.classList.contains(name))).toBe(true)
    expect(sticky(w)).toEqual([true, true, true])
  })

  it('virtual：height 是固定的高度，maxHeight 是最多到那裡', () => {
    expect(sizes(box(table({ virtual: true })))).toEqual(['28rem', ''])
    wrapper!.unmount()
    const w = table({ virtual: true, height: '20rem', maxHeight: 300 })
    expect(sizes(box(w))).toEqual(['', '300px'])
  })

  it('virtual 的百分比：填滿外層；外層沒有固定高度時最多一個畫面高，不會把每一列都畫出來', () => {
    const fill = table({ virtual: true, height: '100%' })
    expect(sizes(root(fill))).toEqual(['100%', ''])
    expect(sizes(box(fill))).toEqual(['', '100dvh'])
    expect([box(fill), box(fill).parentElement!].map((el) => el.classList.contains('flex-1'))).toEqual([true, true])
    fill.unmount()
    // 最多填滿：資料少時跟著變矮，不撐開
    const most = table({ virtual: true, maxHeight: '100%' })
    expect(sizes(root(most))).toEqual(['', '100%'])
    expect(sizes(box(most))).toEqual(['', '100dvh'])
    expect(box(most).classList.contains('flex-1')).toBe(false)
  })

  it('換頁、每頁筆數、排序、搜尋、篩選之後從頭看；勾選、資料更新時留在原地', async () => {
    const w = table({ maxHeight: 200, defaultPageSize: 5 })
    const moved = async (change: () => unknown) => {
      box(w).scrollTop = 80
      await change()
      await nextTick()
      await nextTick()
      return box(w).scrollTop === 0
    }
    const size = w.find<HTMLInputElement>('input[aria-label="每頁筆數"]')
    size.element.value = '10'
    expect(await moved(() => size.trigger('change'))).toBe(true)
    expect(w.findAll('tbody tr.data-row')).toHaveLength(10)
    expect(await moved(() => w.find('button[aria-label="下一頁"]').trigger('click'))).toBe(true)
    expect(await moved(() => w.find('thead th.is-sortable').trigger('click'))).toBe(true)
    expect(await moved(() => w.find('input[enterkeyhint="search"]').setValue('SN-1'))).toBe(true)
    expect(await moved(() => w.setProps({ filters: { line: ['A'] } }))).toBe(true)
    expect(await moved(() => w.find('tbody input.table-check').setValue(true))).toBe(false)
    expect(await moved(() => w.setProps({ data: rows.slice(0, 20) }))).toBe(false)
  })

  it('沒有在表格裡捲的，換頁時不動捲軸', async () => {
    const w = table()
    box(w).scrollTop = 80
    await w.find('button[aria-label="下一頁"]').trigger('click')
    await nextTick()
    expect(box(w).scrollTop).toBe(80)
  })

  it('列印時整張印出來；虛擬捲動只畫了看得到的，照舊', () => {
    const print = (el: HTMLElement) => [...el.classList].filter((name) => name.startsWith('print:'))
    expect(print(box(table({ maxHeight: 300 })))).toEqual(['print:!max-h-none', 'print:!overflow-visible'])
    wrapper!.unmount()
    const share = table({ maxHeight: '100%' })
    expect(print(root(share))).toEqual(['print:!max-h-none'])
    share.unmount()
    expect(print(box(table({ maxHeight: 300, virtual: true })))).toEqual([])
    wrapper!.unmount()
    expect(print(box(table()))).toEqual([])
  })

  it('固定住的格子，線畫在格子裡（border-collapse 的線不跟著走，會空出一條縫）', () => {
    const css = readFileSync('src/components/library/ui/ChptTable.vue', 'utf8').split('<style scoped>')[1]
    const rule = (selector: string) => css.slice(css.indexOf(`${selector} {`)).split('}')[0]
    for (const selector of ['.header-cell.has-divider.is-fixed', '.is-sticky-head .header-cell', '.is-sticky-head .header-cell.has-divider', '.is-sticky-foot :deep(tr:first-child > *)', '.is-sticky-foot :deep(tr.summary-row > *)']) {
      expect(rule(selector), selector).toMatch(/border-(?:left|bottom|top): 0;/)
      expect(rule(selector), selector).toMatch(/box-shadow: inset /)
    }
    // 底下的列捲過去時不能透出來
    expect(rule('tfoot.is-sticky-foot')).toMatch(/background-color: rgb\(var\(--t-surface-secondary\)\)/)
  })
})
