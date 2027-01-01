import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as XLSX from 'xlsx-js-style'
import { api, cell, clear, click, key, layOut, select, show, start, text, w } from '../shared/excelEditor'
import { settle } from '../shared/pressKey'

/** 手打的 1,234、2026/2/1、00123、條碼：從打字、加總、填滿到匯出 */

beforeEach(layOut)
afterEach(clear)

/** 從這一格往下打 */
async function typeDown(r: number, c: number, ...lines: string[]) {
  for (const [i, line] of lines.entries()) {
    await start(r + i, c, line)
    await key('Enter')
  }
}
const column = (c: number, from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => text(from + i, c))
const alignOf = (r: number, c: number) => cell(r, c).get<HTMLElement>('.cell-display').element.style.textAlign
/** 下面那一列寫的 */
const strip = () => w.findAll('[data-stat]').map((el) => el.findAll('span').map((part) => part.text()).join(' ')).join('｜')
/** 拖填滿的把手到那一格 */
async function fillTo(r: number, c: number) {
  const send = (el: Element | Document, kind: string) => el.dispatchEvent(new PointerEvent(kind, { bubbles: true, pointerId: 1, pointerType: 'mouse', clientX: c * 100, clientY: r * 100 }))
  send(w.get('.fill-handle').element, 'pointerdown')
  send(document, 'pointermove')
  send(document, 'pointerup')
  await settle()
}

const EMPTY = { modelValue: [], rowCount: 12, colCount: 6 }

describe('打在格子裡的', () => {
  it('數字、日期靠右，編號、金額照打的顯示；條碼、文字靠左', async () => {
    await show(EMPTY)
    const typed = ['1,234', '12.5%', 'NT$500', '2026/2/1', '8:30', '00123', '123456789012345678', '12E4', '3/4', '缺料']
    await typeDown(1, 1, ...typed)
    expect(column(1, 1, 10)).toEqual(typed)
    expect(typed.map((_, i) => alignOf(i + 1, 1))).toEqual(['right', 'right', 'right', 'right', 'right', 'right', 'left', 'left', 'left', 'left'])
  })

  /** ⚠️ 原本交期是文字，文字都比數字大：過期了也不會是逾期 */
  it('交期跟今天比、差幾天', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 1, 10, 9) })
    await show({ modelValue: [{ A: '2026/2/1', B: '=IF(A1<TODAY(),"逾期","")' }, { A: '2026/2/20', B: '=IF(A2<TODAY(),"逾期",A2-TODAY()&" 天後")' }] })
    expect(column(2, 1, 2)).toEqual(['逾期', '10 天後'])
  })

  it('=ROW()-1 是第幾筆；上面插入一列也跟著變', async () => {
    await show({ modelValue: [{ A: '項次' }, { A: '=ROW()-1' }, { A: '=ROW()-1' }] })
    expect(column(1, 1, 3)).toEqual(['項次', '1', '2'])
    await click(cell(2, 1).element)
    await click(w.get('[role="toolbar"] button[aria-label*="列"]').element)
    expect(column(1, 1, 4)).toEqual(['項次', '', '2', '3'])
  })
})

describe('加總', () => {
  it('下面那一列：1,234、NT$500 算進去；標題的日期、編號以外的文字不算', async () => {
    await show(EMPTY)
    await typeDown(1, 1, '2026/2/1', '1,200', '800', '缺料')
    await select([1, 1], [4, 1])
    expect(strip()).toBe('平均值 1,000.00｜項目個數 4｜加總 2,000')
    await typeDown(1, 2, '2026/2/1', '2026/2/5')
    await select([1, 2], [2, 2])
    expect(strip()).toBe('平均值 2026/2/3｜項目個數 2')
  })

  it('Σ：第一列的日期是標題，不加進去', async () => {
    await show(EMPTY)
    await typeDown(1, 1, '2026/2/1', '1,200', '800')
    await click(cell(4, 1).element)
    await key('Alt+=')
    await key('Enter')
    expect(text(4, 1)).toBe('2,000')
    await click(cell(4, 1).element)
    expect(w.get<HTMLInputElement>('.formula-input').element.value).toBe('=SUM(A2:A3)')
  })
})

