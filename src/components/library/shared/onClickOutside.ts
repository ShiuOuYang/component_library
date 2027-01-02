import { onMounted, onScopeDispose, type Ref } from 'vue'

/**
 * onClickOutside — 點到元件外面時收起來（下拉選單、彈出面板）
 *
 * - 從外面按下去、在外面放開才算：在面板裡選文字，拖到外面才放開，面板不會關掉
 * - 手指在外面滑動是捲頁面，不算
 * - 沒有按下就觸發的 click（鍵盤按 Enter、程式呼叫 click()）也算
 *
 * 原本用 @vueuse/core 的同名函式，整個套件只用到這一個；自己寫之後，別的專案引用組件庫時不必另外裝。
 */
export function onClickOutside(target: Ref<HTMLElement | null>, run: () => void): void {
  /** 這一下是從外面按下去的 */
  let fromOutside = true
  /** 點標籤（label）時，瀏覽器會馬上再替輸入框補一個 click：同一下只處理一次 */
  let handled = false

  const isOutside = (event: Event): boolean => !!target.value && !event.composedPath().includes(target.value)

  function onPress(event: Event): void {
    fromOutside = isOutside(event)
  }

  function onClick(event: MouseEvent): void {
    if (handled) return
    handled = true
    setTimeout(() => (handled = false), 0)

    // detail 是 0：不是用滑鼠或手指點的，沒有「從哪裡按下去」可以看
    const counts = isOutside(event) && (fromOutside || event.detail === 0)
    // 這一下結束了。下一下的 pointerdown 被別的元件攔下時（拖曳的把手），才不會沿用這一次的
    fromOutside = true
    if (counts) run()
  }

  onMounted(() => {
    wakeSafari()
    // click 用 capture：比頁面上其他的 click 先收到，外面的元件攔下事件（stopPropagation）也收得起來
    window.addEventListener('click', onClick, { capture: true, passive: true })
    window.addEventListener('pointerdown', onPress, { passive: true })
  })

  onScopeDispose(() => {
    if (typeof window === 'undefined') return
    window.removeEventListener('click', onClick, { capture: true })
    window.removeEventListener('pointerdown', onPress)
  })
}

let awake = false

/**
 * iPhone、iPad：點在沒有 click 事件的元素上時，Safari 根本不送出 click，點空白處收不起來。
 * 在 body 底下每一塊放一個空的監聽，Safari 就會送
 */
function wakeSafari(): void {
  if (awake) return
  const { userAgent, maxTouchPoints } = navigator
  // iPad 的 Safari 自稱是 Mac，用觸控點數分辨
  if (!/iP(ad|hone|od)/.test(userAgent) && !(maxTouchPoints > 2 && /Macintosh/.test(userAgent))) return
  awake = true
  const nothing = (): void => {}
  for (const el of [document.documentElement, ...document.body.children]) el.addEventListener('click', nothing, { passive: true })
}
