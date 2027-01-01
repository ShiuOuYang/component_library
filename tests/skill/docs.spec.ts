import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname } from 'node:path'
import * as testUtils from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import * as vue from 'vue'
import { COMPONENT_TEMPLATES, DOC_TEMPLATES, SKILL_FLAT, SKILL_ROOT } from '../../scripts/skill-templates.mjs'
import { designTokens } from '../../src/design/tokens.js'

/**
 * 給 AI 看的說明（AGENTS.md、.agents/skills/）寫到的東西都要真的存在，每一條會擋下來的規則說明裡都要有。
 *
 * ⚠️ 說明不會自己壞掉：原本還寫著「專案沒有測試框架」、早就刪掉的 src/components/common、不存在的元件，
 *    AI 照著做就會做錯。元件與函式的清單另外由 npm run check:inventory 檢查。
 */
// Windows：路徑是反斜線、換行是 CRLF
const read = (file: string) => readFileSync(file, 'utf8').replaceAll('\r\n', '\n')
const filesIn = (dir: string) =>
  readdirSync(dir, { recursive: true, withFileTypes: true }).flatMap((f) => (f.isFile() ? [`${f.parentPath}/${f.name}`.replaceAll('\\', '/')] : []))

const SKILL = read(`${SKILL_ROOT}/SKILL.md`)
const ARCHITECTURE = read(`${SKILL_ROOT}/references/architecture.md`)
const FLOW = 'skill/component-library-dev-flow-detailed.drawio'
const DOCS: Record<string, string> = {
  'AGENTS.md': read('AGENTS.md'),
  'SKILL.md': SKILL,
  'architecture.md': ARCHITECTURE,
  'chart-patterns.md': read(`${SKILL_ROOT}/references/chart-patterns.md`),
  // 流程圖是 XML，文字是編碼過的 HTML
  [FLOW]: read(FLOW).replaceAll('&lt;br&gt;', '\n').replaceAll(/&lt;.*?&gt;/g, ''),
}
const TEMPLATES = [...Object.values(COMPONENT_TEMPLATES).map((t) => t.file), ...DOC_TEMPLATES]

const { scripts } = JSON.parse(read('package.json')) as { scripts: Record<string, string> }
const TESTS = filesIn('tests')
const SOURCES = [...filesIn('src').filter((f) => /\.(vue|ts|js)$/.test(f)), 'vite.config.js']
const DECLARED = new Set([
  ...Object.keys(vue),
  ...Object.keys(testUtils),
  ...SOURCES.flatMap((f) => [...read(f).matchAll(/\b(?:function|const|interface|type|env\.) ?(\w+)/g)].map((m) => m[1])),
  // 語法，不是函式
  ...['if', 'import', 'var', 'withDefaults', 'focus'],
])
const BUILT_IN = ['bind', 'for', 'if', 'model', 'show']
/** 說明裡省略了前面的資料夾時，從這些地方找（套件的檔案在 node_modules） */
const BASES = ['', 'node_modules/', 'src/', 'src/components/library/', 'src/components/library/charts/', 'src/components/library/ui/', 'src/views/docs/components/', 'tests/shared/', `${SKILL_ROOT}/`, `${SKILL_ROOT}/references/`]

/** 這裡沒有、但是說明會寫到的：產生出來的資料夾、組件庫在其他專案裡的位置 */
const NOT_HERE = ['dist/', 'types/', 'src/shared-ui']

