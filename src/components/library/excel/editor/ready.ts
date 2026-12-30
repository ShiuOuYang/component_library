import { ref, type ObjectDirective } from 'vue'
import { isTouch } from '../../shared/touchDrag'
import { useMediaQuery } from '../../shared/useMediaQuery'

/**
 * 焦點在表格上時，作用中那一格裡放一個看不見的輸入框，隨時可以打字；開始打了就顯示出來，變成那一格的編輯框。
 *
 * ⚠️ 輸入法只在輸入框裡才有作用。焦點停在表格本身的話，用注音、拼音打的第一個鍵會變成英文字母打進去，
 *    要先點兩下或按 F2 才打得了中文。
 *
 * 走到哪一格，螢幕閱讀器也唸得出來（輸入框的名稱是那一格的位置和內容），所以唯讀的也放。
 *
 * 用手指點的不放：不然點一下格子螢幕鍵盤就跳出來，蓋住半個畫面。
 *
 * @param grid 表格（可以捲動的那一塊）
 */
export function useReady(grid: () => HTMLElement | null) {
  const coarse = useMediaQuery('(pointer: coarse)')
  /** 最後一次是用手指（觸控筆）還是滑鼠；還沒按過的看是什麼裝置 */
  let touching: boolean | undefined
  /** 換到別格，原本的輸入框正要拿掉 */
  let moving = false

  /** 作用中那一格要放輸入框 */
  const ready = ref(false)
  /** 用鍵盤走進來的：畫焦點框。輸入框不管怎麼點的都算 :focus-visible，不能照它畫 */
  const ring = ref(false)
  /** 離開的時候有沒有畫 */
  let drew = false

  /**
   * 在表格裡面。複製時借走焦點的那個輸入框也算（shared/useClipboard.ts）：
   * http 的網站每次複製都要借，還回來時跟沒離開過一樣，接著打的第一個字才不會掉
   */
  const has = (el: EventTarget | null): boolean => !!grid()?.contains(el as Node | null) || !!(el as Element | null)?.matches?.('[data-borrow]')
  /** 不捲頁面：要捲的是作用中那一格 */
  const give = (el: HTMLElement | null | undefined): void => el?.focus({ preventScroll: true })

  return {
    ready,
    ring,

    /** 焦點放到表格上；已經在裡面的不動 */
    focus(): void {
      if (!has(document.activeElement)) give(grid())
    },

    /** 焦點離開輸入框一下再回來：組字中的字會收進來 */
    flush(): void {
      give(grid())
    },

    /** 表格本身拿到焦點；傳回是不是從外面進來的 */
    onFocus(e: FocusEvent): boolean {
      if (moving) return false
      const el = grid()!
      // 從右鍵選單回來：不是走進來的，跟打開之前一樣
      const back = !!(e.relatedTarget as Element | null)?.closest?.('[role="menu"]')
      const entered = !has(e.relatedTarget) && !back
      if (back) ring.value = drew
      else if (entered) ring.value = el.matches(':focus-visible')
      ready.value = !(touching ?? coarse.value)
      give(el.querySelector('input'))
      return entered
    },

    /** 焦點離開表格了嗎。只是切到別的視窗的不算，回來時還在這裡 */
    onFocusout(e: FocusEvent): boolean {
      if (has(e.relatedTarget) || has(document.activeElement)) return false
      drew = ring.value
      ready.value = ring.value = false
      return true
    },

    onPress(e: PointerEvent): void {
      touching = isTouch(e)
      if (touching) ready.value = false
      // 觸控筆電：先用手指點過，再換成滑鼠
      else if (document.activeElement === grid()) ready.value = true
    },

    /** 焦點停在表格本身還收得到按鍵：接著實體鍵盤，不用怕螢幕鍵盤跳出來 */
    onKey(): void {
      if (document.activeElement !== grid()) return
      touching = false
      ready.value = true
    },

    /** 掛在每一格的輸入框上：放好了就接過焦點，要拿掉時先還給表格 */
    vCellInput: {
      mounted(el) {
        if (document.activeElement === grid()) give(el)
      },
      beforeUnmount(el) {
        if (document.activeElement !== el) return
        moving = true
        give(grid())
        moving = false
      },
    } as ObjectDirective<HTMLElement>,
  }
}
