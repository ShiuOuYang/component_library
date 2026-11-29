import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import AttributeAgreementChart from '@/components/library/charts/AttributeAgreementChart.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

// 4 片 × 2 人 × 2 次：A 全對；B 在 p1 前後不一、p4 把 NG 判成 OK
const std: Record<string, string> = { p1: 'OK', p2: 'NG', p3: 'OK', p4: 'NG' }
const ratings: Record<string, Record<string, string[]>> = {
  A: { p1: ['OK', 'OK'], p2: ['NG', 'NG'], p3: ['OK', 'OK'], p4: ['NG', 'NG'] },
  B: { p1: ['OK', 'NG'], p2: ['NG', 'NG'], p3: ['OK', 'OK'], p4: ['OK', 'OK'] },
}
const DATA: Record<string, unknown>[] = []
for (const [appraiser, byPart] of Object.entries(ratings))
  for (const [part, list] of Object.entries(byPart)) for (const rating of list) DATA.push({ part, appraiser, rating, standard: std[part] })

let wrapper: VueWrapper | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
})

function mountIt(props: Record<string, unknown> = {}, locale?: typeof enUS) {
  const comp = () => h(AttributeAgreementChart, { data: DATA, categories: ['OK', 'NG'], width: 700, ...props })
  wrapper = mount({ render: () => (locale ? h(ChptConfigProvider, { locale }, { default: comp }) : comp()) }, { attachTo: document.body })
  return () => wrapper!.findComponent(AttributeAgreementChart)
}

describe('AttributeAgreementChart', () => {
  it('兩張圖：評估者內與 vs 標準，低於目標的點標紅', () => {
    mountIt({ title: '外觀' })
    expect(wrapper!.find('[data-overview]').text()).toBe('4 個零件、2 位評估者、每人最多判定 2 次')
    expect(wrapper!.findAll('[data-panel]').map((p) => p.attributes('data-panel'))).toEqual(['within', 'standard'])
    const within = wrapper!.find('[data-panel="within"]')
    expect(within.attributes('aria-label')).toBe('評估者內：A 100%（40% ~ 100%）、B 75%（19% ~ 99%）')
    expect(within.find('[data-item="A"] circle').attributes('data-below')).toBeUndefined()
    expect(within.find('[data-item="B"] circle').attributes('data-below')).toBe('true')
    expect(within.find('[data-target]').exists()).toBe(true)
  })

  it('摘要表、Kappa 判讀、誤判與零件明細', async () => {
    mountIt()
    // 4 / 4 的 95% 下界 = 0.025^(1/4) ≈ 39.8%
    const row = (k: string) => wrapper!.find(`[data-row="${k}"]`)
    expect(row('A').find('[data-within]').text()).toBe('100.0%（4 / 4） 39.8% ~ 100.0%')
    expect(row('A').find('[data-within-kappa]').text()).toBe('1.000很好')
    expect(row('B').find('[data-vs]').text()).toContain('50.0%（2 / 4）')
    expect(row('B').find('[data-vs-kappa] [data-level]').attributes('data-level')).toBe('poor')
    expect(row('between').text()).toContain('50.0%（2 / 4）')
    expect(row('all').text()).toContain('50.0%（2 / 4）')
    expect(wrapper!.find('[data-misclass]').text()).toContain('標準 OK → 判 NG')
    expect(wrapper!.find('[data-mis="B:NG>OK"]').text()).toBe('2')
    expect(wrapper!.find('[data-mis="A:NG>OK"]').text()).toBe('0')
    expect(wrapper!.find('[data-mixed="B"]').text()).toBe('1')
    const details = wrapper!.find('[data-details]')
    expect(details.text()).toContain('2 個零件有不一致或誤判')
    expect(wrapper!.find('[data-result="p4"]').text()).toBe('不一致')
    expect(wrapper!.find('[data-result="p2"]').text()).toBe('一致')
    const p4 = wrapper!.find('[data-part="p4"]').findAll('td')
    expect(p4[2].classes()).toContain('bg-danger-subtle') // B 判錯
    const p1 = wrapper!.find('[data-part="p1"]').findAll('td')
    expect(p1[2].classes()).toContain('bg-danger-subtle') // 有一次判錯
    expect(p1[2].text()).toBe('OK / NG')
  })

  it('全部判錯但一致時標「誤判」；前後不一但沒有標準時標黃色', () => {
    mountIt({
      data: [
        { part: 'x', appraiser: 'A', rating: 'OK', standard: 'NG' },
        { part: 'x', appraiser: 'B', rating: 'OK', standard: 'NG' },
      ],
    })
    expect(wrapper!.find('[data-result="x"]').text()).toBe('誤判')
    wrapper!.unmount()
    mountIt({
      data: [
        { s: 'x', who: 'A', g: '1' },
        { s: 'x', who: 'A', g: '2' },
        { s: 'x', who: 'B', g: '1' },
      ],
      part: 's',
      appraiser: 'who',
      rating: 'g',
      categories: undefined,
      showDetails: true,
    })
    expect(wrapper!.findAll('[data-panel]')).toHaveLength(1)
    expect(wrapper!.find('[data-misclass]').exists()).toBe(false)
    expect(wrapper!.find('[data-row="all"]').exists()).toBe(false)
    expect(wrapper!.find('[data-part="x"]').findAll('td')[0].classes()).toContain('bg-warning-subtle')
    // B 只判一次：評估者內為 —，Kappa 也是 —
    expect(wrapper!.find('[data-row="B"] [data-within]').text()).toBe('—')
    expect(wrapper!.find('[data-row="B"] [data-within-kappa]').text()).toBe('—')
    expect(wrapper!.find('[data-panel="within"] [data-item="B"] circle').exists()).toBe(false)
    expect(wrapper!.find('[data-panel="within"]').attributes('aria-label')).toContain('B —')
  })

  it('目標低於顯示範圍時不畫目標線；隱藏明細；窄寬度上下排列；expose', () => {
    const inner = mountIt({ target: 0, showDetails: false, width: 400 })
    expect(wrapper!.find('[data-target]').exists()).toBe(false)
    expect(wrapper!.find('[data-details]').exists()).toBe(false)
    expect(wrapper!.find('[data-panel]').attributes('width')).toBe('400')
    const api = inner().vm as unknown as { analysis: () => { appraisers: string[] } }
    expect(api.analysis().appraisers).toEqual(['A', 'B'])
  })

  it('沒有資料；英文', () => {
    mountIt({ data: [] })
    expect(wrapper!.text()).toContain('沒有判定資料')
    wrapper!.unmount()
    mountIt({ data: [], emptyText: '尚未上傳' })
    expect(wrapper!.text()).toContain('尚未上傳')
    wrapper!.unmount()
    mountIt({ autoResize: true }, enUS)
    expect(wrapper!.find('[data-overview]').text()).toBe('4 parts, 2 appraisers, up to 2 trials each')
    expect(wrapper!.find('[data-row="A"] [data-within]').text()).toBe('100.0% (4 / 4)  39.8%–100.0%')
    expect(wrapper!.find('[data-details]').text()).toContain('2 parts have disagreement or misclassification')
    expect(wrapper!.find('[data-panel="within"]').attributes('aria-label')).toBe('Within appraisers: A 100% (40%–100%), B 75% (19%–99%)')
  })
})
