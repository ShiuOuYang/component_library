import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ExportColumn } from '@/components/library/shared/exportData'
import { exportXlsx, exportXlsxBlob } from '@/components/library/shared/exportXlsx'
import * as download from '@/components/library/shared/download'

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

afterEach(() => vi.restoreAllMocks())

describe('exportXlsx', () => {
  it('讀回來內容、標題粗體、欄寬一致', async () => {
    const blob = await exportXlsxBlob(rows, columns, { sheetName: '工單/清單' })
    const XLSX = await import('xlsx-js-style')
    const buf = await new Promise<ArrayBuffer>((resolve) => {
      const fr = new FileReader()
      fr.onload = () => resolve(fr.result as ArrayBuffer)
      fr.readAsArrayBuffer(blob)
    })
    const book = XLSX.read(buf, { type: 'array', cellStyles: true })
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
    // 欄寬照內容：第一欄 =HYPERLINK("x") 有 15 個字，數量只有 3 個
    const [no, qty] = sheet['!cols']!.map((c) => c.wch!)
    expect(no).toBeGreaterThan(qty + 5)
    // 粗體寫在檔案裡（讀回來的 sheet 沒有字型）：只有標題列用到
    const { files } = XLSX.read(buf, { type: 'array', bookFiles: true }) as unknown as { files: Record<string, { content: Uint8Array }> }
    const text = (name: string) => new TextDecoder().decode(files[name].content)
    const fonts = text('xl/styles.xml').match(/<font>.*?<\/font>/gs)!
    const styles = text('xl/styles.xml').match(/<cellXfs[\s\S]*?<\/cellXfs>/)![0].match(/<xf [^>]*>/g)!
    const bold = (cell: string) => {
      const style = Number(new RegExp(`<c r="${cell}"[^>]* s="(\\d+)"`).exec(text('xl/worksheets/sheet1.xml'))?.[1] ?? 0)
      return fonts[Number(/fontId="(\d+)"/.exec(styles[style])![1])].includes('<b/>')
    }
    expect(['A1', 'B1', 'C1', 'A2', 'B2'].map(bold)).toEqual([true, true, true, false, false])
  })

  it('下載的檔名補上 .xlsx，已經有的不重複加', async () => {
    const save = vi.spyOn(download, 'downloadBlob').mockImplementation(() => {})
    await exportXlsx(rows, columns, '工單')
    await exportXlsx(rows, columns, '工單.XLSX')
    expect(save.mock.calls.map((c) => c[1])).toEqual(['工單.xlsx', '工單.XLSX'])
    expect(save.mock.calls[0][0].size).toBeGreaterThan(1000)
  })
})
