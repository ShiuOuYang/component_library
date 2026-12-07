import { describe, expect, it } from 'vitest'
import {
  autoMapColumns, cellText, decodeText, detectDelimiter, normalizeDate, parseCsv, toCsv, toImportTable, validateImport,
  type ImportField,
} from '@/components/library/shared/importWizard'

describe('parseCsv', () => {
  it('引號、跳脫的 ""、欄位內換行、CRLF、BOM', () => {
    const text = '\ufeff工單號,備註\r\n"WO-1","含,逗號"\r\nWO-2,"第一行\n第二行"\r\nWO-3,"說 ""好"""\r\n'
    expect(parseCsv(text)).toEqual([
      ['工單號', '備註'],
      ['WO-1', '含,逗號'],
      ['WO-2', '第一行\n第二行'],
      ['WO-3', '說 "好"'],
    ])
  })

  it('自動判斷分號 / Tab；沒有結尾換行也讀得到最後一列', () => {
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';')
    expect(detectDelimiter('a\tb\n1\t2')).toBe('\t')
    expect(detectDelimiter('"x;y",b\n')).toBe(',')
    expect(parseCsv('a;b\n1;2')).toEqual([['a', 'b'], ['1', '2']])
  })

  it('decodeText：UTF-8 失敗時改用 Big5', () => {
    const utf8 = new TextEncoder().encode('產線')
    expect(decodeText(utf8)).toBe('產線')
    // 「產線」的 Big5 編碼
    const big5 = new Uint8Array([0xb2, 0xa3, 0xbd, 0x75])
    expect(decodeText(big5)).toBe('產線')
  })
})

describe('toImportTable / autoMapColumns', () => {
  it('略過開頭與中間的空白列、保留原始列號、去掉尾端空欄', () => {
    const t = toImportTable([[], ['工單號', '數量', ''], ['WO-1', '5', ''], ['', ' ', ''], ['WO-2', '7', '']], 2)
    expect(t.headers).toEqual(['工單號', '數量'])
    expect(t.rows.map((r) => r.line)).toEqual([5, 7])
  })

  it('cellText：Excel 日期轉 YYYY-MM-DD，有時間才加時間', () => {
    expect(cellText(new Date(2024, 0, 31))).toBe('2024-01-31')
    expect(cellText(new Date(2024, 0, 31, 8, 5))).toBe('2024-01-31 08:05')
    expect(cellText(42)).toBe('42')
    expect(cellText(null)).toBe('')
  })

  it('依 key / label / aliases 對應，不分大小寫、忽略空白與底線；每欄只用一次', () => {
    const fields: ImportField[] = [
      { key: 'orderNo', label: '工單號', aliases: ['Order No'] },
      { key: 'qty', label: '數量' },
      { key: 'line', label: '產線' },
      { key: 'line2', label: '產線' },
    ]
    expect(autoMapColumns(['order_no', ' 數量 ', '產線', '備註'], fields)).toEqual({ orderNo: 0, qty: 1, line: 2, line2: null })
  })
})

describe('validateImport', () => {
  const fields: ImportField[] = [
    { key: 'no', label: '工單號', required: true, unique: true },
    { key: 'qty', label: '數量', type: 'integer', required: true, validate: (v) => (v as number) > 0 || '要大於 0' },
    { key: 'price', label: '單價', type: 'number' },
    { key: 'due', label: '交期', type: 'date' },
    { key: 'rush', label: '急單', type: 'boolean' },
    { key: 'line', label: '產線', options: ['SMT-1', 'SMT-2'] },
    { key: 'note', label: '備註', validate: (v, row) => (row.rush === true && !v ? false : true) },
  ]
  const table = toImportTable([
    ['工單號', '數量', '單價', '交期', '急單', '產線', '備註'],
    ['WO-1', '1,200', '12.5', '2024/1/31', '是', 'smt-1', '先做'],
    ['WO-2', '3.5', 'abc', '2024-02-30', 'maybe', 'SMT-9', ''],
    ['wo-1', '0', '', '', 'y', '', ''],
    ['', '', '', '2024-01-31 8:30', '', '', 'x'],
  ])
  const mapping = autoMapColumns(table.headers, fields)
  const res = validateImport(table, mapping, fields)

  it('型別轉換：千分位、日期正規化、是 / 否、選項轉成標準寫法', () => {
    expect(res[0].valid).toBe(true)
    expect(res[0].values).toEqual({ no: 'WO-1', qty: 1200, price: 12.5, due: '2024-01-31', rush: true, line: 'SMT-1', note: '先做' })
    expect(res[3].values.due).toBe('2024-01-31 08:30')
  })

  it('錯誤訊息：整數、數字、日期、布林、選項', () => {
    expect(res[1].errors).toEqual({
      qty: '不是整數',
      price: '不是數字',
      due: '日期格式不正確（例：2024-01-31）',
      rush: '請填「是」或「否」',
      line: '只能是：SMT-1、SMT-2',
    })
  })

  it('唯一（不分大小寫，指出第一次出現的列號）、自訂檢查（拿得到整列）、必填', () => {
    expect(res[2].errors).toEqual({ no: '和第 2 列重複', qty: '要大於 0', note: '格式不正確' })
    expect(res[3].errors).toEqual({ no: '必填', qty: '必填' })
    expect(res.map((r) => r.line)).toEqual([2, 3, 4, 5])
  })

  it('normalizeDate 擋不存在的日期與時間', () => {
    expect(normalizeDate('2024-02-29')).toBe('2024-02-29')
    expect(normalizeDate('2023-02-29')).toBeNull()
    expect(normalizeDate('2024-01-01 24:00')).toBeNull()
    expect(normalizeDate('2024.1.2 07:08:09')).toBe('2024-01-02 07:08:09')
  })

  it('沒對應的必填欄位每一列都是必填錯誤', () => {
    const r = validateImport(table, { ...mapping, qty: null }, fields)
    expect(r[0].errors.qty).toBe('必填')
  })

  it('toCsv 跳脫並加 BOM', () => {
    expect(toCsv([['a,b', 'c"d', 'e\nf', 1]])).toBe('\ufeff"a,b","c""d","e\nf",1')
  })
})
