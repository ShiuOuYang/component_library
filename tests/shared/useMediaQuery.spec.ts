import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import {
  useMediaQuery, useBreakpoints, usePrefersReducedMotion, evaluateWidthQuery, activeMediaQueryCount,
} from '@/components/library/shared/useMediaQuery'

/** 可控制寬度與偏好的 matchMedia 替身（一般函式：設定檔的 restoreMocks 不會清掉） */
let width = 1024
const prefs: Record<string, boolean> = {}
const lists = new Set<{ query: string; matches: boolean; listeners: Set<(e: { matches: boolean }) => void> }>()
let created = 0
function evaluate(q: string) {
  return evaluateWidthQuery(q, width) ?? !!prefs[q]
}
function installMatchMedia(legacy = false) {
  window.matchMedia = ((query: string) => {
    created++
    const listeners = new Set<(e: { matches: boolean }) => void>()
    const mql = { query, matches: evaluate(query), listeners }
    lists.add(mql)
    const api = legacy
      ? { addListener: (cb: never) => listeners.add(cb), removeListener: (cb: never) => listeners.delete(cb) }
      : {
        addEventListener: (_: string, cb: never) => listeners.add(cb),
        removeEventListener: (_: string, cb: never) => listeners.delete(cb),
      }
    return Object.assign(Object.create({ get matches() { return mql.matches } }), { media: query }, api)
  }) as unknown as typeof window.matchMedia
}
function setWidth(w: number) {
  width = w
  lists.forEach((l) => {
    const next = evaluate(l.query)
    if (next !== l.matches) {
      l.matches = next
      l.listeners.forEach((cb) => cb({ matches: next }))
    }
  })
}
function setPref(q: string, v: boolean) {
  prefs[q] = v
  setWidth(width)
}
function listenerCount() {
  let n = 0
  lists.forEach((l) => (n += l.listeners.size))
  return n
}

let scopes: ReturnType<typeof effectScope>[] = []
function inScope<T>(fn: () => T): T {
  const s = effectScope()
  scopes.push(s)
  return s.run(fn)!
}

beforeEach(() => {
  width = 1024
  created = 0
  lists.clear()
  Object.keys(prefs).forEach((k) => delete prefs[k])
  installMatchMedia()
})
afterEach(() => {
  scopes.forEach((s) => s.stop())
  scopes = []
})

describe('evaluateWidthQuery', () => {
  it('只認 min-width / max-width（px）與 and', () => {
    expect(evaluateWidthQuery('(min-width: 768px)', 800)).toBe(true)
    expect(evaluateWidthQuery('(max-width: 767.98px)', 768)).toBe(false)
    expect(evaluateWidthQuery('(min-width: 640px) and (max-width: 1023.98px)', 700)).toBe(true)
    expect(evaluateWidthQuery('(prefers-color-scheme: dark)', 700)).toBeUndefined()
    expect(evaluateWidthQuery('(min-width: 40em)', 700)).toBeUndefined()
  })
})

describe('useMediaQuery', () => {
  it('跟著變化；同一個 query 共用一個監聽，最後一個解除時移除', () => {
    const a = inScope(() => useMediaQuery('(min-width: 768px)'))
    const b = inScope(() => useMediaQuery('(min-width: 768px)'))
    expect(a.value).toBe(true)
    expect(created).toBe(1)
    expect(listenerCount()).toBe(1)
    setWidth(500)
    expect(a.value).toBe(false)
    expect(b.value).toBe(false)
    scopes[0].stop()
    expect(listenerCount()).toBe(1)
    scopes[1].stop()
    expect(listenerCount()).toBe(0)
    expect(activeMediaQueryCount()).toBe(0)
  })

  it('query 可以是 ref：換 query 重新訂閱、舊的解除', async () => {
    const q = ref('(min-width: 1280px)')
    const m = inScope(() => useMediaQuery(q))
    expect(m.value).toBe(false)
    q.value = '(min-width: 640px)'
    await nextTick()
    expect(m.value).toBe(true)
    expect(activeMediaQueryCount()).toBe(1)
  })

  it('偏好類 query；Safari 舊版 addListener 也能用', () => {
    installMatchMedia(true)
    const reduced = inScope(() => usePrefersReducedMotion())
    expect(reduced.value).toBe(false)
    setPref('(prefers-reduced-motion: reduce)', true)
    expect(reduced.value).toBe(true)
    scopes[0].stop()
    expect(listenerCount()).toBe(0)
  })

  it('沒有 matchMedia（SSR / 舊環境）：用 ssrValue 或依 ssrWidth 判斷', () => {
    const saved = window.matchMedia
    // @ts-expect-error 模擬沒有 matchMedia 的環境
    delete window.matchMedia
    try {
      expect(inScope(() => useMediaQuery('(min-width: 768px)')).value).toBe(false)
      expect(inScope(() => useMediaQuery('(prefers-color-scheme: dark)', { ssrValue: true })).value).toBe(true)
      expect(inScope(() => useMediaQuery('(min-width: 768px)', { ssrWidth: 1024 })).value).toBe(true)
      const bp = inScope(() => useBreakpoints(undefined, { ssrWidth: 390 }))
      expect(bp.current.value).toBe('')
      expect(bp.smaller('md').value).toBe(true)
    } finally {
      window.matchMedia = saved
    }
  })

  it('matchMedia 回傳 undefined 時不會壞', () => {
    window.matchMedia = (() => undefined) as unknown as typeof window.matchMedia
    expect(inScope(() => useMediaQuery('(min-width: 1px)', { ssrValue: true })).value).toBe(true)
  })
})

describe('useBreakpoints', () => {
  it('Tailwind 語意：current、捷徑、greater / smaller / between；剛好在斷點上不會兩邊都成立', () => {
    const bp = inScope(() => useBreakpoints())
    expect(bp.current.value).toBe('lg')
    expect(bp.lg.value).toBe(true)
    expect(bp.xl.value).toBe(false)
    const mobile = bp.smaller('md')
    const tablet = bp.between('md', 'lg')
    setWidth(768)
    expect(bp.current.value).toBe('md')
    expect(mobile.value).toBe(false)
    expect(tablet.value).toBe(true)
    setWidth(767)
    expect(mobile.value).toBe(true)
    expect(tablet.value).toBe(false)
    setWidth(390)
    expect(bp.current.value).toBe('')
    setWidth(1600)
    expect(bp.current.value).toBe('2xl')
    expect(Object.keys(bp)).toEqual(expect.arrayContaining(['sm', 'md', 'lg', 'xl', '2xl']))
  })

  it('自訂斷點（不照順序給也行）；同一個判斷重複取用同一個 computed；不存在的名稱丟錯', () => {
    const bp = inScope(() => useBreakpoints({ desktop: 1200, tablet: 700, phone: 0 }))
    setWidth(800)
    expect(bp.current.value).toBe('tablet')
    expect(bp.greater('tablet')).toBe(bp.greater('tablet'))
    expect(bp.phone.value).toBe(true)
    // @ts-expect-error 不存在的斷點
    expect(() => bp.greater('tv')).toThrow('unknown breakpoint "tv"')
  })
})
