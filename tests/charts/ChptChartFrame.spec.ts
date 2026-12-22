import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptChartFrame from '@/components/library/charts/ChptChartFrame.vue'
import TimeSeriesChart from '@/components/library/charts/TimeSeriesChart.vue'
import { describeColumns, matrixHtml, sortRows, tableMatrix } from '@/components/library/charts/utils/dataTable'

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const rows = [
  { reason: '空焊', count: 120, rate: 1.2, at: new Date(2026, 10, 3) },
  { reason: '偏移', count: 1450, rate: 0.55, at: new Date(2026, 10, 1) },
  { reason: '缺件', count: null, rate: 2, at: null },
]
const columns = [{ key: 'reason', title: '不良原因' }, { key: 'count', title: '數量' }, { key: 'rate', title: '比例' }]

const chartKeydown = vi.fn()
function mountFrame(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  wrapper = mount(ChptChartFrame, {
    props: { title: '不良原因', height: '18rem', ...props },
    slots: { default: ({ expanded }: { expanded: boolean }) => h('svg', { class: 'the-chart', tabindex: 0, 'data-big': String(expanded), onKeydown: chartKeydown }), ...slots },
    attachTo: document.body,
  })
  return wrapper
}
const $ = <T extends HTMLElement = HTMLElement>(sel: string) => document.querySelector(sel) as T | null
const key = (el: Element, k: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
const settle = async () => {
  await nextTick()
  await nextTick()
}
const tableText = () => [...document.querySelectorAll('[data-chart-table] tbody tr')].map((tr) => [...tr.children].map((c) => c.textContent))
const openMenu = async (w: VueWrapper) => {
  await w.find('button[aria-haspopup]').trigger('click')
  return w.findAll('[role="menuitem"]')
}

describe('ChptChartFrame 放大檢視', () => {
  beforeEach(() => chartKeydown.mockReset())

  it('沒開 expandable 時沒有放大鈕，內容留在外框裡', () => {
    const w = mountFrame()
    expect(w.find('[data-toggle-expand]').exists()).toBe(false)
    expect($('.chpt-chart-frame')!.contains($('.the-chart'))).toBe(true)
  })

  it('放大：同一張圖搬到最上層（不重新掛載），焦點在收合鈕、背景不捲動、原位留著高度', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(320)
    const w = mountFrame({ expandable: true })
    const chart = $('.the-chart')
    const toggle = $<HTMLButtonElement>('[data-toggle-expand]')!
    expect(toggle.getAttribute('aria-label')).toBe('放大檢視')
    toggle.focus()
    toggle.click()
    await settle()
    expect(w.emitted('update:expanded')).toEqual([[true]])
    const panel = $('[role="dialog"]')!
    expect(panel.getAttribute('aria-modal')).toBe('true')
    expect(document.getElementById(panel.getAttribute('aria-labelledby')!)!.textContent).toBe('不良原因')
    expect($('.the-chart')).toBe(chart)
    expect(panel.contains(chart)).toBe(true)
    expect(chart!.getAttribute('data-big')).toBe('true')
    expect($('.chpt-chart-frame')!.contains(chart)).toBe(false)
    expect($('.chpt-chart-frame')!.style.minHeight).toBe('320px')
    expect($('.chpt-chart-frame-body')!.style.height).toBe('')
    expect(document.activeElement).toBe(toggle)
    expect(toggle.getAttribute('aria-label')).toBe('結束放大檢視')
    expect(document.body.style.overflow).toBe('hidden')

    toggle.click()
    await settle()
    expect(w.emitted('update:expanded')).toEqual([[true], [false]])
    expect($('[role="dialog"]')).toBeNull()
    expect($('.the-chart')).toBe(chart)
    expect($('.chpt-chart-frame')!.contains(chart)).toBe(true)
    expect($('.chpt-chart-frame')!.style.minHeight).toBe('')
    expect($('.chpt-chart-frame-body')!.style.height).toBe('18rem')
    expect(document.activeElement).toBe(toggle)
    expect(document.body.style.overflow).toBe('')
  })

  it('Esc：先給圖表用（清選取），沒有人用掉才收合', async () => {
    const w = mountFrame({ expandable: true })
    ;(w.vm as unknown as { setExpanded: (v: boolean) => void }).setExpanded(true)
    await settle()
    const chart = $('.the-chart')!
    chart.focus()
    chartKeydown.mockImplementationOnce((e: KeyboardEvent) => e.preventDefault())
    key(chart, 'Escape')
    await settle()
    expect($('[role="dialog"]')).not.toBeNull()
    key(chart, 'Escape')
    await settle()
    expect($('[role="dialog"]')).toBeNull()
    expect(chartKeydown).toHaveBeenCalledTimes(2)
    // 沒放大時的 Esc 不歸外框管
    const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    chart.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(false)
  })

  it('Esc：焦點不在裡面（掉到 body）時也能收合；開著的選單先關', async () => {
    const w = mountFrame({ expandable: true, exportable: true, expanded: true })
    await settle()
    expect($('[role="dialog"]')).not.toBeNull()
    $<HTMLButtonElement>('button[aria-haspopup]')!.click()
    await settle()
    const item = $('[role="menuitem"]')!
    item.focus()
    key(item, 'Escape')
    await settle()
    expect($('[role="menu"]')).toBeNull()
    expect($('[role="dialog"]')).not.toBeNull()
    ;(document.activeElement as HTMLElement).blur()
    key(document.body, 'Escape')
    await settle()
    expect($('[role="dialog"]')).toBeNull()
    expect(w.emitted('update:expanded')).toEqual([[false]])
  })

  it('從外面打開（v-model:expanded）：收合後焦點回到外面的按鈕', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    const w = mountFrame({ expandable: true })
    outside.focus()
    await w.setProps({ expanded: true })
    await settle()
    expect(document.activeElement).toBe($('[data-toggle-expand]'))
    await w.setProps({ expanded: false })
    await settle()
    expect(document.activeElement).toBe(outside)
    expect(w.emitted('update:expanded')).toBeUndefined()
  })

  it('放在自己那一層的正後面：先掛載的對話框打開時仍然在上面；z-index 至少跟自己那層一樣', async () => {
    const page = document.createElement('div')
    page.style.zIndex = '80'
    const dialog = document.createElement('div') // 頁面上比外框早掛載的對話框
    document.body.append(page, dialog)
    wrapper = mount(ChptChartFrame, { props: { expandable: true, expanded: true }, slots: { default: 'x' }, attachTo: page })
    await settle()
    const panel = $('[role="dialog"]')!
    expect(page.nextElementSibling).toBe(panel.parentElement)
    expect(panel.parentElement!.nextElementSibling).toBe(dialog)
    expect(panel.style.zIndex).toBe('80')
    expect(panel.getAttribute('aria-label')).toBe('放大檢視')
    wrapper.unmount()
    wrapper = null
    await settle()
    expect(page.nextElementSibling).toBe(dialog)
    expect(document.body.style.overflow).toBe('')
  })
})

