import { describe, expect, it } from 'vitest'
import { attr, directives, files, isTyped, sources, treeOf, walk, type Node } from '../shared/templates'
import { classReader, type Classes } from '../shared/classes'

/** 模板裡的文字、{{ }} */
const TEXT = 2
const INTERPOLATION = 5

/**
 * 有自己的底色，字也要有自己的顏色（text-content-primary 或其他角色）。
 * 沒寫的話，字是跟著網頁的：這裡的網頁剛好是同一個顏色，看不出來；
 * 放到深色底、白字的看板頁，就變成白底白字
 */
const BACKGROUND = /(?<![\w:-])bg-(?:surface-(?:primary|secondary|tertiary|muted|highlighted)|(?:accent|success|warning|danger|info)-(?:solid|subtle)|white|black|neutral-\d+)(?:\/(?:[5-9]\d|100))?(?![\w/-])/
const COLOR = /(?<![\w:-])text-(?:content|accent|success|warning|danger|info|white|black|chart|stroke|surface|[a-z]+-\d{2,3})(?![a-z])/

/** 每一種走法都有字色 */
function hasColor({ fixed, parts }: Classes): boolean {
  if (COLOR.test(fixed.text) || parts.some((choices) => choices.every((together) => together.some((p) => COLOR.test(p.text))))) return true
  if (BACKGROUND.test(fixed.text)) return false
  const painted = parts.flat().filter((together) => together.some((p) => BACKGROUND.test(p.text)))
  return painted.length > 0 && painted.every((together) => together.some((p) => COLOR.test(p.text)))
}
/** 行內樣式有字色；寫在 script 裡的看它的內容 */
function styled(node: Node, source: string): boolean {
  const style = directives(node, 'bind', 'style')[0]?.exp?.loc.source ?? attr(node, 'style') ?? ''
  const named = [...style.matchAll(/(?<![.\w'])[A-Za-z_]\w*/g)].map(([name]) => new RegExp(`(?:const|function) ${name}\\b[^]*?(?=\\n(?:const|function|/\\*\\*|</script>|\\n))`).exec(source)?.[0] ?? '')
  return [style, ...named].some((text) => /(?:^|[{,;\s'"])color\b['"\s]*:/.test(text))
}
/** 直接寫在裡面的字；{{ ' ' }} 只是空格 */
const isWords = (child: Node): boolean =>
  (child.type === INTERPOLATION && !/^{{\s*'\s*'\s*}}$/.test((child.loc as unknown as { source: string }).source)) || (child.type === TEXT && Boolean((child as unknown as { content: string }).content.trim()))

/** 有底色、裡面的字卻跟著網頁顏色的元素：「行號 <標籤>」 */
function borrowed(source: string): string[] {
  const read = classReader(source)
  const seen = new Map<Node, Classes>()
  const look = (node: Node) => seen.get(node) ?? seen.set(node, read(node)).get(node)!
  /** 裡面有字，或是會放別人給的內容 */
  const holdsText = (node: Node): boolean => {
    if (/\bsr-only\b/.test(attr(node, 'class') ?? '')) return false
    if (node.tag === 'slot' || node.tag === 'select' || isTyped(node)) return true
    if (node.tag === 'ChptIcon') {
      const { fixed, parts } = read(node, 'color')
      return [fixed, ...parts.flat(2)].some((p) => p.text === 'current')
    }
    // 寫在別的元件裡的字，顏色由那個元件決定
    return !/^Chpt/.test(node.tag ?? '') && (node.children ?? []).some(isWords)
  }
  const found = new Set<Node>()
  walk(treeOf(source), (node, above) => {
    if (!holdsText(node)) return
    const chain = [...above, node]
    if (chain.some((n) => styled(n, source) || hasColor(look(n)))) return
    const outer = chain.find((n) => [look(n).fixed, ...look(n).parts.flat(2)].some((p) => BACKGROUND.test(p.text)))
    if (outer) found.add(outer)
  })
  return [...found].map((node) => `${node.loc.start.line} <${node.tag}>`)
}

describe('底色和字色', () => {
  it('有自己的底色，字也有自己的顏色，不會跟著網頁變成白底白字', () => {
    expect(files.flatMap((file) => borrowed(sources.get(file)!).map((where) => `${file}:${where}`))).toEqual([])
  }, 20_000)

  it('檢查的方法有效', () => {
    const find = (template: string, script = '') => borrowed(`<template>\n${template}\n</template>\n<script setup lang="ts">\n${script}\n</script>`)
    // 沒有字色：直接寫的字、插槽、下拉框、跟著外層的圖示
    expect(find('<div class="bg-surface-primary">字</div>')).toEqual(['2 <div>'])
    expect(find('<div class="bg-surface-primary"><p>{{ name }}</p><p>兩段字只算一處</p></div>')).toEqual(['2 <div>'])
    expect(find('<section class="bg-white"><slot /></section>')).toEqual(['2 <section>'])
    expect(find('<select class="bg-surface-primary" />')).toEqual(['2 <select>'])
    expect(find(`<p class="bg-surface-primary"><ChptIcon :color="ok ? 'success' : 'current'">check</ChptIcon></p>`)).toEqual(['2 <p>'])
    // 只有一種情況有字色：停用時灰的，平常沒寫
    expect(find(`<input class="border" :class="off ? 'bg-surface-tertiary text-content-disabled' : 'bg-surface-primary'">`)).toEqual(['2 <input>'])
    expect(find('<p :class="TONE[kind]">字</p>', "const TONE = { ok: 'bg-success-subtle text-success-on-subtle', none: 'bg-surface-primary' }")).toEqual(['2 <p>'])
    // 有字色：同一層、外層、每一種情況、行內樣式、對照表、prop 的預設值
    expect(find('<div class="bg-surface-primary text-content-primary"><p>字</p></div>')).toEqual([])
    expect(find('<div class="text-content-primary"><p class="bg-surface-secondary">字</p></div>')).toEqual([])
    expect(find(`<input :class="off ? 'bg-surface-tertiary text-content-disabled' : 'bg-surface-primary text-content-primary'">`)).toEqual([])
    expect(find('<p class="bg-surface-primary" :style="look">字</p>', "const look = computed(() => ({ color: tone.value }))")).toEqual([])
    expect(find('<p :class="[size, TONE[kind].panel]">字</p>', "const TONE = { ok: { panel: 'bg-success-subtle text-success-on-subtle' } }")).toEqual([])
    expect(find('<div :class="props.box"><slot /></div>', "const props = withDefaults(defineProps<{ box?: string }>(), { box: 'bg-surface-primary text-content-primary' })")).toEqual([])
    // 不算：沒有字、只給螢幕閱讀器的字、寫在別的元件裡的字、有自己顏色的圖示
    expect(find('<div class="bg-surface-tertiary" />')).toEqual([])
    expect(find('<p class="bg-surface-primary"><span class="sr-only">字</span></p>')).toEqual([])
    expect(find('<p class="bg-surface-primary"><ChptButton>送出</ChptButton><ChptIcon>check</ChptIcon></p>')).toEqual([])
  })
})
