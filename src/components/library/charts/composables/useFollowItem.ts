import { computed, getCurrentInstance, toRaw, watch, type Ref } from 'vue'
import { trackItems, type ItemIdentity, type ItemMover } from '../utils/trackItems'

/** 記著的位置；同時有好幾組時可以帶上組名（['A', 3]） */
type Position = number | string

const toList = <T extends Position>(v: T | readonly T[] | null): readonly T[] => (v === null ? [] : typeof v === 'object' ? v : [v])
const sameList = (a: readonly unknown[], b: readonly unknown[]): boolean => a.length === b.length && a.every((v, i) => Object.is(v, b[i]))

/**
 * 外面有沒有要收新的值（v-model 或 @update:xxx）
 *
 * 只給位置（:selected="最後一筆"）時照它給的，圖不自己移走。圖包在別的元件裡、由外層負責
 * 跟著走（ChptKpiCard 的趨勢線）時，外層監聽的函式標上 owner，也照外層給的位置。
 */
export function useListening(name: string): () => boolean {
  const instance = getCurrentInstance()
  return () => {
    const listener = instance?.vnode.props?.[`onUpdate:${name}`]
    return !!listener && !listener.owner
  }
}

/** v-model 綁的那個 prop：名稱（例如 selected）與外面給的值 */
export interface FollowModel {
  name: string
  given: () => Position | readonly Position[] | null
}

export interface UseItemMovesOptions<T> extends ItemIdentity<T> {
  /** 每一筆，位置就是索引 */
  items: () => readonly T[]
  /** 目前記著的位置；空的就是沒有東西要跟著走 */
  current: () => readonly Position[]
  /** 外面也能給值時；只在圖裡用的（滑過的點）不用 */
  model?: FollowModel
  /** 只是滑過的：資料一清空就放掉。選取的不會，等資料填回來 */
  brief?: boolean
  /** 資料更新了：move 把舊的索引換成新的；before、after 是更新前後的資料 */
  moved: (move: ItemMover, before: readonly T[], after: readonly T[]) => void
}

/**
 * 用「第幾筆」記住的東西（選取、縮放範圍、滑過的點），資料定時更新時算出它現在是第幾筆
 *
 * - 外面同時給了新的值：以外面的為準
 * - 外面只給位置、沒有要收新的值（見 useListening）：照它給的位置，不自己移走
 * - 重新載入常常先清空再填回來：清空的那一下不算，填回來時和清空前的比（brief 的除外）
 */
export function useItemMoves<T>(options: UseItemMovesOptions<T>): void {
  const { model } = options
  const listening = model && useListening(model.name)
  const given = () => toList(model?.given() ?? null)
  // ✅ 沒有東西要跟著走時不必留一份舊資料；只是換了一筆時也不用重做
  const tracking = computed(() => options.current().length > 0)
  const items = computed(() => (tracking.value ? options.items().map((item) => toRaw(item)) : null))
  /** 上一份有內容的資料 */
  let before = items.value
  watch([items, given], ([now, value], [, was]) => {
    if (!now || !before?.length || !sameList(value, was)) {
      before = now
      return
    }
    if (now === before || (!now.length && !options.brief)) return
    const old = before
    before = now
    const fixed = listening && !listening() && sameList(options.current(), value)
    if (!fixed) options.moved(trackItems(old, now, options), old, now)
  })
}

export interface UseFollowItemOptions<T, S> extends ItemIdentity<T> {
  items: () => readonly T[]
  /** 記著的索引：單選為 number | null，複選為 number[] */
  state: Ref<S>
  model?: FollowModel
  /** 只是滑過的：資料一清空就放掉 */
  brief?: boolean
  /** 換了位置，或已經不在（單選為 null，複選從清單拿掉） */
  moved?: (value: S) => void
}

/** 選取記的是 key、沒給 key 時用位置代替的圖：沒給 key 的跟著名稱相同的那一項走；自己有 key 的不用動 */
export function useFollowKeys<T extends { key?: string | number; label: string }>(options: {
  items: () => readonly T[]
  selected: Ref<ReadonlySet<string>>
  model: { name: string; given: () => readonly string[] }
  moved: (keys: string[]) => void
}): void {
  const { items, selected, model, moved } = options
  useItemMoves<T>({
    items,
    id: (item) => item.key ?? item.label,
    mark: () => null,
    current: () => [...selected.value],
    model,
    moved: (move, before) => {
      const keys = [...selected.value]
      const next = keys.flatMap((key) => {
        const i = before.findIndex((item, k) => (item.key ?? null) === null && String(k) === key)
        const now = i < 0 ? key : move([i])[0]
        return now === null ? [] : [String(now)]
      })
      if (sameList(next, keys)) return
      selected.value = new Set(next)
      moved(next)
    },
  })
}

/** 選取（或滑過）的那一筆：資料定時更新時跟著同一筆走，不在了就取消 */
export function useFollowItem<T, S extends number | null | number[]>(options: UseFollowItemOptions<T, S>): void {
  const { state, moved } = options
  const held = () => toList<number>(state.value as number | number[] | null)
  useItemMoves({
    ...options,
    current: held,
    moved: (move) => {
      const now = held()
      const next = move(now)
      if (sameList(next, now)) return
      state.value = (Array.isArray(state.value) ? next.filter((i) => i !== null) : next[0]) as S
      moved?.(state.value)
    },
  })
}
