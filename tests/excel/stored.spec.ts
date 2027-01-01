import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { evaluateCell } from '@/components/library/excel/formula/formulaEngine'
import { storeCells, type StoredCell } from '@/components/library/excel/stored'

/**
 * 每一格存進 .xlsx 檔案是什麼。
 *
 * 用 LibreOffice 打開匯出的檔案、重新計算，四百多格逐一比過畫面上的字；這裡把那些結果留下來。
 */

type Typed = string | number | [raw: string | number, numFmt: string]
type Sheet = Record<string, Typed>

const sheetOf = (name: string, cells: Sheet) => ({
  name,
  cells: Object.fromEntries(Object.entries(cells).map(([ref, typed]) => [ref, Array.isArray(typed) ? { raw: typed[0], style: { numFmt: typed[1] } } : { raw: typed }])),
})
const store = (cells: Sheet, others: Record<string, Sheet> = {}, formulas = true) => storeCells([sheetOf('S', cells), ...Object.entries(others).map(([name, other]) => sheetOf(name, other))], formulas)[0].cells
const one = (typed: Typed): StoredCell => store({ A1: typed }).A1
/** 打在 Z1 的公式在檔案裡怎麼寫 */
const written = (cells: Sheet, formula: string, others?: Record<string, Sheet>) => store({ ...cells, Z1: formula }, others).Z1.formula

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(2026, 8, 28, 18, 30, 0))
})
afterEach(() => {
  vi.useRealTimers()
})

describe('手打的', () => {
  it.each<[typed: string, raw: number, numFmt: string]>([
    ['42', 42, ''],
    ['0', 0, ''],
    ['-3.5', -3.5, ''],
    ['1,234', 1234, '#,##0'],
    ['-1,234.50', -1234.5, '#,##0.00'],
    ['12.5%', 0.125, '0.0%'],
    ['NT$500', 500, '"NT$"#,##0'],
    ['1.50', 1.5, '0.00'],
    ['0.0', 0, '0.0'],
    ['+0.05', 0.05, '+0.00;-0.00'],
    ['+1,000', 1000, '+#,##0;-#,##0'],
    ['$+20', 20, '+"$"#,##0;-"$"#,##0'],
    ['(1,234)', -1234, '#,##0_);(#,##0)'],
    ['(NT$500)', -500, '"NT$"#,##0_);("NT$"#,##0)'],
    ['1.5E-5', 0.000015, '0.0E-0'],
    ['1E5', 100000, '0E-0'],
    ['1.5E+5', 150000, '0.0E+0'],
    ['0.00001', 0.00001, '0.00000'],
    ['05', 5, '00'],
    ['4710088410016', 4710088410016, '0'],
    ['12345678901', 12345678901, ''],
    ['123456789012', 123456789012, '0'],
    ['123456.789012', 123456.789012, '0.000000'],
    ['2026/2/1', 46054, 'yyyy/m/d'],
    ['2026-02-01 08:30', 46054 + 8.5 / 24, 'yyyy-mm-dd hh:mm'],
    ['8:30', 8.5 / 24, 'h:mm'],
    ['40:15', 40.25 / 24, '[h]:mm'],
    ['１２３', 123, ''],
    [' 42 ', 42, ''],
  ])('%s 是數字加上格式', (typed, raw, numFmt) => {
    expect(one(typed)).toEqual({ raw: expect.closeTo(raw, 9), style: { numFmt }, shown: typed })
  })

  /** ⚠️ 原本變成 123、1.23457E+17、120000 */
  it('編號、條碼、批號是文字；在 Excel 裡按 F2 再按 Enter 也不會變', () => {
    for (const code of ['00123', '000', '123456789012345678', '12E4', '1E999']) expect(one(code), code).toEqual({ raw: code, text: true, style: { numFmt: '@' }, shown: code })
  })

  it('Excel 會當成日期、公式的文字也是；一般的文字不用', () => {
    for (const text of ['3/4', '1-2', '2026/2', '115/2/1', '12,34', '02-12345678', '=1+', '=ROUND()']) expect(one(text), text).toEqual({ raw: text, text: true, style: { numFmt: '@' }, shown: text })
    for (const text of ['缺料', '100元', 'A-12', 'M8x20', '-', '()', 'E5']) expect(one(text), text).toEqual({ raw: text, text: true, style: { numFmt: '' }, shown: text })
  })

  it('TRUE、錯誤值不是文字', () => {
    expect(['true', 'FALSE', '#n/a', '#REF!'].map(one)).toEqual([
      { raw: 'TRUE', style: { numFmt: '' }, shown: 'true' },
      { raw: 'FALSE', style: { numFmt: '' }, shown: 'FALSE' },
      { raw: '#N/A', style: { numFmt: '' }, shown: '#n/a' },
      { raw: '#REF!', style: { numFmt: '' }, shown: '#REF!' },
    ])
  })

  it('有指定格式的照指定的，編號也是', () => {
    expect(one(['1,234', '0.00'])).toEqual({ raw: 1234, style: { numFmt: '0.00' }, shown: '1234.00' })
    expect(one(['00123', '#,##0'])).toEqual({ raw: 123, style: { numFmt: '#,##0' }, shown: '123' })
    expect(one(['2026/2/1', 'yyyy-mm-dd'])).toEqual({ raw: 46054, style: { numFmt: 'yyyy-mm-dd' }, shown: '2026-02-01' })
    expect(one(['缺料', '0.00'])).toEqual({ raw: '缺料', text: true, style: { numFmt: '0.00' }, shown: '缺料' })
    // 條碼存不成數字
    expect(one(['123456789012345678', '0'])).toEqual({ raw: '123456789012345678', text: true, style: { numFmt: '0' }, shown: '123456789012345678' })
  })

  it('空的不存', () => {
    expect(store({ A1: '', A2: 'x' })).not.toHaveProperty('A1')
  })
})