describe('ChptChartFrame 圖表高度', () => {
  /** 假的 ResizeObserver：observe 時記下來，由測試決定量到什麼 */
  const observers = new Map<Element, ResizeObserverCallback>()
  const measure = async (el: Element, height: number) => {
    observers.get(el)?.([{ target: el, contentRect: { width: 600, height } } as unknown as ResizeObserverEntry], {} as ResizeObserver)
    await settle()
  }
  beforeEach(() => {
    observers.clear()
    vi.stubGlobal('ResizeObserver', class {
      private el: Element | null = null
      constructor(private cb: ResizeObserverCallback) {}
      observe(el: Element) { this.el = el; observers.set(el, this.cb) }
      disconnect() { if (this.el) observers.delete(this.el) }
      unobserve() {}
    })
  })
  const series = [{ name: 'A', data: [{ x: new Date(2026, 0, 1), y: 1 }, { x: new Date(2026, 0, 2), y: 2 }] }]
  function mountChart(chart: Record<string, unknown>, frame: Record<string, unknown> = {}) {
    wrapper = mount(ChptChartFrame, {
      props: { title: '產出', height: '18rem', expandable: true, ...frame },
      slots: { default: () => h(TimeSeriesChart, { series, autoResize: true, ...chart }) },
      attachTo: document.body,
    })
    const root = $('.time-series-chart')!
    const svgHeight = () => Number(root.querySelector('svg')!.getAttribute('height'))
    // 圖例等其他列固定 40px
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (this: HTMLElement) {
      return this === root ? svgHeight() + 40 : 0
    })
    return { w: wrapper, root, svgHeight, body: $('.chpt-chart-frame-body')! }
  }

  it('外框給了 height、圖表沒指定時：圖表配合外框，扣掉圖例那幾列', async () => {
    const { root, svgHeight, body } = mountChart({})
    await settle()
    const before = svgHeight()
    await measure(body, 260)
    expect(svgHeight()).toBe(before) // 還不知道其他列多高
    await measure(root, 0)
    expect(svgHeight()).toBe(220)
    await measure(root, 0)
    expect(svgHeight()).toBe(220) // 再量一次不會越變越大
    await measure(body, 100)
    expect(svgHeight()).toBe(120) // 太矮就看不清楚了
  })

  it('圖表自己指定 height：平常照指定的，放大時才撐滿，收合後還原', async () => {
    const { w, root, svgHeight, body } = mountChart({ height: 200 })
    await settle()
    await measure(body, 260)
    await measure(root, 0)
    expect(svgHeight()).toBe(200)
    const api = w.vm as unknown as { setExpanded: (v: boolean) => void }
    api.setExpanded(true)
    await settle()
    await measure(body, 900)
    await measure(root, 0)
    expect(svgHeight()).toBe(860)
    api.setExpanded(false)
    await settle()
    expect(svgHeight()).toBe(200)
  })

  it('外框沒有 height、圖表沒開 autoResize，或不在外框裡：都是原本的高度', async () => {
    const a = mountChart({}, { height: undefined })
    await settle()
    expect(observers.has(a.body)).toBe(false)
    wrapper!.unmount()
    const b = mountChart({ autoResize: false })
    await settle()
    const before = b.svgHeight()
    await measure(b.body, 260)
    await measure(b.root, 0)
    expect(b.svgHeight()).toBe(before)
  })
})

