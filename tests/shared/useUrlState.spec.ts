import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, effectScope, h, nextTick, type EffectScope } from 'vue'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { urlField, useUrlParam, useUrlState } from '@/components/library/shared/useUrlState'

const flush = async () => {
  await Promise.resolve()
  await Promise.resolve()
  await nextTick()
}
function setUrl(search: string) {
  window.history.replaceState(null, '', `/orders${search}`)
}
const search = () => decodeURIComponent(window.location.search)

let scope: EffectScope
beforeEach(() => {
  setUrl('')
  scope = effectScope()
})
afterEach(() => {
  scope.stop()
  vi.useRealTimers()
})

describe('useUrlState（沒有 router：history API）', () => {
  it('從網址讀初始值並轉型；格式錯誤用預設值', () => {
    setUrl('?q=SMT&page=3&abnormal=1&size=abc&x=keep')
    const { state } = scope.run(() => useUrlState({ q: '', page: 1, abnormal: false, size: 20 }))!
    expect(state).toEqual({ q: 'SMT', page: 3, abnormal: true, size: 20 })
  })

  it('改狀態 → 寫進網址（replace）；等於預設值的參數移除；其他參數保留', async () => {
    setUrl('?x=keep')
    const len = window.history.length
    const { state, query } = scope.run(() => useUrlState({ q: '', page: 1 }))!
    state.q = 'AOI'
    state.page = 2
    await flush()
    expect(search()).toBe('?x=keep&q=AOI&page=2')
    expect(window.history.length).toBe(len)
    expect(query.value).toEqual({ q: ['AOI'], page: ['2'] })
    state.page = 1
    await flush()
    expect(search()).toBe('?x=keep&q=AOI')
  })

  it('上一頁（popstate）時狀態跟著網址回來', async () => {
    const { state } = scope.run(() => useUrlState({ page: 1 }))!
    setUrl('?page=5')
    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(state.page).toBe(5)
    setUrl('')
    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(state.page).toBe(1)
  })

  it("history: 'push' 會新增上一頁紀錄", async () => {
    const len = window.history.length
    const { state } = scope.run(() => useUrlState({ page: 1 }, { history: 'push' }))!
    state.page = 2
    await flush()
    expect(window.history.length).toBe(len + 1)
    expect(search()).toBe('?page=2')
  })

  it('debounce：停止變動後才寫入', async () => {
    vi.useFakeTimers()
    const { state } = scope.run(() => useUrlState({ q: '' }, { debounce: 300 }))!
    state.q = 'S'
    await flush()
    state.q = 'SM'
    await flush()
    vi.advanceTimersByTime(299)
    await flush()
    expect(search()).toBe('')
    vi.advanceTimersByTime(1)
    await flush()
    expect(search()).toBe('?q=SM')
  })

  it('陣列、數字陣列、日期與 prefix', async () => {
    setUrl('?wo.line=SMT&wo.line=DIP&wo.ids=3&wo.ids=x&wo.ids=7&wo.from=2026-12-01&ng.line=AOI')
    const { state } = scope.run(() =>
      useUrlState({ line: urlField.array(), ids: urlField.array(urlField.number()), from: urlField.date() }, { prefix: 'wo.' }),
    )!
    expect(state.line).toEqual(['SMT', 'DIP'])
    expect(state.ids).toEqual([3, 7])
    expect(state.from?.getDate()).toBe(1)
    state.line = ['ASSY']
    state.from = new Date(2026, 11, 24)
    await flush()
    const p = new URLSearchParams(window.location.search)
    expect(p.getAll('wo.line')).toEqual(['ASSY'])
    expect(p.get('wo.from')).toBe('2026-12-24')
    expect(p.get('ng.line')).toBe('AOI')
  })

  it('數字陣列預設值會推斷型別；不存在的日期當作沒給', () => {
    setUrl('?ids=1&ids=2&d=2026-02-30')
    const { state } = scope.run(() => useUrlState({ ids: [0], d: urlField.date() }))!
    expect(state.ids).toEqual([1, 2])
    expect(state.d).toBeNull()
  })

  it('reset 回到預設值並清掉參數；useUrlParam 回傳可寫 ref', async () => {
    setUrl('?q=x&page=4')
    const api = scope.run(() => useUrlState({ q: '', page: 1 }))!
    api.reset()
    await flush()
    expect(search()).toBe('')
    const tab = scope.run(() => useUrlParam('tab', 'list'))!
    tab.value = 'chart'
    await flush()
    expect(search()).toBe('?tab=chart')
  })

  it('元件外使用時直接給 router', async () => {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/s', component: { render: () => null } }] })
    await router.push('/s?page=2')
    const { state } = scope.run(() => useUrlState({ page: 1 }, { router }))!
    expect(state.page).toBe(2)
    state.page = 4
    await flush()
    await new Promise((r) => setTimeout(r, 0))
    expect(router.currentRoute.value.query).toEqual({ page: '4' })
    await router.push('/s?page=6')
    await flush()
    expect(state.page).toBe(6)
  })

  it('scope 結束後不再監聽', async () => {
    const { state } = scope.run(() => useUrlState({ page: 1 }))!
    scope.stop()
    setUrl('?page=9')
    window.dispatchEvent(new PopStateEvent('popstate'))
    expect(state.page).toBe(1)
  })
})

describe('useUrlState（有 vue-router）', () => {
  async function setup(path: string) {
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/orders', component: { render: () => null } }] })
    await router.push(path)
    let a!: ReturnType<typeof useUrlState<{ q: string; page: number }>>
    let b!: ReturnType<typeof useUrlState<{ tab: string }>>
    const Host = defineComponent({
      setup() {
        a = useUrlState({ q: '', page: 1 })
        b = useUrlState({ tab: 'list' })
        return () => h('div')
      },
    })
    const w = mount(Host, { global: { plugins: [router] } })
    return { router, a, b, w }
  }

  it('讀 route.query；兩組狀態同一個 tick 的變更都會寫進去', async () => {
    const { router, a, b, w } = await setup('/orders?q=SMT&keep=1')
    expect(a.state.q).toBe('SMT')
    a.state.page = 3
    b.state.tab = 'chart'
    await flush()
    await new Promise((r) => setTimeout(r, 0))
    expect(router.currentRoute.value.query).toEqual({ q: 'SMT', keep: '1', page: '3', tab: 'chart' })
    expect(router.currentRoute.value.path).toBe('/orders')
    w.unmount()
  })

  it('網址被改（例如上一頁）時狀態跟著變', async () => {
    const { router, a, w } = await setup('/orders')
    await router.push('/orders?page=7&q=AOI')
    await flush()
    expect(a.state).toEqual({ q: 'AOI', page: 7 })
    await router.back()
    await new Promise((r) => setTimeout(r, 0))
    await flush()
    expect(a.state).toEqual({ q: '', page: 1 })
    w.unmount()
  })
})