const found = (path: string): boolean => {
  if (NOT_HERE.includes(path)) return true
  if (!path.includes('*')) return BASES.some((base) => existsSync(base + path))
  const like = new RegExp(`^(?:${BASES.join('|')})${path.replaceAll('.', '\\.').replaceAll('*', '[^/]*')}`)
  return [...TESTS, ...SOURCES].some((f) => like.test(f))
}
/** 說明裡寫到、但是不存在的東西 */
function missing(text: string): string[] {
  const out: string[] = []
  const flag = (ok: boolean, what: string) => void (ok || out.push(what))
  /** `…` 裡的字；整段程式另外看 */
  const words = [...text.replaceAll(/```[\s\S]*?```/g, '').matchAll(/(`+)(.+?)\1/g)].map((m) => m[2].trim())
  const isFile = (word: string) => /^[\w*./-]+\.(?:vue|ts|js|mjs|json|md|css|yml|cjs)$/.test(word)

  // npx vitest run 後面的可以只寫一部分，另外看
  for (const [path] of text.replaceAll(/npx vitest run.*/g, '').matchAll(/(?<![\w/.@-])(?:src|tests|scripts|docs|skill|\.agents)\/[\w./*-]*[\w*/]/g)) flag(found(path), path)
  for (const word of words) if (isFile(word) || /^[\w./-]+\/$/.test(word)) flag(found(word), word)

  for (const [, name] of text.matchAll(/npm run ([\w-]+(?::[\w-]+)?)(?![\w*:])/g)) flag(name in scripts || name === 'check', `npm run ${name}`)
  for (const [name] of text.matchAll(/\bcheck:[a-z][\w-]*/g)) flag(name in scripts, name)
  for (const [, args] of text.matchAll(/npx vitest run ([^#\n`]+)/g)) {
    for (const arg of args.split(' -t ')[0].split(/\s+/).filter((a) => /^[\w./-]+$/.test(a))) flag(TESTS.some((f) => f.includes(arg)), `npx vitest run ${arg}`)
  }

  for (const word of words.filter((w) => !isFile(w) && !w.startsWith('npx '))) {
    for (const [, name] of word.matchAll(/(?<![\w.$])([a-zA-Z]\w*)\(/g)) flag(DECLARED.has(name), `${name}()`)
    for (const [, name] of word.matchAll(/(?<![\w-])v-([a-z][a-z-]*)/g)) flag(BUILT_IN.includes(name) || DECLARED.has(`v-${name}`.replaceAll(/-(\w)/g, (_, c: string) => c.toUpperCase())), `v-${name}`)
    for (const [name] of word.matchAll(/\bChpt[A-Z]\w*|\b[A-Z]\w+Chart\b/g)) flag(DECLARED.has(name) || SOURCES.some((f) => f.endsWith(`/${name}.vue`)), name)
    if (/^(?:use[A-Z]\w+|[A-Z][A-Z\d]*_[A-Z_\d]+)$/.test(word)) flag(DECLARED.has(word), word)
    const role = /^(?:text|bg|border|ring)-((?:content|surface|stroke|accent|success|warning|danger|info)(?:-[a-z-]+)?)$/.exec(word)
    if (role) flag(role[1] in designTokens.themed, word)
  }
  return [...new Set(out)]
}
const headings = (markdown: string) => [...markdown.matchAll(/^#+ (.+)$/gm)].map((m) => m[1].trim())

describe('給 AI 看的說明', () => {
  it.each(Object.keys(DOCS))('%s 寫到的檔案、指令、元件、函式都存在', (name) => {
    expect(missing(DOCS[name])).toEqual([])
  })

  it('檢查的方法有效：抓得到以前那些寫錯的', () => {
    expect(missing('新程式從 `src/components/common/index.js` 匯出')).toEqual(['src/components/common/index.js'])
    expect(missing('照 `ui/CommonTable.vue`、`charts/PieChart.vue`')).toEqual(['ui/CommonTable.vue'])
    expect(missing('`npm run types`、`npm run lint`、`check:colors`')).toEqual(['npm run types', 'check:colors'])
    expect(missing('`npx vitest run tests/ui/ChptGone.spec.ts tests/design`')).toEqual(['npx vitest run tests/ui/ChptGone.spec.ts'])
    expect(missing('用 `useApiCall()`、`useOwnValue()`、`v-keep-value`、`v-value`')).toEqual(['useApiCall()', 'v-keep-value'])
    expect(missing('`GantChart`、`GanttChart`、`<ChptGone>`')).toEqual(['GantChart', 'ChptGone'])
    expect(missing('`bg-surface-card`、`bg-surface-primary`')).toEqual(['bg-surface-card'])
    expect(missing('`tests/shared/*Rules.spec.ts`、`tests/shared/*Laws.spec.ts`')).toEqual(['tests/shared/*Laws.spec.ts'])
  })

  it('每一支規則測試、每一個 check 都有寫：加了新規則，AI 也要知道', () => {
    /** 檢查的是設計系統自己，不是元件怎麼寫 */
    const inside = ['tokens.spec.js', 'touchUtilities.spec.ts']
    const rules = [
      ...readdirSync('tests/shared').filter((f) => f.endsWith('Rules.spec.ts')),
      ...[...readdirSync('tests/design'), ...readdirSync('tests/build')].filter((f) => !inside.includes(f)),
      ...Object.keys(scripts).filter((name) => name.startsWith('check:')),
    ]
    expect(rules.length).toBeGreaterThan(25)
    expect(rules.filter((name) => !SKILL.includes(name) && !ARCHITECTURE.includes(name))).toEqual([])
  })

  it('verify 與 CI 跑的檢查一樣', () => {
    const steps = (text: string) => [...text.matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]).sort()
    expect(steps(read('.github/workflows/ci.yml'))).toEqual(steps(scripts.verify))
  })

  it('GitLab 跑的是同一套檢查、同一個 Node 版本', () => {
    const gitlab = read('.gitlab-ci.yml')
    const [, node] = /node-version: '(\d+)'/.exec(read('.github/workflows/ci.yml'))!
    expect(gitlab).toContain('- npm run verify')
    expect(gitlab).toContain(`NODE_IMAGE: node:${node}\n`)
  })

  it('AI 工具找得到技能：資料夾名稱跟 name 一樣，說明不超過 1024 字', () => {
    const [, name, description] = /^---\nname: (.+)\ndescription: (.+)\n---\n/.exec(SKILL)!
    expect(SKILL_ROOT).toBe(`.agents/skills/${name}`)
    expect(description.length).toBeLessThanOrEqual(1024)
  })

  it('提到的章節都有', () => {
    const all = [...Object.values(DOCS), ...TEMPLATES.map(read)].join('\n')
    const quoted = [...all.matchAll(/`?([\w./-]+\.md)`? ?的?「([^」]+)」/g)].map(([, file, title]) => [file, title])
    expect(quoted.length).toBeGreaterThan(5)
    for (const [file, title] of quoted) {
      const path = [file, `${SKILL_ROOT}/${file}`].find((p) => existsSync(p))
      expect(headings(read(path!)).some((h) => h.startsWith(title)), `${file}「${title}」`).toBe(true)
    }
    for (const [, title] of SKILL.matchAll(/見(?:下方)?「([^」]+)」/g)) expect(headings(SKILL)).toContain(title)
  })

  it('單獨貼給其他 AI 工具的那一份：檔案都在寫的位置', () => {
    for (const flat of Object.keys(SKILL_FLAT)) {
      const text = read(flat)
      expect(text, flat).toMatch(/副本：由 npm run inventory|由 npm run inventory 產生/)
      // 說明在旁邊，模板寫從專案根目錄看的位置
      const names = [...text.matchAll(/`((?:\.agents\/[\w./-]*|(?:[a-z]+-)+)[\w.-]+\.(?:md|vue))`/g)].map((m) => m[1])
      expect(names.filter((name) => !existsSync(name.startsWith('.agents/') ? name : `${dirname(flat)}/${name}`)), flat).toEqual([])
    }
  })
})

it('從模板搬進來的，名稱都換了、教學用的註解都拿掉了', () => {
  const left = SOURCES.flatMap((f) => (read(f).match(/模板：|ChptXxx|XxxChart|\bxxx-(?:chart|svg)\b|chpt-xxx/g) ?? []).map((word) => `${f}：${word}`))
  expect(left).toEqual([])
})
