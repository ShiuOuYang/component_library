/**
 * 座標軸刻度文字：放不放得下、轉了角度後佔多高、要標哪幾個（純函式）
 * @internal
 */
import type * as d3 from 'd3'
import type { ChartMargin } from '../types/chart.types'
import { clipNames } from '../../shared/textClip'
import { estimateTextWidth, fitLabel } from './chartText'

/** 刻度文字大小（與元件樣式一致） */
export const TICK_FONT = 12
/** 沒旋轉的刻度文字往下佔多高（刻度線 6 + 間隔 3 + 文字） */
export const TICK_HEIGHT = 22
/** 刻度線 6 + 間隔 3：刻度文字離軸多遠 */
export const TICK_OFFSET = 9

/** 旋轉的刻度文字從這裡開始（與 tiltTickText 設定的 dx、dy 一致：0.8em、0.15em） */
const ROTATE_DX = TICK_FONT * 0.8
const ROTATE_DROP = TICK_OFFSET + TICK_FONT * 0.4
/** 類別很多時，相鄰兩個標籤至少隔這麼遠：轉了角度的文字一行高約 14 */
const MIN_STEP = 20
/** 轉了角度的刻度文字最多佔圖高的幾成，再長就截短 */
const MAX_SHARE = 0.4
/** 相鄰兩個沒轉角度的標籤至少隔這麼遠 */
const LABEL_GAP = 6
/** 圖的左右邊緣至少留這麼多 */
const EDGE = 2
/** 標籤轉了角度往旁邊伸出去時，左右留白最多加寬到這樣 */
const MAX_OVERHANG = 80
/** 類別軸放不下時轉的角度 */
const TILT = -45
/** 軸標題（14px）佔的高度，含跟刻度文字的間隔 */
const AXIS_TITLE = 20
/** 使用端給的留白至少剩這麼多才截短文字；再少的話截到剩一兩個字，看不出是什麼 */
const MIN_ROOM = 40
/** 使用端給的留白只差這麼一點時，整個照寫：字尾超出幾 px 比少掉兩個字好 */
const SLACK = 12

const radians = (deg: number) => (Math.min(90, Math.abs(deg)) * Math.PI) / 180

/** 刻度文字的寬度 */
export const tickWidth = (text: string): number => estimateTextWidth(text, TICK_FONT)

/** 一組刻度文字裡最寬的 */
export const widestTick = (texts: readonly string[]): number => texts.reduce((m, t) => Math.max(m, tickWidth(t)), 0)

/**
 * 軸旁邊要留多寬，最長的刻度文字才不會被切掉：至少 min，最多 max
 * @param beside 同一側除了文字還要多少：文字兩邊的空白、軸的名稱、色階
 */
export function axisRoom(texts: readonly string[], fontSize: number, { min, beside = 10, max = Infinity }: { min: number; beside?: number; max?: number }): number {
  const widest = texts.reduce((m, s) => Math.max(m, estimateTextWidth(s, fontSize)), 0)
  return Math.max(min, Math.min(max, Math.ceil(widest) + beside))
}

/** 置中的刻度文字：最前面、最後面的會超出圖時往裡移一點 */
export function tickX(x: number, text: string, fontSize: number, right: number, left = 0): number {
  const half = estimateTextWidth(text, fontSize) / 2
  return Math.max(left + half, Math.min(right - half, x))
}

/** 從 x 開始寫的文字，到圖的邊緣還有多寬 */
export const sideRoom = (x: number, anchor: 'start' | 'middle' | 'end', width: number): number =>
  anchor === 'start' ? width - EDGE - x : anchor === 'end' ? x - EDGE : 2 * Math.min(x - EDGE, width - EDGE - x)

/** 寬 width 的刻度文字轉 deg 度後，從 X 軸往下佔多高 */
export function rotatedHeight(width: number, deg: number): number {
  if (!deg) return TICK_HEIGHT
  const a = radians(deg)
  return Math.sin(a) * (width + ROTATE_DX) + Math.cos(a) * ROTATE_DROP
}

