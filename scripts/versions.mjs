/**
 * 版本號與 CHANGELOG.md 的讀法（release.mjs、shared-ui.mjs 共用；只用 Node 內建的功能，別的專案直接執行得起來）
 */

const parts = (version) => /^v?(\d+)\.(\d+)\.(\d+)/.exec(version)?.slice(1).map(Number)
export const isVersion = (text) => /^\d+\.\d+\.\d+$/.test(text)

/** a 比較新：正數；一樣：0 */
export function compareVersions(a, b) {
  const [x, y] = [parts(a), parts(b)]
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]
}

/** 裝的版本合不合 package.json 寫的範圍；認得 ^1.2.3、~1.2.3、>=1.2.3、1.2.3，其他的寫法一律當成合 */
export function satisfies(version, range) {
  const [, mark, wanted] = /^\s*(\^|~|>=|)\s*(\d+(?:\.\d+){0,2})\s*$/.exec(range) ?? []
  const have = parts(version)
  if (!wanted || !have) return true
  const need = [...wanted.split('.').map(Number), 0, 0].slice(0, 3)
  if (compareVersions(have.join('.'), need.join('.')) < 0) return false
  if (mark === '>=') return true
  if (mark === '~') return have[0] === need[0] && have[1] === need[1]
  if (mark === '') return have.join() === need.join()
  // ^：最左邊不是 0 的那個數字要一樣
  const at = need.findIndex((n) => n > 0)
  return have.slice(0, (at < 0 ? 2 : at) + 1).join() === need.slice(0, (at < 0 ? 2 : at) + 1).join()
}

/** CHANGELOG.md 的每一段：「## 未發布」「## v0.2.0（2026-12-31）」… */
export function sectionsOf(changelog) {
  return changelog
    .split(/^(?=## )/m)
    .slice(1)
    .map((text) => {
      const [heading, ...rest] = text.split(/\r?\n/)
      const title = heading.slice(3).trim()
      return { title, version: /^v(\d+\.\d+\.\d+)/.exec(title)?.[1] ?? null, body: rest.join('\n').trim() }
    })
}

/** 一段裡各個小標題有哪幾項：Map「⚠️ 破壞性變更」→ [第一句…] */
export function itemsOf(body) {
  const out = new Map()
  for (const part of body.split(/^(?=### )/m)) {
    if (!part.startsWith('### ')) continue
    const [heading, ...lines] = part.split(/\r?\n/)
    const items = lines.filter((line) => line.startsWith('- ')).map((line) => (/^- \*\*(.+?)\*\*/.exec(line)?.[1] ?? line.slice(2)).replace(/`/g, ''))
    if (items.length) out.set(heading.slice(4).trim(), items)
  }
  return out
}

export const isBreaking = (title) => title.includes('破壞性變更')
