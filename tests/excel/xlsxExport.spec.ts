import { describe, expect, it } from 'vitest'
import * as XLSX from 'xlsx-js-style'
import { buildWorkbook, type ExportSheet } from '@/components/library/excel/xlsxExport'

/** 轉成 SheetJS 的工作表、寫成 .xlsx。每一格存成什麼、公式怎麼寫在 stored.spec.ts、forExcel.spec.ts */

type Cells = ExportSheet['cells']

function sheet(cells: Cells, extra: Partial<ExportSheet> = {}): ExportSheet {
  return { name: 'S', cells, colWidths: {}, rowHeights: {}, merges: {}, ...extra }
}
const worksheet = (cells: Cells, extra?: Partial<ExportSheet>, formulas = true): XLSX.WorkSheet => buildWorkbook([sheet(cells, extra)], formulas).Sheets.S
/** 只有一格的時候寫成什麼 */
const cellOf = (raw: string | number, numFmt?: string, formulas = true): XLSX.CellObject => worksheet({ A1: { raw, style: { numFmt } } }, {}, formulas).A1

/** 寫成真正的 .xlsx 位元組再讀回來 —— 驗證的是 Excel 會看到的東西 */
function roundTrip(...sheets: ExportSheet[]): XLSX.WorkSheet {
  const bytes = XLSX.write(buildWorkbook(sheets), { bookType: 'xlsx', type: 'array', cellStyles: true })
  const wb = XLSX.read(bytes, { type: 'array', cellFormula: true, cellStyles: true, cellNF: true })
  return wb.Sheets[wb.SheetNames[0]]
}

describe('匯出：公式', () => {
  /**
   * ⚠️ 原本寫出的是計算後的值 { t:'n', v:84 }，沒有 f。
   *    在 Excel 打開後公式不見了，改 A1 也不會重算（真實瀏覽器下載的檔案驗證過）。
   */
  it('保留公式，同時寫入快取值', () => {
    const ws = roundTrip(sheet({ A1: { raw: 42 }, A2: { raw: '=A1*2' }, B1: { raw: '=$A$1+1' } }))
    expect(ws.A2).toMatchObject({ f: 'A1*2', v: 84 })
    expect(ws.B1.f).toBe('$A$1+1')
  })

  it('#REF! 寫成真正的錯誤值，不是一段文字；打在格子裡的也是', () => {
    expect(cellOf('=#REF!+1')).toEqual({ t: 'e', v: 0x17, w: '#REF!', f: '#REF!+1' })
    expect(cellOf('#N/A')).toEqual({ t: 'e', v: 0x2a, w: '#N/A' })
    expect(cellOf('#NAME?')).toEqual({ t: 'e', v: 0x1d, w: '#NAME?' })
    // 一般的英文字，剛好是程式裡本來就有的名稱
    expect(cellOf('constructor')).toEqual({ t: 's', v: 'constructor' })
    expect(cellOf('=1/0')).toMatchObject({ t: 'e', w: '#DIV/0!' })
  })

  it('Excel 有、引擎沒有的函式（#NAME?）不寫快取值，讓 Excel 打開時自己算', () => {
    expect(cellOf('=XIRR(A1:A3,B1:B3)')).toEqual({ t: 's', v: '', f: 'XIRR(A1:A3,B1:B3)' })
  })

  it('布林寫成真正的布林值', () => {
    const ws = roundTrip(sheet({ A1: { raw: '=1>0' }, A2: { raw: 'FALSE' }, A3: { raw: 'true' } }))
    expect(ws.A1).toMatchObject({ t: 'b', v: true, f: '1>0' })
    expect(ws.A2).toMatchObject({ t: 'b', v: false })
    expect(ws.A3).toMatchObject({ t: 'b', v: true })
  })

  it('文字結果與跨工作表參照的快取值', () => {
    const wb = buildWorkbook([sheet({ A1: { raw: '=IF(Data!A1>1,"高","低")' } }), { ...sheet({ A1: { raw: 5 } }), name: 'Data' }])
    expect(wb.Sheets.S.A1).toMatchObject({ t: 's', v: '高', f: 'IF(Data!A1>1,"高","低")' })
  })

  it('沒有開公式（enableFormula=false）時是文字，按 F2 再按 Enter 也不會變成公式', () => {
    expect(cellOf('=A1', undefined, false)).toEqual({ t: 's', v: '=A1', s: { numFmt: '@' } })
  })

  it('每張表各自保留公式', () => {
    const wb = buildWorkbook([sheet({ A1: { raw: 1 }, A2: { raw: '=A1+1' } }), { ...sheet({ B1: { raw: '=2*3' } }), name: 'Second' }])
    expect(wb.SheetNames).toEqual(['S', 'Second'])
    expect(wb.Sheets.S.A2.f).toBe('A1+1')
    expect(wb.Sheets.Second.B1).toMatchObject({ t: 'n', v: 6, f: '2*3' })
  })
})

