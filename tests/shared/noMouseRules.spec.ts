import { readdirSync, readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'
import postcss, { type AtRule, type Rule } from 'postcss'
import { describe, expect, it } from 'vitest'
import { attr, directives, files, has, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 沒有滑鼠也看得到、點得到（docs/DESIGN_SYSTEM.md「手指按得到」「只給螢幕閱讀器的文字」）。
 * 新的元件忘了寫時，在這裡就看得出來
 */

/** 元素上寫到的 class：class="…"，以及 :class 裡的字串 */
const wordsOf = (node: Node): string[] =>
  [attr(node, 'class') ?? '', ...directives(node, 'bind', 'class').map((p) => p.exp?.loc.source ?? '')].join(' ').split(/[\s'"`{}()[\],?]+/).filter(Boolean)
const styleOf = (source: string) => parse(source).descriptor.styles.map((s) => s.content).join('\n')
/** 四百多個檔案：先取好，不算在單一測試的時間裡 */
const styles = new Map([...sources].map(([f, source]) => [f, styleOf(source)]))
type Check = (tree: Node | undefined, css: string) => string[]
/** 每個檔案跑一次檢查，回傳「檔名:行號 說明」 */
const scan = (check: Check, skip: string[] = []) => files.filter((f) => !skip.some((s) => f.endsWith(s))).flatMap((f) => check(trees.get(f), styles.get(f)!).map((x) => `${f}:${x}`))

/** 沒包在 @media (hover: hover) 裡的 :hover：手指點過之後，hover 的樣子會一直留著，直到點別的地方 */
function stickyHovers(css: string): string[] {
  const found: string[] = []
  // 兩個檔案是 SCSS：拿掉 // 註解就能照 CSS 讀
  postcss.parse(css.replace(/(^|\s)\/\/.*$/gm, '$1')).walkRules((rule) => {
    if (!rule.selector.includes(':hover')) return
    // 捲軸沒有手指的問題；這兩條是取消 hover 樣子的
    if (/scrollbar-thumb:hover|virtual-spacer|expand-row/.test(rule.selector)) return
    for (let up = rule.parent as AtRule | Rule | undefined; up; up = up.parent as AtRule | Rule | undefined) if (up.type === 'atrule' && up.params.includes('hover: hover')) return
    found.push(rule.selector.replace(/\s+/g, ' '))
  })
  return found
}

/** 滑鼠滑過才出現的東西：沒有滑鼠的裝置要一直看得到，鍵盤移到時也要出現 */
function hoverOnly(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    const words = wordsOf(node)
    const reveals = words.some((w) => /^(group-|peer-)?hover(\/\w+)?:(opacity-(?!0$)|visible$|block$|flex$|inline-flex$)/.test(w))
    if (!reveals || !words.some((w) => w === 'opacity-0' || w === 'invisible' || w === 'hidden')) return
    // 蓋滿整格的按鈕，滑過只是變色；選取之後（!flex）也會出現的，點一下就看得到
    if (words.includes('inset-0') || words.some((w) => /^!(flex|block|opacity)/.test(w))) return
    if (!words.some((w) => /^(no-hover|pointer-coarse):/.test(w))) found.push(`${node.loc.start.line} 沒有滑鼠時看不到`)
    if (!words.some((w) => /^(group-|peer-)?focus(-within|-visible)?(\/\w+)?:/.test(w))) found.push(`${node.loc.start.line} 鍵盤移到時看不到`)
  })
  return found
}

const POSITIONED = /^(?:[\w-]+:)*(relative|absolute|fixed|sticky|sr-only-parent)$/
/**
 * sr-only 是絕對定位：外面沒有定位的元素時，位置是相對整份文件算的。
 * 內容區自己捲的版面會多出一大段空白，藏起來的 checkbox 一得到焦點，整頁就捲到那裡去
 */
function looseSrOnly(tree: Node | undefined, css: string): string[] {
  // scoped CSS 裡自己定位的 class
  const own = new Set([...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => /position:\s*(relative|absolute|fixed|sticky)/.test(m[2])).flatMap((m) => [...m[1].matchAll(/\.([\w-]+)/g)].map((c) => c[1])))
  const positioned = (node: Node) => wordsOf(node).some((w) => POSITIONED.test(w) || own.has(w)) || directives(node, 'bind', 'style').some((p) => /position|transform/.test(p.exp?.loc.source ?? ''))
  const found: string[] = []
  walk(tree, (node, above) => {
    const words = wordsOf(node)
    // 圖表的隱藏資料表：最外層就是 sr-only，看用它的圖表
    if ((!words.includes('sr-only') && node.tag !== 'ChartHiddenTable') || words.includes('fixed')) return
    if (!above.some(positioned)) found.push(`${node.loc.start.line} <${node.tag}>`)
  })
  return found
}

/** 用 CSS 定位的浮出面板：靠近畫面邊緣時要推回來，手機上才不會有一半在畫面外 */
function loosePanels(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    const words = wordsOf(node)
    if (words.includes('absolute') && words.some((w) => w === 'z-dropdown' || w === 'z-popover') && !has(node, 'stay-in-view')) found.push(`${node.loc.start.line}`)
  })
  return found
}

/** 只寫了 sm:/md: 欄數的 grid：手機上是一欄 auto，會被裡面最寬的東西撐開 */
function stretchyGrids(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    const words = wordsOf(node)
    if (words.includes('grid') && words.some((w) => /^(sm|md|lg|xl|2xl):grid-cols-/.test(w)) && !words.some((w) => /^(grid-cols-|grid-flow-col|auto-cols-)/.test(w))) found.push(`${node.loc.start.line}`)
  })
  return found
}

