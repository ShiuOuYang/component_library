/**
 * 右鍵選單裡有哪些項目：格子、整欄、整列，和工作表的分頁。都是純函式，選了要做什麼在 ChptExcelEditor
 */
import { colName, type CellPos, type CellRange } from '../formula/cellRef'
import { formatHotkey, isMac } from '../../shared/commandSearch'
import type { ChptLocale } from '../../shared/locale'
import type { ContextMenuItem } from '../../ui/ChptContextMenu.vue'

type Texts = ChptLocale['excelEditor']['menu']

export type GridAction =
  | 'cut' | 'copy' | 'paste' | 'pasteValues' | 'insertClip'
  | 'insertRows' | 'insertRowsBelow' | 'insertColumns' | 'insertColumnsRight' | 'deleteRows' | 'deleteColumns'
  | 'clear' | 'clearFormats' | 'sortAsc' | 'sortDesc' | 'sortHead' | 'merge' | 'unmerge' | 'fit' | 'freeze' | 'unfreeze'
export type SheetAction = 'rename' | 'duplicate' | 'left' | 'right' | 'remove'

/** 選單的一項；key 是要做的事 */
export interface MenuItem<Action> extends ContextMenuItem {
  key: Action & string
}

/** 打開的時候選了什麼 */
export interface GridState {
  range: CellRange
  active: CellPos
  /** 整張表幾列、幾欄 */
  rows: number
  cols: number
  /** 凍結了幾列、幾欄 */
  frozen: { rows: number; cols: number }
  /** 作用中的是合併的 */
  merged: boolean
  /** 選到的欄（列）調過寬度（高度） */
  sized: boolean
  /** 複製、剪下的是整列（整欄），幾列。off：不能插在這裡 */
  clip?: { axis: 'row' | 'col'; count: number; cut: boolean; off: boolean }
  /** 剛排好序，標題是猜的：猜錯了換過來 */
  headFix?: string
  editable: boolean
}

/** 按鍵。Mac 用符號，不用加號 */
export const keysText = (hotkey: string): string => formatHotkey(hotkey).join(isMac() ? '' : '+')

/** 一組一組的，中間畫線；整組都沒有的跳過 */
const grouped = <T extends ContextMenuItem>(...groups: T[][]): T[] =>
  groups.flatMap((group) => group.map((item, i) => (i ? item : { ...item, divided: true })))

/** 選的是整欄還是整列；整張表都選的、只選幾格的是 null */
function wholeOf({ range: { rs, re, cs, ce }, rows, cols }: Pick<GridState, 'range' | 'rows' | 'cols'>): 'row' | 'col' | null {
  const [col, row] = [rs === 1 && re === rows, cs === 1 && ce === cols]
  return col === row ? null : col ? 'col' : 'row'
}

/** 凍結到哪裡：按在標題上的，包括選到的那幾欄（列），另一邊不動；按在格子上的，是它的上面、左邊（Excel 也是） */
export function freezeTo(state: Pick<GridState, 'range' | 'rows' | 'cols' | 'active' | 'frozen'>): { rows: number; cols: number } {
  const { range, active, frozen } = state
  const whole = wholeOf(state)
  if (whole === 'row') return { rows: range.re, cols: frozen.cols }
  if (whole === 'col') return { rows: frozen.rows, cols: range.ce }
  return { rows: active.r - 1, cols: active.c - 1 }
}

/** 格子、標題上的。選了整欄的只有欄的，選了整列的只有列的 */
export function gridMenu(t: Texts, state: GridState): MenuItem<GridAction>[] {
  const { range, active, rows, cols, frozen, merged, sized, clip, headFix, editable } = state
  const { rs, re, cs, ce } = range
  const whole = wholeOf(state)
  /** 整張表都選了：上面、左邊沒有地方可以插入 */
  const all = !whole && re - rs + 1 === rows && ce - cs + 1 === cols
  const [forRows, forCols] = [!all && whole !== 'col', !all && whole !== 'row']
  const [height, width] = [re - rs + 1, ce - cs + 1]
  const to = freezeTo(state)
  const only = (when: boolean, ...items: MenuItem<GridAction>[]) => (when ? items : [])
  const changes = (...items: MenuItem<GridAction>[][]) => (editable ? items.flat() : [])

  return grouped(
    [
      ...changes([{ key: 'cut', label: t.cut, shortcut: keysText('mod+x') }]),
      { key: 'copy', label: t.copy, shortcut: keysText('mod+c') },
      ...changes([
        { key: 'paste', label: t.paste, shortcut: keysText('mod+v') },
        // Mac 上每個瀏覽器的按鍵不一樣（Safari 是 ⌥⇧⌘V），不寫
        { key: 'pasteValues', label: t.pasteValues, shortcut: isMac() ? undefined : keysText('mod+shift+v') },
      ]),
    ],
    changes(
      clip && (clip.axis === 'row' ? forRows : forCols) ? [{ key: 'insertClip', label: t.insertClip(clip.count, clip.axis === 'row', clip.cut), disabled: clip.off }] : [],
      only(forRows, { key: 'insertRows', label: t.insertRows(height) }),
      only(whole === 'row', { key: 'insertRowsBelow', label: t.insertRowsBelow(height) }),
      only(forCols, { key: 'insertColumns', label: t.insertColumns(width) }),
      only(whole === 'col', { key: 'insertColumnsRight', label: t.insertColumnsRight(width) }),
      only(forRows, { key: 'deleteRows', label: t.deleteRows(rs, re) }),
      only(forCols, { key: 'deleteColumns', label: t.deleteColumns(colName(cs), colName(ce)) })
    ),
    changes([
      { key: 'clear', label: t.clear, shortcut: keysText('delete') },
      { key: 'clearFormats', label: t.clearFormats },
    ]),
    changes(
      only(whole !== 'row', { key: 'sortAsc', label: t.sortAsc(colName(active.c)) }, { key: 'sortDesc', label: t.sortDesc(colName(active.c)) }),
      headFix ? [{ key: 'sortHead', label: headFix }] : []
    ),
    [
      ...changes(
        only(merged, { key: 'unmerge', label: t.unmerge }),
        only(!merged && !whole && !all && height * width > 1, { key: 'merge', label: t.merge }),
        only(!!whole, { key: 'fit', label: whole === 'col' ? t.fitColumns : t.fitRows, shortcut: keysText('alt+shift+0'), disabled: !sized })
      ),
      ...only((to.rows > 0 || to.cols > 0) && (to.rows !== frozen.rows || to.cols !== frozen.cols), {
        key: 'freeze',
        label: whole === 'row' ? t.freezeRows(to.rows) : whole === 'col' ? t.freezeColumns(colName(to.cols)) : t.freezeCells(to.rows, to.cols),
      }),
      ...only(frozen.rows > 0 || frozen.cols > 0, { key: 'unfreeze', label: t.unfreeze }),
    ]
  )
}

/** 分頁上的。第 at 張，總共 count 張 */
export function sheetMenu(t: Texts, at: number, count: number): MenuItem<SheetAction>[] {
  return grouped<MenuItem<SheetAction>>(
    [
      { key: 'rename', label: t.renameSheet },
      { key: 'duplicate', label: t.copySheet },
    ],
    [
      { key: 'left', label: t.moveLeft, disabled: at === 0 },
      { key: 'right', label: t.moveRight, disabled: at === count - 1 },
    ],
    [{ key: 'remove', label: t.removeSheet, danger: true, disabled: count === 1 }]
  )
}
