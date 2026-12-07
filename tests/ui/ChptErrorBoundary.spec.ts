import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, onMounted, ref } from 'vue'
import ChptErrorBoundary from '@/components/library/ui/ChptErrorBoundary.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

/** 依 shouldFail 決定 render 時要不要丟錯；記錄 setup 被呼叫幾次 */
const shouldFail = ref(true)
let setups = 0
const Flaky = {
  setup() {
    setups++
    return () => {
      if (shouldFail.value) throw new Error('chart data is null')
      return h('p', { 'data-ok': '' }, '圖表')
    }
  },
}

function mountBoundary(props: Record<string, unknown> = {}, slots: Record<string, unknown> = { default: () => h(Flaky) }) {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  const w = mount(ChptErrorBoundary, { props, slots, attachTo: document.body })
  mounted.push(w)
  return w
}

describe('ChptErrorBoundary', () => {
  it('子元件 render 出錯：只有這個區塊換成錯誤畫面（role=alert），發出 error；重試時重新建立子元件', async () => {
    shouldFail.value = true
    setups = 0
    const w = mountBoundary({ showDetails: true })
    await nextTick()
    const alert = w.find('[role="alert"]')
    expect(alert.exists()).toBe(true)
    expect(alert.text()).toContain('這個區塊發生錯誤')
    expect(w.find('[data-error-details] pre').text()).toContain('chart data is null')
    const [err, info] = w.emitted('error')![0] as [Error, string]
    expect(err.message).toBe('chart data is null')
    expect(info).toBe('render function')

    // 還壞著時按重試：又出錯，焦點回到新的重試鈕
    ;(w.find('[data-error-retry]').element as HTMLElement).focus()
    await w.find('[data-error-retry]').trigger('click')
    await nextTick()
    await nextTick()
    expect(document.activeElement).toBe(w.find('[data-error-retry]').element)
    expect(setups).toBe(2)

    shouldFail.value = false
    await w.find('[data-error-retry]').trigger('click')
    await nextTick()
    expect(w.find('[data-ok]').exists()).toBe(true)
    expect(w.find('[role="alert"]').exists()).toBe(false)
    expect(setups).toBe(3)
    expect(w.emitted('reset')).toHaveLength(2)
  })

  it('setup / 生命週期的錯誤也攔得到；預設不顯示錯誤訊息', async () => {
    const Bad = {
      setup() {
        onMounted(() => {
          throw new Error('mounted failed')
        })
        return () => h('span')
      },
    }
    const w = mountBoundary({}, { default: () => h(Bad) })
    await nextTick()
    expect(w.find('[role="alert"]').exists()).toBe(true)
    expect(w.find('[data-error-details]').exists()).toBe(false)
    expect((w.emitted('error')![0] as [unknown, string])[1]).toBe('mounted hook')
  })

  it('resetKeys 改變時自動重置；#fallback 自訂畫面拿到 error / reset', async () => {
    shouldFail.value = true
    const w = mountBoundary(
      { resetKeys: ['A'] },
      {
        default: () => h(Flaky),
        fallback: ({ error, reset }: { error: Error; reset: () => void }) => h('button', { 'data-custom': '', onClick: reset }, `壞掉了：${error.message}`),
      },
    )
    await nextTick()
    expect(w.find('[data-custom]').text()).toBe('壞掉了：chart data is null')
    shouldFail.value = false
    await w.setProps({ resetKeys: ['A'] })
    expect(w.find('[data-custom]').exists()).toBe(true) // 值沒變，不重置
    await w.setProps({ resetKeys: ['B'] })
    await nextTick()
    expect(w.find('[data-ok]').exists()).toBe(true)
  })

  it('預設不往上傳；propagate 時外層也收到；英文語系', async () => {
    shouldFail.value = true
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const outer = vi.fn(() => false)
    const Outer = {
      errorCaptured: outer,
      props: ['propagate'],
      render(this: { propagate: boolean }) {
        return h(ChptConfigProvider, { locale: enUS }, () => h(ChptErrorBoundary, { propagate: this.propagate }, () => h(Flaky)))
      },
    }
    const w = mount(Outer, { props: { propagate: false }, attachTo: document.body })
    mounted.push(w)
    await nextTick()
    expect(outer).not.toHaveBeenCalled()
    expect(w.text()).toContain('Something went wrong in this section')
    expect(w.find('[data-error-retry]').text()).toContain('Try again')
    w.unmount()
    mounted.pop()

    const w2 = mount(Outer, { props: { propagate: true }, attachTo: document.body })
    mounted.push(w2)
    await nextTick()
    expect(outer).toHaveBeenCalledTimes(1)
  })

  it('沒有錯誤時不加任何外層 DOM', () => {
    shouldFail.value = false
    const w = mountBoundary()
    expect(w.html()).toBe('<p data-ok="">圖表</p>')
  })
})
