import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h } from 'vue'
import ChptSevenSegment from '@/components/library/ui/ChptSevenSegment.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { formatSegmentValue, parseSegmentText, segmentsFor, SEGMENT_FONT } from '@/components/library/shared/sevenSegment'

/** 遮罩 → 段位字母，方便比對 */
const segs = (m: number) => 'abcdefg'.split('').filter((_, i) => m & (1 << i)).join('')

describe('seven segment font', () => {
  it('maps digits, letters and symbols', () => {
    expect(segs(segmentsFor('8'))).toBe('abcdefg')
    expect(segs(segmentsFor('1'))).toBe('bc')
    expect(segs(segmentsFor('7'))).toBe('abc')
    expect(segs(segmentsFor('E'))).toBe('adefg')
    expect(segs(segmentsFor('-'))).toBe('g')
    // 只有一種寫法的字母：大小寫都對應
    expect(segmentsFor('e')).toBe(SEGMENT_FONT.E)
    expect(segmentsFor('B')).toBe(SEGMENT_FONT.b)
    // 小寫有自己的寫法
    expect(segs(segmentsFor('o'))).toBe('cdeg')
    expect(segmentsFor('W')).toBe(0)
  })

  it('parses dots and colons into cells', () => {
    const cells = parseSegmentText('12:3.4')
    expect(cells.map((c) => c.kind)).toEqual(['digit', 'digit', 'colon', 'digit', 'digit'])
    expect(cells.map((c) => (c.kind === 'digit' ? c.dot : null))).toEqual([false, false, null, true, false])
    const lead = parseSegmentText('.5')
    expect(lead).toHaveLength(2)
    expect(lead[0]).toMatchObject({ char: ' ', dot: true })
    expect(parseSegmentText('1..2').filter((c) => c.kind === 'digit')).toHaveLength(3)
  })

  it('formats values to a fixed width', () => {
    expect(formatSegmentValue(3.14159, { digits: 4, decimals: 2 })).toBe(' 3.14')
    expect(formatSegmentValue(-7, { digits: 4, pad: 'zero' })).toBe('-007')
    expect(formatSegmentValue(42, { digits: 4, pad: 'zero' })).toBe('0042')
    expect(formatSegmentValue(123456, { digits: 4 })).toBe('----')
    expect(formatSegmentValue('12:34', { digits: 4 })).toBe('12:34')
    expect(formatSegmentValue('E1', { digits: 3, pad: 'zero' })).toBe(' E1')
    expect(formatSegmentValue(null, { digits: 3 })).toBe('---')
    expect(formatSegmentValue(Number.NaN)).toBe('-')
    expect(formatSegmentValue(2.5)).toBe('2.5')
  })
})

describe('ChptSevenSegment', () => {
  const mounted: VueWrapper[] = []
  afterEach(() => {
    mounted.splice(0).forEach((w) => w.unmount())
    vi.useRealTimers()
  })
  function mountSeg(props: Record<string, unknown>) {
    const w = mount(ChptSevenSegment, { props })
    mounted.push(w)
    return w
  }
  const lit = (w: VueWrapper) =>
    w.findAll('[data-seg-cell="digit"]').map((cell) =>
      cell
        .findAll('[data-on]')
        .map((s) => s.attributes('data-seg'))
        .join(''),
    )

  it('draws lit segments per digit with an accessible name', () => {
    const w = mountSeg({ value: 23.5, digits: 4, decimals: 1, unit: '°C', label: '爐溫' })
    const root = w.get('[data-seven-segment]')
    expect(root.attributes('role')).toBe('img')
    expect(root.attributes('aria-label')).toBe('爐溫 23.5 °C')
    // ' 23.5' → 空白、2、3（含小數點）、5
    expect(lit(w)).toEqual(['', 'abdeg', 'abcdgdp', 'acdfg'])
    expect(w.get('[data-seven-unit]').text()).toBe('°C')
    // dim：未點亮的段位也畫出來（淡）
    expect(w.findAll('[data-seg-cell="digit"]')[0].findAll('polygon')).toHaveLength(7)
  })

  it('hides unlit segments when dim is false', () => {
    const w = mountSeg({ value: '1', dim: false })
    const polys = w.findAll('polygon').filter((p) => (p.element as SVGElement).style.display !== 'none')
    expect(polys.map((p) => p.attributes('data-seg'))).toEqual(['b', 'c'])
  })

  it('reports no value and overflow in the accessible name', () => {
    const none = mountSeg({ value: null, digits: 3, label: 'P1' })
    expect(none.get('[data-seven-segment]').attributes('aria-label')).toBe('P1 無資料')
    expect(lit(none)).toEqual(['g', 'g', 'g'])
    const over = mountSeg({ value: 12345, digits: 3, unit: 'pcs' })
    expect(over.get('[data-seven-segment]').attributes('aria-label')).toBe('超出顯示範圍')
    expect(over.attributes('data-overflow')).toBeDefined()
  })

  it('renders colons, tones, panel and custom color', () => {
    const w = mountSeg({ value: '12:34', tone: 'danger' })
    expect(w.findAll('[data-seg-cell="colon"]')).toHaveLength(1)
    expect(w.findAll('[data-seg="colon"]')).toHaveLength(2)
    expect(w.classes()).toContain('text-danger')
    expect(w.attributes('aria-label')).toBe('12:34')
    const panel = mountSeg({ value: 1, tone: 'danger', panel: true })
    expect(panel.classes()).toContain('bg-neutral-950')
    expect(panel.classes()).toContain('text-danger-500')
    const custom = mountSeg({ value: 1, color: 'rgb(255, 0, 0)' })
    expect(custom.attributes('style')).toContain('color: rgb(255, 0, 0)')
    expect(custom.classes()).not.toContain('text-content-primary')
  })

  it('blinks the colon every half second and the whole display with blink', async () => {
    vi.useFakeTimers()
    const w = mountSeg({ value: '08:30', colonBlink: true, blink: true })
    const colon = () => w.findAll('[data-seg="colon"]')[0].attributes('fill-opacity')
    expect(colon()).toBe('1')
    await vi.advanceTimersByTimeAsync(500)
    expect(colon()).toBe('0.1')
    await vi.advanceTimersByTimeAsync(500)
    expect(colon()).toBe('1')
    expect(w.classes()).toContain('chpt-seven-segment--blink')
  })

  it('scales the svg with size and widens cells only when dots exist', () => {
    const plain = mountSeg({ value: '88', size: 100, italic: false })
    const dotted = mountSeg({ value: '8.8', size: 100, italic: false })
    const width = (w: VueWrapper) => Number(w.get('svg').attributes('width'))
    expect(plain.get('svg').attributes('height')).toBe('100')
    expect(width(dotted)).toBeGreaterThan(width(plain))
    expect(width(mountSeg({ value: '88', size: 100 }))).toBeGreaterThan(width(plain))
  })

  it('uses the English locale', () => {
    const w = mount(ChptConfigProvider, {
      props: { locale: enUS },
      slots: { default: () => h(ChptSevenSegment, { value: Number.NaN, label: 'Pressure' }) },
    })
    mounted.push(w)
    expect(w.get('[data-seven-segment]').attributes('aria-label')).toBe('Pressure No data')
  })
})
