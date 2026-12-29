import { describe, expect, it } from 'vitest'
import { attr, directives, files, nameOf, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 資料更新時，正在做的事不被打斷（docs/DESIGN_SYSTEM.md「資料更新時」）。
 * 前面多一筆、順序變了之後，「第幾個」指到的是別的東西：畫面上的元素、焦點、打到一半的字會換到別筆去。
 * 新的元件忘了時，在這裡就看得出來
 */

const lineOf = (node: Node) => node.loc.start.line
const scriptOf = (source: string) => source.slice(source.indexOf('<script'))
const sourceOf = (node: Node, name: string, arg?: string) => directives(node, name, arg)[0]?.exp?.loc.source ?? ''

/** v-for 的「第幾個」叫什麼：(item, index) in items 的 index；物件的 (value, key, index) 是最後一個 */
function indexOf(node: Node): string {
  const left = /^([\s\S]*?)\s(?:in|of)\s/.exec(sourceOf(node, 'for'))?.[1] ?? ''
  const names = left.replace(/\{[^}]*\}/g, 'item').replace(/[()\s]/g, '').split(',')
  return names.length > 1 ? names[names.length - 1] : ''
}
const uses = (expression: string, name: string) => !!name && new RegExp(`(^|[^.\\w$'"])${name}(?![\\w$'"])`).test(expression)

/** 用順序記元素的 :ref：那個位置換人時，舊的會把新的蓋掉（清空的那一次比較晚到） */
function refsByPlace(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node, above) => {
    const ref = sourceOf(node, 'bind', 'ref')
    if (!ref) return
    const places = [node, ...above].map(indexOf)
    if (places.some((name) => uses(ref, name)) || /\w\[[^\]]+\]\s*=[^=]/.test(ref)) found.push(`${lineOf(node)} :ref="${ref}"`)
  })
  return found
}

/** v-for 裡的 ref="名字" 是一個陣列，順序是掛上去的先後，不是資料的順序：不能用第幾個去拿 */
function refsRead(tree: Node | undefined, script: string): string[] {
  const found: string[] = []
  walk(tree, (node, above) => {
    const name = attr(node, 'ref')
    if (!name || ![node, ...above].some((n) => sourceOf(n, 'for'))) return
    // 只有一個的（v-if 只留一筆）拿 [0]
    const read = new RegExp(`\\b${name}\\.value\\??\\.?\\[(?!0\\])[^\\]]*\\]`).exec(script)
    if (read) found.push(`${lineOf(node)} ${read[0]}`)
  })
  return found
}

/** 只有字和圖示的，換到別筆也看不出來；有可以按的、打字的、外面放進來的內容就會 */
const isLive = (node: Node): boolean =>
  /^(button|input|select|textarea|a|img|video|slot)$/.test(node.tag ?? '') ||
  (/^Chpt/.test(node.tag ?? '') && node.tag !== 'ChptIcon') ||
  attr(node, 'tabindex') !== undefined ||
  directives(node, 'bind', 'tabindex').length > 0

/** 用順序當 key，裡面又有會記住東西的 */
function keysByPlace(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    const index = indexOf(node)
    const key = sourceOf(node, 'bind', 'key')
    // keys[index]：另外算好的，不是順序
    if (!index || !uses(key.replace(/(\w)\[[^\]]*\]/g, '$1'), index)) return
    let live = false
    walk(node, (inner) => (live ||= isLive(inner)))
    if (live) found.push(`${lineOf(node)} :key="${key}"`)
  })
  return found
}

/** 位置固定的（第幾格、第幾欄、左邊右邊本來就是它的身分）；ChptTable 沒有 id 的列，展開也是照順序記的 */
const FIXED_REFS = ['ChptPinInput', 'ChptTable', 'ChptTimePicker', 'ChptTransfer']
const FIXED: Record<string, string> = {
  ChptAuditTrail: '一筆紀錄裡的第幾項，寫好就不會變',
  ChptBreadcrumb: '層級，第幾層就是它的身分',
  ChptCalendar: '第幾週',
  ChptCarousel: '第幾張就是 v-model',
  ChptCascader: '第幾層',
  ChptChecklist: '第幾張照片，只有這裡會加減',
  ChptCollapse: '第幾段就是 v-model',
  ChptContextMenu: '第幾層；選單打開時拍下來的，不會變',
  ChptExcelEditor: '工具列分組、工作表：只有這裡會改',
  ChptHeijunkaBox: '第幾個時段',
  ChptHoodVelocity: '第幾個量測點',
  ChptIlluminanceSurvey: '第幾個量測點',
  ChptMasterDetail: '沒有給 key 的列才用順序',
  ChptNoiseDose: '第幾段，使用者自己填的',
  ChptPivotTable: '第幾個數值欄',
  ChptRichTextEditor: '工具列的分隔線',
  ChptSafetyCross: '第幾天',
  ChptTable: '表頭第幾層',
  ChptTabs: '沒有給 key 的分頁才用順序',
  ChptTrayMap: '第幾排穴位',
}

