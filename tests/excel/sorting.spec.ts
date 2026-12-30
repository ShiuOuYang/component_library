import { describe, expect, it } from 'vitest'
import { sortArea, sortedRows, type SortArea, type SortLook, type SortStop } from '@/components/library/excel/editor/sorting'
import { cellRef, colIndex } from '@/components/library/excel/formula/cellRef'

/**
 * 排哪幾列、哪幾欄：標題、合計留在原位。
 *
 * 一列一個字串，用 | 隔開；開頭是 * 的是粗體，開頭是 = 的是公式（算出來是 1，或另外給）。
 */
interface Extra {
  merges?: [r: number, c: number, rows: number, cols: number][]
  frozen?: number
  values?: Record<string, string | number>
}
function look(rows: string[], { merges = [], frozen = 0, values = {} }: Extra = {}): SortLook {
  const cells = new Map<string, string>()
  let cols = 0
  rows.forEach((row, i) => row.split('|').forEach((text, j) => {
    if (!text.trim()) return
    cells.set(cellRef(i + 1, j + 1), text.trim())
    cols = Math.max(cols, j + 1)
  }))
  const raw = (r: number, c: number) => (cells.get(cellRef(r, c)) ?? '').replace(/^\*/, '')
  return {
    filled: (r, c) => cells.has(cellRef(r, c)),
    value: (r, c) => values[cellRef(r, c)] ?? (raw(r, c).startsWith('=') ? 1 : raw(r, c)),
    formula: (r, c) => (raw(r, c).startsWith('=') ? raw(r, c) : ''),
    marked: (r, c) => !!cells.get(cellRef(r, c))?.startsWith('*'),
    merges: merges.map(([r, c, h, w]) => ({ r, c, rows: h, cols: w })),
    rows: rows.length,
    cols,
    frozen,
  }
}

/** 'B3' → { r: 3, c: 2 } */
const at = (ref: string) => ({ r: Number(ref.replace(/\D+/, '')), c: colIndex(ref.replace(/\d+/, '')) })
/** 'A1:C4' → { rs: 1, re: 4, cs: 1, ce: 3 } */
function range(text: string) {
  const [a, b] = text.split(':').map(at)
  return { rs: a.r, re: b.r, cs: a.c, ce: b.c }
}
/** 會動的那一塊寫成 'A2:C4'；不能排的照樣傳回來 */
function area(found: SortArea | SortStop): string | SortStop {
  return 'stop' in found ? found : `${cellRef(found.rs, found.cs)}:${cellRef(found.re, found.ce)}`
}
/** 只點一格 */
const one = (from: SortLook, ref: string, flip = false) => sortArea(from, null, at(ref), flip)
/** 選了一塊；作用中的是左上角那一格 */
const some = (from: SortLook, text: string, flip = false) => sortArea(from, range(text), at(text.split(':')[0]), flip)

const STOCK = ['品名|數量|位置', '螺絲|30|A1', '墊片|5|B2', '螺帽|120|A3']

