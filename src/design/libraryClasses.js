import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import process from 'node:process'
import root from './root.cjs'

/**
 * 元件用到的 Tailwind class 清單：tailwind.classes.txt（發版時由 scripts/release-files.mjs 產生）
 *
 * 別的專案的 Tailwind 看這一個檔就好，不用每次掃描八百多個元件檔：啟動開發伺服器、打包都少等 4 秒左右，產生的樣式一樣。
 * 第一行是原始碼的指紋。對不上就不能用（還沒發版的 commit、直接在 src/shared-ui 裡改了元件），照樣掃描原始碼，
 * 否則新寫的 class 會沒有樣式，又看不出原因。
 */
export const CLASS_LIST = join(root, 'tailwind.classes.txt')

/** 會影響清單內容的檔案 */
const SOURCES = ['src/components/library', 'src/design', 'src/styles/library.css', 'src/styles/charts.css', 'tailwind.config.js', 'tailwind.preset.js']

function* filesIn(path) {
  const entries = readdirSync(path, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))
  for (const entry of entries) {
    const file = join(path, entry.name)
    if (entry.isDirectory()) yield* filesIn(file)
    else if (/\.(vue|ts|js|cjs)$/.test(entry.name)) yield file
  }
}

/** 原始碼的指紋；Windows 上 git 會把換行改成 \r\n，不能因此對不上 */
export function sourceMark(from = root) {
  const hash = createHash('sha1')
  for (const source of SOURCES) {
    const path = join(from, source)
    for (const file of /\.\w+$/.test(source) ? [path] : filesIn(path)) hash.update(readFileSync(file, 'latin1').replace(/\r\n/g, '\n'))
  }
  return hash.digest('hex')
}

/** 清單跟現在的原始碼對得上 */
export function listIsCurrent(from = root) {
  const list = join(from, basename(CLASS_LIST))
  return existsSync(list) && readFileSync(list, 'utf8').startsWith(`# ${sourceMark(from)}`)
}

/** 給別的專案接在 content 後面的：只看組件庫的這幾個檔 */
export function libraryContent(useList = listIsCurrent(), from = root) {
  // Tailwind 的 content 是 glob，路徑一律用 /。上層資料夾的名稱裡有 [ ] { } ! 這些字時會被當成 glob 的寫法
  // （Tailwind 會把 \ 換成 /，跳脫不了），改用相對於執行位置的路徑，那些名稱就不會出現
  const here = (/[[\]{}!*?|]/.test(from) ? relative(process.cwd(), from) : from).replace(/\\/g, '/')
  // 專案自己寫的 ./src/** 會把整個組件庫都掃進去：文件站、測試裡的 class 用不到，只會讓 CSS 變大，也更慢
  if (useList) return [`${here}/tailwind.classes.txt`, `!${here}/**/!(tailwind.classes.txt)`]
  return [
    `${here}/src/components/library/**/*.{vue,ts}`,
    `!${here}/!(src)/**`,
    `!${here}/*.*`,
    `!${here}/src/!(components)/**`,
    `!${here}/src/*.*`,
    `!${here}/src/components/!(library)/**`,
  ]
}
