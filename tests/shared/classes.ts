import ts from 'typescript'
import { parse } from '@vue/compiler-sfc'
import { attr, directives, type Node } from './templates'

/**
 * 元素可能有哪些 class：靜態的，加上 :class 寫的（條件式、對照表、computed、函式、prop 的預設值都看得懂）。
 * 給「有底色就要有字色」這類規則用；其他接成 class 的屬性（ChptIcon 的 color）也能這樣看。
 * 看不出來的（v-for 的變數、從別的檔案來的）當作空字串
 */

/** 一段 class，和它在檔案裡的位置 */
export interface Piece {
  text: string
  at: number
}
/** 同時套用的幾段 */
type Together = Piece[]
/** 幾種可能（走不同的分支） */
export type Choices = Together[]
export interface Classes {
  fixed: Piece
  /** :class 陣列的每一項，各自有幾種可能 */
  parts: Choices[]
}

const UNKNOWN: Choices = [[]]
const MOST = 200
/** 每一項挑一種，全部的組合 */
const combine = (list: Choices[]): Choices =>
  list.reduce<Choices>((all, choices) => (all.length * choices.length > MOST ? all : all.flatMap((a) => choices.map((b) => [...a, ...b]))), [[]])

type Scope = Map<string, ts.Node>
const isFn = (node: ts.Node): node is ts.ArrowFunction | ts.FunctionExpression | ts.FunctionDeclaration =>
  ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node)

function declare(statements: readonly ts.Statement[], into: Scope): Scope {
  for (const s of statements) {
    if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name) && d.initializer) into.set(d.name.text, d.initializer)
    if (ts.isFunctionDeclaration(s) && s.name) into.set(s.name.text, s)
  }
  return into
}