/** 反過來：往下只有 height、往旁邊只有 side 可用時，文字最寬能多寬 */
export function rotatedRoom(height: number, side: number, deg: number): number {
  const a = radians(deg)
  const down = (height - Math.cos(a) * ROTATE_DROP) / Math.sin(a) - ROTATE_DX
  const across = Math.cos(a) < 0.05 ? Infinity : side / Math.cos(a) - ROTATE_DX
  return Math.max(0, Math.min(down, across))
}

/** 刻度文字可以用多少空間 */
export interface LabelRoom {
  room: number
  /** 差這麼一點放不下時不截 */
  slack: number
}

/**
 * 刻度文字可以用多少空間（X 軸是高度、Y 軸是寬度）
 * @param free 留白扣掉軸標題、圖例後剩多少
 * @param wanted 全部寫完要多少
 * @param given 留白是不是使用端給的
 */
export function labelRoom(free: number, wanted: number, given: boolean): LabelRoom {
  if (!given) return { room: free, slack: 0 }
  return free >= MIN_ROOM ? { room: free, slack: SLACK } : { room: Math.max(MIN_ROOM, wanted), slack: 0 }
}

/** 同一條軸的刻度文字：放得下（或只差 slack 那麼一點）就整個寫，不然截短；room 是每一個可以用多寬 */
export function fitTicks(texts: readonly string[], room: number | readonly number[], slack: number | readonly number[] = 0): string[] {
  const [max, extra] = [room, slack].map((v) => (i: number) => (typeof v === 'number' ? v : v[i]))
  return clipNames(texts, texts.map((s, i) => (tickWidth(s) <= max(i) + extra(i) ? Infinity : max(i))), { size: TICK_FONT, min: 0 })
}

/** 刻度文字要留多高：轉了角度時看最寬的那個，最多佔圖高的四成 */
export function tickSpace(widest: number, deg: number, chartHeight: number): number {
  return deg ? Math.max(TICK_HEIGHT, Math.min(rotatedHeight(widest, deg), chartHeight * MAX_SHARE)) : TICK_HEIGHT
}

/**
 * 類別標籤放不放得下
 * @param widths 各標籤的寬度
 * @param step 相鄰兩個標籤的距離
 * @returns every 隔幾個標一個；max 每個標籤最寬多少（超過就截短）
 * 🔧 隔幾個標一個時大多還是要截短，就再多隔一點、整個寫（至少標得出三個）：「2026-10-1」比「2026…」看得懂
 */
export function fitBandLabels(widths: readonly number[], step: number): { every: number; max: number } {
  const widest = widths.reduce((m, w) => Math.max(m, w), 0)
  if (!(step > 0) || widest + LABEL_GAP <= step) return { every: 1, max: Infinity }
  // 至少留約四個中文字；連四個字都放不下才隔幾個標一個
  const every = Math.max(1, Math.ceil((Math.min(widest, TICK_FONT * 4) + LABEL_GAP) / step))
  const max = Math.max(0, step * every - LABEL_GAP)
  const picked = widths.filter((_w, i) => i % every === 0)
  const whole = Math.ceil((widest + LABEL_GAP) / step)
  if (every > 1 && picked.filter((w) => w > max).length * 2 > picked.length && widths.length / whole > 2) return { every: whole, max: Infinity }
  return { every, max }
}

export interface PointTick {
  /** 第幾個 */
  i: number
  x: number
  label: string
  /** 截短了才有：完整的名稱 */
  full: string | null
  /** 滑到的、選取的 */
  strong?: boolean
}

/**
 * 等距的點（樣本、期別）放不下所有名稱時：整個寫、隔幾個標一個，或截短
 * 🔧 留前面會分不出是哪一個（日期都變成「2026-…」、代號前面都一樣）就整個寫、隔幾個標一個；
 *   整個寫的話標不到三個，才改留後面（「…REFLOW_1」），再分不出來就不截
 */
