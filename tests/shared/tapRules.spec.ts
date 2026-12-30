import { describe, expect, it } from 'vitest'
import { attr, directives, files, has, nameOf, sources, trees, walk, type Node } from './templates'

/**
 * 連點兩下時，第二下不會按到剛換上來的東西（shared/tapGuard.ts）。
 * 呼叫 useKeepFocus 的元件整個都有；畫到頁面最上層的（Teleport）與自己處理焦點的不在裡面，要自己加
 */
const guarded = (node: Node, above: Node[]) => [node, ...above].some((el) => has(el, 'tap-guard'))

/** 按得到的東西：原生控制項、組件庫的元件、掛了 @click 的 */
const pressable = (node: Node) =>
  /^(?:a|button|input|select|textarea)$/.test(node.tag!) || /^Chpt(?!Icon$)/.test(node.tag!) || directives(node, 'on', 'click').length > 0

/** useKeepFocus(() => 面板) 登記的是傳送出去的那一塊 */
const keepsPart = (source: string) => /useKeepFocus\(\s*\(\) =>/.test(source)

/** 自己沒有寫，但是已經在別人的裡面 */
const OWN: Record<string, string> = {
  ChptCard: '整張卡片可以點時才有的按鈕：看外層有沒有接 click，不會按了之後不見',
  ChptJobCenter: '在 ChptPopover 裡，由它登記',
  ChptNotificationBell: '在 ChptPopover 裡，由它登記',
  FindBar: '在 ChptExcelEditor 裡，由它登記',
  SummaryBar: '在 ChptExcelEditor 裡，由它登記',
}

describe('連點兩下不會按到剛換上來的東西', () => {
  it('畫到頁面最上層的（Teleport）：按得到的都在 v-tap-guard 裡面', () => {
    const found = files.flatMap((f) => {
      if (keepsPart(sources.get(f)!)) return []
      const lines: string[] = []
      walk(trees.get(f), (node, above) => {
        if (above.some((el) => el.tag === 'Teleport') && pressable(node) && !guarded(node, above)) lines.push(`${f}:${node.loc.start.line} <${node.tag}>`)
      })
      return lines
    })
    expect(found).toEqual([])
  })

  it('有按鈕會不見，但是沒有登記 useKeepFocus 的：自己加 v-tap-guard', () => {
    const found = files.filter((f) => {
      if (sources.get(f)!.includes('useKeepFocus(')) return false
      let bare = false
      walk(trees.get(f), (node, above) => {
        if (node.tag === 'button' && [node, ...above].some((el) => has(el, 'if', 'else-if', 'else', 'for', 'show')) && !guarded(node, above)) bare = true
      })
      return bare
    })
    expect(found.map(nameOf).sort()).toEqual(Object.keys(OWN))
  })

  it('一個接一個關掉的標籤、分頁、提示：連著按照常', () => {
    const rapid = files.flatMap((f) => {
      const names: string[] = []
      walk(trees.get(f), (node) => {
        if (directives(node, 'tap-guard').some((d) => d.exp?.loc.source === 'false')) names.push(`${nameOf(f)} <${node.tag}>`)
        expect(attr(node, 'v-tap-guard')).toBeUndefined()
      })
      return names
    })
    expect(rapid.sort()).toEqual(['ChptActiveFilters <button>', 'ChptInputTag <button>', 'ChptSelect <button>', 'ChptTabs <button>', 'ChptTag <button>', 'ChptToast <button>'])
  })
})
