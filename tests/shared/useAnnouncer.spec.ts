import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { announce, clearAnnouncements, useAnnouncer } from '@/components/library/shared/useAnnouncer'
import { fakeFullscreen } from './fakeFullscreen'

const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

describe('announce', () => {
  it('建立隱藏的 polite 報讀區，稍等後寫入、一段時間後清空', () => {
    announce('已加入 3 筆工單')
    const el = polite()!
    expect(el.getAttribute('aria-live')).toBe('polite')
    expect(el.getAttribute('role')).toBe('status')
    expect(el.getAttribute('aria-atomic')).toBe('true')
    expect(el.style.position).toBe('absolute')
    expect(el.textContent).toBe('')
    vi.advanceTimersByTime(100)
    expect(el.textContent).toBe('已加入 3 筆工單')
    vi.advanceTimersByTime(7000)
    expect(el.textContent).toBe('')
  })

  it('同一瞬間的多次呼叫合併；同樣的文字再念一次會先清空再寫入', () => {
    announce('篩選後剩 12 筆')
    announce('第 1 頁')
    vi.advanceTimersByTime(100)
    expect(polite()!.textContent).toBe('篩選後剩 12 筆 第 1 頁')
    announce('第 1 頁')
    expect(polite()!.textContent).toBe('')
    vi.advanceTimersByTime(100)
    expect(polite()!.textContent).toBe('第 1 頁')
    expect(document.querySelectorAll('[data-chpt-announcer]').length).toBe(1)
  })

  it('assertive 用另一個 role=alert 區；clearAfter: 0 不清空；空白訊息忽略', () => {
    announce('  ')
    expect(polite()).toBeNull()
    announce('儲存失敗：網路中斷', { politeness: 'assertive', clearAfter: 0 })
    vi.advanceTimersByTime(60_000)
    expect(assertive()!.getAttribute('role')).toBe('alert')
    expect(assertive()!.textContent).toBe('儲存失敗：網路中斷')
    expect(polite()).toBeNull()
  })

  it('有開啟的 aria-modal 對話框時，報讀區移進最上層的對話框；關閉後回到 body', () => {
    const dialog = document.createElement('div')
    dialog.setAttribute('role', 'dialog')
    dialog.setAttribute('aria-modal', 'true')
    document.body.appendChild(dialog)
    announce('已刪除')
    expect(polite()!.parentElement).toBe(dialog)
    dialog.remove()
    announce('已關閉')
    expect(polite()!.parentElement).toBe(document.body)
  })

  it('有元素全螢幕時移進去，外面的念不到；外面的對話框不算，裡面的才算', async () => {
    const full = fakeFullscreen()
    document.body.innerHTML = '<section id="board"></section><div id="outside" role="dialog" aria-modal="true"></div>'
    const board = document.getElementById('board')!
    full.enter(board)
    announce('已停線')
    expect(polite()!.parentElement!.parentElement).toBe(board)
    board.insertAdjacentHTML('beforeend', '<div id="inside" role="dialog" aria-modal="true"></div>')
    announce('請確認')
    expect(polite()!.parentElement!.id).toBe('inside')
    board.replaceChildren()
    full.restore()
    await Promise.resolve()
    announce('已恢復')
    vi.advanceTimersByTime(100)
    expect(polite()!.parentElement!.id).toBe('outside')
    expect(polite()!.textContent).toBe('已恢復')
  })

  it('useAnnouncer 回傳同樣的函式；clear 立刻清空並取消排隊中的訊息', () => {
    const { announce: say, clear } = useAnnouncer()
    say('a')
    clear()
    vi.advanceTimersByTime(200)
    expect(polite()!.textContent).toBe('')
  })

  it('報讀區被移出文件時重新建立', () => {
    announce('一')
    vi.advanceTimersByTime(100)
    document.body.innerHTML = ''
    announce('二')
    vi.advanceTimersByTime(100)
    expect(polite()!.textContent).toBe('二')
  })
})
