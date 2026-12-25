import { describe, expect, it } from 'vitest'
import { attr, directives, files, sources, treeOf, walk } from '../shared/templates'

/**
 * 有框線就要寫顏色（border-stroke-light、border-stroke-default …）。
 * 只寫 `border` 的話是 Tailwind 預設的淺灰：淺色模式下剛好看不出來，切到深色變成一圈亮白的線。
 * 只寫一邊的顏色（border-l-success-500）也算漏寫，另外三邊還是預設的
 */
const token = (name: string) => new RegExp(`(?:^|[\\s'"\`:])${name}(?=$|[\\s'"\`])`)
const ALL_SIDES = token('border(?:-[248])?')
const ONE_SIDE = token('border-[trblxyse](?:-[248])?')
const DIVIDED = token('divide-[xy](?:-[248])?')
/** 不是顏色的 border-… */
const NOT_COLOR = '(?![trblxyse](?:-|\\b)|\\d|solid\\b|dashed\\b|dotted\\b|none\\b|collapse\\b|separate\\b|spacing-)'
const ANY_COLOR = new RegExp(`\\bborder-(?:[trblxyse]-)?${NOT_COLOR}[a-z[$]`)
const FULL_COLOR = new RegExp(`\\bborder-${NOT_COLOR}[a-z[$]`)
const DIVIDED_COLOR = /\bdivide-(?![xy]\b|\d)[a-z[]/
const STYLED = /border(?:-?(?:left|right|top|bottom))?(?:-?color)?['"]?\s*:/i

function bareBorders(source: string): string[] {
  const found: string[] = []
  /** 算出來的 class、style，連同用到的常數與函式（一層一層往下找） */
  const spread = (expression = ''): string => {
    const seen = new Set<string>()
    const parts = [expression]
    for (const part of parts) {
      for (const [name] of part.matchAll(/[A-Za-z_]\w*/g)) {
        if (seen.has(name)) continue
        seen.add(name)
        const defined = new RegExp(`(?:const|function) ${name}\\b[^]*?(?=\\n(?:const|function|/\\*\\*|</script>|\\n))`).exec(source)
        if (defined) parts.push(defined[0])
      }
    }
    return parts.join('\n')
  }
  walk(treeOf(source), (node) => {
    const own = `${attr(node, 'class') ?? ''} ${directives(node, 'bind', 'class')[0]?.exp?.loc.source ?? ''}`
    const isFull = ALL_SIDES.test(own)
    if (!isFull && !ONE_SIDE.test(own) && !DIVIDED.test(own)) return
    const color = DIVIDED.test(own) ? DIVIDED_COLOR : isFull ? FULL_COLOR : ANY_COLOR
    if (color.test(own) || STYLED.test(attr(node, 'style') ?? '')) return
    if (color.test(spread(directives(node, 'bind', 'class')[0]?.exp?.loc.source)) || STYLED.test(spread(directives(node, 'bind', 'style')[0]?.exp?.loc.source))) return
    // 或是寫在 <style> 裡
    if (own.split(/\s+/).some((name) => /^[a-z][\w-]*$/i.test(name) && new RegExp(`\\.${name}\\b[^{}]*\\{[^}]*border(?:-color)?:`).test(source))) return
    found.push(`${node.loc.start.line} <${node.tag}>`)
  })
  return found
}

describe('框線的顏色', () => {
  it('有框線的都寫了顏色，深色模式才不會變成亮白的線', () => {
    expect(files.flatMap((f) => bareBorders(sources.get(f)!).map((at) => `${f}:${at}`))).toEqual([])
  })

  it('檢查的方法有效', () => {
    const sfc = (template: string, script = '', style = '') => `<template>\n${template}\n</template>\n<script setup lang="ts">\n${script}\n</script>\n<style scoped>\n${style}\n</style>`
    const TONES = "const TONES = { ok: { line: 'border-stroke-light' } }\n\nconst look = (k) => TONES[k]\nconst tone = (k) => look(k)\n\nconst side = (k) => 'border-l-4 border-l-success-500'\n\nconst card = (s) => ({ borderColor: s.color })\n"
    // 沒寫、只寫一邊、只寫線條的樣子
    expect(bareBorders(sfc('<div><p class="border p-2" /><a class="border" :class="side(k)" /><b class="border-2 border-dashed" /><i class="border-t" /><u class="divide-y" /></div>', TONES))).toEqual(['2 <p>', '2 <a>', '2 <b>', '2 <i>', '2 <u>'])
    expect(bareBorders(sfc('<div><p class="border border-stroke-light" /><a class="border" :class="tone(k).line" /><b class="border-2" :style="card(s)" /><i class="border-t border-stroke-light" /><u class="divide-y divide-stroke-light" /></div>', TONES))).toEqual([])
    expect(bareBorders(sfc('<div><p class="border border-l-4 border-stroke-light border-l-danger" /><a class="border-b" style="border-color: #fff" /><b class="corner border-t-4" /><i :class="on ? \'border border-accent\' : \'\'" /></div>', '', '.corner { border-color: white }'))).toEqual([])
  })
})