function pointLabelPlan(names: readonly string[], widths: readonly number[], step: number, fontSize: number, least: number): { every: number; max: number } {
  const widest = widths.reduce((m, w) => Math.max(m, w), 0)
  if (!(step > 0) || widest + LABEL_GAP <= step) return { every: 1, max: Infinity }
  const whole = { every: Math.ceil(Math.max(widest + LABEL_GAP, least) / step), max: Infinity }
  const enough = names.length / whole.every > 2
  const plan = fitBandLabels(widths, step)
  if (plan.max >= widest && enough) return whole
  const every = plan.every > 1 ? Math.max(plan.every, Math.ceil(least / step)) : 1
  const cut = { every, max: Math.max(plan.max, every * step - LABEL_GAP) }
  const picked = names.filter((_n, i) => i % every === 0)
  const told = (texts: string[]) => new Set(texts).size === texts.length
  if (told(picked.map((s) => fitLabel(s, cut.max, fontSize).text))) return cut
  return !enough && told(clipNames(picked, cut.max, { size: fontSize, min: 0 })) ? cut : whole
}

/**
 * 等距的點（樣本、期別）要標哪幾個、寫什麼：名稱不相疊、不超出圖的邊緣
 * @param opts at 第 i 個點的 x；step 相鄰兩點的距離；width 圖的寬度；from、to 只標這一段（拖曳放大時）；
 *   least 隔幾個標一個時，相鄰兩個至少隔多遠
 */
export function pointTicks(
  names: readonly string[],
  { at, step, fontSize, width, from = 0, to = names.length - 1, least = 0 }: { at: (i: number) => number; step: number; fontSize: number; width: number; from?: number; to?: number; least?: number },
): PointTick[] {
  const list = names.slice(from, to + 1)
  if (!list.length) return []
  const measure = (s: string) => estimateTextWidth(s, fontSize)
  const { every: wanted, max } = pointLabelPlan(list, list.map(measure), step, fontSize, least)
  /** 整個寫：放不下的不標，不截短 */
  const whole = max === Infinity
  // 第一個靠近圖的邊緣，往裡移會碰到下一個：多隔幾個，它才寫得完整
  const inner = EDGE + measure(list[0]) + LABEL_GAP
  const clear = (n: number) => at(from) - measure(list[0]) / 2 >= EDGE || n >= list.length || at(from + n) - measure(list[n]) / 2 >= inner
  let every = wanted
  if (whole) while (!clear(every) && every < Math.max(wanted + 1, wanted * 1.5)) every++
  if (!clear(every)) every = wanted
  const picks = list.flatMap((name, k) => (k % every ? [] : [{ i: from + k, x: at(from + k), name, half: Math.min(max, measure(name)) / 2 }]))
  /** 第 k 個可以寫在哪一段：兩邊的名稱之間，或到圖的邊緣 */
  const span = (k: number, end: number) => ({ lo: k ? end + LABEL_GAP : EDGE, hi: k < picks.length - 1 ? picks[k + 1].x - picks[k + 1].half - LABEL_GAP : width - EDGE })
  // 頭尾兩個靠近圖的邊緣：往裡移，還是放不下就再截短
  const rooms = picks.map((_p, k) => {
    const { lo, hi } = span(k, k ? picks[k - 1].x + picks[k - 1].half : 0)
    return Math.min(max, hi - lo)
  })
  const labels = clipNames(picks.map((p) => p.name), whole && picks.length > 1 ? Infinity : rooms, { size: fontSize, min: 0 })
  const out: PointTick[] = []
  let end = 0
  picks.forEach((p, k) => {
    const label = labels[k]
    const half = measure(label) / 2
    const { lo, hi } = span(k, out.length ? end : EDGE - LABEL_GAP)
    if (label === '…' || half * 2 > hi - lo + 0.01) return
    const x = Math.max(lo + half, Math.min(hi - half, p.x))
    end = x + half
    out.push({ i: p.i, x, label, full: label === p.name ? null : p.name })
  })
  // 每個名稱都比圖還寬：至少標第一個
  return out.length || picks.length < 2 ? out : pointTicks(names, { at, step, fontSize, width, from, to: from })
}

