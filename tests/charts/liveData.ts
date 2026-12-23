import { expect, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { allOn, EXTRA, forgetLook, look, reduceMotion, spotsOf } from './hoverSpots'
import { mountSample } from './mountSample'
import { mouse } from './plotMouse'
import { CHART_SAMPLES } from './samples'

/** 看板定時更新的測試共用：掛載一張圖、把樣本資料改成下一次抓回來的樣子 */

export const NAMES = CHART_SAMPLES.map((s) => s.name)

let wrapper: VueWrapper | null = null
export const current = (): VueWrapper => wrapper!
export function cleanUp(): void {
  forgetLook()
  wrapper?.unmount()
  wrapper = null
  document.body.innerHTML = ''
  vi.restoreAllMocks()
}

type Change = (v: unknown, key: string) => unknown
const nextProps = (name: string, change: Change) => Object.fromEntries(Object.entries(CHART_SAMPLES.find((s) => s.name === name)!.props).map(([k, v]) => [k, change(v, k)]))

interface ShowOptions {
  slots?: Record<string, unknown>
  /** 一開始就給改過的資料 */
  change?: Change
  /** 只開這些功能；沒給時全部打開 */
  props?: Record<string, unknown>
}
export async function show(name: string, { slots, change, props = allOn(name) }: ShowOptions = {}) {
  cleanUp()
  reduceMotion()
  wrapper = await mountSample(name, { ...props, ...EXTRA[name], ...(change && nextProps(name, change)) }, slots)
  const el = wrapper.element as HTMLElement
  const outside = document.body.appendChild(document.createElement('p'))
  return { el, spots: spotsOf(name, el), outside }
}
/** 看板抓回新的資料：照 change 換掉樣本的每一個 prop */
export async function refresh(name: string, change: Change): Promise<void> {
  await wrapper!.setProps(nextProps(name, change))
  await flushPromises()
}

const isRow = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype
/** 內容一樣，物件與陣列都是新的 */
export function same(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(same)
  if (v instanceof Date) return new Date(v)
  return isRow(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, same(x)])) : v
}
/** 是不是一筆一筆的資料（不是類別名稱、範圍這種設定） */
const isList = (v: unknown): v is unknown[] => Array.isArray(v) && v.length > 0 && v.every((x) => isRow(x) || (Array.isArray(x) && x.every((y) => typeof y === 'number')))
/** 順序換了；樹狀的資料每一層都換 */
function reorder(v: unknown, order: (list: unknown[]) => unknown[]): unknown {
  if (isRow(v) && Array.isArray(v.children)) return { ...v, children: order(v.children.map((x) => reorder(x, order))) }
  return isList(v) ? order(v.map(same)) : same(v)
}
/** 最後一筆移到最前面 */
export const rotate = (v: unknown): unknown => reorder(v, (list) => [...list.slice(-1), ...list.slice(0, -1)])
export const reverse = (v: unknown): unknown => reorder(v, (list) => [...list].reverse())
/** 最前面的一筆出去；一組一組給的，每一組各少一筆 */
export function less(v: unknown): unknown {
  if (isRow(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'children' || k === 'data' ? less(x) : same(x)]))
  if (!isList(v)) return same(v)
  return v.some((x) => isRow(x) && Array.isArray(x.data)) ? v.map(less) : v.length > 2 ? v.slice(1).map(same) : same(v)
}
/** 先清空；樹狀的資料留著最上層 */
export const empty = (v: unknown): unknown => (isList(v) ? [] : isRow(v) && Array.isArray(v.children) ? { ...v, children: [] } : same(v))

/** 每個數值大一點；日期、時間、編號、次數與規格這些不動 */
const FIXED = /^(trial|clusters|temp|duration|animationDuration|start|end|at|date|bin|time|timeDomain|takt|endTime|x|day|hour|col|row|week|t|period|index|levels?|max|min|usl|lsl|target|width|height|rowHeight)$/
export function grow(v: unknown, key = ''): unknown {
  if (typeof v === 'number') return FIXED.test(key) || v > 1e11 ? v : Math.round(v * 110) / 100
  if (Array.isArray(v)) return v.map((x) => grow(x, key))
  return isRow(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, FIXED.test(k) ? x : grow(x, k)])) : v
}

