import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, nextTick } from 'vue'
import { useSavedViews } from '@/components/library/shared/useSavedViews'
import type { SavedView } from '@/components/library/ui/ChptSavedViews.vue'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  localStorage.clear()
})

/** 在元件 setup 裡執行（watch 需要 effect scope） */
function withSetup<T>(fn: () => T): T {
  let result!: T
  mounted.push(
    mount(
      defineComponent({
        setup() {
          result = fn()
          return () => null
        },
      }),
    ),
  )
  return result
}

describe('useSavedViews', () => {
  it('內建檢視以程式為準；使用者檢視、預設與目前檢視寫進 localStorage', async () => {
    const builtin: SavedView[] = [{ id: 'all', name: '全部', state: {} }]
    const api = withSetup(() => useSavedViews('views-test', builtin))
    expect(api.views.value).toEqual([{ id: 'all', name: '全部', state: {}, builtin: true, isDefault: false }])
    api.views.value = [...api.views.value, { id: 'mine', name: '我的', state: { a: 1 }, isDefault: true }]
    api.active.value = 'mine'
    await nextTick()
    expect(JSON.parse(localStorage.getItem('views-test')!)).toEqual({ views: [{ id: 'mine', name: '我的', state: { a: 1 } }], defaultId: 'mine', active: 'mine' })

    // 重新載入：內建檢視改了名字也以程式為準
    const again = withSetup(() => useSavedViews('views-test', [{ id: 'all', name: '全部工單', state: {} }]))
    expect(again.views.value.map((v) => [v.id, v.name, !!v.builtin, !!v.isDefault])).toEqual([
      ['all', '全部工單', true, false],
      ['mine', '我的', false, true],
    ])
    expect(again.active.value).toBe('mine')
  })

  it('內建檢視的 isDefault 只在還沒存過時生效；使用者取消預設要記住；已刪除的 active 不還原', () => {
    const builtin = [{ id: 'all', name: '全部', state: {}, isDefault: true }]
    expect(withSetup(() => useSavedViews('views-new', builtin)).views.value[0].isDefault).toBe(true)

    localStorage.setItem('views-x', JSON.stringify({ views: [], defaultId: null, active: 'gone' }))
    const api = withSetup(() => useSavedViews('views-x', builtin))
    expect(api.views.value[0].isDefault).toBe(false)
    expect(api.active.value).toBeNull()
  })

  it('儲存內容壞掉時忽略', () => {
    localStorage.setItem('views-bad', '{"views":"oops"}')
    const api = withSetup(() => useSavedViews('views-bad'))
    expect(api.views.value).toEqual([])
    expect(api.active.value).toBeNull()
  })
})