describe('只點一格', () => {
  it('那一格所在的整塊一起排，標題留在原位', () => {
    const from = look(STOCK)
    expect(one(from, 'B3')).toEqual({ rs: 2, re: 4, cs: 1, ce: 3, key: 2, head: 1, guessed: 1, partial: false })
    expect(one(from, 'B1')).toEqual(one(from, 'B3'))
  })

  it('四周空的為止：旁邊另一張表不動', () => {
    const from = look(['x|1||y|1', 'z|2||w|2', '||||', 'q|5|||'])
    expect(area(one(from, 'A1'))).toBe('A1:B2')
    expect(area(one(from, 'E2'))).toBe('D1:E2')
    expect(one(from, 'A1')).toMatchObject({ partial: false })
  })

  it('中間有空格也算同一塊；斜著的也算連著', () => {
    expect(area(one(look(['a||1', '|b|', 'c||3']), 'A1'))).toBe('A1:C3')
    expect(area(one(look(['a|', '|b', 'c|']), 'A1'))).toBe('A1:B3')
    // 多了一欄之後，下面又碰得到新的一列
    expect(area(one(look(['a|b', '||c', '|||d']), 'A1'))).toBe('A1:D3')
  })

  it('從中間往上、往左找', () => {
    const from = look(['|||', '|a|3|', '|b|2|', '|c|1|'])
    expect(area(one(from, 'C4'))).toBe('B2:C4')
  })

  it('點在表格下面、旁邊的空格上：排旁邊那張', () => {
    const from = look(STOCK)
    expect(area(one(from, 'B5'))).toBe('A2:C4')
    expect(one(from, 'B5')).toMatchObject({ key: 2 })
  })

  it('旁邊什麼都沒有、那一欄都是空的、只有一列資料：不能排', () => {
    expect(one(look(STOCK), 'H9')).toEqual({ stop: 'nothing' })
    expect(one(look(STOCK), 'D2')).toEqual({ stop: 'nothing' })
    expect(one(look(['品名|數量', '螺絲|30']), 'A2')).toEqual({ stop: 'nothing' })
    expect(one(look(['|', '|']), 'A1')).toEqual({ stop: 'nothing' })
  })

  it('只選了一列的，跟只點一格一樣', () => {
    expect(some(look(STOCK), 'B3:C3')).toEqual(one(look(STOCK), 'B3'))
  })
})

describe('選了好幾格', () => {
  it('點欄名：整塊一起動，不會只有那一欄動', () => {
    const from = look(STOCK)
    expect(some(from, 'B1:B25')).toEqual(one(from, 'B3'))
    // 資料從第三列開始的
    expect(area(some(look(['', '', ...STOCK]), 'B1:B25'))).toBe('A4:C6')
  })

  it('點欄名：中間空了幾列的也一起排；那一欄空著的那幾列也是', () => {
    expect(area(some(look(['3', '', '-1', '2']), 'A1:A25'))).toBe('A1:A4')
    expect(area(some(look(['a|3', '', 'b|1', '', '', 'c|2|x']), 'B1:B25'))).toBe('A1:C6')
    // C 欄從第三列才有內容
    expect(area(some(look(['a|3|', 'b|1|', 'c|2|x', 'd|5|']), 'C1:C25'))).toBe('A1:C4')
  })

  it('下面空一列又有標題的是另一張表：不能混在一起', () => {
    const two = look([...STOCK, '', '人員|時數', '小明|8', '小華|7'])
    expect(some(two, 'A1:A25')).toEqual({ stop: 'apart', at: 6 })
    expect(some(two, 'A1:J25')).toEqual({ stop: 'apart', at: 6 })
    expect(some(look(['*姓名|*部門', '小明|製造', '小華|品保', '', '*料號|*位置', 'X1|A1', 'X2|B1']), 'A1:A25')).toEqual({ stop: 'apart', at: 5 })
    // 點其中一格、選那幾列的，是那一張
    expect(area(one(two, 'B7'))).toBe('A7:B8')
    expect(area(some(two, 'A1:C4'))).toBe('A2:C4')
    // 自己拖著選的照選的
    expect(area(some(two, 'A2:C8'))).toBe('A2:C8')
    // 空一列之後還是資料
    expect(area(some(look([...STOCK, '', '鐵釘|7|B1', '|8|']), 'A1:J25'))).toBe('A2:C7')
  })

  it('點空的欄：不能排', () => {
    expect(some(look(STOCK), 'D1:D25')).toEqual({ stop: 'nothing' })
  })

  it('只選一欄裡的幾列：那幾列整列一起動', () => {
    expect(area(some(look(STOCK), 'B2:B3'))).toBe('A2:C3')
    // 從中間選到最底下的：上面的不動
    expect(area(some(look(STOCK), 'B3:B25'))).toBe('A3:C4')
    // 旁邊那一欄在這幾列是空的：到那裡為止
    expect(area(some(look(['a|3||x', 'b|2||y', 'c|1|z|w']), 'B1:B2'))).toBe('A1:B2')
  })

  it('選了好幾欄：就是那幾欄；旁邊還有資料的說出來', () => {
    const from = look(STOCK)
    expect(some(from, 'A2:B4')).toMatchObject({ rs: 2, re: 4, cs: 1, ce: 2, partial: true })
    expect(some(from, 'B2:C4')).toMatchObject({ cs: 2, ce: 3, partial: true })
    expect(some(from, 'A2:C4')).toMatchObject({ cs: 1, ce: 3, partial: false })
  })

  it('整張表都選：沒有內容的不算；開頭空的幾列不動', () => {
    expect(area(some(look(STOCK), 'A1:J25'))).toBe('A2:C4')
    expect(area(some(look(['||', '||', ...STOCK]), 'A1:J25'))).toBe('A4:C6')
    expect(area(some(look(['|', '|', 'a|3', 'b|1']), 'A1:J25'))).toBe('A3:B4')
    expect(some(look(['|', '|']), 'A1:J25')).toEqual({ stop: 'nothing' })
  })

  it('照作用中的那一欄；不在裡面的照第一欄', () => {
    const from = look(STOCK)
    expect(sortArea(from, range('A2:C4'), at('C2'))).toMatchObject({ key: 3 })
    expect(sortArea(from, range('B2:C4'), at('A9'))).toMatchObject({ key: 2 })
  })
})

