import { describe, expect, it } from 'vitest'
import { attr, directives, files, has, modifiersOf, treeOf, trees, walk, type Node } from './templates'

/**
 * 浮出的面板不會被外面的框切掉、不會被別的東西蓋住（docs/DESIGN_SYSTEM.md「浮出的面板」）。
 * 新的元件忘了寫時，在這裡就看得出來
 */

const ELEMENT = 1
const wordsOf = (node: Node): string[] =>
  [attr(node, 'class') ?? '', ...directives(node, 'bind', 'class').map((p) => p.exp?.loc.source ?? '')].join(' ').split(/[\s'"`{}()[\],?]+/).filter(Boolean)
const BESIDE = /^(top|bottom|left|right)-full$/
const scan = (check: (tree: Node | undefined) => string[]) => files.flatMap((f) => check(trees.get(f)).map((x) => `${f}:${x}`))
const lineOf = (node: Node) => node.loc.start.line
const elementsIn = (node: Node): Node[] => (node.children ?? []).filter((c) => c.type === ELEMENT)

/** 跟著按鈕浮出來的面板：沒有 v-stay-in-view 的，在畫面底部、對話框、表格、卡片裡會被切掉 */
function loosePanels(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    const words = wordsOf(node)
    if (!words.includes('absolute') || has(node, 'stay-in-view')) return
    const isPanel = words.some((w) => w === 'z-dropdown' || w === 'z-popover') || (words.some((w) => /^shadow-(md|lg|xl|2xl)$/.test(w)) && words.some((w) => BESIDE.test(w)))
    if (isPanel) found.push(`${lineOf(node)}`)
  })
  return found
}

/** 用了 v-stay-in-view 的：照它要的方式寫 */
function wrongPanels(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node, above) => {
    if (!has(node, 'stay-in-view')) return
    const say = (what: string) => found.push(`${lineOf(node)} ${what}`)
    const words = wordsOf(node)
    // 位置在 script 裡算好的（placement）看不出來，不算
    const isComputed = directives(node, 'bind', 'class').some((p) => /placement/i.test(p.exp?.loc.source ?? ''))
    if (!words.includes('absolute') || !(isComputed || words.some((w) => BESIDE.test(w)))) say('位置用 class 寫（absolute top-full …）')
    const isFull = modifiersOf(directives(node, 'stay-in-view')[0]).includes('full')
    if (words.includes('w-full') !== isFull) say('w-full 要跟 .full 一起')
    if (directives(node, 'bind', 'style').some((p) => /\b(left|top|right|bottom|height|maxHeight|position|translate)\b/.test(p.exp?.loc.source ?? ''))) say(':style 的位置、高度會被蓋掉')
    const order = node.props!.map((p) => p.name)
    if (order.includes('show') && order.indexOf('show') > order.indexOf('stay-in-view')) say('v-show 要寫在前面')
    if (!above.some((p) => wordsOf(p).some((w) => /^(relative|absolute|fixed|sticky)$/.test(w)))) say('外面要有一層 relative')
    // 縮矮時要是裡面那一塊在捲，標題、按鈕才留得住
    walk(node, (inner) => {
      if (inner !== node && wordsOf(inner).some((w) => /^overflow(-y)?-(auto|scroll)$/.test(w)) && !words.includes('flex')) say('裡面有自己捲的一塊：面板用 flex')
    })
  })
  return found
}

/** ChptPopover 的內容裡有自己捲的清單：最外層要標 data-fill，畫面矮時才是清單在縮，不會有兩條捲軸 */
function doubleScrolls(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag !== 'ChptPopover') return
    const content = elementsIn(node).filter((c) => directives(c, 'slot', 'content').length)
    for (const root of content.flatMap(elementsIn)) {
      let scrolls = false
      walk(root, (inner) => {
        if (wordsOf(inner).some((w) => /^overflow(-y)?-(auto|scroll)$/.test(w))) scrolls = true
      })
      if (scrolls && attr(root, 'data-fill') === undefined) found.push(`${lineOf(root)}`)
    }
  })
  return found
}