/**
 * 滑到的、選取的那幾個一定標，而且寫完整；被壓到的其他名稱讓開
 * @param strong 要標的是第幾個，前面的優先
 */
export function strongTicks(
  ticks: readonly PointTick[],
  strong: readonly (number | null | undefined)[],
  { name, at, fontSize, width }: { name: (i: number) => string; at: (i: number) => number; fontSize: number; width: number },
): PointTick[] {
  const span = (t: PointTick) => ({ t, half: estimateTextWidth(t.label, fontSize) / 2 })
  const clear = (a: ReturnType<typeof span>, b: ReturnType<typeof span>) => Math.abs(a.t.x - b.t.x) >= a.half + b.half + LABEL_GAP
  const front: ReturnType<typeof span>[] = []
  for (const i of new Set(strong)) {
    if (i === null || i === undefined) continue
    const { text: label, full } = fitLabel(name(i), width - EDGE * 2, fontSize)
    const s = span({ i, x: tickX(at(i), label, fontSize, width - EDGE, EDGE), label, full, strong: true })
    if (front.every((f) => clear(f, s))) front.push(s)
  }
  if (!front.length) return [...ticks]
  return [...ticks.map(span).filter((s) => front.every((f) => clear(f, s))), ...front].map((s) => s.t)
}

/**
 * 連續軸的刻度數：從 wanted 往下減，直到相鄰的標籤不重疊
 * @param ticksOf 給刻度數，回傳每個有文字的刻度的位置與文字
 */
export function fitTickCount(wanted: number, ticksOf: (n: number) => { at: number; text: string }[]): number {
  for (let n = wanted; n > 2; n--) {
    const list = ticksOf(n)
    const half = list.map((t) => tickWidth(t.text) / 2)
    if (list.every((t, i) => i === 0 || Math.abs(t.at - list[i - 1].at) >= half[i] + half[i - 1] + 6)) return n
  }
  return Math.min(wanted, 2)
}

export interface BandTickOptions {
  scale: d3.ScaleBand<string>
  /** 類別顯示的文字 */
  text: (category: string) => string
  /** 旋轉角度；0 為不轉 */
  rotate: number
  /** 轉了角度時，刻度文字往下可以用多高 */
  room: number
  /** 只差這麼一點放不下時不截 */
  slack?: number
  /** 繪圖區左右各留多寬：轉了角度的文字可以往旁邊伸出去 */
  left: number
  right: number
  /** 最多標幾個；預設依寬度，相鄰至少隔 20px */
  maxTicks?: number
}

/**
 * 類別軸要標哪幾個、各自放得下的文字
 * @description 類別很多時只標一部分（10 萬個類別各一個 text 會卡死頁面）；
 *   沒轉角度時標籤比一格寬就截短，連四個字都放不下才隔幾個標一個；轉了角度時不超出圖外、不蓋到下面的東西
 */
