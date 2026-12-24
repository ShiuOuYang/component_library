/**
 * 匯出圖片：PNG 也用得到網頁字型（圖表內部使用，沒有匯出）
 *
 * 瀏覽器把 SVG 當成圖片畫的時候，不能用頁面上的網頁字型、也不能載入外面的檔案，
 * 整張圖的字會換成電腦裡的另一種，寬度跟著變；頁面不准瀏覽器自己加粗時，中文的粗體還會不見。
 * 所以要把字型檔放進 SVG 裡。中文字型切成上百個小檔（unicode-range），只拿圖上的字用到的那幾個；
 * 頁面已經載入過，多半直接從瀏覽器的快取拿。
 */
import { minOf } from './extent'

/** 用同一種字寫的字 */
interface Use {
  families: string[]
  weight: number
  style: string
  codes: Set<number>
}

/** 一條 @font-face */
interface Face {
  family: string
  weight: [number, number]
  style: string
  /** 收了哪些字；null 是全部 */
  ranges: [number, number][] | null
  /** 字型檔的位置 */
  url: string
  /** 字型檔以外的部分，照原樣寫 */
  css: (src: string) => string
}

const nameOf = (family: string) => family.trim().replace(/^(["'])(.*)\1$/, '$2').toLowerCase()

const weightsOf = (v: string): [number, number] => {
  const [low = 400, high = low] = v.replace('normal', '400').replace('bold', '700').split(' ').filter(Boolean).map(Number)
  return [low, high]
}

/** U+4E00-9FFF, U+30?? → 數字範圍 */
const rangesOf = (v: string): [number, number][] =>
  v.split(',').map((part) => {
    const [from, to = from] = part.trim().slice(2).split('-')
    return [parseInt(from.replace(/\?/g, '0'), 16), parseInt(to.replace(/\?/g, 'F'), 16)]
  })

/** 圖上用到哪些字型、各寫了哪些字 */
export function fontUses(svg: SVGSVGElement): Use[] {
  const uses = new Map<string, Use>()
  const walk = (node: Element, above: string[]) => {
    const font = ['font-family', 'font-weight', 'font-style'].map((name, i) => node.getAttribute(name) ?? above[i])
    for (const child of node.childNodes) {
      if (child.nodeType === Node.ELEMENT_NODE) walk(child as Element, font)
      if (child.nodeType !== Node.TEXT_NODE || !/^(text|tspan|textPath)$/.test(node.tagName)) continue
      const key = font.join('|')
      const [family, weight, style] = font
      if (!uses.has(key)) uses.set(key, { families: (family.match(/"[^"]*"|'[^']*'|[^,]+/g) ?? []).map(nameOf), weight: weightsOf(weight)[0], style, codes: new Set() })
      for (const char of (child as Text).data) uses.get(key)!.codes.add(char.codePointAt(0)!)
    }
  }
  walk(svg, ['', '400', 'normal'])
  return [...uses.values()]
}

/** 網址有好幾個時選 woff2（最小）；寫在前面的 local() 留著，頁面上可能就是用電腦裡的那一份 */
function faceOf({ style }: CSSFontFaceRule, base: string): Face | null {
  const read = (name: string) => style.getPropertyValue(name)
  const sources = [...read('src').matchAll(/url\(\s*(["']?)(.*?)\1\s*\)(?:\s*format\(\s*["']?([\w-]+)["']?\s*\))?/g)]
  const source = sources.find((m) => m[3] === 'woff2') ?? sources[0]
  if (!source) return null
  const local = read('src').slice(0, sources[0].index).match(/local\([^)]*\)/g) ?? []
  const rest = Array.from(style).filter((name) => name !== 'src').map((name) => `${name}:${read(name)};`).join('')
  return {
    family: nameOf(read('font-family')),
    weight: weightsOf(read('font-weight')),
    style: read('font-style') || 'normal',
    ranges: read('unicode-range') ? rangesOf(read('unicode-range')) : null,
    url: new URL(source[2], base).href,
    css: (src) => `@font-face{${rest}src:${[...local, `url(${src})${source[3] ? ` format("${source[3]}")` : ''}`].join(',')}}`,
  }
}

/** 樣式表裡的 @font-face。跨來源的（Google Fonts）讀不到規則，照網址再拿一次文字來讀 */
async function facesIn(sheet: CSSStyleSheet, signal: AbortSignal): Promise<Face[]> {
  let rules: CSSRuleList
  try {
    rules = sheet.cssRules
  } catch {
    const page = document.implementation.createHTMLDocument('')
    const style = page.head.appendChild(page.createElement('style'))
    style.textContent = await (await fetch(sheet.href!, { signal })).text()
    rules = style.sheet!.cssRules
  }
  return facesOf(rules, sheet.href ?? document.baseURI, signal)
}

async function facesOf(rules: CSSRuleList, base: string, signal: AbortSignal): Promise<Face[]> {
  const found: (Face | null | Promise<Face[]>)[] = []
  for (const rule of rules) {
    if (rule.type === 5) found.push(faceOf(rule as CSSFontFaceRule, base)) // @font-face
    else if ((rule as CSSImportRule).styleSheet) found.push(facesIn((rule as CSSImportRule).styleSheet!, signal).catch(() => []))
    else if ((rule as CSSGroupingRule).cssRules?.length) found.push(facesOf((rule as CSSGroupingRule).cssRules, base, signal))
  }
  return (await Promise.all(found)).flat().filter((face) => face !== null)
}

/**
 * 瀏覽器怎麼挑粗細：同樣粗細的優先；400～500 先往上找到 500、再往下、最後才是更粗的；
 * 比較細的先往下找、比較粗的先往上找。數字越小越優先
 */
function distance({ weight: [low, high], style }: Face, use: Use): number {
  const slanted = (v: string) => /^(italic|oblique)/.test(v)
  const wrongStyle = slanted(style) === slanted(use.style) ? 0 : 1e4
  if (use.weight >= low && use.weight <= high) return wrongStyle
  const above = low > use.weight
  const gap = above ? low - use.weight : use.weight - high
  if (use.weight >= 400 && use.weight <= 500) return wrongStyle + gap + (above ? (low <= 500 ? 0 : 2e3) : 1e3)
  return wrongStyle + gap + (above === use.weight > 500 ? 0 : 1e3)
}

/** 這些字會用到哪幾個字型檔 */
function pick(uses: Use[], faces: Face[]): Face[] {
  const picked = new Set<Face>()
  for (const use of uses) {
    for (const family of use.families) {
      const own = faces.filter((face) => face.family === family)
      const nearest = minOf(own.map((face) => distance(face, use)))
      for (const face of own) {
        if (distance(face, use) !== nearest || picked.has(face)) continue
        if (!face.ranges || [...use.codes].some((code) => face.ranges!.some(([from, to]) => code >= from && code <= to))) picked.add(face)
      }
    }
  }
  return [...picked]
}

async function fileOf(url: string, signal: AbortSignal): Promise<string> {
  if (url.startsWith('data:')) return url
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`${response.status}`)
  const blob = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

/**
 * 圖上用到的網頁字型，寫成可以放進 SVG 的 @font-face；沒有用到、或拿不到時是空字串（用電腦裡的字型畫）
 * @param limit 最多等多久（毫秒）：連不上字型主機時不能讓人一直等
 */
export async function fontFaces(uses: Use[], limit = 3000): Promise<string> {
  // 頁面自己都沒載入成功的，畫面上看到的本來就是電腦裡的字型
  const loaded = new Set([...(document.fonts ?? [])].filter((face) => face.status === 'loaded').map((face) => nameOf(face.family)))
  const wanted = uses.map((use) => ({ ...use, families: use.families.filter((name) => loaded.has(name)) })).filter((use) => use.families.length)
  if (!wanted.length) return ''

  const control = new AbortController()
  const timer = setTimeout(() => control.abort(), limit)
  try {
    const sheets = [...document.styleSheets, ...(document.adoptedStyleSheets ?? [])]
    const faces = (await Promise.all(sheets.map((sheet) => facesIn(sheet, control.signal).catch(() => [])))).flat()
    const files = new Map<string, Promise<string | null>>()
    const lost = new Set<string>()
    const parts = await Promise.all(
      pick(wanted, faces).map(async (face) => {
        if (!files.has(face.url)) files.set(face.url, fileOf(face.url, control.signal).catch(() => null))
        const src = await files.get(face.url)
        if (!src) lost.add(face.family)
        return { family: face.family, css: src ? face.css(src) : '' }
      })
    )
    // 少了一部分的整個字型都不用：一句話裡混著兩種字更難看
    return parts.filter((part) => !lost.has(part.family)).map((part) => part.css).join('')
  } finally {
    clearTimeout(timer)
  }
}
