import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptCountdown from '@/components/library/ui/ChptCountdown.vue'

let w: VueWrapper
beforeEach(() => vi.useFakeTimers({ now: new Date('2026-12-28T08:00:00') }))
afterEach(() => {
  w.unmount()
  vi.useRealTimers()
})
const pass = async (ms: number) => {
  vi.advanceTimersByTime(ms)
  await nextTick()
}

describe('ChptCountdown', () => {
  it('一秒一秒數；到了送出一次 finish，不再數；換了時間重新開始', async () => {
    w = mount(ChptCountdown, { props: { value: Date.now() + 3000, format: 'mm:ss' } })
    expect(w.text()).toContain('00:03')
    await pass(1000)
    expect(w.text()).toContain('00:02')
    await pass(2000)
    expect(w.emitted('change')).toEqual([[2000], [1000], [0]])
    await pass(5000)
    expect(w.emitted('finish')).toHaveLength(1)
    expect(w.emitted('change')).toHaveLength(3)
    await w.setProps({ value: Date.now() + 90_000 })
    expect(w.text()).toContain('01:30')
    await pass(1000)
    expect(w.text()).toContain('01:29')
  })

  it('父層一直重畫、時間寫成 :value="new Date(…)"：照樣數完', async () => {
    const end = Date.now() + 5000
    const now = ref(0)
    const finish = vi.fn()
    const change = vi.fn()
    w = mount(() => h('div', [String(now.value), h(ChptCountdown, { value: new Date(end), onFinish: finish, onChange: change })]))
    for (let i = 1; i <= 80; i++) {
      await pass(100)
      // 比計時器快一點點：每次都重來的話永遠數不到
      if (i % 9 === 0) now.value++
      await nextTick()
    }
    expect(change).toHaveBeenCalledTimes(5)
    expect(finish).toHaveBeenCalledTimes(1)
  })
})
