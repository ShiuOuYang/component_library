import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import * as exportFonts from '@/components/library/charts/utils/exportFonts'
import { csvBlob, elementToSvg, exportChart, svgToPng, toCsv, type ChartExportOptions } from '@/components/library/charts/utils/chartExport'
import ChptChartFrame from '@/components/library/charts/ChptChartFrame.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { parseSvg, placeAll, stubCanvas, stubPresentationAttributes, stubTextLayout } from './exportLayout'

describe('toCsv / csvBlob', () => {
  it('依 columns 的順序與標題；含逗號、引號、換行的值加引號', () => {
    const csv = toCsv(
      [{ name: '錫橋, 短路', count: 3, note: '說"明"' }, { name: '空焊\n二', count: 0, note: null }],
      [{ key: 'name', title: '原因' }, { key: 'count', title: '數量' }, { key: 'note' }]
    )
    expect(csv).toBe('原因,數量,note\r\n"錫橋, 短路",3,"說""明"""\r\n"空焊\n二",0,')
  })

  it('不給 columns 時用第一列的欄位', () => {
    expect(toCsv([{ a: 1, b: 2 }])).toBe('a,b\r\n1,2')
    expect(toCsv([])).toBe('')
  })

  it('以 = + - @ 開頭的文字加上單引號（避免試算表當成公式）；負數不受影響', () => {
    const csv = toCsv([{ v: '=SUM(A1)' }, { v: '@cmd' }, { v: '-3.5' }, { v: -2 }, { v: '+1 加班' }])
    expect(csv.split('\r\n').slice(1)).toEqual(["'=SUM(A1)", "'@cmd", '-3.5', '-2', "'+1 加班"])
  })

  it('csvBlob 開頭有 UTF-8 BOM（Excel 才不會把中文讀成亂碼）', async () => {
    const blob = csvBlob([{ a: '中文' }])
    const bytes = new Uint8Array(await blob.arrayBuffer())
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf])
    expect(blob.type).toContain('text/csv')
  })
})

