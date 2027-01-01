import { readdirSync, readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { isShortcut } from '../../src/components/library/shared/typing'
import { directives, files, modifiersOf, nameOf, treeOf, trees, walk, type Node } from './templates'

/**
 * 按著 Ctrl、⌘ 或 Alt 的是瀏覽器、系統的快捷鍵，不是方向鍵、字母（shared/typing.ts 的 isShortcut）。
 *
 * 只看 event.key 的話，Ctrl + A（全選）會被當成 a、Alt + ←（上一頁）會被當成 ←：
 * 不只瀏覽器的功能沒有反應，還會改到資料 —— 警報被確認、穴位被標記、行程被搬走
 */
const scripts = new Map<string, string>()
for (const f of files) {
  const { descriptor } = parse(readFileSync(f, 'utf8'))
  scripts.set(f, `${descriptor.script?.content ?? ''}\n${descriptor.scriptSetup?.content ?? ''}`)
}
for (const f of readdirSync('src/components/library', { recursive: true }) as string[]) {
  if (f.endsWith('.ts') && !f.endsWith('.d.ts')) scripts.set(`src/components/library/${f}`, readFileSync(`src/components/library/${f}`, 'utf8'))
}

/** 有別的意思的鍵：方向鍵、Home／End、翻頁、字母、數字、符號（Enter、空白鍵、Esc、Tab、刪除鍵不算） */
const MEANT = /\bArrow(Up|Down|Left|Right)\b|\bPage(Up|Down)\b|\b(Home|End)\b|(===|case|\[|,) *'[^ ']'|\.key\]|\.key in\b/
const isKeyEvent = (type: string | undefined) => /\bKeyboardEvent\b/.test(type ?? '')

/** 處理按鍵的函式裡，用到那些鍵卻沒有先放行快捷鍵的 */
function unguarded(script: string): string[] {
  const out: string[] = []
  // ✅ 大部分的檔案沒有處理按鍵，不用解析
  if (!isKeyEvent(script) || !MEANT.test(script)) return out
  const source = ts.createSourceFile('x.ts', script, ts.ScriptTarget.Latest, true)
  const visit = (node: ts.Node): void => {
    if (ts.isFunctionLike(node) && node.parameters.some((p) => isKeyEvent(p.type?.getText()))) {
      const text = node.getText()
      const name = node.name?.getText() ?? (ts.isVariableDeclaration(node.parent) ? node.parent.name.getText() : '（匿名）')
      if (MEANT.test(text) && !/\bisShortcut\(/.test(text)) out.push(name)
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  return out
}

/** 本來就要用 Ctrl、Alt 的：自己分清楚 */
const OWN: Record<string, string> = {
  'ChptDefectAnnotator onMarkKeydown': 'Alt + 方向鍵改大小',
  'ChptExcelEditor handleKeydown': '跟 Excel 一樣的快捷鍵',
  'ChptExcelEditor navigate': 'Ctrl + 方向鍵跳到資料邊緣',
  'ChptExcelEditor onFindKey': 'Ctrl + F／H 尋找與取代；找的時候 Ctrl + G 下一個',
  'ChptExcelEditor resizeByKey': 'Alt + Shift + 方向鍵調欄寬、列高，Alt + Shift + 0 恢復',
  'ChptExcelEditor walk': 'Ctrl + 方向鍵、Home、End 走到哪一格',
  'ChptImageCropper onBoxKey': 'Alt + 方向鍵改大小',
  'ChptLabelDesigner onKey': 'Ctrl + Z／Y／A／D，Alt + 方向鍵微調',
  'ColumnFilter onKeydown': 'Alt + ↓ 打開篩選，跟 Excel 一樣',
  'useKioskMode onKeydown': '就是要擋掉瀏覽器的縮放、重新整理、上一頁',
  'useRowWindow onKey': 'Ctrl + F／G／A：不攔，只是先把每一列畫出來，瀏覽器才找得到、選得到',
  'useSelection handleKey': 'Ctrl + A 全選清單',
}

/** 樣板裡的按鍵修飾詞（@keydown.left）看不出有沒有按著 Ctrl、Alt */
const BY_MODIFIER = new Set(['left', 'right', 'up', 'down', 'home', 'end', 'page-up', 'page-down'])
const byModifier = (tree: Node | undefined) => {
  const out: [number, string][] = []
  walk(tree, (node) => {
    for (const d of directives(node, 'on', 'keydown')) {
      const mods = modifiersOf(d)
      const key = mods.find((m) => BY_MODIFIER.has(m) || /^[a-z0-9]$/.test(m))
      if (key && !mods.includes('exact')) out.push([node.loc.start.line, key])
    }
  })
  return out
}

describe('瀏覽器的快捷鍵不會被當成操作', () => {
  it('Ctrl、⌘、Alt 任一個按著都算；只按 Shift 不算', () => {
    const press = (init: KeyboardEventInit) => isShortcut(new KeyboardEvent('keydown', { key: 'a', ...init }))
    expect([press({ ctrlKey: true }), press({ metaKey: true }), press({ altKey: true })]).toEqual([true, true, true])
    expect([press({}), press({ shiftKey: true })]).toEqual([false, false])
  })

  it('用方向鍵、字母、數字、符號操作的，都先放行快捷鍵', () => {
    const found = [...scripts].flatMap(([f, script]) => unguarded(script).map((name) => `${f.split('/').pop()!.replace(/\.(vue|ts)$/, '')} ${name}`))
    expect(found.sort()).toEqual(Object.keys(OWN).sort())
  })

  it('樣板不用 @keydown.left 這種寫法：看不出有沒有按著 Ctrl、Alt', () => {
    const found = files.flatMap((f) => byModifier(trees.get(f)).map(([, key]) => `${nameOf(f)} ${key}`))
    // Alt + ↓ 是打開清單的按法，從搜尋框移到下面的樹也說得通
    expect(found).toEqual(['ChptTreeSelect down'])
  })

  it('認得出漏掉的寫法', () => {
    expect(unguarded("function onKey(e: KeyboardEvent) { if (e.key === 'ArrowLeft') move(-1) }")).toEqual(['onKey'])
    expect(unguarded("const onKey = (e: KeyboardEvent): void => { const to = { ArrowUp: -1 }[e.key] }")).toEqual(['onKey'])
    expect(unguarded("el.addEventListener('keydown', (e: KeyboardEvent) => { if (e.key === 's') save() })")).toEqual(['（匿名）'])
    expect(unguarded("function onKey(e: KeyboardEvent) { if (isShortcut(e)) return; if (e.key === 'ArrowLeft') move(-1) }")).toEqual([])
    expect(unguarded("function onKey(e: KeyboardEvent) { if (e.key === 'Enter' || e.key === ' ') open() }")).toEqual([])
    expect(byModifier(treeOf('<template><i @keydown.left="a" /><i @keydown.left.exact="a" /><i @keydown.enter="a" /></template>'))).toHaveLength(1)
  })
})
