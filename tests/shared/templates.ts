import { readdirSync, readFileSync } from 'node:fs'
import { parse } from '@vue/compiler-sfc'

/** 元件庫、範例所有元件的 <template>，加上 AI 照抄的模板（.agents/skills/），給「以後的元件也要照做」的規則測試用 */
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

const FOLDERS = ['src/components/library', 'src/examples', '.agents/skills/component-library/assets']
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

/** 不是用打字的 */
const PICKED = new Set(['checkbox', 'radio', 'range', 'color', 'file', 'hidden', 'button', 'submit', 'reset', 'image'])
/** 打字、但是不能用中文輸入法的 */
const LATIN = new Set(['password', 'number', 'date', 'time', 'month', 'week', 'datetime-local'])
/** 輸入框的型別；:type 是算出來的時候，看裡面寫了哪幾種 */
export function kindsOf(node: Node): string[] {
  if (node.tag === 'textarea') return ['text']
  if (node.tag !== 'input') return []
  const dynamic = directives(node, 'bind', 'type')[0]?.exp?.loc.source.match(/'[^']*'/g)
  return dynamic ? dynamic.map((kind) => kind.slice(1, -1)) : [attr(node, 'type') ?? 'text']
}
export const isTyped = (node: Node) => attr(node, 'readonly') === undefined && kindsOf(node).some((kind) => !PICKED.has(kind))
export const isText = (node: Node) => isTyped(node) && kindsOf(node).some((kind) => !PICKED.has(kind) && !LATIN.has(kind))

/** 處理函式的內容；直接寫在模板裡的就是那一段 */
export function handlerOf(expression: string, script: string): string {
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