describe('標題', () => {
  const heads = (rows: string[], extra?: Extra) => {
    const found = one(look(rows, extra), `A${rows.length}`)
    return 'stop' in found ? found : { rs: found.rs, head: found.head, guessed: found.guessed }
  }

  it('都是字、下面多半是數字或日期', () => {
    expect(heads(['日期|人', '2026/2/1|a', '2026/10/1|b'])).toEqual({ rs: 2, head: 1, guessed: 1 })
    expect(heads(['名稱|數量', 'a|3', 'b|未測', 'c|5'])).toEqual({ rs: 2, head: 1, guessed: 1 })
    // 下面隔一列是另一張表：那裡的數字不算
    const from = look(['姓名|部門', '小明|製造', '', '1|2', '3|4', '5|6'])
    expect(one(from, 'A1')).toMatchObject({ rs: 1, re: 2, head: 0 })
    // 一半以上不是數字：看不出來
    expect(heads(['名稱|數量', 'a|未測', 'b|未測', 'c|5'])).toEqual({ rs: 1, head: 0, guessed: 1 })
  })

  it('空白的不算：下面只填了一格數字也看得出來', () => {
    expect(heads(['名稱|數量', 'a|', 'b|', 'c|5'])).toEqual({ rs: 2, head: 1, guessed: 1 })
  })

  it('只看前二十列：後面夾了備註、合計說明也沒關係', () => {
    expect(heads(['名稱|數量', ...Array(20).fill('a|3'), ...Array(30).fill('b|未測')])).toEqual({ rs: 2, head: 1, guessed: 1 })
  })

  it('空一列才是資料：還是標題；下面另一張表的也認得出來', () => {
    expect(some(look(['品名|數量', '', 'a|3', 'b|1']), 'B1:B25')).toMatchObject({ rs: 2, re: 4, head: 1 })
    expect(some(look([...STOCK, '', '人員|時數', '', '小明|8']), 'A1:A25')).toEqual({ stop: 'apart', at: 6 })
  })

  it('只有這一列是粗體：都是字、都是年份的也看得出來', () => {
    expect(heads(['*名稱|*部門', '小明|製造', '小華|品保'])).toEqual({ rs: 2, head: 1, guessed: 1 })
    expect(heads(['*2025|*2026', '3|5', '4|6'])).toEqual({ rs: 2, head: 1, guessed: 1 })
    // 每一列都是粗體、只有一格是粗體的看不出來
    expect(heads(['*名稱|*部門', '*小明|*製造', '小華|品保'])).toEqual({ rs: 1, head: 0, guessed: 1 })
    expect(heads(['*名稱|部門', '小明|製造', '小華|品保'])).toEqual({ rs: 1, head: 0, guessed: 1 })
  })

  it('第一列就有數字：是資料', () => {
    expect(heads(['a|3', 'b|2'])).toEqual({ rs: 1, head: 0, guessed: 1 })
  })

  it('凍結的就是標題，不用猜', () => {
    expect(heads(['小明|製造', '小華|品保', '小美|倉庫'], { frozen: 1 })).toEqual({ rs: 2, head: 1, guessed: 0 })
    // 凍結的不在這一塊裡、整塊都凍結了：用猜的
    const apart = look(['說明|', '|', ...STOCK], { frozen: 1 })
    expect(one(apart, 'B4')).toMatchObject({ rs: 4, head: 3, guessed: 3 })
    expect(heads(STOCK, { frozen: 4 })).toEqual({ rs: 2, head: 1, guessed: 1 })
  })

  it('猜錯了換過來：猜是標題的一起排，猜不是的留在原位', () => {
    const from = look(STOCK)
    expect(one(from, 'B3', true)).toMatchObject({ rs: 1, head: 0, guessed: 1 })
    const plain = look(['姓名|部門', '小明|製造', '小華|品保'])
    expect(one(plain, 'A2')).toMatchObject({ rs: 1, head: 0, guessed: 1 })
    expect(one(plain, 'A2', true)).toMatchObject({ rs: 2, head: 1, guessed: 1 })
  })

  it('自己選的幾列上面還有內容：不用再問第一列是不是標題', () => {
    const plain = look(['姓名|部門', '小明|製造', '小華|品保'])
    expect(some(plain, 'A2:B3')).toMatchObject({ rs: 2, head: 0, guessed: 0 })
    // 從最上面選的看不出來：要問
    expect(some(plain, 'A1:B3')).toMatchObject({ rs: 1, head: 0, guessed: 1 })
    // 選的時候連標題一起選
    expect(some(look(STOCK), 'A1:C4')).toMatchObject({ rs: 2, head: 1, guessed: 1 })
    expect(some(look(['九月盤點||', ...STOCK]), 'A2:C5')).toMatchObject({ rs: 3, head: 2, guessed: 2 })
  })
})

