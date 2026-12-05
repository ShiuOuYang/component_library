import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptPasswordStrength from '@/components/library/ui/ChptPasswordStrength.vue'
import ChptInput from '@/components/library/ui/ChptInput.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})
function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptPasswordStrength, { props, attachTo: document.body })
  mounted.push(w)
  return w
}
const checks = (w: VueWrapper) => w.findAll('[data-strength-check]').map((e) => `${e.text()}|${e.attributes('data-met')}`)
const live = (w: VueWrapper) => w.find('[data-strength-live]').text()

describe('ChptPasswordStrength', () => {
  it('空值：顯示標題、規則全部未符合、沒有提醒、不播報', () => {
    const w = mountIt()
    expect(w.find('[data-strength-level]').text()).toBe('密碼強度')
    expect(w.findAll('[data-strength-segment]').filter((s) => s.classes('bg-surface-tertiary'))).toHaveLength(4)
    expect(checks(w)).toEqual([
      '至少 8 個字元 未符合|false',
      '小寫英文字母 未符合|false',
      '大寫英文字母 未符合|false',
      '數字 未符合|false',
    ])
    expect(w.find('[data-strength-warnings]').exists()).toBe(false)
    expect(live(w)).toBe('')
    expect(w.emitted('update:valid')?.[0]).toEqual([false])
  })

  it('輸入後更新強度條、等級、規則與 v-model:valid', async () => {
    const w = mountIt()
    await w.setProps({ value: 'Tr0ub4dour' })
    expect(w.attributes('data-score')).toBe('2')
    expect(w.find('[data-strength-level]').text()).toBe('普通')
    expect(w.findAll('[data-strength-segment]').filter((s) => s.classes('bg-warning'))).toHaveLength(2)
    expect(checks(w).every((c) => c.endsWith('已符合|true'))).toBe(true)
    expect(w.emitted('update:valid')?.at(-1)).toEqual([true])
    expect(w.emitted('change')?.at(-1)?.[0]).toMatchObject({ score: 2, valid: true })
    expect((w.vm as unknown as { result: { score: number } }).result.score).toBe(2)
  })

  it('播報只在等級改變時更新', async () => {
    const w = mountIt()
    await w.setProps({ value: 'a' })
    expect(live(w)).toBe('密碼強度：太弱')
    const node = w.find('[data-strength-live]').element
    const seen: string[] = []
    const mo = new MutationObserver(() => seen.push(node.textContent ?? ''))
    mo.observe(node, { childList: true, characterData: true, subtree: true })
    await w.setProps({ value: 'ab' })
    await w.setProps({ value: 'abX' })
    await nextTick()
    expect(seen).toEqual([])
    await w.setProps({ value: 'Tr0ub4dour' })
    await nextTick()
    mo.disconnect()
    expect(live(w)).toBe('密碼強度：普通')
    await w.setProps({ value: '' })
    expect(live(w)).toBe('')
  })

  it('0 分但有輸入時仍亮一格；常見密碼顯示提醒', async () => {
    const w = mountIt({ value: 'password' })
    await nextTick()
    expect(w.findAll('[data-strength-segment]').filter((s) => s.classes('bg-danger'))).toHaveLength(1)
    expect(w.findAll('[data-strength-warning]').map((e) => e.text())).toEqual(['這是常見密碼，很容易被猜到'])
  })

  it('有規則清單時不重複「太短」提醒；關掉清單才顯示', async () => {
    const w = mountIt({ value: 'Xk9#mQ2' })
    expect(w.find('[data-strength-warnings]').exists()).toBe(false)
    await w.setProps({ showChecklist: false })
    expect(w.find('[data-strength-checks]').exists()).toBe(false)
    expect(w.findAll('[data-strength-warning]').map((e) => e.text())).toEqual(['再長一點會更安全'])
  })

  it('自訂規則與 requirements、minLength', () => {
    const w = mountIt({
      value: 'Johnny#Rx82kq',
      minLength: 12,
      requirements: ['symbol'],
      rules: [{ key: 'noUser', label: '不可包含帳號', test: (v: string) => !v.toLowerCase().includes('johnny') }],
    })
    expect(checks(w)).toEqual(['至少 12 個字元 已符合|true', '符號（例如 ! @ #） 已符合|true', '不可包含帳號 未符合|false'])
  })

  it('id：自訂或自動產生，輸入框可用 aria-describedby 指過來', async () => {
    const auto = mountIt()
    expect(auto.attributes('id')).toMatch(/^chpt-password-strength-/)
    const w = mount(
      {
        render: () => [
          h(ChptInput, { type: 'password', modelValue: 'x', inputAttrs: { 'aria-describedby': 'pw-hint' } }),
          h(ChptPasswordStrength, { id: 'pw-hint', value: 'x' }),
        ],
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    await nextTick()
    expect(w.find('input').attributes('aria-describedby')).toBe('pw-hint')
    expect(document.getElementById('pw-hint')?.hasAttribute('data-password-strength')).toBe(true)
  })

  it('英文語系', async () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptPasswordStrength, { value: 'qwerty1' })) }, { attachTo: document.body })
    mounted.push(w)
    await nextTick()
    expect(w.find('[data-strength-level]').text()).toBe('Very weak')
    expect(w.findAll('[data-strength-check]')[0].text()).toBe('At least 8 characters not met')
    expect(w.findAll('[data-strength-warning]').map((e) => e.text())).toEqual(['This is a common password and easy to guess', 'Avoid sequences (e.g. 1234, abcd, qwer)'])
  })
})
