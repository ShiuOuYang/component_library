import { describe, expect, it } from 'vitest'
import { directives, files, has, kindsOf, modifiersOf, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 外面沒收下時回到原本的值（shared/controlled.ts、shared/typing.ts）。
 * 瀏覽器在 change 之前就先把勾選框、下拉換過去了，值沒變的話 Vue 不會改回來。新的元件忘了寫時，在這裡就看得出來
 */
const TICKED = new Set(['checkbox', 'radio'])
const PICKED = new Set([...TICKED, 'range', 'color'])

/** 綁了值的勾選框、單選、下拉、拉桿、選顏色 */
function holdsValue(node: Node): boolean {
  if (node.tag === 'select') return directives(node, 'bind', 'value').length > 0
  if (node.tag !== 'input') return false
  // :type="multiple ? 'checkbox' : 'radio'"、:type="kind" 也算
  if (directives(node, 'bind', 'checked').length) return true
  return kindsOf(node).some((kind) => PICKED.has(kind) && !TICKED.has(kind)) && directives(node, 'bind', 'value').length > 0
}
const where = (node: Node) => `${node.loc.start.line} <${node.tag}>`

/** 沒寫 v-controlled 的 */
function unguarded(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (holdsValue(node) && !has(node, 'controlled')) found.push(where(node))
  })
  return found
}

/** v-model 寫在原生的勾選框、下拉上：直接改元件裡的值，外面沒收下也不知道 */
function twoWay(tree: Node | undefined, script: string): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag !== 'select' && !(node.tag === 'input' && kindsOf(node).some((kind) => PICKED.has(kind)))) return
    const name = directives(node, 'model')[0]?.exp?.loc.source
    // 寫進 emit 的（可以寫的 computed、useOwnValue、defineModel）才有「外面」
    if (name && new RegExp(`const ${name}\\s*=\\s*(?:useOwnValue|defineModel|computed\\s*(?:<[^=]*>)?\\(\\s*\\{)`).test(script)) found.push(`${where(node)} ${name}`)
  })
  return found
}

/** 有 v-controlled、v-value.lazy，卻沒有在同一個元素上接 change 的：不知道什麼時候該看 */
function unheard(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    const lazy = directives(node, 'value').some((d) => modifiersOf(d).includes('lazy'))
    if ((has(node, 'controlled') || lazy) && !directives(node, 'on', 'change').length && !directives(node, 'on', 'input').length) found.push(where(node))
  })
  return found
}

describe('外面沒收下時回到原本的值', () => {
  const each = (check: (tree: Node | undefined, script: string) => string[]) => files.flatMap((f) => check(trees.get(f), sources.get(f)!).map((at) => `${f}:${at}`))

  it('綁了值的勾選框、單選、下拉、拉桿、選顏色都有 v-controlled', () => {
    expect(each(unguarded)).toEqual([])
    let count = 0
    for (const tree of trees.values()) walk(tree, (node) => void (has(node, 'controlled') && count++))
    expect(count).toBeGreaterThan(60)
  })

  it('不在這些控制項上對「會通知外面的值」寫 v-model', () => {
    expect(each(twoWay)).toEqual([])
  })

  it('有 v-controlled、v-value.lazy 的，自己接了 change', () => {
    expect(each(unheard)).toEqual([])
  })

  it('檢查的方法有效', () => {
    const sfc = (template: string) => treeOf(`<template>\n${template}\n</template>`)
    expect(unguarded(sfc('<input type="checkbox" :checked="a" @change="b"><select :value="a" /><input type="range" :value="a"><input :type="kind" :checked="a">'))).toEqual(['2 <input>', '2 <select>', '2 <input>', '2 <input>'])
    expect(unguarded(sfc('<input type="checkbox" :value="a"><input type="text" :value="a"><select v-model="a" /><input type="radio" :value="b" v-model="a">'))).toEqual([])
    expect(unguarded(sfc('<select :value="a" v-controlled @change="b" /><ChptSelect :value="a" />'))).toEqual([])
    const select = sfc('<select v-model="model" />')
    expect(twoWay(select, 'const model = useOwnValue(() => props.modelValue, send)')).toEqual(['2 <select> model'])
    expect(twoWay(select, "const model = computed<string>({ get: () => props.modelValue, set: (v) => emit('update:modelValue', v) })")).toEqual(['2 <select> model'])
    expect(twoWay(select, "const model = ref('')")).toEqual([])
    expect(unheard(sfc('<input v-value.lazy="a" @blur="b"><input v-value="a" @blur="b"><input type="checkbox" :checked="a" v-controlled @click="b">'))).toEqual(['2 <input>', '2 <input>'])
    expect(unheard(sfc('<input v-value.lazy="a" @change="b"><input type="range" :value="a" v-controlled @input="b">'))).toEqual([])
  })
})
