import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { vi } from 'vitest'

/**
 * 用鍵盤按一個按鈕：移焦點過去、送 keydown，沒被攔下來時瀏覽器會接著送 click。
 * 每次隔一秒（剛交過去的 0.4 秒內不收 Enter），用完要 vi.restoreAllMocks()
 */
let time = 0
export async function pressKey(el: Element | undefined | null, key = 'Enter'): Promise<void> {
  if (!el) throw new Error('沒有這個按鈕')
  vi.spyOn(performance, 'now').mockReturnValue((time += 1000))
  // 前一個測試可能是用滑鼠按的
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }))
  ;(el as HTMLElement).focus()
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
  const free = el.dispatchEvent(event)
  if (free && el instanceof HTMLElement) el.click()
  await settle()
}

/** 等畫面更新、焦點交過去 */
export async function settle(): Promise<void> {
  await flushPromises()
  for (let i = 0; i < 4; i++) await nextTick()
}

/** 焦點在哪一個上面；沒有時是空字串 */
export function focusedName(): string {
  const el = document.activeElement
  if (!el || el === document.body) return ''
  return el.getAttribute('aria-label') || el.textContent?.trim() || el.id || el.tagName.toLowerCase()
}
