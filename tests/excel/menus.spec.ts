import { afterEach, describe, expect, it, vi } from 'vitest'
import { freezeTo, gridMenu, sheetMenu, type GridState } from '@/components/library/excel/editor/menus'
import { enUS, zhTW } from '@/components/library/shared/locale'
import type { ContextMenuItem } from '@/components/library/ui/ChptContextMenu.vue'

/** 一張 20 列、6 欄的表；range 是 [第幾列, 第幾欄, 到第幾列, 到第幾欄] */
const at = ([rs, cs, re = rs, ce = cs]: number[], extra: Partial<GridState> = {}): GridState => ({
  range: { rs, cs, re, ce },
  active: { r: rs, c: cs },
  rows: 20,
  cols: 6,
  frozen: { rows: 0, cols: 0 },
  merged: false,
  sized: false,
  editable: true,
  ...extra,
})
/** 一組一行；( ) 是不能按的 */
const read = (items: ContextMenuItem[]) =>
  items.reduce<string[]>((lines, { divided, disabled, label }) => {
    const shown = disabled ? `(${label})` : label
    return divided ? [...lines, shown] : [...lines.slice(0, -1), `${lines.at(-1)} ${shown}`]
  }, [])
const zh = (state: GridState) => read(gridMenu(zhTW.excelEditor.menu, state))
const en = (state: GridState) => read(gridMenu(enUS.excelEditor.menu, state))
const mac = () => vi.stubGlobal('navigator', { platform: 'MacIntel', userAgent: 'Mac' })
afterEach(() => void vi.unstubAllGlobals())

const CLIP = '剪下 複製 貼上 只貼上值'
const CLEAR = '清除內容 清除格式'
/** 依哪一欄排序 */
const SORT = (column: string) => `依 ${column} 欄由小到大排序 依 ${column} 欄由大到小排序`