describe('資料裡的數字', () => {
  it('13 位的條碼不要變成 4.71009E+12；其他的不用格式', () => {
    expect([42, 0.1, 4710088410016, -4710088410016, 12345678901, 1e-7].map((n) => one(n).style.numFmt)).toEqual(['', '', '0', '0', '', ''])
    expect(one(0.1 + 0.2)).toEqual({ raw: 0.1 + 0.2, style: { numFmt: '' }, shown: '0.3' })
  })

  it('不是數字的、超過 15 位的是文字', () => {
    expect([NaN, Infinity, 12345678901234567000].map((n) => one(n))).toEqual(['NaN', 'Infinity', '12345678901234567000'].map((text) => ({ raw: text, text: true, style: { numFmt: text === 'NaN' || text === 'Infinity' ? '' : '@' }, shown: text })))
    expect(one([12345678901234567000, '0.0'])).toMatchObject({ raw: 12345678901234567000, style: { numFmt: '0.0' } })
  })
})

describe('公式算出來的', () => {
  const cells: Sheet = { A1: '2026/2/1', A2: '1,234', A3: '00123', A4: '123456789012345678', A5: '8:30', A6: '22:00', A7: ['1,234', '0.00'], A8: ['5', '0.0%'], A9: '(1,000)', B1: '缺料' }
  const result = (formula: string, numFmt?: string) => {
    const { formula: _, ...rest } = store({ ...cells, Z1: numFmt ? [formula, numFmt] : formula }).Z1
    return rest
  }

  it('日期、時間有格式；一般的數字沒有', () => {
    expect(result('=A1+7')).toEqual({ raw: 46061, style: { numFmt: 'yyyy/m/d' }, shown: '2026/2/8' })
    expect(result('=TODAY()')).toEqual({ raw: 46293, style: { numFmt: 'yyyy-mm-dd' }, shown: '2026-09-28' })
    expect(result('=A6-A5')).toEqual({ raw: expect.closeTo(13.5 / 24, 9), style: { numFmt: '[h]:mm' }, shown: '13:30' })
    expect([result('=ROUND(A6-A5,0)'), result('=INT(A5)')]).toEqual([{ raw: 1, style: { numFmt: '' }, shown: '1' }, { raw: 0, style: { numFmt: '' }, shown: '0' }])
    expect(result('=A2*2')).toEqual({ raw: 2468, style: { numFmt: '' }, shown: '2468' })
    expect(result('=2^40')).toEqual({ raw: 2 ** 40, style: { numFmt: '0' }, shown: String(2 ** 40) })
  })

  /** Excel 沒有負的時間，會是一整格的 # */
  it('負的時數照數字', () => {
    expect(result('=A5-A6').style.numFmt).toBe('[h]:mm;-General')
    expect(result('=A5-A6').shown).toBe('-13:30')
  })

  it('有指定格式的照指定的', () => {
    expect(result('=A1', '0')).toEqual({ raw: 46054, style: { numFmt: '0' }, shown: '46054' })
    expect(result('=A2*2', '0.00')).toEqual({ raw: 2468, style: { numFmt: '0.00' }, shown: '2468.00' })
    expect(result('=A3', '0')).toEqual({ raw: 123, style: { numFmt: '0' }, shown: '123' })
    expect(result('=A3', '00000')).toEqual({ raw: 123, style: { numFmt: '00000' }, shown: '00123' })
    expect(result('=B1', '0.00')).toEqual({ raw: '缺料', text: true, style: { numFmt: '0.00' }, shown: '缺料' })
  })

  it('直接帶過來的（=A1）跟原本那一格一樣', () => {
    expect(result('=A2')).toEqual({ raw: 1234, style: { numFmt: '#,##0' }, shown: '1,234' })
    expect(result('=A9')).toEqual({ raw: -1000, style: { numFmt: '#,##0_);(#,##0)' }, shown: '-1,000' })
    expect(result('=A7')).toEqual({ raw: 1234, style: { numFmt: '0.00' }, shown: '1234.00' })
    expect(result('=A8')).toEqual({ raw: 5, style: { numFmt: '0.0%' }, shown: '500.0%' })
    // 編號是文字。公式的格子不能套「文字」格式：在 Excel 裡改過之後會變成一段文字
    expect(result('=A3')).toEqual({ raw: '00123', text: true, style: { numFmt: '00000' }, shown: '00123' })
    expect(result('=A4')).toEqual({ raw: '123456789012345678', text: true, style: { numFmt: '' }, shown: '123456789012345678' })
  })

  it('文字、TRUE、錯誤值', () => {
    expect(result('=B1&"了"')).toEqual({ raw: '缺料了', text: true, style: { numFmt: '' }, shown: '缺料了' })
    expect(result('="5"')).toEqual({ raw: '5', text: true, style: { numFmt: '' }, shown: '5' })
    expect(result('=A2>1')).toEqual({ raw: 'TRUE', text: false, style: { numFmt: '' }, shown: 'TRUE' })
    expect(result('=A2/0')).toEqual({ raw: '#DIV/0!', text: false, style: { numFmt: '' }, shown: '#DIV/0!' })
  })

  it('沒有開公式的時候照打的', () => {
    expect(store({ A1: '=1+1' }, {}, false).A1).toEqual({ raw: '=1+1', text: true, style: { numFmt: '@' }, shown: '=1+1' })
  })
})

