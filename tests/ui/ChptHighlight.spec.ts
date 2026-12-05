import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ChptHighlight from '@/components/library/ui/ChptHighlight.vue'
import { countHighlight, matchesHighlight, normalizeKeywords, splitHighlight } from '@/components/library/shared/highlight'

const marks = (parts: ReturnType<typeof splitHighlight>) => parts.filter((p) => p.match).map((p) => p.text)

describe('splitHighlight', () => {
  it('單一關鍵字：標出每一處，切段可接回原文', () => {
    const text = '回焊爐溫度異常，回焊爐已停機'
    const parts = splitHighlight(text, '回焊爐')
    expect(marks(parts)).toEqual(['回焊爐', '回焊爐'])
    expect(parts.map((p) => p.text).join('')).toBe(text)
    expect(parts[0]).toEqual({ text: '回焊爐', match: true, keyword: 0 })
  })

  it('預設不分大小寫，保留原文的大小寫；caseSensitive 時只標相同大小寫', () => {
    expect(marks(splitHighlight('SMT line / smt Line', 'smt'))).toEqual(['SMT', 'smt'])
    expect(marks(splitHighlight('SMT line / smt Line', 'smt', { caseSensitive: true }))).toEqual(['smt'])
  })

  it('多個關鍵字：記錄是第幾個關鍵字；長的優先（SMT-L3 不會被拆成 SMT）', () => {
    const parts = splitHighlight('SMT-L3 與 SMT-L1 的錫膏', ['SMT', '錫膏', 'SMT-L3'])
    expect(parts.filter((p) => p.match).map((p) => [p.text, p.keyword])).toEqual([
      ['SMT-L3', 2],
      ['SMT', 0],
      ['錫膏', 1],
    ])
  })

  it('splitWords：搜尋框的字串以空白拆開；重複與空白關鍵字會被忽略', () => {
    expect(normalizeKeywords('  溫度  異常 溫度 ', { splitWords: true })).toEqual(['溫度', '異常'])
    expect(normalizeKeywords(['A', 'a', ' ', 'b'])).toEqual(['A', 'b'])
    expect(normalizeKeywords(['A', 'a'], { caseSensitive: true })).toEqual(['A', 'a'])
    expect(marks(splitHighlight('爐溫度異常', '溫度 異常', { splitWords: true }))).toEqual(['溫度', '異常'])
    // 沒拆開時整串當一個關鍵字
    expect(marks(splitHighlight('爐溫度異常', '溫度 異常'))).toEqual([])
  })

  it('正規式特殊字元照字面比對', () => {
    expect(marks(splitHighlight('良率 (98.5%) 與 [A+] 等級，a.b', ['(98.5%)', '[A+]', '.']))).toEqual(['(98.5%)', '[A+]', '.'])
    expect(marks(splitHighlight('C:\\logs\\*.txt', '\\*'))).toEqual(['\\*'])
  })

  it('wholeWord：英數字邊界才算，中文那一側不受限', () => {
    const text = 'SPC SPCX xSPC SPC管制圖 SPC_1'
    expect(marks(splitHighlight(text, 'SPC', { wholeWord: true }))).toEqual(['SPC', 'SPC'])
    expect(marks(splitHighlight(text, 'SPC'))).toHaveLength(5)
    // 關鍵字是中文：wholeWord 不影響
    expect(marks(splitHighlight('管制圖與管制圖表', '管制圖', { wholeWord: true }))).toEqual(['管制圖', '管制圖'])
  })

  it('邊界情況：空文字、空關鍵字、數字、null', () => {
    expect(splitHighlight('', 'a')).toEqual([])
    expect(splitHighlight('abc', '')).toEqual([{ text: 'abc', match: false, keyword: -1 }])
    expect(splitHighlight('abc', null)).toEqual([{ text: 'abc', match: false, keyword: -1 }])
    expect(marks(splitHighlight(12345, '23'))).toEqual(['23'])
    expect(splitHighlight(null, 'a')).toEqual([])
  })

  it('emoji 與組合字不會被切壞', () => {
    const text = '🔥 過熱 🔥'
    const parts = splitHighlight(text, '過熱')
    expect(parts.map((p) => p.text)).toEqual(['🔥 ', '過熱', ' 🔥'])
  })

  it('countHighlight / matchesHighlight', () => {
    expect(countHighlight('a-a-A', 'a')).toBe(3)
    expect(matchesHighlight('回焊爐', ['錫膏', '回焊'])).toBe(true)
    expect(matchesHighlight('回焊爐', '錫膏')).toBe(false)
    // 沒有關鍵字視為符合，可以直接拿來過濾清單
    expect(matchesHighlight('回焊爐', '  ')).toBe(true)
  })
})

describe('ChptHighlight', () => {
  it('包成 <mark>，文字完整、不多出空白', () => {
    const w = mount(ChptHighlight, { props: { text: '回焊爐溫度異常', query: '溫度' } })
    expect(w.element.tagName).toBe('SPAN')
    expect(w.text()).toBe('回焊爐溫度異常')
    expect(w.element.textContent).toBe('回焊爐溫度異常')
    const m = w.findAll('mark')
    expect(m).toHaveLength(1)
    expect(m[0].text()).toBe('溫度')
    expect(m[0].classes()).toContain('bg-warning-subtle')
    expect(w.attributes('data-highlight-count')).toBe('1')
  })

  it('沒有關鍵字時只輸出原文', () => {
    const w = mount(ChptHighlight, { props: { text: '回焊爐' } })
    expect(w.findAll('mark')).toHaveLength(0)
    expect(w.text()).toBe('回焊爐')
  })

  it('tone / multicolor / markClass', () => {
    const bold = mount(ChptHighlight, { props: { text: 'abc', query: 'b', tone: 'bold' } })
    expect(bold.find('mark').classes()).toEqual(expect.arrayContaining(['font-semibold', 'bg-transparent']))
    const multi = mount(ChptHighlight, { props: { text: '溫度 壓力 速度', query: ['溫度', '壓力', '速度'], multicolor: true } })
    const cls = multi.findAll('mark').map((m) => m.classes().find((c) => c.startsWith('bg-')))
    expect(cls).toEqual(['bg-warning-subtle', 'bg-info-subtle', 'bg-success-subtle'])
    expect(multi.findAll('mark').map((m) => m.attributes('data-keyword'))).toEqual(['0', '1', '2'])
    const custom = mount(ChptHighlight, { props: { text: 'abc', query: 'b', markClass: 'my-mark', multicolor: true } })
    expect(custom.find('mark').classes()).toEqual(['my-mark'])
  })

  it('tag、splitWords、wholeWord、caseSensitive 傳到切段；expose count', async () => {
    const w = mount(ChptHighlight, { props: { text: 'SPC SPCX spc', query: 'SPC x', splitWords: true, wholeWord: true, caseSensitive: true, tag: 'p' } })
    expect(w.element.tagName).toBe('P')
    expect(w.findAll('mark').map((m) => m.text())).toEqual(['SPC'])
    expect((w.vm as unknown as { count: number }).count).toBe(1)
    await w.setProps({ caseSensitive: false })
    expect(w.findAll('mark').map((m) => m.text())).toEqual(['SPC', 'spc'])
  })
})
