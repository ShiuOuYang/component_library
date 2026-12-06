import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { isSame, snapshot, useUnsavedChanges, type UseUnsavedChangesOptions, type UseUnsavedChangesReturn } from '@/components/library/shared/useUnsavedChanges'
import { useConfirm, settleConfirm } from '@/components/library/shared/useConfirm'
import ChptConfirmHost from '@/components/library/ui/ChptConfirmHost.vue'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.restoreAllMocks()
  // 清掉沒回應的確認（避免影響下一個測試）
  const { queue } = useConfirm()
  queue.slice().forEach((r) => settleConfirm(r.id, false))
})

function harness(source: () => unknown, options: UseUnsavedChangesOptions = {}, router?: Router) {
  let api!: UseUnsavedChangesReturn
  const C = defineComponent({
    setup() {
      api = useUnsavedChanges(source, options)
      return () => h('div', api.dirty.value ? 'dirty' : 'clean')
    },
  })
  const w = mount(C, { global: { plugins: router ? [router] : [] }, attachTo: document.body })
  mounted.push(w)
  return { w, api: () => api }
}

async function makeRouter() {
  const Page = { render: () => h('div') }
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: Page },
      { path: '/a', component: Page },
      { path: '/b', component: Page },
    ],
  })
  await router.push('/a')
  return router
}

describe('isSame / snapshot', () => {
  it('深比較一般物件、陣列、Date、Map、Set', () => {
    const d = new Date(2026, 0, 1)
    const a = { n: 1, s: 'x', arr: [1, { y: 2 }], d, m: new Map([['k', [1]]]), set: new Set([1, 2]), nil: null }
    const b = snapshot(a)
    expect(b).not.toBe(a)
    expect(b.d).not.toBe(d)
    expect(isSame(a, b)).toBe(true)
    b.arr[1] = { y: 3 }
    expect(isSame(a, b)).toBe(false)
    expect(isSame({ a: 1 }, { a: 1, b: undefined })).toBe(false)
    expect(isSame([1, 2], [1, 2, 3])).toBe(false)
    expect(isSame(new Date(1), new Date(1))).toBe(true)
    expect(isSame(new Set([1]), new Set([2]))).toBe(false)
    expect(isSame(NaN, NaN)).toBe(true)
  })

  it('File 之類的物件比參照，不複製', () => {
    const file = new File(['x'], 'a.txt')
    const snap = snapshot({ file })
    expect(snap.file).toBe(file)
    expect(isSame({ file }, snap)).toBe(true)
  })
})

