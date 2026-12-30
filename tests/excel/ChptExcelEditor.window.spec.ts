import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptExcelEditor from '@/components/library/excel/ChptExcelEditor.vue'
import { fakeList } from '../shared/fakeList'

/** 上千列：只畫看得到的附近，選取、編輯、合併、凍結照樣對；換一格只重畫有變的那幾列 */

type Rows = Record<string, unknown>[]
const ROW = 24
const PANEL = 480

let w: VueWrapper
let layout: ReturnType<typeof fakeList>
/** 這段時間重畫了哪幾列 */
let redrawn: number[] = []
const watchRows = {
  updated(this: { $options: { __name?: string }; $props: { r: number } }) {
    if (this.$options.__name === 'ExcelRow') redrawn.push(this.$props.r)
  },
}

beforeEach(() => {
  layout = fakeList({ view: 900, panel: PANEL, height: () => ROW })
})
afterEach(() => {
  w.unmount()
  document.head.querySelectorAll('style').forEach((style) => style.remove())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const settled = async () => {
  for (let i = 0; i < 4; i++) await nextTick()
}
async function mountIt(props: Record<string, unknown> = {}) {
  w = mount(ChptExcelEditor, { props: { colCount: 6, ...props }, attachTo: document.body, global: { mixins: [watchRows] } })
  await settled()
  redrawn = []
}
const lots = (n: number): Rows => Array.from({ length: n }, (_, i) => ({ A: `LOT-${i + 1}`, B: i + 1 }))

const body = () => w.get('tbody').element
const cell = (r: number, c: number) => w.find(`[data-rc="${r},${c}"]`)
/** 顯示的文字；空白的格子裡什麼都沒有 */
const text = (r: number, c: number) => (cell(r, c).find('.cell-display').exists() ? cell(r, c).find('.cell-display').text() : '')
/** 畫出來的是第幾列 */
const drawn = () => w.findAll('tbody .grid-row-header').map((head) => Number(head.text()))
const heads = () => w.findAll('thead th')
/** 欄標題裡撐開欄寬用的字 */
const sizers = (c: number) => heads()[c].findAll('.col-sizer').map((one) => one.text())
const grid = () => w.get('.excel-grid')
const emitted = () => w.emitted('update:modelValue')?.at(-1)?.[0] as Rows
const selection = () => (w.emitted('selection-change')?.at(-1)?.[0] as { range: string } | undefined)?.range
const key = async (name: string, options = {}) => {
  await grid().trigger('keydown', { key: name, ...options })
  await settled()
}
async function press(r: number, c: number, options = {}) {
  await cell(r, c).trigger('mousedown', options)
  document.dispatchEvent(new MouseEvent('mouseup'))
  await settled()
}
async function type(value: string) {
  await key('F2')
  await w.get('input.cell-editor').setValue(value)
  await w.get('input.cell-editor').trigger('keydown', { key: 'Enter' })
  await settled()
}
const scrollTo = async (y: number) => {
  layout.scroll(body(), y)
  await settled()
}
/** 看得到的第一列 */
const topRow = () => Math.floor(grid().element.scrollTop / ROW) + 1

describe('只畫看得到的附近', () => {
  it('兩千列：畫幾十列，捲動軸跟全部畫出來時一樣長，捲到哪裡都沒有空白', async () => {
    await mountIt({ modelValue: lots(2000) })
    expect(drawn().length).toBeLessThan(60)
    expect(layout.total(body())).toBe(2001 * ROW)
    for (const y of [300, 6000, 30_000, 2001 * ROW - PANEL, 0]) {
      await scrollTo(y)
      expect(layout.blank(body()), `捲到 ${y}`).toBe(0)
      expect(drawn(), `捲到 ${y}`).toContain(topRow())
      expect(text(topRow(), 1), `捲到 ${y}`).toBe(`LOT-${topRow()}`)
    }
  })

  it('報讀器知道總共幾列、現在是第幾列（欄標題算第一列）', async () => {
    await mountIt({ modelValue: lots(2000) })
    expect(w.get('table').attributes('aria-rowcount')).toBe('2002')
    await scrollTo(6000)
    expect(cell(251, 1).element.closest('tr')!.getAttribute('aria-rowindex')).toBe('252')
  })

  it('不多的時候全部畫出來，不用另外標', async () => {
    await mountIt({ modelValue: lots(60) })
    expect(drawn()).toHaveLength(61)
    expect(w.get('table').attributes('aria-rowcount')).toBeUndefined()
    expect(w.find('.col-sizer').exists()).toBe(false)
  })

  it('Ctrl+F 是自己的尋找：不用全部畫出來，走到找到的那一列；再按一次才是瀏覽器的搜尋，全部畫出來才找得到', async () => {
    await mountIt({ modelValue: lots(300) })
    await key('f', { ctrlKey: true })
    expect(drawn().length).toBeLessThan(60)
    const input = w.get<HTMLInputElement>('[data-excel-find] input')
    await input.setValue('LOT-250')
    await settled()
    expect(topRow()).toBeGreaterThan(200)
    expect([drawn().length < 60, drawn().includes(250), text(250, 1)]).toEqual([true, true, 'LOT-250'])
    expect(w.findAll('.cell-found').map((el) => el.attributes('data-rc'))).toEqual(['250,1'])
    // 沒畫出來的也算
    await input.setValue('LOT-1')
    await settled()
    expect(w.get('[data-excel-find] [role="status"]').text()).toContain('111')
    expect(w.findAll('.cell-found').length).toBeLessThan(60)

    await input.trigger('keydown', { key: 'f', ctrlKey: true })
    await settled()
    expect(drawn()).toHaveLength(301)
  })

  it('選了一整欄再找：選取範圍不變，照樣捲到找到的那一列', async () => {
    await mountIt({ modelValue: lots(300) })
    await heads()[1].trigger('mousedown')
    await key('f', { ctrlKey: true })
    await w.get<HTMLInputElement>('[data-excel-find] input').setValue('LOT-250')
    await settled()
    expect([selection(), cell(250, 1).classes().includes('cell-active')]).toEqual(['A1:A301', true])
    expect(topRow()).toBeGreaterThan(200)
  })
})

describe('換一格只重畫有變的', () => {
  it('往下一格是兩列；打字是那一列；選一大塊是多出來的那幾列', async () => {
    await mountIt({ modelValue: lots(2000) })
    await press(3, 2)
    redrawn = []
    await key('ArrowDown')
    expect([...new Set(redrawn)].sort()).toEqual([3, 4])

    await key('F2')
    redrawn = []
    await w.get('input.cell-editor').setValue('LOT-X')
    await settled()
    expect([...new Set(redrawn)]).toEqual([4])

    await w.get('input.cell-editor').trigger('keydown', { key: 'Escape' })
    await settled()
    redrawn = []
    await press(8, 3, { shiftKey: true })
    expect([...new Set(redrawn)].sort()).toEqual([4, 5, 6, 7, 8])
  })

  it('改一格、復原：公式在的那一列也跟著重畫，其他列不動', async () => {
    const rows = lots(2000)
    rows[9].C = '=SUM(B1:B2000)'
    await mountIt({ modelValue: rows })
    expect(text(10, 3)).toBe('2001000')
    await press(5, 2)
    redrawn = []
    await type('1005')
    expect(text(10, 3)).toBe('2002000')
    expect([...new Set(redrawn)].sort((a, b) => a - b)).toEqual([5, 6, 10])
    redrawn = []
    await key('z', { ctrlKey: true })
    expect(text(10, 3)).toBe('2001000')
    expect([...new Set(redrawn)]).toEqual(expect.arrayContaining([5, 10]))
    expect(new Set(redrawn).size).toBeLessThanOrEqual(3)
  })
})

describe('移到沒畫出來的那一格', () => {
  it('Ctrl+End、Ctrl+方向鍵、Ctrl+Home：捲過去，看得到那一格', async () => {
    await mountIt({ modelValue: lots(2000) })
    await key('End', { ctrlKey: true })
    expect(selection()).toBe('B2000')
    expect(text(2000, 2)).toBe('2000')
    expect(topRow()).toBe(2000 - PANEL / ROW + 1)
    expect(layout.blank(body())).toBe(0)

    await key('ArrowUp', { ctrlKey: true })
    expect(selection()).toBe('B1')
    expect(topRow()).toBe(1)
    await key('ArrowDown', { ctrlKey: true, shiftKey: true })
    expect(selection()).toBe('B1:B2000')
    expect(cell(2000, 2).classes()).toContain('cell-selected')
    await key('Home', { ctrlKey: true })
    expect(topRow()).toBe(1)
  })

  it('名稱框、ref 的 goTo()：跳到沒畫出來的那一格也看得到', async () => {
    await mountIt({ modelValue: lots(2000) })
    const box = w.get<HTMLInputElement>('[data-name-box]')
    await box.trigger('focus')
    await box.setValue('B1500')
    await box.trigger('keydown', { key: 'Enter' })
    await settled()
    expect([selection(), text(1500, 2), topRow()]).toEqual(['B1500', '1500', 1500 - PANEL / ROW + 1])
    ;(w.vm as unknown as { goTo: (address: string) => boolean }).goTo('A200:A210')
    await settled()
    expect([selection(), text(200, 1), topRow()]).toEqual(['A200:A210', 'LOT-200', 200])
  })

  it('選整欄按 Σ：捲到寫結果的那一列', async () => {
    await mountIt({ modelValue: lots(2000) })
    await heads()[2].trigger('mousedown')
    document.dispatchEvent(new MouseEvent('mouseup'))
    await key('=', { altKey: true })
    expect([selection(), text(2001, 2), topRow()]).toEqual(['B2001', '2001000', 2001 - PANEL / ROW + 1])
    expect(layout.blank(body())).toBe(0)
  })

  it('選一整欄清掉、復原：沒畫出來的也算', async () => {
    await mountIt({ modelValue: lots(2000) })
    await heads()[2].trigger('mousedown')
    await key('Delete')
    expect(emitted()).toHaveLength(2000)
    expect(emitted().every((row) => Object.keys(row).join() === 'A')).toBe(true)
    await key('z', { ctrlKey: true })
    expect(emitted()[1999]).toEqual({ A: 'LOT-2000', B: 2000 })
  })

  it('編輯到一半捲走再捲回來：打的字還在，按 Enter 寫進原本那一格', async () => {
    await mountIt({ modelValue: lots(2000) })
    await press(2, 1)
    await key('F2')
    await w.get('input.cell-editor').setValue('打到一半')
    await scrollTo(20_000)
    const input = w.get<HTMLInputElement>('input.cell-editor').element
    expect(input.value).toBe('打到一半')
    expect(document.activeElement).toBe(input)
    await scrollTo(0)
    await w.get('input.cell-editor').trigger('keydown', { key: 'Enter' })
    await settled()
    expect(text(2, 1)).toBe('打到一半')
  })
})

describe('合併、凍結', () => {
  it('跨列合併的只看得到最後一列：從頭開始畫，格子才不會位移', async () => {
    await mountIt({ modelValue: [{ A: '第一站' }, ...lots(2000).slice(1)] })
    const last = 80
    await press(1, 1)
    await scrollTo((last - 1) * ROW)
    await press(last, 1, { shiftKey: true })
    expect(selection()).toBe(`A1:A${last}`)
    await w.get('button[aria-label="合併儲存格"]').trigger('click')
    await settled()
    // 作用中的、選到的本來就留著：移到別的地方再看
    await key('End', { ctrlKey: true })
    expect(drawn()).not.toContain(2)
    await scrollTo((last - 1) * ROW)
    expect(cell(1, 1).attributes('rowspan')).toBe(String(last))
    expect(drawn().filter((r) => r <= last)).toHaveLength(last)
    expect(cell(last, 1).exists()).toBe(false)
    expect(layout.blank(body())).toBe(0)
  })

  it('疊在一起的合併（A1:A60、B40:B90）算同一組', async () => {
    await mountIt({ rowCount: 2000 })
    const merge = async (from: [number, number], to: number) => {
      await scrollTo((from[0] - 1) * ROW)
      await press(...from)
      await scrollTo((to - 1) * ROW)
      await press(to, from[1], { shiftKey: true })
      await w.get('button[aria-label="合併儲存格"]').trigger('click')
      await settled()
    }
    await merge([1, 1], 60)
    await merge([40, 2], 90)
    await key('End', { ctrlKey: true })
    await press(1, 3)
    await scrollTo(85 * ROW)
    // 第 90 列看得到：連同第 1 列開始的那一組都要
    expect(drawn().filter((r) => r <= 90)).toHaveLength(90)
  })

  it('凍結的列捲遠了也畫著', async () => {
    await mountIt({ modelValue: lots(2000) })
    await press(4, 2)
    await w.get('button[aria-label^="凍結"]').trigger('click')
    await key('End', { ctrlKey: true })
    expect(drawn().slice(0, 4)).toEqual([1, 2, 3, expect.any(Number)])
    expect(drawn()[3]).toBeGreaterThan(1900)
    expect(cell(3, 1).classes()).toEqual(expect.arrayContaining(['sticky-row', 'sticky-col']))
  })
})

describe('欄寬不會跟著捲動變', () => {
  const wide = '這一格特別長：回焊爐溫度偏高，已通知製程'

  it('每一欄最寬的字放在欄標題裡撐著，看不見、報讀器也不唸', async () => {
    const rows = lots(2000)
    rows[1500].A = wide
    rows[1700].C = wide
    await mountIt({ modelValue: rows })
    expect(sizers(1)[0]).toBe(wide)
    expect(sizers(1)).toHaveLength(3)
    expect(sizers(3)).toEqual([wide])
    expect(sizers(4)).toEqual([])
    expect(heads()[1].get('.col-sizer').attributes('aria-hidden')).toBe('true')
    // 列標題也是：一樣是四位數裡最寬的
    expect(heads()[0].get('.row-sizer').text()).toMatch(/^(\d)\1{3}$/)
  })

  it('空白的格子裡什麼都不放，一整張的元素少一半', async () => {
    await mountIt({ modelValue: lots(2000) })
    await press(2, 1)
    expect(cell(5, 6).element.childElementCount).toBe(0)
    expect(cell(5, 1).element.childElementCount).toBe(1)
    // 作用中的才有控點、輸入框，整張只有一個
    expect(cell(2, 1).findAll('*').map((one) => one.classes().at(-1))).toEqual(['cell-ready', 'cell-display', 'fill-handle'])
    await press(5, 6)
    expect(w.findAll('.excel-grid input')).toHaveLength(1)
    await key('F2')
    expect(cell(5, 6).find('input.cell-editor').exists()).toBe(true)
    await key('Escape')
    await press(1, 1)
    expect(cell(5, 6).element.childElementCount).toBe(0)
  })

  it('改短、復原、改成粗體、公式的結果變長：跟著換', async () => {
    const rows = lots(2000)
    rows[2].A = wide
    rows[0].C = '=A1'
    rows[1].C = '=B1&"-合計"'
    await mountIt({ modelValue: rows })
    expect(sizers(1)[0]).toBe(wide)
    await press(3, 1)
    await type('短')
    expect(sizers(1)).not.toContain(wide)
    await key('z', { ctrlKey: true })
    expect(sizers(1)[0]).toBe(wide)

    expect(sizers(3)).toContain('1-合計')
    await press(1, 2)
    await type('123456789')
    expect(sizers(3)[0]).toBe('123456789-合計')

    // 一樣多字的，粗的比較寬
    expect(sizers(1)).not.toContain('LOT-2000')
    await key('End', { ctrlKey: true })
    await key('Home')
    await key('b', { ctrlKey: true })
    expect(sizers(1).slice(0, 2)).toEqual([wide, 'LOT-2000'])
    expect(heads()[1].findAll('.col-sizer').map((one) => one.classes('font-bold'))).toEqual([false, true, false])
  })

  it('跨欄合併的標題不算在第一欄頭上；放不下的那一列一直畫著', async () => {
    const rows = lots(2000)
    rows[0] = { A: wide.repeat(3) }
    await mountIt({ modelValue: rows })
    expect(sizers(1)[0]).toBe(wide.repeat(3))
    await press(1, 1)
    await key('ArrowRight', { shiftKey: true })
    await w.get('button[aria-label="合併儲存格"]').trigger('click')
    await settled()
    expect(sizers(1)).not.toContain(wide.repeat(3))
    await key('End', { ctrlKey: true })
    expect(drawn()[0]).toBe(1)
    expect(drawn()[1]).toBeGreaterThan(1900)
  })
})