describe('ChptChartFrame 資料表', () => {
  it('切換成資料表：圖表只是藏起來；數字靠右、小數對齊，沒有值寫 —', async () => {
    const w = mountFrame({ viewSwitchable: true, csvData: rows, csvColumns: columns })
    const chart = $('.the-chart')
    const toggle = w.find('[data-toggle-table]')
    expect(toggle.attributes()).toMatchObject({ 'aria-pressed': 'false', 'aria-label': '資料表' })
    await toggle.trigger('click')
    expect(w.emitted('update:view')).toEqual([['table']])
    expect(toggle.attributes('aria-pressed')).toBe('true')
    expect($('.the-chart')).toBe(chart)
    expect(chart!.parentElement!.classList.contains('invisible')).toBe(true)
    expect(tableText()).toEqual([['空焊', '120', '1.20'], ['偏移', '1,450', '0.55'], ['缺件', '—', '2.00']])
    const region = w.find('[data-chart-table] [role="region"]')
    expect(region.attributes()).toMatchObject({ tabindex: '0', 'aria-label': '不良原因：資料表' })
    expect(w.find('tbody th').attributes('scope')).toBe('row')
    await w.setProps({ view: 'table' })
    await w.setProps({ view: 'chart' })
    expect($('[data-chart-table]')).toBeNull()
    expect(chart!.parentElement!.classList.contains('invisible')).toBe(false)
  })

  it('點標題排序：數字先由大到小、文字先照順序，第三次還原；沒有值的都在最後', async () => {
    const w = mountFrame({ viewSwitchable: true, view: 'table', csvData: rows, csvColumns: columns })
    const names = () => tableText().map((r) => r[0])
    const th = (k: string) => w.find(`th:has([data-sort-col="${k}"])`)
    const click = (k: string) => w.find(`[data-sort-col="${k}"]`).trigger('click')
    await click('count')
    expect(names()).toEqual(['偏移', '空焊', '缺件'])
    expect(th('count').attributes('aria-sort')).toBe('descending')
    await click('count')
    expect(names()).toEqual(['空焊', '偏移', '缺件'])
    expect(th('count').attributes('aria-sort')).toBe('ascending')
    await click('count')
    expect(names()).toEqual(['空焊', '偏移', '缺件'])
    expect(th('count').attributes('aria-sort')).toBeUndefined()
    await click('reason')
    expect(th('reason').attributes('aria-sort')).toBe('ascending')
  })

  it('沒有 csvData 就沒有切換鈕；錯誤、沒有資料時不能切換', async () => {
    const w = mountFrame({ viewSwitchable: true, view: 'table' })
    expect(w.find('[data-toggle-table]').exists()).toBe(false)
    expect(w.find('.the-chart').exists()).toBe(true)
    await w.setProps({ csvData: rows, error: '逾時' })
    expect(w.find('[data-toggle-table]').attributes('disabled')).toBeDefined()
    expect($('[data-chart-table]')).toBeNull()
    await w.setProps({ error: false })
    expect($('[data-chart-table]')).not.toBeNull()
  })

  it('資料很多時只畫前 500 列，寫出總筆數', () => {
    const w = mountFrame({ viewSwitchable: true, view: 'table', csvData: Array.from({ length: 1200 }, (_, i) => ({ i })) })
    expect(w.findAll('tbody tr')).toHaveLength(500)
    expect(w.find('[data-row-cap]').text()).toBe('只列出前 500 筆，共 1,200 筆')
  })

  it('看資料表時匯出圖片：還是圖表，不是表格；匯出後畫面不變。CSV 照目前的排序', async () => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 100, width: 200, height: 100 } as DOMRect)
    const w = mountFrame({ viewSwitchable: true, view: 'table', csvData: rows, csvColumns: columns, updatedAt: Date.now() }, {
      default: () => h('svg', { class: 'the-chart' }, [h('text', '這是圖')]),
    })
    const chart = $('.the-chart')!.parentElement!
    chart.classList.remove('invisible') // jsdom 沒有 Tailwind：用行內樣式代替 .invisible
    const vm = w.vm as unknown as { exportAs: (f: string) => Promise<Blob> }
    const svg = await (await vm.exportAs('svg')).text()
    expect(svg).toContain('這是圖')
    expect(svg).not.toContain('偏移')
    expect(svg).not.toContain('更新')
    expect(chart.style.visibility).toBe('')
    expect($('[data-chart-table]')!.style.display).toBe('')
    await w.find('[data-sort-col="count"]').trigger('click')
    const csv = await (await vm.exportAs('csv')).text()
    expect(csv.replace('\ufeff', '').split('\r\n')).toEqual(['不良原因,數量,比例', '偏移,1450,0.55', '空焊,120,1.2', '缺件,,2'])
  })
})

