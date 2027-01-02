import { describe, expect, it } from 'vitest'
import { mergeSpans } from '@/components/library/ui/table/mergeCells'

/** 每一欄的內容寫成一串字，一個字是一列；結果一列寫成一段 */
const spans = (columns: string[], cuts: number[] = []) =>
  mergeSpans(columns[0].length, columns.map((text) => (row: number) => text[row]), (row) => cuts.includes(row)).map((row) => row.join(''))

describe('mergeSpans', () => {
  it('上下一樣的算在第一列，下面的是 0', () => {
    expect(spans(['aaabcc'])).toEqual(['3', '0', '0', '1', '2', '0'])
  })

  it('左邊不一樣的，右邊一樣也分開；右邊不一樣時左邊照樣合併', () => {
    expect(spans(['aaabb', 'xxyyy'])).toEqual(['32', '00', '01', '22', '00'])
  })

  it('中間隔著組名、明細的不合併', () => {
    expect(spans(['aaaa', 'xxxx'], [2])).toEqual(['22', '00', '22', '00'])
  })

  it('沒有列、沒有要合併的欄位也可以', () => {
    expect(mergeSpans(0, [() => 'a'], () => false)).toEqual([])
    expect(mergeSpans(2, [], () => false)).toEqual([[], []])
  })
})
