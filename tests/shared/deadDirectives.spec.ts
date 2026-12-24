import { readdirSync, readFileSync } from 'node:fs'
import { compileScript, compileTemplate, parse } from '@vue/compiler-sfc'
import { expect, it } from 'vitest'
import { directives, files as all, has, treeOf, trees, walk, type Node as TemplateNode } from './templates'

/**
 * Vue 3.5 的編譯器有個漏洞：v-for 的來源是固定的常數，元素上又只有 :key 和指令（v-show、自己寫的指令）或 ref 時，
 * 沒有標記這個元素要更新，畫面更新時指令就不會再執行（CapabilitySummaryChart 的等級標籤因此藏著出不來）。
 * 改成先用 computed 篩好再 v-for，或元素上有別的會變的屬性就沒事
 */
interface Node {
  type: number
  loc: { source: string; start: { line: number } }
  props?: { name: string; arg?: { content: string } }[]
  children?: Node[]
  branches?: Node[]
  codegenNode?: { type: number; patchFlag?: number; directives?: unknown }
}
const FOR = 11
const VNODE = 13
const STABLE_FRAGMENT = 64

function deadDirectives(source: string, filename: string): string[] {
  const { descriptor } = parse(source, { filename })
  if (!descriptor.template) return []
  const bindingMetadata = descriptor.script || descriptor.scriptSetup ? compileScript(descriptor, { id: 'x' }).bindings : undefined
  const { ast } = compileTemplate({ source: descriptor.template.content, filename, id: 'x', compilerOptions: { bindingMetadata, prefixIdentifiers: true } })
  const out: string[] = []
  const visit = (node: Node): void => {
    if (node.type === FOR && node.codegenNode?.patchFlag === STABLE_FRAGMENT)
      for (const el of node.children ?? []) {
        const v = el.codegenNode
        const waits = v?.directives || el.props?.some((p) => (p.arg?.content ?? p.name) === 'ref')
        if (v?.type === VNODE && !v.patchFlag && waits) out.push(`${filename}:${descriptor.template!.loc.start.line + node.loc.start.line - 1} ${node.loc.source.split('\n')[0]}`)
      }
    for (const n of [...(node.children ?? []), ...(node.branches ?? [])]) if (typeof n === 'object') visit(n)
  }
  visit(ast as unknown as Node)
  return out
}

/** 同一個標籤上有 v-for，又有指令或 ref 的才要編譯來看 */
const MAYBE = /<[^<>]*\bv-for="[^"]*"[^<>]*\b(?:v-(?!for|if|else|bind|on|model|slot|html|text|memo|once|pre|cloak)[a-z]|:?ref=)|<[^<>]*\b(?:v-(?!for|if|else|bind|on|model|slot|html|text|memo|once|pre|cloak)[a-z]|:?ref=)[^<>]*\bv-for="/

const LIBRARY = 'src/components/library'
const files = (readdirSync(LIBRARY, { recursive: true }) as string[]).filter((f) => f.endsWith('.vue'))

it('v-for 裡的指令都會跟著更新', () => {
  const found = files.flatMap((f) => {
    const source = readFileSync(`${LIBRARY}/${f}`, 'utf8')
    return MAYBE.test(source) ? deadDirectives(source, f) : []
  })
  expect(files.length).toBeGreaterThan(300)
  expect(found).toEqual([])
})

it('檢查的方法有效：漏洞還在時抓得到，換成 computed 或多一個會變的屬性就沒事', () => {
  const sfc = (loop: string) => `<script setup lang="ts">
import { computed } from 'vue'
const LIST = ['a', 'b']
const count: Record<string, number> = {}
const shown = computed(() => LIST)
</script>
<template><ul>${loop}</ul></template>`
  const check = (loop: string) => {
    const source = sfc(loop)
    return { looked: MAYBE.test(source), found: deadDirectives(source, 'x.vue').length }
  }
  expect(check('<li v-for="k in LIST" v-show="count[k]" :key="k">x</li>')).toEqual({ looked: true, found: 1 })
  expect(check('<li v-show="count[k]" v-for="k in LIST" :key="k">x</li>')).toEqual({ looked: true, found: 1 })
  expect(check('<li v-for="k in shown" v-show="count[k]" :key="k">x</li>')).toEqual({ looked: true, found: 0 })
  expect(check('<li v-for="k in LIST" v-show="count[k]" :key="k" :title="`${count[k]}`">x</li>')).toEqual({ looked: true, found: 0 })
})

/** <template v-if> 上的 :key 會被忽略（編譯出來固定是 0、1、2…）：想換一筆就重建，要寫在真的元素上 */
function deadKeys(tree: TemplateNode | undefined): number[] {
  const found: number[] = []
  walk(tree, (node) => {
    if (node.tag === 'template' && !has(node, 'for') && directives(node, 'bind', 'key').length) found.push(node.loc.start.line)
  })
  return found
}

it('<template v-if> 上沒有寫 :key', () => {
  expect(all.flatMap((f) => deadKeys(trees.get(f)).map((line) => `${f}:${line}`))).toEqual([])
  const lines = (template: string) => deadKeys(treeOf(`<template>\n${template}\n</template>`))
  expect(lines('<div><template v-if="a" :key="a.id"><i /></template><template v-for="b in c" :key="b"><i /></template><p v-if="a" :key="a.id" /></div>')).toEqual([2])
})
