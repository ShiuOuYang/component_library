import { describe, expect, it } from 'vitest'
import { attr, directives, files, has, modifiersOf, nameOf, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 打字不會被中文輸入法、畫面更新打斷，也不會誤觸（shared/typing.ts）。
 * 新的元件忘了寫時，在這裡就看得出來
 */
/** 不是用打字的 */
const PICKED = new Set(['checkbox', 'radio', 'range', 'color', 'file', 'hidden', 'button', 'submit', 'reset', 'image'])
/** 打字、但是不能用中文輸入法的 */
const LATIN = new Set(['password', 'number', 'date', 'time', 'month', 'week', 'datetime-local'])
/** 輸入框的型別；:type 是算出來的時候，看裡面寫了哪幾種 */
function kindsOf(node: Node): string[] {
  if (node.tag === 'textarea') return ['text']
  if (node.tag !== 'input') return []
  const dynamic = directives(node, 'bind', 'type')[0]?.exp?.loc.source.match(/'[^']*'/g)
  return dynamic ? dynamic.map((kind) => kind.slice(1, -1)) : [attr(node, 'type') ?? 'text']
}
const isTyped = (node: Node) => attr(node, 'readonly') === undefined && kindsOf(node).some((kind) => !PICKED.has(kind))
const isText = (node: Node) => isTyped(node) && kindsOf(node).some((kind) => !PICKED.has(kind) && !LATIN.has(kind))

/** 打字的輸入框直接綁 :value */
function rawValue(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (isTyped(node) && directives(node, 'bind', 'value').length) found.push(`${node.loc.start.line} <${node.tag}>`)
  })
  return found
}

/** 用 v-model 的文字輸入框沒加 v-live */
function notLive(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    const model = directives(node, 'model')[0]
    if (isText(node) && model && !modifiersOf(model).includes('lazy') && !has(node, 'live')) found.push(`${node.loc.start.line} <${node.tag}>`)
  })
  return found
}

/** 裡面打得了字的元件（自己有輸入框，或用了有輸入框的元件） */
function typingComponents(all: Map<string, Node | undefined>): Set<string> {
  const found = new Set<string>()
  for (let size = -1; size !== found.size; ) {
    size = found.size
    for (const [name, tree] of all) walk(tree, (node) => void ((isText(node) || found.has(node.tag!)) && found.add(name)))
  }
  return found
}

/** 處理函式的內容；直接寫在模板裡的就是那一段 */
function handlerOf(expression: string, script: string): string {
  const name = /^\w+$/.test(expression) ? expression : /(?:^|[^.\w])(\w+)\((?=[^)]*\$event)/.exec(expression)?.[1]
  const at = name ? new RegExp(`(?:function ${name}\\b|const ${name}\\s*=)`).exec(script) : null
  if (!at) return expression
  let depth = 0
  for (let i = script.indexOf('{', script.indexOf(')', at.index)); i < script.length; i++) {
    if (script[i] === '{') depth++
    else if (script[i] === '}' && --depth === 0) return expression + script.slice(at.index, i + 1)
  }
  return expression
}

/** 掛在輸入框（或裡面有輸入框、有插槽）上的按鍵處理，沒有分辨是不是輸入法、是不是裡面要用的 */
function blindKeys(source: string, typing: Set<string>): string[] {
  const found: string[] = []
  const reaches = (node: Node, inButton: boolean): boolean => {
    if (isText(node) || typing.has(node.tag!)) return true
    // 按鈕裡不會有輸入框；提示框裡不能操作
    if (node.tag === 'slot' && !inButton && attr(node, 'name') !== 'tooltip') return true
    return (node.children ?? []).some((child) => typeof child === 'object' && reaches(child, inButton || node.tag === 'button'))
  }
  walk(treeOf(source), (node, above) => {
    for (const on of directives(node, 'on').filter((p) => /^key/.test(p.arg?.content ?? '') && p.exp)) {
      if (!reaches(node, above.some((el) => el.tag === 'button'))) continue
      const code = handlerOf(on.exp!.loc.source.trim(), source)
      if (!modifiersOf(on).includes('self') && !/isImeKey|isInnerKey|\.target !== \w+\.currentTarget/.test(code)) found.push(`${on.loc.start.line} <${node.tag}> @${on.arg!.content}`)
    }
  })
  return found
}

