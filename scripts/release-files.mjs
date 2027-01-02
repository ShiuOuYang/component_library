/**
 * 發版時產生的檔案，給其他專案用（發版以外的時候不用更新）：
 *   - types/                 型別檔（tsconfig.types.json 說明為什麼不直接用原始碼）
 *   - tailwind.classes.txt   元件用到的 Tailwind class（src/design/libraryClasses.js）
 *
 * 由 scripts/release.mjs 使用
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import postcss from 'postcss'
import inlineImports from 'postcss-import'
import tailwindcss from 'tailwindcss'
import { CLASS_LIST, libraryContent, sourceMark } from '../src/design/libraryClasses.js'
import root from '../src/design/root.cjs'
import ui from '../tailwind.preset.js'

const filesIn = (dir) =>
  readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name))

/** 專案的 CSS 檔照 README 寫的樣子。library.css 要一起算：裡面 @layer 的 class（chart-edges…）沒列進清單的話，專案打包時會被當成沒用到、拿掉 */
const PROJECT_CSS = "@import './src/styles/library.css'; @tailwind base; @tailwind components; @tailwind utilities;"

/** 掃描這些檔案會產生的樣式（不含每次都有的 safelist） */
export const stylesFrom = async (content) =>
  (await postcss([inlineImports(), tailwindcss({ presets: [ui], safelist: [], content })]).process(PROJECT_CSS, { from: join(root, 'project.css') })).css

/** 樣式裡的每個 class 名稱；選擇器裡的 \\: 、\\[ 、\\32 （開頭是數字）還原成原本的字 */
export function classNames(css) {
  const names = new Set()
  postcss.parse(css).walkRules((rule) => {
    for (const [, name] of rule.selector.matchAll(/\.((?:\\[0-9a-f]{1,6} ?|\\.|[\w-]|[^\0-\x7f])+)/gi)) {
      names.add(name.replace(/\\([0-9a-f]{1,6}) ?|\\(.)/gi, (_, hex, char) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : char)))
    }
  })
  return [...names].sort()
}

/** 清單的內容 */
export async function classList() {
  const css = await stylesFrom(libraryContent(false))
  const list = classNames(css).join('\n')
  // 用清單產生的要跟掃描原始碼一模一樣，差一個都不行
  if ((await stylesFrom([{ raw: list }])) !== css) throw new Error('用 class 清單產生的樣式，跟掃描原始碼的不一樣')
  return `# ${sourceMark()}\n${list}\n`
}

/**
 * 給專案用的型別：「任意欄位的資料」由 unknown 放寬成 any（組件庫自己的檢查照舊是 unknown）。
 * 不放寬的話，專案把 computed<Order[]>() 交給 ChptTable 就報錯：TypeScript 不讓 interface 當成 Record<string, unknown>
 */
export const forProjects = (types) => types.replace(/\bRecord<string, unknown>/g, 'Record<string, any>').replace(/(\[\w+: string\]): unknown;/g, '$1: any;')

/** 產生型別檔（約一分鐘） */
export function buildTypes(outDir = 'types') {
  rmSync(outDir, { recursive: true, force: true })
  execFileSync(process.execPath, ['node_modules/vue-tsc/bin/vue-tsc.js', '-p', 'tsconfig.types.json', '--outDir', outDir], { stdio: 'inherit' })
  for (const file of filesIn(outDir)) writeFileSync(file, forProjects(readFileSync(file, 'utf8')))
}

export async function writeReleaseFiles() {
  writeFileSync(CLASS_LIST, await classList())
  buildTypes()
}

/** Windows 上 git 會把換行改成 \r\n，不算不一樣 */
const textOf = (file) => readFileSync(file, 'utf8').replace(/\r\n/g, '\n')
const readAll = (dir) => Object.fromEntries(filesIn(dir).map((file) => [file.slice(dir.length + 1), textOf(file)]))

/** 跟現在的原始碼對不上的檔案 */
export async function staleReleaseFiles(tempDir) {
  const stale = []
  if (!existsSync(CLASS_LIST) || textOf(CLASS_LIST) !== (await classList())) stale.push('tailwind.classes.txt')
  buildTypes(tempDir)
  const fresh = readAll(tempDir)
  const now = existsSync('types') ? readAll('types') : {}
  for (const file of new Set([...Object.keys(fresh), ...Object.keys(now)])) if (fresh[file] !== now[file]) stale.push(`types/${file.replace(/\\/g, '/')}`)
  return stale
}