describe('大標題', () => {
  it('整塊合併的，下面那一列是欄名', () => {
    const plain = ['名冊||', '姓名|部門|班別', '小明|製造|早', '小華|品保|晚']
    const from = look(plain, { merges: [[1, 1, 1, 3]] })
    expect(one(from, 'A3')).toMatchObject({ rs: 3, head: 2, guessed: 2 })
    // 猜錯了：第二列也一起排，大標題還是不動
    expect(one(from, 'A3', true)).toMatchObject({ rs: 2, head: 1, guessed: 2 })
  })

  it('沒有合併、只有一格有字的，也是', () => {
    expect(one(look(['名冊||', '姓名|部門|班別', '小明|製造|早', '小華|品保|晚']), 'A3')).toMatchObject({ rs: 3, head: 2 })
    expect(one(look(['盤點|', '2026/9/30|', '品名|數量', '螺絲|30', '墊片|5']), 'B4')).toMatchObject({ rs: 4, head: 3 })
    // 大標題下面空一列，整張表都選
    expect(some(look(['名冊||', '||', '姓名|部門|班別', '小明|製造|早', '小華|品保|晚']), 'A1:J25')).toMatchObject({ rs: 4, head: 3 })
  })

  it('只有名字的清單、第一列只填了一格：不是大標題', () => {
    expect(one(look(['小明|', '小華|請假', '小美|', '小王|']), 'A1')).toMatchObject({ rs: 1, head: 0 })
    expect(one(look(['小明', '小華', '小美']), 'A1')).toMatchObject({ rs: 1, head: 0 })
    // 往下很多列才有好幾格的
    expect(one(look(['小明||', '小華||', '小美||', '小王||', '小陳||', '小林||', '小張|請假|三天', '小李||']), 'A1')).toMatchObject({ rs: 1, head: 0 })
    // 自己從中間選的
    expect(area(some(look(['品名|數量|備註', 'a||', 'b|3|x', 'c|1|y']), 'A2:C4'))).toBe('A2:C4')
  })

  it('上下兩層的欄名', () => {
    const rows = ['品名|上半年||', '|一月|二月|三月', 'a|3|4|5', 'b|1|2|3']
    // 品名上下合併、上半年橫著合併
    expect(one(look(rows, { merges: [[1, 1, 2, 1], [1, 2, 1, 3]] }), 'B3')).toMatchObject({ rs: 3, head: 2 })
    // 第二層是年份：不是猜的，合併到哪裡就是到哪裡
    expect(one(look(['品名|年度||', '|2024|2025|2026', 'a|3|4|5', 'b|1|2|3'], { merges: [[1, 1, 2, 1], [1, 2, 1, 3]] }), 'B3')).toMatchObject({ rs: 3, head: 2 })
    // 只有上半年合併：第二層用猜的
    expect(one(look(['品名|上半年||', '單位|一月|二月|三月', 'a|3|4|5', 'b|1|2|3'], { merges: [[1, 2, 1, 3]] }), 'B3')).toMatchObject({ rs: 3, head: 2 })
  })
})

