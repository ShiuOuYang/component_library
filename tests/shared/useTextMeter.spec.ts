import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { computed, nextTick, ref } from 'vue'
import { pickWidest, useTextMeter, widestAt, type TextMeter } from '@/components/library/shared/useTextMeter'
import { textWidth } from '@/components/library/shared/textClip'

/** 照實際的字型算文字多寬 */

let meter: { readonly value: TextMeter | null }
let beforeMount: TextMeter | null | undefined
const Host = {
  setup() {
    const el = ref<HTMLElement | null>(null)
    meter = useTextMeter(() => el.value)
    beforeMount = meter.value
    const shown = computed(() => meter.value?.('0011'))
    return { el, shown }
  },
  template: '<p ref="el" style="font: italic 500 20px Inter">{{ shown }}</p>',
}

describe('沒有 canvas', () => {
  it('掛上之前是 null；掛上之後照字級估，粗體寬一點', async () => {
    const w = mount(Host, { attachTo: document.body })
    expect(beforeMount).toBeNull()
    expect(meter.value!('SMT_LINE_02')).toBe(textWidth('SMT_LINE_02', 20))
    expect(meter.value!('SMT', true)).toBeCloseTo(textWidth('SMT', 20) * 1.07)
    await nextTick()
    expect(Number(w.text())).toBe(textWidth('0011', 20))
    w.unmount()
  })
})

describe('量實際的字型', () => {
  /** 每個字元多寬；粗體多 1px */
  let widths: Record<string, number>
  let asked: string[]
  let fonts: EventTarget

  beforeEach(() => {
    widths = { '0': 9, '1': 5 }
    asked = []
    fonts = new EventTarget()
    vi.stubGlobal('CanvasRenderingContext2D', class {})
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => ({
      font: '',
      measureText(char: string) {
        asked.push(`${this.font}|${char}`)
        return { width: (widths[char] ?? 10) + (this.font.includes(' bold ') ? 1 : 0) }
      },
    })) as never)
    Object.defineProperty(document, 'fonts', { value: fonts, configurable: true })
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    Reflect.deleteProperty(document, 'fonts')
  })

  it('照那個元素的字型，一個字元只量一次', () => {
    const w = mount(Host, { attachTo: document.body })
    expect(meter.value!('0101')).toBe(28)
    expect(meter.value!('1110')).toBe(24)
    expect(asked).toEqual(['italic 500 20px Inter|0', 'italic 500 20px Inter|1'])
    expect(meter.value!('01', true)).toBe(16)
    expect(asked.slice(2)).toEqual(['italic bold 20px Inter|0', 'italic bold 20px Inter|1'])
    w.unmount()
  })

  it('字型晚一點才載好：寬度變了，用到的跟著重算；沒變的不動', async () => {
    const w = mount(Host, { attachTo: document.body })
    await nextTick()
    expect(w.text()).toBe('28')
    const first = meter.value
    fonts.dispatchEvent(new Event('loadingdone'))
    expect(meter.value).toBe(first)

    widths = { '0': 8, '1': 8 }
    fonts.dispatchEvent(new Event('loadingdone'))
    expect(meter.value).not.toBe(first)
    await nextTick()
    expect(w.text()).toBe('32')

    w.unmount()
    const last = meter.value
    widths = { '0': 1, '1': 1 }
    fonts.dispatchEvent(new Event('loadingdone'))
    expect(meter.value).toBe(last)
  })
})

describe('挑最寬的', () => {
  /** 一個字 10px，粗體多 5px */
  const measure: TextMeter = (text, bold) => text.length * 10 + (bold ? 5 : 0)

  it('pickWidest：留最寬的三段，由寬到窄；一樣寬的留先看到的', () => {
    const best = pickWidest(measure)
    expect(best.texts()).toEqual([])
    best.see('aa')
    expect(best.texts()).toEqual([{ text: 'aa', bold: false }])
    for (const text of ['b', 'cccc', 'ddd', 'eee', 'f']) best.see(text)
    expect(best.texts().map(({ text }) => text)).toEqual(['cccc', 'ddd', 'eee'])
    best.see('gggg', true)
    expect(best.texts()).toEqual([{ text: 'gggg', bold: true }, { text: 'cccc', bold: false }, { text: 'ddd', bold: false }])
  })

  it('widestAt：最寬的是第幾個，一樣寬的取前面的；沒有的是 -1', () => {
    expect(widestAt(['a', 'ccc', 'bb', 'ddd'], (text) => measure(text))).toBe(1)
    expect(widestAt(['', ''], (text) => measure(text))).toBe(-1)
    expect(widestAt([], () => 1)).toBe(-1)
  })
})
