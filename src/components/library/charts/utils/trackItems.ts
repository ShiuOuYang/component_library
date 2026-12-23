/**
 * 資料定時更新後，原本第幾筆現在是第幾筆。
 *
 * 很多圖的選取、縮放範圍記的是「第幾筆」。看板每次抓回來的資料往前推一筆（只留最近 50 筆）
 * 或重新排過之後，同一個數字指的就是別筆了。這裡依序認：
 *
 * 1. 同一個物件（在原本的陣列上增減、重排）
 * 2. 名稱、編號或時間相同，而且不重複
 * 3. 整段往前推了幾筆：舊資料的結尾就是新資料的開頭（一直往後加、只留最近幾筆都是這種）
 * 4. 內容一樣的；有好幾個時取離原本位置最近的
 * 5. 只有名稱一樣的（同名的不只一個）；沒有名稱的看 stay
 */

export interface ItemIdentity<T> {
  /** 這一筆的名稱、編號或時間；沒有時回傳 null */
  id: (item: T) => unknown
  /** 其他看得出是同一筆的內容；同名或沒有名稱時用來分辨 */
  mark: (item: T) => unknown
  /** 沒有名稱、內容也找不到時留在同一個位置（依序排的數值：最後一點還在變動，位置就是它的身分） */
  stay?: boolean
}

/** 把舊的索引換成新的；已經不在的是 null */
export type ItemMover = (indices: readonly number[]) => (number | null)[]

/** 兩邊加起來超過這麼多筆時不比對整段（要逐筆整理內容），直接從原本的位置找起 */
const WHOLE_LIMIT = 20_000

const isBlank = (v: unknown): boolean => v === null || v === undefined || v === ''
const text = (v: unknown): string => (isBlank(v) ? '' : v instanceof Date ? String(v.getTime()) : String(v))

/** 一列資料的內容：只看直接寫在上面的值，巢狀的物件略過 */
export function rowMark(row: unknown): string {
  if (typeof row !== 'object' || row === null || row instanceof Date) return text(row)
  return Object.entries(row)
    .map(([k, v]) => `${k}:${typeof v === 'object' && !(v instanceof Date) ? '' : text(v)}`)
    .join('\t')
}

/** now 的開頭與 old 的結尾最長重疊幾筆（KMP） */
function overlap(old: readonly string[], now: readonly string[]): number {
  if (!now.length) return 0
  const fail = [0]
  for (let i = 1, k = 0; i < now.length; i++) {
    while (k && now[i] !== now[k]) k = fail[k - 1]
    if (now[i] === now[k]) k++
    fail[i] = k
  }
  let k = 0
  for (const x of old) {
    if (k === now.length) k = fail[k - 1]
    while (k && x !== now[k]) k = fail[k - 1]
    if (x === now[k]) k++
  }
  return k
}

/** 每個值出現在哪幾個位置 */
function positions<K>(keys: readonly K[]): Map<K, number[]> {
  const map = new Map<K, number[]>()
  keys.forEach((k, i) => {
    const list = map.get(k)
    if (list) list.push(i)
    else map.set(k, [i])
  })
  return map
}

/** ✅ 用到時才算，算過就留著 */
function lazy<V>(make: () => V): () => V {
  let made: { v: V } | null = null
  return () => (made ??= { v: make() }).v
}

