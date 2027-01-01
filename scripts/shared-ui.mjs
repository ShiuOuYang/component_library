#!/usr/bin/env node
/**
 * 給引用組件庫的專案用：看版本、換版本、檢查設定。在專案的資料夾執行：
 *
 *   node src/shared-ui/scripts/shared-ui.mjs            現在是哪一版、後來出了哪些版本
 *   node src/shared-ui/scripts/shared-ui.mjs v0.2.0     換到這一版，升級、退版都一樣；latest 是最新的一版
 *   node src/shared-ui/scripts/shared-ui.mjs check      檢查設定有沒有少（CI 也可以跑，有錯會失敗）
 *
 * 不會安裝套件，也不會幫忙 commit：要做什麼會印出來。
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, dirname, join, posix, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { compareVersions, isBreaking, isVersion, itemsOf, satisfies, sectionsOf } from './versions.mjs'

const slash = (path) => path.replace(/\\/g, '/')
const UI = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const say = (...lines) => console.log(lines.join('\n'))
const fail = (...lines) => {
  console.error(lines.join('\n'))
  process.exit(1)
}
const read = (file) => readFileSync(file, 'utf8')
const json = (file) => JSON.parse(read(file))

/** 引用組件庫的專案：往外找第一個有 package.json 的資料夾 */
function findProject() {
  for (let dir = dirname(UI); ; dir = dirname(dir)) {
    if (existsSync(join(dir, 'package.json'))) return dir
    if (dirname(dir) === dir) return null
  }
}
const PROJECT = findProject()
/** 組件庫在專案裡的位置，通常是 src/shared-ui */
const WHERE = PROJECT && slash(relative(PROJECT, UI))
const FOLDER = basename(UI)
const COMMAND = `node ${WHERE}/scripts/shared-ui.mjs`

const run = (cwd, args, options) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...options }).trimEnd()
/** 在組件庫裡執行 git；失敗時回傳 null */
const git = (...args) => {
  try {
    return run(UI, args)
  } catch {
    return null
  }
}
/** 在專案裡執行 git；失敗時回傳空字串 */
const projectGit = (...args) => {
  try {
    return run(PROJECT, args)
  } catch {
    return ''
  }
}

// === 版本 ===

/** 發過的版本，新的在前面 */
const releases = () =>
  (git('tag', '--list', 'v*') ?? '')
    .split('\n')
    .map((tag) => tag.slice(1))
    .filter(isVersion)
    .sort(compareVersions)
    .reverse()

/** 現在的版本。CI 只抓一個 commit 時沒有 tag，照 package.json 寫的 */
function current() {
  const { version } = json(join(UI, 'package.json'))
  const tags = (git('tag', '--points-at', 'HEAD') ?? '').split('\n')
  return { version, released: tags.includes(`v${version}`) || !releases().length, commit: git('rev-parse', '--short', 'HEAD') }
}
const nameOf = ({ version, released, commit }) => (released ? `v${version}` : `${commit}（v${version} 之後、還沒發版的內容）`)

const changedFiles = () => (git('status', '--porcelain') ?? '').split('\n').filter(Boolean)
/** 只在這台電腦、還沒推出去的 commit 有幾個 */
const localCommits = () => Number(git('rev-list', '--count', 'HEAD', '--not', '--remotes', '--tags') ?? 0)

/** 專案記錄的是不是現在這一版：git pull 不會自動換，接著 commit 就把別人升級的又改回去了 */
function notRecorded() {
  const recorded = /^160000 (\w+)/.exec(projectGit('ls-files', '--stage', '--', WHERE))?.[1]
  if (!recorded || recorded === git('rev-parse', 'HEAD')) return null
  return ['專案記錄的不是現在這一版', `剛換好版本：git add ${WHERE}，再 commit`, `不是你換的（剛 pull、換分支）：git submodule update --init ${WHERE}`]
}