/** 看過了、不用分辨的 */
const FINE: Record<string, string> = {
  'ChptCascader <div> @keydown': '插槽只放選項的文字',
  'ChptContextMenu <div> @keydown': '只收 Shift + F10 與選單鍵',
  'ChptExcelEditor <div> @keydown': '焦點在輸入框裡時自己就不處理',
}
const typing = typingComponents(new Map(files.map((f) => [nameOf(f), trees.get(f)])))

describe('打字不會被打斷、不會誤觸', () => {
  it('打字的輸入框用 v-value，不用 :value', () => {
    expect(files.length).toBeGreaterThan(400)
    expect(files.flatMap((f) => rawValue(trees.get(f)).map((at) => `${f}:${at}`))).toEqual([])
  })

  it('用 v-model 的文字輸入框加 v-live', () => {
    expect(files.flatMap((f) => notLive(trees.get(f)).map((at) => `${f}:${at}`))).toEqual([])
  })

  it('輸入框上、外層的按鍵處理會分辨輸入法（isImeKey）與裡面的輸入框、按鈕（isInnerKey）', () => {
    const blind = files.flatMap((f) => blindKeys(sources.get(f)!, typing).map((at) => ({ at: `${f}:${at}`, key: `${nameOf(f)} ${at.replace(/^\d+ /, '')}` })))
    expect(blind.filter(({ key }) => !FINE[key]).map(({ at }) => at)).toEqual([])
    // 例外清單裡已經用不到的要拿掉
    expect(Object.keys(FINE).filter((key) => !blind.some((b) => b.key === key))).toEqual([])
  })

  it('不用 @keyup.enter：確認選字的那一下放開時已經不是組字中，分不出來', () => {
    const found: string[] = []
    for (const f of files) walk(trees.get(f), (node) => directives(node, 'on', 'keyup').forEach((p) => modifiersOf(p).some((m) => ['enter', 'esc', 'escape'].includes(m)) && found.push(`${f}:${p.loc.start.line}`)))
    expect(found).toEqual([])
  })

  it('檢查的方法有效', () => {
    const sfc = (template: string, script = '') => `<template>\n${template}\n</template>\n<script setup lang="ts">\n${script}\n</script>`
    const tree = (template: string) => treeOf(sfc(template))
    expect(rawValue(tree('<input :value="a"><textarea :value="a" /><input type="number" v-bind:value="a">'))).toEqual(['2 <input>', '2 <textarea>', '2 <input>'])
    expect(rawValue(tree('<input v-value="a"><input type="checkbox" :value="a"><input readonly :value="a"><option :value="a" /><input :type="many ? \'checkbox\' : \'radio\'" :value="a">'))).toEqual([])
    expect(notLive(tree('<div><input v-model="a"><textarea v-model.trim="a" /></div>'))).toEqual(['2 <input>', '2 <textarea>'])
    expect(notLive(tree('<div><input v-model="a" v-live><input v-model.lazy="a"><input type="number" v-model="a"><ChptInput v-model="a" /></div>'))).toEqual([])
    const keys = (template: string, script?: string) => blindKeys(sfc(template, script), new Set(['ChptInput']))
    expect(keys('<input @keydown.enter="save">', 'function save() { emit("save") }')).toEqual(['2 <input> @keydown'])
    expect(keys('<input @keydown.enter="save">', 'function save(e: KeyboardEvent) { if (isImeKey(e)) return }')).toEqual([])
    expect(keys('<input @keydown.enter="!isImeKey($event) && save()"><input type="number" @keydown.enter="save()">')).toEqual([])
    expect(keys('<ul @keydown="move($event, 1)"><li><slot name="item" /></li></ul>', 'const move = (e: KeyboardEvent, by: number) => { go(by) }')).toEqual(['2 <ul> @keydown'])
    expect(keys('<ul @keydown="move($event, 1)"><li><slot name="item" /></li></ul>', 'const move = (e: KeyboardEvent, by: number) => { if (!isInnerKey(e)) go(by) }')).toEqual([])
    expect(keys('<div @keydown.esc="close()"><p><ChptInput /></p></div>')).toEqual(['2 <div> @keydown'])
    expect(keys('<div><p @keydown.self="a()"><slot /></p><button @keydown="a()"><slot /></button><svg @keydown="a()"><slot name="tooltip" /></svg></div>')).toEqual([])
    expect([...typingComponents(new Map([['A', tree('<B />')], ['B', tree('<p><input></p>')], ['C', tree('<input type="checkbox">')]]))].sort()).toEqual(['A', 'B'])
  })
})