describe('格子上的', () => {
  it('一格：列、欄都能插入刪除；凍結的是上面、左邊，沒有的那一邊不寫', () => {
    expect(zh(at([3, 2]))).toEqual([CLIP, '在上方插入 1 列 在左邊插入 1 欄 刪除第 3 列 刪除 B 欄', CLEAR, SORT('B'), '凍結上面 2 列、左邊 1 欄'])
    expect(zh(at([3, 1])).at(-1)).toBe('凍結上面 2 列')
    expect(zh(at([1, 3])).at(-1)).toBe('凍結左邊 2 欄')
    // A1 的上面、左邊什麼都沒有
    expect(zh(at([1, 1])).at(-1)).toBe(SORT('A'))
  })

  it('選了幾格：插入、刪除一樣多，可以合併；已經合併的是取消', () => {
    expect(zh(at([2, 2, 4, 3])).slice(1)).toEqual(['在上方插入 3 列 在左邊插入 2 欄 刪除第 2～4 列 刪除 B～C 欄', CLEAR, SORT('B'), '合併儲存格 凍結上面 1 列、左邊 1 欄'])
    expect(zh(at([2, 2, 4, 3], { merged: true })).at(-1)).toBe('取消合併 凍結上面 1 列、左邊 1 欄')
    // 只有一欄、一列的也可以合併
    expect(zh(at([2, 2, 4, 2])).at(-1)).toMatch(/^合併儲存格/)
    expect(zh(at([2, 2, 2, 4])).at(-1)).toMatch(/^合併儲存格/)
  })

  it('選了整欄：只有欄的，多了插在右邊、照內容的寬度（沒調過的不能按）', () => {
    expect(zh(at([1, 2, 20, 3]))).toEqual([CLIP, '在左邊插入 2 欄 在右邊插入 2 欄 刪除 B～C 欄', CLEAR, SORT('B'), '(欄寬照內容) 凍結到 C 欄'])
    expect(zh(at([1, 2, 20, 2], { sized: true })).at(-1)).toBe('欄寬照內容 凍結到 B 欄')
  })

  it('選了整列：只有列的，不能排序', () => {
    expect(zh(at([5, 1, 6, 6]))).toEqual([CLIP, '在上方插入 2 列 在下方插入 2 列 刪除第 5～6 列', CLEAR, '(列高照內容) 凍結到第 6 列'])
  })

  it('整張表：沒有地方可以插入', () => {
    expect(zh(at([1, 1, 20, 6]))).toEqual([CLIP, CLEAR, SORT('A')])
  })

  it('複製、剪下的是整列、整欄：可以插進來；不能插的地方不能按。選到的是整欄時不寫列的', () => {
    const rows = { clip: { axis: 'row', count: 3, cut: true, off: false } } as const
    expect(zh(at([3, 2], rows))[1]).toBe('在上方插入剪下的 3 列 在上方插入 1 列 在左邊插入 1 欄 刪除第 3 列 刪除 B 欄')
    expect(zh(at([5, 1, 5, 6], { clip: { ...rows.clip, off: true } }))[1]).toBe('(在上方插入剪下的 3 列) 在上方插入 1 列 在下方插入 1 列 刪除第 5 列')
    expect(zh(at([1, 2, 20, 2], rows))[1]).toBe('在左邊插入 1 欄 在右邊插入 1 欄 刪除 B 欄')
    const cols = { clip: { axis: 'col', count: 1, cut: false, off: false } } as const
    expect(zh(at([1, 2, 20, 2], cols))[1]).toMatch(/^在左邊插入複製的 1 欄 在左邊插入 1 欄/)
    expect(zh(at([5, 1, 5, 6], cols))[1]).toMatch(/^在上方插入 1 列/)
    // 唯讀、整張表都不行
    expect([...zh(at([3, 2], { ...rows, editable: false })), ...zh(at([1, 1, 20, 6], rows))].join()).not.toContain('插入')
    expect(en(at([3, 2], rows))[1]).toMatch(/^Insert 3 cut rows above/)
    expect(en(at([3, 2], cols))[1]).toMatch(/^Insert 1 copied column left/)
  })

  it('排序照作用中的那一欄；剛排好、標題是猜的，猜錯了可以換過來', () => {
    expect(zh(at([2, 2, 4, 3], { active: { r: 2, c: 3 } }))[3]).toBe(SORT('C'))
    expect(zh(at([2, 2], { headFix: '第 1 列也要排' }))[3]).toBe(`${SORT('B')} 第 1 列也要排`)
  })

  it('已經凍結的：可以取消；凍結到同一個地方的不用再寫一次', () => {
    const frozen = { rows: 2, cols: 1 }
    expect(zh(at([3, 2], { frozen })).at(-1)).toBe('取消凍結')
    expect(zh(at([5, 4], { frozen })).at(-1)).toBe('凍結上面 4 列、左邊 3 欄 取消凍結')
    // 只差一邊也算不一樣
    expect(zh(at([3, 3], { frozen })).at(-1)).toBe('凍結上面 2 列、左邊 2 欄 取消凍結')
    // 按在標題上的只換一邊
    expect(zh(at([1, 1, 20, 1], { frozen })).at(-1)).toBe('(欄寬照內容) 取消凍結')
    expect(zh(at([1, 1], { frozen: { rows: 0, cols: 3 } })).at(-1)).toBe('取消凍結')
  })

  it('唯讀：只有複製、凍結', () => {
    expect(zh(at([3, 2], { editable: false }))).toEqual(['複製', '凍結上面 2 列、左邊 1 欄'])
    expect(zh(at([1, 2, 20, 2], { editable: false, frozen: { rows: 1, cols: 0 } }))).toEqual(['複製', '凍結到 B 欄 取消凍結'])
    expect(zh(at([1, 1], { editable: false }))).toEqual(['複製'])
  })

  it('凍結到哪裡：標題上的包括選到的，另一邊不動', () => {
    const frozen = { rows: 2, cols: 1 }
    expect(freezeTo(at([4, 3, 9, 5], { frozen, active: { r: 9, c: 5 } }))).toEqual({ rows: 8, cols: 4 })
    expect(freezeTo(at([1, 3, 20, 4], { frozen }))).toEqual({ rows: 2, cols: 4 })
    expect(freezeTo(at([4, 1, 5, 6], { frozen }))).toEqual({ rows: 5, cols: 1 })
  })

  it('旁邊寫著按鍵；Mac 用符號，只貼上值的不寫（每個瀏覽器不一樣）', () => {
    const keys = () => gridMenu(zhTW.excelEditor.menu, at([1, 2, 20, 2])).flatMap(({ label, shortcut }) => (shortcut ? [`${label} ${shortcut}`] : []))
    expect(keys()).toEqual(['剪下 Ctrl+X', '複製 Ctrl+C', '貼上 Ctrl+V', '只貼上值 Ctrl+Shift+V', '清除內容 Delete', '欄寬照內容 Alt+Shift+0'])
    mac()
    expect(keys()).toEqual(['剪下 ⌘X', '複製 ⌘C', '貼上 ⌘V', '清除內容 Delete', '欄寬照內容 ⌥⇧0'])
  })

  it('英文：一個和好幾個', () => {
    expect(en(at([3, 2]))).toEqual([
      'Cut Copy Paste Paste values only',
      'Insert 1 row above Insert 1 column left Delete row 3 Delete column B',
      'Clear contents Clear formatting',
      'Sort by column B, smallest first Sort by column B, largest first',
      'Freeze 2 rows and 1 column',
    ])
    expect(en(at([2, 3, 3, 4], { merged: true, frozen: { rows: 9, cols: 9 } })).slice(1)).toEqual([
      'Insert 2 rows above Insert 2 columns left Delete rows 2–3 Delete columns C–D',
      'Clear contents Clear formatting',
      'Sort by column C, smallest first Sort by column C, largest first',
      'Unmerge cells Freeze 1 row and 2 columns Unfreeze',
    ])
    expect(en(at([1, 2, 20, 3])).slice(1)).toEqual(['Insert 2 columns left Insert 2 columns right Delete columns B–C', 'Clear contents Clear formatting', 'Sort by column B, smallest first Sort by column B, largest first', '(Fit width to contents) Freeze up to column C'])
    expect(en(at([5, 1, 5, 6])).slice(1)).toEqual(['Insert 1 row above Insert 1 row below Delete row 5', 'Clear contents Clear formatting', '(Fit height to contents) Freeze up to row 5'])
  })
})

describe('工作表分頁上的', () => {
  const tabs = (index: number, count: number) => read(sheetMenu(zhTW.excelEditor.menu, index, count))

  it('最前面的不能往左、最後面的不能往右，只剩一張不能刪', () => {
    expect(tabs(1, 3)).toEqual(['重新命名 複製一張', '往左移 往右移', '刪除'])
    expect(tabs(0, 3)[1]).toBe('(往左移) 往右移')
    expect(tabs(2, 3)[1]).toBe('往左移 (往右移)')
    expect(tabs(0, 1)).toEqual(['重新命名 複製一張', '(往左移) (往右移)', '(刪除)'])
  })
})
