#!/usr/bin/env node
/**
 * 組件庫發版
 *
 *   npm run release -- 0.2.0            準備好這一版的內容，印出接下來要執行的 git 指令
 *   npm run release -- --check v0.2.0   tag 跟內容對不對得起來（CI 在推 tag 時跑）
 *
 * 準備的內容：版本號（package.json、package-lock.json）、CHANGELOG 的「未發布」改成這一版並列出需要的套件、
 * 型別檔 types/、class 清單 tailwind.classes.txt。
 * 不會自己 commit、打 tag、推送：先看過改了什麼。
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { staleReleaseFiles, writeReleaseFiles } from './release-files.mjs'
import { compareVersions, isBreaking, isVersion, itemsOf, sectionsOf } from './versions.mjs'

const UNRELEASED = '未發布'

/** 這個版本號能不能用；可以就回傳 null */
export function versionProblem(version, current, unreleased) {
  if (!isVersion(version)) return `版本號要寫成 0.2.0 這樣，不是 ${version}`
  if (compareVersions(version, current) <= 0) return `要比現在的 ${current} 大`
  const items = itemsOf(unreleased)
  if (!items.size) return `CHANGELOG 的「${UNRELEASED}」是空的，沒有東西可以發`
  // 第一次發版以前沒有人在用，不受這條限制
  if (current === '0.0.0' || ![...items.keys()].some(isBreaking)) return null
  const [major, minor] = version.split('.').map(Number)
  const [oldMajor, oldMinor] = current.split('.').map(Number)
  if (oldMajor === 0 ? major > 0 || minor > oldMinor : major > oldMajor) return null
  const next = oldMajor === 0 ? `0.${oldMinor + 1}.0` : `${oldMajor + 1}.0.0`
  return `這一版有破壞性變更，至少要 ${next}：其他專案看版本號就知道升級要改東西`
}

/** 每個入口需要的套件，寫進 CHANGELOG；跟上一版不一樣的標出來 */
export function packageTable(entries, pkg, previous) {
  const ranges = { ...pkg.devDependencies, ...pkg.dependencies, ...pkg.peerDependencies }
  const before = previous && { ...previous.pkg.devDependencies, ...previous.pkg.dependencies, ...previous.pkg.peerDependencies }
  const rows = Object.entries(entries).map(([entry, { packages }]) => {
    const cells = ['vue', ...packages].map((name) => {
      const had = !previous || name === 'vue' || previous.entries[entry]?.packages.includes(name)
      const mark = !had ? '（新增）' : before && before[name] !== ranges[name] ? `（原本 ${before[name]}）` : ''
      return `\`${name}\` ${ranges[name]}${mark}`
    })
    return `| \`${entry === 'index' ? '@ui' : `@ui/${entry}`}\` | ${cells.join('、')} |`
  })
  return ['### 需要的套件', '', '有用到那個入口才需要。', '', '| 入口 | 套件 |', '|---|---|', ...rows, '', `樣式需要 \`tailwindcss\` ${ranges.tailwindcss}。`].join('\n')
}

/** 「## 未發布」改成這一版，前面留一個新的「未發布」 */
export function releasedChangelog(changelog, version, date, table) {
  const heading = `## ${UNRELEASED}`
  const at = changelog.search(new RegExp(`^${heading}\\s*$`, 'm'))
  if (at < 0) throw new Error(`CHANGELOG.md 沒有「${heading}」`)
  return `${changelog.slice(0, at)}${heading}\n\n## v${version}（${date}）\n\n${table}\n\n${changelog.slice(at + heading.length).trimStart()}`
}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const read = (file) => readFileSync(file, 'utf8')
const fail = (...lines) => {
  console.error(lines.join('\n'))
  process.exit(1)
}

/** 上一版的 entries.json、package.json；第一次發版沒有 */
function previousRelease() {
  const tag = git('tag', '--list', 'v*', '--sort=-v:refname').split('\n').find((t) => isVersion(t.slice(1)))
  return tag ? { entries: JSON.parse(git('show', `${tag}:src/entries.json`)), pkg: JSON.parse(git('show', `${tag}:package.json`)) } : null
}

/** 本地的日期；toISOString 是 UTC，早上八點前會變成前一天 */
function today() {
  const now = new Date()
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
}

async function prepare(version) {
  const pkg = JSON.parse(read('package.json'))
  const changelog = read('CHANGELOG.md')
  const unreleased = sectionsOf(changelog).find((s) => s.title === UNRELEASED)
  const problem = versionProblem(version, pkg.version, unreleased?.body ?? '')
  if (problem) fail(problem)
  if (git('status', '--porcelain')) fail('還有沒提交的檔案，先處理完再發版：', git('status', '--short'))
  if (git('tag', '--list', `v${version}`)) fail(`已經有 v${version} 這個 tag`)

  console.log(`準備 v${version}：型別檔要一分鐘左右…`)
  writeFileSync('CHANGELOG.md', releasedChangelog(changelog, version, today(), packageTable(JSON.parse(read('src/entries.json')), pkg, previousRelease())))
  // 只換版本號那一行，其他的格式照舊
  writeFileSync('package.json', read('package.json').replace(`"version": "${pkg.version}"`, `"version": "${version}"`))
  const lock = JSON.parse(read('package-lock.json'))
  lock.version = lock.packages[''].version = version
  writeFileSync('package-lock.json', `${JSON.stringify(lock, null, 2)}\n`)
  await writeReleaseFiles()

  const branch = git('branch', '--show-current')
  console.log(
    [
      '',
      '好了。先看一下 CHANGELOG.md 最上面那一段，沒問題再執行：',
      '',
      '  git add -A',
      `  git commit -m "發版 v${version}"`,
      `  git tag -a v${version} -m "v${version}"`,
      `  git push origin ${branch} v${version}`,
      '',
      '分支不能直接推時：先推一個發版用的分支、開 MR 合併，再到合併後的 commit 上打 tag。',
      '不發了，改回來：',
      '  git restore .',
      '  git clean -fd types tailwind.classes.txt',
    ].join('\n')
  )
}

async function verify(tag) {
  const version = tag.replace(/^v/, '')
  const problems = []
  if (JSON.parse(read('package.json')).version !== version) problems.push(`package.json 的版本是 ${JSON.parse(read('package.json')).version}`)
  if (!sectionsOf(read('CHANGELOG.md')).some((s) => s.version === version)) problems.push(`CHANGELOG.md 沒有 v${version} 這一段`)
  const temp = mkdtempSync(join(tmpdir(), 'shared-ui-'))
  try {
    const stale = await staleReleaseFiles(temp)
    if (stale.length) problems.push(`這些檔案跟原始碼對不上：${stale.slice(0, 10).join('、')}${stale.length > 10 ? `…共 ${stale.length} 個` : ''}`)
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
  if (problems.length) fail(`tag ${tag} 跟內容對不起來：`, ...problems.map((p) => `  ${p}`), '', '發版要用 npm run release，並把 tag 打在它產生的那個 commit 上')
  console.log(`✓ ${tag} 的版本號、CHANGELOG、型別檔、class 清單都對得上`)
}

if (import.meta.main) {
  const [first, second] = process.argv.slice(2)
  if (first === '--check' && second) await verify(second)
  else if (first && !first.startsWith('-')) await prepare(first.replace(/^v/, ''))
  else fail('用法：npm run release -- 0.2.0')
}
