/**
 * 座標軸刻度文字：放不放得下、轉了角度後佔多高、要標哪幾個（純函式）
 * @internal
 */
import type * as d3 from 'd3'
import type { ChartMargin } from '../types/chart.types'
import { estimateTextWidth, truncateText } from './chartText'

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

/** 刻度文字：放得下（或只差 loose 那麼一點）就整個寫，不然截短到 max */
export const fitTick = (text: string, max: number, loose = max): string => (tickWidth(text) <= loose ? text : truncateText(text, max, tickWidth))

/** 刻度文字要留多高：轉了角度時看最寬的那個，最多佔圖高的四成 */
export function tickSpace(widest: number, deg: number, chartHeight: number): number {
  return deg ? Math.max(TICK_HEIGHT, Math.min(rotatedHeight(widest, deg), chartHeight * MAX_SHARE)) : TICK_HEIGHT
}

/**
 * 類別標籤放不放得下
 * @param widths 各標籤的寬度
 * @param step 相鄰兩個標籤的距離
 * @returns every 隔幾個標一個；max 每個標籤最寬多少（超過就截短）
 */
export function fitBandLabels(widths: readonly number[], step: number): { every: number; max: number } {
  const widest = widths.reduce((m, w) => Math.max(m, w), 0)
  if (!(step > 0) || widest + LABEL_GAP <= step) return { every: 1, max: Infinity }
  // 至少留約四個中文字；連四個字都放不下才隔幾個標一個
  const every = Math.max(1, Math.ceil((Math.min(widest, TICK_FONT * 4) + LABEL_GAP) / step))
  return { every, max: Math.max(0, step * every - LABEL_GAP) }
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
  if (!rotate) {
    const fit = fitBandLabels(picked.map((c) => tickWidth(text(c))), scale.step() * every)
    return {
      shown: fit.every > 1 ? picked.filter((_c, i) => i % fit.every === 0) : picked,
      label: (c) => fitTick(text(c), fit.max),
    }
  }
  return {
    shown: picked,
    label: (c) => {
      const at = (scale(c) ?? 0) + scale.bandwidth() / 2
      const side = rotate < 0 ? left + at : right + width - at
      return fitTick(text(c), rotatedRoom(room, side, rotate), rotatedRoom(room + slack, side, rotate))
    },
  }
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
