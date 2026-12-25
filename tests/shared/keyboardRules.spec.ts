import { describe, expect, it } from 'vitest'
import { attr, directives, files, handlerOf, isText, isTyped, kindsOf, modifiersOf, nameOf, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 手機、平板的螢幕鍵盤（shared/typing.ts）：代碼照打不改字、按 Enter 真的送出 Enter、數字有數字鍵盤。
 * 新的元件忘了寫時，在這裡就看得出來
 */
const bound = (node: Node, name: string) => directives(node, 'bind', name).length > 0
const asTyped = (node: Node) => directives(node, 'bind').some((p) => !p.arg && p.exp?.loc.source === 'AS_TYPED')
const at = (node: Node) => `${node.loc.start.line} <${node.tag}>`

/** 搜尋框、只寫了其中幾個屬性的代碼欄位：要整組用 AS_TYPED，不然 iPhone 還是會改字 */
function halfTyped(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag !== 'input' || !isText(node) || asTyped(node)) return
    const wants = kindsOf(node).includes('search') || ['spellcheck', 'autocapitalize', 'autocorrect'].some((name) => attr(node, name) !== undefined)
    if (wants) found.push(at(node))
  })
  return found
}

/** 圖示是掃描、識別證的 ChptInput 是打代碼的，要有 code */
function plainCodes(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag === 'ChptInput' && /^(?:qr_code|barcode|badge|sensors)/.test(attr(node, 'prefix-icon') ?? '') && attr(node, 'code') === undefined) found.push(at(node))
  })
  return found
}

/** 自己處理 Enter 的文字、數字輸入框沒有 enterkeyhint。type="search" 的鍵盤本來就送 Enter */
function lostEnter(source: string): string[] {
  const found: string[] = []
  walk(treeOf(source), (node) => {
    if (node.tag !== 'input' || !isTyped(node) || kindsOf(node).includes('search') || attr(node, 'enterkeyhint') || bound(node, 'enterkeyhint')) return
    const enter = directives(node, 'on', 'keydown').some((on) => modifiersOf(on).includes('enter') || /'Enter'/.test(handlerOf(on.exp?.loc.source.trim() ?? '', source)))
    if (enter) found.push(at(node))
  })
  return found
}

/** 只有正數的 type="number" 沒有 inputmode：iPhone 會跳出整個符號鍵盤 */
function bigKeyboard(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag === 'input' && attr(node, 'type') === 'number' && Number(attr(node, 'min') ?? -1) >= 0 && !attr(node, 'inputmode') && !bound(node, 'inputmode')) found.push(at(node))
  })
  return found
}

/** 看過了、不用寫的 */
const HALF: Record<string, string> = { ChptPinInput: '驗證碼的字母一律大寫' }
const ENTER: Record<string, string> = {
  ChptAutocomplete: '點清單裡的就好；表單裡「下一個」才方便',
  ChptSelect: '點清單裡的就好；表單裡「下一個」才方便',
  ChptTimePicker: '離開那一格就收，按「下一個」一樣',
  ChptCronInput: '離開那一格就收，按「下一個」一樣',
}
const list = (find: (file: string) => string[]) => files.flatMap((f) => find(f).map((where) => ({ name: nameOf(f), at: `${f}:${where}` })))
function expectOnly(hits: { name: string; at: string }[], fine: Record<string, string>): void {
  expect(hits.filter(({ name }) => !fine[name]).map((hit) => hit.at)).toEqual([])
  // 例外清單裡已經用不到的要拿掉
  expect(Object.keys(fine).filter((name) => !hits.some((hit) => hit.name === name))).toEqual([])
}

describe('手機、平板的螢幕鍵盤', () => {
  it('搜尋框、代碼欄位用 v-bind="AS_TYPED"，不自動改字', () => {
    expect(files.length).toBeGreaterThan(400)
    expectOnly(list((f) => halfTyped(trees.get(f))), HALF)
  })

  it('掃描、識別證的 ChptInput 加 code', () => {
    expectOnly(list((f) => plainCodes(trees.get(f))), {})
  })

  it('按 Enter 要做事的輸入框有 enterkeyhint（不然 Android 的鍵盤只會跳到下一格）', () => {
    expectOnly(list((f) => lostEnter(sources.get(f)!)), ENTER)
  })

  it('只有正數的 type="number" 有 inputmode', () => {
    expectOnly(list((f) => bigKeyboard(trees.get(f))), {})
  })

  it('檢查的方法有效', () => {
    const sfc = (template: string, script = '') => `<template>\n${template}\n</template>\n<script setup lang="ts">\n${script}\n</script>`
    const tree = (template: string) => treeOf(sfc(template))
    expect(halfTyped(tree('<input type="search"><input spellcheck="false"><input autocorrect="off" type="text">'))).toEqual(['2 <input>', '2 <input>', '2 <input>'])
    expect(halfTyped(tree('<input type="search" v-bind="AS_TYPED"><input><input type="password" spellcheck="false"><textarea spellcheck="false" />'))).toEqual([])
    expect(plainCodes(tree('<ChptInput prefix-icon="badge" /><ChptInput prefix-icon="search" /><ChptInput code prefix-icon="qr_code_scanner" />'))).toEqual(['2 <ChptInput>'])
    const save = 'function save(e: KeyboardEvent) { if (e.key === \'Enter\') emit("save") }'
    expect(lostEnter(sfc('<input @keydown.enter="save()"><input type="number" @keydown="save">', save))).toEqual(['2 <input>', '2 <input>'])
    expect(lostEnter(sfc('<input type="search" @keydown.enter="save()"><input enterkeyhint="done" @keydown="save"><input :enterkeyhint="a" @keydown="save"><input @keydown.esc="save()">', save))).toEqual([])
    expect(bigKeyboard(tree('<input type="number" min="0">'))).toEqual(['2 <input>'])
    expect(bigKeyboard(tree('<input type="number"><input type="number" min="-5"><input type="number" min="0" inputmode="numeric"><input type="number" min="1" :inputmode="a">'))).toEqual([])
  })
})
