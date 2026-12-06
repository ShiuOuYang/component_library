import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { usePrint, pageCss, pageNumberContent } from '@/components/library/shared/usePrint'
import { useDarkMode } from '@/components/library/shared/useDarkMode'

/** 模擬會擋住的 print()：呼叫時記下當下的 DOM 狀態，再觸發 afterprint */
let printSpy: ReturnType<typeof vi.spyOn> | undefined
function mockPrint(inspect: () => void = () => {}) {
  return (printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
    inspect()
    window.dispatchEvent(new Event('afterprint'))
  }))
}

// 設定檔有 restoreMocks：setup 的 vi.fn matchMedia 在測試裡會被清成回傳 undefined，這裡換成一般函式
window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addEventListener: () => {},
  removeEventListener: () => {},
  addListener: () => {},
  removeListener: () => {},
  dispatchEvent: () => false,
})) as typeof window.matchMedia

beforeEach(() => {
  document.body.innerHTML = `
    <aside id="side">menu</aside>
    <main id="main"><div id="wrap"><h1 id="title">t</h1><section id="report">report</section><footer id="foot">f</footer></div></main>
    <div id="toast">toast</div>`
})
afterEach(() => {
  useDarkMode().setMode('light')
  // 只還原 window.print 的 spy（restoreAllMocks 會把 setup 的 matchMedia mock 一起清掉）
  printSpy?.mockRestore()
})

describe('usePrint', () => {
  it('只印目標：路徑以外的兄弟藏起來，印完全部還原', async () => {
    let snap: Record<string, string[]> = {}
    const spy = mockPrint(() => {
      const ids = (attr: string) => Array.from(document.querySelectorAll(`[${attr}]`)).map((e) => e.id || e.tagName.toLowerCase())
      snap = { target: ids('data-chpt-print-target'), path: ids('data-chpt-print-path'), hide: ids('data-chpt-print-hide') }
      expect(document.querySelector('style[data-chpt-print]')!.textContent).toContain('@media print')
    })
    const { print, printing } = usePrint()
    const p = print('#report')
    expect(printing.value).toBe(true)
    expect(await p).toBe(true)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(snap.target).toEqual(['report'])
    expect(snap.path).toEqual(['body', 'main', 'wrap'])
    expect(snap.hide).toEqual(expect.arrayContaining(['side', 'toast', 'title', 'foot', 'head']))
    expect(snap.hide).not.toContain('report')
    expect(document.querySelectorAll('[data-chpt-print-hide],[data-chpt-print-path],[data-chpt-print-target]')).toHaveLength(0)
    expect(document.querySelector('style[data-chpt-print]')).toBeNull()
    expect(printing.value).toBe(false)
  })

  it('列印期間新加進路徑的兄弟元素也藏起來（版面依紙張寬度多 render 的元素）', async () => {
    printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    const { print } = usePrint()
    const p = print('#report')
    await new Promise((r) => setTimeout(r, 50))
    const late = document.createElement('header')
    document.getElementById('main')!.prepend(late)
    const lateBody = document.createElement('div')
    document.body.append(lateBody)
    await new Promise((r) => setTimeout(r, 0))
    expect(late.hasAttribute('data-chpt-print-hide')).toBe(true)
    expect(lateBody.hasAttribute('data-chpt-print-hide')).toBe(true)
    window.dispatchEvent(new Event('afterprint'))
    await p
    expect(late.hasAttribute('data-chpt-print-hide')).toBe(false)
  })

  it('目標可以是 ref；找不到目標就不印', async () => {
    const spy = mockPrint()
    const el = ref<HTMLElement | null>(document.getElementById('report'))
    expect(await usePrint().print(el)).toBe(true)
    expect(await usePrint().print('#nope')).toBe(false)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('不給目標印整頁：不藏東西，但套用 @page', async () => {
    let css = ''
    mockPrint(() => {
      css = document.querySelector('style[data-chpt-print]')!.textContent!
      expect(document.querySelector('[data-chpt-print-hide]')).toBeNull()
    })
    await usePrint({ size: 'A4', orientation: 'landscape', margin: '10mm' }).print()
    expect(css).toContain('@page { size: A4 landscape; margin: 10mm; }')
  })

  it('深色模式列印期間切回淺色、不寫入偏好；標題暫換', async () => {
    const dark = useDarkMode()
    dark.setMode('dark')
    document.title = 'App'
    let during = { dark: true, cls: '', title: '' }
    mockPrint(() => {
      during = { dark: dark.isDark.value, cls: document.documentElement.className, title: document.title }
    })
    await usePrint().print('#report', { title: '日報-1206' })
    expect(during.dark).toBe(false)
    expect(during.cls).not.toContain('dark')
    expect(during.title).toBe('日報-1206')
    expect(dark.isDark.value).toBe(true)
    expect(dark.mode.value).toBe('dark')
    expect(localStorage.getItem('chpt-theme')).toBe('dark')
    expect(document.title).toBe('App')
  })

  it('lightTheme=false 保持深色', async () => {
    const dark = useDarkMode()
    dark.setMode('dark')
    let during = true
    mockPrint(() => (during = dark.isDark.value))
    await usePrint({ lightTheme: false }).print('#report')
    expect(during).toBe(true)
  })

  it('beforePrint 回傳 false 取消（不呼叫 afterPrint）；列印中重複呼叫被忽略', async () => {
    const spy = mockPrint()
    const after = vi.fn()
    expect(await usePrint({ beforePrint: async () => false, afterPrint: after }).print('#report')).toBe(false)
    expect(spy).not.toHaveBeenCalled()
    expect(after).not.toHaveBeenCalled()

    const api = usePrint({ afterPrint: after })
    const first = api.print('#report')
    expect(await api.print('#report')).toBe(false)
    await first
    expect(after).toHaveBeenCalledTimes(1)
  })

  it('print() 不會擋住的瀏覽器：等 afterprint 才還原', async () => {
    printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})
    const { print, printing } = usePrint()
    let resolved = false
    const p = print('#report').then(() => (resolved = true))
    for (let i = 0; i < 10; i++) await new Promise((r) => setTimeout(r, 5))
    expect(resolved).toBe(false)
    expect(printing.value).toBe(true)
    expect(document.querySelector('[data-chpt-print-target]')).not.toBeNull()
    window.dispatchEvent(new Event('afterprint'))
    await p
    expect(document.querySelector('[data-chpt-print-target]')).toBeNull()
  })

  it('pageCss / 頁碼：依語系組 CSS 計數器、跳脫引號', () => {
    expect(pageNumberContent((p, n) => `第 ${p} 頁，共 ${n} 頁`)).toBe('"第 " counter(page) " 頁，共 " counter(pages) " 頁"')
    expect(pageNumberContent((p, n) => `Page ${p} of ${n}`)).toBe('"Page " counter(page) " of " counter(pages)')
    expect(pageNumberContent((p) => `"${p}"`)).toBe('"\\"" counter(page) "\\""')
    const css = pageCss({ pageNumbers: true, printBackground: false }, (p, n) => `${p}/${n}`)
    expect(css).toBe('@page { @bottom-right { content: counter(page) "/" counter(pages); font-size: 9pt; color: #555; } }')
    expect(pageCss({}, undefined, true)).toContain('[data-chpt-print-target] *')
  })
})