describe('elementToSvg', () => {
  /** 畫一塊區域；spots 是每個 id 在畫面上的 [x, y, 寬, 高] */
  function draw(html: string, spots: Record<string, [number, number, number, number]>, options: ChartExportOptions = { padding: 0 }) {
    document.body.innerHTML = html
    placeAll(spots)
    const { svg, width, height } = elementToSvg(document.body.firstElementChild as HTMLElement, options)
    return { svg, width, height, out: parseSvg(svg) }
  }
  const attrs = (node: Element) => Object.fromEntries([...node.attributes].map((a) => [a.name, a.value]))
  const fills = (out: Element) => [...out.querySelectorAll('rect')].map((r) => r.getAttribute('fill'))
  const texts = (out: Element) => [...out.querySelectorAll('text')].map((t) => t.textContent)

  let restore = () => {}
  beforeEach(() => {
    restore = stubTextLayout()
    stubPresentationAttributes()
    stubCanvas()
  })
  afterEach(() => {
    restore()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('畫出 SVG、底色方塊；略過 data-export-ignore', () => {
    const { svg, width, height, out } = draw(
      `<div id="root" style="background-color: rgb(255, 255, 255)">
        <div id="box" style="background-color: rgb(250, 0, 0)"></div>
        <svg id="chart" width="80" height="40"><circle r="5"></circle></svg>
        <div id="ignored" data-export-ignore style="background-color: rgb(0, 0, 255)"><button>清除</button></div>
      </div>`,
      { root: [0, 0, 200, 100], box: [10, 10, 20, 20], chart: [50, 20, 80, 40], ignored: [0, 0, 50, 50] },
      { padding: 10 }
    )
    expect([width, height]).toEqual([220, 120])
    // 必須是合法的 XML（重複的 xmlns 屬性會讓嚴格的解析器整份拒絕）
    expect(out.tagName).toBe('svg')
    expect(svg.match(/xmlns="/g)).toHaveLength(1)
    expect(out.getAttribute('viewBox')).toBe('0 0 220 120')
    expect(svg).not.toContain('foreignObject')
    expect(fills(out)).toEqual(['#ffffff', '#fa0000'])
    expect(texts(out)).toEqual([])
    // <svg> 變成一個群組，移到畫面上的位置
    expect(out.querySelector('circle')!.parentElement!.getAttribute('transform')).toBe('translate(60 30)')
  })

  it('也可以只匯出一個 <svg>', () => {
    const { out, width } = draw('<svg id="root" width="80" height="40"><circle r="5" fill="rgb(1, 2, 3)"></circle></svg>', { root: [30, 30, 80, 40] })
    expect(width).toBe(80)
    expect(out.querySelector('circle')!.getAttribute('fill')).toBe('#010203')
  })

  it('文字畫成 <text>（字型、顏色）；換行的文字拆成多行', () => {
    const { out } = draw(
      `<div id="root">
        <p id="title" style="color: rgb(20, 20, 20); font-size: 14px; font-weight: 600; font-style: italic">不良原因</p>
        <p id="long" style="color: rgb(90, 90, 90)">ABCDEFGH</p>
        <p id="blank">   </p>
      </div>`,
      { root: [0, 0, 300, 200], title: [10, 10, 200, 20], long: [10, 50, 50, 40], blank: [10, 100, 50, 20] }
    )
    const list = [...out.querySelectorAll('text')]
    expect(list.map((t) => t.textContent)).toEqual(['不良原因', 'ABCDE', 'FGH'])
    // 基線的位置直接算好，不用 dominant-baseline：貼進簡報後文字才不會往上跑
    expect(attrs(list[0])).toMatchObject({ x: '10', fill: '#141414', 'font-size': '14', 'font-weight': '600', 'font-style': 'italic' })
    expect(Number(list[0].getAttribute('y'))).toBeCloseTo(10 + (20 * 14) / 16.8, 1)
    expect(list[0].hasAttribute('dominant-baseline')).toBe(false)
    // 第二行在第一行下面 20px
    expect(Number(list[2].getAttribute('y')) - Number(list[1].getAttribute('y'))).toBe(20)
  })

  it('截短的文字（truncate）畫成省略號，跟畫面一樣', () => {
    const style = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 10px'
    const { out } = draw(`<div id="root"><p id="name" style="${style}">錫膏印刷機<b>（A 線）</b></p><p id="short" style="${style}">貼片</p></div>`, { root: [0, 0, 300, 60], name: [0, 0, 45, 20], short: [0, 20, 45, 20] })
    expect(texts(out)).toEqual(['錫膏印刷…', '貼片'])
    expect(out.querySelector('clipPath')).toBeNull()
  })

  it('框線畫成空心 <rect>；內容真的超出來的區塊才包進 clipPath（框線以內）', () => {
    // jsdom 不會把 border-radius 展開成四個角
    const radius = ['top-left', 'top-right', 'bottom-right', 'bottom-left'].map((corner) => `border-${corner}-radius: 6px`).join('; ')
    const card = (inner: number) =>
      draw(
        `<div id="root"><div id="card" style="border: 2px solid rgb(200, 0, 0); ${radius}; overflow: hidden"><div id="inner" style="background-color: rgb(0, 0, 200)"></div></div></div>`,
        { root: [0, 0, 100, 100], card: [10, 10, 50, 40], inner: [12, 12, inner, inner] }
      ).out
    const out = card(80)
    const border = [...out.querySelectorAll('rect')].find((r) => r.getAttribute('stroke') === '#c80000')!
    // 線畫在邊框中間
    expect(attrs(border)).toMatchObject({ x: '11', y: '11', width: '48', height: '38', fill: 'none', 'stroke-width': '2', rx: '5' })
    const clip = out.querySelector('clipPath')!
    expect(attrs(clip.querySelector('rect')!)).toMatchObject({ x: '12', width: '46', rx: '4' })
    expect(out.querySelector(`g[clip-path="url(#${clip.id})"] rect`)!.getAttribute('fill')).toBe('#0000c8')
  })

  it('沒有超出來的捲動區不裁切：檔案乾淨，貼進簡報後好拆', () => {
    const { out } = draw(`<div id="root"><div id="scroll" style="overflow: auto"><div id="inner" style="background-color: rgb(0, 0, 200)"></div></div></div>`, { root: [0, 0, 100, 100], scroll: [0, 0, 50, 50], inner: [0, 0, 40, 40] })
    expect(out.querySelector('clipPath')).toBeNull()
  })

  it('透明度包成一個群組；0 的不畫', () => {
    const { out } = draw(
      `<div id="root"><div id="dim" style="opacity: 0.35"><div id="a" style="background-color: rgb(1, 1, 1)"></div></div><div id="gone" style="opacity: 0; background-color: rgb(2, 2, 2)"></div></div>`,
      { root: [0, 0, 100, 100], dim: [0, 0, 50, 50], a: [0, 0, 20, 20], gone: [0, 0, 50, 50] }
    )
    expect(fills(out)).toEqual(['#ffffff', '#010101'])
    expect(out.querySelector('g[opacity="0.35"] rect')!.getAttribute('fill')).toBe('#010101')
  })

  it('旋轉的元素：量的時候先轉正，樣式原封不動還回去', () => {
    const seen: string[] = []
    document.body.innerHTML = '<div id="root"><p id="tick" style="transform: matrix(0, -1, 1, 0, 0, 0); transform-origin: 0px 0px; font-size: 10px">週一</p></div>'
    const tick = document.getElementById('tick')!
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this === tick) seen.push(tick.style.transform)
      return this.id === 'root' ? new DOMRect(0, 0, 100, 100) : new DOMRect(30, 40, 20, 20)
    })
    const before = tick.getAttribute('style')
    const out = parseSvg(elementToSvg(document.getElementById('root')!, { padding: 0 }).svg)
    // 繞左上角 (30, 40) 轉 −90 度
    expect(out.querySelector('text')!.closest('g[transform]')!.getAttribute('transform')).toBe('matrix(0 -1 1 0 -10 70)')
    expect(seen).toContain('none')
    expect(tick.getAttribute('style')).toBe(before)
  })

  it('依 z-index 排前後；定位的蓋在一般內容上面，負的墊在下面', () => {
    const block = (id: string, n: number, style: string) => `<div id="${id}" style="background-color: rgb(${n}, ${n}, ${n}); ${style}"></div>`
    const { out } = draw(
      `<div id="root">${block('head', 1, 'position: sticky; z-index: 2')}${block('tag', 2, 'position: absolute')}${block('back', 3, 'position: absolute; z-index: -1')}${block('plain', 4, '')}${block('low', 5, 'position: absolute; z-index: 1')}</div>`,
      Object.fromEntries(['root', 'head', 'tag', 'back', 'plain', 'low'].map((id) => [id, [0, 0, 50, 50]]))
    )
    expect(fills(out)).toEqual(['#ffffff', '#030303', '#040404', '#020202', '#050505', '#010101'])
  })

  it('合併框線的表格：線在所有底色上面', () => {
    const cell = 'border-bottom-width: 1px; border-bottom-style: solid; border-bottom-color: rgb(9, 9, 9)'
    const { out } = draw(
      `<div id="root"><table id="t" style="border-collapse: collapse"><tbody><tr id="r1"><td id="a" style="${cell}; border-collapse: collapse; background-color: rgb(1, 1, 1)"></td></tr><tr id="r2"><td id="b" style="background-color: rgb(2, 2, 2)"></td></tr></tbody></table></div>`,
      { root: [0, 0, 100, 100], t: [0, 0, 50, 40], r1: [0, 0, 50, 20], a: [0, 0, 50, 20], r2: [0, 20, 50, 20], b: [0, 20, 50, 20] }
    )
    const order = [...out.querySelectorAll('rect, line')].map((n) => n.getAttribute('fill') ?? 'line')
    expect(order).toEqual(['#ffffff', '#010101', '#020202', 'line'])
    expect(attrs(out.querySelector('line')!)).toMatchObject({ y1: '19.5', y2: '19.5' })
  })

  it('canvas 嵌成 <image>；讀不出來的 canvas（跨來源）略過', () => {
    document.body.innerHTML = `<div id="root"><canvas id="ok"></canvas><canvas id="tainted"></canvas><canvas id="zero"></canvas></div>`
    placeAll({ root: [0, 0, 100, 100], ok: [5, 5, 40, 30], tainted: [50, 5, 40, 30], zero: [0, 0, 0, 0] })
    ;(document.getElementById('ok') as HTMLCanvasElement).toDataURL = () => 'data:image/png;base64,AAAA'
    ;(document.getElementById('tainted') as HTMLCanvasElement).toDataURL = () => {
      throw new DOMException('Tainted canvases may not be exported.', 'SecurityError')
    }
    const images = parseSvg(elementToSvg(document.getElementById('root')!, { padding: 0 }).svg).querySelectorAll('image')
    expect(images).toHaveLength(1)
    expect(attrs(images[0])).toMatchObject({ 'xlink:href': 'data:image/png;base64,AAAA', x: '5', width: '40' })
  })

  it('隱藏的元素、螢幕閱讀器專用文字、收合的內容不畫', () => {
    const { out } = draw(
      `<div id="root">
        <div id="hidden" style="display: none">一</div>
        <div id="invisible" style="visibility: hidden">二</div>
        <div id="sr" style="overflow: hidden">三</div>
        <details id="more"><summary id="sum" style="list-style-type: none">標題</summary><p id="body">四</p></details>
      </div>`,
      { root: [0, 0, 200, 100], hidden: [0, 0, 50, 20], invisible: [0, 0, 50, 20], sr: [0, 0, 1, 1], more: [0, 40, 100, 20], sum: [0, 40, 100, 20], body: [0, 60, 100, 20] }
    )
    expect(texts(out)).toEqual(['標題'])
  })

  it('輸入框的值、清單的符號、直書的文字也畫', () => {
    const { out } = draw(
      `<div id="root"><input id="limit" value="1.33"><ul><li id="item" style="display: list-item; list-style-type: disc">甲</li></ul><p id="side" style="writing-mode: vertical-rl">良</p></div>`,
      { root: [0, 0, 200, 100], limit: [0, 0, 60, 20], item: [20, 30, 100, 20], side: [100, 0, 20, 60] }
    )
    expect(texts(out)).toEqual(['1.33', '甲', '良'])
    expect(out.querySelectorAll('circle')).toHaveLength(1)
  })

  it('引用到別張圖裡的漸層一起搬過來；id 換成不會撞名的；沒人用的拿掉', () => {
    document.body.innerHTML = `<div id="root"><svg id="one" width="50" height="50"><rect id="bar" width="9" height="9" fill="url(#shade)"></rect></svg></div><svg><linearGradient id="shade"><stop offset="0" stop-color="rgb(1, 2, 3)"></stop></linearGradient></svg>`
    placeAll({ root: [0, 0, 100, 100], one: [0, 0, 50, 50] })
    const out = parseSvg(elementToSvg(document.getElementById('root')!).svg)
    const id = /url\(#(.+)\)/.exec(out.querySelector('rect[width="9"]')!.getAttribute('fill')!)![1]
    expect(id).not.toBe('shade')
    expect(out.querySelector(`#${id}`)!.tagName).toBe('linearGradient')
    expect([...out.querySelectorAll('[id]')].map((n) => n.id)).toEqual([id])
  })

  it('名稱裡的控制字元拿掉：有一個整份檔案就打不開', () => {
    const { out } = draw(`<div id="root"><p id="name">A\u0001B\u0000C</p></div>`, { root: [0, 0, 100, 100], name: [0, 0, 100, 20] })
    expect(texts(out)).toEqual([expect.stringMatching(/^AB.?C$/)])
  })

  it("background: 'transparent' 時不畫底色", () => {
    const { svg } = draw(`<div id="root" style="background-color: rgb(1, 2, 3)"></div>`, { root: [0, 0, 10, 10] }, { background: 'transparent' })
    expect(svg).not.toContain('#010203')
  })
})

describe('svgToPng / exportChart', () => {
  let onImage: ((img: { onload?: () => void; onerror?: () => void }) => void) | null = null
  const revoked: string[] = []

  function stubBrowser(toBlobResult: Blob | null = new Blob(['png'], { type: 'image/png' })) {
    Object.assign(URL, { createObjectURL: () => 'blob:svg', revokeObjectURL: (u: string) => revoked.push(u) })
    class FakeImage {
      onload?: () => void
      onerror?: () => void
      set src(_v: string) {
        queueMicrotask(() => onImage?.(this))
      }
    }
    vi.stubGlobal('Image', FakeImage)
    const ctx = { scale: vi.fn(), drawImage: vi.fn() }
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (cb: BlobCallback) {
      cb(toBlobResult)
    })
    return ctx
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    onImage = null
    revoked.length = 0
  })

  it('依倍率建立畫布、畫上 SVG，回傳 PNG Blob 並釋放 URL', async () => {
    const ctx = stubBrowser()
    onImage = (img) => img.onload?.()
    const blob = await svgToPng('<svg/>', 100, 50, 3)
    expect(blob.type).toBe('image/png')
    expect(ctx.scale).toHaveBeenCalledWith(3, 3)
    expect(ctx.drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 100, 50)
    expect(revoked).toEqual(['blob:svg'])
  })

  it('SVG 畫不出來、toBlob 失敗時 reject', async () => {
    stubBrowser()
    onImage = (img) => img.onerror?.()
    await expect(svgToPng('<svg/>', 10, 10)).rejects.toThrow('failed to render SVG')

    stubBrowser(null)
    onImage = (img) => img.onload?.()
    await expect(svgToPng('<svg/>', 10, 10)).rejects.toThrow('toBlob')
  })

  it('超過瀏覽器畫布的上限（拿到 null）時縮小再試，不會整個失敗', async () => {
    const ctx = stubBrowser()
    onImage = (img) => img.onload?.()
    const sizes: number[][] = []
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, cb: BlobCallback) {
      sizes.push([this.width, this.height])
      cb(this.height > 60000 ? null : new Blob(['png'], { type: 'image/png' }))
    })
    expect((await svgToPng('<svg/>', 100, 50000, 2)).type).toBe('image/png')
    expect(sizes).toEqual([[200, 100000], [150, 75000], [113, 56250]])
    expect(ctx.scale).toHaveBeenLastCalledWith(1.125, 1.125)
  })

  it('PNG 帶著圖上用到的網頁字型，SVG 預設不帶（embedFonts 可以改）', async () => {
    stubBrowser()
    onImage = (img) => img.onload?.()
    const made: string[] = []
    Object.assign(URL, { createObjectURL: (blob: Blob) => (void blob.text().then((t) => made.push(t)), 'blob:svg') })
    const fonts = vi.spyOn(exportFonts, 'fontFaces').mockResolvedValue('@font-face{font-family:"Noto"}')
    document.body.innerHTML = '<div id="root"></div>'
    const root = document.getElementById('root')!
    await exportChart(root, 'png')
    await vi.waitFor(() => expect(made).toHaveLength(1))
    expect(made[0]).toMatch(/^<svg[^>]*><style>@font-face\{font-family:"Noto"\}<\/style>/)
    expect(fonts).toHaveBeenCalledTimes(1)
    expect(await (await exportChart(root, 'svg')).text()).not.toContain('@font-face')
    expect(await (await exportChart(root, 'svg', { embedFonts: true })).text()).toContain('@font-face')
    await exportChart(root, 'png', { embedFonts: false })
    expect(fonts).toHaveBeenCalledTimes(2)
  })

  it('exportChart：svg 直接回傳 SVG Blob、png 經過 svgToPng', async () => {
    stubBrowser()
    onImage = (img) => img.onload?.()
    document.body.innerHTML = '<div id="root"></div>'
    const root = document.getElementById('root')!
    expect((await exportChart(root, 'svg')).type).toContain('image/svg+xml')
    expect((await exportChart(root, 'png', { scale: 1 })).type).toBe('image/png')
  })
})