export function bandTicks({ scale, text, rotate, room, slack = 0, left, right, maxTicks }: BandTickOptions): { shown: string[]; label: (category: string) => string } {
  const categories = scale.domain()
  const [r0, r1] = scale.range()
  const width = Math.abs(r1 - r0)
  const every = Math.max(1, Math.ceil(categories.length / Math.max(1, maxTicks ?? 0, Math.floor(width / MIN_STEP))))
  const picked = every > 1 ? categories.filter((_c, i) => i % every === 0) : categories
  const labels = (shown: string[], widest: number | number[], extra: number | number[] = 0) => {
    const texts = fitTicks(shown.map(text), widest, extra)
    const by = new Map(shown.map((c, i) => [c, texts[i]]))
    return { shown, label: (c: string) => by.get(c) ?? text(c) }
  }
  const at = (c: string) => (scale(c) ?? 0) + scale.bandwidth() / 2
  if (!rotate) {
    const fit = fitBandLabels(picked.map((c) => tickWidth(text(c))), scale.step() * every)
    const some = picked.filter((_c, i) => i % fit.every === 0)
    return labels(some, some.map((c) => Math.min(fit.max, sideRoom(left + at(c), 'middle', left + width + right))))
  }
  const rooms = (height: number) => picked.map((c) => rotatedRoom(height, rotate < 0 ? left + at(c) : right + width - at(c), rotate))
  const widest = rooms(room)
  return labels(picked, widest, rooms(room + slack).map((w, i) => w - widest[i]))
}

/**
 * 斜著寫（−45 度，由右上往左下）的名稱要標哪幾個、寫什麼；間隔可以不一樣寬
 * @param items at 是名稱對到的 x；priority 大的先標（預設由左到右）
 * @param opts room 往下可以用多高、left 圖的左緣在 x 的哪裡
 * @returns 每一個要寫的文字；null 是太擠、不標
 */
export function tiltedLabels(items: readonly { at: number; text: string; priority?: number }[], { fontSize, room, left }: { fontSize: number; room: number; left: number }): (string | null)[] {
  const out: (string | null)[] = items.map(() => null)
  const taken: number[] = []
  const picked: number[] = []
  const widest = (i: number) => rotatedRoom(room, items[i].at - left, TILT)
  const order = items.map((_it, i) => i).sort((a, b) => (items[b].priority ?? 0) - (items[a].priority ?? 0) || a - b)
  for (const i of order) {
    const { at, text } = items[i]
    // 斜著寫時，相鄰兩行之間要有一個行高
    if (taken.some((x) => Math.abs(x - at) < fontSize * 1.5)) continue
    if (!fitLabel(text, widest(i), fontSize).text) continue
    taken.push(at)
    picked.push(i)
  }
  const texts = clipNames(picked.map((i) => items[i].text), picked.map(widest), { size: fontSize, min: 0 })
  picked.forEach((i, k) => (out[i] = texts[k]))
  return out
}

export interface BandName {
  /** 名稱對到的 x */
  at: number
  text: string
  /** 平放時可以用多寬 */
  width: number
  /** 太擠時大的先標，預設由左到右 */
  priority?: number
}

/**
 * 長條下方的名稱：全部放得下就平放；有一個放不下就全部斜著寫，不把名稱切到只剩一兩個字
 * @param opts left 圖的左緣在 x 的哪裡；chartHeight 圖高（斜著寫最多占四成）；flat 平放時要留多高
 * @returns height 要留多高；texts 每一個要寫的文字，null 是太擠、不標
 */
export function bandNames(items: readonly BandName[], { fontSize, left, chartHeight, flat }: { fontSize: number; left: number; chartHeight: number; flat: number }): { tilted: boolean; height: number; texts: (string | null)[]; full: (string | null)[] } {
  const widths = items.map((it) => estimateTextWidth(it.text, fontSize))
  if (items.every((it, i) => widths[i] + 4 <= it.width)) return { tilted: false, height: flat, texts: items.map((it) => it.text), full: items.map(() => null) }
  const height = Math.ceil(tickSpace(widths.reduce((m, w) => Math.max(m, w), 0), TILT, chartHeight))
  const texts = tiltedLabels(items, { fontSize, room: height, left })
  return { tilted: true, height, texts, full: items.map((it, i) => (texts[i] !== null && texts[i] !== it.text ? it.text : null)) }
}

