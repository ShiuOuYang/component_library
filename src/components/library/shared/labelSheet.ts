/**
 * labelSheet - 整張標籤紙的排版計算（ChptLabelSheet 使用，也可單獨用來產生 PDF / 標籤機資料）
 *
 * 單位一律是 mm。一張紙 = columns x rows 格，依列（由左到右、由上到下）編號 0 起。
 * 用過一部分的標籤紙可以從第 N 格開始印（startAt），前面的格子留空。
 */

export interface LabelSheetLayout {
  /** 紙張寬 / 高（mm） */
  pageWidth: number
  pageHeight: number
  /** 每列幾張、幾列 */
  columns: number
  rows: number
  /** 單張標籤寬 / 高（mm） */
  labelWidth: number
  labelHeight: number
  /** 第一張標籤左上角離紙張邊緣（mm） */
  marginTop: number
  marginLeft: number
  /** 標籤之間的間距（mm） */
  gapX: number
  gapY: number
}

export type LabelSheetPreset = 'a4-3x8' | 'a4-2x7' | 'a4-4x10' | 'a4-2x4' | 'a4-3x11' | 'letter-3x10'

/** 常見的標籤紙規格（尺寸以 mm 標示，買紙時對照包裝上的格數與標籤尺寸） */
export const LABEL_SHEET_PRESETS: Record<LabelSheetPreset, LabelSheetLayout> = {
  /** A4，3 x 8 = 24 張，70 x 37 mm（滿版，無邊界） */
  'a4-3x8': { pageWidth: 210, pageHeight: 297, columns: 3, rows: 8, labelWidth: 70, labelHeight: 37, marginTop: 0.5, marginLeft: 0, gapX: 0, gapY: 0 },
  /** A4，2 x 7 = 14 張，99.1 x 38.1 mm */
  'a4-2x7': { pageWidth: 210, pageHeight: 297, columns: 2, rows: 7, labelWidth: 99.1, labelHeight: 38.1, marginTop: 15.15, marginLeft: 4.65, gapX: 2.5, gapY: 0 },
  /** A4，4 x 10 = 40 張，48.5 x 25.4 mm */
  'a4-4x10': { pageWidth: 210, pageHeight: 297, columns: 4, rows: 10, labelWidth: 48.5, labelHeight: 25.4, marginTop: 21.5, marginLeft: 8, gapX: 0, gapY: 0 },
  /** A4，2 x 4 = 8 張，105 x 74 mm（A4 切 8 等分，箱貼） */
  'a4-2x4': { pageWidth: 210, pageHeight: 297, columns: 2, rows: 4, labelWidth: 105, labelHeight: 74, marginTop: 0.5, marginLeft: 0, gapX: 0, gapY: 0 },
  /** A4，3 x 11 = 33 張，70 x 25.4 mm */
  'a4-3x11': { pageWidth: 210, pageHeight: 297, columns: 3, rows: 11, labelWidth: 70, labelHeight: 25.4, marginTop: 8.8, marginLeft: 0, gapX: 0, gapY: 0 },
  /** Letter，3 x 10 = 30 張，66.7 x 25.4 mm（地址標籤） */
  'letter-3x10': { pageWidth: 215.9, pageHeight: 279.4, columns: 3, rows: 10, labelWidth: 66.7, labelHeight: 25.4, marginTop: 12.7, marginLeft: 4.7, gapX: 3.2, gapY: 0 },
}

export type LabelSheetProblem = 'invalid' | 'overflowX' | 'overflowY'

export interface LabelCell<T> {
  /** 這一格要印的資料；留空的格子為 null */
  item: T | null
  /** 第幾份（copies > 1 時，0 起） */
  copy: number
  /** 資料在 items 裡的位置；留空為 -1 */
  index: number
  /** 這張紙上的第幾格（0 起） */
  slot: number
  row: number
  column: number
  /** 左上角位置（mm） */
  x: number
  y: number
  /** startAt 之前跳過的格子（已經用掉的標籤） */
  skipped: boolean
}

