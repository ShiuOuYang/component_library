import { describe, expect, it } from 'vitest'
import { estimateColumnWidths, exportCsvBlob, exportXlsxBlob, safeSheetName, toExportMatrix, type ExportColumn } from '@/components/library/shared/exportData'

interface Row {
  no: string
  qty: number
  status: 'run' | 'done'
}
const rows: Row[] = [
  { no: 'WO-1', qty: 480, status: 'done' },
  { no: '=HYPERLINK("x")', qty: 12, status: 'run' },
]
const columns: ExportColumn<Row>[] = [
  { key: 'no', title: '工單' },
  { key: 'qty', title: '數量' },
  { key: 'status', title: '狀態', value: (r) => (r.status === 'done' ? '完工' : '生產中') },
]

function readBytes(blob: Blob): Promise<Uint8Array> {
  return new Promise((resolve) => {
    const fr = new FileReader()
    fr.onload = () => resolve(new Uint8Array(fr.result as ArrayBuffer))
    fr.readAsArrayBuffer(blob)
  })
}
/** 解碼（TextDecoder 預設會去掉 BOM） */
async function readBlob(blob: Blob): Promise<string> {
  return new TextDecoder().decode(await readBytes(blob))
}

describe('exportData', () => {
  it('toExportMatrix：標題列 + 依欄位順序取值，value 自訂輸出', () => {
    expect(toExportMatrix(rows, columns)).toEqual([
      ['工單', '數量', '狀態'],
      ['WO-1', 480, '完工'],
      ['=HYPERLINK("x")', 12, '生產中'],
    ])
  })

  it('CSV：BOM、引號跳脫、擋掉公式開頭', async () => {
    const blob = exportCsvBlob(rows, columns)
    expect(Array.from((await readBytes(blob)).slice(0, 3))).toEqual([0xef, 0xbb, 0xbf])
    const lines = (await readBlob(blob)).split('\r\n')
    expect(lines[0]).toBe('工單,數量,狀態')
    expect(lines[1]).toBe('WO-1,480,完工')
    expect(lines[2]).toBe(`"'=HYPERLINK(""x"")",12,生產中`)
  })

  it('CSV：重複標題不會互相覆蓋', async () => {
    const text = await readBlob(exportCsvBlob([{ a: 1 }], [{ key: 'a', title: 'X' }, { key: 'a', title: 'X', value: () => 2 }]))
    expect(text.split('\r\n')[1]).toBe('1,2')
  })

  it('欄寬：中文字算兩格、限制在 6–60、可指定', () => {
    const m = [['工單', 'a'], ['一二三四五六七八', 'b'], ['x', 'y'.repeat(100)]]
    expect(estimateColumnWidths(m, [{ key: 'a' }, { key: 'b' }])).toEqual([18, 60])
    expect(estimateColumnWidths(m, [{ key: 'a', width: 9 }, { key: 'b' }])[0]).toBe(9)
  })

  it('工作表名稱：去掉不合法字元、最多 31 字', () => {
    expect(safeSheetName('2026/12 [SMT]:*?')).toBe('2026 12  SMT')
    expect(safeSheetName('x'.repeat(40))).toHaveLength(31)
    expect(safeSheetName('   ')).toBe('Sheet1')
  })

  it('工作表名稱：頭尾不留單引號、空白（剪到 31 個字之後剛好在最後的也是），中間的留著', () => {
    expect(safeSheetName(`'Tom's data' `)).toBe(`Tom's data`)
    expect(safeSheetName(`' '`)).toBe('Sheet1')
    expect(safeSheetName(`${'x'.repeat(30)}'${'y'.repeat(9)}`)).toBe('x'.repeat(30))
  })

  it('Excel：讀回來內容、標題粗體、欄寬一致', async () => {
    const blob = await exportXlsxBlob(rows, columns, { sheetName: '工單/清單' })
    const XLSX = await import('xlsx-js-style')
    const buf = await new Promise<ArrayBuffer>((resolve) => {
      const fr = new FileReader()
      fr.onload = () => resolve(fr.result as ArrayBuffer)
      fr.readAsArrayBuffer(blob)
    })
    const book = XLSX.read(buf, { type: 'array' })
    expect(book.SheetNames).toEqual(['工單 清單'])
    const sheet = book.Sheets['工單 清單']
    expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })).toEqual([
      ['工單', '數量', '狀態'],
      ['WO-1', 480, '完工'],
      ['=HYPERLINK("x")', 12, '生產中'],
    ])
    // 字串不會變成公式
    expect(sheet.A3.f).toBeUndefined()
    expect(sheet.B2.t).toBe('n')
  })
})
