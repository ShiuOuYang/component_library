import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'

vi.mock('@/components/library/shared/download', () => ({ downloadBlob: vi.fn() }))
import { downloadBlob } from '@/components/library/shared/download'
import ChptExportMenu from '@/components/library/ui/ChptExportMenu.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { ExportFetchContext } from '@/components/library/shared/exportData'

interface Row {
  no: string
  qty: number
}
const page: Row[] = [
  { no: 'WO-1', qty: 10 },
  { no: 'WO-2', qty: 20 },
]
const columns = [
  { key: 'no', title: '工單' },
  { key: 'qty', title: '數量' },
]

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptExportMenu, { attachTo: document.body, props: { columns, rows: page, filename: 'orders', timestamp: false, ...props } })
  mounted.push(w)
  return w
}
async function openPanel(w: VueWrapper) {
  await w.find('[data-export-trigger]').trigger('click')
  await nextTick()
}
const scopes = (w: VueWrapper) => w.findAll<HTMLInputElement>('[data-export-scope]')
const live = (w: VueWrapper) => w.find('[data-export-live]').text()

describe('ChptExportMenu', () => {
  it('打開後列出格式與範圍；預設 Excel、目前頁；觸發鈕帶 aria-expanded', async () => {
    const w = mountIt({ allRows: [...page, { no: 'WO-3', qty: 30 }], selected: [] })
    const trigger = w.find('[data-export-trigger]')
    expect(trigger.attributes('aria-haspopup')).toBe('dialog')
    await openPanel(w)
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(w.find('[role="dialog"]').text()).toContain('匯出資料')
    const fmts = w.findAll<HTMLInputElement>('[data-export-format]')
    expect(fmts.map((f) => f.element.value)).toEqual(['xlsx', 'csv'])
    expect(fmts[0].element.checked).toBe(true)
    expect(w.text()).toContain('目前頁（2 筆）')
    expect(w.text()).toContain('全部資料（3 筆）')
    expect(w.text()).toContain('已選取（0 筆）')
    expect(scopes(w).map((s) => [s.element.value, s.element.checked, s.element.disabled])).toEqual([
      ['page', true, false],
      ['all', false, false],
      ['selected', false, true],
    ])
  })

  it('有選取時預設匯出選取的；沒給 allRows / fetchAll 就沒有「全部」', async () => {
    const w = mountIt({ selected: [page[1]] })
    await openPanel(w)
    expect(scopes(w).map((s) => s.element.value)).toEqual(['page', 'selected'])
    expect(scopes(w)[1].element.checked).toBe(true)
  })

  it('匯出 CSV：下載 orders.csv、送 exported、關閉面板並把焦點還給按鈕、報讀', async () => {
    vi.mocked(downloadBlob).mockClear()
    const w = mountIt()
    await openPanel(w)
    await w.findAll<HTMLInputElement>('[data-export-format]')[1].setValue(true)
    ;(w.find('[data-export-submit]').element as HTMLElement).focus()
    await w.find('[data-export-form]').trigger('submit')
    await flushPromises()
    await nextTick()
    expect(downloadBlob).toHaveBeenCalledTimes(1)
    expect(vi.mocked(downloadBlob).mock.calls[0][1]).toBe('orders.csv')
    expect(w.emitted('exported')![0][0]).toEqual({ format: 'csv', scope: 'page', count: 2 })
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    expect(document.activeElement).toBe(w.find('[data-export-trigger]').element)
    expect(live(w)).toBe('已匯出 2 筆')
  })

  it('檔名：預設加上時間；可以用函式依格式與範圍決定', async () => {
    vi.mocked(downloadBlob).mockClear()
    const stamped = mountIt({ timestamp: true })
    await (stamped.vm as unknown as { run: (f: string, s: string) => Promise<boolean> }).run('csv', 'page')
    expect(vi.mocked(downloadBlob).mock.calls[0][1]).toMatch(/^orders-\d{8}-\d{4}\.csv$/)
    const fn = mountIt({ filename: ({ format, scope }: { format: string; scope: string }) => `wo-${scope}-${format}` })
    await (fn.vm as unknown as { run: (f: string, s: string) => Promise<boolean> }).run('csv', 'page')
    expect(vi.mocked(downloadBlob).mock.calls[1][1]).toBe('wo-page-csv.csv')
  })

  it('fetchAll：顯示進度、可取消（abort signal、不下載、報讀）', async () => {
    vi.mocked(downloadBlob).mockClear()
    let ctx: ExportFetchContext | null = null
    let resolve: (rows: Row[]) => void = () => {}
    const fetchAll = vi.fn((c: ExportFetchContext) => {
      ctx = c
      return new Promise<Row[]>((r) => (resolve = r))
    })
    const w = mountIt({ fetchAll, total: 200 })
    await openPanel(w)
    await scopes(w)[1].setValue(true)
    ;(w.find('[data-export-submit]').element as HTMLElement).focus()
    await w.find('[data-export-form]').trigger('submit')
    await nextTick()
    await nextTick()
    expect(w.find('[data-export-trigger]').text()).toContain('匯出中…')
    expect(scopes(w)[0].element.closest('fieldset')!.disabled).toBe(true)
    ctx!.onProgress(50, 200)
    await nextTick()
    expect(w.find('[role="progressbar"]').attributes('aria-valuenow')).toBe('25')
    expect(w.find('[data-export-progress]').text()).toContain('已載入 50 / 200 筆')
    // 焦點跟著移到「取消」
    expect(document.activeElement).toBe(w.find('[data-export-cancel]').element)
    await w.find('[data-export-cancel]').trigger('click')
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(w.find('[data-export-submit]').element)
    expect(ctx!.signal.aborted).toBe(true)
    expect(w.emitted('cancel')).toHaveLength(1)
    expect(live(w)).toBe('已取消匯出')
    resolve([...page])
    await flushPromises()
    expect(downloadBlob).not.toHaveBeenCalled()
    expect(w.emitted('exported')).toBeUndefined()
    expect(w.find('[data-export-submit]').exists()).toBe(true)
  })

  it('失敗：面板內顯示原因（role=alert）並送 error；全部為空時提示沒有資料', async () => {
    const w = mountIt({ fetchAll: () => Promise.reject(new Error('timeout')) })
    await openPanel(w)
    await scopes(w)[1].setValue(true)
    await w.find('[data-export-form]').trigger('submit')
    await flushPromises()
    expect(w.find('[data-export-error]').attributes('role')).toBe('alert')
    expect(w.find('[data-export-error]').text()).toBe('匯出失敗：timeout')
    expect(w.emitted('error')).toHaveLength(1)
    const empty = mountIt({ fetchAll: () => Promise.resolve([]) })
    await openPanel(empty)
    await scopes(empty)[1].setValue(true)
    await empty.find('[data-export-form]').trigger('submit')
    await flushPromises()
    expect(empty.find('[data-export-error]').text()).toBe('沒有資料可以匯出')
  })

  it('自訂格式：拿到資料列與 context', async () => {
    const run = vi.fn()
    const w = mountIt({ formats: ['csv', { value: 'print', label: '列印', icon: 'print', run }] })
    await openPanel(w)
    await w.findAll<HTMLInputElement>('[data-export-format]')[1].setValue(true)
    await w.find('[data-export-form]').trigger('submit')
    await flushPromises()
    expect(run).toHaveBeenCalledTimes(1)
    const [rows, ctx] = run.mock.calls[0]
    expect(rows).toEqual(page)
    expect(ctx.scope).toBe('page')
    expect(ctx.filename).toBe('orders')
    expect(ctx.columns).toEqual(columns)
  })

  it('只有一種格式時不顯示格式選項；英文語系', async () => {
    const w = mount(ChptConfigProvider, {
      attachTo: document.body,
      props: { locale: enUS },
      slots: { default: () => h(ChptExportMenu, { columns, rows: page, formats: ['csv'], selected: [page[0]] }) },
    })
    mounted.push(w)
    expect(w.find('[data-export-trigger]').text()).toContain('Export')
    await w.find('[data-export-trigger]').trigger('click')
    await nextTick()
    expect(w.findAll('[data-export-format]')).toHaveLength(0)
    expect(w.text()).toContain('Current page (2)')
    expect(w.text()).toContain('Selected (1)')
  })
})
