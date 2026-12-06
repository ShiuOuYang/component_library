/**
 * useUrlState — 把篩選 / 分頁 / 排序同步到網址
 *
 * 清單頁的條件放在網址上，重新整理不會不見、可以把連結貼給同事、上一頁回得去。
 * ```ts
 * const { state, reset } = useUrlState({ q: '', page: 1, abnormal: false, line: urlField.array() }, { debounce: 300 })
 * // state.page = 2  →  ?page=2；按上一頁 → state.page 回到 1
 * const page = useUrlParam('page', 1) // 只要一個參數時
 * ```
 * - 型別由預設值推斷（字串 / 數字 / 布林）；陣列、日期、自訂格式用 urlField 指定
 * - 等於預設值的參數不寫進網址（網址保持乾淨），其他人加的參數原樣保留
 * - 有 vue-router 時用 router.replace / push，沒有時用 history.replaceState / pushState，並監聽上一頁 / 下一頁
 * - 同一個 tick 裡多個 useUrlState 的變更合併成一次寫入（router 是非同步的，分開寫會互相蓋掉）
 * - `prefix`：同一頁有兩張清單時用來分開參數（`wo.page`、`ng.page`）
 */
import { computed, getCurrentInstance, getCurrentScope, onScopeDispose, reactive, toRaw, watch, type ComputedRef, type WritableComputedRef } from 'vue'
import type { LocationQuery, LocationQueryRaw, RouteLocationNormalizedLoaded, Router } from 'vue-router'
import { useOptionalRouter } from './useOptionalRouter'

/** 一個網址參數怎麼讀寫；raw 是同名參數的所有值（?line=A&line=B → ['A', 'B']） */
export interface UrlField<T> {
  parse: (raw: string[]) => T | undefined
  stringify: (value: T) => string[]
  default: T
}

type FieldSpec<T> = T | UrlField<T>
type Unwrap<F> = F extends UrlField<infer T> ? T : F extends number ? number : F extends string ? string : F extends boolean ? boolean : F
export type UrlStateValues<D> = { [K in keyof D]: Unwrap<D[K]> }

function isField(v: unknown): v is UrlField<unknown> {
  return !!v && typeof v === 'object' && typeof (v as UrlField<unknown>).parse === 'function' && typeof (v as UrlField<unknown>).stringify === 'function'
}

function first(raw: string[]): string | undefined {
  return raw.length ? raw[0] : undefined
}

/** 內建欄位型別 */
export const urlField = {
  string(def = ''): UrlField<string> {
    return { default: def, parse: (raw) => first(raw), stringify: (v) => [v] }
  },
  number(def = 0): UrlField<number> {
    return {
      default: def,
      parse: (raw) => {
        const s = first(raw)
        if (s === undefined || s.trim() === '') return undefined
        const n = Number(s)
        return Number.isFinite(n) ? n : undefined
      },
      stringify: (v) => [String(v)],
    }
  },
  boolean(def = false): UrlField<boolean> {
    return {
      default: def,
      parse: (raw) => {
        const s = first(raw)?.toLowerCase()
        if (s === 'true' || s === '1') return true
        if (s === 'false' || s === '0') return false
        return undefined
      },
      stringify: (v) => [v ? 'true' : 'false'],
    }
  },
  /** 可以是空的字串（null 表示沒給） */
  nullableString(def: string | null = null): UrlField<string | null> {
    return { default: def, parse: (raw) => first(raw) ?? null, stringify: (v) => (v === null ? [] : [v]) }
  },
  /** 陣列：預設是字串陣列；給 item 可以是數字等 */
  array<T = string>(item?: UrlField<T>, def: T[] = []): UrlField<T[]> {
    const it = item ?? (urlField.string() as unknown as UrlField<T>)
    return {
      default: def,
      parse: (raw) => raw.map((r) => it.parse([r])).filter((v): v is T => v !== undefined),
      stringify: (v) => v.flatMap((x) => it.stringify(x)),
    }
  },
  /** 日期（YYYY-MM-DD，本地時間） */
  date(def: Date | null = null): UrlField<Date | null> {
    const pad = (n: number) => String(n).padStart(2, '0')
    return {
      default: def,
      parse: (raw) => {
        const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(first(raw) ?? '')
        if (!m) return undefined
        const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
        return d.getMonth() === Number(m[2]) - 1 ? d : undefined
      },
      stringify: (v) => (v ? [`${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`] : []),
    }
  },
}