/** 看得出來比 24px 矮的按鈕：要加 touch-target*，手指才按得到 */
function tinyButtons(tree: Node | undefined, css: string): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag !== 'button' || directives(node, 'bind', 'style').length) return
    const words = wordsOf(node)
    // 給鍵盤、螢幕報讀器用的，手指按的是外面整塊
    if (words.includes('sr-only')) return
    if (words.some((w) => /^touch-target/.test(w) || /^(pointer-coarse:)?before:-inset/.test(w) || /^pointer-coarse:(min-h|h|py|p)-/.test(w))) return
    const small = words.find((w) => /^(h|size)-(3|3\.5|4|5)$|^py?-(0|px|0\.5)$/.test(w) && !words.some((x) => /^(min-h|h)-(control|[6-9]|\d\d)/.test(x)))
    // 大小寫在 :class、:style、scoped CSS 裡的看不出來，不算
    const elsewhere = directives(node, 'bind', 'class').length > 0
    const styled = words.some((w) => css.includes(`.${w} {`) || css.includes(`.${w},`))
    const sized = words.some((w) => /^(min-)?h-|^size-|^py?-|^inset-|^aspect-/.test(w))
    // 清單的一列（好幾行內容）本來就夠高
    const row = words.includes('text-left')
    if (small || (!sized && !elsewhere && !styled && !row)) found.push(`${node.loc.start.line} ${small ?? '沒有高度'}`)
  })
  return found
}

describe('沒有滑鼠也看得到、點得到', () => {
  it(':hover 的樣子只在有滑鼠時套用', () => {
    const css = (readdirSync('src/styles') as string[]).filter((f) => f.endsWith('.css')).map((f) => `src/styles/${f}`)
    expect(css.length).toBeGreaterThan(2)
    const all = [...styles, ...css.map((f) => [f, readFileSync(f, 'utf8')])]
    expect(all.flatMap(([f, text]) => stickyHovers(text).map((s) => `${f}: ${s}`))).toEqual([])
    expect(all.filter(([, text]) => /@media \(hover: hover\) and \(pointer: fine\)/.test(text)).length).toBeGreaterThan(20)
  })

  it('滑過才出現的按鈕，沒有滑鼠時一直看得到、鍵盤移到時也看得到', () => {
    expect(scan(hoverOnly)).toEqual([])
  })

  it('sr-only 外面有定位的元素', () => {
    expect(scan(looseSrOnly, ['ChartHiddenTable.vue'])).toEqual([])
  })

  it('浮出面板會留在畫面裡', () => {
    // ChptPopover 自己量位置
    expect(scan(loosePanels, ['ChptPopover.vue'])).toEqual([])
  })

  it('grid 有手機的欄數', () => {
    expect(scan(stretchyGrids)).toEqual([])
  })

  it('矮的按鈕有加大手指能按的範圍', () => {
    expect(scan(tinyButtons)).toEqual([])
  })
})

describe('檢查的方法有效', () => {
  const run = (check: Check, html: string, css = '') => check(treeOf(`<template>\n${html}\n</template>`), css)
  it(':hover', () => {
    expect(stickyHovers('.a:hover { color: red }')).toEqual(['.a:hover'])
    expect(stickyHovers('@media (hover: hover) and (pointer: fine) { .a:hover { color: red } }')).toEqual([])
    expect(stickyHovers('.x::-webkit-scrollbar-thumb:hover { color: red }')).toEqual([])
  })
  it('滑過才出現', () => {
    expect(run(hoverOnly, '<b class="opacity-0 group-hover:opacity-100" />')).toEqual(['2 沒有滑鼠時看不到', '2 鍵盤移到時看不到'])
    expect(run(hoverOnly, '<b class="opacity-0 group-hover:opacity-100 no-hover:opacity-100 focus-visible:opacity-100" />')).toEqual([])
    expect(run(hoverOnly, '<b class="hover:opacity-80" />')).toEqual([])
  })
  it('sr-only', () => {
    expect(run(looseSrOnly, '<div><i class="sr-only" /></div>')).toEqual(['2 <i>'])
    expect(run(looseSrOnly, '<div class="sr-only-parent"><p><i class="sr-only" /></p></div>')).toEqual([])
    expect(run(looseSrOnly, '<div class="box"><i class="sr-only" /></div>', '.box { position: relative }')).toEqual([])
    expect(run(looseSrOnly, '<i class="sr-only fixed" />')).toEqual([])
  })
  it('浮出面板、grid', () => {
    expect(run(loosePanels, '<div class="absolute z-dropdown" />')).toEqual(['2'])
    expect(run(loosePanels, '<div v-stay-in-view class="absolute z-dropdown" />')).toEqual([])
    expect(run(stretchyGrids, '<div class="grid md:grid-cols-2" />')).toEqual(['2'])
    expect(run(stretchyGrids, '<div class="grid grid-cols-1 md:grid-cols-2" />')).toEqual([])
  })
  it('矮的按鈕', () => {
    expect(run(tinyButtons, '<button class="h-5">x</button>')).toEqual(['2 h-5'])
    expect(run(tinyButtons, '<button class="sr-only">x</button>')).toEqual([])
    expect(run(tinyButtons, '<button class="text-xs">x</button>')).toEqual(['2 沒有高度'])
    expect(run(tinyButtons, '<button class="touch-target h-5">x</button>\n<button class="h-control-xs p-0">x</button>\n<button class="py-1.5">x</button>')).toEqual([])
    expect(run(tinyButtons, '<button class="tb-btn">x</button>', '.tb-btn { height: 28px }')).toEqual([])
  })
})
