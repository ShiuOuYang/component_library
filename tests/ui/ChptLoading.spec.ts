/* eslint-disable vue/one-component-per-file -- 測試裡就地定義使用指令的元件 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, withDirectives } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptLoading from '@/components/library/ui/ChptLoading.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { vLoading, type LoadingBinding } from '@/components/library/ui/vLoading'
import { enUS } from '@/components/library/shared/locales/enUS'

/** 區塊載入遮罩：aria-busy、遮罩與 Spinner、內容 inert、delay；v-loading 指令同樣行為 */

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  vi.useRealTimers()
})

describe('ChptLoading', () => {
  function mountIt(props: Record<string, unknown> = {}) {
    const loading = ref(true)
    w = mount(
      { render: () => h(ChptLoading, { loading: loading.value, ...props }, () => h('button', { type: 'button' }, '存檔')) },
      { attachTo: document.body },
    )
    return loading
  }
  const root = () => w!.find('[data-chpt-loading]')
  const overlay = () => w!.find('[data-loading-overlay]')

  it('載入中：aria-busy、遮罩裡有 role=status、內容 inert', () => {
    mountIt({ text: '讀取報表' })
    expect(root().attributes('aria-busy')).toBe('true')
    const status = overlay().find('[role="status"]')
    expect(status.attributes('aria-label')).toBe('讀取報表')
    expect(w!.find('button').element.closest('[inert]')).not.toBeNull()
  })

  it('載入結束：拿掉 aria-busy、遮罩與 inert', async () => {
    const loading = mountIt()
    loading.value = false
    await nextTick()
    expect(root().attributes('aria-busy')).toBeUndefined()
    expect(w!.find('button').element.closest('[inert]')).toBeNull()
    await new Promise((r) => setTimeout(r, 200))
    expect(overlay().exists()).toBe(false)
  })

  it('沒給文字時名稱取語系；英文語系', () => {
    mountIt()
    expect(overlay().find('[role="status"]').attributes('aria-label')).toBe('載入中')
    w!.unmount()
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptLoading, { loading: true }, () => 'x')) })
    expect(w.find('[role="status"]').attributes('aria-label')).toBe('Loading')
  })

  it('delay：快速的請求不顯示遮罩，但 aria-busy 立即設定', async () => {
    vi.useFakeTimers()
    const loading = mountIt({ delay: 300 })
    expect(root().attributes('aria-busy')).toBe('true')
    expect(overlay().exists()).toBe(false)
    vi.advanceTimersByTime(299)
    await nextTick()
    expect(overlay().exists()).toBe(false)
    vi.advanceTimersByTime(1)
    await nextTick()
    expect(overlay().exists()).toBe(true)
    loading.value = false
    await nextTick()
    // 再開一次，在 delay 內結束：遮罩不會出現
    loading.value = true
    await nextTick()
    vi.advanceTimersByTime(100)
    loading.value = false
    await nextTick()
    vi.advanceTimersByTime(500)
    await nextTick()
    expect(w!.find('button').element.closest('[inert]')).toBeNull()
  })

  it('blockInteraction=false 時內容不 inert', () => {
    mountIt({ blockInteraction: false })
    expect(w!.find('button').element.closest('[inert]')).toBeNull()
  })

  it('#indicator slot 取代預設的 Spinner', () => {
    w = mount(ChptLoading, { props: { loading: true }, slots: { default: 'x', indicator: '<p class="custom">處理中 40%</p>' } })
    expect(w.find('[data-loading-overlay] .custom').text()).toBe('處理中 40%')
  })
})

describe('v-loading', () => {
  function mountDirective(initial: LoadingBinding, inner = () => [h('button', { type: 'button' }, '存檔')]) {
    const value = ref<LoadingBinding>(initial)
    const Comp = defineComponent({
      setup: () => () => withDirectives(h('div', { class: 'card' }, inner()), [[vLoading, value.value]]),
    })
    w = mount(Comp, { attachTo: document.body })
    return value
  }
  const card = () => w!.find('.card').element as HTMLElement

  it('true：aria-busy、position relative、遮罩與 Spinner、原本的子元素 inert', () => {
    mountDirective(true)
    expect(card().getAttribute('aria-busy')).toBe('true')
    expect(card().style.position).toBe('relative')
    const overlay = card().querySelector('[data-loading-overlay]')!
    expect(overlay.querySelector('[role="status"]')?.getAttribute('aria-label')).toBe('載入中')
    expect(card().querySelector('button')!.hasAttribute('inert')).toBe(true)
    expect(overlay.hasAttribute('inert')).toBe(false)
  })

  it('變成 false：全部還原', async () => {
    const value = mountDirective(true)
    value.value = false
    await nextTick()
    expect(card().hasAttribute('aria-busy')).toBe(false)
    expect(card().querySelector('[data-loading-overlay]')).toBeNull()
    expect(card().querySelector('button')!.hasAttribute('inert')).toBe(false)
  })

  it('物件寫法：文字可更新；delay 內結束不顯示遮罩', async () => {
    vi.useFakeTimers()
    const value = mountDirective({ loading: true, text: '讀取中', delay: 200 })
    expect(card().getAttribute('aria-busy')).toBe('true')
    expect(card().querySelector('[data-loading-overlay]')).toBeNull()
    vi.advanceTimersByTime(200)
    expect(card().querySelector('[role="status"]')?.getAttribute('aria-label')).toBe('讀取中')
    value.value = { loading: true, text: '快好了', delay: 200 }
    await nextTick()
    expect(card().querySelector('[role="status"]')?.getAttribute('aria-label')).toBe('快好了')
    value.value = { loading: false }
    await nextTick()
    value.value = { loading: true, delay: 200 }
    await nextTick()
    vi.advanceTimersByTime(50)
    value.value = { loading: false }
    await nextTick()
    vi.advanceTimersByTime(500)
    expect(card().querySelector('[data-loading-overlay]')).toBeNull()
  })

  it('原本就 inert 的子元素，結束後保持 inert', async () => {
    const value = mountDirective(true, () => [h('button', { type: 'button' }, 'a'), h('section', { inert: true }, 'b')])
    value.value = false
    await nextTick()
    expect(card().querySelector('section')!.hasAttribute('inert')).toBe(true)
    expect(card().querySelector('button')!.hasAttribute('inert')).toBe(false)
  })

  it('卸載時清掉遮罩與 aria-busy', () => {
    mountDirective(true)
    const el = card()
    w!.unmount()
    w = null
    expect(el.querySelector('[data-loading-overlay]')).toBeNull()
    expect(el.hasAttribute('aria-busy')).toBe(false)
  })

  it('遮罩裡的 Spinner 讀得到 ChptConfigProvider 的語系', () => {
    const Inner = defineComponent({
      setup: () => () => withDirectives(h('div', { class: 'card' }, 'x'), [[vLoading, true]]),
    })
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(Inner)) }, { attachTo: document.body })
    expect(card().querySelector('[role="status"]')?.getAttribute('aria-label')).toBe('Loading')
  })
})
