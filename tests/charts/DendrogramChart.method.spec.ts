import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import DendrogramChart from '@/components/library/charts/DendrogramChart.vue'
import { bestClusterCount, clusterProfiles, clusterQuality, clusterTree, dendroItems, type ClusterProfile } from '@/components/library'

/** 兩堆：a、b、c 在 0 附近，x、y 在 10 附近 */
const DATA = [
  { m: 'a', t: 0, p: 0 },
  { m: 'b', t: 1, p: 0 },
  { m: 'c', t: 0, p: 1.5 },
  { m: 'x', t: 10, p: 10 },
  { m: 'y', t: 11.2, p: 10 },
]
const BASE = { data: DATA, labelField: 'm', fields: ['t', 'p'], standardize: false, clusters: 2, width: 640 }

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})
const mountIt = (props: Record<string, unknown> = {}) => (w = mount(DendrogramChart, { props: { ...BASE, ...props }, attachTo: document.body }))
const count = () => w!.find('[data-cluster-count]').text()

describe('分群的特徵與清楚度', () => {
  const items = dendroItems(DATA, 'm', ['t', 'p'])

  it('clusterProfiles：每群各欄位差幾個標準差，由大到小；沒有變異的欄位為 0', () => {
    const [p1, p2] = clusterProfiles(items, [['a', 'b', 'c'], ['x', 'y']])
    expect(p1).toMatchObject({ cluster: 1, size: 3 })
    expect(p1.fields.every((f) => f.z < 0)).toBe(true)
    expect(p2.fields.every((f) => f.z > 0)).toBe(true)
    expect(Math.abs(p2.fields[0].z)).toBeGreaterThanOrEqual(Math.abs(p2.fields[1].z))
    const flat = clusterProfiles([{ key: 'a', values: [5] }, { key: 'b', values: [5] }], [['a'], ['b']])
    expect(flat[0].fields[0].z).toBe(0)
  })

  it('clusterQuality：分對時接近 1，硬把一個放錯群時那個小於 0；只有一群或各自一群時為 null', () => {
    const good = clusterQuality(items, [['a', 'b', 'c'], ['x', 'y']])!
    expect(good.score).toBeGreaterThan(0.8)
    const bad = clusterQuality(items, [['a', 'b'], ['c', 'x', 'y']])!
    expect(bad.byItem.get('c')).toBeLessThan(0)
    expect(bad.score).toBeLessThan(good.score)
    expect(clusterQuality(items, [['a', 'b', 'c', 'x', 'y']])).toBeNull()
    expect(clusterQuality(items, items.map((i) => [i.key]))).toBeNull()
  })

  it('bestClusterCount：兩堆資料建議 2 群；少於 3 個項目時為 null', () => {
    expect(bestClusterCount(clusterTree(items), items)!.k).toBe(2)
    expect(bestClusterCount(clusterTree(items.slice(0, 2)), items.slice(0, 2))).toBeNull()
  })
})

describe('DendrogramChart 群的特徵、清楚度與算法切換', () => {
  it('show-profile 用原始數值寫出每群的特徵；show-quality 寫清楚度，群數不對時建議並可一鍵改', async () => {
    mountIt({ showProfile: true, showQuality: true, fieldLabels: { t: '溫度' }, clusters: 3 })
    expect(w!.findAll('[data-profile]')).toHaveLength(3)
    const btn = w!.find('[data-suggest]')
    expect(btn.text()).toMatch(/^改成 2 群最清楚（0\.\d\d）$/)
    await btn.trigger('click')
    expect(count()).toContain('2 群')
    expect(w!.emitted('update:cutHeight')).toBeTruthy()
    expect(w!.find('[data-suggest]').exists()).toBe(false)
    expect(w!.find('[data-quality]').text()).toMatch(/^分群清楚度 0\.\d\d（界線清楚）$/)
    const texts = w!.findAll('[data-profile]').map((p) => p.text())
    expect(texts[0]).toMatch(/第 1 群（\d）：.*溫度 [+−]\d\.\dσ/)
  })

  it('切換合併方式：群數維持，送出 update:linkage；外部改 prop 也會跟著', async () => {
    mountIt({ methodSwitchable: true, clusters: 4 })
    await w!.find('[data-clusters-dec]').trigger('click')
    expect(count()).toContain('3 群')
    await w!.find('[data-method="complete"]').trigger('click')
    expect(w!.emitted('update:linkage')).toEqual([['complete']])
    expect(w!.find('[data-method="complete"]').attributes('aria-pressed')).toBe('true')
    expect(count()).toContain('3 群')
    await w!.setProps({ linkage: 'single' })
    expect(w!.find('[data-method="single"]').attributes('aria-pressed')).toBe('true')
  })

  it('合併距離一樣時，＋ 會跳到下一個切得出來的群數，不會卡住', async () => {
    // a-b 與 x-y 的距離都是 1：切不出 4 群
    mountIt({ clusters: 3, data: DATA.map((d) => (d.m === 'y' ? { ...d, t: 11 } : d)) })
    expect(count()).toContain('3 群')
    await w!.find('[data-clusters-inc]').trigger('click')
    expect(count()).toContain('5 群')
  })

  it('資料更新後還是切成一樣多群，換成別的項目才回到預設；沒開時不顯示；expose', async () => {
    mountIt()
    expect(w!.find('[data-methods]').exists()).toBe(false)
    expect(w!.find('[data-quality]').exists()).toBe(false)
    expect(w!.find('[data-profiles]').exists()).toBe(false)
    const vm = w!.vm as unknown as {
      setClusters: (k: number) => void
      setLinkage: (v: string) => void
      profiles: () => ClusterProfile[]
      quality: () => { score: number } | null
      clusters: () => string[][]
    }
    vm.setClusters(4)
    vm.setLinkage('single')
    await w!.vm.$nextTick()
    expect(vm.clusters()).toHaveLength(4)
    expect(vm.profiles()).toHaveLength(4)
    // 距離全部變成三倍：切線要跟著移
    await w!.setProps({ data: DATA.map((d) => ({ ...d, t: d.t * 3, p: d.p * 3 })) })
    expect(vm.clusters()).toHaveLength(4)
    await w!.setProps({ data: [] })
    await w!.setProps({ data: DATA })
    expect(vm.clusters()).toHaveLength(4)
    await w!.setProps({ data: DATA.map((d) => ({ ...d, m: `新${d.m}` })) })
    expect(vm.clusters()).toHaveLength(2)
    expect(vm.quality()!.score).toBeGreaterThan(0.8)
  })
})
