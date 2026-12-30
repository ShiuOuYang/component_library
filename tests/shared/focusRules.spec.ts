import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { directives, files, has, nameOf, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 用鍵盤操作時焦點不會不見：會停用的用 v-disabled、按了會不見的登記 useKeepFocus（shared/disabled.ts、shared/useKeepFocus.ts）。
 * 新的元件忘了寫時，在這裡就看得出來
 */
/** 原生控制項直接綁 :disabled */
function rawDisabled(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (!['button', 'input', 'select', 'textarea', 'fieldset'].includes(node.tag!)) return
    if (directives(node, 'bind', 'disabled').length) found.push(`${node.loc.start.line} <${node.tag}>`)
  })
  return found
}

/** 寫了 disabled:x 卻沒有 aria-disabled:x 的；enabled:x 在 aria-disabled 時照樣有效，也不能用 */
function halfStyled(source: string): string[] {
  const strings = source.match(/"[^"]*"|'[^'\n]*'|`[^`]*`|@apply[^;]*;/g) ?? []
  return strings.flatMap((text) =>
    [...text.matchAll(/(?<![\w-])(disabled|enabled):([^\s'"`;,]+)/g)].filter(([, when, name]) => when === 'enabled' || !text.includes(`aria-disabled:${name}`)).map((m) => m[0]),
  )
}

const CONTROL = /^(?:a|button|input|select|textarea|Chpt(?:Button|CopyButton|HoldButton|Input|InputNumber|Pagination|Segmented|Select|Switch|Tag))$/
/** 有按鈕、輸入框會不見（v-if、v-for、v-show）的 */
function canVanish(tree: Node | undefined): boolean {
  let found = false
  walk(tree, (node, above) => {
    if (CONTROL.test(node.tag!) && [node, ...above].some((el) => has(el, 'if', 'else-if', 'else', 'for', 'show'))) found = true
  })
  return found
}

/** 自己處理好了的 */
const OWN: Record<string, string> = {
  ChptAppShell: '內容是整頁，由各頁自己登記；側邊抽屜用 useOverlay',
  ChptBackTop: '按了之後焦點移到頁首的標題',
  ChptBulkActionBar: '整條不見時還給原本的那一列',
  ChptContextMenu: '選單關掉後焦點回到打開的地方',
  ChptCard: '整張卡片可以點時才有的按鈕：看外層有沒有接 click，不會按了之後不見',
  ChptJobCenter: '在 ChptPopover 裡，由它登記',
  ChptNotificationBell: '在 ChptPopover 裡，由它登記',
  ExcelRow: 'ChptExcelEditor 的一列，由它登記',
  FindBar: 'ChptExcelEditor 的尋找列，由它登記',
  SummaryBar: 'ChptExcelEditor 的統計，由它登記',
}

describe('焦點不會不見', () => {
  it('會停用的原生控制項用 v-disabled，不用 :disabled', () => {
    expect(files.length).toBeGreaterThan(400)
    expect(files.flatMap((f) => rawDisabled(trees.get(f)).map((at) => `${f}:${at}`))).toEqual([])
  })

  it('停用的樣式 disabled: 與 aria-disabled: 都有寫', () => {
    expect(files.flatMap((f) => halfStyled(sources.get(f)!).map((name) => `${f} ${name}`))).toEqual([])
  })

  it('CSS 的 :disabled 也包括 aria-disabled', () => {
    const css = readdirSync('src/styles').filter((f) => f.endsWith('.css')).map((f) => [f, readFileSync(`src/styles/${f}`, 'utf8')] as const)
    const all = [...css, ...files.map((f) => [f, (sources.get(f)!.match(/<style[\s\S]*?<\/style>/g) ?? []).join('\n')] as const)]
    const selectors = all.flatMap(([f, text]) => [...text.matchAll(/^[^\n{}]*:disabled[^\n{}]*/gm)].map((m) => `${f} ${m[0].trim()}`))
    expect(selectors.length).toBeGreaterThan(5)
    // 日期選單是別人的套件，它自己用 disabled
    expect(selectors.filter((s) => !/aria-disabled|dp__input/.test(s))).toEqual([])
  })

  it('有按鈕會不見的元件都登記了 useKeepFocus（視窗用 useOverlay）', () => {
    const missing = files.filter((f) => canVanish(trees.get(f)) && !/\buse(?:KeepFocus|Overlay)\(/.test(sources.get(f)!)).map(nameOf)
    expect(missing.filter((name) => !OWN[name])).toEqual([])
    // 例外清單裡已經用不到的要拿掉
    const names = new Set([...missing, 'ChptAppShell'])
    expect(Object.keys(OWN).filter((name) => !names.has(name))).toEqual([])
  })

  it('檢查的方法有效', () => {
    const sfc = (template: string) => treeOf(`<template>\n${template}\n</template>`)
    expect(rawDisabled(sfc('<button :disabled="off">a</button><option :disabled="off" /><ChptButton :disabled="off" />'))).toEqual(['2 <button>'])
    expect(rawDisabled(sfc('<div><input v-if="a" v-bind:disabled="off"></div>'))).toEqual(['2 <input>'])
    expect(rawDisabled(sfc('<button v-disabled="off">a</button>'))).toEqual([])
    expect(halfStyled('<button class="p-2 disabled:opacity-50 disabled:cursor-default aria-disabled:opacity-50">')).toEqual(['disabled:cursor-default'])
    expect(halfStyled("const A = 'hover:x disabled:y'\n@apply disabled:z aria-disabled:z;")).toEqual(['disabled:y'])
    expect(halfStyled('<button class="enabled:hover:x">')).toEqual(['enabled:hover:x'])
    expect(canVanish(sfc('<div v-if="open"><p><ChptButton>x</ChptButton></p></div>'))).toBe(true)
    expect(canVanish(sfc('<div><p v-if="open">x</p><button type="button">y</button></div>'))).toBe(false)
  })
})
