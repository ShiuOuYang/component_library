import { afterEach, describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'

/**
 * 其他專案換版本、檢查設定用的指令（scripts/shared-ui.mjs）
 *
 * ⚠️ 它在別人的專案裡執行 git checkout：弄錯會蓋掉別人改到一半的檔案，或換到一個跑不起來的版本。
 *    這裡用真的 git 建一個組件庫和一個引用它的專案來試。
 */
const dirs = []
/** 連到真的 node_modules 的捷徑：先拿掉再清暫存資料夾，才不會連裡面的套件一起刪 */
const links = []
afterEach(() => {
  links.splice(0).forEach((link) => unlinkSync(link))
  dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true }))
})

const write = (dir, files) => {
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true })
    writeFileSync(join(dir, name), typeof text === 'string' ? text : JSON.stringify(text))
  }
}
const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', '-c', 'commit.gpgsign=false', '-c', 'tag.gpgsign=false', '-c', 'advice.addEmbeddedRepo=false', '-c', 'init.defaultBranch=main', ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()

/** 在專案裡執行指令 */
const run = (CI, project, args) => {
  const { status, stdout, stderr } = spawnSync(process.execPath, ['src/shared-ui/scripts/shared-ui.mjs', ...args], { cwd: project, encoding: 'utf8', env: { ...process.env, CI } })
  return { status, text: `${stdout}${stderr}` }
}
const ui = (project, ...args) => run('', project, args)
const uiInCi = (project, ...args) => run('true', project, args)

/** 發一版：改檔案、commit、打 tag、推出去 */
function release(library, version, files) {
  write(library, files)
  git(library, 'add', '-A')
  git(library, 'commit', '-qm', `v${version}`)
  git(library, 'tag', `v${version}`)
  git(library, 'push', '-q', 'origin', 'HEAD:main', '--tags')
}
const pkg = (version) => ({ version, peerDependencies: { vue: '^3.5.0' }, dependencies: { d3: '^7.9.0', xlsx: '^0.18.5', jsqr: '^1.4.0' }, devDependencies: { tailwindcss: '^3.4.19' } })

/** 組件庫有三版：0.2.0 有破壞性變更，0.10.0 的 @ui/excel 多要一個套件。專案用 0.1.0 */
function setUp() {
  const dir = mkdtempSync(join(tmpdir(), 'shared-ui-'))
  dirs.push(dir)
  const [remote, library, project] = ['ui.git', 'ui', 'project'].map((name) => join(dir, name))
  mkdirSync(library)
  git(dir, 'init', '-q', '--bare', remote)
  git(library, 'init', '-q')
  git(library, 'remote', 'add', 'origin', remote)
  for (const script of ['shared-ui.mjs', 'versions.mjs']) {
    mkdirSync(join(library, 'scripts'), { recursive: true })
    cpSync(`scripts/${script}`, join(library, 'scripts', script))
  }
  const entries = { index: { packages: ['d3'] }, excel: { packages: ['xlsx'] } }
  const notes = ['## v0.1.0（2026-01-01）\n\n### 新增\n\n- **第一版**\n']
  const changelog = (...more) => (notes.unshift(...more), `# 變更紀錄\n\n## 未發布\n\n${notes.join('\n')}`)
  release(library, '0.1.0', { 'package.json': pkg('0.1.0'), 'src/entries.json': entries, 'CHANGELOG.md': changelog() })
  release(library, '0.2.0', { 'package.json': pkg('0.2.0'), 'CHANGELOG.md': changelog('## v0.2.0（2026-02-01）\n\n### ⚠️ 破壞性變更\n\n- **拿掉 `foo`**（說明）\n\n### 新增\n\n- **新的按鈕**\n') })
  release(library, '0.10.0', {
    'package.json': pkg('0.10.0'),
    'src/entries.json': { ...entries, excel: { packages: ['xlsx', 'jsqr'] } },
    'CHANGELOG.md': changelog('## v0.10.0（2026-03-01）\n\n### 變更\n\n- **表格變快**\n'),
  })

  const installed = Object.entries({ vue: '3.5.17', d3: '7.9.0', xlsx: '0.18.5', tailwindcss: '3.4.19' })
  write(project, {
    'package.json': { name: 'project' },
    'src/Page.vue': `<script setup>\nimport { ChptButton } from '@ui'\nimport { ChptExcelEditor } from "@ui/excel"\n</script>`,
    '.gitignore': 'node_modules',
    ...Object.fromEntries(installed.map(([name, version]) => [`node_modules/${name}/package.json`, { version }])),
  })
  git(project, 'init', '-q')
  const inside = join(project, 'src/shared-ui')
  git(project, 'clone', '-q', remote, 'src/shared-ui')
  git(inside, 'checkout', '-q', 'v0.1.0')
  git(project, 'add', '-A')
  git(project, 'commit', '-qm', '引用組件庫')
  return { library, project, inside, version: () => JSON.parse(readFileSync(join(inside, 'package.json'), 'utf8')).version }
}

