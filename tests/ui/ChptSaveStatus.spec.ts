import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h, nextTick, reactive, ref } from 'vue'
import ChptSaveStatus from '@/components/library/ui/ChptSaveStatus.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { useAutosave } from '@/components/library/shared/useAutosave'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  vi.useRealTimers()
})
const flush = async () => {
  for (let i = 0; i < 6; i++) {
    await Promise.resolve()
    await nextTick()
  }
}
function mountIt(props: Record<string, unknown>) {
  const w = mount(ChptSaveStatus, { props })
  mounted.push(w)
  return w
}
const label = (w: VueWrapper) => w.find('[data-save-status-text] .truncate').text()
const live = (w: VueWrapper) => w.find('[data-save-status-live]').text()

describe('ChptSaveStatus', () => {
  it('idle 時不顯示文字，但報讀區一直在；showIdle 顯示「已儲存」', async () => {
    const w = mountIt({ status: 'idle' })
    expect(w.attributes('data-status')).toBe('idle')
    expect(w.find('[data-save-status-text]').exists()).toBe(false)
    expect(w.find('[data-save-status-live]').exists()).toBe(true)
    await w.setProps({ showIdle: true })
    expect(label(w)).toBe('已儲存')
  })

  it('各狀態的文字；saving 圖示轉圈；saved 帶相對時間', async () => {
    const w = mountIt({ status: 'pending' })
    expect(label(w)).toBe('尚未儲存')
    await w.setProps({ status: 'saving' })
    expect(label(w)).toBe('儲存中…')
    expect(w.find('.motion-safe\\:animate-spin').exists()).toBe(true)
    await w.setProps({ status: 'saved', savedAt: Date.now() - 3 * 60_000 })
    expect(label(w)).toBe('已儲存')
    expect(w.find('time[data-relative-time]').exists()).toBe(true)
    await w.setProps({ status: 'offline' })
    expect(label(w)).toContain('離線中')
  })

  it('失敗：顯示重試按鈕、錯誤訊息放在 title、報讀；按重試送出 retry', async () => {
    const w = mountIt({ status: 'saving' })
    await w.setProps({ status: 'error', error: new Error('伺服器忙碌') })
    await flush()
    expect(label(w)).toBe('儲存失敗')
    expect(w.find('[data-save-status-text]').attributes('title')).toBe('儲存失敗：伺服器忙碌')
    expect(live(w)).toBe('儲存失敗：伺服器忙碌')
    await w.find('[data-save-status-retry]').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
    await w.setProps({ retryable: false })
    expect(w.find('[data-save-status-retry]').exists()).toBe(false)
  })

  it('一般的儲存中 / 已儲存不報讀；從失敗或離線恢復才報「已儲存」', async () => {
    const w = mountIt({ status: 'pending' })
    await w.setProps({ status: 'saving' })
    await w.setProps({ status: 'saved', savedAt: Date.now() })
    await flush()
    expect(live(w)).toBe('')
    await w.setProps({ status: 'offline' })
    await flush()
    expect(live(w)).toContain('離線中')
    await w.setProps({ status: 'saving' })
    await w.setProps({ status: 'saved' })
    await flush()
    expect(live(w)).toBe('已儲存')
  })

  it('state 直接接 useAutosave：狀態跟著變，重試呼叫 state.retry', async () => {
    vi.useFakeTimers()
    const save = vi.fn().mockRejectedValueOnce(new Error('timeout')).mockResolvedValue(undefined)
    const w = mount(
      defineComponent({
        setup() {
          const text = ref('')
          const state = useAutosave(text, save, { debounce: 10, retries: 0 })
          return () => h('div', [h('input', { value: text.value, onInput: (e: Event) => (text.value = (e.target as HTMLInputElement).value) }), h(ChptSaveStatus, { state })])
        },
      }),
    )
    mounted.push(w)
    await w.find('input').setValue('hello')
    await flush()
    expect(w.find('[data-save-status]').attributes('data-status')).toBe('pending')
    vi.advanceTimersByTime(10)
    await flush()
    expect(w.find('[data-save-status]').attributes('data-status')).toBe('error')
    expect(w.find('[data-save-status-text]').attributes('title')).toContain('timeout')

    await w.find('[data-save-status-retry]').trigger('click')
    await flush()
    expect(save).toHaveBeenCalledTimes(2)
    expect(w.find('[data-save-status]').attributes('data-status')).toBe('saved')
  })

  it('reactive 包起來的 state 也能用；英文語系', async () => {
    const state = reactive({ status: 'saved' as const, lastSavedAt: Date.now(), error: null })
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptSaveStatus, { state }) } })
    mounted.push(w)
    expect(w.find('[data-save-status-text] .truncate').text()).toBe('Saved')
    expect(w.find('time').exists()).toBe(true)
  })
})