describe('ChptChartFrame', () => {
  let wrapper: VueWrapper | null = null
  afterEach(() => {
    wrapper?.unmount()
    wrapper = null
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  function mountFrame(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    wrapper = mount(ChptChartFrame, {
      props: { title: '不良原因', ...props },
      slots: { default: () => h('svg', { class: 'the-chart', width: 100, height: 50 }), ...slots },
      attachTo: document.body,
    })
    return wrapper
  }

  it('標題、說明；區塊以標題命名', () => {
    const w = mountFrame({ description: '單位：件' })
    expect(w.find('h3').text()).toBe('不良原因')
    expect(w.text()).toContain('單位：件')
    expect(w.find('section').attributes('aria-labelledby')).toBe(w.find('h3').attributes('id'))
  })

  it('height 套在圖表區', () => {
    const w = mountFrame({ height: '18rem' })
    expect((w.find('.chpt-chart-frame-body').element as HTMLElement).style.height).toBe('18rem')
  })

  it('loading：圖保留、加上遮罩與 aria-busy', () => {
    const w = mountFrame({ loading: true })
    expect(w.find('.the-chart').exists()).toBe(true)
    expect(w.find('.chpt-chart-frame-body').attributes('aria-busy')).toBe('true')
    expect(w.find('[data-export-ignore] .chpt-spinner, [data-export-ignore]').exists()).toBe(true)
  })

  it('empty：以空狀態取代圖表；載入中時不顯示空狀態', async () => {
    const w = mountFrame({ empty: true })
    expect(w.find('.the-chart').exists()).toBe(false)
    expect(w.text()).toContain('沒有資料')
    await w.setProps({ loading: true })
    expect(w.text()).not.toContain('沒有資料')
  })

  it('error：顯示訊息與重試鈕，按下送出 retry', async () => {
    const w = mountFrame({ error: '連線逾時' })
    expect(w.find('[role="alert"]').text()).toContain('連線逾時')
    expect(w.find('.the-chart').exists()).toBe(false)
    await w.find('[role="alert"] button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
    await w.setProps({ error: true })
    expect(w.find('[role="alert"]').text()).toContain('圖表載入失敗')
  })

  it('匯出選單：exportable 為 true 時有 PNG / SVG；有 csvData 才有 CSV', async () => {
    const w = mountFrame({ exportable: true })
    await w.find('button[aria-haspopup]').trigger('click')
    expect(w.findAll('[role="menuitem"]').map((m) => m.text())).toEqual(['image下載 PNG 圖片', 'polyline下載 SVG 向量圖'])
    await w.setProps({ csvData: [{ a: 1 }] })
    expect(w.findAll('[role="menuitem"]').map((m) => m.text()).at(-1)).toContain('下載 CSV 資料')
  })

  it('沒有 exportable 時沒有匯出選單；指定格式時只列那些', async () => {
    expect(mountFrame().find('button[aria-haspopup]').exists()).toBe(false)
    wrapper!.unmount()
    const w = mountFrame({ exportable: ['csv'], csvData: [{ a: 1 }] })
    await w.find('button[aria-haspopup]').trigger('click')
    expect(w.findAll('[role="menuitem"]')).toHaveLength(1)
  })

  it('載入中、錯誤、沒有資料時圖片匯出停用（CSV 仍可用）', async () => {
    const w = mountFrame({ exportable: true, csvData: [{ a: 1 }], loading: true })
    await w.find('button[aria-haspopup]').trigger('click')
    const items = w.findAll('[role="menuitem"]')
    expect(items[0].attributes('aria-disabled') ?? items[0].attributes('disabled')).toBeDefined()
    expect(items[2].attributes('aria-disabled') ?? items[2].attributes('disabled')).toBeUndefined()
  })

  it('autoDownload=false：download() 只送 export 事件、不觸發下載；檔名去掉不允許的字元', async () => {
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click')
    const w = mountFrame({ exportable: true, csvData: [{ a: 1 }], autoDownload: false, filename: '週報: A/B' })
    const vm = w.vm as unknown as { download: (f: string) => Promise<Blob> }
    const blob = await vm.download('csv')
    expect(click).not.toHaveBeenCalled()
    const [payload] = w.emitted('export')![0] as [{ format: string; blob: Blob; filename: string }]
    expect(payload.format).toBe('csv')
    expect(payload.blob).toBe(blob)
    expect(payload.filename).toBe('週報_ A_B.csv')
  })

  it('預設自動下載', async () => {
    // jsdom 沒有 URL.createObjectURL
    Object.assign(URL, { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const w = mountFrame({ exportable: true, csvData: [{ a: 1 }] })
    await (w.vm as unknown as { download: (f: string) => Promise<Blob> }).download('csv')
    expect(click).toHaveBeenCalledTimes(1)
  })

  it('exportAs("svg") 產生 SVG Blob，不含工具列', async () => {
    const w = mountFrame({ exportable: true })
    const blob = await (w.vm as unknown as { exportAs: (f: string) => Promise<Blob> }).exportAs('svg')
    expect(blob.type).toContain('image/svg+xml')
    const text = await blob.text()
    expect(text.startsWith('<svg')).toBe(true)
    expect(text).not.toContain('匯出')
  })

  it('匯出失敗：送 export-error、以 aria-live 告知，不丟出未處理的錯誤', async () => {
    const w = mountFrame({ exportable: true, autoDownload: false })
    vi.spyOn(XMLSerializer.prototype, 'serializeToString').mockImplementation(() => {
      throw new Error('boom')
    })
    await w.find('button[aria-haspopup]').trigger('click')
    await w.findAll('[role="menuitem"]')[1].trigger('click')
    await vi.waitFor(() => expect(w.emitted('export-error')).toHaveLength(1))
    await nextTick()
    expect(w.find('[aria-live="polite"].sr-only').text()).toBe('匯出失敗，請再試一次')
  })

  it('語系：切成 enUS', async () => {
    wrapper = mount({
      render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptChartFrame, { title: 'Defects', exportable: true, error: true })),
    }, { attachTo: document.body })
    expect(wrapper.text()).toContain('Failed to load the chart')
    expect(wrapper.text()).toContain('Retry')
    expect(wrapper.text()).toContain('Export')
  })
})
