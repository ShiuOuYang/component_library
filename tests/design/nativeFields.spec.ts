import { describe, expect, it } from 'vitest'
import { attr, directives, files, isTyped, sources, treeOf, walk } from '../shared/templates'

/**
 * 自己寫的輸入框、下拉框要有底色（bg-surface-primary）。
 * 沒寫的話是瀏覽器預設的：淺色模式下剛好是白的，看不出來；切到深色變成灰的，跟旁邊的欄位不一樣
 */
function noBackground(source: string): string[] {
  const found: string[] = []
  const has = (text = '') => /(?:^|[\s'"`:])bg-/.test(text)
  walk(treeOf(source), (node) => {
    if (node.tag !== 'select' && !isTyped(node)) return
    const own = attr(node, 'class') ?? ''
    const bound = directives(node, 'bind', 'class')[0]?.exp?.loc.source ?? ''
    // class 寫在 script 的常數、函式裡
    const named = (bound.match(/[A-Za-z_]\w*/g) ?? []).some((name) => has(new RegExp(`(?:const|function) ${name}\\b[^]*?(?=\\n(?:const|function|/\\*\\*|</script>|\\n))`).exec(source)?.[0]))
    // 或是 <style> 裡
    const styled = own.split(/\s+/).some((name) => name && new RegExp(`\\.${name}\\b[^{}]*\\{[^}]*(?:background|@apply[^;]*\\sbg-)`).test(source))
    if (!has(own) && !has(bound) && !named && !styled && !/\bsr-only\b/.test(own)) found.push(`${node.loc.start.line} <${node.tag}>`)
  })
  return found
}

describe('原生的輸入框、下拉框', () => {
  it('有自己的底色，深色模式才不會是瀏覽器的灰底', () => {
    expect(files.flatMap((f) => noBackground(sources.get(f)!).map((at) => `${f}:${at}`))).toEqual([])
  })

  it('檢查的方法有效', () => {
    const sfc = (template: string, script = '', style = '') => `<template>\n${template}\n</template>\n<script setup lang="ts">\n${script}\n</script>\n<style scoped>\n${style}\n</style>`
    expect(noBackground(sfc('<div><input class="border"><select class="border" /><textarea :class="size" /></div>', "const size = 'px-2'\nconst other = 'bg-surface-primary'"))).toEqual(['2 <input>', '2 <select>', '2 <textarea>'])
    expect(noBackground(sfc('<div><input class="border bg-transparent"><select :class="on ? \'bg-surface-primary\' : \'\'" /><textarea :class="[box, \'p-1\']" /></div>', "const box =\n  'px-2 bg-surface-primary'"))).toEqual([])
    expect(noBackground(sfc('<div><input type="checkbox"><input class="cell"><input class="sr-only"></div>', '', '.cell:focus, .cell { padding: 0; background: none }'))).toEqual([])
    expect(noBackground(sfc('<div><input class="a"><input class="b"></div>', '', '.a { @apply px-2 bg-surface-primary; }\n.b { @apply px-2; }'))).toEqual(['2 <input>'])
  })
})