describe('看版本、換版本', () => {
  it('不帶參數：現在是哪一版、後來每一版改了什麼（新的在前面），不動任何檔案', () => {
    const { project, version } = setUp()
    const { status, text } = ui(project)
    expect(status).toBe(0)
    expect(text).toContain('共用組件庫：v0.1.0（src/shared-ui）')
    expect(text.indexOf('v0.10.0（2026-03-01）')).toBeGreaterThan(0)
    expect(text.indexOf('v0.2.0（2026-02-01）')).toBeGreaterThan(text.indexOf('v0.10.0（2026-03-01）'))
    expect(text).toContain('- 拿掉 foo')
    expect(text).not.toContain('第一版')
    expect(text).toContain('換到最新版：node src/shared-ui/scripts/shared-ui.mjs v0.10.0')
    expect(version()).toBe('0.1.0')
    expect(git(project, 'status', '--porcelain')).toBe('')
  })

  it('升級：列出破壞性變更和接下來要做的，專案要自己提交；再退回原本的版本', () => {
    const { project, version } = setUp()
    const up = ui(project, 'v0.2.0')
    expect(up.status).toBe(0)
    expect(up.text).toContain('升級到 v0.2.0（原本是 v0.1.0）')
    expect(up.text).toContain('⚠️ 破壞性變更\n    - 拿掉 foo')
    expect(up.text).not.toContain('表格變快')
    expect(up.text).toContain('git add src/shared-ui')
    expect(up.text).toContain('要換回來：node src/shared-ui/scripts/shared-ui.mjs v0.1.0')
    expect(version()).toBe('0.2.0')
    expect(git(project, 'status', '--porcelain')).toBe('M src/shared-ui')
    expect(git(project, 'log', '--oneline').split('\n')).toHaveLength(1)

    const back = ui(project, '0.1.0')
    expect(back.text).toContain('退回到 v0.1.0（原本是 v0.2.0）')
    expect(back.text).not.toContain('破壞性變更')
    // 專案記錄的就是這一版：不要叫人提交
    expect(back.text).toContain('專案記錄的就是這一版，不用提交')
    expect(back.text).not.toContain('git add')
    expect(version()).toBe('0.1.0')
    expect(git(project, 'status', '--porcelain')).toBe('')
    expect(ui(project, 'v0.1.0').text).toBe('已經是 v0.1.0\n')
  })

  it('有用到的入口多要一個套件、專案沒裝：不換，說清楚少了什麼；--force 才換', () => {
    const { project, version } = setUp()
    const { status, text } = ui(project, 'latest')
    expect(status).toBe(1)
    expect(text).toContain('v0.10.0 要用的，專案裡還沒有：\n  jsqr ^1.4.0：@ui/excel 要用，還沒安裝')
    expect(version()).toBe('0.1.0')

    const forced = ui(project, 'latest', '--force')
    expect(forced.status).toBe(0)
    expect(forced.text).toContain('還要處理：\n  jsqr ^1.4.0')
    expect(version()).toBe('0.10.0')
  })

  it('裝了但版本不合、用到的入口那一版還沒有：也不換', () => {
    const { project, version } = setUp()
    write(project, {
      'node_modules/xlsx/package.json': { version: '0.17.4' },
      'src/Scan.vue': `<script setup>\nimport { ChptCameraScanner } from '@ui/camera'\n</script>`,
    })
    const { status, text } = ui(project, 'v0.2.0')
    expect(status).toBe(1)
    expect(text).toContain('  xlsx ^0.18.5：@ui/excel 要用，現在裝的是 0.17.4')
    expect(text).toContain('  沒有 @ui/camera 這個入口（src/Scan.vue 有用到）')
    expect(version()).toBe('0.1.0')
  })

  it('沒有用到那個入口：不要求那個套件（打包出來的檔案裡有的不算）', () => {
    const { project, version } = setUp()
    write(project, { 'src/Page.vue': `<script setup>\nimport { ChptButton } from '@ui'\n</script>`, 'dist/old.js': `import { ChptExcelEditor } from '@ui/excel'` })
    expect(ui(project, 'latest').status).toBe(0)
    expect(version()).toBe('0.10.0')
    expect(ui(project).text).toContain('已經是最新的版本')
  })

  it('組件庫裡有改過的檔案、還沒推出去的 commit：不換，內容都還在', () => {
    const { project, inside, version } = setUp()
    write(inside, { 'src/entries.json': '{"index":{"packages":[]}}' })
    const changed = ui(project, 'v0.2.0')
    expect(changed.status).toBe(1)
    expect(changed.text).toContain(' M src/entries.json')
    expect(readFileSync(join(inside, 'src/entries.json'), 'utf8')).toBe('{"index":{"packages":[]}}')

    git(inside, 'commit', '-qam', '直接改在這裡')
    const committed = ui(project, 'v0.2.0')
    expect(committed.status).toBe(1)
    expect(committed.text).toContain('還沒推出去的 commit')
    expect(version()).toBe('0.1.0')
  })

  it('git 換不過去（別的程式正在用）：照實說沒有換成功', () => {
    const { project, inside, version } = setUp()
    write(inside, { '.git/index.lock': '' })
    const { status, text } = ui(project, 'v0.2.0')
    expect(status).toBe(1)
    expect(text).toContain('沒有換成功，src/shared-ui 還是 v0.1.0')
    expect(version()).toBe('0.1.0')
  })

  it('在試還沒發版的內容：說得出來，也換得到同一個版本號的正式版', () => {
    const { library, project, inside, version } = setUp()
    write(library, { 'src/new.ts': 'export {}' })
    git(library, 'add', '-A')
    git(library, 'commit', '-qm', '還沒發版')
    git(library, 'push', '-q', 'origin', 'HEAD:main')
    git(inside, 'fetch', '-q')
    git(inside, 'checkout', '-q', 'origin/main')
    write(project, { 'node_modules/jsqr/package.json': { version: '1.4.0' } })
    expect(ui(project).text).toMatch(/^共用組件庫：\w+（v0\.10\.0 之後、還沒發版的內容）/)
    const { status, text } = ui(project, 'v0.10.0')
    expect(status).toBe(0)
    expect(text).toMatch(/^退回到 v0\.10\.0（原本是 \w+（v0\.10\.0 之後、還沒發版的內容））/)
    expect(text).not.toContain('要換回來')
    expect(existsSync(join(inside, 'src/new.ts'))).toBe(false)
    expect(version()).toBe('0.10.0')
  })

  it('一版改了很多：破壞性變更全部列出來，其他的看個大概', () => {
    const { library, project } = setUp()
    const list = (name) => Array.from({ length: 10 }, (_, i) => `- **${name} ${i + 1}**`).join('\n')
    const notes = readFileSync(join(library, 'CHANGELOG.md'), 'utf8').replace('## 未發布\n', `## 未發布\n\n## v0.11.0（2026-04-01）\n\n### ⚠️ 破壞性變更\n\n${list('拿掉')}\n\n### 新增\n\n${list('多了')}\n`)
    release(library, '0.11.0', { 'package.json': pkg('0.11.0'), 'CHANGELOG.md': notes })
    const { text } = ui(project)
    expect(text).toContain('- 拿掉 10')
    expect(text).toContain('- 多了 8\n    …還有 2 項')
    expect(text).not.toContain('- 多了 9')
  })

  it('沒有這一版：列出發過的；打錯字：說明怎麼用', () => {
    const { project } = setUp()
    const none = ui(project, 'v9.9.9')
    expect(none.status).toBe(1)
    expect(none.text).toContain('沒有 v9.9.9 這一版。發過的版本：v0.10.0、v0.2.0、v0.1.0')
    expect(ui(project, 'upgrade').text).toContain('不認得 upgrade')
  })

  it('同事升級了，pull 下來沒有跟著換：提醒，免得接著 commit 又改回去', () => {
    const { project, inside } = setUp()
    git(inside, 'checkout', '-q', 'v0.2.0')
    git(project, 'commit', '-qam', '升級')
    git(inside, 'checkout', '-q', 'v0.1.0')
    expect(ui(project).text).toContain('git submodule update --init src/shared-ui')
  })

  it('連不到組件庫的網址：用電腦上已經有的版本，說明原因', () => {
    const { project, inside, version } = setUp()
    git(inside, 'remote', 'set-url', 'origin', join(project, 'nowhere.git'))
    const { status, text } = ui(project, 'v0.2.0')
    expect(status).toBe(0)
    expect(text).toContain('⚠ 沒有抓到新的版本')
    expect(version()).toBe('0.2.0')
  })

  it('組件庫自己的專案裡執行：說明這是給別的專案用的', () => {
    const { library } = setUp()
    const { status, stderr } = spawnSync(process.execPath, ['scripts/shared-ui.mjs'], { cwd: library, encoding: 'utf8' })
    expect(status).toBe(1)
    expect(stderr).toContain('給引用組件庫的專案用')
  })
})

