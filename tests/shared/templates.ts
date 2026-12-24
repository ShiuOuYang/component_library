import { readdirSync, readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'

/** 元件庫與範例所有元件的模板，給「以後的元件也要照做」的規則測試用 */
export interface Node {
  type: number
  tag?: string
  loc: { start: { line: number } }
  props?: Prop[]
  children?: Node[]
}
export interface Prop {
  type: number
  name: string
  loc: { source: string; start: { line: number } }
  /** 靜態屬性的值 */
  value?: { content: string }
  /** 指令：v-on 的事件名稱、v-bind 的屬性名稱 */
  arg?: { content: string }
  exp?: { loc: { source: string } }
  modifiers?: ({ content: string } | string)[]
}
const ELEMENT = 1
const DIRECTIVE = 7

const FOLDERS = ['src/components/library', 'src/examples']
export const files = FOLDERS.flatMap((dir) => (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.vue')).map((f) => `${dir}/${f}`))
export const treeOf = (source: string) => parse(source).descriptor.template?.ast as unknown as Node | undefined
export const sources = new Map(files.map((f) => [f, readFileSync(f, 'utf8')]))
// 四百多個檔案：先解析好，不算在單一測試的時間裡
export const trees = new Map([...sources].map(([f, source]) => [f, treeOf(source)]))
export const nameOf = (file: string) => file.split('/').pop()!.replace('.vue', '')

export function walk(tree: Node | undefined, visit: (node: Node, above: Node[]) => void): void {
  const go = (node: Node, above: Node[]): void => {
    if (node.type === ELEMENT) visit(node, above)
    for (const child of node.children ?? []) if (typeof child === 'object') go(child, node.type === ELEMENT ? [...above, node] : above)
  }
  if (tree) go(tree, [])
}
/** 元素上的指令；arg 是事件或屬性名稱 */
export const directives = (node: Node, name: string, arg?: string): Prop[] =>
  (node.props ?? []).filter((p) => p.type === DIRECTIVE && p.name === name && (arg === undefined || p.arg?.content === arg))
export const has = (node: Node, ...names: string[]) => names.some((name) => directives(node, name).length > 0)
/** 靜態屬性的值；沒有是 undefined */
export const attr = (node: Node, name: string): string | undefined => {
  const found = node.props?.find((p) => p.type !== DIRECTIVE && p.name === name)
  return found && (found.value?.content ?? '')
}
export const modifiersOf = (prop: Prop): string[] => (prop.modifiers ?? []).map((m) => (typeof m === 'string' ? m : m.content))