/** 放到 <body> 的浮層：打開它的面板可能在最上層，沒有 v-top-layer 就會被蓋住 */
function buriedLayers(tree: Node | undefined): string[] {
  const found: string[] = []
  const look = (node: Node): void => {
    for (const child of elementsIn(node)) {
      const words = wordsOf(child)
      if (has(child, 'top-layer') || words.includes('sr-only')) continue
      // 只是包在外面的：看裡面
      if (!words.includes('fixed') && elementsIn(child).length) look(child)
      else found.push(`${lineOf(child)} <${child.tag}>`)
    }
  }
  walk(tree, (node) => {
    if (node.tag === 'Teleport') look(node)
  })
  return found
}

describe('浮出的面板', () => {
  it('跟著按鈕的有 v-stay-in-view', () => {
    expect(scan(loosePanels)).toEqual([])
  })
  it('照 v-stay-in-view 要的方式寫', () => {
    expect(scan(wrongPanels)).toEqual([])
  })
  it('ChptPopover 裡的清單有 data-fill', () => {
    expect(scan(doubleScrolls)).toEqual([])
  })
  it('放到 <body> 的有 v-top-layer', () => {
    expect(scan(buriedLayers)).toEqual([])
  })
})

describe('檢查的方法有效', () => {
  const run = (check: (tree: Node | undefined) => string[], html: string) => check(treeOf(`<template>\n${html}\n</template>`))
  it('跟著按鈕的', () => {
    expect(run(loosePanels, '<div class="absolute z-dropdown" />')).toEqual(['2'])
    expect(run(loosePanels, '<div class="absolute top-full mt-1 shadow-lg" />')).toEqual(['2'])
    expect(run(loosePanels, '<div v-stay-in-view class="absolute top-full z-dropdown" />\n<b class="absolute top-full" />')).toEqual([])
  })
  it('寫法', () => {
    const panel = (rest: string, inner = '') => `<p class="relative"><i ${rest}>${inner}</i></p>`
    expect(run(wrongPanels, panel('v-show="a" v-stay-in-view.full class="absolute top-full w-full flex"', '<ul class="overflow-auto" />'))).toEqual([])
    expect(run(wrongPanels, panel('v-stay-in-view class="absolute" style="top: 100%"'))).toEqual(['2 位置用 class 寫（absolute top-full …）'])
    expect(run(wrongPanels, panel('v-stay-in-view class="absolute top-full w-full"'))).toEqual(['2 w-full 要跟 .full 一起'])
    expect(run(wrongPanels, panel('v-stay-in-view class="absolute top-full" :style="{ left: x, width: y }"'))).toEqual(['2 :style 的位置、高度會被蓋掉'])
    expect(run(wrongPanels, panel('v-stay-in-view v-show="a" class="absolute top-full"'))).toEqual(['2 v-show 要寫在前面'])
    expect(run(wrongPanels, '<p><i v-stay-in-view class="absolute top-full" /></p>')).toEqual(['2 外面要有一層 relative'])
    expect(run(wrongPanels, panel('v-stay-in-view class="absolute top-full"', '<ul class="overflow-y-auto" />'))).toEqual(['2 裡面有自己捲的一塊：面板用 flex'])
  })
  it('ChptPopover 的內容、放到 <body> 的', () => {
    expect(run(doubleScrolls, '<ChptPopover><template #content><div><ul class="overflow-auto" /></div></template></ChptPopover>')).toEqual(['2'])
    expect(run(doubleScrolls, '<ChptPopover><template #content><ul data-fill class="overflow-auto" /></template></ChptPopover>')).toEqual([])
    expect(run(buriedLayers, '<Teleport to="body"><Transition><div v-if="a" class="fixed"><b /></div></Transition><p v-top-layer /></Teleport>')).toEqual(['2 <div>'])
    expect(run(buriedLayers, '<Teleport to="body"><div><p v-top-layer class="fixed" /><p class="fixed sr-only" /><i class="z-toast fixed" /></div></Teleport>')).toEqual(['2 <i>'])
  })
})
