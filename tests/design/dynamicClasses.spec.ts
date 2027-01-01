import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import postcss from 'postcss'
import tailwindcss from 'tailwindcss'
import config from '../../tailwind.config.js'
import { themed } from '../../src/design/tokens.js'
import { files, sources, treeOf, walk as visit } from '../shared/templates'
import { classReader } from '../shared/classes'

/**
 * 「組出來的 class」：元件把 prop 的色名 / 尺寸接成 class（text-${color}），
 * Tailwind 掃原始碼時看不到完整 class，只有 safelist 保證的才會產生。
 */

/** 只用 safelist 編一次（content 為空），看產生了哪些 class */
async function safelistOnlyCss(): Promise<string> {
  const result = await postcss([tailwindcss({ ...config, content: [{ raw: '' }] })]).process('@tailwind utilities;', { from: undefined })
  return result.css
}

const ROOT = join(__dirname, '../..')
function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) walk(p, out)
    else if (/\.(vue|ts)$/.test(name)) out.push(p)
  }
  return out
}

/**
 * 目前允許的組 class 寫法（都在 safelist 內）。新增前請確認：
 * 1. 真的需要讓使用端傳「色名」而不是完整 class；2. tailwind.config.js 的 safelist 涵蓋它。
 */
const ALLOWED = [
  'ui/ChptIcon.vue: text-${props.color}',
  'ui/ChptIcon.vue: hover:text-${props.hoverColor}',
  'ui/ChptDivider.vue: border-${props.color}',
  'ui/ChptCheckbox.vue: bg-${props.bgColor}',
  'ui/ChptCheckbox.vue: border-${props.borderColor',
  'ui/ChptFixedTable.vue: text-${props.headerFontSize}',
  'ui/ChptFixedTable.vue: text-${props.cellFontSize}',
  'ui/ChptFixedTable.vue: divide-${divideColor}',
  'ui/ChptFixedTable.vue: divide-opacity-${divideOpacity}',
  'ui/ChptFixedTable.vue: divide-${divideSize}',
]

describe('組出來的 class', () => {
  it('所有主題角色的 text / hover:text / bg / border / divide 都會產生（不論使用端有沒有寫過）', async () => {
    const css = await safelistOnlyCss()
    const missing: string[] = []
    for (const role of Object.keys(themed)) {
      for (const cls of [`text-${role}`, `bg-${role}`, `border-${role}`, `divide-${role}`]) {
        if (!css.includes(`.${cls} `) && !css.includes(`.${cls}>`) && !css.includes(`.${cls} >`)) missing.push(cls)
      }
      if (!css.includes(`.hover\\:text-${role}:hover`)) missing.push(`hover:text-${role}`)
    }
    expect(missing).toEqual([])
    // ChptFixedTable 的字級與格線
    for (const cls of ['text-xs', 'text-sm', 'text-base', 'divide-x-2', 'divide-y-4', 'divide-opacity-50']) expect(css).toContain(`.${cls}`)
    // 帶數字的色階不在保證內（避免 CSS 膨脹）
    expect(css).not.toContain('.text-primary-300')
  })

  it('組件庫沒有新的「組 class」寫法（新增請先加進 safelist 與 ALLOWED）', () => {
    const lib = join(ROOT, 'src/components/library')
    const re = /(?:hover:)?(?:bg|text|border|divide|ring|fill|stroke|outline|decoration|from|via|to|shadow|accent|caret|placeholder)(?:-opacity)?-\$\{[^}]*\}?/g
    const found: string[] = []
    for (const file of walk(lib)) {
      const src = readFileSync(file, 'utf-8')
      for (const m of src.matchAll(re)) {
        // 字串開頭要是 class 位置：` 或空白之後
        const before = src[m.index! - 1]
        if (before !== '`' && before !== ' ') continue
        found.push(`${relative(lib, file).replace(/\\/g, '/')}: ${m[0].replace(/\|\|.*$/, '').replace(/ $/, '')}`)
      }
    }
    const unexpected = found.filter((f) => !ALLOWED.some((a) => f.startsWith(a)))
    expect(unexpected).toEqual([])
  })

  it('沒有把數字接進方括號（top-[-${n}px]）：Tailwind 掃不到，不會有樣式，要寫成行內樣式', () => {
    const found = walk(join(ROOT, 'src/components/library')).flatMap((file) =>
      readFileSync(file, 'utf-8')
        .split('\n')
        .filter((line) => /[a-z]-\[[^\]\s'"]*\$\{/.test(line) && !/^\s*(?:\*|\/\/)/.test(line))
        .map((line) => `${relative(ROOT, file)}: ${line.trim()}`),
    )
    expect(found).toEqual([])
  })

  /** 接成 text-{color}：主題色名在每個專案都有；其他的（success-500、primary）要剛好有別的地方寫過才有，文件站看不出來 */
  it('圖示的 color、hover-color 都是主題色名', () => {
    const roles = new Set([...Object.keys(themed), 'current', ''])
    const colors = (source: string): string[] => {
      const read = classReader(source)
      const all: string[] = []
      visit(treeOf(source), (node) => {
        if (node.tag !== 'ChptIcon') return
        for (const name of ['color', 'hover-color']) {
          const { fixed, parts } = read(node, name)
          for (const { text } of [fixed, ...parts.flat(2)]) all.push(`${node.loc.start.line} ${text}`)
        }
      })
      return all
    }
    const others = (source: string) => colors(source).filter((found) => !roles.has(found.slice(found.indexOf(' ') + 1)))
    expect(files.flatMap((file) => others(sources.get(file)!).map((found) => `${file}:${found}`))).toEqual([])
    // 看得懂條件式和對照表；「是 idle 就用灰色，不是就照原本的」不會是 idle
    const sample = `<template><ChptIcon color="primary" /><ChptIcon :color="ok ? 'success' : 'neutral-300'" /><ChptIcon :color="LOOK[state].icon" /><ChptIcon :color="iconColor" /></template>
<script setup lang="ts">
const LOOK = { on: { icon: 'accent' }, off: { icon: 'info-500' } }
const tone = computed(() => (broken.value ? 'danger' : 'idle'))
const iconColor = computed(() => (tone.value === 'idle' ? 'content-tertiary' : tone.value))
</script>`
    expect(others(sample)).toEqual(['1 primary', '1 neutral-300', '1 info-500'])
  }, 20_000)
})
