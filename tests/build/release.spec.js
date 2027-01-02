import { describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import postcss from 'postcss'
import { packageTable, releasedChangelog, versionProblem } from '../../scripts/release.mjs'
import { classNames, forProjects, stylesFrom } from '../../scripts/release-files.mjs'
import { listIsCurrent, sourceMark } from '../../src/design/libraryClasses.js'

describe('發版：版本號', () => {
  const plain = '### 新增\n- **甲**'
  const breaking = '### ⚠️ 破壞性變更\n- **拿掉乙**'

  it('要寫成三個數字、比現在的大、而且有東西可以發', () => {
    expect(versionProblem('0.2', '0.1.0', plain)).toContain('0.2.0 這樣')
    expect(versionProblem('0.1.0', '0.1.0', plain)).toContain('比現在的 0.1.0 大')
    expect(versionProblem('0.2.0', '0.1.0', '')).toContain('沒有東西可以發')
    expect(versionProblem('0.1.1', '0.1.0', plain)).toBeNull()
  })

  it('有破壞性變更時，版本號看得出來', () => {
    expect(versionProblem('0.1.1', '0.1.0', breaking)).toContain('至少要 0.2.0')
    expect(versionProblem('0.2.0', '0.1.0', breaking)).toBeNull()
    expect(versionProblem('1.0.0', '0.3.0', breaking)).toBeNull()
    expect(versionProblem('1.3.0', '1.2.0', breaking)).toContain('至少要 2.0.0')
    expect(versionProblem('2.0.0', '1.2.0', breaking)).toBeNull()
    // 第一次發版以前沒有人在用
    expect(versionProblem('0.1.0', '0.0.0', breaking)).toBeNull()
    expect(versionProblem('0.0.1', '0.0.0', breaking)).toBeNull()
  })
})

describe('發版：CHANGELOG', () => {
  const entries = { index: { packages: ['d3'] }, excel: { packages: ['xlsx'] } }
  const pkg = { peerDependencies: { vue: '^3.5.0' }, dependencies: { d3: '^7.9.0', xlsx: '^0.18.5' }, devDependencies: { tailwindcss: '^3.4.19' } }

  it('列出每個入口需要的套件，跟上一版不一樣的標出來', () => {
    expect(packageTable(entries, pkg, null)).toContain('| `@ui` | `vue` ^3.5.0、`d3` ^7.9.0 |\n| `@ui/excel` | `vue` ^3.5.0、`xlsx` ^0.18.5 |')
    const previous = { entries: { index: { packages: [] } }, pkg: { ...pkg, dependencies: { d3: '^7.9.0', xlsx: '^0.17.0' } } }
    expect(packageTable(entries, pkg, previous)).toContain('| `@ui` | `vue` ^3.5.0、`d3` ^7.9.0（新增） |')
    expect(packageTable({ excel: { packages: ['xlsx'] } }, pkg, { ...previous, entries })).toContain('`xlsx` ^0.18.5（原本 ^0.17.0）')
  })

  it('「未發布」變成這一版，前面留一個新的；其他段落不動', () => {
    const before = '# 變更紀錄\n\n說明\n\n## 未發布\n\n### 新增\n\n- **甲**\n\n## v0.1.0（2026-12-01）\n\n舊的\n'
    expect(releasedChangelog(before, '0.2.0', '2026-12-31', '表')).toBe('# 變更紀錄\n\n說明\n\n## 未發布\n\n## v0.2.0（2026-12-31）\n\n表\n\n### 新增\n\n- **甲**\n\n## v0.1.0（2026-12-01）\n\n舊的\n')
    expect(() => releasedChangelog('# 沒有', '0.2.0', '', '')).toThrow('未發布')
  })
})

describe('發版：型別檔', () => {
  it('任意欄位的資料放寬成 any，專案的 interface 才放得進去；其他的 unknown 不動', () => {
    expect(forProjects('type DataRow = Record<string, unknown>;')).toBe('type DataRow = Record<string, any>;')
    expect(forProjects('interface TreeNode {\n    key: string;\n    [extra: string]: unknown;\n}')).toBe('interface TreeNode {\n    key: string;\n    [extra: string]: any;\n}')
    expect(forProjects('value: unknown; rows: Map<string, unknown>;')).toBe('value: unknown; rows: Map<string, unknown>;')
  })
})

describe('發版：Tailwind 的 class 清單', () => {
  it('選擇器裡跳脫過的字還原成原本的 class', () => {
    const css = [
      '.hover\\:underline:hover { color: red }',
      '.w-\\[0\\.5px\\] > * { color: red }',
      '@media (min-width: 1px) { .\\32 xl\\:flex, .-mt-2 { color: red } }',
      '.group:hover .group-hover\\:opacity-100 { color: red }',
      '.shadow-\\[0_1px_rgba\\(0\\2c 0\\2c 0\\)\\] { color: red }',
    ].join('\n')
    expect(classNames(css)).toEqual(['-mt-2', '2xl:flex', 'group', 'group-hover:opacity-100', 'hover:underline', 'shadow-[0_1px_rgba(0,0,0)]', 'w-[0.5px]'])
  })

  // 🔧 沒列進清單的，專案打包時會被 Tailwind 當成沒用到而拿掉；文件站直接掃描原始碼，看不出來
  it('library.css 裡 @layer 的 class 也要列進清單', async () => {
    const inLayers = new Set()
    for (const file of ['library.css', 'charts.css']) {
      postcss.parse(readFileSync(`src/styles/${file}`, 'utf8')).walkAtRules('layer', (layer) => {
        if (layer.params !== 'base') for (const name of classNames(layer.toString())) inLayers.add(name)
      })
    }
    expect(inLayers).toContain('chart-edges')
    const css = await stylesFrom([{ raw: [...inLayers].join(' ') }])
    expect(classNames(css)).toEqual(expect.arrayContaining([...inLayers]))
  })

  it('指紋跟著原始碼變，對不上的清單不用；Windows 上換行變成 \\r\\n 不算改過', () => {
    const dir = mkdtempSync(join(tmpdir(), 'mark-'))
    try {
      const write = (file, code) => {
        writeFileSync(join(dir, file), code)
        return sourceMark(dir)
      }
      const files = ['src/components/library/ui/A.vue', 'src/design/tokens.js', 'src/styles/library.css', 'src/styles/charts.css', 'tailwind.config.js', 'tailwind.preset.js']
      for (const file of files) mkdirSync(join(dir, file, '..'), { recursive: true })
      for (const file of files) writeFileSync(join(dir, file), '一\n二\n')
      const mark = sourceMark(dir)
      expect(listIsCurrent(dir)).toBe(false) // 還沒有清單
      writeFileSync(join(dir, 'tailwind.classes.txt'), `# ${mark}（說明）\nflex\n`)
      for (const file of files) {
        expect(write(file, '一\r\n二\r\n'), file).toBe(mark)
        expect(listIsCurrent(dir), file).toBe(true)
        expect(write(file, '一\n三\n'), file).not.toBe(mark)
        expect(listIsCurrent(dir), file).toBe(false)
        write(file, '一\n二\n')
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
