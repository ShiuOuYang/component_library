import { ref, watch, type Ref } from 'vue'
import { readStoredJSON, writeStoredJSON } from './safeStorage'
import type { SavedView } from '../ui/ChptSavedViews.vue'

/**
 * useSavedViews（CHPT 主題） - 把 ChptSavedViews 的檢視存在瀏覽器（localStorage）
 *
 * ```ts
 * const { views, active } = useSavedViews('wo-list-views', [
 *   { id: 'all', name: '全部工單', state: {}, builtin: true },
 * ])
 * ```
 * ```vue
 * <ChptSavedViews v-model="active" v-model:views="views" :state="filters" @apply="apply" />
 * ```
 * - 內建檢視（builtin）以程式裡的定義為準，不寫進儲存；使用者自己的檢視、預設檢視與目前選的檢視會記住
 * - 儲存失敗（隱私模式、空間滿）時照常運作，只是重新整理後不會保留
 * - 要跨裝置同步就不要用這個，改接 ChptSavedViews 的 create / update / remove 事件存到後端
 */

interface Stored {
  views: SavedView[]
  /** undefined = 還沒存過（用內建定義的預設）；null = 使用者取消了預設 */
  defaultId?: string | null
  active: string | null
}

function isStored(v: unknown): v is Stored {
  if (!v || typeof v !== 'object') return false
  const s = v as Partial<Stored>
  return Array.isArray(s.views) && s.views.every((x) => x && typeof x.id === 'string' && typeof x.name === 'string')
}

export interface UseSavedViewsReturn<S = unknown> {
  views: Ref<SavedView<S>[]>
  active: Ref<string | null>
}

export function useSavedViews<S = unknown>(key: string, builtin: SavedView<S>[] = []): UseSavedViewsReturn<S> {
  const stored = readStoredJSON<Stored>(key, { views: [], active: null }, isStored)
  const builtinIds = new Set(builtin.map((v) => v.id))
  const defaultId = stored.defaultId !== undefined ? stored.defaultId : (builtin.find((v) => v.isDefault)?.id ?? null)
  const merged = [
    ...builtin.map((v) => ({ ...v, builtin: true })),
    ...(stored.views as SavedView<S>[]).filter((v) => !builtinIds.has(v.id)).map((v) => ({ ...v, builtin: false })),
  ].map((v) => ({ ...v, isDefault: v.id === defaultId }))

  const views = ref(merged) as Ref<SavedView<S>[]>
  const active = ref<string | null>(stored.active && merged.some((v) => v.id === stored.active) ? stored.active : null)

  watch(
    [views, active],
    () => {
      writeStoredJSON(key, {
        views: views.value.filter((v) => !v.builtin).map(({ id, name, state }) => ({ id, name, state })),
        defaultId: views.value.find((v) => v.isDefault)?.id ?? null,
        active: active.value,
      } satisfies Stored)
    },
    { deep: true },
  )

  return { views, active }
}

export default useSavedViews