describe('合計', () => {
  const total = (rows: string[], ref = 'B2', extra?: Extra) => area(one(look(rows, extra), ref))

  it('最後的合計、平均留在原位', () => {
    expect(total(['品名|數量', 'a|3', 'b|1', '合計|=SUM(B2:B3)'])).toBe('A2:B3')
    expect(total(['品名|數量', 'a|3', 'b|1', '合計|=SUM(B2:B3)', '平均|=ROUND(AVERAGE(B2:B3),1)'])).toBe('A2:B3')
    // 標題一起算進去的
    expect(total(['品名|數量', 'a|3', 'b|1', '合計|=SUM(B1:B3)'])).toBe('A2:B3')
  })

  it('合計下面的稅額、簽名也不動；點在那裡排的還是上面的資料', () => {
    const bill = ['品名|金額', 'a|3', 'b|1', '小計|=SUM(B2:B3)', '稅|=B4*0.05', '總計|=B4+B5']
    expect(total(bill)).toBe('A2:B3')
    expect(total(bill, 'B4')).toBe('A2:B3')
    expect(total(bill, 'B6')).toBe('A2:B3')
  })

  it('分成好幾組的：點哪一組就排哪一組', () => {
    const rows = ['品名|數量', 'a|3', 'b|1', '小計|=SUM(B2:B3)', 'c|7', 'd|6', '小計|=SUM(B5:B6)', '合計|=SUM(B2:B6)/2']
    expect(total(rows, 'B1')).toBe('A2:B3')
    expect(total(rows, 'B3')).toBe('A2:B3')
    expect(total(rows, 'B4')).toBe('A2:B3')
    expect(total(rows, 'B5')).toBe('A5:B6')
    expect(total(rows, 'B8')).toBe('A5:B6')
    // 選了整欄、選了一大塊：不知道要排哪一組
    expect(some(look(rows), 'B1:B25')).toEqual({ stop: 'subtotal', at: 4 })
    expect(some(look(rows), 'A2:B7')).toEqual({ stop: 'subtotal', at: 4 })
    expect(area(some(look(rows), 'A5:B6'))).toBe('A5:B6')
  })

  it('每一列都有的不是合計：累計、移動平均、佔比、查別張表', () => {
    expect(total(['3|=SUM(A$1:A1)', '1|=SUM(A$1:A2)', '2|=SUM(A$1:A3)'], 'A2')).toBe('A1:B3')
    expect(total(['3|', '1|', '2|=AVERAGE(A1:A2)', '5|=AVERAGE(A2:A3)'], 'A2')).toBe('A1:B4')
    expect(total(['3|=A1/SUM(A$1:A$3)', '1|=A2/SUM(A$1:A$3)', '2|=A3/SUM(A$1:A$3)'], 'A2')).toBe('A1:B3')
    expect(total(['3|1', '1|2', '=SUM(Data!A1:A2)|3'], 'A2')).toBe('A1:B3')
    // 同一欄裡照著上一格填下來的：自動編號
    expect(total(['序號|品名', '=MAX(A$1:A1)+1|b', '=MAX(A$1:A2)+1|a', '=MAX(A$1:A3)+1|c'], 'B2')).toBe('A2:B4')
  })

  it('算的不是上面的：不是合計', () => {
    expect(total(['3|=A1*2', '1|=A2*2', '2|=B1+B2'], 'A2')).toBe('A1:B3')
    expect(total(['=SUM(A2:A3)|x', '1|y', '2|z'], 'A2')).toBe('A1:B3')
    // 算的是凍結的那幾列
    expect(total(['a|1', 'b|2', 'c|3', 'd|=SUM(B1:B2)', 'e|5'], 'B4', { frozen: 2 })).toBe('A3:B5')
  })
})

