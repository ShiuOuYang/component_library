import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { clipNames, clipText, nameClipper, textWidth } from '@/components/library/shared/textClip'
import { downloadBlob } from '@/components/library/shared/download'
import { qrMatrix } from '@/components/library/shared/qrMatrix'
import { logGamma } from '@/components/library/charts/utils/gamma'
import { truncateText } from '@/components/library/charts/utils/chartText'
import { truncateText as truncateFromBar } from '@/components/library/charts/utils/horizontalBar'
import { downloadBlob as downloadFromChart } from '@/components/library/charts/utils/chartExport'
import { qrMatrix as qrFromLabel } from '@/examples/utils/labelDesigner'
import ChptRadio from '@/components/library/ui/ChptRadio.vue'

/** 第三批優化：從各元件抽出來共用的小工具 */

describe('textWidth', () => {
  it('中文、全形標點、「…」一個字高；數字與小寫 0.6；大寫較寬、窄字母較窄', () => {
    expect(textWidth('良率', 10)).toBe(20)
    expect(textWidth('（）…', 10)).toBe(30)
    expect(textWidth('→①', 10), '箭頭、圈號在中文字型是全形').toBe(20)
    expect(textWidth('0123', 10)).toBeCloseTo(24)
    expect(textWidth('5%', 10), '百分比符號約一個字高').toBeCloseTo(16)
    expect(textWidth('ab', 10)).toBeCloseTo(12)
    expect(textWidth('AB', 10)).toBeCloseTo(13.4)
    expect(textWidth('WM', 10)).toBeCloseTo(19)
    expect(textWidth('ill', 10)).toBeCloseTo(10.5)
    expect(textWidth('a b', 10)).toBeCloseTo(15)
    expect(textWidth('ā', 10), '擴充拉丁字母不是全形').toBeCloseTo(6)
    expect(textWidth('', 10)).toBe(0)
  })

  it('估得比常見字型寬一點，但不超過一成五（在瀏覽器裡量 Arial 與 Inter，取寬的）', () => {
    const measured = [
      ['SMT_LINE_02_REFLOW', 11.39], ['North building high-speed line', 14.33], ['WO-2026-0142', 7.4], ['0123456789', 5.93],
      ['Main', 2.3], ['STATION A', 5.21], ['Oven zone 5', 5.96], ['will fit', 2.77], ['M12 x 1.75', 4.95], ['MMWW', 3.8],
    ] as const
    for (const [text, em] of measured) {
      expect(textWidth(text, 1), text).toBeGreaterThanOrEqual(em - 0.01)
      expect(textWidth(text, 1), text).toBeLessThan(em * 1.16)
    }
  })
})

describe('clipText', () => {
  it('放得下照寫；放不下時連「…」一起不超過寬度', () => {
    expect(clipText('abc', 100)).toBe('abc')
    expect(clipText('一二三', 36)).toBe('一二三')
    expect(clipText('一二三四五', 36)).toBe('一二…')
    expect(clipText('一二三四五', 35)).toBe('一…')
    expect(clipText('', 10)).toBe('')
    for (const [text, px, size] of [['abcdefghij', 48, 12], ['SMT_LINE_02_REFLOW', 90, 11], ['二期東側高速貼片生產線', 77, 10]] as const) {
      const cut = clipText(text, px, { size })
      expect(cut.endsWith('…'), text).toBe(true)
      expect(textWidth(cut, size), text).toBeLessThanOrEqual(px)
      // 再多一個字就放不下
      expect(textWidth(text.slice(0, cut.length), size) + size, text).toBeGreaterThan(px)
    }
  })

  it('再窄也留一個中文字或兩個英數（min 可以多留）；截短了沒有比較窄就不截', () => {
    expect(clipText('abcdef', 0)).toBe('ab…')
    expect(clipText('abcdef', 0, { min: 3 })).toBe('abc…')
    expect(clipText('一二三', 0)).toBe('一…')
    expect(clipText('一二', 0), '「一…」跟「一二」一樣寬').toBe('一二')
    expect(clipText('abc', 0)).toBe('abc')
  })
})

