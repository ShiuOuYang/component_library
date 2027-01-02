import { describe, expect, it } from 'vitest'
import { files, has, kindsOf, nameOf, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 一排可以勾很多個的，按住 Shift 就能勾一整段（shared/useRangeCheck.ts）。
 * 有的清單可以、有的不行，使用者要一個一個試；新的元件忘了接時，在這裡就看得出來
 */

/** 用 v-for 畫出來的勾選框；每一個都要自己確認、或不是在挑項目的不算 */
const ONE_BY_ONE: Record<string, string> = {
  ChptAuditTrail: '只能挑兩筆來比較',
  ChptDualVerify: '覆核要一項一項確認',
  ChptQueryBuilder: '每個條件群組自己的「不符合」開關',
}
function checklists(tree: Node | undefined): number[] {
  const found: number[] = []
  walk(tree, (node, above) => {
    if (node.tag === 'input' && kindsOf(node).includes('checkbox') && [...above, node].some((n) => has(n, 'for'))) found.push(node.loc.start.line)
  })
  return found
}
const library = files.filter((f) => f.startsWith('src/components/library/'))

describe('勾選清單按住 Shift 勾一整段', () => {
  it('每一份勾選清單都接了 useRangeCheck', () => {
    const lists = library.filter((f) => checklists(trees.get(f)).length && !ONE_BY_ONE[nameOf(f)])
    expect(lists.filter((f) => !/\buseRangeCheck\b/.test(sources.get(f)!) || !/="[\w.[\]]+\.bind"/.test(sources.get(f)!)).map((f) => `${f}:${checklists(trees.get(f))}`)).toEqual([])
    expect(lists.length).toBeGreaterThan(6)
  })

  it('不用接的那幾個還在，也真的沒接', () => {
    const named = new Map(library.map((f) => [nameOf(f), f]))
    for (const name of Object.keys(ONE_BY_ONE)) {
      expect(checklists(trees.get(named.get(name)!)).length, name).toBeGreaterThan(0)
      expect(sources.get(named.get(name)!), name).not.toMatch(/useRangeCheck/)
    }
  })

  it('檢查的方法有效', () => {
    const sfc = (template: string) => treeOf(`<template>\n${template}\n</template>`)
    expect(checklists(sfc('<li v-for="a in b"><label><input type="checkbox" /></label></li>'))).toEqual([2])
    expect(checklists(sfc(`<input v-for="a in b" :type="many ? 'checkbox' : 'radio'" />`))).toEqual([2])
    expect(checklists(sfc('<input type="checkbox" /><li v-for="a in b"><input type="radio" /></li>'))).toEqual([])
  })
})