/** 同一個檔案的元素都用同一份：先看好 script 宣告了什麼 */
export function classReader(source: string): (node: Node, name?: string) => Classes {
  const { descriptor } = parse(source)
  const top: Scope = new Map()
  const defaults: Scope = new Map()
  /** 節點 → 它那份原始碼在檔案裡從哪裡開始 */
  const startsAt = new Map<ts.SourceFile, number>()
  const load = (code: string, at: number): ts.SourceFile => {
    const file = ts.createSourceFile('a.ts', code, ts.ScriptTarget.Latest, true)
    startsAt.set(file, at)
    return file
  }
  for (const block of [descriptor.script, descriptor.scriptSetup]) if (block) declare(load(block.content, block.loc.start.offset).statements, top)
  for (const node of top.values()) {
    const given = ts.isCallExpression(node) && node.expression.getText() === 'withDefaults' ? node.arguments[1] : undefined
    if (given && ts.isObjectLiteralExpression(given)) for (const p of given.properties) if (ts.isPropertyAssignment(p)) defaults.set(p.name.getText(), p.initializer)
  }

  const piece = (node: ts.Node, text: string): Piece => ({ text, at: startsAt.get(node.getSourceFile())! + node.getStart() + 1 })
  /** 函式回傳的每一種；先記下傳進去的參數和裡面宣告的變數 */
  const results = (fn: ts.ArrowFunction | ts.FunctionExpression | ts.FunctionDeclaration, scopes: Scope[], args: readonly ts.Node[] = []): [ts.Node, Scope[]][] => {
    if (!fn.body) return []
    const given: Scope = new Map()
    fn.parameters.forEach((p, i) => ts.isIdentifier(p.name) && args[i] && args[i].getText() !== p.name.text && given.set(p.name.text, args[i]))
    if (!ts.isBlock(fn.body)) return [[fn.body, [given, ...scopes]]]
    const inside = [declare(fn.body.statements, given), ...scopes]
    const out: [ts.Node, Scope[]][] = []
    const find = (node: ts.Node): void => {
      if (ts.isReturnStatement(node)) out.push([node.expression ?? node, inside])
      else if (!isFn(node)) node.forEachChild(find)
    }
    fn.body.statements.forEach(find)
    return out
  }
  /** 名稱指的是什麼；computed 看它回傳的 */
  const meant = (name: string, scopes: Scope[]): [ts.Node, Scope[]][] => {
    const i = scopes.findIndex((scope) => scope.has(name))
    if (i < 0) return []
    const node = scopes[i].get(name)!
    const from = scopes.slice(i)
    if (ts.isCallExpression(node) && /^(computed|ref|shallowRef)$/.test(node.expression.getText()) && node.arguments[0]) {
      const first = node.arguments[0]
      return isFn(first) ? results(first, from) : [[first, from]]
    }
    return [[node, from]]
  }
  const bare = (node: ts.Node): ts.Node =>
    ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isNonNullExpression(node) || ts.isSatisfiesExpression(node) ? bare(node.expression) : node

  /** 運算式可能是哪幾個物件 */
  const objects = (raw: ts.Node, scopes: Scope[], depth: number): [ts.ObjectLiteralExpression, Scope[]][] => {
    const node = bare(raw)
    if (depth > 12) return []
    if (ts.isObjectLiteralExpression(node)) return [[node, scopes]]
    if (ts.isConditionalExpression(node)) return [...objects(node.whenTrue, scopes, depth + 1), ...objects(node.whenFalse, scopes, depth + 1)]
    if (ts.isIdentifier(node)) return meant(node.text, scopes).flatMap(([n, s]) => objects(n, s, depth + 1))
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'value') return objects(node.expression, scopes, depth + 1)
    if (ts.isElementAccessExpression(node) || ts.isPropertyAccessExpression(node)) {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text : undefined
      return objects(node.expression, scopes, depth + 1).flatMap(([o, s]) => valuesIn(o, key).flatMap((v) => objects(v, s, depth + 1)))
    }
    if (ts.isBinaryExpression(node)) return [...objects(node.left, scopes, depth + 1), ...objects(node.right, scopes, depth + 1)]
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression))
      return meant(node.expression.text, scopes).flatMap(([n, s]) => (isFn(n) ? results(n, s, node.arguments).flatMap(([r, inner]) => objects(r, inner, depth + 1)) : []))
    return []
  }
  const valuesIn = (object: ts.ObjectLiteralExpression, key?: string): ts.Node[] =>
    object.properties.flatMap((p) => (ts.isPropertyAssignment(p) && (key === undefined || p.name.getText().replace(/['"]/g, '') === key) ? [p.initializer] : []))

  /** 運算式可能是哪些 class */
  const read = (raw: ts.Node, scopes: Scope[], depth = 0): Choices => {
    const node = bare(raw)
    const next = (n: ts.Node, s = scopes) => read(n, s, depth + 1)
    if (depth > 12) return UNKNOWN
    if (ts.isStringLiteralLike(node)) return [[piece(node, node.text)]]
    if (ts.isTemplateExpression(node)) return [[piece(node, node.getText().slice(1, -1))]]
    if (ts.isConditionalExpression(node)) {
      // x === 'a' ? … : x：後面的 x 不會是 'a'
      const { condition, whenTrue, whenFalse } = node
      const same = ts.isBinaryExpression(condition) && condition.operatorToken.kind === ts.SyntaxKind.EqualsEqualsEqualsToken && condition.left.getText() === whenFalse.getText()
      const never = same && ts.isStringLiteralLike(condition.right) ? condition.right.text : undefined
      return [...next(whenTrue), ...next(whenFalse).filter((together) => !together.some((p) => p.text === never))]
    }
    if (ts.isArrayLiteralExpression(node)) return combine(node.elements.map((e) => next(e)))
    if (ts.isObjectLiteralExpression(node))
      return combine(node.properties.map((p) => (p.name && ts.isStringLiteralLike(p.name) ? [[piece(p.name, p.name.text)], []] : UNKNOWN)))
    if (ts.isBinaryExpression(node)) {
      const kind = node.operatorToken.kind
      if (kind === ts.SyntaxKind.AmpersandAmpersandToken) return [[], ...next(node.right)]
      if (kind === ts.SyntaxKind.QuestionQuestionToken || kind === ts.SyntaxKind.BarBarToken) return [...next(node.left).filter((t) => t.length), ...next(node.right)]
      return UNKNOWN
    }
    if (ts.isIdentifier(node)) {
      const found = meant(node.text, scopes)
      // 模板裡 prop 可以直接寫名稱
      if (!found.length && defaults.has(node.text)) return next(defaults.get(node.text)!, [top])
      return found.length ? found.flatMap(([n, s]) => (isFn(n) ? UNKNOWN : next(n, s))) : UNKNOWN
    }
    if (ts.isPropertyAccessExpression(node) || ts.isElementAccessExpression(node)) {
      const key = ts.isPropertyAccessExpression(node) ? node.name.text : undefined
      if (key === 'value') return next(node.expression)
      if (key && node.expression.getText() === 'props') return defaults.has(key) ? next(defaults.get(key)!, [top]) : UNKNOWN
      const values = objects(node.expression, scopes, depth).flatMap(([o, s]) => valuesIn(o, key).map((v) => [v, s] as const))
      return values.length ? values.flatMap(([v, s]) => next(v, s)) : UNKNOWN
    }
    if (ts.isCallExpression(node)) {
      // [a, b].filter(Boolean).join(' ')
      if (ts.isPropertyAccessExpression(node.expression) && /^(join|filter|flat|trim)$/.test(node.expression.name.text)) return next(node.expression.expression)
      if (ts.isIdentifier(node.expression)) {
        const all = meant(node.expression.text, scopes).flatMap(([n, s]) => (isFn(n) ? results(n, s, node.arguments).flatMap(([r, inner]) => next(r, inner)) : []))
        if (all.length) return all
      }
    }
    return UNKNOWN
  }

  return (node, name = 'class') => {
    const still = node.props?.find((p) => p.type !== 7 && p.name === name)
    const bound = directives(node, 'bind', name)[0]?.exp?.loc as { source: string; start: { offset: number } } | undefined
    const at = (still?.value as { loc?: { start: { offset: number } } } | undefined)?.loc?.start.offset ?? -1
    const fixed = { text: attr(node, name) ?? '', at: at + 1 }
    if (!bound) return { fixed, parts: [] }
    // 包一層括號，物件才不會被當成區塊
    const statement = load(`(${bound.source})`, bound.start.offset - 1).statements[0] as ts.ExpressionStatement
    const whole = bare(statement.expression)
    const items = ts.isArrayLiteralExpression(whole) ? [...whole.elements] : [whole]
    return { fixed, parts: items.map((item) => read(item, [top])) }
  }
}
