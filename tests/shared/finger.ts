import { vi } from 'vitest'

/**
 * 測試用的手指。滑鼠、觸控筆要拖東西時也用這個，`pointerType` 換掉就好
 *
 * 照瀏覽器的規則：按下之後的事件都送給一開始按到的元素（再冒泡到 window），就算手指已經移到別的地方；
 * 那個元素被移掉的話（看板換欄會重畫卡片），改送給頁面。
 */
export function finger(target: Element, pointerId = 1, pointerType: 'touch' | 'mouse' | 'pen' = 'touch') {
  const send = (type: string) => (x: number, y: number) => {
    const event = new PointerEvent(`pointer${type}`, {
      clientX: x,
      clientY: y,
      pointerId,
      pointerType,
      isPrimary: pointerId === 1,
      button: type === 'move' ? -1 : 0,
      buttons: type === 'up' || type === 'cancel' ? 0 : 1,
      bubbles: true,
      cancelable: true,
    })
    ;(target.isConnected ? target : document.body).dispatchEvent(event)
    return event
  }
  return { down: send('down'), move: send('move'), up: send('up'), cancel: send('cancel') }
}

/** 按住這麼久（毫秒）才拿起來（shared/touchDrag.ts） */
export const HOLD = 250

/** 只換掉算「按住多久」要用的計時器，影格與動畫照真的跑；用完要 vi.useRealTimers() */
export const holdTimers = () => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