describe('填滿', () => {
  /** ⚠️ 原本把最後的數字加 1：2026/2/27 → 2026/2/28、2026/2/29、2026/2/30 */
  it('日期一天一天，跨月、跨年都對；照打的寫法', async () => {
    await show(EMPTY)
    await typeDown(1, 1, '2026/2/27')
    await typeDown(1, 2, '2026-12-30')
    await typeDown(1, 3, '8:30')
    for (const [c, filled] of [[1, ['2026/2/27', '2026/2/28', '2026/3/1', '2026/3/2']], [2, ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']], [3, ['8:30', '9:30', '10:30', '11:30']]] as const) {
      await click(cell(1, c).element)
      await fillTo(4, c)
      expect(column(c, 1, 4)).toEqual(filled)
    }
  })

  it('套了日期格式的數字也是一天一天；間隔照選到的', async () => {
    await show({ ...EMPTY, modelValue: [{ A: 46054, B: '2026/1/31' }, { A: '', B: '2026/2/28' }] })
    await click(cell(1, 1).element)
    await w.get('select').setValue('yyyy-mm-dd')
    await settle()
    await fillTo(3, 1)
    expect(column(1, 1, 3)).toEqual(['2026-02-01', '2026-02-02', '2026-02-03'])
    await select([1, 2], [2, 2])
    await fillTo(4, 2)
    expect(column(2, 1, 4)).toEqual(['2026/1/31', '2026/2/28', '2026/3/31', '2026/4/30'])
  })

  /** ⚠️ 原本 13 位的條碼少掉最後一位、18 位的變成整齊的 0 */
  it('條碼一號一號往下，一位都不差；金額只有一格的照抄', async () => {
    await show(EMPTY)
    await typeDown(1, 1, '4710088410016', '4710088410017')
    await typeDown(1, 2, '123456789012345678', '123456789012345679')
    await typeDown(1, 3, 'NT$500')
    await select([1, 1], [2, 1])
    await fillTo(4, 1)
    await select([1, 2], [2, 2])
    await fillTo(4, 2)
    await click(cell(1, 3).element)
    await fillTo(3, 3)
    expect(column(1, 3, 4)).toEqual(['4710088410018', '4710088410019'])
    expect(column(2, 3, 4)).toEqual(['123456789012345680', '123456789012345681'])
    expect(column(3, 2, 3)).toEqual(['NT$500', 'NT$500'])
  })
})

describe('匯出', () => {
  let file: Blob | undefined
  beforeEach(() => {
    file = undefined
    const { revokeObjectURL } = URL
    Object.assign(URL, { createObjectURL: (blob: Blob) => ((file = blob), 'blob:') })
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    return () => {
      Reflect.deleteProperty(URL, 'createObjectURL')
      URL.revokeObjectURL = revokeObjectURL
    }
  })
  const bytes = (blob: Blob) =>
    new Promise<ArrayBuffer>((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as ArrayBuffer)
      reader.readAsArrayBuffer(blob)
    })
  async function exported() {
    ;(api() as unknown as { exportExcel: () => void }).exportExcel()
    await vi.waitFor(() => expect(w.emitted('export-complete')).toBeTruthy())
    expect(w.emitted('export-error')).toBeFalsy()
    const wb = XLSX.read(await bytes(file!), { type: 'array', cellStyles: true, cellNF: true })
    return wb.Sheets[wb.SheetNames[0]]
  }

  it('檔案裡的跟畫面上的一樣', async () => {
    await show(EMPTY)
    const typed = ['1,234', 'NT$500', '2026/2/1', '00123', '123456789012345678', '=A1&" 件"', '=A3+7', '=SUM(A1:A2)', '=ROW()']
    await typeDown(1, 1, ...typed)
    const seen = column(1, 1, typed.length)
    expect(seen).toEqual(['1,234', 'NT$500', '2026/2/1', '00123', '123456789012345678', '1,234 件', '2026/2/8', '1734', '9'])
    const ws = await exported()
    const cells = typed.map((_, i) => ws[`A${i + 1}`])
    expect(cells.map(({ w: shown }) => shown)).toEqual(seen)
    expect(cells.map(({ t }) => t).join('')).toBe('nnnsssnnn')
    expect(cells.map(({ f }) => f ?? '')).toEqual(['', '', '', '', '', 'TEXT(A1,"#,##0")&" 件"', 'A3+7', 'SUM(A1:A2)', 'ROW()'])
  })

  it('調過的欄寬、列高跟著；沒有調過的放得下日期', async () => {
    await show({ modelValue: [{ A: '2026-02-01 08:30:15', B: 1 }] })
    const ws = await exported()
    expect(ws['!cols']![0].width! * 7).toBeGreaterThan(110)
    expect(ws['!cols']![1].width! * 7).toBeCloseTo(80, 0)
  })

  it('欄寬照畫面上的字型量', async () => {
    vi.stubGlobal('CanvasRenderingContext2D', class {})
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ font: '', measureText: () => ({ width: 20 }) } as never)
    await show({ modelValue: [{ A: '0123456789' }] })
    expect((await exported())['!cols']![0].width! * 7).toBeCloseTo(213, 0)
  })

  it('沒有在算公式的：照打的字', async () => {
    await show({ enableFormula: false, modelValue: [{ A: '=1+1' }] })
    expect((await exported()).A1).toMatchObject({ t: 's', v: '=1+1' })
  })
})