const scan = (check: (tree: Node | undefined, source: string) => string[]) =>
  files.flatMap((f) => check(trees.get(f), sources.get(f)!).map((x) => ({ name: nameOf(f), at: `${f}:${x}` })))

describe('資料更新時認的是哪一筆，不是第幾個', () => {
  it('v-for 裡的 :ref 不用順序記；ref="名字" 不用順序拿', () => {
    const byPlace = scan(refsByPlace)
    expect(byPlace.filter((x) => !FIXED_REFS.includes(x.name)).map((x) => x.at)).toEqual([])
    expect(FIXED_REFS.filter((name) => !byPlace.some((x) => x.name === name))).toEqual([])
    expect(scan((tree, source) => refsRead(tree, scriptOf(source))).map((x) => x.at)).toEqual([])
  })

  it('裡面有按鈕、輸入框、插槽的列不用順序當 key（沒有 id 的用 useRowKeys）', () => {
    // 圖表有自己的測試（tests/charts/live*.spec.ts）
    const byPlace = scan(keysByPlace).filter((x) => !x.at.includes('/charts/'))
    expect(byPlace.filter((x) => !(x.name in FIXED)).map((x) => x.at)).toEqual([])
    // 改好了的就從清單拿掉
    expect(Object.keys(FIXED).filter((name) => !byPlace.some((x) => x.name === name))).toEqual([])
  })

  it('檢查真的抓得到', () => {
    const tree = (html: string) => treeOf(`<template>${html}</template>`)
    expect(refsByPlace(tree('<ul><li v-for="(x, i) in xs" :key="x.id" :ref="(el) => setEl(i, el)" /></ul>'))).toHaveLength(1)
    expect(refsByPlace(tree('<ul><li v-for="i in 6" :key="i" :ref="(el) => (cells[i - 1] = el)" /></ul>'))).toHaveLength(1)
    expect(refsByPlace(tree('<ul><li v-for="(x, i) in xs" :key="x.id"><b :ref="(el) => put(el, x.id, i)" /></li></ul>'))).toHaveLength(1)
    expect(refsByPlace(tree('<ul><li v-for="(x, i) in xs" :key="x.id" :ref="(el) => setEl(x.id, el)">{{ i }}</li></ul>'))).toEqual([])
    const rows = tree('<ul><li v-for="x in xs" :key="x" ref="rows" /></ul>')
    expect(refsRead(rows, 'rows.value[index].focus()')).toHaveLength(1)
    expect(refsRead(rows, 'rows.value?.[at + 1]?.focus()')).toHaveLength(1)
    expect(refsRead(rows, 'rows.value?.[0]?.focus(); rows.value.find((el) => el.id === id)')).toEqual([])
    expect(refsRead(tree('<div ref="rows" />'), 'rows.value[index]')).toEqual([])
    expect(keysByPlace(tree('<ul><li v-for="(x, i) in xs" :key="i"><button>{{ x }}</button></li></ul>'))).toHaveLength(1)
    expect(keysByPlace(tree('<ul><li v-for="(x, i) in xs" :key="`r${i}`"><slot /></li></ul>'))).toHaveLength(1)
    expect(keysByPlace(tree('<ul><li v-for="({ id, name }, i) in xs" :key="id ?? i"><input /></li></ul>'))).toHaveLength(1)
    expect(keysByPlace(tree('<ul><li v-for="(x, i) in xs" :key="keys[i]"><button>{{ x }}</button></li></ul>'))).toEqual([])
    expect(keysByPlace(tree('<ul><li v-for="(x, i) in more" :key="keys[shown.length + i]"><slot /></li></ul>'))).toEqual([])
    expect(keysByPlace(tree('<ul><li v-for="(x, i) in xs" :key="i"><ChptIcon>{{ x }}</ChptIcon></li></ul>'))).toEqual([])
    expect(keysByPlace(tree('<ul><li v-for="(x, i) in xs" :key="x.i"><button>{{ i }}</button></li></ul>'))).toEqual([])
  })
})
