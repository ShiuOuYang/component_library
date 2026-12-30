import type { ComputedRef, InjectionKey, ObjectDirective, Ref } from 'vue'
import type { MergeRange } from '../sheetOps'
import type { SheetData } from './sheets'

/** 表格交給每一列用的。都不會換掉：換一格時只有前後兩列的 props 變，其他列不用重畫 */
export interface ExcelGrid {
  /** 正在看的工作表 */
  sheet: ComputedRef<SheetData>
  /** 總共幾欄 */
  cols: ComputedRef<number>
  editable: () => boolean
  /** 有沒有在算公式 */
  formulas: () => boolean
  valueOf: (sheet: SheetData, r: number, c: number) => string | number
  textOf: (sheet: SheetData, r: number, c: number) => string | number
  /** (r, c) 所在的合併範圍 */
  mergeContaining: (r: number, c: number) => MergeRange | undefined
  /** 凍結的欄、列停在離邊多遠（px） */
  frozenLeft: (c: number) => number
  frozenTop: (r: number) => number
  /** 正在格子裡打的 */
  typed: Ref<string | number>
  /** 那一格唸出來的名稱：在哪裡、是什麼 */
  nameOf: (r: number, c: number, text: string | number) => string
  /** 剛走進表格時，說明怎麼離開的那一句的 id */
  hint: ComputedRef<string | undefined>
  /** 見 ready.ts */
  vCellInput: ObjectDirective<HTMLElement>
  onTyping: (event: Event) => void
  onComposed: (event: Event) => void
  onEditorBlur: (event: FocusEvent) => void
  onEditorKeydown: (event: KeyboardEvent) => void
  onFillStart: (event: PointerEvent) => void
  startResizeRow: (r: number, event: PointerEvent) => void
  fitSize: (...edges: [axis: 'row' | 'col', index: number][]) => void
}

export const EXCEL_GRID: InjectionKey<ExcelGrid> = Symbol('excel-grid')

/** 沒有調過的欄寬、列高（px） */
export const COL_WIDTH = 80
export const ROW_HEIGHT = 24
