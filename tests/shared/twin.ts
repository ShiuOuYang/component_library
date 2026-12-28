import { mount } from '@vue/test-utils'
import { h, nextTick, reactive, type Component } from 'vue'
import { vi } from 'vitest'
import { listenIn, really } from './realEvent'

/**
 * 綁 v-model、不綁各掛一次，照同一組亂數按一樣的按鈕、打一樣的字：每一步的畫面、送出的事件都要一樣。
 *
 * 元件自己沒記著值（只送出 update、等外面傳回來）時，不綁的那個按了沒有反應，在這裡就看得出來。
 * 用的時候要先換成假的時鐘：useTwinClock()
 */
export type Props = Record<string, unknown>
type Defs = Record<string, { required?: boolean } | null>

export const emitsOf = (component: unknown): string[] => {
  const emits = (component as { emits?: string[] | Props }).emits ?? []
  return Array.isArray(emits) ? emits : Object.keys(emits)
}
const modelNames = (component: unknown, required: boolean): string[] => {
  const props = (component as { props?: Defs }).props ?? {}
  return emitsOf(component).filter((e) => e.startsWith('update:')).map((e) => e.slice(7)).filter((name) => name in props && !!props[name]?.required === required)
}
/** 可以用 v-model 綁、也可以不綁的 */
export const modelsOf = (component: unknown): string[] => modelNames(component, false)

export const TWIN_NOW = new Date(2026, 2, 12, 9, 30).getTime()
/** 時間由測試推進，動畫、亂數都固定 */
export function useTwinClock(): void {
  vi.useFakeTimers({ now: TWIN_NOW, toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({ matches: query.includes('reduced-motion'), addEventListener() {}, removeEventListener() {} }) as unknown as MediaQueryList)
  vi.spyOn(Math, 'random').mockReturnValue(0.5)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  // jsdom 沒有的：下載檔案、列印
  Object.assign(window, { print() {}, focus() {} })
  Object.assign(URL, { createObjectURL: () => 'blob:', revokeObjectURL() {} })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
  Object.assign(document, { elementFromPoint: () => null })
}

/** 畫面：元素、屬性、文字，加上輸入框現在的內容 */
export function look(root: Node): string {
  if (root.nodeType === 3) return root.textContent ?? ''
  if (!(root instanceof Element)) return ''
  const attrs = [...root.attributes].filter((a) => a.value || a.name !== 'style').map((a) => `${a.name}="${a.value}"`).sort().join(' ')
  const now =
    root instanceof HTMLInputElement
      ? ` 值=${root.value} 勾=${root.indeterminate ? '－' : root.checked}`
      : root instanceof HTMLSelectElement || root instanceof HTMLTextAreaElement
        ? ` 值=${root.value}`
        : ''
  return `<${root.tagName.toLowerCase()} ${attrs}${now}>\n${[...root.childNodes].map(look).join('')}\n`
}
export const spell = (value: unknown): string => {
  try {
    return JSON.stringify(value, (_, v) => (v instanceof Event ? `[${v.type}]` : v instanceof Node ? '[元素]' : typeof v === 'function' ? '[函式]' : v)) ?? 'undefined'
  } catch {
    return '[循環]'
  }
}
export const clone = <T>(value: T): T =>
  (Array.isArray(value)
    ? value.map(clone)
    : value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype
      ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clone(v)]))
      : value) as T

const ROLES = ['button', 'option', 'radio', 'checkbox', 'switch', 'tab', 'treeitem', 'menuitem', 'gridcell', 'slider', 'combobox']
const ACTIVE = ['button', 'input:not([type="file"])', 'select', 'textarea', 'label', '[tabindex="0"]', ...ROLES.map((role) => `[role="${role}"]`)].join(',')
const PRESSED = ['checkbox', 'radio', 'button', 'color']
const KEYS = ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Enter', ' ', 'Home', 'End', 'Delete', 'Escape', '+', '0']
/** 圖上可以點的：Vue 或 D3 掛了點擊的 SVG 元素 */
function clickable(el: Element): boolean {
  if (!(el instanceof SVGElement)) return false
  const vei = Object.getOwnPropertySymbols(el).find((s) => s.description === '_vei')
  const on = vei && (el as unknown as Record<symbol, Props>)[vei]
  return !!(on && (on.onClick || on.onPointerdown || on.onMousedown)) || !!(el as unknown as { __on?: { type: string }[] }).__on?.some((o) => o.type === 'click')
}
export const usable = () =>
  [...document.body.querySelectorAll('*')].filter(
    (el) => (el.matches(ACTIVE) || clickable(el)) && !el.matches(':disabled, [aria-disabled="true"]') && !el.closest('[hidden], [style*="display: none"]'),
  ) as HTMLElement[]