describe('ChptChartFrame 複製', () => {
  const write = vi.fn((..._args: unknown[]) => Promise.resolve())
  const supportImages = () => {
    write.mockClear()
    vi.stubGlobal('ClipboardItem', class { constructor(public data: Record<string, Blob | Promise<Blob>>) {} })
    vi.stubGlobal('navigator', { ...navigator, clipboard: { write, writeText: vi.fn(() => Promise.resolve()) } })
  }

  it('瀏覽器不支援複製圖片時只有資料；只開 copyable 時按鈕叫「複製」', async () => {
    vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText: vi.fn(() => Promise.resolve()) } })
    const w = mountFrame({ copyable: true, csvData: rows })
    expect(w.find('button[aria-haspopup]').text()).toContain('複製')
    expect((await openMenu(w)).map((m) => m.text())).toEqual(['content_copy複製資料'])
  })

  it('複製資料：TSV 與 HTML 表格都放進剪貼簿，按鈕寫「已複製」兩秒', async () => {
    vi.useFakeTimers()
    supportImages()
    const w = mountFrame({ exportable: true, copyable: true, csvData: rows, csvColumns: columns })
    const items = await openMenu(w)
    expect(items.map((m) => m.text().replace(/^[a-z_]+/, ''))).toEqual(['下載 PNG 圖片', '下載 SVG 向量圖', '下載 CSV 資料', '複製圖片', '複製資料'])
    await items[4].trigger('click')
    await vi.advanceTimersByTimeAsync(0)
    const [[item]] = write.mock.calls[0] as unknown as [[{ data: Record<string, Blob> }]]
    expect(await item.data['text/plain'].text()).toBe('不良原因\t數量\t比例\r\n空焊\t120\t1.2\r\n偏移\t1450\t0.55\r\n缺件\t\t2\r\n')
    expect(await item.data['text/html'].text()).toContain('<tr><td>空焊</td><td>120</td><td>1.2</td></tr>')
    expect(w.emitted('copy')).toEqual([[{ type: 'data', ok: true }]])
    const trigger = w.find('button[aria-haspopup]')
    expect(trigger.text()).toContain('已複製')
    expect(w.find('[aria-live="polite"].sr-only').text()).toBe('已複製')
    await vi.advanceTimersByTimeAsync(2000)
    expect(trigger.text()).toContain('匯出')
  })

  it('複製圖片：點擊當下就呼叫 write（Safari 的規定），圖片用 Promise 給；失敗時寫「複製失敗」', async () => {
    supportImages()
    vi.stubGlobal('Image', class {
      onerror: (() => void) | null = null
      set src(_: string) { queueMicrotask(() => this.onerror?.()) }
    })
    Object.assign(URL, { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} })
    write.mockImplementationOnce(async (...args: unknown[]) => { await (args[0] as [{ data: Record<string, Promise<Blob>> }])[0].data['image/png'] })
    const w = mountFrame({ copyable: true })
    const done = (w.vm as unknown as { copy: (t: string) => Promise<boolean> }).copy('image')
    expect(write).toHaveBeenCalledTimes(1)
    expect(await done).toBe(false)
    await nextTick()
    expect(w.emitted('copy')).toEqual([[{ type: 'image', ok: false }]])
    expect(w.find('button[aria-haspopup]').text()).toContain('複製失敗')
  })
})

