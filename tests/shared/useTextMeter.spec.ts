import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { computed, nextTick, ref } from 'vue'
import { useTextMeter, type TextMeter } from '@/components/library/shared/useTextMeter'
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