describe('匯出：數字、日期、編號', () => {
  /**
   * ⚠️ 編輯器把輸入存成字串 "42"，原本原封不動寫出 → { t:'s', v:'42' }，
   *    在 Excel 裡是「以文字形式儲存的數字」，SUM 會略過它。
   */
  it('打的數字寫成數值，不是文字', () => {
    const ws = roundTrip(sheet({ A1: { raw: '42' }, A2: { raw: '3.14' }, A3: { raw: '-7' }, A4: { raw: ' 42' } }))
    expect(['A1', 'A2', 'A3', 'A4'].map((ref) => ws[ref])).toMatchObject([42, 3.14, -7, 42].map((v) => ({ t: 'n', v, z: 'General' })))
    expect(cellOf('42 件')).toEqual({ t: 's', v: '42 件' })
  })

  /** ⚠️ 原本千分位、百分比、金額、日期都是文字，00123 變成 123、18 位的條碼變成 1.23457E+17 */
  it('讀回來跟打的看起來一樣', () => {
    const typed = ['1,234', '12.5%', 'NT$500', '1.50', '(1,234)', '+0.05', '2026/2/1', '2026-02-01 08:30', '40:15', '00123', '123456789012345678', '4710088410016', '12E4', '3/4']
    const ws = roundTrip(sheet(Object.fromEntries(typed.map((raw, i) => [`A${i + 1}`, { raw }]))))
    const read = typed.map((_, i) => ws[`A${i + 1}`])
    expect(read.map(({ w }) => w.trim())).toEqual(typed)
    expect(read.map(({ t }) => t).join('')).toBe('nnnnnnnnnssnss')
  })

  /** SheetJS 把只有 0 的格式當成格式的編號：00000 變成沒有格式 */
  it('補 0 的格式寫得進檔案', () => {
    const ws = roundTrip(sheet({ A1: { raw: 7, style: { numFmt: '000' } }, A2: { raw: -7, style: { numFmt: '000' } }, A3: { raw: 7, style: { numFmt: '0' } } }))
    expect([ws.A1.w, ws.A2.w, ws.A3.w]).toEqual(['007', '-007', '7'])
    expect(ws.A3.z).toBe('0')
  })
})

describe('匯出：樣式', () => {
  it('粗體、顏色、底色、對齊、格式', () => {
    const style = { bold: true, italic: true, underline: true, color: '#ff0000', bg: '#FFFF00', align: 'center' as const, numFmt: '0.00' }
    expect(worksheet({ A1: { raw: 1, style } }).A1.s).toEqual({
      font: { bold: true, italic: true, underline: true, color: { rgb: 'ff0000' } },
      fill: { patternType: 'solid', fgColor: { rgb: 'FFFF00' } },
      alignment: { horizontal: 'center' },
      numFmt: '0.00',
    })
    expect(worksheet({ A1: { raw: 1, style: { align: 'right' } } }).A1.s).toEqual({ alignment: { horizontal: 'right' } })
  })

  it('沒有樣式的不寫', () => {
    expect(worksheet({ A1: { raw: 1 }, A2: { raw: '甲', style: {} } }).A1).toEqual({ t: 'n', v: 1 })
  })
})

