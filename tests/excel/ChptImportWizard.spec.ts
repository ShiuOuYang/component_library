import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import * as XLSX from 'xlsx'
import ChptImportWizard from '@/components/library/excel/ChptImportWizard.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { ImportField } from '@/components/library/shared/importWizard'

const fields: ImportField[] = [
  { key: 'no', label: '工單號', required: true, unique: true, example: 'WO-001' },
  { key: 'qty', label: '數量', type: 'integer', required: true },
  { key: 'due', label: '交期', type: 'date' },
]

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

function mountWizard(props: Record<string, unknown> = {}) {
  const w = mount(ChptImportWizard, { props: { fields, ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}

const csv = (text: string, name = 'orders.csv') => new File([text], name, { type: 'text/csv' })

/** 等 FileReader + 動態 import 完成 */
async function settle() {
  for (let i = 0; i < 5; i++) {
    await flushPromises()
    await new Promise((r) => setTimeout(r, 0))
  }
  await nextTick()
}

async function load(w: VueWrapper, file: File) {
  const input = w.find('[data-import-file]').element as HTMLInputElement
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await w.find('[data-import-file]').trigger('change')
  await settle()
}

const stepTitle = (w: VueWrapper) => w.find('[data-import-step-title]').text()

describe('ChptImportWizard', () => {
  it('CSV：自動對應 → 檢查 → 有錯誤時要勾選略過才能匯入 → 發出 import / complete', async () => {
    const w = mountWizard()
    await load(w, csv('工單號,數量,交期,備註\nWO-1,5,2024/1/31,a\nWO-2,x,,b\nWO-1,3,,c\n'))
    expect(stepTitle(w)).toBe('對應欄位')
    expect(document.activeElement).toBe(w.find('[data-import-step-title]').element)
    expect(w.find('[data-import-file-summary]').text()).toBe('orders.csv：3 筆資料')
    const selects = w.findAll('[data-import-map-row] select')
    expect(selects.map((s) => (s.element as HTMLSelectElement).value)).toEqual(['0', '1', '2'])
    expect(w.text()).toContain('這些欄位不會匯入：備註')
    expect(w.text()).toContain('例：WO-1')

    await w.find('[data-import-next]').trigger('click')
    await nextTick()
    expect(stepTitle(w)).toBe('檢查資料')
    expect(w.find('[data-import-summary]').text()).toBe('共 3 筆：1 筆正確、2 筆有問題')
    expect(w.findAll('[data-import-cell-error]').map((e) => e.text())).toEqual(['不是數字', '和第 2 列重複'])
    const submit = w.find('[data-import-submit]')
    expect(submit.attributes('disabled')).toBeDefined()
    await w.find('[data-import-skip]').setValue(true)
    expect(submit.attributes('disabled')).toBeUndefined()
    expect(submit.text()).toContain('匯入 1 筆')
    await submit.trigger('click')
    await settle()
    expect(w.emitted('import')?.[0]).toEqual([[{ no: 'WO-1', qty: 5, due: '2024-01-31' }], { fileName: 'orders.csv', total: 3, skipped: 2 }])
    expect(w.emitted('complete')?.[0]).toEqual([{ fileName: 'orders.csv', imported: 1, skipped: 2 }])
    expect(w.find('[data-import-done]').text()).toContain('已匯入 1 筆')
    expect(w.find('[data-import-done]').text()).toContain('略過 2 筆有問題的資料')
    await w.find('[data-import-again]').trigger('click')
    await nextTick()
    expect(stepTitle(w)).toBe('上傳檔案')
  })

  it('必填欄位沒對應時不能下一步；手動選了就可以', async () => {
    const w = mountWizard()
    await load(w, csv('Order,Amount\nWO-1,5\n'))
    expect(w.find('[data-import-missing]').text()).toBe('必填欄位還沒對應：工單號、數量')
    expect(w.find('[data-import-next]').attributes('disabled')).toBeDefined()
    const [no, qty] = w.findAll('[data-import-map-row] select')
    expect(no.attributes('aria-invalid')).toBe('true')
    await no.setValue('0')
    await qty.setValue('1')
    expect(w.find('[data-import-missing]').exists()).toBe(false)
    expect(w.find('[data-import-next]').attributes('disabled')).toBeUndefined()
  })

  it('檔案錯誤：不支援的格式、太大、超過筆數、空檔案', async () => {
    const w = mountWizard({ maxRows: 1, maxSize: 200 })
    await load(w, new File(['x'], 'a.pdf', { type: 'application/pdf' }))
    expect(w.find('[data-import-error]').text()).toBe('不支援這種檔案，請用 CSV 或 Excel（.xlsx、.xls）')
    await load(w, csv('a'.repeat(300)))
    expect(w.find('[data-import-error]').text()).toBe('檔案太大，上限 0 MB')
    await load(w, csv('工單號,數量\nA,1\nB,2\n'))
    expect(w.find('[data-import-error]').text()).toBe('資料超過 1 筆，請分批匯入')
    await load(w, csv('\n\n'))
    expect(w.find('[data-import-error]').text()).toBe('檔案裡沒有資料')
    expect(stepTitle(w)).toBe('上傳檔案')
  })

  it('submit 失敗顯示錯誤並停在檢查步驟；成功後到完成', async () => {
    const submit = vi.fn().mockRejectedValueOnce(new Error('伺服器忙碌')).mockResolvedValueOnce(undefined)
    const w = mountWizard({ submit })
    await load(w, csv('工單號,數量\nWO-1,5\n'))
    await w.find('[data-import-next]').trigger('click')
    await nextTick()
    await w.find('[data-import-submit]').trigger('click')
    await settle()
    expect(w.find('[data-import-submit-error]').text()).toBe('伺服器忙碌')
    expect(stepTitle(w)).toBe('檢查資料')
    await w.find('[data-import-submit]').trigger('click')
    await settle()
    expect(submit).toHaveBeenCalledTimes(2)
    expect(submit.mock.calls[1][0]).toEqual([{ no: 'WO-1', qty: 5, due: null }])
    expect(w.emitted('import')).toBeUndefined()
    expect(stepTitle(w)).toBe('完成')
  })

  it('Excel：讀第一張工作表（日期儲存格、範圍不從 A1 開始時列號仍對得上），可切換工作表', async () => {
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet([[], ['工單號', '數量', '交期'], ['WO-9', 2, new Date(2024, 4, 6)], ['WO-8', 'x', '']], { cellDates: true })
    ws['!ref'] = 'A2:C4'
    XLSX.utils.book_append_sheet(wb, ws, '工單')
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['工單號', '數量'], ['WO-7', 1]]), '補單')
    const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer
    const w = mountWizard()
    await load(w, new File([buf], 'orders.xlsx'))
    expect(stepTitle(w)).toBe('對應欄位')
    expect(w.find('[data-import-file-summary]').text()).toBe('orders.xlsx：2 筆資料')
    await w.find('[data-import-next]').trigger('click')
    await nextTick()
    const rows = w.findAll('[data-import-row]')
    expect(rows.map((r) => r.find('th').text())).toEqual(['3', '4'])
    expect(rows[0].text()).toContain('2024-05-06')
    expect(w.findAll('[data-import-cell-error]').map((e) => e.text())).toEqual(['不是數字'])

    // 回上一步換工作表
    await w.findAll('button').find((b) => b.text().includes('上一步'))!.trigger('click')
    await nextTick()
    await w.find('[data-import-sheet]').setValue('補單')
    expect(w.find('[data-import-file-summary]').text()).toBe('orders.xlsx：1 筆資料')
  })

  it('下載範本：標題列 + 範例列；英文語系', async () => {
    let blob: Blob | null = null
    URL.createObjectURL = vi.fn((b: Blob | MediaSource) => {
      blob = b as Blob
      return 'blob:x'
    })
    URL.revokeObjectURL = vi.fn()
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptImportWizard, { fields })) }, { attachTo: document.body })
    mounted.push(w)
    expect(w.text()).toContain('Drag a file here, or')
    await w.find('[data-import-template]').trigger('click')
    const bytes = new Uint8Array(await blob!.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]) // BOM：Excel 開啟才不會亂碼
    expect(await blob!.text()).toBe('工單號,數量,交期\r\nWO-001,,')
  })
})
