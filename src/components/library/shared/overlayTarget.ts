/**
 * useOverlayTarget — 對話框、訊息、提示要放在哪裡：平常是 `<body>`，有元素全螢幕時放進那個元素
 *
 * 看板、圖表按「全螢幕」時，瀏覽器只畫那個元素裡面的東西，外面的整個停用：看不到、點不到，也聚焦不了。
 * 對話框放在 `<body>` 就等於沒打開，頁面卻在等它回答，看起來像當掉。
 *
 * ```vue
 * <script setup>
 * const target = useOverlayTarget()
 * </script>
 *
 * <Teleport :to="target">
 *   <div v-if="open" v-top-layer class="fixed inset-0 z-modal">…</div>
 * </Teleport>
 * ```
 *
 * - 沒有全螢幕、整頁全螢幕時是 `'body'`，跟寫死的一樣
 * - 打開之後才進出全螢幕的會跟著搬；焦點、打到一半的字、捲到哪裡都留著
 * - 對話框裡面的圖表全螢幕時，那個對話框留在原地，其他的才放進圖表裡
 * - 影片、圖片、canvas、iframe、SVG 全螢幕時裡面放不了別的東西，照樣放在 `<body>`
 */
import { Fragment, getCurrentInstance, getCurrentScope, isVNode, nextTick, onScopeDispose, shallowRef, Teleport, type ComponentInternalInstance, type Ref, type ShallowRef, type VNode } from 'vue'
import { renew } from './topLayer'
import { getFullscreenElement } from './useFullscreen'

export type OverlayTarget = HTMLElement | 'body'

interface Overlay {
  owner: ComponentInternalInstance | null
  target: ShallowRef<OverlayTarget>
}

const overlays = new Set<Overlay>()
/** 自己會換位置的元件 */
const owners = new WeakSet<ComponentInternalInstance>()

/** 全螢幕的元素裡，放浮層的那一層。另外包一層，看板的 `space-y-4`、`grid` 才不會排到浮層 */
let host: HTMLElement | null = null
/** 上面那個，與還有浮層留在裡面的（對話框裡的圖表又全螢幕） */
const hosts = new Set<HTMLElement>()
let isListening = false

/** 看板放大的字、置中、不換行會傳給裡面的東西：這些照 `<body>` 的。顏色見 styles/library.css，切換深淺色時才會跟著變 */
const INHERITED = ['font-family', 'font-size', 'font-style', 'font-weight', 'line-height', 'letter-spacing', 'text-align', 'text-transform', 'white-space', 'cursor', 'user-select', 'pointer-events']

/** 整頁全螢幕的 `<body>` 本來就在裡面；其他的只畫自己的內容 */
const NO_ROOM = 'html, body, video, audio, img, canvas, iframe, embed, object, input, textarea, select'

function roomIn(full: Element | null): HTMLElement | null {
  return full instanceof HTMLElement && !full.matches(NO_ROOM) && !full.shadowRoot ? full : null
}

function hostIn(room: HTMLElement): HTMLElement {
  const known = [...hosts].find((el) => el.parentElement === room)
  if (known) return known
  const el = document.createElement('div')
  el.setAttribute('data-overlay-host', '')
  el.style.display = 'contents'
  const page = getComputedStyle(document.body)
  for (const name of INHERITED) el.style.setProperty(name, page.getPropertyValue(name))
  room.appendChild(el)
  hosts.add(el)
  return el
}

/** 這個元件用 `<Teleport>` 放出去的元素；裡面別的浮層自己會處理，不算 */
function contentsOf(owner: ComponentInternalInstance | null): HTMLElement[] {
  const found: HTMLElement[] = []
  const look = (vnode: VNode | null | undefined, isOut: boolean): void => {
    if (!vnode || (vnode.component && owners.has(vnode.component))) return
    if (isOut && vnode.el instanceof HTMLElement) found.push(vnode.el)
    else if (vnode.component || vnode.suspense) look(vnode.component?.subTree ?? vnode.suspense?.activeBranch, isOut)
    else if (Array.isArray(vnode.children)) {
      const goesOut = vnode.type === Teleport || (isOut && vnode.type === Fragment)
      for (const child of vnode.children) if (isVNode(child)) look(child, goesOut)
    }
  }
  look(owner?.subTree, false)
  return found
}

/** 全螢幕的東西就在這個浮層裡：留在原地。搬進它自己裡面，瀏覽器會丟出錯誤 */
function targetOf({ owner, target }: Overlay): OverlayTarget {
  if (!host) return 'body'
  return contentsOf(owner).some((el) => el.contains(host)) ? target.value : host
}

/** 剛掉的焦點。進全螢幕時外面的焦點、看板被拿掉時裡面的焦點，瀏覽器會先收走，隔一下才通知 */
let dropped: { el: Element; at: number } | null = null
const JUST_NOW = 1000

function focusedNow(): Element | null {
  const active = document.activeElement
  if (active && active !== document.body) return active
  return dropped && performance.now() - dropped.at < JUST_NOW ? dropped.el : null
}

/** 搬動 DOM 會讓焦點掉到 `<body>`、捲過的清單回到頂端：先記下來，搬完再放回去 */
export function keepPlace(roots: HTMLElement[]): () => void {
  const active = focusedNow()
  const isMine = roots.some((root) => root.contains(active))
  const scrolled: [Element, number, number][] = []
  for (const root of roots) {
    for (const el of [root, ...root.querySelectorAll('*')]) {
      if (el.scrollTop || el.scrollLeft) scrolled.push([el, el.scrollLeft, el.scrollTop])
    }
  }
  return () => {
    for (const [el, left, top] of scrolled) {
      el.scrollLeft = left
      el.scrollTop = top
    }
    if (isMine && active!.isConnected && document.activeElement === document.body) (active as HTMLElement).focus({ preventScroll: true })
  }
}

function sync(): void {
  const room = roomIn(getFullscreenElement())
  // 看板的內容被別的程式整個換掉時，那一層會跟著不見：不在裡面就重新放一個
  if (room ? host?.parentElement === room : !host) return
  host = room && hostIn(room)

  const moves = [...overlays].map((overlay) => ({ overlay, to: targetOf(overlay) })).filter(({ overlay, to }) => overlay.target.value !== to)
  const restore = keepPlace(moves.flatMap(({ overlay }) => contentsOf(overlay.owner)))
  for (const { overlay, to } of moves) overlay.target.value = to
  void nextTick(() => {
    restore()
    renew()
    for (const el of hosts) {
      if (el === host || [...overlays].some(({ target }) => target.value === el)) continue
      el.remove()
      hosts.delete(el)
    }
  })
}

/** 全螢幕的元素裡放浮層的那一層；沒有全螢幕（或放不了）時是 null */
export function overlayHost(): HTMLElement | null {
  if (typeof document === 'undefined') return null
  if (!isListening) {
    isListening = true
    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    document.addEventListener('focusout', ({ target, relatedTarget }) => {
      if (!relatedTarget) dropped = { el: target as Element, at: performance.now() }
    })
  }
  sync()
  return host
}

/** 給 `<Teleport :to>` */
export function useOverlayTarget(): Readonly<Ref<OverlayTarget>> {
  const owner = getCurrentInstance()
  const target = shallowRef<OverlayTarget>(overlayHost() ?? 'body')
  if (typeof document === 'undefined' || !getCurrentScope()) return target
  const overlay = { owner, target }
  if (owner) owners.add(owner)
  overlays.add(overlay)
  onScopeDispose(() => overlays.delete(overlay))
  return target
}