/** 由預設值推斷欄位型別 */
function toField(spec: unknown): UrlField<unknown> {
  if (isField(spec)) return spec
  if (typeof spec === 'number') return urlField.number(spec) as UrlField<unknown>
  if (typeof spec === 'boolean') return urlField.boolean(spec) as UrlField<unknown>
  if (spec === null) return urlField.nullableString(null) as UrlField<unknown>
  if (Array.isArray(spec)) {
    const numeric = spec.length > 0 && spec.every((x) => typeof x === 'number')
    return urlField.array(numeric ? (urlField.number() as UrlField<unknown>) : undefined, spec) as UrlField<unknown>
  }
  return urlField.string(String(spec ?? '')) as UrlField<unknown>
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i])
}

// ---------------- 讀寫網址 ----------------

type Patch = Map<string, string[] | null>

function normalizeQuery(q: LocationQuery): Record<string, string[]> {
  const out: Record<string, string[]> = {}
  for (const [k, v] of Object.entries(q)) {
    const list = Array.isArray(v) ? v : [v]
    out[k] = list.filter((x): x is string => typeof x === 'string')
  }
  return out
}

function readHistoryQuery(): Record<string, string[]> {
  if (typeof window === 'undefined') return {}
  const out: Record<string, string[]> = {}
  const params = new URLSearchParams(window.location.search)
  for (const key of new Set(params.keys())) out[key] = params.getAll(key)
  return out
}

interface PendingWrite {
  patch: Patch
  push: boolean
}
/** 每個 router（或 history 模式）各自一份待寫入的變更，微任務時合併寫出 */
const pendingByTarget = new Map<Router | 'history', PendingWrite>()

function queueWrite(target: Router | 'history', patch: Patch, push: boolean): void {
  let entry = pendingByTarget.get(target)
  if (!entry) {
    entry = { patch: new Map(), push: false }
    pendingByTarget.set(target, entry)
    queueMicrotask(() => flush(target))
  }
  for (const [k, v] of patch) entry.patch.set(k, v)
  entry.push = entry.push || push
}

function flush(target: Router | 'history'): void {
  const entry = pendingByTarget.get(target)
  pendingByTarget.delete(target)
  if (!entry || !entry.patch.size) return
  if (target === 'history') {
    if (typeof window === 'undefined') return
    const url = new URL(window.location.href)
    for (const [k, v] of entry.patch) {
      url.searchParams.delete(k)
      v?.forEach((x) => url.searchParams.append(k, x))
    }
    if (url.href === window.location.href) return
    if (entry.push) window.history.pushState(null, '', url.href)
    else window.history.replaceState(window.history.state, '', url.href)
    return
  }
  const cur = target.currentRoute.value
  const before = normalizeQuery(cur.query)
  const query: LocationQueryRaw = { ...cur.query }
  let changed = false
  for (const [k, v] of entry.patch) {
    const old = before[k]
    if (v === null || !v.length) {
      if (k in query) {
        delete query[k]
        changed = true
      }
    } else {
      query[k] = v.length === 1 ? v[0] : v
      if (!old || !sameList(old, v)) changed = true
    }
  }
  if (!changed) return
  const loc = { path: cur.path, query, hash: cur.hash }
  void (entry.push ? target.push(loc) : target.replace(loc))
}

// ---------------- 公開 API ----------------

export interface UseUrlStateOptions {
  /** 變更寫進網址的方式：replace（預設，不產生上一頁紀錄）或 push */
  history?: 'replace' | 'push'
  /** 狀態變動後延遲多久才寫進網址（打字搜尋用），預設 0 */
  debounce?: number
  /** 參數名稱前綴（同一頁有多組狀態時） */
  prefix?: string
  /** 在元件外（例如 Pinia store）使用時直接給 router；元件內會自動取得 */
  router?: Router | null
}

export interface UseUrlStateReturn<V> {
  /** 狀態（reactive）；改它就會寫進網址 */
  state: V
  /** 全部回到預設值 */
  reset: () => void
  /** 目前狀態對應的網址參數（不含等於預設值的） */
  query: ComputedRef<Record<string, string[]>>
}