export function trackItems<T>(before: readonly T[], after: readonly T[], identity: ItemIdentity<T>): ItemMover {
  const idOf = (item: T) => text(identity.id(item))
  const full = (item: T) => `${idOf(item)}\n${text(identity.mark(item))}`
  const objects = lazy(() => positions<T>(after.some((item) => typeof item !== 'object' || item === null) ? [] : after))
  /** 還是原本那個物件的：已經知道是哪一筆，不能再拿去認別筆 */
  const kept = lazy(() => new Set(objects().size ? before.flatMap((item) => objects().get(item) ?? []) : []))
  const oldIds = lazy(() => positions(before.map(idOf)))
  const newIds = lazy(() => positions(after.map(idOf)))
  const newContents = lazy(() => after.map(full))
  const contentAt = lazy(() => positions(newContents()))
  /** 整段往前推了幾筆；不是這種更新時是 null */
  const shift = lazy(() => {
    if (before.length + after.length > WHOLE_LIMIT) return null
    const shared = overlap(before.map(full), newContents())
    // 只重疊一兩筆可能只是剛好：要有一半以上才算同一段資料
    return shared > 0 && shared * 2 >= Math.min(before.length, after.length) ? before.length - shared : null
  })

  return (indices) => {
    const done = new Map<number, number | null>()
    const used = new Set<number>()
    /** 離原本位置最近、還沒被別筆認走的 */
    const nearest = (list: readonly number[] | undefined, i: number, taken: ReadonlySet<number> = used): number | null => {
      let best: number | null = null
      for (const j of list ?? []) if (!used.has(j) && !taken.has(j) && (best === null || Math.abs(j - i) < Math.abs(best - i))) best = j
      return best
    }
    const find = (i: number): number | null => {
      const item = before[i]
      const same = nearest(objects().get(item), i)
      if (same !== null) return same
      const id = idOf(item)
      if (id && oldIds().get(id)?.length === 1) {
        const at = newIds().get(id) ?? []
        if (at.length < 2) return at[0] ?? null
      }
      const moved = shift()
      if (moved !== null) return i >= moved ? i - moved : null
      const content = full(item)
      if (i < after.length && !used.has(i) && !kept().has(i) && full(after[i]) === content) return i
      return nearest(contentAt().get(content), i, kept()) ?? (id ? nearest(newIds().get(id), i, kept()) : identity.stay && i < after.length ? i : null)
    }
    return indices.map((i) => {
      const known = done.get(i)
      if (known !== undefined) return known
      // 本來就不在資料裡（資料還沒到就先給了選取）：不動它
      const j = i < 0 || i >= before.length ? i : find(i)
      if (j !== null) used.add(j)
      done.set(i, j)
      return j
    })
  }
}

/** 記住的是那一筆本身（不是第幾筆）時：它在新的資料裡是第幾筆，不在了是 -1 */
export function findItem<T>(item: T, list: readonly T[], identity: ItemIdentity<T>): number {
  const at = list.indexOf(item)
  return at >= 0 ? at : (trackItems([item], list, identity)([0])[0] ?? -1)
}

/**
 * 連續選取的一段（依序是第幾筆）：更新後從第幾筆到第幾筆
 *
 * 中間多了新的一起算進來，一端不見了就縮到還在的。全部不在了，或重新排過、中間夾了原本沒選的，
 * 就不是同一段了，回傳 null。round：頭尾相連的圖，可以從最後一筆接到第一筆。
 */
export function moveSpan(move: ItemMover, members: readonly number[], before: number, after: number, round = false): [number, number] | null {
  const now = move(Array.from({ length: before }, (_, i) => i))
  const kept = members.map((i) => now[i]).filter((j) => j !== null)
  if (!kept.length) return null
  const chosen = new Set(members)
  const others = new Set(now.filter((j, i) => j !== null && !chosen.has(i)))
  const sorted = [...kept].sort((a, b) => a - b)
  // 頭尾相連時每一個都可能是起點；先試原本的起點，全選時才不會換一個寫法
  for (const from of round ? [kept[0], ...sorted] : [sorted[0]]) {
    const to = sorted[(sorted.indexOf(from) + sorted.length - 1) % sorted.length]
    let i = from
    while (i !== to && !others.has(i)) i = (i + 1) % after
    if (i === to) return [from, to]
  }
  return null
}

/** 用名稱當每一個的 key：同名的後面加上它是第幾個 */
export function uniqueKeys(names: readonly unknown[]): string[] {
  const seen = new Map<string, number>()
  return names.map((name) => {
    const key = text(name)
    const n = seen.get(key) ?? 0
    seen.set(key, n + 1)
    return n ? `${key}\n${n}` : key
  })
}
