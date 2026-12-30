import { onBeforeUnmount, onMounted, shallowRef, type ShallowRef } from 'vue'
import { textWidth } from './textClip'

/**
 * useTextMeter — 照實際的字型算文字多寬
 *
 * 只畫一部分的列時，每一欄要多寬得看全部的內容：從幾千段文字裡挑出最寬的那一段。
 * 用固定的表估（`textWidth`）挑不準：有些字型的數字不一樣寬，「1」比較窄，兩千個一樣長的批號分不出誰最寬。
 * 一段一段量又太慢。這裡每個字元只量一次記著，再加總：相鄰的字會靠近一點（AV），但挑最寬的夠準。
 *
 * ```ts
 * const meter = useTextMeter(() => list.value)
 * const widest = computed(() => {
 *   const best = meter.value && pickWidest(meter.value)
 *   rows.value.forEach((row) => best?.see(row.name))
 *   return best?.texts() ?? []
 * })
 * ```
 *
 * - 還沒掛上時是 `null`；沒有 canvas 的環境（jsdom）用 `textWidth` 估
 * - 網頁字型晚一點才載好、字的寬度真的變了：換一份新的，用到的 `computed` 跟著重算
 * @internal
 */

/** 這段文字多寬（px） */
export type TextMeter = (text: string, bold?: boolean) => number

/** 一段文字；粗體的比較寬 */
export interface WideText {
  text: string
  bold: boolean
}

/** 粗體大約寬多少（沒有 canvas 時） */
const BOLD = 1.07
/** 留最寬的幾段：算出來的跟畫出來的差一點點，最寬的那一段不一定排第一 */
export const WIDEST = 3

interface Pen {
  /** 量過的字元多寬 */
  known: Map<string, number>
  measure: (char: string) => number
}

function penOf(el: Element, bold: boolean): Pen | null {
  const pen = typeof CanvasRenderingContext2D === 'undefined' ? null : document.createElement('canvas').getContext('2d')
  if (!pen) return null
  const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(el)
  pen.font = `${fontStyle} ${bold ? 'bold' : fontWeight} ${fontSize} ${fontFamily}`
  return { known: new Map(), measure: (char) => pen.measureText(char).width }
}

function meterWith(normal: Pen, bold: Pen): TextMeter {
  return (text, isBold = false) => {
    const { known, measure } = isBold ? bold : normal
    let width = 0
    for (const char of text) {
      let one = known.get(char)
      if (one === undefined) known.set(char, (one = measure(char)))
      width += one
    }
    return width
  }
}

/**
 * 從很多段文字裡挑出最寬的幾段（由寬到窄）。
 *
 * 欄寬自動分配的表格，把它們放在欄名下面撐著（看不見、沒有高度），捲動時欄寬才不會跟著畫出來的列變
 */
export function pickWidest(meter: TextMeter): { see: (text: string, bold?: boolean) => void; texts: () => WideText[] } {
  const best: (WideText & { width: number })[] = []
  return {
    see(text, bold = false) {
      const width = meter(text, bold)
      if (best.length === WIDEST && width <= best[WIDEST - 1].width) return
      const at = best.findIndex((one) => width > one.width)
      best.splice(at < 0 ? best.length : at, 0, { text, bold, width })
      best.length = Math.min(best.length, WIDEST)
    },
    texts: () => best.map(({ text, bold }) => ({ text, bold })),
  }
}

/**
 * 最寬的是第幾個；都沒有寬度時是 -1。
 *
 * 外框的寬度跟著內容走的（彈出的面板、左右捲動的清單），這一個要一直畫著，捲動時才不會忽寬忽窄
 */
export function widestAt<T>(list: readonly T[], widthOf: (item: T) => number): number {
  let at = -1
  let most = 0
  list.forEach((item, i) => {
    const width = widthOf(item)
    if (width > most) [at, most] = [i, width]
  })
  return at
}

/** `el` 的字型、字級就是要量的文字的 */
export function useTextMeter(el: () => Element | null | undefined): Readonly<ShallowRef<TextMeter | null>> {
  const meter = shallowRef<TextMeter | null>(null)
  let pens: Pen[] = []

  /** 字型載好了：量過的字元有哪一個變了 */
  function onFonts(): void {
    const changed = pens.some(({ known, measure }) => [...known].some(([char, width]) => Math.abs(measure(char) - width) > 0.01))
    if (!changed) return
    pens.forEach(({ known }) => known.clear())
    meter.value = meterWith(pens[0], pens[1])
  }

  onMounted(() => {
    const on = el()
    const both = on ? [penOf(on, false), penOf(on, true)].filter((pen) => !!pen) : []
    if (both.length < 2) {
      const size = on ? parseFloat(getComputedStyle(on).fontSize) : NaN
      meter.value = (text, bold) => textWidth(text, size || undefined) * (bold ? BOLD : 1)
      return
    }
    pens = both
    meter.value = meterWith(pens[0], pens[1])
    document.fonts?.addEventListener('loadingdone', onFonts)
  })
  onBeforeUnmount(() => document.fonts?.removeEventListener('loadingdone', onFonts))

  return meter
}