describe('useUnsavedChanges', () => {
  it('修改後 dirty；改回原值又變乾淨；markSaved 以目前的值當新基準', async () => {
    const form = reactive({ name: 'A', tags: ['x'] })
    const { w, api } = harness(() => form)
    expect(w.text()).toBe('clean')
    form.name = 'B'
    await nextTick()
    expect(w.text()).toBe('dirty')
    form.name = 'A'
    await nextTick()
    expect(w.text()).toBe('clean')
    form.tags.push('y')
    await nextTick()
    expect(api().dirty.value).toBe(true)
    api().markSaved()
    await nextTick()
    expect(w.text()).toBe('clean')
    // 基準是快照：之後再改原物件不會跟著動
    form.tags.push('z')
    await nextTick()
    expect(api().dirty.value).toBe(true)
  })

  it('isDirty 自訂判斷；enabled=false 時一律乾淨', async () => {
    const flag = ref(true)
    const enabled = ref(true)
    const { api } = harness(() => null, { isDirty: () => flag.value, enabled })
    expect(api().dirty.value).toBe(true)
    enabled.value = false
    await nextTick()
    expect(api().dirty.value).toBe(false)
  })

  it('dirty 時攔 beforeunload，乾淨時不攔', async () => {
    const form = reactive({ v: 1 })
    harness(() => form)
    const clean = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(clean)
    expect(clean.defaultPrevented).toBe(false)
    form.v = 2
    await nextTick()
    const ev = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(true)
  })

  it('beforeUnload=false 時不攔關閉分頁', async () => {
    const form = reactive({ v: 1 })
    harness(() => form, { beforeUnload: false })
    form.v = 2
    await nextTick()
    const ev = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(false)
  })

  it('卸載後解除監聽', async () => {
    const form = reactive({ v: 1 })
    const { w } = harness(() => form)
    form.v = 2
    await nextTick()
    w.unmount()
    mounted.splice(0)
    const ev = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(ev)
    expect(ev.defaultPrevented).toBe(false)
  })

  it('換路由：沒有 ChptConfirmHost 時用 window.confirm；取消就留在原頁', async () => {
    const router = await makeRouter()
    const form = reactive({ v: 1 })
    harness(() => form, {}, router)
    form.v = 2
    await nextTick()
    const spy = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
    await router.push('/b')
    expect(router.currentRoute.value.path).toBe('/a')
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy.mock.calls[0][0]).toContain('尚有未儲存的變更')
    await router.push('/b')
    expect(router.currentRoute.value.path).toBe('/b')
  })

  it('同路徑只改 query 不攔；ignoreSamePath=false 時要攔', async () => {
    const router = await makeRouter()
    const form = reactive({ v: 1 })
    harness(() => form, {}, router)
    form.v = 2
    await nextTick()
    const spy = vi.spyOn(window, 'confirm').mockReturnValue(false)
    await router.push('/a?page=2')
    expect(router.currentRoute.value.fullPath).toBe('/a?page=2')
    expect(spy).not.toHaveBeenCalled()

    const router2 = await makeRouter()
    const form2 = reactive({ v: 1 })
    harness(() => form2, { ignoreSamePath: false }, router2)
    form2.v = 2
    await nextTick()
    await router2.push('/a?page=3')
    expect(router2.currentRoute.value.fullPath).toBe('/a')
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('有 ChptConfirmHost 時用 useConfirm（焦點在留下），選離開才換頁並呼叫 onLeave', async () => {
    const router = await makeRouter()
    const host = mount(ChptConfirmHost, { attachTo: document.body })
    mounted.push(host)
    const onLeave = vi.fn()
    const form = reactive({ v: 1 })
    harness(() => form, { onLeave }, router)
    form.v = 2
    await nextTick()
    const spy = vi.spyOn(window, 'confirm')
    const nav = router.push('/b')
    for (let i = 0; i < 5; i++) await Promise.resolve()
    const { queue } = useConfirm()
    expect(queue).toHaveLength(1)
    expect(queue[0].title).toBe('尚有未儲存的變更')
    expect(queue[0].confirmText).toBe('離開')
    expect(queue[0].cancelText).toBe('留下')
    expect(queue[0].focus).toBe('cancel')
    settleConfirm(queue[0].id, true)
    await nav
    expect(router.currentRoute.value.path).toBe('/b')
    expect(onLeave).toHaveBeenCalledTimes(1)
    expect(spy).not.toHaveBeenCalled()
  })

  it('兩個表單都 dirty 時只問一次', async () => {
    const router = await makeRouter()
    const a = reactive({ v: 1 })
    const b = reactive({ v: 1 })
    harness(() => a, {}, router)
    harness(() => b, {}, router)
    a.v = 2
    b.v = 2
    await nextTick()
    const spy = vi.spyOn(window, 'confirm').mockReturnValue(true)
    await router.push('/b')
    expect(spy).toHaveBeenCalledTimes(1)
    expect(router.currentRoute.value.path).toBe('/b')
  })

  it('router=false 時不攔換頁；自訂 confirm', async () => {
    const router = await makeRouter()
    const form = reactive({ v: 1 })
    harness(() => form, { router: false }, router)
    form.v = 2
    await nextTick()
    await router.push('/b')
    expect(router.currentRoute.value.path).toBe('/b')

    const ask = vi.fn(async () => false)
    const router2 = await makeRouter()
    const form2 = reactive({ v: 1 })
    harness(() => form2, { confirm: ask }, router2)
    form2.v = 2
    await nextTick()
    await router2.push('/b')
    expect(ask).toHaveBeenCalledTimes(1)
    expect(router2.currentRoute.value.path).toBe('/a')
  })

  it('bypass 期間不攔（例如儲存後跳頁）', async () => {
    const router = await makeRouter()
    const form = reactive({ v: 1 })
    const { api } = harness(() => form, {}, router)
    form.v = 2
    await nextTick()
    const spy = vi.spyOn(window, 'confirm')
    await api().bypass(() => router.push('/b'))
    expect(router.currentRoute.value.path).toBe('/b')
    expect(spy).not.toHaveBeenCalled()
  })

  it('confirmLeave：乾淨時直接 true，有變更時詢問', async () => {
    const form = reactive({ v: 1 })
    const ask = vi.fn(async () => false)
    const { api } = harness(() => form, { confirm: ask })
    expect(await api().confirmLeave()).toBe(true)
    expect(ask).not.toHaveBeenCalled()
    form.v = 2
    await nextTick()
    expect(await api().confirmLeave()).toBe(false)
    expect(ask).toHaveBeenCalledTimes(1)
  })
})
