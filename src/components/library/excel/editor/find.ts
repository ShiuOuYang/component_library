import { computed, reactive, ref, shallowRef, watch, type InjectionKey } from 'vue'
import type { CellPos } from '../formula/cellRef'
import { escapeRegExp } from '../../shared/highlight'

/**
 * Excel 編輯器的尋找與取代：比對文字、找到哪些格、走到第幾格。畫面在 FindBar.vue，走過每一格在 sheets.ts
 */

export interface FindOptions {
  /** 一個字都不能差。沒有的話不分大小寫、全形半形（跟中文版 Excel 一樣） */
  exact?: boolean
  /** 整格都是這個，前後不能有別的字 */
  whole?: boolean
}

export interface TextFinder {
  /** 裡面有沒有 */
  has: (text: string) => boolean
  /** 換掉每一處 */
  swap: (text: string, to: string) => string
}

/** 全形的英數字、符號和半形的差多少 */
const WIDE = 0xfee0

/** 全形、半形都算 */
function eitherWidth(char: string): string {
  const code = char.codePointAt(0)!
  const other = code === 0x20 ? 0x3000 : code === 0x3000 ? 0x20 : code > 0x20 && code < 0x7f ? code + WIDE : code > 0xff00 && code < 0xff5f ? code - WIDE : 0
  return other ? `[${escapeRegExp(char)}${escapeRegExp(String.fromCharCode(other))}]` : escapeRegExp(char)
}

/** 照打的字找：* 和 ? 就是星號和問號（尺寸寫成 10*20 的很多）。沒有打字是 null */
export function textFinder(text: string, { exact, whole }: FindOptions = {}): TextFinder | null {
  if (!text) return null
  const body = exact ? escapeRegExp(text) : [...text].map(eitherWidth).join('')
  const source = whole ? `^${body}$` : body
  const flags = exact ? 'u' : 'iu'
  const one = new RegExp(source, flags)
  const every = new RegExp(source, `g${flags}`)
  return {
    has: (s) => one.test(s),
    // 🔧 用函式給：取代成的字裡有 $& 時，是使用者打的字，不是代號
    swap: (s, to) => s.replace(every, () => to),
  }
}

/** 找到的一格 */
export interface Found extends CellPos {
  /** 打的內容裡就有，換得掉。公式算出來的、套了格式才有的（1,234）換不掉 */
  typed: boolean
}

export interface CellRange {
  rs: number
  re: number
  cs: number
  ce: number
}

/** 表格交給它用的 */
export interface FindTable {
  /** 作用中的那一格 */
  active: () => CellPos
  /** 選了好幾格 */
  many: () => boolean
  range: () => CellRange
  search: (finder: TextFinder, formulas: boolean, within?: CellRange) => Found[]
  /** 走過去；stay：選取範圍不變，只在裡面走 */
  go: (to: CellPos, stay: boolean) => void
  /** 換掉這幾格打的內容，傳回換了幾格 */
  change: (cells: Found[], next: (typed: string) => string) => number
  /** 最近做的那一步 */
  step: () => unknown
}

const isSame = (a: CellPos, b: CellPos) => a.r === b.r && a.c === b.c
/** a 在 b 後面（從左到右、從上到下） */
const isAfter = (a: CellPos, b: CellPos) => a.r > b.r || (a.r === b.r && a.c > b.c)

export function useFind(table: FindTable) {
  const open = ref(false)
  /** 取代那一列也打開 */
  const replacing = ref(false)
  /** 找什麼、取代成什麼 */
  const text = ref('')
  const to = ref('')
  /** within：選了好幾格時只找裡面的 */
  const options = reactive({ exact: false, whole: false, formulas: false, within: true })

  const finder = computed(() => (open.value ? textFinder(text.value, options) : null))
  const scoped = computed(() => options.within && table.many())
  const found = computed(() => (finder.value ? table.search(finder.value, options.formulas, scoped.value ? table.range() : undefined) : []))
  /** 停在找到的第幾格（從 0 起算），不在上面是 -1 */
  const at = computed(() => {
    const here = table.active()
    return found.value.findIndex((one) => isSame(one, here))
  })
  /** 第幾列 → 找到的是哪幾欄 */
  const hits = computed(() => {
    const rows = new Map<number, string>()
    for (const { r, c } of found.value) rows.set(r, `${rows.get(r) ?? ''}${c},`)
    return rows
  })

  // ===== 走到找到的那一格 =====

  /** 打字之前停在哪一格 */
  let from: CellPos
  /** 打字之後走到哪一格 */
  let landed: CellPos | null = null

  function show(): void {
    open.value = true
    landed = null
    done.value = null
  }

  // 邊打邊走過去。每多打一個字都從同一格往下找，不會越打跑越遠；找不到就回到那一格
  watch([text, () => options.exact, () => options.whole, () => options.formulas], () => {
    done.value = null
    const here = table.active()
    if (!landed || !isSame(landed, here)) from = here
    landed = found.value.find((one) => !isAfter(from, one)) ?? found.value[0] ?? from
    table.go(landed, scoped.value)
  })

  /** 下一格、上一格；到底了從頭開始 */
  function step(dir: 1 | -1): void {
    const all = found.value
    if (!all.length) return
    const here = table.active()
    const next = dir > 0 ? all.findIndex((one) => isAfter(one, here)) : all.findIndex((one) => !isAfter(here, one)) - 1
    table.go(all[next] ?? all[dir > 0 ? 0 : all.length - 1], scoped.value)
  }

  // ===== 取代 =====

  /** 全部取代的結果。之後又做了別的事就不再顯示：這時按復原，復原的不是取代 */
  const done = shallowRef<{ count: number; left: number; step: unknown } | null>(null)
  const result = computed(() => (done.value && done.value.step === table.step() ? done.value : null))

  const swap = (typed: string) => finder.value!.swap(typed, to.value)

  /** 換掉停著的這一格，走到下一格。沒停在找到的格子上時先走過去，看清楚再換 */
  function replace(): void {
    const one = found.value[at.value]
    done.value = null
    if (one?.typed) table.change([one], swap)
    step(1)
  }

  /** 算一步，按一次復原就全部回來 */
  function replaceAll(): void {
    const typed = found.value.filter((one) => one.typed)
    const left = found.value.length - typed.length
    done.value = { count: table.change(typed, swap), left, step: table.step() }
  }

  return { open, replacing, text, to, options, found, at, hits, result, show, step, replace, replaceAll }
}

/** 尋找列用的 */
export const EXCEL_FIND: InjectionKey<ReturnType<typeof useFind> & Pick<FindTable, 'many' | 'range'>> = Symbol('excel-find')