/** 每個數值倒過來給：名次換了，項目的先後不變 */
export function swap(v: unknown): unknown {
  if (isRow(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, /^(children|data)$/.test(k) ? swap(x) : same(x)]))
  if (!isList(v)) return same(v)
  const rows = v.map(swap)
  const nums = (k: string) => rows.map((r) => (isRow(r) ? r[k] : undefined))
  const keys = isRow(rows[0]) ? Object.keys(rows[0]).filter((k) => !FIXED.test(k) && nums(k).every((x) => typeof x === 'number')) : []
  const turned = Object.fromEntries(keys.map((k) => [k, nums(k).reverse()]))
  return rows.map((r, i) => (isRow(r) ? { ...r, ...Object.fromEntries(keys.map((k) => [k, turned[k][i]])) } : r))
}

/** 整批換成別的項目：名稱全部改掉。欄位名稱、代碼、日期、顏色不動 */
const CODE = /^(type|yAxis|color|status|kind|op|side|direction|start|end|at|date|time|t|d|key|field|x|y|xScaleType|curve|mode|better)$/
export function renamed(name: string): Change {
  const names = new Set<string>()
  const collect = (v: unknown, key: string, depth: number): void => {
    if (typeof v === 'string') {
      if (depth && !CODE.test(key) && !/^(\d{4}-\d\d|#[\da-f]{3,8}$)/i.test(v)) names.add(v)
    } else if (Array.isArray(v)) v.forEach((x) => collect(x, key, depth + 1))
    else if (isRow(v)) Object.entries(v).forEach(([k, x]) => collect(x, k, depth + 1))
  }
  collect(CHART_SAMPLES.find((s) => s.name === name)!.props, '', -1)
  const change = (v: unknown, key: string, depth = 0): unknown => {
    if (typeof v === 'string') return depth && names.has(v) && !CODE.test(key) ? `${v}Z` : v
    if (Array.isArray(v)) return v.map((x) => change(x, key, depth + 1))
    // 有的資料拿名稱當欄位（{ 錫橋: 3 }）
    return isRow(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [names.has(k) ? `${k}Z` : k, change(x, k, depth + 1)])) : same(v)
  }
  return change
}

export async function click(target: Element, at: [number, number]): Promise<void> {
  mouse(target, 'mousedown', ...at)
  for (const type of ['mouseup', 'click']) mouse(target, type, ...at)
  await flushPromises()
}
/** 第一個不一樣的地方，一樣時是空字串（整張圖的 HTML 太長） */
export function firstDiff(before: string, now: string): string {
  if (now === before) return ''
  let i = 0
  while (i < now.length && now[i] === before[i]) i++
  const from = Math.max(0, i - 60)
  return `${before.slice(from, i + 80)} ⇒ ${now.slice(from, i + 80)}`
}
/** 畫面一樣 */
export function sameLook(el: Element, before: string, label: string): void {
  expect.soft(firstDiff(before, look(el)), label).toBe('')
}

/** 畫面上的文字，和按下的按鈕；一行裡列了好幾個的不管先後 */
export function shown(el: Element): string[] {
  const out: string[] = []
  const add = (text: string, mark = '') => {
    const parts = text.split(/[\s、：；，×]+/).filter(Boolean)
    if (parts.length) out.push(mark + parts.sort().join(' '))
  }
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  for (let n = walk.nextNode(); n; n = walk.nextNode()) if (!n.parentElement!.closest('.sr-only, title')) add(n.textContent!)
  for (const e of el.querySelectorAll('[aria-pressed="true"], [aria-selected="true"], [data-selected="true"]')) add(e.getAttribute('aria-label') ?? e.textContent!, '● ')
  return out.sort()
}
/** now 比 idle 多了哪些 */
export function extra(now: string[], idle: string[]): string[] {
  const left = [...idle]
  return now.filter((x) => {
    const i = left.indexOf(x)
    if (i >= 0) left.splice(i, 1)
    return i < 0
  })
}
/** 變淡、變灰的東西各有幾個 */
export function faint(el: Element): string[] {
  const n = new Map<string, number>()
  const add = (key: string) => n.set(key, (n.get(key) ?? 0) + 1)
  for (const [, tag] of look(el).matchAll(/<([^>]*)>/g)) {
    for (const [text, value] of tag.matchAll(/opacity(?:="|: )([\d.]+)/g)) if (Number(value) < 1) add(text)
    for (const [text] of tag.matchAll(/\b(?:data-)?(?:is-)?(?:dim|faded|muted)\w*/g)) add(text)
  }
  return [...n].map(([key, count]) => `${key} × ${count}`).sort()
}
