import { mount } from '@vue/test-utils'
import { h, nextTick, shallowReactive, type Component } from 'vue'
import { vi } from 'vitest'
import { listenIn, really } from './realEvent'
import { act, clone, emitsOf, look, spell, TWIN_NOW, usable, type Props } from './twin'

/**
 * 同一組步驟（按、打字、選、按鍵）做兩次：一次資料不動，一次每一步之後都換成「內容一樣、重新產生」的資料
 * （畫面定時重新載入、模板裡寫 :items="[…]"、:lookup="(code) => …" 都是這樣）。
 * 畫面、焦點、送出的事件都要一樣，也不能把元素拆掉重做。
 *
 * 用的時候要先換成假的時鐘：useTwinClock()
 */
interface Step { did: string; shown: string; said: string; focus: string; lost: string[] }

/** 內容一樣、重新產生：陣列、物件、函式都是新的 */
function renew(value: unknown): unknown {
  if (typeof value === 'function') return (...args: unknown[]) => value(...args)
  if (Array.isArray(value)) return value.map(renew)
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, renew(inner)]))
  return value
}
const nameOf = (el: Element | null): string =>
  !el || el === document.body
    ? '頁面'
    : `<${el.tagName.toLowerCase()} ${(el.getAttribute('aria-label') ?? (el.textContent || (el as HTMLInputElement).placeholder || el.getAttribute('role') || '')).trim().replace(/\s+/g, ' ').slice(0, 24)}>`
/** 用時間、亂數編的代號每次都不同：拿掉 */
const MADE_UP = new RegExp(`\\b[a-z]*${TWIN_NOW.toString(36).slice(0, 4)}[a-z0-9]+|\\b\\w+-${String(TWIN_NOW).slice(0, 6)}\\d+-\\d+`, 'g')
const tidy = (text: string): string => text.replace(MADE_UP, '代號').replace(/ style="([^"]*)"/g, (_, rules: string) => ` style="${rules.split(/;\s*/).filter(Boolean).sort().join('; ')}"`)

async function play(component: Component, given: Props, renewing: boolean, seed: number, steps: number): Promise<Step[]> {
  let n = seed
  const random = () => ((n = (n * 1103515245 + 12345) & 0x7fffffff), n / 0x7fffffff)
  const props = (component as { props?: Props }).props ?? {}
  const state = shallowReactive<Props>(clone(given))
  const said: string[] = []
  const on = Object.fromEntries(
    emitsOf(component).map((event) => [`on${event[0].toUpperCase()}${event.slice(1)}`, (...args: unknown[]) => {
      said.push(`〔${event}〕${args.map(spell).join(', ')}`)
      if (event.startsWith('update:') && event.slice(7) in props) state[event.slice(7)] = args[0]
    }]),
  )
  localStorage.clear()
  document.body.innerHTML = ''
  vi.setSystemTime(TWIN_NOW)
  const stop = listenIn()
  // 連結不要真的換頁
  const stay = (event: Event) => (event.target as Element).closest?.('a[href]') && event.preventDefault()
  window.addEventListener('click', stay)
  const wrapper = mount({ render: () => h(component, { ...state, ...on }) }, { attachTo: document.body })
  const settle = async () => {
    await nextTick()
    vi.advanceTimersByTime(700)
    await nextTick()
    await nextTick()
  }
  // 打過字的輸入框，離開時瀏覽器會先送出 change
  let typed: { el: HTMLInputElement; value: string } | null = null
  const leave = async (to: Element) => {
    if (typed && typed.el !== to && typed.el.isConnected && typed.el.value !== typed.value) await really(typed.el, new Event('change', { bubbles: true }))
    typed = null
  }
  // 上一次留下的「正在用滑鼠」清掉
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift' }))
  await settle()

  const log: Step[] = []
  for (let i = 0; i <= steps; i++) {
    let did = '打開'
    if (i) {
      const all = usable()
      if (!all.length) break
      const el = all[Math.floor(random() * all.length)]
      const name = nameOf(el)
      await leave(el)
      const before = (el as HTMLInputElement).value
      const how = await act(el, random)
      if (how.startsWith('打')) typed = { el: el as HTMLInputElement, value: before }
      did = `${how} ${name}`
      await settle()
    }
    const before = [...document.body.querySelectorAll('*')]
    if (renewing) for (const key of Object.keys(state)) state[key] = renew(state[key])
    await settle()
    const lost = before.filter((el) => !el.isConnected).map(nameOf)
    log.push({ did, shown: tidy([...document.body.childNodes].map(look).join('')), said: tidy(said.splice(0).join('\n')), focus: nameOf(document.activeElement), lost })
  }
  wrapper.unmount()
  window.removeEventListener('click', stay)
  stop()
  return log
}

/** changes：真的有換過畫面幾次；found：換資料以後不一樣的地方（空的就是都一樣） */
export async function renewed(component: Component, props: Props, { seed = 1, steps = 10 } = {}): Promise<{ changes: number; found: string[] }> {
  const still = await play(component, props, false, seed, steps)
  const live = await play(component, props, true, seed, steps)
  const found: string[] = []
  for (const [i, a] of still.entries()) {
    const b = live[i]
    const at = `第 ${i} 步 ${a.did}`
    if (a.did !== b?.did) {
      found.push(`${at}：按到的東西不同 → ${b?.did}`)
      break
    }
    const lost = b.lost.filter((name) => !a.lost.includes(name))
    if (lost.length) found.push(`${at}：拆掉重做 ${[...new Set(lost)].slice(0, 4).join('、')}`)
    if (a.focus !== b.focus) found.push(`${at}：焦點 ${a.focus} → ${b.focus}`)
    if (a.said !== b.said) found.push(`${at}：事件 ${a.said.slice(0, 200)} → ${b.said.slice(0, 200)}`)
    if (a.shown !== b.shown) {
      const [x, y] = [a.shown.split('\n'), b.shown.split('\n')]
      const line = x.findIndex((text, k) => text !== y[k])
      found.push(`${at}：畫面 ${x[line]?.slice(0, 200)} → ${y[line]?.slice(0, 200)}`)
      break
    }
  }
  return { changes: new Set(still.map((step) => step.shown)).size - 1, found }
}
