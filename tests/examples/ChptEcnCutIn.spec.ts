import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptEcnCutIn from '@/examples/ChptEcnCutIn.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import type { StockBucket } from '@/examples/utils/ecnCutIn'

const BUCKETS: StockBucket[] = [
  { id: 'a', location: '倉 A', kind: 'stock', qty: 250, action: 'useUp' },
  { id: 'b', location: '在途', kind: 'transit', qty: 100, action: 'return' },
  { id: 'c', location: '線邊', kind: 'wip', qty: 20, action: 'scrap' },
]

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})
function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const buckets = ref<StockBucket[]>(structuredClone(BUCKETS))
  const mandatory = ref<string | null | undefined>(undefined)
  const comp = () =>
    h(ChptEcnCutIn, {
      ecnNo: 'ECN-1',
      oldPart: 'OLD',
      newPart: 'NEW',
      periods: ['P1', 'P2', 'P3', 'P4'],
      demand: [100, 100, 100, 100],
      buckets: buckets.value,
      'onUpdate:buckets': (v: StockBucket[]) => (buckets.value = v),
      ...(mandatory.value !== undefined ? { mandatory: mandatory.value } : {}),
      'onUpdate:mandatory': (v: string | null) => (mandatory.value = v),
      unitCost: 10,
      reworkCost: 2,
      returnCredit: 0.5,
      ...props,
    })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return { buckets, mandatory, inner: () => wrapper!.findComponent(ChptEcnCutIn) }
}
const sel = async (selector: string, v: string) => {
  const el = wrapper!.find(selector)
  ;(el.element as HTMLSelectElement).value = v
  await el.trigger('change')
}

describe('ChptEcnCutIn', () => {
  it('切換點、各期、損失', () => {
    mountIt({ unit: '顆' })
    expect(wrapper!.find('[data-parts]').text()).toContain('OLD')
    expect(wrapper!.find('[data-cut-in]').text()).toBe('P3')
    expect(wrapper!.find('[data-period="P3"] [data-cut-marker]').exists()).toBe(true)
    expect(wrapper!.findAll('[data-row="newUsed"] td').map((td) => td.text())).toEqual(['', '', '50', '100'])
    expect(wrapper!.findAll('[data-row="oldLeft"] td').map((td) => td.text())).toEqual(['150', '50', '0', '0'])
    expect(wrapper!.find('[data-action-totals]').text()).toContain('用完 250 顆')
    expect(wrapper!.find('[data-total]').text()).toBe('700') // 報廢 200 + 退回 500
    expect(wrapper!.find('[data-leftover]').exists()).toBe(false)
    expect(wrapper!.find('[data-carry]').exists()).toBe(false)
  })

  it('改處置、強制切換', async () => {
    const { buckets, mandatory, inner } = mountIt()
    await sel('[data-bucket="b"] [data-action]', 'useUp')
    expect(buckets.value[1].action).toBe('useUp')
    expect(wrapper!.find('[data-cut-in]').text()).toBe('P4')
    expect(wrapper!.text()).toContain('在途 改為用完')
    await sel('[data-mandatory]', 'P3')
    expect(mandatory.value).toBe('P3')
    expect(wrapper!.find('[data-leftover]').text()).toBe('150')
    expect(wrapper!.find('[data-cut-in]').text()).toContain('（強制）')
    expect(wrapper!.find('[data-warn]').text()).toContain('P3 強制切換時還有 150')
    await sel('[data-mandatory]', '')
    expect(mandatory.value).toBeNull()
    expect(inner().emitted('update:mandatory')).toHaveLength(2)
  })

  it('舊料夠用、唯讀、幣別、expose、英文', async () => {
    const { inner } = mountIt({ demand: [10, 10, 10, 10], readonly: true, currency: 'TWD' })
    expect(wrapper!.find('[data-cut-in]').text()).toBe('期間內舊料都夠用')
    expect(wrapper!.find('[data-carry]').text()).toBe('210')
    expect(wrapper!.find('[data-action]').exists()).toBe(false)
    expect(wrapper!.find('[data-bucket="b"]').text()).toContain('退回')
    expect(wrapper!.find('[data-mandatory]').attributes('disabled')).toBeDefined()
    expect(wrapper!.find('[data-total]').text()).toContain('700')
    expect((inner().vm as unknown as { plan: () => { useUpQty: number } }).plan().useUpQty).toBe(250)
    wrapper!.unmount()
    // 唯讀時選了也不會改
    mountIt({ mandatory: 'P2', readonly: true })
    await sel('[data-mandatory]', 'P4')
    expect(wrapper!.find('[data-cut-in]').text()).toContain('P2')
    wrapper!.unmount()
    mountIt({}, enUS)
    expect(wrapper!.find('[data-cut-in]').text()).toBe('P3')
    // 範例只有繁中文字：外層是外層為英文語系時，範例自己的文字仍是中文
    expect(wrapper!.text()).toMatch(/[\u4e00-\u9fff]/)
  })
})
