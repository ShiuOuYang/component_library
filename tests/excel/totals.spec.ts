import { describe, expect, it } from 'vitest'
import { nearby, totalsIn, type Look } from '@/components/library/excel/editor/totals'
import { cellRef, rangeRef } from '@/components/library/excel/formula/cellRef'
import { refOf } from '@/components/library/excel/formula/draft'

/** Σ 自動加總：算哪幾格、寫在哪裡 */

/** 一列一行，用空白分欄：. 沒有內容、_ 看起來是空的但不能寫、! 錯誤值；數字、公式是數字，其他是文字 */
function look(table: string): Look {
  const rows = table.trim().split('\n').map((row) => row.trim().split(/\s+/))
  const raw = (r: number, c: number) => rows[r - 1]?.[c - 1] ?? '.'
  return {
    raw,
    kind(r, c) {
      const text = raw(r, c)
      return text === '.' ? 'blank' : text === '_' ? 'empty' : /^[=!\d]/.test(text) ? 'number' : 'text'
    },
  }
}
const at = (address: string) => refOf(address)!.range
/** 一格旁邊的數字 */
const near = (address: string, table: string, adds = true) => nearby(look(table), { r: at(address).rs, c: at(address).cs }, adds).map(rangeRef).join()
/** 選了一塊：「寫在哪裡:算哪幾格」 */
const totals = (address: string, table: string, adds = true) => totalsIn(look(table), at(address), adds).map(({ r, c, parts }) => `${cellRef(r, c)} ${parts.map(rangeRef).join()}`)

describe('一格旁邊的數字', () => {
  it('上面連著的那一段；到標題、空格為止', () => {
    expect(near('A4', '1\n2\n3\n.')).toBe('A1:A3')
    expect(near('A4', '數量\n1\n2\n.')).toBe('A2:A3')
    expect(near('A5', '1\n.\n2\n3\n.')).toBe('A3:A4')
    expect(near('A2', '1\n.')).toBe('A1')
  })

  it('上面沒有就看左邊；兩邊都緊鄰的是上面', () => {
    expect(near('C1', '1 2 .')).toBe('A1:B1')
    expect(near('D2', '甲 乙 丙 丁\nSMT 1 2 .')).toBe('B2:C2')
    expect(near('B2', '5 6\n7 .')).toBe('B1')
  })

  it('緊鄰的先：上面隔著空格、左邊緊鄰的是左邊；都隔著的先看上面，空格算在裡面，之後填了也加得到', () => {
    expect(near('B3', '. 5\n. .\n3 .')).toBe('A3')
    expect(near('B3', '. 5\n. _\n3 .')).toBe('A3')
    expect(near('A4', '1\n2\n.\n.')).toBe('A1:A3')
    expect(near('D1', '1 2 . .')).toBe('A1:C1')
  })

  it('旁邊是文字、什麼都沒有：沒有可以算的', () => {
    expect(near('A3', '1\n甲\n.')).toBe('')
    expect(near('B2', '. .\n. .')).toBe('')
    expect(near('A1', '.')).toBe('')
  })

  it('算出來是空字串的公式、被合併蓋住的不會斷掉；錯誤值算進去，看得出來少了什麼', () => {
    expect(near('A4', '1\n_\n2\n.')).toBe('A1:A3')
    expect(near('A4', '1\n2\n_\n.')).toBe('A1:A3')
    expect(near('A3', '1\n!\n.')).toBe('A1:A2')
  })

  describe('有小計', () => {
    it('接著下面的一段，只加到上一個小計為止', () => {
      expect(near('A6', '1\n2\n=SUM(A1:A2)\n3\n4\n.')).toBe('A4:A5')
    })

    it('緊接在小計下面是總計：小計，和還沒加過的', () => {
      expect(near('A6', '1\n2\n=SUM(A1:A2)\n3\n=SUM(A4:A4)\n.')).toBe('A3,A5')
      expect(near('A5', '5\n1\n2\n=SUM(A2:A3)\n.')).toBe('A1,A4')
      expect(near('A4', '數量\n1\n=SUM(A2:A2)\n.')).toBe('A3')
      expect(near('A5', '1\n2\n=SUM(A1:A2)\n.\n.')).toBe('A3')
      expect(near('E1', '1 =SUM(A1:A1) 2 =SUM(C1:C1) .')).toBe('B1,D1')
    })

    it('不是加起來的（平均、最大）：小計不算在內', () => {
      expect(near('A6', '1\n2\n=SUM(A1:A2)\n3\n=SUM(A4:A4)\n.', false)).toBe('A1:A2,A4')
    })

    it('加別欄、別張表的不是這一欄的小計；別的公式也不是', () => {
      expect(near('C3', '1 2 =SUM(A1:B1)\n3 4 =SUM(A2:B2)\n. . .')).toBe('C1:C2')
      expect(near('B4', '1 5\n2 6\n. =SUM(A1:A2)\n. .')).toBe('B1:B3')
      expect(near('A3', '1\n=SUM(Data!A1:A9)\n.')).toBe('A1:A2')
      expect(near('A3', '1\n=A1*2\n.')).toBe('A1:A2')
      expect(near('A4', '1\n2\n=sum(A:A)\n.')).toBe('A3')
    })
  })
})

