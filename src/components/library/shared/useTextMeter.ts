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
 * const widest = computed(() => meter.value && pickWidest(rows.value, meter.value))
 * ```
 *
 * - 還沒掛上時是 `null`；沒有 canvas 的環境（jsdom）用 `textWidth` 估
 * - 網頁字型晚一點才載好、字的寬度真的變了：換一份新的，用到的 `computed` 跟著重算
 * @internal
 */

/** 這段文字多寬（px） */
export type TextMeter = (text: string, bold?: boolean) => number

/** 粗體大約寬多少（沒有 canvas 時） */
const BOLD = 1.07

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
