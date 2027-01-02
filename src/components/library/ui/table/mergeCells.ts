/**
 * mergeCells — 表格上下相同的格子合併成一格
 *
 * 每一列的每一欄跨幾列；0 是併進上面那一格，不用畫。
 * 左邊合併的欄位不一樣時，右邊就算一樣也分開：兩條產線的「早班」是兩格。
 *
 * @param count 有幾列
 * @param names 要合併的欄位（由左到右）：第幾列的內容
 * @param isCut 這一列跟上一列中間隔著別的（組名、展開的明細）
 */
export function mergeSpans(count: number, names: readonly ((row: number) => unknown)[], isCut: (row: number) => boolean): number[][] {
  const spans = Array.from({ length: count }, () => names.map(() => 1))
  /** 每一欄現在這一格從第幾列開始 */
  const top = names.map(() => 0)
  for (let row = 1; row < count; row++) {
    let same = !isCut(row)
    names.forEach((name, i) => {
      same &&= name(row) === name(row - 1)
      if (same) {
        spans[top[i]][i]++
        spans[row][i] = 0
      } else top[i] = row
    })
  }
  return spans
}
