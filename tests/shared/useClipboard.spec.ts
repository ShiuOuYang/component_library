import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, ref } from 'vue'
import {
  clipboardText,
  copyToClipboard,
  isClipboardSupported,
  readClipboard,
  useClipboard,
} from '@/components/library/shared/useClipboard'
import { fakeFullscreen } from './fakeFullscreen'

const originalExec = document.execCommand
function stubClipboard(api: Partial<Clipboard> | undefined) {
  Object.defineProperty(navigator, 'clipboard', { value: api, configurable: true })
}

afterEach(() => {
  vi.useRealTimers()
  stubClipboard(undefined)
  document.execCommand = originalExec
  vi.unstubAllGlobals()
})

describe('clipboardText', () => {
  it('文字原樣；表格寫成 TSV（\\r\\n 分列、結尾換行、需要時加引號、null 變空格）', () => {
    expect(clipboardText('WO-1')).toBe('WO-1')
    expect(
      clipboardText([
        ['料號', '數量', '備註'],
        ['A-01', 12, 'line1\nline2'],
        ['B-02', null, true],
      ]),
    ).toBe('料號\t數量\t備註\r\nA-01\t12\t"line1\nline2"\r\nB-02\t\ttrue\r\n')
  })
})

describe('copyToClipboard', () => {
  it('用 Clipboard API 寫入；表格先轉 TSV', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    stubClipboard({ writeText })
    await copyToClipboard([['a', 'b']])
    expect(writeText).toHaveBeenCalledWith('a\tb\r\n')
  })

  it('沒有 Clipboard API 時退回 execCommand，焦點回到原本的元素', async () => {
    stubClipboard(undefined)
    const btn = document.createElement('button')
    document.body.appendChild(btn)
    btn.focus()
    const given = vi.spyOn(btn, 'focus')
    let selected = ''
    document.execCommand = vi.fn(() => {
      selected = (document.activeElement as HTMLTextAreaElement).value
      return true
    }) as unknown as typeof document.execCommand
    await copyToClipboard('SN-1')
    expect(document.execCommand).toHaveBeenCalledWith('copy')
    expect(selected).toBe('SN-1')
    expect(document.activeElement).toBe(btn)
    // 不捲頁面：按鈕已經捲到外面時，複製完畫面不會跳回去
    expect(given.mock.calls).toEqual([[{ preventScroll: true }]])
    expect(document.querySelector('textarea')).toBeNull()
    btn.remove()
  })

  it('焦點借走、還回來的時候，原本的地方看得出來只是借一下', async () => {
    stubClipboard(undefined)
    document.execCommand = vi.fn(() => true) as unknown as typeof document.execCommand
    const btn = document.body.appendChild(document.createElement('button'))
    btn.focus()
    const partners: boolean[] = []
    for (const type of ['focusout', 'focusin'] as const) btn.addEventListener(type, ({ relatedTarget }) => partners.push((relatedTarget as Element | null)?.matches('[data-borrow]') ?? false))
    await copyToClipboard('SN-1')
    expect(partners).toEqual([true, true])
    btn.remove()
  })

  it('有元素全螢幕時從裡面複製：外面的欄位聚焦不了', async () => {
    stubClipboard(undefined)
    const full = fakeFullscreen()
    const board = document.createElement('section')
    document.body.append(board)
    full.enter(board)
    let isInside = false
    document.execCommand = vi.fn(() => (isInside = board.contains(document.activeElement))) as unknown as typeof document.execCommand
    await copyToClipboard('SN-1')
    expect(isInside).toBe(true)
    expect(document.querySelector('textarea')).toBeNull()
    full.restore()
    board.remove()
  })

  it('兩種都失敗時丟出原本的錯誤', async () => {
    const denied = new Error('denied')
    stubClipboard({ writeText: vi.fn().mockRejectedValue(denied) })
    document.execCommand = vi.fn(() => false) as unknown as typeof document.execCommand
    await expect(copyToClipboard('x')).rejects.toBe(denied)
  })

  it('html：有 ClipboardItem 時同時寫入文字與 HTML', async () => {
    const write = vi.fn().mockResolvedValue(undefined)
    const writeText = vi.fn()
    stubClipboard({ write, writeText })
    class FakeItem {
      constructor(public items: Record<string, Blob>) {}
    }
    vi.stubGlobal('ClipboardItem', FakeItem)
    await copyToClipboard([['a']], { html: '<table><tr><td>a</td></tr></table>' })
    expect(writeText).not.toHaveBeenCalled()
    const item = write.mock.calls[0][0][0] as FakeItem
    expect(Object.keys(item.items).sort()).toEqual(['text/html', 'text/plain'])
    expect(await item.items['text/plain'].text()).toBe('a\r\n')
  })

  it('html：execCommand 退路在 copy 事件裡寫入兩種格式', async () => {
    stubClipboard(undefined)
    const data: Record<string, string> = {}
    document.execCommand = vi.fn(() => {
      const e = new Event('copy', { cancelable: true }) as ClipboardEvent
      Object.defineProperty(e, 'clipboardData', { value: { setData: (k: string, v: string) => (data[k] = v) } })
      document.dispatchEvent(e)
      return e.defaultPrevented
    }) as unknown as typeof document.execCommand
    await copyToClipboard('a', { html: '<b>a</b>' })
    expect(data).toEqual({ 'text/plain': 'a', 'text/html': '<b>a</b>' })
  })
})

