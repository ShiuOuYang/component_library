import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parse } from '@vue/compiler-sfc'

/**
 * 資料很多時也不卡：每一格、每一列都要做的事不能每次從頭準備
 *
 * - 排序、數字、時間的規則用 shared/intl.ts 準備好的：現做一份比用一次貴三十倍
 * - 用 useRowWindow 只畫一部分的清單：每一列要標是第幾列、沒畫出來的要留空白，少一個就量不到位置
 */
const sources = new Map<string, string>()
for (const dir of ['src/components/library', 'src/examples', '.agents/skills/component-library/assets']) {
  for (const f of readdirSync(dir, { recursive: true }) as string[]) {
    if (/\.(vue|ts)$/.test(f) && !f.endsWith('.d.ts')) sources.set(`${dir}/${f}`, readFileSync(`${dir}/${f}`, 'utf8'))
  }
}
const INTL = 'src/components/library/shared/intl.ts'

/** 從「(」開始，到它的「)」為止；引號裡的不算 */
function call(text: string, from: number): { args: number; end: number } {
  let depth = 0
  let args = 1
  let quote = ''
  for (let i = from; i < text.length; i++) {
    const c = text[i]
    if (quote) {
      if (c === '\\') i++
      else if (c === quote) quote = ''
    } else if (/['"`]/.test(c)) quote = c
    else if (/[([{]/.test(c)) depth++
    else if (/[)\]}]/.test(c) && --depth === 0) return { args, end: i + 1 }
    else if (c === ',' && depth === 1) args++
  }
  return { args, end: text.length }
}

/** 每次都重新準備一份規則的寫法 */
function prepares(text: string): string[] {
  const code = text.replace(/^\s*(\/?\*|\/\/).*$/gm, '')
  const found: string[] = []
  // 不寫 options 的瀏覽器自己會留著，不用管
  for (const m of code.matchAll(/\.(localeCompare|toLocale(?:Date|Time)?String)\(/g)) {
    const { args, end } = call(code, m.index + m[0].length - 1)
    if (args > (m[1] === 'localeCompare' ? 2 : 1)) found.push(code.slice(m.index, end))
  }
  for (const m of code.matchAll(/new Intl\.\w+\(/g)) {
    const { end } = call(code, m.index + m[0].length - 1)
    if (/^\s*\)?\s*\.(format|formatToParts|compare|of|select|segment)\(/.test(code.slice(end))) found.push(code.slice(m.index, end))
  }
  return found
}

/** 只畫一部分的清單，樣板裡少了什麼 */
function lacks(source: string): string[] {
  const { descriptor } = parse(source)
  const used = (`${descriptor.scriptSetup?.content}`.match(/\buseRowWindow\(/g) ?? []).length
  if (!used) return []
  const html = descriptor.template?.content ?? ''
  const loops = html.match(/v-for="\{ key, gap[^"]*\} in [^"]+" :key="key"/g) ?? []
  return [
    ...(loops.length ? [] : ['v-for="{ key, gap, row, index } in shown.items" :key="key"']),
    ...((html.match(/v-if="gap" v-bind="gap"/g) ?? []).length === loops.length ? [] : ['v-if="gap" v-bind="gap"']),
    ...(html.includes(':data-window-row="') ? [] : [':data-window-row']),
  ]
}

describe('排序、數字、時間的規則只準備一次', () => {
  it('組件庫、範例、AI 照抄的模板都用 shared/intl.ts', () => {
    const found = [...sources].filter(([f]) => f !== INTL).flatMap(([f, text]) => prepares(text).map((code) => `${f}：${code}`))
    expect(found).toEqual([])
  })

  it('抓得到', () => {
    expect(prepares("a.localeCompare(b, undefined, { numeric: true })")).toHaveLength(1)
    expect(prepares('n.toLocaleString(locale, { maximumFractionDigits: 2 })')).toHaveLength(1)
    expect(prepares("{{ at.toLocaleTimeString('zh-TW', { hour12: false }) }}")).toHaveLength(1)
    expect(prepares("new Intl.DateTimeFormat(locale, { month: 'short' }).format(d)")).toHaveLength(1)
    expect(prepares("(new Intl.PluralRules(locale)).select(n)")).toHaveLength(1)
  })

  it('不用管的不抓', () => {
    expect(prepares('a.localeCompare(b)')).toEqual([])
    expect(prepares("f(a, b).localeCompare(g(c, d), 'zh-TW')")).toEqual([])
    expect(prepares('n.toLocaleString(locale)')).toEqual([])
    expect(prepares("const fmt = new Intl.NumberFormat(locale, { style: 'percent' })\nfmt.format(n)")).toEqual([])
    expect(prepares(' * 每次 `n.toLocaleString(locale, { … })` 都重新準備')).toEqual([])
  })
})

describe('只畫一部分的清單', () => {
  it('列與空白都標好', () => {
    const using = [...sources].filter(([f, text]) => f.endsWith('.vue') && text.includes('useRowWindow('))
    expect(using.length).toBeGreaterThan(5)
    expect(using.flatMap(([f, text]) => lacks(text).map((what) => `${f} 少了 ${what}`))).toEqual([])
  })

  it('抓得到', () => {
    const sfc = (template: string) => `<template>${template}</template><script setup>const shown = useRowWindow({ rows })</script>`
    const loop = '<template v-for="{ key, gap, row } in shown.items" :key="key">'
    expect(lacks(sfc('<li v-for="row in rows" :key="row.id" />'))).toHaveLength(2)
    expect(lacks(sfc(`${loop}<li v-if="gap" v-bind="gap" /><li v-else>{{ row }}</li></template>`))).toEqual([':data-window-row'])
    expect(lacks(sfc(`${loop}<li :data-window-row="index">{{ row }}</li></template>`))).toEqual(['v-if="gap" v-bind="gap"'])
    expect(lacks(sfc(`${loop}<li v-if="gap" v-bind="gap" /><li v-else :data-window-row="index">{{ row }}</li></template>`))).toEqual([])
  })
})