describe('合併的儲存格', () => {
  it('會動的那幾列裡有合併的：不能排，說在哪裡', () => {
    const rows = ['品名|數量', 'a|3', '|1', 'b|2']
    expect(one(look(rows, { merges: [[2, 1, 2, 1]] }), 'B2')).toEqual({ stop: 'merged', at: { rs: 2, re: 3, cs: 1, ce: 1 } })
    // 第一列就是上下合併的：不是標題
    expect(one(look(['A區|3', '|1', 'B區|2'], { merges: [[1, 1, 2, 1]] }), 'B2')).toEqual({ stop: 'merged', at: { rs: 1, re: 2, cs: 1, ce: 1 } })
  })

  it('合計那一列、旁邊沒有要動的合併：照樣排', () => {
    const rows = ['品名|規格|數量', 'a|x|3', 'b|y|1', '合計||=SUM(C2:C3)']
    expect(area(one(look(rows, { merges: [[4, 1, 1, 2]] }), 'C2'))).toBe('A2:C3')
    expect(area(some(look(['a|3|x', 'b|1|', 'c|2|y'], { merges: [[1, 3, 2, 1]] }), 'A1:B3'))).toBe('A1:B3')
    expect(area(one(look(['x|||a|3', '|||b|1'], { merges: [[1, 1, 2, 2]] }), 'E1'))).toBe('D1:E2')
    expect(some(look(['a|3|x', 'b|1|', 'c|2|y'], { merges: [[2, 2, 1, 2]] }), 'A1:B3')).toEqual({ stop: 'merged', at: { rs: 2, re: 2, cs: 2, ce: 3 } })
  })
})

describe('排好的順序', () => {
  const rows = ['c|2026/10/1', 'a|2026/2/1', '|', 'b|2026/2/1 08:30']
  const order = (key: number, direction: 'asc' | 'desc') => sortedRows(look(rows), { rs: 1, re: 4, key }, direction)

  it('照那一欄；空的在最後面，不管由小到大還是由大到小', () => {
    expect(order(1, 'asc')).toEqual([2, 4, 1, 3])
    expect(order(1, 'desc')).toEqual([1, 4, 2, 3])
  })

  it('手打的日期照先後，不是照文字', () => {
    expect(order(2, 'asc')).toEqual([2, 4, 1, 3])
    expect(order(2, 'desc')).toEqual([1, 4, 2, 3])
  })

  it('一樣的照原本的順序', () => {
    const same = look(['b|1', 'a|1', 'c|0', 'd|1'])
    expect(sortedRows(same, { rs: 1, re: 4, key: 2 }, 'asc')).toEqual([3, 1, 2, 4])
    expect(sortedRows(same, { rs: 1, re: 4, key: 2 }, 'desc')).toEqual([1, 2, 4, 3])
  })

  it('照公式的值', () => {
    const from = look(['=A9', '=A8', '=A7'], { values: { A1: 5, A2: '', A3: 2 } })
    expect(sortedRows(from, { rs: 1, re: 3, key: 1 }, 'asc')).toEqual([3, 1, 2])
  })
})