/** 名稱的 <text> 屬性：平放時置中、基線在 top + drop；斜著寫時右上角對到 (x, top) */
export function bandNameAttrs(tilted: boolean, x: number, top: number, drop: number): Record<string, string | number> {
  return tilted
    ? { transform: `translate(${x}, ${top}) rotate(${TILT})`, y: TICK_OFFSET, dx: '-.8em', dy: '.15em', 'text-anchor': 'end' }
    : { x, y: top + drop, 'text-anchor': 'middle' }
}

/** 刻度文字的角度：負角度由右上往左下（靠右對齊），正角度由左上往右下（靠左對齊），0 為水平置中 */
export function tiltTickText<E extends d3.BaseType, D, P extends d3.BaseType, PD>(texts: d3.Selection<E, D, P, PD> | d3.Transition<E, D, P, PD>, rotate: number): void {
  const set = texts as d3.Selection<E, D, P, PD>
  set
    .style('text-anchor', rotate === 0 ? 'middle' : rotate < 0 ? 'end' : 'start')
    .attr('dx', rotate === 0 ? '0' : rotate < 0 ? '-.8em' : '.8em')
    .attr('dy', rotate === 0 ? '.71em' : '.15em')
    .attr('transform', `rotate(${rotate})`)
}

/** 直的座標軸要留多寬：刻度文字、軸標題，外側再留 4 */
export const axisSpace = (widest: number, title: boolean): number => Math.ceil(TICK_OFFSET + widest + (title ? AXIS_TITLE : 0) + 4)

export interface BandFrameInput {
  width: number
  height: number
  /** X 軸各類別顯示的文字 */
  texts: readonly string[]
  /** 使用端指定的角度；沒給時放得下就放平，放不下轉 -45 度 */
  angle: number | null | undefined
  /** 有沒有 X 軸標題 */
  title: boolean
  /** 左右兩側的東西（座標軸、圖例）要多寬 */
  left: number
  right: number
  /** 使用端給的留白，可以只給其中幾邊 */
  margin: Partial<ChartMargin> | undefined
}

export interface BandFrame {
  left: number
  right: number
  bottom: number
  /** X 刻度文字的角度 */
  rotate: number
  /** X 刻度文字往下可以用多高（傳給 bandTicks） */
  room: number
  slack: number
  /** X 軸標題的基線，從軸往下算 */
  titleY: number
}

/** X 軸是類別的圖：左右與下方留多寬、刻度文字轉不轉角度 */
export function bandFrame({ width, height, texts, angle, title, left, right, margin }: BandFrameInput): BandFrame {
  const step = Math.max(0, width - left - right) / Math.max(1, texts.length)
  const widest = widestTick(texts)
  const rotate = angle ?? (widest + LABEL_GAP <= step ? 0 : TILT)
  const tickH = tickSpace(widest, rotate, height)

  // 轉了角度的標籤會往旁邊伸出去：負角度看左邊、正角度看右邊
  let out = 0
  if (rotate) {
    const cos = Math.cos(radians(rotate))
    const longest = rotatedRoom(tickH, Infinity, rotate)
    const ordered = rotate < 0 ? texts : [...texts].reverse()
    ordered.forEach((t, i) => (out = Math.max(out, cos * (Math.min(tickWidth(t), longest) + ROTATE_DX) - (i + 0.5) * step)))
    out = Math.min(MAX_OVERHANG, Math.ceil(out) + 4)
  }

  const titleH = title ? AXIS_TITLE : 0
  const bottom = margin?.bottom ?? Math.ceil(tickH + titleH + 8)
  return {
    left: margin?.left ?? Math.max(left, rotate < 0 ? out : 0),
    right: margin?.right ?? Math.max(right, rotate > 0 ? out : 0),
    bottom,
    rotate,
    ...labelRoom(bottom - titleH - 2, tickH, margin?.bottom !== undefined),
    titleY: Math.min(tickH + 14, bottom - 4),
  }
}