describe('檢查設定', () => {
  const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
  /** 用真的組件庫設定；files 是專案自己的檔案 */
  function projectWith(files) {
    const project = mkdtempSync(join(tmpdir(), 'check-'))
    dirs.push(project)
    const inside = join(project, 'src/shared-ui')
    for (const file of ['package.json', 'src/entries.json', 'scripts/shared-ui.mjs', 'scripts/versions.mjs', 'tailwind.config.js', 'tailwind.preset.js', 'src/design', 'src/styles/library.css', 'src/styles/charts.css', 'src/components/library/ui/ChptButton.vue']) {
      cpSync(file, join(inside, file), { recursive: true })
    }
    write(inside, { 'tailwind.classes.txt': '# 對不上的指紋\nbg-accent-solid\ntext-content-primary\np-2\nhover:bg-surface-hover\n' })
    git(inside, 'init', '-q')
    git(inside, 'add', '-A')
    git(inside, 'commit', '-qm', '第一版')
    git(inside, 'tag', `v${version}`)
    symlinkSync(resolve('node_modules'), join(project, 'node_modules'), 'junction')
    links.push(join(project, 'node_modules'))
    write(project, { 'package.json': { name: 'project', type: 'module' }, ...files })
    git(project, 'init', '-q')
    return project
  }
  const RIGHT = {
    'vite.config.js': `import ui from './src/shared-ui/vite.plugin.js'\nexport default { plugins: [ui()] }`,
    'tailwind.config.js': `import ui from './src/shared-ui/tailwind.preset.js'\nexport default { presets: [ui], content: ['./src/**/*.vue', ...ui.content], theme: { extend: { colors: { brand: '#123456' } } } }`,
    'src/style.css': `/* 專案的樣式 */\n@import '@ui/styles/library.css';\n@tailwind base;\n@tailwind components;\n@tailwind utilities;`,
    'src/main.ts': `import '@ui/styles/icons.css'\nimport './style.css'`,
    'src/App.vue': `<script setup>\nimport { ChptToast, useToast } from '@ui'\n</script>\n<template><ChptToast /></template>`,
    'tsconfig.json': `{ "compilerOptions": { "paths": { "@ui": ["./src/shared-ui/types/index.d.ts"] } } }`,
    '.prettierignore': 'src/shared-ui',
    'eslint.config.js': `export default [{ ignores: ['src/shared-ui/**'] }]`,
    '.gitlab-ci.yml': 'variables:\n  GIT_SUBMODULE_STRATEGY: recursive',
  }

  it('都設好了', () => {
    const { status, text } = ui(projectWith(RIGHT), 'check')
    expect(text).toContain('設定都對')
    expect(text).not.toMatch(/^[✗!]/m)
    expect(status).toBe(0)
  })

  it('只有 JavaScript、沒有用 ESLint 和 GitLab CI 的專案：不提這些；CI 只抓一個 commit、沒有 tag 時也一樣', () => {
    const { 'tsconfig.json': _ts, 'eslint.config.js': _eslint, '.gitlab-ci.yml': _ci, 'src/main.ts': main, ...rest } = RIGHT
    const project = projectWith({ ...rest, 'src/main.js': main, 'tailwind.config.js': RIGHT['tailwind.config.js'].replace('presets', 'important: true, presets') })
    git(join(project, 'src/shared-ui'), 'tag', '-d', `v${version}`)
    const { status, text } = uiInCi(project, 'check')
    expect(text).toContain(`✓ 版本 v${version}`)
    expect(text).toContain('設定都對')
    expect(status).toBe(0)
  })

  it('組件庫裡有改過的檔案、還沒推出去的 commit：擋下來，不然別人抓不到；CI 抓得到就是推出去了', () => {
    const project = projectWith(RIGHT)
    const inside = join(project, 'src/shared-ui')
    write(inside, { 'src/entries.json': readFileSync('src/entries.json', 'utf8') + '\n' })
    expect(ui(project, 'check')).toMatchObject({ status: 1, text: expect.stringContaining('✗ src/shared-ui 裡有改過的檔案：src/entries.json') })
    git(inside, 'commit', '-qam', '直接改在這裡')
    expect(ui(project, 'check')).toMatchObject({ status: 1, text: expect.stringContaining('✗ src/shared-ui 的 commit 還沒推出去') })
    const ci = uiInCi(project, 'check')
    expect(ci.status).toBe(0)
    expect(ci.text).toContain('! 不是發過的版本')
  })

  it('組件庫的網址：跟專案在同一台主機才建議改成相對的', () => {
    const project = projectWith(RIGHT)
    git(project, 'remote', 'add', 'origin', 'x')
    const hint = (mine, theirs) => {
      git(project, 'remote', 'set-url', 'origin', mine)
      write(project, { '.gitmodules': `[submodule "src/shared-ui"]\n\tpath = src/shared-ui\n\turl = ${theirs}\n` })
      return /git submodule set-url src\/shared-ui (\S+)/.exec(ui(project, 'check').text)?.[1] ?? null
    }
    expect(hint('https://gitlab.example.com/front/a.git', 'https://gitlab.example.com/front/ui.git')).toBe('../ui.git')
    expect(hint('https://gitlab.example.com:8443/mes/line/b.git', 'git@gitlab.example.com:front/ui.git')).toBe('../../../front/ui.git')
    expect(hint('https://gitlab.example.com/front/a.git', 'https://github.example.com/front/ui.git')).toBeNull()
    expect(hint('https://gitlab.example.com/front/a.git', '../ui.git')).toBeNull()
    expect(hint('../remote/a.git', '../ui.git')).toBeNull()
  })

  it('沒有 @tailwind base 的樣式檔：說要有哪幾行', () => {
    expect(ui(projectWith({ ...RIGHT, 'src/style.css': 'body { margin: 0 }' }), 'check').text).toContain(
      `✗ 找不到有 @tailwind base 的樣式檔\n    專案的樣式檔要有：\n    @import '@ui/styles/library.css';\n    @tailwind base;`
    )
  })

  it.each([
    ['prefix', `'tw-'`],
    ['separator', `'_'`],
  ])('設了 %s：元件的 class 會對不起來', (name, value) => {
    const project = projectWith({ ...RIGHT, 'tailwind.config.js': RIGHT['tailwind.config.js'].replace('presets', `${name}: ${value}, presets`) })
    expect(ui(project, 'check')).toMatchObject({ status: 1, text: expect.stringContaining(`✗ tailwind.config.js 設了 ${name}`) })
  })

  it('CommonJS 的 tailwind.config 也讀得懂；沒有用組件庫的設定時，教的寫法是 require', () => {
    const { 'tailwind.config.js': _, ...rest } = RIGHT
    expect(ui(projectWith({ ...rest, 'tailwind.config.cjs': `module.exports = { content: ['./src/**/*.vue'] }` }), 'check').text).toContain(
      `✗ tailwind.config.cjs 沒有用組件庫的設定，元件會沒有顏色\n    const ui = require('./src/shared-ui/tailwind.preset.js').default\n    presets: [ui]\n    content: [原本的, ...ui.content]`
    )
    const { text } = ui(projectWith({ ...rest, 'tailwind.config.cjs': `const ui = require('./src/shared-ui/tailwind.preset.js').default\nmodule.exports = { presets: [ui], content: ['./src/**/*.vue', ...ui.content] }` }), 'check')
    expect(text).toContain('✓ Tailwind 設定（tailwind.config.cjs）')
  })

  it('剛加進來、什麼都還沒設定：一次列出要加的每一行，CI 會失敗', () => {
    const project = projectWith({
      'vite.config.ts': 'export default {}',
      'tailwind.config.js': `export default { content: ['./src/**/*.vue'] }`,
      'src/style.css': '@tailwind base;\n@tailwind components;\n@tailwind utilities;',
      'src/App.vue': `<script setup>\nimport { ChptButton, useToast, useConfirm } from '@ui'\nimport ChptTag from '../src/shared-ui/src/components/library/ui/ChptTag.vue'\nimport { x } from '@uikit/shared'\n</script>`,
      'tsconfig.json': '{}',
      'eslint.config.js': 'export default []',
      '.gitlab-ci.yml': 'test:\n  script: npm test',
      '.gitmodules': '[submodule "src/shared-ui"]\n\tpath = src/shared-ui\n\turl = https://gitlab.example.com/shared/ui.git\n',
    })
    git(project, 'remote', 'add', 'origin', 'git@gitlab.example.com:team/project.git')
    const { status, text } = ui(project, 'check')
    expect(status).toBe(1)
    expect(text).toContain('✗ vite.config.ts 沒有用組件庫的外掛')
    expect(text).toContain(`import ui from './src/shared-ui/vite.plugin.js'`)
    expect(text).toContain('✗ tailwind.config.js 沒有用組件庫的設定')
    expect(text).toContain(`src/style.css 的第一行加上：@import '@ui/styles/library.css';`)
    expect(text).toContain('✗ 用了 useToast()，但沒有放 <ChptToast />')
    expect(text).toContain('✗ 用了 useConfirm()，但沒有放 <ChptConfirmHost />')
    expect(text).toContain(`import '@ui/styles/icons.css'`)
    expect(text).toContain('"@ui": ["./src/shared-ui/types/index.d.ts"]')
    expect(text).toContain(`{ ignores: ['src/shared-ui/**'] }`)
    expect(text).toContain('.prettierignore 加上一行：src/shared-ui')
    expect(text).toContain('GIT_SUBMODULE_STRATEGY: recursive')
    expect(text).toContain('git submodule set-url src/shared-ui ../../shared/ui.git')
    expect(text).toContain('src/App.vue：../src/shared-ui/src/components/library/ui/ChptTag.vue')
    expect(text).not.toContain('@uikit')
    expect(text).toContain('有 5 項要處理')
  })

  it('引用了組件庫，但專案自己的設定蓋掉了一些：指出是哪裡', () => {
    const { text } = ui(
      projectWith({
        ...RIGHT,
        'tailwind.config.js': `import ui from './src/shared-ui/tailwind.preset.js'
export default { presets: [ui], content: ['./src/**/*.vue'], safelist: ['bg-brand'], important: '#app', corePlugins: { preflight: false }, theme: { extend: { spacing: { 2: '99px' }, colors: { content: { primary: 'red' } } } } }`,
        'src/style.css': `@tailwind base;\n@import '@ui/styles/library.css';`,
      }),
      'check'
    )
    expect(text).toContain('content 沒有接上組件庫的')
    expect(text).toContain('safelist: [原本的, ...ui.safelist]')
    expect(text).toContain('關掉了 preflight')
    expect(text).toContain(`important: '#app'`)
    expect(text).toContain('要放在最前面')
    expect(text).toMatch(/同名的設定.*（2 個）\n {4}text-content-primary、p-2|同名的設定.*（2 個）\n {4}p-2、text-content-primary/)
  })

  it('組件庫裡有 node_modules（在那裡執行過 npm install）', () => {
    const project = projectWith(RIGHT)
    write(project, { 'src/shared-ui/.git/info/exclude': 'node_modules', 'src/shared-ui/node_modules/vue/package.json': { version: '3.5.0' } })
    expect(ui(project, 'check').text).toContain('✗ src/shared-ui 裡有 node_modules，會有兩份 Vue')
    expect(existsSync(join(project, 'src/shared-ui/node_modules'))).toBe(true)
  })
})
