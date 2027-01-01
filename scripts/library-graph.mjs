/**
 * 讀懂組件庫的匯出與引用：一個入口對外有哪些名稱、會用到哪些 npm 套件
 *
 * check-entries、check-doc-api、build-component-inventory 共用。
 * 匯出分散在好幾個檔案，用 export * 串起來，只讀 library/index.ts 的文字看不到全部。
 */
import { existsSync, readFileSync, statSync } from 'node:fs'
// 一律用 /：在 Windows 上也要跟 LIB 比得起來
import { dirname, join, normalize } from 'node:path/posix'
import ts from 'typescript'
import { parse as parseVue } from '@vue/compiler-sfc'

export const LIB = 'src/components/library'
/** 全部公開 API */
export const LIBRARY_INDEX = `${LIB}/index.ts`

const isFile = (path) => existsSync(path) && statSync(path).isFile()
const sourceOf = (file, code = readFileSync(file, 'utf8')) => ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS)

/** 相對路徑 → 實際的檔案；'./ui/index.js' 指的是 index.ts */
export function resolveFile(from, spec) {
  const path = normalize(join(dirname(from), spec))
  const bare = path.replace(/\.js$/, '')
  return [path, `${bare}.ts`, join(bare, 'index.ts')].find(isFile) ?? null
}

const exportCache = new Map()
/** 對外的名稱 → { file, name, type }：最後是哪個檔案的哪個名稱，type 表示只有型別 */
export function exportsOf(file) {
  if (exportCache.has(file)) return exportCache.get(file)
  const out = new Map()
  exportCache.set(file, out)
  for (const statement of sourceOf(file).statements) {
    if (ts.isExportDeclaration(statement) && statement.moduleSpecifier) {
      const from = resolveFile(file, statement.moduleSpecifier.text)
      if (!from) throw new Error(`${file}：找不到 ${statement.moduleSpecifier.text}`)
      if (!statement.exportClause) {
        for (const [name, target] of exportsOf(from)) if (name !== 'default' && !out.has(name)) out.set(name, target)
        continue
      }
      for (const element of statement.exportClause.elements) {
        const name = (element.propertyName ?? element.name).text
        const deeper = from.endsWith('.vue') ? null : exportsOf(from).get(name)
        out.set(element.name.text, deeper ?? { file: from, name, type: statement.isTypeOnly || element.isTypeOnly })
      }
    } else if (ts.canHaveModifiers(statement) && ts.getModifiers(statement)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) {
      const type = ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)
      const names = ts.isVariableStatement(statement) ? statement.declarationList.declarations.map((d) => d.name.text) : [statement.name?.text].filter(Boolean)
      for (const name of names) out.set(name, { file, name, type })
    }
  }
  return out
}

/** 某個資料夾裡對外公開的元件：[名稱, 檔案]，照名稱排 */
export function publicComponents(dir) {
  return [...exportsOf(LIBRARY_INDEX)]
    .filter(([, t]) => t.name === 'default' && t.file.endsWith('.vue') && dirname(t.file) === `${LIB}/${dir}`)
    .map(([name, t]) => [name, t.file])
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
}

const importCache = new Map()
/** 執行時會載入的引用（靜態與 import()）；只引用型別的不算，樣式裡的 @import、@use 也算 */
function importsOf(file) {
  if (importCache.has(file)) return importCache.get(file)
  const out = []
  importCache.set(file, out)
  let code = readFileSync(file, 'utf8')
  const styles = []
  if (file.endsWith('.css')) {
    styles.push({ content: code })
    code = ''
  } else if (file.endsWith('.vue')) {
    const { descriptor } = parseVue(code)
    styles.push(...descriptor.styles)
    code = [descriptor.script?.content, descriptor.scriptSetup?.content].filter(Boolean).join('\n')
  }
  for (const style of styles) {
    // Sass、Less 要專案另外裝編譯器
    if (style.lang && style.lang !== 'css') out.push(style.lang === 'scss' ? 'sass' : style.lang)
    for (const m of style.content.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@(?:import|use)\s+(?:url\()?['"]([^'"]+)['"]/g)) out.push(m[1])
  }
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && !typeOnly(node.importClause)) out.push(node.moduleSpecifier.text)
    else if (ts.isExportDeclaration(node) && node.moduleSpecifier && !node.isTypeOnly) out.push(node.moduleSpecifier.text)
    else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword && ts.isStringLiteralLike(node.arguments[0])) out.push(node.arguments[0].text)
    ts.forEachChild(node, visit)
  }
  if (code) visit(sourceOf(file, code))
  return out
}
function typeOnly(clause) {
  if (!clause) return false
  if (clause.isTypeOnly) return true
  const named = clause.namedBindings
  return !clause.name && !!named && ts.isNamedImports(named) && named.elements.length > 0 && named.elements.every((e) => e.isTypeOnly)
}

/** '@tiptap/vue-3/menus' → '@tiptap/vue-3'、'd3/dist/x' → 'd3' */
const packageName = (spec) => spec.split('/').slice(0, spec.startsWith('@') ? 2 : 1).join('/')

/** 從一個檔案出發，會用到的 npm 套件 → 經過哪些檔案才用到（最短的一條） */
export function packagesOf(entry) {
  const packages = new Map()
  const seen = new Set([entry])
  let layer = [[entry]]
  while (layer.length) {
    const next = []
    for (const path of layer) {
      const file = path.at(-1)
      for (const spec of importsOf(file)) {
        if (!spec.startsWith('.')) {
          const name = packageName(spec)
          if (!packages.has(name)) packages.set(name, path)
          continue
        }
        const to = resolveFile(file, spec)
        if (!to) throw new Error(`${file}：找不到 ${spec}`)
        if (seen.has(to)) continue
        seen.add(to)
        next.push([...path, to])
      }
    }
    layer = next
  }
  return packages
}