export interface LabelSheetPage<T> {
  /** 第幾頁（0 起） */
  page: number
  cells: LabelCell<T>[]
}

export interface PaginateOptions {
  /** 第一頁從第幾格開始（0 起；前面的格子已經用掉） */
  startAt?: number
  /** 每筆資料印幾份（相鄰排列） */
  copies?: number
}

/** 取得版面：預設名稱或自訂物件 */
export function resolveLabelLayout(layout: LabelSheetLayout | LabelSheetPreset | string): LabelSheetLayout {
  if (typeof layout === 'string') return LABEL_SHEET_PRESETS[layout as LabelSheetPreset] ?? LABEL_SHEET_PRESETS['a4-3x8']
  return layout
}

/** 一張紙幾格 */
export function labelSheetCapacity(layout: LabelSheetLayout): number {
  return Math.max(0, Math.floor(layout.columns)) * Math.max(0, Math.floor(layout.rows))
}

/** 版面有沒有問題：數值不合理、橫向 / 直向超出紙張（容許 0.5 mm 誤差） */
export function validateLabelSheet(layout: LabelSheetLayout): LabelSheetProblem[] {
  const nums = [layout.pageWidth, layout.pageHeight, layout.labelWidth, layout.labelHeight, layout.columns, layout.rows]
  if (nums.some((n) => !Number.isFinite(n) || n <= 0) || [layout.marginTop, layout.marginLeft, layout.gapX, layout.gapY].some((n) => !Number.isFinite(n) || n < 0)) {
    return ['invalid']
  }
  const problems: LabelSheetProblem[] = []
  const usedX = layout.marginLeft + layout.columns * layout.labelWidth + (layout.columns - 1) * layout.gapX
  const usedY = layout.marginTop + layout.rows * layout.labelHeight + (layout.rows - 1) * layout.gapY
  if (usedX > layout.pageWidth + 0.5) problems.push('overflowX')
  if (usedY > layout.pageHeight + 0.5) problems.push('overflowY')
  return problems
}

const round = (n: number): number => Math.round(n * 100) / 100

/** 第 slot 格的位置（mm） */
export function labelPosition(layout: LabelSheetLayout, slot: number): { row: number; column: number; x: number; y: number } {
  const columns = Math.max(1, Math.floor(layout.columns))
  const row = Math.floor(slot / columns)
  const column = slot % columns
  return {
    row,
    column,
    x: round(layout.marginLeft + column * (layout.labelWidth + layout.gapX)),
    y: round(layout.marginTop + row * (layout.labelHeight + layout.gapY)),
  }
}

/**
 * 把資料排到一張張標籤紙上：每頁都列出所有格子（沒用到的 item 為 null），方便預覽畫出空白格。
 * 沒有資料時仍回傳一頁（顯示空白紙與跳過的格子）。
 */
export function paginateLabels<T>(items: readonly T[], layout: LabelSheetLayout, options: PaginateOptions = {}): LabelSheetPage<T>[] {
  const capacity = labelSheetCapacity(layout)
  if (!capacity) return []
  const copies = Math.max(1, Math.floor(options.copies ?? 1))
  const startAt = Math.min(capacity - 1, Math.max(0, Math.floor(options.startAt ?? 0)))
  const queue: Array<{ item: T; index: number; copy: number }> = []
  items.forEach((item, index) => {
    for (let copy = 0; copy < copies; copy++) queue.push({ item, index, copy })
  })
  const totalSlots = Math.max(1, Math.ceil((startAt + queue.length) / capacity)) * capacity
  const pages: LabelSheetPage<T>[] = []
  for (let n = 0; n < totalSlots; n++) {
    const page = Math.floor(n / capacity)
    const slot = n % capacity
    if (slot === 0) pages.push({ page, cells: [] })
    const entry = n >= startAt ? queue[n - startAt] : undefined
    pages[page].cells.push({
      item: entry ? entry.item : null,
      copy: entry ? entry.copy : 0,
      index: entry ? entry.index : -1,
      slot,
      ...labelPosition(layout, slot),
      skipped: n < startAt,
    })
  }
  return pages
}
