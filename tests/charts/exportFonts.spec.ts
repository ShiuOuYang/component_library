import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fontFaces, fontUses } from '@/components/library/charts/utils/exportFonts'
import { parseSvg } from './exportLayout'

/** 圖上的字：每一段是 [字, 字型, 粗細, 樣式] */
const drawing = (...runs: [string, string, string?, string?][]) =>
  fontUses(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${runs.map(([text, family, weight, style]) => `<text font-family="${family.replace(/"/g, '&quot;')}"${weight ? ` font-weight="${weight}"` : ''}${style ? ` font-style="${style}"` : ''}>${text}</text>`).join('')}</svg>`) as unknown as SVGSVGElement)

/** jsdom 讀 @font-face 的能力有限：直接給一份假的樣式表 */
function sheetOf(faces: Record<string, string>[], href: string | null = 'https://fonts.test/css/a.css') {
  const cssRules = faces.map((face) => {
    const { ...props } = face
    const style = Object.assign(Object.keys(props), { getPropertyValue: (name: string) => props[name] ?? '' })
    return { type: 5, style }
  })
  return { href, cssRules } as unknown as CSSStyleSheet
}
const face = (family: string, file: string, more: Record<string, string> = {}) => ({ 'font-family': `"${family}"`, 'font-weight': '400', src: `url("${file}") format("woff2")`, ...more })

function page(sheets: unknown[], loaded: string[]) {
  vi.spyOn(document, 'styleSheets', 'get').mockReturnValue(sheets as unknown as StyleSheetList)
  Object.defineProperty(document, 'fonts', { configurable: true, value: loaded.map((family) => ({ family, status: 'loaded' })) })
}

/** 記下拿了哪些檔案；fail 的網址回 404 */
function network(fail: (url: string) => boolean = () => false) {
  const got: string[] = []
  vi.stubGlobal('fetch', async (url: string, init?: { signal?: AbortSignal }) => {
    got.push(url)
    if (init?.signal?.aborted) throw new DOMException('aborted', 'AbortError')
    const ok = !fail(url)
    return { ok, status: ok ? 200 : 404, blob: async () => new Blob([url]), text: async () => url }
  })
  return got
}

const files = (css: string) => [...css.matchAll(/url\(data:[^,]*,([^)]*)\)/g)].map((m) => atob(m[1]).split('/').pop())

beforeEach(() => void network())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
  delete (document as unknown as Record<string, unknown>).fonts
})

describe('fontUses', () => {
  it('同一種字合在一起；字型往下繼承、去掉引號', () => {
    const svg = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" font-family="&quot;Noto Sans TC&quot;, sans-serif"><text>良<tspan font-weight="bold">率</tspan></text><g font-style="italic"><text>良</text></g><title>不算</title></svg>')
    const uses = fontUses(svg as unknown as SVGSVGElement)
    expect(uses.map((u) => [u.families, u.weight, u.style, String.fromCodePoint(...u.codes)])).toEqual([
      [['noto sans tc', 'sans-serif'], 400, 'normal', '良'],
      [['noto sans tc', 'sans-serif'], 700, 'normal', '率'],
      [['noto sans tc', 'sans-serif'], 400, 'italic', '良'],
    ])
  })
})

describe('fontFaces', () => {
  it('放進檔案的是字型的內容，位置照樣式表的網址算', async () => {
    const got = network()
    page([sheetOf([face('Noto', '../f/noto.woff2', { 'font-style': 'normal' })])], ['"Noto"'])
    const css = await fontFaces(drawing(['A', '"Noto", sans-serif']))
    expect(got).toEqual(['https://fonts.test/f/noto.woff2'])
    expect(css).toMatch(/^@font-face\{font-family:"Noto";font-weight:400;font-style:normal;src:url\(data:.*\) format\("woff2"\)\}$/)
    expect(files(css)).toEqual(['noto.woff2'])
  })

  it('中文字型切成很多檔：只拿圖上的字用到的', async () => {
    page([sheetOf([
      face('Noto', 'latin.woff2', { 'unicode-range': 'U+0000-00FF' }),
      face('Noto', 'cjk1.woff2', { 'unicode-range': 'U+826F, U+7387' }),
      face('Noto', 'cjk2.woff2', { 'unicode-range': 'U+5E??' }),
    ])], ['Noto'])
    expect(files(await fontFaces(drawing(['良率', 'Noto'])))).toEqual(['cjk1.woff2'])
    expect(files(await fontFaces(drawing(['年 A', 'Noto'])))).toEqual(['latin.woff2', 'cjk2.woff2'])
  })

  it.each([
    ['400', ['300', '400', '700'], '400'],
    ['500', ['300', '700'], '300'],
    ['400', ['500', '300'], '500'],
    ['300', ['200', '400'], '200'],
    ['600', ['400', '900'], '900'],
    ['650', ['100 900'], '100 900'],
  ])('粗細 %s、有 %s 時用 %s（跟瀏覽器一樣）', async (weight, have, expected) => {
    page([sheetOf(have.map((w) => face('Noto', `${w.replace(' ', '-')}.woff2`, { 'font-weight': w })))], ['Noto'])
    expect(files(await fontFaces(drawing(['A', 'Noto', weight])))).toEqual([`${expected.replace(' ', '-')}.woff2`])
  })

  it('斜體優先用斜體的', async () => {
    page([sheetOf([face('Noto', 'n.woff2', { 'font-style': 'normal' }), face('Noto', 'i.woff2', { 'font-style': 'italic' })])], ['Noto'])
    expect(files(await fontFaces(drawing(['A', 'Noto', '400', 'italic'])))).toEqual(['i.woff2'])
  })

  it('同一個檔案只拿一次；選 woff2；local() 留著', async () => {
    const got = network()
    page([sheetOf([
      face('Noto', 'v.woff2', { 'font-weight': '400' }),
      face('Noto', 'v.woff2', { 'font-weight': '700', src: 'local("Noto Bold"), url(v.woff) format("woff"), url(v.woff2) format("woff2")' }),
    ])], ['Noto'])
    const css = await fontFaces(drawing(['A', 'Noto'], ['A', 'Noto', '700']))
    expect(got).toEqual(['https://fonts.test/css/v.woff2'])
    expect(css).toContain('src:local("Noto Bold"),url(data:')
    expect(files(css)).toEqual(['v.woff2', 'v.woff2'])
  })

  it('讀不到規則的樣式表（跨來源）：照網址再拿一次來讀', async () => {
    const blocked = { href: 'https://fonts.test/css/b.css', get cssRules() { throw new DOMException('blocked', 'SecurityError') } }
    const got: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      got.push(url)
      return { ok: true, blob: async () => new Blob([url]), text: async () => 'CSS 的內容' }
    })
    page([blocked], ['Noto'])
    // jsdom 在沒有視窗的文件裡不解析樣式，也不認得 src：直接給解析的結果
    const style = { textContent: '', sheet: sheetOf([face('Noto', 'x.woff2')], null) }
    vi.spyOn(document.implementation, 'createHTMLDocument').mockReturnValue({ createElement: () => style, head: { appendChild: (n: unknown) => n } } as unknown as Document)
    expect(files(await fontFaces(drawing(['A', 'Noto'])))).toEqual(['x.woff2'])
    expect(style.textContent).toBe('CSS 的內容')
    expect(got).toEqual(['https://fonts.test/css/b.css', 'https://fonts.test/css/x.woff2'])
  })

  it('@import 與 @media 裡的也算；壞掉的樣式表略過', async () => {
    const nested = { type: 4, cssRules: (sheetOf([face('Noto', 'm.woff2')]) as unknown as { cssRules: unknown[] }).cssRules }
    const imported = { type: 3, styleSheet: sheetOf([face('Mono', 'mono.woff2')], 'https://fonts.test/other/c.css') }
    const broken = { href: 'https://fonts.test/none.css', get cssRules() { throw new DOMException('blocked', 'SecurityError') } }
    network((url) => url.endsWith('none.css'))
    page([broken, { href: 'https://fonts.test/css/a.css', cssRules: [imported, nested] }], ['Noto', 'Mono'])
    expect(files(await fontFaces(drawing(['A', 'Noto'], ['B', 'Mono'])))).toEqual(['m.woff2', 'mono.woff2'])
  })

  it('沒有用到網頁字型、頁面自己沒載成功的：不拿任何檔案', async () => {
    const got = network()
    page([sheetOf([face('Noto', 'n.woff2')])], [])
    expect(await fontFaces(drawing(['A', 'Noto']))).toBe('')
    page([sheetOf([face('Noto', 'n.woff2')])], ['Noto'])
    expect(await fontFaces(drawing(['A', 'Arial']))).toBe('')
    expect(got).toEqual([])
    delete (document as unknown as Record<string, unknown>).fonts // 沒有 document.fonts 的環境
    expect(await fontFaces(drawing(['A', 'Noto']))).toBe('')
  })

  it('少了一個檔案：整個字型都不用，別的字型照用', async () => {
    network((url) => url.endsWith('cjk.woff2'))
    page([sheetOf([
      face('Noto', 'latin.woff2', { 'unicode-range': 'U+0-FF' }),
      face('Noto', 'cjk.woff2', { 'unicode-range': 'U+4E00-9FFF' }),
      face('Mono', 'mono.woff2'),
    ])], ['Noto', 'Mono'])
    expect(files(await fontFaces(drawing(['A良', 'Noto'], ['1', 'Mono'])))).toEqual(['mono.woff2'])
  })

  it('連不上字型主機時不會一直等', async () => {
    vi.stubGlobal('fetch', (_url: string, { signal }: { signal: AbortSignal }) => new Promise((_, reject) => signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))))
    page([sheetOf([face('Noto', 'n.woff2')])], ['Noto'])
    const from = performance.now()
    expect(await fontFaces(drawing(['A', 'Noto']), 30)).toBe('')
    expect(performance.now() - from).toBeLessThan(1000)
  })
})