function fetchVersions() {
  try {
    run(UI, ['fetch', '--quiet', '--tags', 'origin'], { timeout: 60_000 })
  } catch (error) {
    const why = String(error.stderr ?? '').trim().split('\n')[0]
    say(`⚠ 沒有抓到新的版本，只看得到這台電腦上已經有的${why ? `（${why}）` : ''}`, '')
  }
}

/** 印出 from 之後每一版改了什麼 */
function printNotes(changelog, from) {
  const sections = sectionsOf(changelog).filter((s) => s.version && compareVersions(s.version, from) > 0)
  for (const { title, body } of sections) {
    say('', title)
    for (const [heading, items] of itemsOf(body)) {
      // 破壞性變更全部列出來，其他的看個大概
      const shown = isBreaking(heading) ? items : items.slice(0, 8)
      say(`  ${heading}`, ...shown.map((item) => `    - ${item}`))
      if (items.length > shown.length) say(`    …還有 ${items.length - shown.length} 項`)
    }
  }
}

function status() {
  fetchVersions()
  const now = current()
  say(`共用組件庫：${nameOf(now)}（${WHERE}）`)
  const problem = notRecorded()
  if (problem) say('', `⚠ ${problem[0]}`, ...problem.slice(1).map((line) => `    ${line}`))
  const [latest] = releases()
  if (!latest || compareVersions(latest, now.version) <= 0) return say('', '已經是最新的版本')
  printNotes(git('show', `v${latest}:CHANGELOG.md`), now.version)
  say('', `換到最新版：${COMMAND} v${latest}`)
}

function switchTo(wanted, force) {
  fetchVersions()
  const versions = releases()
  const version = wanted === 'latest' ? versions[0] : wanted.replace(/^v/, '')
  if (!versions.includes(version)) fail(`沒有 ${wanted} 這一版。發過的版本：${versions.map((v) => `v${v}`).join('、') || '（還沒有）'}`)
  const now = current()
  if (now.released && now.version === version) return say(`已經是 v${version}`)
  const changed = changedFiles()
  if (changed.length) fail(`${WHERE} 裡有改過的檔案，換版本會弄丟：`, ...changed.map((f) => `  ${f}`), '', '元件要改的話，到組件庫的專案改、發新的版本。')
  if (localCommits()) fail(`${WHERE} 裡有還沒推出去的 commit，換版本之後會找不到。先推到組件庫的分支。`)

  // 先確認這一版要的套件都有，再換：換了才發現少套件，專案就打不開了
  const show = (file) => git('show', `v${version}:${file}`)
  const problems = packageProblems(JSON.parse(show('package.json')), JSON.parse(show('src/entries.json')))
  if (problems.length && !force) {
    fail(`v${version} 要用的，專案裡還沒有：`, ...problems.map((p) => `  ${p}`), '', '先處理好再換版本（安裝套件要連外網時，先跟 IT 申請）。', `還是要先換：${COMMAND} v${version} --force`)
  }

  git('checkout', '--quiet', `v${version}`)
  if (git('rev-parse', 'HEAD') !== git('rev-parse', `v${version}^{commit}`)) fail(`沒有換成功，${WHERE} 還是 ${nameOf(current())}`)
  const newer = compareVersions(version, now.version) > 0
  say(`${newer ? '升級' : '退回'}到 v${version}（原本是 ${nameOf(now)}）`)
  if (newer) printNotes(show('CHANGELOG.md'), now.version)
  if (problems.length) say('', '還要處理：', ...problems.map((p) => `  ${p}`))
  say(
    '',
    '接下來：',
    `  1. ${COMMAND} check`,
    '  2. 跑專案自己的型別檢查、測試、打包，看一下有用到的頁面',
    ...(notRecorded() ? [`  3. 沒問題再提交：git add ${WHERE}`, `                   git commit -m "共用組件庫換到 v${version}"`] : ['專案記錄的就是這一版，不用提交。']),
    ...(now.released ? [`要換回來：${COMMAND} v${now.version}`] : [])
  )
}

// === 專案用了什麼 ===

