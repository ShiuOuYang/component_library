import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const slash = (path) => path.replace(/\\/g, '/')
const HERE = slash(dirname(fileURLToPath(import.meta.url)))
/** 組件庫裡的檔案。比的時候不分大小寫：Windows 的磁碟機代號，一邊是 C:、另一邊可能是 c: */
const isOurs = (path) => `${slash(path)}/`.toLowerCase().startsWith(`${HERE.toLowerCase()}/`)

/**
 * 給其他專案用的 Vite 外掛
 *
 *   // vite.config.js
 *   import ui from './src/shared-ui/vite.plugin.js'
 *
 *   export default defineConfig({ plugins: [vue(), ui()] })
 *
 * 引用組件庫要的設定都在這裡，專案不用自己寫；以後的版本要多加設定時，專案也不用改：
 *   - '@ui' 指到組件庫的 src（'@ui'、'@ui/excel'、'@ui/styles/library.css'）
 *   - import { ChptButton } from '@ui' 只載入那個元件，不是整個組件庫：不然每次啟動開發伺服器，
 *     第一次開頁面要先處理九百多個檔，每個測試檔也要多等好幾秒
 *   - 打包時去掉沒用到的元件。Vite 把每個 .vue 都當成有副作用（會載入自己的樣式），要告訴它沒有
 *   - 開發伺服器找相依套件時不看組件庫的 index.html（那是文件站的），不然會說找不到 /src/main.js，也不會先準備好套件
 *   - Vitest 不跑組件庫自己的測試
 */
export default function sharedUi() {
  const entries = new Map() // '@ui/excel' → 名稱對照
  const namesIn = (source) => {
    if (!entries.has(source)) entries.set(source, namesOf(source === '@ui' ? 'index.ts' : `${source.slice(4)}.ts`))
    return entries.get(source)
  }
  let whole = false

  return {
    name: 'shared-ui',
    // 排在 vue、TypeScript 之後：拿到的已經是 JavaScript，只剩下真的用到的引入
    enforce: 'post',

    config(user) {
      const root = slash(resolve(user.root ?? '.'))
      const inside = slash(relative(root, HERE))
      // 測試用 vi.mock('@ui', …) 換掉某個函式時要整個載入：直接引用檔案的話換不到
      whole = !!process.env.VITEST && replacesUi(root)
      return {
        resolve: {
          alias: { '@ui': `${HERE}/src` },
          // 有人在 src/shared-ui 裡執行了 npm install 也只用專案的這一份：兩份 Vue 的話，元件的狀態會對不起來
          dedupe: ['vue'],
        },
        // 專案自己指定了從哪裡找起的，照專案的
        ...(user.optimizeDeps?.entries || user.build?.rollupOptions?.input
          ? {}
          : { optimizeDeps: { entries: ['**/*.html', '!**/__tests__/**', '!**/coverage/**', `!${inside}/**`] } }),
        // 沒有用 Vitest 的專案不受影響。前三個是 Vitest 預設就排除的，自己寫了 exclude 預設的就不算了
        test: { exclude: ['**/node_modules/**', '**/dist/**', '**/.{idea,git,cache,output,temp}/**', `${inside}/**`] },
      }
    },

    transform(code, id) {
      if (isOurs(id)) return id.endsWith('.vue') ? { moduleSideEffects: false } : null
      if (whole || !code.includes('@ui')) return null
      const direct = importDirectly(code, this.parse, namesIn)
      return direct === code ? null : { code: direct, map: null }
    },

    // 換了組件庫的版本
    watchChange(id) {
      if (isOurs(id)) entries.clear()
    },
  }
}

/** 專案裡有沒有 vi.mock('@ui', …)，或拿整個 @ui 去 vi.spyOn 的 */
function replacesUi(dir) {
  return readdirSync(dir, { withFileTypes: true }).some((entry) => {
    const path = `${dir}/${entry.name}`
    if (entry.isDirectory()) return !/^(\.|node_modules$|dist$|coverage$)/.test(entry.name) && !isOurs(path) && replacesUi(path)
    return /\.[cm]?[jt]sx?$/.test(entry.name) && /mock\(\s*(import\(\s*)?['"`]@ui|\* as \w+ from ['"]@ui/i.test(readFileSync(path, 'utf8'))
  })
}

/** 入口檔裡只有 export … from '…' 這一種寫法 */
const EXPORT_FROM = /^export (type )?(\*|\{[^}]*\}) from '([^']+)'/gm

/** 入口對外的名稱 → [檔案, 在檔案裡的名稱]；只有型別的不算。檔案是相對於 src/ 的路徑 */
export function namesOf(file) {
  const out = new Map()
  let source
  try {
    source = readFileSync(`${HERE}/src/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
  } catch {
    return out // 沒有這個入口：維持原樣，由 Vite 說找不到
  }
  for (const [, type, list, spec] of source.matchAll(EXPORT_FROM)) {
    if (type) continue
    const target = findFile(slash(relative(`${HERE}/src`, resolve(`${HERE}/src`, dirname(file), spec))))
    if (list === '*') {
      for (const [name, from] of namesOf(target)) if (!out.has(name)) out.set(name, from)
      continue
    }
    for (const part of list.slice(1, -1).split(',')) {
      const [, own, , name = own] = /^\s*(\w+)(\s+as\s+(\w+))?\s*$/.exec(part) ?? []
      if (name) out.set(name, [target, own])
    }
  }
  return out
}

/** './ui/index.js' 指的是 ui/index.ts */
function findFile(path) {
  const bare = path.replace(/\.js$/, '')
  return [path, `${bare}.ts`, `${bare}/index.ts`].find((p) => /\.\w+$/.test(p) && existsSync(`${HERE}/src/${p}`)) ?? path
}

/**
 * import { ChptButton, useToast } from '@ui' → 一個一個從它們自己的檔案引入。
 * 認不得的名稱留在原本那一行；行數不變，原始碼對照（source map）才不會跑掉
 */
export function importDirectly(code, parse, namesIn) {
  let ast
  try {
    ast = parse(code)
  } catch {
    return code // 不是 JavaScript
  }
  let out = ''
  let end = 0
  for (const node of ast.body) {
    const word = node.type === 'ImportDeclaration' ? 'import' : node.type === 'ExportNamedDeclaration' && node.source ? 'export' : null
    if (!word || !/^@ui(\/[\w-]+)?$/.test(node.source.value)) continue
    // import * as ui 要的就是整個入口
    if (node.specifiers.some((s) => s.type !== 'ImportSpecifier' && s.type !== 'ExportSpecifier')) continue
    const names = namesIn(node.source.value)
    const lines = []
    const rest = []
    for (const s of node.specifiers) {
      const wanted = word === 'import' ? s.imported : s.local
      const given = word === 'import' ? s.local : s.exported
      const from = names.get(wanted.name)
      const as = (own) => (own === given.name ? own : `${own} as ${given.name ?? JSON.stringify(given.value)}`)
      if (from) lines.push(`${word} { ${as(from[1])} } from '@ui/${from[0]}'`)
      else rest.push(as(wanted.name))
    }
    if (!lines.length) continue
    if (rest.length) lines.push(`${word} { ${rest.join(', ')} } from '${node.source.value}'`)
    out += code.slice(end, node.start) + lines.join('; ') + ';' + code.slice(node.start, node.end).replace(/[^\n]/g, '')
    end = node.end
  }
  return out + code.slice(end)
}