export function useUrlState<D extends Record<string, unknown>>(defaults: D, options: UseUrlStateOptions = {}): UseUrlStateReturn<UrlStateValues<D>> {
  const injected = getCurrentInstance() ? useOptionalRouter() : { router: null, route: null }
  const router = options.router ?? injected.router
  /** 目前路由（給了 options.router 時從它讀，保持反應性） */
  const currentRoute = (): RouteLocationNormalizedLoaded | null => (options.router ? options.router.currentRoute.value : injected.route)
  const route = currentRoute()
  const prefix = options.prefix ?? ''
  const keys = Object.keys(defaults) as (keyof D & string)[]
  const fields = Object.fromEntries(keys.map((k) => [k, toField((defaults as Record<string, FieldSpec<unknown>>)[k])])) as Record<string, UrlField<unknown>>
  const param = (k: string) => `${prefix}${k}`
  const cloneDefault = (k: string) => {
    const d = fields[k].default
    if (Array.isArray(d)) return [...d]
    if (d instanceof Date) return new Date(d.getTime())
    return d
  }

  function readUrl(): Record<string, string[]> {
    const r = currentRoute()
    return r ? normalizeQuery(r.query) : readHistoryQuery()
  }
  function valueFrom(urlQuery: Record<string, string[]>, k: string): unknown {
    const raw = urlQuery[param(k)]
    if (!raw || !raw.length) return cloneDefault(k)
    const v = fields[k].parse(raw)
    return v === undefined ? cloneDefault(k) : v
  }

  const initial = readUrl()
  const state = reactive(Object.fromEntries(keys.map((k) => [k, valueFrom(initial, k)]))) as UrlStateValues<D>

  const serialize = (k: string, v: unknown): string[] => fields[k].stringify(v)
  const isDefault = (k: string, v: unknown) => sameList(serialize(k, v), serialize(k, fields[k].default))

  const query = computed(() => {
    const out: Record<string, string[]> = {}
    for (const k of keys) {
      const v = (state as Record<string, unknown>)[k]
      if (!isDefault(k, v)) out[param(k)] = serialize(k, v)
    }
    return out
  })

  /** 網址 → 狀態（上一頁 / 下一頁、別人改了網址） */
  function applyUrl(urlQuery: Record<string, string[]>): void {
    for (const k of keys) {
      const next = valueFrom(urlQuery, k)
      const cur = (state as Record<string, unknown>)[k]
      if (!sameList(serialize(k, next), serialize(k, cur))) (state as Record<string, unknown>)[k] = next
    }
  }

  /** 狀態 → 網址 */
  function writeUrl(): void {
    const urlQuery = readUrl()
    const patch: Patch = new Map()
    for (const k of keys) {
      const v = toRaw((state as Record<string, unknown>)[k])
      const want = isDefault(k, v) ? [] : serialize(k, v)
      const have = urlQuery[param(k)] ?? []
      if (!sameList(want, have)) patch.set(param(k), want.length ? want : null)
    }
    if (patch.size) queueWrite(router ?? 'history', patch, options.history === 'push')
  }

  let timer: ReturnType<typeof setTimeout> | null = null
  watch(
    () => JSON.stringify(keys.map((k) => serialize(k, (state as Record<string, unknown>)[k]))),
    () => {
      if (timer) clearTimeout(timer)
      const wait = options.debounce ?? 0
      if (wait > 0) {
        timer = setTimeout(() => {
          timer = null
          writeUrl()
        }, wait)
      } else writeUrl()
    },
  )

  let stopUrl: (() => void) | null = null
  if (route) {
    stopUrl = watch(
      () => currentRoute()?.query ?? {},
      (q) => {
        // 自己還沒寫出去的變更優先（debounce 中不要被舊網址拉回來）
        if (timer) return
        applyUrl(normalizeQuery(q))
      },
    )
  } else if (typeof window !== 'undefined') {
    const onPop = () => {
      if (timer) {
        clearTimeout(timer)
        timer = null
      }
      applyUrl(readHistoryQuery())
    }
    window.addEventListener('popstate', onPop)
    stopUrl = () => window.removeEventListener('popstate', onPop)
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      if (timer) clearTimeout(timer)
      stopUrl?.()
    })
  }

  function reset(): void {
    for (const k of keys) (state as Record<string, unknown>)[k] = cloneDefault(k)
  }

  return { state, reset, query }
}

/** 只需要一個參數時：回傳可寫的 ref */
export function useUrlParam<T>(name: string, defaultValue: FieldSpec<T>, options: UseUrlStateOptions = {}): WritableComputedRef<Unwrap<FieldSpec<T>>> {
  const { state } = useUrlState({ [name]: defaultValue } as Record<string, unknown>, options)
  return computed({
    get: () => (state as Record<string, unknown>)[name] as Unwrap<FieldSpec<T>>,
    set: (v) => {
      ;(state as Record<string, unknown>)[name] = v
    },
  })
}

export default useUrlState