describe('ChptChartFrame 工具列', () => {
  it('更新時間：只給 updatedAt 也有標頭；過時時提醒', async () => {
    const w = mountFrame({ title: '', updatedAt: Date.now() - 5 * 60_000 })
    expect(w.find('[data-freshness]').text()).toContain('5 分鐘前更新')
    await w.setProps({ staleAfter: 3 })
    expect(w.find('[data-stale]').text()).toContain('資料可能過時')
  })

  it('actions 插槽拿得到目前的狀態', async () => {
    const w = mountFrame({ viewSwitchable: true, csvData: rows, expandable: true }, {
      actions: ({ expanded, view }: { expanded: boolean; view: string }) => h('i', { class: 'state' }, `${expanded} ${view}`),
    })
    expect(w.find('.state').text()).toBe('false chart')
    await w.find('[data-toggle-table]').trigger('click')
    await w.find('[data-toggle-expand]').trigger('click')
    await settle()
    expect($('.state')!.textContent).toBe('true table')
  })
})

describe('dataTable', () => {
  it('describeColumns：年份不加千分位；日期欄都在午夜時只寫日期；format 優先', () => {
    const data = [{ y: 2025, n: 1234.5, d: new Date(2026, 0, 5), ok: true }, { y: 2026, n: 0.1 + 0.2, d: null, ok: false }]
    const cols = describeColumns(data, undefined, 'zh-TW')
    expect(cols.map((c) => [c.key, c.numeric, c.text(data[0]), c.text(data[1])])).toEqual([
      ['y', true, '2025', '2026'],
      ['n', true, '1,234.5', '0.3'],
      ['d', false, '2026年1月5日', '—'],
      ['ok', false, 'true', 'false'],
    ])
    const [c] = describeColumns(data, [{ key: 'n', title: 'N', format: (v, row) => `${v}/${row.y}` }], 'zh-TW')
    expect(c.text(data[0])).toBe('1234.5/2025')
    expect(describeColumns([], undefined, 'zh-TW')).toEqual([])
  })

  it('sortRows：不改原陣列；同分維持順序；文字裡的數字照大小', () => {
    const data = [{ k: 'L10', v: 1 }, { k: 'L2', v: 1 }, { k: '', v: Number.NaN }]
    expect(sortRows(data, { key: 'k', dir: 'asc' }, 'zh-TW').map((d) => d.k)).toEqual(['L2', 'L10', ''])
    expect(sortRows(data, { key: 'k', dir: 'desc' }, 'zh-TW').map((d) => d.k)).toEqual(['L10', 'L2', ''])
    expect(sortRows(data, { key: 'v', dir: 'desc' }, 'zh-TW').map((d) => d.k)).toEqual(['L10', 'L2', ''])
    expect(data[0].k).toBe('L10')
  })

  it('tableMatrix / matrixHtml：保留原始值、跳脫 HTML', () => {
    const m = tableMatrix([{ a: '<b>', n: 1.5 }, { a: null, n: undefined }], [{ key: 'a', title: 'A&B' }, { key: 'n' }])
    expect(m).toEqual([['A&B', 'n'], ['<b>', 1.5], ['', '']])
    expect(matrixHtml(m)).toBe('<table><tr><th>A&amp;B</th><th>n</th></tr><tr><td>&lt;b&gt;</td><td>1.5</td></tr><tr><td></td><td></td></tr></table>')
  })
})