/** 專案自己的檔案（不含組件庫、套件、打包結果） */
function* projectFiles(dir = PROJECT) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (!/^(\.|(node_modules|dist|coverage|public)$)/.test(entry.name) && path !== UI) yield* projectFiles(path)
    } else if (/\.(vue|[cm]?[jt]sx?|css|scss|less|html)$/.test(entry.name)) yield path
  }
}

const IMPORT = /(?:\bfrom|\bimport|\bimport\(|\brequire\()\s*['"]([^'"]+)['"]/g
/** 給專案直接引用的檔案；其他的都是組件庫內部的，換版本時可能會搬走 */
const OPEN = /\/styles\/(library|icons)\.css$|\/(vite\.plugin|tailwind\.preset)(\.js)?$/
/** 樣式檔裡，寫在這些前面的才算在最前面 */
const BEFORE_IMPORT = /^(\s|\/\*[\s\S]*?\*\/|@charset[^;]*;|@import[^;]*;)*$/

let usage = null
function used() {
  if (usage) return usage
  /** entries：入口 → 哪個檔用到；deep：引用了內部檔案的；css：有 @tailwind base 的樣式檔 */
  usage = { entries: new Map(), deep: [], css: [], icons: false, words: new Set() }
  for (const file of projectFiles()) {
    const text = read(file)
    const name = slash(relative(PROJECT, file))
    if (/styles\/icons\.css|material[-+ ]symbols/i.test(text)) usage.icons = true
    if (/@tailwind\s+base|tailwindcss\/base/.test(text)) {
      const at = text.search(/@import\s[^;]*styles\/library\.css/)
      usage.css.push({ name, library: at >= 0, first: at >= 0 && BEFORE_IMPORT.test(text.slice(0, at)) })
    }
    for (const word of ['useToast', 'useConfirm', 'ChptToast', 'ChptConfirmHost', 'chpt-toast', 'chpt-confirm-host']) if (text.includes(word)) usage.words.add(word)
    for (const [, path] of text.matchAll(IMPORT)) {
      const entry = /^@ui(?:\/([\w-]+))?$/.exec(path)
      if (entry) {
        if (!usage.entries.has(entry[1] ?? 'index')) usage.entries.set(entry[1] ?? 'index', name)
      } else if ((path.startsWith('@ui/') || path.split('/').includes(FOLDER)) && !OPEN.test(path)) usage.deep.push(`${name}：${path}`)
    }
  }
  return usage
}

/** 裝在專案裡的版本；沒有就是 null */
function installed(name) {
  for (let dir = PROJECT; ; dir = dirname(dir)) {
    const file = join(dir, 'node_modules', name, 'package.json')
    if (existsSync(file)) return json(file).version
    if (dirname(dir) === dir) return null
  }
}

/** 用到的入口需要、專案裡沒有或版本不合的套件 */
function packageProblems(pkg, entries) {
  const ranges = { ...pkg.devDependencies, ...pkg.dependencies, ...pkg.peerDependencies }
  const problems = []
  const wanted = new Map([
    ['vue', '每個元件'],
    ['tailwindcss', '元件的樣式'],
  ])
  for (const [entry, file] of used().entries) {
    const name = entry === 'index' ? '@ui' : `@ui/${entry}`
    if (!entries[entry]) problems.push(`沒有 ${name} 這個入口（${file} 有用到）`)
    for (const p of entries[entry]?.packages ?? []) if (!wanted.has(p)) wanted.set(p, ` ${name} `)
  }
  for (const [name, by] of wanted) {
    const version = installed(name)
    if (!version) problems.push(`${name} ${ranges[name]}：${by.trimStart()}要用，還沒安裝`)
    else if (!satisfies(version, ranges[name])) problems.push(`${name} ${ranges[name]}：${by.trimStart()}要用，現在裝的是 ${version}`)
  }
  return problems
}

// === 檢查設定 ===

const firstFile = (...names) => names.map((name) => join(PROJECT, name)).find((file) => existsSync(file))
const configFile = (base) => firstFile(...['js', 'ts', 'mjs', 'cjs', 'mts', 'cts'].map((ext) => `${base}.${ext}`))
const mentions = (file, pattern) => !!file && pattern.test(read(file))
const FOLDER_PATTERN = new RegExp(FOLDER.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))

const results = []
const ok = (text) => results.push(['✓', text])
const bad = (text, ...fix) => results.push(['✗', text, fix])
const warn = (text, ...fix) => results.push(['!', text, fix])

async function check() {
  checkVersion()
  const pkg = json(join(UI, 'package.json'))
  const problems = packageProblems(pkg, json(join(UI, 'src/entries.json')))
  if (problems.length) bad('套件', ...problems)
  else if (!used().entries.size) ok('還沒有用到任何元件，不用裝套件')
  else ok(`需要的套件都有（用到 ${[...used().entries.keys()].map((e) => (e === 'index' ? '@ui' : `@ui/${e}`)).join('、')}）`)

  const vite = configFile('vite.config')
  if (mentions(vite, /vite\.plugin/)) ok('Vite 外掛')
  else bad(`${vite ? basename(vite) : 'vite.config'} 沒有用組件庫的外掛`, `import ui from './${WHERE}/vite.plugin.js'`, 'plugins: [vue(), ui()]')

  if (satisfies(installed('tailwindcss') ?? '0.0.0', pkg.devDependencies.tailwindcss)) await checkTailwind()
  checkStyles()
  checkTools()
  checkCode()

  say(`共用組件庫 ${nameOf(current())}（${WHERE}）`, '')
  for (const [mark, text, fix = []] of results) say(`${mark} ${text}`, ...fix.map((line) => `    ${line}`))
  const count = (mark) => results.filter(([m]) => m === mark).length
  say('', count('✗') ? `有 ${count('✗')} 項要處理` : count('!') ? `可以用，有 ${count('!')} 項建議看一下` : '設定都對')
  if (count('✗')) process.exitCode = 1
}

function checkVersion() {
  const now = current()
  const changed = changedFiles()
  if (changed.length) bad(`${WHERE} 裡有改過的檔案：${changed.map((f) => f.slice(3)).join('、')}`, '元件要改的話，到組件庫的專案改、發新的版本')
  // CI 抓得到，就表示已經推出去了
  else if (!process.env.CI && localCommits()) bad(`${WHERE} 的 commit 還沒推出去，別人會抓不到`, '先推到組件庫，再提交專案')
  else if (now.released) ok(`版本 v${now.version}`)
  else warn(`不是發過的版本：${nameOf(now)}`, `試用可以，要上線的換到發過的版本：${COMMAND} latest`)
  const problem = notRecorded()
  if (problem) warn(...problem)
  if (existsSync(join(UI, 'node_modules'))) bad(`${WHERE} 裡有 node_modules，會有兩份 Vue`, `刪掉 ${WHERE}/node_modules；套件只裝在專案裡`)
}

function checkStyles() {
  const { css, icons } = used()
  const LINE = "@import '@ui/styles/library.css';"
  if (!css.length) bad('找不到有 @tailwind base 的樣式檔', '專案的樣式檔要有：', LINE, '@tailwind base;', '@tailwind components;', '@tailwind utilities;')
  else if (!css.some((f) => f.library)) bad('沒有引入元件的全域樣式', `${css[0].name} 的第一行加上：${LINE}`)
  else if (!css.some((f) => f.first)) bad(`${css.find((f) => f.library).name} 的 ${LINE} 要放在最前面，不然不會生效`)
  else ok(`元件的全域樣式（${css.find((f) => f.first).name}）`)
  if (!icons) warn('沒有引入圖示字型，圖示會變成英文字', "進入點（main.ts、main.js）加上：import '@ui/styles/icons.css'")
}

/** 編輯器、ESLint、CI */
function checkTools() {
  const tsconfigs = readdirSync(PROJECT).filter((name) => /^tsconfig.*\.json$/.test(name))
  if (tsconfigs.length && !tsconfigs.some((name) => read(join(PROJECT, name)).includes(`${WHERE}/types`))) {
    warn('TypeScript 不知道 @ui 在哪裡', 'tsconfig 的 paths 加上：', `"@ui": ["./${WHERE}/types/index.d.ts"],`, `"@ui/*": ["./${WHERE}/types/*"]`, `exclude 加上："${WHERE}"`)
  }
  const eslint = configFile('eslint.config') ?? firstFile('.eslintrc.cjs', '.eslintrc.js', '.eslintrc.json')
  if (eslint && ![eslint, firstFile('.eslintignore')].some((file) => mentions(file, FOLDER_PATTERN))) warn('ESLint 會連組件庫一起檢查', `${basename(eslint)} 加上：{ ignores: ['${WHERE}/**'] }`)
  if (installed('prettier') && !mentions(firstFile('.prettierignore'), FOLDER_PATTERN)) warn('Prettier 會改到組件庫的檔案', `.prettierignore 加上一行：${WHERE}`)
  const ci = firstFile('.gitlab-ci.yml')
  if (ci && !mentions(ci, /GIT_SUBMODULE_STRATEGY|git submodule/)) warn('GitLab CI 不會抓組件庫，會找不到 @ui', '.gitlab-ci.yml 的 variables 加上：GIT_SUBMODULE_STRATEGY: recursive')
  const url = projectGit('config', '--file', '.gitmodules', '--get', `submodule.${WHERE}.url`)
  const better = relativeUrl(projectGit('remote', 'get-url', 'origin'), url)
  if (better) warn('.gitmodules 寫的是完整網址，CI 的權限（job token）用不上', `改成相對網址：git submodule set-url ${WHERE} ${better}`)
}

/** 'https://host/a/b.git'、'git@host:a/b.git' → ['host', 'a/b.git'] */
const partsOf = (url) => /^(?:\w+:\/\/)?(?:[^@/]+@)?([^/:]+)(?::\d+)?[/:](.+)$/.exec(url)?.slice(1)
/** 兩個專案在同一台主機時，組件庫相對於專案的網址；已經是相對的、不同主機的就不用改 */
function relativeUrl(project, library) {
  if (!library || library.startsWith('.')) return null
  const [mine, theirs] = [partsOf(project), partsOf(library)]
  if (!mine || !theirs || mine[0] !== theirs[0]) return null
  return posix.relative(`/${mine[1]}`, `/${theirs[1]}`)
}

function checkCode() {
  const { words, deep } = used()
  const has = (...names) => names.some((name) => words.has(name))
  if (has('useToast') && !has('ChptToast', 'chpt-toast')) bad('用了 useToast()，但沒有放 <ChptToast />，訊息不會出現', 'App.vue 放一個 <ChptToast />')
  if (has('useConfirm') && !has('ChptConfirmHost', 'chpt-confirm-host')) bad('用了 useConfirm()，但沒有放 <ChptConfirmHost />，會一直等不到回答', 'App.vue 放一個 <ChptConfirmHost />')
  if (deep.length) warn('引用了組件庫內部的檔案，換版本時可能會搬走', ...deep.slice(0, 8), ...(deep.length > 8 ? [`…共 ${deep.length} 個`] : []), '改成從入口引入：@ui、@ui/excel…')
}

async function checkTailwind() {
  const file = configFile('tailwind.config')
  if (!file) return bad('找不到 tailwind.config')
  const name = basename(file)
  const require = createRequire(join(PROJECT, 'package.json'))
  let config, theme, ui
  try {
    config = require('tailwindcss/loadConfig')(file)
    theme = require('tailwindcss/resolveConfig')(config)
    ui = (await import(pathToFileURL(join(UI, 'tailwind.preset.js')).href)).default
  } catch (error) {
    return bad(`${name} 讀不起來`, String(error.message ?? error).split('\n')[0])
  }
  const before = results.length
  const CONTENT = 'content: [原本的, ...ui.content]'
  if (!theme.theme.colors.content?.primary) {
    const load = mentions(file, /module\.exports/) ? `const ui = require('./${WHERE}/tailwind.preset.js').default` : `import ui from './${WHERE}/tailwind.preset.js'`
    return bad(`${name} 沒有用組件庫的設定，元件會沒有顏色`, load, 'presets: [ui]', CONTENT)
  }
  if (theme.prefix) return bad(`${name} 設了 prefix，元件的 class 都會對不起來`, '這一項要拿掉')
  if (theme.separator !== ':') return bad(`${name} 設了 separator，元件的 hover:、md: 這些都會對不起來`, '這一項要拿掉')

  const content = Array.isArray(config.content) ? config.content : (config.content?.files ?? [])
  if (!ui.content.every((path) => content.includes(path))) bad(`${name} 的 content 沒有接上組件庫的，元件會沒有樣式`, CONTENT)
  const kept = new Set((theme.safelist ?? []).map((item) => String(item.pattern ?? item)))
  if (!ui.safelist.every((item) => kept.has(String(item.pattern ?? item)))) bad(`${name} 自己的 safelist 蓋掉了組件庫的，有些顏色會不見`, 'safelist: [原本的, ...ui.safelist]')
  if (!theme.corePlugins.includes('preflight')) bad(`${name} 關掉了 preflight，元件的框線、按鈕會走樣`, 'corePlugins 不要關掉 preflight')
  if (typeof theme.important === 'string') bad(`${name} 設了 important: '${theme.important}'，對話框、選單會沒有樣式`, '它們放在 <body> 下，不在這個範圍裡；改成 important: true 或拿掉')

  const clashes = await themeClashes(ui, config, { postcss: require('postcss'), tailwindcss: require('tailwindcss') })
  if (clashes.length) {
    const some = clashes.slice(0, 10).join('、') + (clashes.length > 10 ? '…' : '')
    warn(`${name} 有同名的設定，用到這些 class 的元件會跟組件庫不一樣（${clashes.length} 個）`, some, '不是故意的話，把專案自己的那個名稱改掉')
  }
  if (results.length === before) ok(`Tailwind 設定（${name}）`)
}

/** 專案的 theme 蓋掉了元件用到的哪些 class：兩種設定各產生一次樣式，看哪裡不一樣 */
async function themeClashes(ui, config, { postcss, tailwindcss }) {
  const list = join(UI, 'tailwind.classes.txt')
  if (!existsSync(list)) return []
  const content = [{ raw: read(list) }]
  const styles = async (options) => {
    const { root } = await postcss([tailwindcss({ ...options, important: false, safelist: [], content })]).process('@tailwind utilities;', { from: undefined })
    const rules = new Map()
    root.walkRules((rule) => {
      const key = `${rule.parent.type === 'atrule' ? `${rule.parent.params} ` : ''}${rule.selector}`
      rules.set(key, (rules.get(key) ?? '') + rule.nodes.map(String).join(';'))
    })
    return rules
  }
  const [mine, theirs] = [await styles({ presets: [ui] }), await styles(config)]
  const names = [...mine].filter(([key, css]) => theirs.get(key) !== css).map(([key]) => (/\.((?:\\.|[\w-])+)/.exec(key)?.[1] ?? key).replace(/\\/g, ''))
  return [...new Set(names)]
}

const [command, ...options] = process.argv.slice(2)
if (!PROJECT) fail('這支指令給引用組件庫的專案用，要在專案裡執行（組件庫放在 src/shared-ui）')
if (!command) status()
else if (command === 'check') await check()
else if (command === 'latest' || isVersion(command.replace(/^v/, ''))) switchTo(command, options.includes('--force'))
else fail(`不認得 ${command}`, '', `  ${COMMAND}            現在是哪一版、後來出了哪些版本`, `  ${COMMAND} v0.2.0     換到這一版（latest 是最新的）`, `  ${COMMAND} check      檢查設定`)