describe('clipNames：一組名稱一起截短', () => {
  const codes = [1, 2, 10].map((n) => `SMT_LINE_02_REFLOW_${n}`)
  const distinct = (texts: string[]) => new Set(texts).size === texts.length

  it('分得出來的跟 clipText 一樣留前面；放得下的照寫', () => {
    const names = ['高速貼片機', '多功能貼片機', '回焊爐']
    expect(clipNames(names, 40)).toEqual(['高速…', '多功…', '回焊爐'])
    expect(clipNames(names, 40)).toEqual(names.map((s) => clipText(s, 40)))
    expect(clipNames(codes, 300)).toEqual(codes)
    expect(clipNames([], 40)).toEqual([])
  })

  it('前面都一樣的留後面，各種寬度都不超出、也分得出來；別的名稱不受影響', () => {
    for (const px of [130, 90, 60, 40, 30]) {
      const cut = clipNames(codes, px)
      expect(distinct(cut), `${px}px：${cut}`).toBe(true)
      for (const s of cut) {
        expect(s.startsWith('…')).toBe(true)
        expect(textWidth(s)).toBeLessThanOrEqual(px)
      }
    }
    expect(clipNames([...codes, 'SMT_LINE_02_AOI', 'WAVE_SOLDER_1'], 84)).toEqual(['…REFLOW_1', '…REFLOW_2', '…EFLOW_10', '…INE_02_AOI', 'WAVE_SOL…'])
    // 「…」後面不留空白
    expect(clipNames(['二期東側 一線', '二期東側 二線', '組裝'], 40)).toEqual(['…一線', '…二線', '組裝'])
  })

  it('後面也一樣：留有差別的那一段，或前後都留一點', () => {
    expect(clipNames(['SMT-LINE-01-REFLOW-OVEN', 'SMT-LINE-02-REFLOW-OVEN'], 60)).toEqual(['…E-01…', '…E-02…'])
    // 只有一個名稱是別人的開頭：它留後面也看得出比較短
    expect(clipNames(['第一產線', '第一產線二'], 50)).toEqual(['第一產線', '…產線二'])
    const names = ['A_LINE_REFLOW_1', 'A_LINE_REFLOW_2', 'A_LINE_REFLOW_1B', 'A_LINE_WAVE_1']
    const cut = clipNames(names, 60)
    expect(distinct(cut), cut.join()).toBe(true)
  })

  it('怎麼寫都分不出來就留前面：同名、窄到只剩「…」', () => {
    expect(clipNames(['同名同名同名', '同名同名同名'], 50)).toEqual(['同名同…', '同名同…'])
    expect(clipNames(codes, 12)).toEqual(codes.map((s) => clipText(s, 12)))
  })

  it('每個名稱可以給不一樣的寬度', () => {
    expect(clipNames(['二期東側 一線', '二期東側 二線', '組裝'], [40, 200, 10], { min: 0 })).toEqual(['…一線', '二期東側 二線', '…'])
  })

  it('nameClipper：用名稱查；不在裡面的跟 clipText 一樣', () => {
    const short = nameClipper(codes, 60)
    expect(codes.map(short)).toEqual(clipNames(codes, 60))
    expect(short('自動光學檢查站')).toBe('自動光學…')
  })

  it('上千個名稱也很快', () => {
    const many = Array.from({ length: 3000 }, (_, i) => `SMT_LINE_${i % 40}_REFLOW_${i}`)
    const start = performance.now()
    const cut = clipNames(many, 60)
    expect(performance.now() - start).toBeLessThan(500)
    expect(new Set(cut).size).toBeGreaterThan(900)
  })
})

describe('truncateText', () => {
  const measure = (s: string) => s.length * 10
  it('放得下的最長前綴 + …；放不下任何字元時回傳空字串', () => {
    expect(truncateText('abc', 30, measure)).toBe('abc')
    expect(truncateText('abcdef', 40, measure)).toBe('abc…')
    expect(truncateText('abcdef', 5, measure)).toBe('')
  })
  it('舊的匯入路徑仍可用', () => {
    expect(truncateFromBar).toBe(truncateText)
  })
})

describe('logGamma', () => {
  it('Γ(n) = (n−1)!；Γ(1/2) = √π；小於 1/2 用反射公式', () => {
    expect(logGamma(1)).toBeCloseTo(0, 12)
    expect(logGamma(5)).toBeCloseTo(Math.log(24), 12)
    expect(logGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 12)
    // Γ(1/4) ≈ 3.625609908221908
    expect(Math.exp(logGamma(0.25))).toBeCloseTo(3.625609908221908, 10)
    expect(logGamma(101)).toBeCloseTo(363.73937555556347, 8) // ln(100!)
  })
})

describe('downloadBlob', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
  it('建立連結、點擊、移除，一秒後才釋放網址', () => {
    vi.useFakeTimers()
    const create = vi.fn(() => 'blob:x')
    const revoke = vi.fn()
    Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: create })
    Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: revoke })
    const clicks: HTMLAnchorElement[] = []
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicks.push(this)
      expect(document.body.contains(this)).toBe(true) // Firefox 要求連結在文件裡
    })
    downloadBlob(new Blob(['x']), '報表.csv')
    expect(clicks).toHaveLength(1)
    expect(clicks[0].download).toBe('報表.csv')
    expect(clicks[0].href).toBe('blob:x')
    expect(document.body.contains(clicks[0])).toBe(false)
    expect(revoke).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(revoke).toHaveBeenCalledWith('blob:x')
  })
  it('chartExport 的匯出是同一個函式', () => {
    expect(downloadFromChart).toBe(downloadBlob)
  })
})

describe('qrMatrix', () => {
  it('中文內容、容錯等級、空字串與超量', () => {
    const m = qrMatrix('料號 A-001')!
    expect(m.length).toBe(m[0].length)
    expect(qrMatrix('hello', 'H')!.length).toBeGreaterThanOrEqual(qrMatrix('hello', 'L')!.length)
    expect(qrMatrix('')).toBeNull()
    expect(qrMatrix('x'.repeat(5000))).toBeNull()
    expect(qrFromLabel).toBe(qrMatrix)
  })
})

describe('ChptRadio 自動群組名稱', () => {
  it('沒給 name 時同一組共用一個名稱、不同組不同；有給就用給的', () => {
    const items = [
      { label: 'A', value: 'a' },
      { label: 'B', value: 'b' },
    ]
    const w = mount({ render: () => h('div', [h(ChptRadio, { items }), h(ChptRadio, { items }), h(ChptRadio, { items, name: 'shift' })]) })
    const names = w.findAll('input[type="radio"]').map((i) => i.attributes('name'))
    expect(names[0]).toBe(names[1])
    expect(names[0]).toMatch(/^chpt-radio-/)
    expect(names[2]).not.toBe(names[0])
    expect(names.slice(4)).toEqual(['shift', 'shift'])
    w.unmount()
  })
})