const seenFrom = <E extends Event>(event: E): E => Object.defineProperty(event, 'view', { value: window })
const bubbling = { bubbles: true, cancelable: true }
/** 按、打字、選：跟人一樣一步一步來，中間都等畫面更新完 */
export async function act(el: HTMLElement, random: () => number): Promise<string> {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
  const kind = random()
  if (el instanceof HTMLSelectElement) {
    el.value = pick([...el.options]).value
    await really(el, new Event('change', bubbling))
    return `選 ${el.value}`
  }
  if (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !PRESSED.includes(el.type))) {
    el.focus()
    await nextTick()
    const text = ['number', 'range'].includes(el.type) ? String(Math.floor(random() * 90)) : ({ time: '08:30', date: '2026-03-05' }[el.type] ?? pick(['A1', '12', '08:30', '甲']))
    el.value = text
    await really(el, new Event('input', bubbling))
    if (kind < 0.7) {
      await really(el, new KeyboardEvent('keydown', { key: 'Enter', ...bubbling }))
      if (el.isConnected) await really(el, new Event('change', bubbling))
    }
    return `打 ${text}`
  }
  if (kind > 0.8 && el.matches('button, [tabindex]')) {
    const key = pick(KEYS)
    el.focus()
    await nextTick()
    await really(el, new KeyboardEvent('keydown', { key, ...bubbling }))
    return `按鍵 ${key}`
  }
  const at = { ...bubbling, button: 0, clientX: 60 + Math.floor(random() * 300), clientY: 60 + Math.floor(random() * 120) }
  await really(el, seenFrom(new PointerEvent('pointerdown', at)))
  await really(el, seenFrom(new MouseEvent('mousedown', at)))
  el.focus?.()
  await nextTick()
  await really(el, seenFrom(new PointerEvent('pointerup', at)))
  await really(el, seenFrom(new MouseEvent('mouseup', at)))
  // 勾選框、標籤、送出表單要瀏覽器自己接著做的事
  if (el.isConnected) el.dispatchEvent(seenFrom(new MouseEvent('click', at)))
  return '點'
}

async function play(component: Component, given: Props, models: string[], bound: boolean, seed: number, steps: number): Promise<[string, string][]> {
  let n = seed
  const random = () => ((n = (n * 1103515245 + 12345) & 0x7fffffff), n / 0x7fffffff)
  const props = clone(given)
  // 一定要綁的、樣本裡給了值的，兩次都綁
  const always = [...modelNames(component, true), ...modelsOf(component).filter((name) => !models.includes(name))]
  const values = reactive<Props>(Object.fromEntries([...models, ...always].map((name) => [name, props[name]])))
  const said: string[] = []
  const heard = Object.fromEntries(emitsOf(component).map((e) => [e, (...args: unknown[]) => void said.push(`〔${e}〕${args.map(spell).join(', ')}`)]))
  const free = Object.fromEntries(Object.entries(props).filter(([name]) => !models.includes(name)))
  const on = Object.fromEntries(Object.entries(heard).map(([e, fn]) => [`on${e[0].toUpperCase()}${e.slice(1)}`, fn]))
  /** 綁著的：外面收到就傳回來 */
  const model = (names: string[]) =>
    Object.fromEntries(
      names.flatMap((name) => [
        [name, values[name]],
        [`onUpdate:${name}`, (value: unknown) => {
          heard[`update:${name}`](value)
          values[name] = value
        }],
      ]),
    )
  localStorage.clear()
  document.body.innerHTML = ''
  vi.setSystemTime(TWIN_NOW)
  const stop = listenIn()
  const wrapper = mount({ render: () => h(component, { ...free, ...on, ...model(bound ? [...always, ...models] : always) }) }, { attachTo: document.body })
  // 查詢條件的編號是流水號
  const shown = () => `${[...document.body.childNodes].map(look).join('')}\n${said.splice(0).join('\n')}`.replace(/\bqb[a-z0-9]{6,}/g, 'qb')
  const settle = async () => {
    await nextTick()
    vi.advanceTimersByTime(700)
    await nextTick()
    await nextTick()
  }
  // 「現在用的是鍵盤」是整份測試共用的，兩次都從同樣的開始
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))
  await settle()
  const log: [string, string][] = [['打開', shown()]]
  for (let i = 0; i < steps; i++) {
    const all = usable()
    if (!all.length) break
    const el = all[Math.floor(random() * all.length)]
    const name = `<${el.tagName.toLowerCase()} ${(el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 20)}>`
    const done = await act(el, random)
    await settle()
    log.push([`${done} ${name}`, shown()])
  }
  wrapper.unmount()
  stop()
  return log
}

/** 走幾步之後畫面變了幾次；兩邊不一樣時，是第幾步、哪一行 */
export async function twin(component: Component, props: Props = {}, { seed = 1, steps = 12 } = {}): Promise<{ changes: number; difference: string | null }> {
  const models = modelsOf(component).filter((name) => !(name in props))
  const bound = await play(component, props, models, true, seed, steps)
  const free = await play(component, props, models, false, seed, steps)
  const at = bound.findIndex(([, shown], i) => shown !== free[i]?.[1])
  const changes = new Set(bound.map(([, shown]) => shown)).size
  if (at < 0) return { changes, difference: null }
  const [a, b] = [bound[at][1].split('\n'), (free[at]?.[1] ?? '').split('\n')]
  const line = a.findIndex((text, i) => text !== b[i])
  return { changes, difference: `第 ${at} 步 ${bound[at][0]}\n  綁：${a[line]?.slice(0, 200)}\n  沒綁：${b[line]?.slice(0, 200)}` }
}
