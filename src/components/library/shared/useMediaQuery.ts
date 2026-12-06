/**
 * useMediaQuery / useBreakpoints — 在 script 裡判斷螢幕寬度與使用者偏好
 *
 * 樣式能用 Tailwind 的 `md:` 就用 `md:`；這裡是給「邏輯」用的：窄螢幕換成抽屜、表格改卡片、
 * 圖表少畫幾個刻度、使用者要求減少動態效果時不跑動畫。
 *
 * - 同一個 query 全站共用一個 MediaQueryList（引用計數），元件卸載時自動解除監聽
 * - query 可以是 ref / getter，換 query 會自動重新訂閱
 * - SSR / 沒有 matchMedia 的環境：回傳 ssrValue（預設 false）；給 ssrWidth 時依寬度判斷 min-width / max-width
 *
 * 用法：
 * ```ts
 * const reduced = usePrefersReducedMotion()
 * const bp = useBreakpoints()           // Tailwind 預設斷點
 * const isMobile = bp.smaller('md')     // < 768px
 * bp.current.value                      // '' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'
 * ```
 */
import { computed, getCurrentScope, onScopeDispose, readonly, ref, shallowRef, toValue, watch, type ComputedRef, type MaybeRefOrGetter, type Ref } from 'vue'

export interface UseMediaQueryOptions {
  /** SSR / 沒有 matchMedia 時的值（預設 false） */
  ssrValue?: boolean
  /** SSR 時假設的視窗寬度：給了就用它判斷 min-width / max-width 的 query */
  ssrWidth?: number
}

interface Entry {
  query: string
  matches: Ref<boolean>
  count: number
  stop: () => void
}

const cache = new Map<string, Entry>()

function hasMatchMedia(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
}

/** 依假設寬度判斷只含 min-width / max-width（px）的 query；判斷不了回傳 undefined */
export function evaluateWidthQuery(query: string, width: number): boolean | undefined {
  const parts = query.split(/\s+and\s+/i)
  let result = true
  for (const part of parts) {
    const m = /^\(\s*(min|max)-width\s*:\s*([\d.]+)px\s*\)$/i.exec(part.trim())
    if (!m) return undefined
    const px = Number(m[2])
    result &&= m[1].toLowerCase() === 'min' ? width >= px : width <= px
  }
  return result
}

function acquire(query: string): Entry | null {
  if (!hasMatchMedia()) return null
  let entry = cache.get(query)
  if (!entry) {
    // 某些環境（測試替身、舊 polyfill）matchMedia 會回傳 undefined
    const mql = window.matchMedia(query) as MediaQueryList | undefined
    if (!mql) return null
    const matches = ref(!!mql.matches)
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
      matches.value = !!e.matches
    }
    let stop: () => void
    if (typeof mql.addEventListener === 'function') {
      mql.addEventListener('change', onChange)
      stop = () => mql.removeEventListener('change', onChange)
    } else if (typeof mql.addListener === 'function') {
      // Safari < 14
      mql.addListener(onChange)
      stop = () => mql.removeListener(onChange)
    } else {
      stop = () => {}
    }
    entry = { query, matches, count: 0, stop }
    cache.set(query, entry)
  }
  entry.count++
  return entry
}

function release(entry: Entry | null): void {
  if (!entry) return
  entry.count--
  if (entry.count <= 0) {
    entry.stop()
    cache.delete(entry.query)
  }
}

/** 目前有幾個 query 在監聽（測試用） */
export function activeMediaQueryCount(): number {
  return cache.size
}

/** 媒體查詢是否成立；query 可以是字串、ref 或 getter */
export function useMediaQuery(query: MaybeRefOrGetter<string>, options: UseMediaQueryOptions = {}): Readonly<Ref<boolean>> {
  const fallback = (q: string) =>
    (options.ssrWidth !== undefined ? evaluateWidthQuery(q, options.ssrWidth) : undefined) ?? options.ssrValue ?? false

  const entry = shallowRef<Entry | null>(null)
  const stop = watch(
    () => toValue(query),
    (q, _old, onCleanup) => {
      const e = acquire(q)
      entry.value = e
      onCleanup(() => release(e))
    },
    { immediate: true, flush: 'sync' },
  )
  if (getCurrentScope()) onScopeDispose(stop)

  return readonly(computed(() => (entry.value ? entry.value.matches.value : fallback(toValue(query)))))
}

/** 使用者在系統設定「減少動態效果」 */
export function usePrefersReducedMotion(options?: UseMediaQueryOptions): Readonly<Ref<boolean>> {
  return useMediaQuery('(prefers-reduced-motion: reduce)', options)
}

/** 作業系統偏好深色（不是組件庫目前的主題；主題請用 useDarkMode） */
export function usePrefersDark(options?: UseMediaQueryOptions): Readonly<Ref<boolean>> {
  return useMediaQuery('(prefers-color-scheme: dark)', options)
}

/** Tailwind 預設斷點（px，min-width） */
export const TAILWIND_BREAKPOINTS = { sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 } as const

export type BreakpointMap = Record<string, number>

export type UseBreakpointsReturn<K extends string> = {
  /** 寬度 ≥ 這個斷點（同 Tailwind 的 `md:`） */
  greater: (name: K) => ComputedRef<boolean>
  /** 寬度 < 這個斷點 */
  smaller: (name: K) => ComputedRef<boolean>
  /** a ≤ 寬度 < b */
  between: (a: K, b: K) => ComputedRef<boolean>
  /** 目前成立的最大斷點名稱；比最小的還窄時是 '' */
  current: ComputedRef<K | ''>
} & { readonly [P in K]: ComputedRef<boolean> }

/**
 * 依斷點表回傳一組響應式判斷；語意與 Tailwind 一致：`md` 代表寬度 ≥ 768px。
 * smaller 用 max-width: (斷點 - 0.02)px，避免剛好在斷點上時兩邊都成立。
 */
export function useBreakpoints<K extends string = keyof typeof TAILWIND_BREAKPOINTS>(
  breakpoints: Record<K, number> = TAILWIND_BREAKPOINTS as unknown as Record<K, number>,
  options: UseMediaQueryOptions = {},
): UseBreakpointsReturn<K> {
  const px = (name: K): number => {
    const v = breakpoints[name]
    if (typeof v !== 'number') throw new Error(`[useBreakpoints] unknown breakpoint "${name}"`)
    return v
  }
  const memo = new Map<string, ComputedRef<boolean>>()
  const query = (q: string): ComputedRef<boolean> => {
    let c = memo.get(q)
    if (!c) {
      const r = useMediaQuery(q, options)
      c = computed(() => r.value)
      memo.set(q, c)
    }
    return c
  }
  const greater = (name: K) => query(`(min-width: ${px(name)}px)`)
  const smaller = (name: K) => query(`(max-width: ${px(name) - 0.02}px)`)
  const between = (a: K, b: K) => query(`(min-width: ${px(a)}px) and (max-width: ${px(b) - 0.02}px)`)

  const ordered = (Object.keys(breakpoints) as K[]).sort((a, b) => px(a) - px(b))
  const flags = ordered.map((name) => [name, greater(name)] as const)
  const current = computed<K | ''>(() => {
    let found: K | '' = ''
    for (const [name, on] of flags) if (on.value) found = name
    return found
  })

  const api = { greater, smaller, between, current } as UseBreakpointsReturn<K>
  for (const [name, on] of flags) Object.defineProperty(api, name, { value: on, enumerable: true })
  return api
}