describe('公式照檔案裡的算也要一樣，不一樣的換一種寫法', () => {
  const cells: Sheet = { A1: '2026/2/1', A2: '2026/3/15', B1: '1,234', B2: '500', C1: '00123', C2: '00124', D1: '甲' }

  it('一樣的照打的', () => {
    for (const formula of ['A1+7', 'A2-A1', 'SUM(B1:B2)', 'B1*B2', 'C1&"-1"', 'C1="00123"', 'IF(A1<A2,"早","晚")', 'COUNTIF(A1:A2,"2026/2/1")', 'YEAR(A1)', 'NOW()', 'TODAY()-A1', 'VLOOKUP("00124",C1:C2,1,FALSE)', 'D1&"/"&D1']) {
      expect(written(cells, `=${formula}`), formula).toBe(formula)
    }
  })

  it('接成文字的加上 TEXT()；跟日期比的寫成 DATE()', () => {
    expect(written(cells, '=A1&"～"&A2')).toBe('TEXT(A1,"yyyy/m/d")&"～"&TEXT(A2,"yyyy/m/d")')
    expect(written(cells, '=IF(A1<"2026/3/1","早","晚")')).toBe('IF(A1<"2026/3/1","早","晚")')
    expect(written(cells, '=IF(A2<"2026/3/1","早","晚")')).toBe('IF(A2<DATE(2026,3,1),"早","晚")')
    expect(written(cells, '=D1&B1&"件"')).toBe('D1&TEXT(B1,"#,##0")&"件"')
    // 只換會變樣的：編號在檔案裡已經是文字
    expect(written(cells, '=C1&" "&A1')).toBe('C1&" "&TEXT(A1,"yyyy/m/d")')
  })

  it('=ROW() 是自己那一格', () => {
    expect(store({ A1: '項次', A5: '=ROW()-1', C7: '=COLUMN()' })).toMatchObject({ A5: { raw: 4, formula: 'ROW()-1' }, C7: { raw: 3, formula: 'COLUMN()' } })
  })

  it('別張工作表的、沒有的工作表', () => {
    const others = { Q1: { A1: '2026/2/1' }, 單價: { B2: '1,500' } }
    expect(written({}, '=Q1!A1&"起"', others)).toBe('TEXT(\'Q1\'!A1,"yyyy/m/d")&"起"')
    expect(written({}, '=單價!B2*2', others)).toBe('單價!B2*2')
    // 名稱不分大小寫
    expect(store({ A1: '=data!B2*2' }, { Data: { B2: 5 } }).A1).toMatchObject({ raw: 10, formula: 'data!B2*2' })
    expect(written({}, '=沒有!B2*2', others)).toBe('#REF!*2')
  })

  it('18 位的條碼：COUNTIF 照文字比', () => {
    expect(written({ A1: '123456789012345678', A2: '123456789012345679' }, '=COUNTIF(A1:A2,A1)')).toBe('COUNTIF(A1:A2,A1&"*")')
    expect(written({ A1: '4710088410016' }, '=COUNTIF(A1:A2,A1)')).toBe('COUNTIF(A1:A2,A1)')
  })

  it('換了寫法還是不一樣的，照打的', () => {
    // 照畫面上是 "1,234"，在 Excel 裡是 1234：再加上去的字沒有辦法一格一格換
    const { formula, raw } = store({ A1: '1,234', B1: '=A1&""', C1: '=IF(LEN(A1)=5,1,2)' }).C1
    expect([formula, raw]).toEqual(['IF(LEN(TEXT(A1,"#,##0"))=5,1,2)', 1])
    expect(store({ A1: '=B1', B1: '=A1+1' })).toMatchObject({ A1: { raw: 0, formula: 'B1' }, B1: { raw: 0, formula: 'A1+1' } })
  })
})

