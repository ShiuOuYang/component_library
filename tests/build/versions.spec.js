import { describe, expect, it } from 'vitest'
import { compareVersions, itemsOf, satisfies, sectionsOf } from '../../scripts/versions.mjs'

describe('版本號', () => {
  it('照數字比大小，不是照字', () => {
    expect(['0.10.0', '0.2.0', '1.0.0', '0.2.11', '0.2.9'].sort(compareVersions)).toEqual(['0.2.0', '0.2.9', '0.2.11', '0.10.0', '1.0.0'])
    expect(compareVersions('v0.2.0', '0.2.0')).toBe(0)
  })

  it.each([
    ['3.5.17', '^3.5.0', true],
    ['3.4.38', '^3.5.0', false],
    ['4.0.0', '^3.5.0', false],
    ['3.6.0-beta.1', '^3.5.0', true],
    // 0.x：中間的數字不同就當成不相容
    ['0.18.5', '^0.18.5', true],
    ['0.19.0', '^0.18.5', false],
    ['0.0.4', '^0.0.3', false],
    ['1.4.9', '~1.4.2', true],
    ['1.5.0', '~1.4.2', false],
    ['24.1.0', '>=22.19.0', true],
    ['7.9.0', '^7', true],
    ['1.2.3', '1.2.3', true],
    ['1.2.4', '1.2.3', false],
    // 認不得的寫法不擋人
    ['1.2.4', '>=1 <2 || ^3', true],
    ['1.2.4', '*', true],
  ])('%s 合不合 %s：%s', (version, range, fits) => {
    expect(satisfies(version, range)).toBe(fits)
  })
})

describe('CHANGELOG 的讀法', () => {
  const text = [
    '# 變更紀錄',
    '說明',
    '## 未發布',
    '',
    '### 新增',
    '',
    '- **`ChptX`**（說明）：',
    '  - 細項不算',
    '- 沒有粗體的一句',
    '',
    '### 修正',
    '',
    '## v0.2.0（2026-12-31）',
    '### ⚠️ 破壞性變更',
    '- **拿掉 `foo`**',
    '## 2026-09',
    '舊的',
  ]

  it.each([['\n'], ['\r\n']])('換行是 %j 時也讀得到每一版、每一項的第一句；只有標題、沒有內容的不算', (newline) => {
    const sections = sectionsOf(text.join(newline))
    expect(sections.map((s) => [s.title, s.version])).toEqual([
      ['未發布', null],
      ['v0.2.0（2026-12-31）', '0.2.0'],
      ['2026-09', null],
    ])
    expect([...itemsOf(sections[0].body)]).toEqual([['新增', ['ChptX', '沒有粗體的一句']]])
    expect([...itemsOf(sections[1].body)]).toEqual([['⚠️ 破壞性變更', ['拿掉 foo']]])
  })
})