describe('選了一塊', () => {
  it('最後一列空著的寫在那裡；最後一欄空著的寫在那裡', () => {
    expect(totals('A1:B3', '1 2\n3 4\n. .')).toEqual(['A3 A1:A2', 'B3 B1:B2'])
    expect(totals('A1:C2', '1 2 .\n3 4 .')).toEqual(['C1 A1:B1', 'C2 A2:B2'])
    expect(totals('A1:A3', '1\n2\n.')).toEqual(['A3 A1:A2'])
  })

  it('兩邊都空著：都寫，右下角加起來是總計', () => {
    expect(totals('A1:C3', '1 2 .\n3 4 .\n. . .')).toEqual(['C1 A1:B1', 'C2 A2:B2', 'A3 A1:A2', 'B3 B1:B2', 'C3 C1:C2'])
    // 平均的平均不是全部的平均
    expect(totals('A1:C3', '1 2 .\n3 4 .\n. . .', false)).toEqual(['C1 A1:B1', 'C2 A2:B2', 'A3 A1:A2', 'B3 B1:B2'])
    // 右下角有別的東西就不寫
    expect(totals('A1:C3', '1 2 .\n3 4 .\n. . 備註')).toEqual(['C1 A1:B1', 'C2 A2:B2', 'A3 A1:A2', 'B3 B1:B2'])
  })

  it('都有內容：寫在下面第一個空的那一列；只有一列的寫在右邊', () => {
    expect(totals('A1:B2', '1 2\n3 4')).toEqual(['A3 A1:A2', 'B3 B1:B2'])
    expect(totals('A1:B2', '1 2\n3 4\n備註 .')).toEqual(['A4 A1:A2', 'B4 B1:B2'])
    expect(totals('A1:B3', '1 2\n3 4\n_ .')).toEqual(['A4 A1:A3', 'B4 B1:B3'])
    expect(totals('A1:C1', '1 2 3')).toEqual(['D1 A1:C1'])
    expect(totals('A1:C1', '1 2 3 備註')).toEqual(['E1 A1:C1'])
    expect(totals('A1:D1', '1 2 3 .')).toEqual(['D1 A1:C1'])
  })

  it('最後一列有的有、有的沒有：都寫在下面，不蓋掉', () => {
    expect(totals('A1:B3', '1 2\n3 4\n5 .')).toEqual(['A4 A1:A3', 'B4 B1:B3'])
    expect(totals('A1:C3', '1 2 .\n3 4 .\n5 6 7')).toEqual(['A4 A1:A3', 'B4 B1:B3', 'C4 C1:C3'])
  })

  it('標題、文字的欄不算；沒有數字的那幾欄、那幾列不寫', () => {
    expect(totals('A1:C4', '線別 良品 不良\nSMT 1 2\nDIP 3 4\n合計 . .')).toEqual(['B4 B2:B3', 'C4 C2:C3'])
    expect(totals('A1:D3', '線別 良品 不良 .\nSMT 1 2 .\nDIP 3 4 .')).toEqual(['D2 B2:C2', 'D3 B3:C3'])
    expect(totals('A1:C4', 'SMT 1 .\n班別 早 .\nDIP 3 .\n合計 . .')).toEqual(['C1 B1', 'C3 B3', 'B4 B1:B3', 'C4 C1:C3'])
  })

  it('小計加過的不再加一次', () => {
    expect(totals('A1:A5', '1\n2\n=SUM(A1:A2)\n3\n.')).toEqual(['A5 A3:A4'])
    expect(totals('A1:B3', '1 5\n=SUM(A1:A1) =SUM(B1:B1)\n. .', false)).toEqual(['A3 A1', 'B3 B1'])
    expect(totals('A1:C5', '1 2 .\n=SUM(A1:A1) =SUM(B1:B1) .\n3 4 .\n=SUM(A3:A3) =SUM(B3:B3) .\n. . .')).toEqual([
      'C1 A1:B1', 'C2 A2:B2', 'C3 A3:B3', 'C4 A4:B4', 'A5 A2,A4', 'B5 B2,B4', 'C5 C2,C4',
    ])
  })

  it('選的都是空的：各找上面的，或各找左邊的，看哪一邊找得到比較多', () => {
    expect(totals('A3:B3', '1 2\n3 4\n. .')).toEqual(['A3 A1:A2', 'B3 B1:B2'])
    expect(totals('C1:C2', '1 2 .\n3 4 .')).toEqual(['C1 A1:B1', 'C2 A2:B2'])
    expect(totals('A3:C3', '1 甲 2\n3 乙 4\n. . .')).toEqual(['A3 A1:A2', 'C3 C1:C2'])
    expect(totals('A3:B4', '1 2\n3 4\n. 備註\n. .')).toEqual(['A3 A1:A2'])
    expect(totals('A1:B2', '. .\n. .')).toEqual([])
    expect(totals('A1:B2', '甲 乙\n丙 丁')).toEqual([])
  })
})
