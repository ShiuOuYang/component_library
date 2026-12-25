import { nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import { keepPlace, overlayHost } from '../../shared/overlayTarget'
import { useOverlay } from '../../shared/useOverlay'

export interface ExpandPanelOptions {
  /** 留在原位的外框 */
  root: Readonly<Ref<HTMLElement | null>>
  /** 會搬出去的內容 */
  panel: Readonly<Ref<HTMLElement | null>>
  /** 放大後先聚焦哪裡（收合鈕） */
  initialFocus: () => HTMLElement | null | undefined
  close: () => void
}

/**
 * 放大檢視：把內容搬到自己那一層的上面、蓋滿整個視窗
 *
 * - 用 Teleport 搬 DOM，圖表不會重新掛載：選取、縮放、捲過的範圍都留著
 * - 搬去的容器放在「自己所在的那一層」正後面，而不是 body 的最後面：
 *   在對話框裡放大會蓋過對話框；放大後再打開的對話框、提示框仍然在上面（不管它們在頁面上寫在前或後）
 * - 在全螢幕的看板裡放大時放在看板裡面（見 overlayTarget.ts），進出全螢幕時跟著換
 * - 焦點困在裡面、背景不捲動、關閉後焦點回到原處
 *
 * @param wanted 要不要放大
 */
export function useExpandPanel(wanted: Readonly<Ref<boolean>>, options: ExpandPanelOptions) {
  const { root, panel, initialFocus, close } = options
  const layer = shallowRef<HTMLElement | null>(null)
  /** 內容真的搬過去了（掛載前就要求放大時，要等掛載後） */
  const open = ref(false)
  const zIndex = ref(50)
  /** 原位要留多高，頁面才不會往上縮 */
  const reserved = ref(0)

  /** 放到自己所在的那一層的正後面 */
  function place(el: HTMLElement): void {
    const host = overlayHost()
    /** 在全螢幕的元素裡、不在它的浮層裡：蓋過看板，之後打開的對話框仍然在上面 */
    const onBoard = !!host?.parentElement?.contains(el) && !host.contains(el)
    let top: HTMLElement = el
    let z = 50 // 與 ChptModal / ChptDrawer 同一層
    for (let p: HTMLElement | null = el; p && p !== document.body && p !== host; p = p.parentElement) {
      z = Math.max(z, Number(getComputedStyle(p).zIndex) || 0)
      top = p
    }
    zIndex.value = z
    layer.value ??= document.createElement('div')
    const box = layer.value
    // 本來就在這一層：再放一次會讓裡面正在全螢幕的東西跳出來
    if (box.parentElement === (onBoard ? host : top.parentElement)) return
    const restore = keepPlace([box])
    if (onBoard) host!.prepend(box)
    else top.after(box)
    restore()
  }

  function sync(want: boolean): void {
    const el = root.value
    if (want && el && !open.value) {
      reserved.value = el.offsetHeight
      place(el)
      open.value = true
    } else if (!want && open.value) {
      open.value = false
      // 等內容搬回去才拿掉空的容器
      void nextTick(() => {
        if (!open.value) layer.value?.remove()
      })
    }
  }
  const onFullscreen = () => {
    if (open.value && root.value) place(root.value)
  }
  onMounted(() => {
    sync(wanted.value)
    document.addEventListener('fullscreenchange', onFullscreen)
    document.addEventListener('webkitfullscreenchange', onFullscreen)
  })
  watch(wanted, sync)

  useOverlay(() => open.value, panel as Ref<HTMLElement | null>, {
    initialFocus,
    // 圖表先用 Esc 清選取、關選單，沒有人用掉才輪到這裡
    onEscape: close,
  })

  // 搬動 DOM 會讓焦點掉到 body：useOverlay 已經把焦點還給放大鈕，搬完要再放一次
  watch(open, (now) => {
    const active = document.activeElement
    if (now || !(active instanceof HTMLElement) || !panel.value?.contains(active)) return
    void nextTick(() => active.focus({ preventScroll: true }))
  })

  onBeforeUnmount(() => {
    document.removeEventListener('fullscreenchange', onFullscreen)
    document.removeEventListener('webkitfullscreenchange', onFullscreen)
    const el = layer.value
    if (el) void nextTick(() => el.remove())
  })

  return { open, layer, zIndex, reserved }
}
