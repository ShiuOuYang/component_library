import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptChartFrame from '@/components/library/charts/ChptChartFrame.vue'
import { describeColumns, matrixHtml, sortRows, tableMatrix } from '@/components/library/charts/utils/dataTable'
import { overlayHost } from '@/components/library/shared/overlayTarget'
import { fakeFullscreen } from '../shared/fakeFullscreen'
import { stubCanvas } from './exportLayout'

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

describe('ChptChartFrame 放大檢視：看板全螢幕時', () => {
  let full: ReturnType<typeof fakeFullscreen>
  beforeEach(() => {
    full = fakeFullscreen()
    document.body.innerHTML = '<main id="page"><section id="board"><div id="card" style="z-index: 70"></div></section></main>'
  })
  afterEach(() => full.restore())
  const mountIn = (at: string, props: Record<string, unknown> = {}) => {
    wrapper = mount(ChptChartFrame, { props: { expandable: true, ...props }, slots: { default: () => h('button', { type: 'button', class: 'dot' }) }, attachTo: at })
    return wrapper
  }
  /** 放大的面板外面那一層 */
  const layer = () => $('[role="dialog"]')!.parentElement!
  const board = () => $('#board')!

  it('放在看板裡、在其他浮層的前面：蓋住看板，之後打開的對話框仍然在上面', async () => {
    const w = mountIn('#card')
    full.enter(board())
    const host = overlayHost()!
    host.append(document.createElement('i')) // 早就打開的訊息
    await w.find('[data-toggle-expand]').trigger('click')
    await settle()
    expect(board().contains(host)).toBe(true)
    expect(host.firstElementChild).toBe(layer())
    expect($('[role="dialog"]')!.style.zIndex).toBe('70')
    $('[data-toggle-expand]')!.click()
    await settle()
    expect($('[role="dialog"]')).toBeNull()
    expect(document.activeElement).toBe($('[data-toggle-expand]'))
  })

  it('放大之後才進出全螢幕：同一個面板跟著搬，焦點留著', async () => {
    mountIn('#card', { expanded: true })
    await settle()
    const panel = $('[role="dialog"]')
    $('.dot')!.focus()
    expect($('#page')!.nextElementSibling).toBe(layer())
    full.enter(board())
    await settle()
    expect(board().contains(panel)).toBe(true)
    expect(document.activeElement).toBe($('.dot'))
    full.leave()
    await settle()
    expect($('#page')!.nextElementSibling).toBe(layer())
    expect($('[role="dialog"]')).toBe(panel)
    expect(document.activeElement).toBe($('.dot'))
    expect(board().querySelector('[data-overlay-host]')).toBeNull()
  })

  it('全螢幕的就是外框自己：放在外框裡', async () => {
    mountIn('#card', { expanded: true })
    await settle()
    const frame = $('.chpt-chart-frame')!
    full.enter(frame)
    await settle()
    expect(frame.contains($('[role="dialog"]'))).toBe(true)
  })

  it('外框在看板的對話框裡：放在那個對話框的後面', async () => {
    full.enter(board())
    mountIn('#card')
    const host = board().lastElementChild!
    const dialog = document.createElement('div')
    host.append(dialog)
    wrapper!.unmount()
    await mountIn(dialog as never).find('[data-toggle-expand]').trigger('click')
    await settle()
    expect(dialog.nextElementSibling).toBe(layer())
  })

  it('放大的圖表自己全螢幕：面板不動，全螢幕才不會被瀏覽器結束', async () => {
    mountIn('#card', { expanded: true })
    await settle()
    const box = layer()
    const moved = vi.spyOn(Element.prototype, 'after')
    full.enter($('.dot')!)
    await settle()
    expect($('#page')!.nextElementSibling).toBe(box)
    expect(moved).not.toHaveBeenCalled()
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

describe('ChptChartFrame 匯出圖片', () => {
  it('工具列與更新時間不占位置（說明文字才用得到整個寬度），畫完還原，焦點留在按鈕上', async () => {
    const w = mountFrame({ exportable: true, description: '單位：件', updatedAt: Date.now() })
    const trigger = w.find('button[aria-haspopup]').element as HTMLElement
    const aside = () => [...w.element.querySelectorAll<HTMLElement>('header [data-export-ignore]')].map((node) => node.style.position)
    const drawing: string[][] = []
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this === w.element) drawing.push(aside())
      return { x: 0, y: 0, left: 0, top: 0, right: 200, bottom: 100, width: 200, height: 100 } as DOMRect
    })
    trigger.focus()
    await (w.vm as unknown as { exportAs: (f: string) => Promise<Blob> }).exportAs('svg')
    expect(drawing[0]).toEqual(['absolute', 'absolute'])
    expect(aside()).toEqual(['', ''])
    expect(document.activeElement).toBe(trigger)
  })

  it('要捲才看得到的攤開來畫，攤開後不畫「旁邊還有」的陰影；攤不開的照舊。畫完全部還原', async () => {
    const box = (name: string, width: string) => h('div', { class: `chart-scroller ${name}`, style: `background-image: linear-gradient(red, blue); overflow-x: auto; ${width}` }, [h('svg')])
    const w = mountFrame({}, { default: () => [box('wide', ''), box('stuck', 'width: 300px')] })
    const [wide, stuck] = ['.wide', '.stuck'].map((sel) => w.get<HTMLElement>(sel).element)
    // 內容 1000 寬：第一個框跟外框一樣寬，第二個固定 300
    const widthOf = (el: Element) => (el === stuck ? 300 : parseFloat((w.element as HTMLElement).style.width) || 400)
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) { return widthOf(this) })
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) { return widthOf(this) })
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) { return this === wide || this === stuck ? Math.max(1000, widthOf(this)) : widthOf(this) })
    const drawing: [number, string][][] = []
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this === w.element) drawing.push([wide, stuck].map((el) => [el.clientWidth, el.style.backgroundImage]))
      return new DOMRect(0, 0, 200, 100)
    })
    const before = w.html()
    await (w.vm as unknown as { exportAs: (f: string) => Promise<Blob> }).exportAs('svg')
    const [[width, shadow], other] = drawing[0]
    expect(width).toBeGreaterThanOrEqual(1000)
    expect(shadow).toBe('none')
    expect(other).toEqual([300, 'linear-gradient(red, blue)'])
    expect(w.html()).toBe(before)
  })

  it('匯出期間按鈕寫「匯出中…」、不停用（停用會丟掉焦點），選項先不能選；匯出完恢復', async () => {
    stubCanvas()
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((done) => done(new Blob(['png'])))
    URL.createObjectURL = () => 'blob:x'
    URL.revokeObjectURL = () => {}
    // 圖片什麼時候畫好由測試決定
    let drawn = () => {}
    vi.stubGlobal('Image', class {
      set onload(done: () => void) { drawn = done }
    })
    const w = mountFrame({ exportable: true, autoDownload: false, csvData: rows })
    const trigger = w.find('button[aria-haspopup]')
    await (await openMenu(w))[0].trigger('click')
    expect(trigger.text()).toContain('匯出中…')
    expect(trigger.attributes('disabled')).toBeUndefined()
    expect(document.activeElement).toBe(trigger.element)
    expect((await openMenu(w)).map((item) => item.attributes('aria-disabled'))).toEqual(['true', 'true', 'true'])
    drawn()
    await vi.waitFor(() => expect(w.emitted('export')).toHaveLength(1))
    await settle()
    expect(trigger.text()).toContain('匯出')
    expect(trigger.text()).not.toContain('匯出中')
    expect(w.findAll('[role="menuitem"]').map((item) => item.attributes('aria-disabled'))).toEqual([undefined, undefined, undefined])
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
    const [tiny] = describeColumns([{ v: 0.000012 }, { v: 0.00003 }], undefined, 'zh-TW')
    expect(tiny.text({ v: 0.000012 }), '很小的數不會變成 0.0000').toBe('0.000012')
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