describe('readClipboard / isClipboardSupported', () => {
  it('讀取；不支援時丟錯', async () => {
    stubClipboard({ readText: vi.fn().mockResolvedValue('貼上的內容') })
    await expect(readClipboard()).resolves.toBe('貼上的內容')
    stubClipboard(undefined)
    await expect(readClipboard()).rejects.toThrow()
  })

  it('Clipboard API 或 execCommand 其中之一就算支援', () => {
    stubClipboard({ writeText: vi.fn() })
    expect(isClipboardSupported()).toBe(true)
    stubClipboard(undefined)
    document.execCommand = vi.fn() as unknown as typeof document.execCommand
    expect(isClipboardSupported()).toBe(true)
  })
})

describe('useClipboard', () => {
  it('成功：copied 與 text，resetAfter 後變回 false', async () => {
    vi.useFakeTimers()
    stubClipboard({ writeText: vi.fn().mockResolvedValue(undefined) })
    const resetAfter = ref(500)
    const c = useClipboard({ resetAfter })
    expect(await c.copy('WO-1')).toBe(true)
    expect(c.copied.value).toBe(true)
    expect(c.text.value).toBe('WO-1')
    expect(c.error.value).toBeNull()
    vi.advanceTimersByTime(499)
    expect(c.copied.value).toBe(true)
    vi.advanceTimersByTime(1)
    expect(c.copied.value).toBe(false)
  })

  it('失敗：failed 與 error，copied 為 false；resetAfter: 0 不自動重設', async () => {
    vi.useFakeTimers()
    const denied = new Error('denied')
    stubClipboard({ writeText: vi.fn().mockRejectedValue(denied) })
    document.execCommand = vi.fn(() => false) as unknown as typeof document.execCommand
    const c = useClipboard({ resetAfter: 0 })
    expect(await c.copy('x')).toBe(false)
    expect(c.failed.value).toBe(true)
    expect(c.copied.value).toBe(false)
    expect(c.error.value).toBe(denied)
    vi.advanceTimersByTime(60_000)
    expect(c.failed.value).toBe(true)
    c.reset()
    expect(c.failed.value).toBe(false)
  })

  it('連按兩次：只有最後一次的結果算數', async () => {
    let resolveFirst: () => void = () => {}
    const writeText = vi
      .fn()
      .mockImplementationOnce(() => new Promise<void>((r) => (resolveFirst = r)))
      .mockResolvedValueOnce(undefined)
    stubClipboard({ writeText })
    const c = useClipboard()
    const first = c.copy('first')
    await c.copy('second')
    expect(c.text.value).toBe('second')
    resolveFirst()
    await first
    expect(c.text.value).toBe('second')
    expect(c.copied.value).toBe(true)
  })

  it('read() 被拒時回傳 null、原因在 error', async () => {
    const denied = new Error('NotAllowedError')
    stubClipboard({ readText: vi.fn().mockRejectedValue(denied) })
    const c = useClipboard()
    expect(c.canRead).toBe(true)
    expect(await c.read()).toBeNull()
    expect(c.error.value).toBe(denied)
  })

  it('scope 結束時清掉計時器', async () => {
    vi.useFakeTimers()
    stubClipboard({ writeText: vi.fn().mockResolvedValue(undefined) })
    const scope = effectScope()
    const c = scope.run(() => useClipboard())!
    await c.copy('x')
    scope.stop()
    vi.advanceTimersByTime(5000)
    expect(c.copied.value).toBe(true)
  })
})
