import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick } from 'vue'
import ChptAsyncState from '@/components/library/ui/ChptAsyncState.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { useAsync } from '@/components/library/shared/useAsync'

const mounted: VueWrapper[] = []
afterEach(() => mounted.splice(0).forEach((w) => w.unmount()))
const flush = async () => {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve()
    await nextTick()
  }
}

function mountIt(props: Record<string, unknown>, slots: Record<string, unknown> = {}) {
  const w = mount(ChptAsyncState, {
    props,
    slots: { default: ({ data }: { data: string[] }) => h('ul', { class: 'list' }, data.map((d) => h('li', d))), ...slots },
  })
  mounted.push(w)
  return w
}

describe('ChptAsyncState（自己給狀態）', () => {
  it('第一次載入顯示骨架、aria-busy', () => {
    const w = mountIt({ loading: true })
    expect(w.attributes('data-async-status')).toBe('loading')
    expect(w.attributes('aria-busy')).toBe('true')
    expect(w.find('[role="status"]').exists()).toBe(true)
    expect(w.find('.list').exists()).toBe(false)
  })

  it('有資料：預設插槽拿到 data；重新載入時保留畫面並顯示進度條', async () => {
    const w = mountIt({ data: ['WO-1', 'WO-2'] })
    expect(w.findAll('li').map((l) => l.text())).toEqual(['WO-1', 'WO-2'])
    expect(w.find('[data-async-refreshing]').exists()).toBe(false)
    await w.setProps({ loading: true })
    expect(w.find('.list').exists()).toBe(true)
    expect(w.find('[data-async-refreshing]').attributes('aria-label')).toBe('更新中…')
    expect(w.attributes('aria-busy')).toBe('true')
  })

  it('錯誤：顯示訊息與重試鈕（有 retry 才有）', async () => {
    const retry = vi.fn()
    const w = mountIt({ error: new Error('連不上伺服器'), retry })
    expect(w.find('[data-async-error]').attributes('role')).toBe('alert')
    expect(w.text()).toContain('載入失敗')
    expect(w.text()).toContain('連不上伺服器')
    await w.find('[data-async-retry]').trigger('click')
    expect(retry).toHaveBeenCalledTimes(1)
    const noRetry = mountIt({ error: 'x' })
    expect(noRetry.find('[data-async-retry]').exists()).toBe(false)
  })

  it('空：預設依資料判斷，也可以用 empty 指定；自訂文字', () => {
    expect(mountIt({ data: [] }).find('[data-async-empty]').text()).toContain('沒有資料')
    expect(mountIt({ data: ['a'], empty: true, emptyTitle: '沒有工單' }).find('[data-async-empty]').text()).toContain('沒有工單')
  })

  it('插槽可替換：#loading、#error（拿到 error / retry）、#empty', () => {
    const slots = {
      loading: () => h('p', { class: 'my-loading' }, '...'),
      error: ({ error }: { error: Error }) => h('p', { class: 'my-error' }, error.message),
      empty: () => h('p', { class: 'my-empty' }, '空'),
    }
    expect(mountIt({ loading: true }, slots).find('.my-loading').exists()).toBe(true)
    expect(mountIt({ error: new Error('E') }, slots).find('.my-error').text()).toBe('E')
    expect(mountIt({ data: [] }, slots).find('.my-empty').exists()).toBe(true)
  })
})

describe('ChptAsyncState + useAsync', () => {
  it('跟著 useAsync 的狀態；重試鈕預設呼叫 reload', async () => {
    let fail = true
    const fn = vi.fn(async () => {
      if (fail) throw new Error('timeout')
      return ['A']
    })
    const Host = defineComponent({
      setup() {
        const state = useAsync(fn)
        return () => h(ChptAsyncState, { state }, { default: ({ data }: { data: string[] }) => h('span', { class: 'ok' }, data.join(',')) })
      },
    })
    const w = mount(Host)
    mounted.push(w)
    expect(w.find('[data-async-state]').attributes('data-async-status')).toBe('loading')
    await flush()
    expect(w.text()).toContain('timeout')
    fail = false
    await w.find('[data-async-retry]').trigger('click')
    await flush()
    expect(fn).toHaveBeenCalledTimes(2)
    expect(w.find('.ok').text()).toBe('A')
  })

  it('英文語系', () => {
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptAsyncState, { error: 'x', retry: () => {} }) } })
    mounted.push(w)
    expect(w.text()).toContain('Failed to load')
    expect(w.find('[data-async-retry]').text()).toContain('Retry')
  })
})