describe('怎麼寫都不一樣的，換一種存法', () => {
  it('編號拿去取最大值：存成數字，看起來一樣', () => {
    const cells = store({ A1: '單號', A2: '00123', A3: '00124', B1: '=MAX(A:A)+1', B2: '=A2&"-1"', C1: '00001' })
    expect(cells.A2).toEqual({ raw: 123, style: { numFmt: '00000' }, shown: '00123' })
    expect(cells.A3).toEqual({ raw: 124, style: { numFmt: '00000' }, shown: '00124' })
    expect(cells.B1).toMatchObject({ raw: 125, formula: 'MAX(A:A)+1' })
    // 同一欄的跟著換，別的公式也跟著換寫法
    expect(cells.B2).toMatchObject({ raw: '00123-1', formula: 'TEXT(A2,"00000")&"-1"' })
    // 別欄的不動
    expect(cells.C1).toMatchObject({ raw: '00001', text: true })
  })

  it('沒有用到的那幾格不動', () => {
    const cells = store({ A2: '00123', A3: '00124', A9: '00999', B1: '=MAX(A2:A3)+1' })
    expect(cells.A3).toMatchObject({ raw: 124 })
    expect(cells.A9).toMatchObject({ raw: '00999', text: true })
  })

  it('很大的數字裡少加一點也看得出來', () => {
    const cells = store({ A1: '1000000000', A2: '001', B1: '=SUM(A1:A2)' })
    expect(cells.A2).toEqual({ raw: 1, style: { numFmt: '000' }, shown: '001' })
    expect(cells.B1).toMatchObject({ raw: 1000000001 })
  })

  it('兩位數的編號（05）拿去找："05" 對得到文字，對不到 5', () => {
    const cells = store({ A1: '05', B1: '甲', A2: '12', B2: '乙', C1: '=VLOOKUP("05",A1:B2,2,FALSE)' })
    expect(cells.A1).toEqual({ raw: '05', text: true, style: { numFmt: '@' }, shown: '05' })
    expect(cells.C1).toMatchObject({ raw: '甲', formula: 'VLOOKUP("05",A1:B2,2,FALSE)' })
  })

  it('當標題的日期底下加總：標題存成文字', () => {
    const cells = store({ A1: '工號', B1: '2026/2/1', B2: '8', B3: '7.5', C1: '2026/2/2', D1: '=SUM(B:B)', D2: '=SUM(C2:C9)' })
    expect(cells.B1).toEqual({ raw: '2026/2/1', text: true, style: { numFmt: '@' }, shown: '2026/2/1' })
    expect(cells.D1).toMatchObject({ raw: 15.5, formula: 'SUM(B:B)' })
    // 沒有加到標題的不用換
    expect(cells.C1).toMatchObject({ raw: 46055, style: { numFmt: 'yyyy/m/d' } })
  })

  it('指定了格式的編號本來就是數字，照指定的', () => {
    const cells = store({ A1: '00123', A2: ['00124', '0'], B1: '=SUM(A1:A2)' })
    expect(cells.A1).toEqual({ raw: 123, style: { numFmt: '00000' }, shown: '00123' })
    expect(cells.A2).toEqual({ raw: 124, style: { numFmt: '0' }, shown: '124' })
    expect(cells.B1).toMatchObject({ raw: 247 })
  })

  it('標題是日期、下面是編號：兩種都換', () => {
    const cells = store({ A1: '2026/2/1', A2: '00123', A3: '00124', B1: '=MAX(A:A)+1' })
    expect(cells.A1).toEqual({ raw: '2026/2/1', text: true, style: { numFmt: '@' }, shown: '2026/2/1' })
    expect(cells.A2).toEqual({ raw: 123, style: { numFmt: '00000' }, shown: '00123' })
    expect(cells.B1).toMatchObject({ raw: 125, formula: 'MAX(A:A)+1' })
  })

  it('不用換的就不換：同一欄的另一種、別的欄', () => {
    const cells = store({ A1: '2026/2/1', A2: '00123', A3: '00124', B1: '=MAX(A2:A3)+YEAR(A1)', C1: '00045', D1: '=MAX(A2:A3)+LEN(C1)' })
    expect([cells.A1.raw, cells.A2.raw, cells.A3.raw, cells.C1.raw]).toEqual([46054, 123, 124, '00045'])
    expect([cells.B1, cells.D1]).toMatchObject([{ raw: 2150, formula: 'MAX(A2:A3)+YEAR(A1)' }, { raw: 129, formula: 'MAX(A2:A3)+LEN(C1)' }])
  })

  it('只換畫面上沒有加進去的：套了數字格式的日期、套了日期格式的數字都有加', () => {
    const cells = store({ A1: '2026/2/1', A2: ['2026/2/1', '0'], A3: ['46054', 'm/d'], A4: '5', B1: '=SUM(A:A)' })
    expect(cells.A1).toMatchObject({ raw: '2026/2/1', text: true })
    expect(cells.A2).toEqual({ raw: 46054, style: { numFmt: '0' }, shown: '46054' })
    expect(cells.A3).toEqual({ raw: 46054, style: { numFmt: 'm/d' }, shown: '2/1' })
    expect(cells.B1).toMatchObject({ raw: 92113, formula: 'SUM(A:A)' })
  })

  it('標題的日期有指定格式（只看月、日）：存成看到的字', () => {
    const cells = store({ B1: ['2026/2/1', 'm/d'], B2: '8', B3: '7.5', C1: [46055, 'm/d'], D1: '=SUM(B:B)', D2: '=SUM(C1:C3)' })
    expect(cells.B1).toEqual({ raw: '2/1', text: true, style: { numFmt: '@' }, shown: '2/1' })
    expect(cells.D1).toMatchObject({ raw: 15.5, formula: 'SUM(B:B)' })
    // 資料裡的數字不是打的日期，畫面上也有加
    expect(cells.C1).toMatchObject({ raw: 46055, style: { numFmt: 'm/d' } })
    expect(cells.D2).toMatchObject({ raw: 46055 })
  })

  it('換了反而有別的不對的，不換', () => {
    // =A2+0 靠著 A2 是數字；換成文字也還算得出來，但 MAX 就不對了
    const cells = store({ A1: '2026/2/1', A2: '5', B1: '=SUM(A1:A2)', B2: '=MAX(A1,A1)', B3: '=MIN(A1,A1)' })
    expect(cells.A1).toMatchObject({ raw: 46054 })
    expect(cells.B1).toMatchObject({ raw: 5, formula: 'SUM(A1:A2)' })
    expect(cells.B2).toMatchObject({ raw: 46054 })
  })

  it('別張工作表用到的也看', () => {
    const [main, list] = storeCells([sheetOf('總表', { A1: '=MAX(清單!A:A)+1' }), sheetOf('清單', { A1: '00009', A2: '00010' })], true)
    expect(main.cells.A1).toMatchObject({ raw: 11, formula: 'MAX(清單!A:A)+1' })
    expect(list.cells.A2).toEqual({ raw: 10, style: { numFmt: '00000' }, shown: '00010' })
  })
})