describe('匯出：範圍', () => {
  /**
   * ⚠️ 原本不論用了多少格，!ref 都是整個網格（A1:Z25），
   *    每個空格都寫成空字串儲存格 —— Excel 裡 Ctrl+End 跳到 Z25。
   */
  it('!ref 只涵蓋實際使用的範圍，空格不寫出', () => {
    const ws = worksheet({ A1: { raw: 1 }, B2: { raw: '' }, C4: { raw: 2 }, Z25: {} })
    expect(ws['!ref']).toBe('A1:C4')
    expect(ws.B2).toBeUndefined()
  })

  it('空工作表的 !ref 是 A1', () => {
    expect(worksheet({})['!ref']).toBe('A1')
  })

  it('只有格式、沒有內容的儲存格也要寫出（例如先設好的表頭底色）', () => {
    const ws = worksheet({ B2: { style: { bg: '#FFFF00' } }, B3: { raw: '', style: { numFmt: '0.00' } } })
    expect(ws.B2).toMatchObject({ t: 'z', s: { fill: { fgColor: { rgb: 'FFFF00' } } } })
    expect(ws.B3).toEqual({ t: 'z', s: { numFmt: '0.00' } })
    expect(ws['!ref']).toBe('A1:B3')
  })

  it('合併範圍納入 !ref', () => {
    const ws = worksheet({ A1: { raw: 'x' } }, { merges: { A1: { r: 1, c: 1, rows: 2, cols: 3 } } })
    expect(ws['!ref']).toBe('A1:C2')
    expect(ws['!merges']).toEqual([{ s: { r: 0, c: 0 }, e: { r: 1, c: 2 } }])
  })
})

describe('匯出：欄寬與列高', () => {
  /** 一個字 10px，粗體 12px */
  const meter = (text: string, bold = false) => text.length * (bold ? 12 : 10)
  /** 每一欄多寬（px）；檔案裡的單位是一個數字的寬度 7px */
  const widths = (cells: Cells, extra?: Partial<ExportSheet>) => buildWorkbook([sheet(cells, extra)], true, meter).Sheets.S['!cols']!.map(({ width }) => Math.round(width! * 7))

  /** 🔧 原本給 SheetJS 的是像素，它當成點數寫進檔案：在 Excel 裡高了三分之一 */
  it('列高：40px 是 30 點', () => {
    expect(worksheet({ A1: { raw: 1 } }, { rowHeights: { 3: 40 } })['!rows']![2]).toEqual({ hpt: 30 })
    expect(roundTrip(sheet({ A1: { raw: 1 }, A3: { raw: 1 } }, { rowHeights: { 3: 40 } }))['!rows']![2]).toMatchObject({ hpt: 30 })
  })

  /** 🔧 原本沒有調過的欄寬不寫，Excel 用預設的 64px：日期是 ######## */
  it('沒有調過的照內容，至少 80px，跟畫面上一樣', () => {
    expect(widths({ A1: { raw: '甲' }, B1: { raw: '2026/12/31 08:30' }, B2: { raw: 'x' }, D1: { raw: '粗粗粗粗粗粗粗粗', style: { bold: true } } })).toEqual([80, 173, 80, 109])
  })

  it('調過的照調的；數字放不下的寬到放得下，不然在 Excel 裡是一整格的 #', () => {
    const cells = { A1: { raw: '很長很長很長的文字' }, B1: { raw: '1,234,567' }, C1: { raw: '=B1&"件"' } }
    expect(widths(cells, { colWidths: { 1: 40, 2: 50, 3: 45, 4: 150 } })).toEqual([40, 95, 45, 150])
  })

  it('量的是看到的字，不是公式', () => {
    expect(widths({ A1: { raw: '=SUM(1,2,3,4,5,6,7,8,9,10)' }, B1: { raw: 46054, style: { numFmt: 'yyyy"年"mm"月"dd"日"' } } })).toEqual([80, 123])
  })

  it('橫跨好幾欄的合併格不算進第一欄；最寬 255 個字', () => {
    const merges = { A1: { r: 1, c: 1, rows: 1, cols: 3 }, A2: { r: 2, c: 1, rows: 2, cols: 1 } }
    expect(widths({ A1: { raw: '很長的標題'.repeat(5) }, A2: { raw: '一二三四五六七八' } }, { merges })).toEqual([93, 80, 80])
    expect(widths({ A1: { raw: '長'.repeat(300) } })).toEqual([255 * 7])
  })

  it('沒有給量的工具時用估的：中文字比英數字寬', () => {
    const [a, b] = worksheet({ A1: { raw: '料'.repeat(20) }, B1: { raw: 'i'.repeat(20) } })['!cols']!
    expect(a.width!).toBeGreaterThan(b.width! * 1.5)
  })
})
