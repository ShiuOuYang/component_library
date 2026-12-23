/**
 * 焦點是不是用鍵盤移過來的（瀏覽器會畫焦點框的時候）
 *
 * 用滑鼠、手指點也會得到焦點。那時提示框照游標的位置就好：
 * 不要跳到鍵盤停的那一筆，也不要在游標離開後還留著
 */
export const isKeyboardFocus = (event: FocusEvent): boolean => !!(event.target as Element | null)?.matches?.(':focus-visible')