/** 兩格各種內容、各種格式，底下再一個 7：拿這些公式去算，檔案裡的跟畫面上的都要一樣 */
it('內容 × 格式 × 公式：檔案裡算的跟畫面上一樣', () => {
  const contents = ['2026/2/1', 46054, '46054', '1,234', '00123', 'NT$500', '8:30', 5, '缺料']
  const formats = ['', 'm/d', '0', '0.00', '00000']
  const formulas = ['=SUM(A:A)', '=MAX(A:A)', '=COUNTIF(A:A,A2)', '=A1+A2', '=A1&A2', '=A1=A2', '=A1<A2', '=VLOOKUP(A2,A:B,2,FALSE)']
  const all = contents.flatMap((raw) => formats.map((numFmt) => ({ raw, style: { numFmt } })))
  const wrong: string[] = []
  for (const A1 of all) {
    for (const A2 of all) {
      const cells: Record<string, { raw: string | number; style?: { numFmt: string } }> = { A1, A2, A3: { raw: '7' }, B1: { raw: '一' }, B2: { raw: '二' }, B3: { raw: '三' } }
      for (const formula of formulas) {
        const sheet = { name: 'S', cells: { ...cells, D1: { raw: formula } } }
        const [file] = storeCells([sheet], true)
        const { formula: written, ...stored } = file.cells.D1
        const [seen, again] = [evaluateCell(sheet, 1, 4), evaluateCell({ cells: { ...file.cells, D1: { raw: `=${written}` } } }, 1, 4)]
        if (String(seen.value) !== String(again.value) && !(seen.number !== null && again.number !== null && Math.abs(seen.number - again.number) < 1e-6)) wrong.push(`${formula} ${JSON.stringify([A1, A2])}：${seen.value} ${again.value} ${JSON.stringify(stored)}`)
      }
    }
  }
  expect(wrong).toEqual([])
}, 30_000)
