import { describe, expect, it } from 'vitest'
import { buildHierarchy, findByPath, layoutTreemap, metricColor, metricOf, metricRatio, nodeKey, pathOf, searchTreemap, tileTexts, type TreemapNode, type TreemapTile } from '@/components/library/charts/utils/treemap'

const data: TreemapNode = {
  name: 'root',
  children: [
    { name: 'A', children: [{ name: 'a1', value: 30, metric: 2 }, { name: 'a2', value: 10, metric: 6 }] },
    { id: 'b', name: 'B', value: 999, children: [{ name: 'b1', value: 20 }] },
    { name: 'C', value: 40, metric: 1 },
    { name: 'D', value: -5 },
    { name: 'E', value: Number.NaN },
  ],
}

describe('treemap utils', () => {
  it('buildHierarchy：群組加總（忽略群組自己的 value）、負值與非有限值當 0、由大到小排序', () => {
    const root = buildHierarchy(data)
    expect(root.value).toBe(100)
    expect(root.children!.map((c) => [c.data.name, c.value])).toEqual([
      ['A', 40],
      ['C', 40],
      ['B', 20],
      ['D', 0],
      ['E', 0],
    ])
  })

  it('nodeKey / findByPath / pathOf：id 優先；找不到的部分停在最深一層', () => {
    const root = buildHierarchy(data)
    expect(nodeKey({ name: 'x' })).toBe('x')
    expect(nodeKey({ id: 'i', name: 'x' })).toBe('i')
    const b1 = findByPath(root, ['b', 'b1'])
    expect(b1.data.name).toBe('b1')
    expect(pathOf(b1)).toEqual(['b', 'b1'])
    expect(findByPath(root, ['A', 'nope', 'x']).data.name).toBe('A')
    expect(findByPath(root, []).data.name).toBe('root')
    expect(pathOf(root)).toEqual([])
  })

  it('metricOf：自己的指標優先；群組依葉節點 value 加權平均；都沒有時為 null', () => {
    const root = buildHierarchy(data)
    expect(metricOf(findByPath(root, ['A']))).toBe(3) // (30·2 + 10·6) / 40
    expect(metricOf(findByPath(root, ['C']))).toBe(1)
    expect(metricOf(findByPath(root, ['b']))).toBeNull()
    expect(metricOf(findByPath(root, ['D']))).toBeNull()
  })

  it('layoutTreemap：一層時只有子節點、面積依值、值為 0 的不畫；鋪滿畫面', () => {
    const root = buildHierarchy(data)
    const tiles = layoutTreemap(root, 200, 100, { padding: 0 })
    expect(tiles.map((t) => t.node.data.name)).toEqual(['A', 'C', 'B'])
    expect(tiles.every((t) => t.depth === 1)).toBe(true)
    const area = (t: (typeof tiles)[number]) => (t.x1 - t.x0) * (t.y1 - t.y0)
    expect(tiles.reduce((s, t) => s + area(t), 0)).toBeCloseTo(20000, -2)
    expect(area(tiles[0]) / area(tiles[2])).toBeCloseTo(2, 0)
    expect(tiles[1].key).toBe('C')
  })

  it('layoutTreemap：兩層時第一層留標題列、第二層在第一層裡面；鑽取後以目前節點排版', () => {
    const root = buildHierarchy(data)
    const tiles = layoutTreemap(root, 400, 300, { levels: 2, headerHeight: 20, padding: 2 })
    const a = tiles.find((t) => t.node.data.name === 'A')!
    const a1 = tiles.find((t) => t.node.data.name === 'a1')!
    expect(a1.depth).toBe(2)
    expect(a1.key).toBe('A/a1')
    expect(a1.y0).toBeGreaterThanOrEqual(a.y0 + 20)
    expect(a1.x0).toBeGreaterThanOrEqual(a.x0)
    expect(a1.x1).toBeLessThanOrEqual(a.x1)
    // 第一層排在前面（先畫），第二層在後
    expect(tiles.findIndex((t) => t.depth === 2)).toBeGreaterThan(tiles.findLastIndex((t) => t.depth === 1))
    const inA = layoutTreemap(findByPath(root, ['A']), 100, 100)
    expect(inA.map((t) => [t.key, t.depth])).toEqual([
      ['A/a1', 1],
      ['A/a2', 1],
    ])
    // 葉節點作為目前節點：沒有方塊
    expect(layoutTreemap(findByPath(root, ['C']), 100, 100)).toEqual([])
    // 大小為 0 時不出錯
    expect(layoutTreemap(root, 0, 0).length).toBeGreaterThan(0)
  })

  it('metricRatio：連續與發散；範圍為 0 時', () => {
    expect(metricRatio(5, [0, 10], null)).toBe(0.5)
    expect(metricRatio(-5, [0, 10], null)).toBe(0)
    expect(metricRatio(20, [0, 10], null)).toBe(1)
    expect(metricRatio(3, [3, 3], null)).toBe(1)
    expect(metricRatio(750, [100, 1000], 500)).toBe(0.5)
    expect(metricRatio(300, [100, 1000], 500)).toBe(-0.5)
    expect(metricRatio(50, [100, 1000], 500)).toBe(-1)
    expect(metricRatio(600, [500, 500], 500)).toBe(0)
    expect(metricRatio(400, [500, 500], 500)).toBe(0)
  })

  it('metricColor：color-mix；連續至少 12%', () => {
    const c = { low: 'blue', high: 'red', base: 'white' }
    expect(metricColor(0, c, false)).toBe('color-mix(in srgb, red 12%, white)')
    expect(metricColor(1, c, false)).toBe('color-mix(in srgb, red 100%, white)')
    expect(metricColor(-1, c, true)).toBe('color-mix(in srgb, blue 85%, white)')
    expect(metricColor(0.5, c, true)).toBe('color-mix(in srgb, red 43%, white)')
  })

  describe('方塊上寫什麼', () => {
    const tile = (name: string, w: number, h: number, depth = 1): TreemapTile => ({ node: buildHierarchy({ name }), key: name, depth, x0: 10, y0: 10, x1: 10 + w, y1: 10 + h })
    const texts = (tiles: TreemapTile[], value = '554 片', levels = 1) => {
      const by = tileTexts(tiles, levels, () => value)
      return tiles.map((t) => (by.get(t.key) ? [by.get(t.key)!.name, by.get(t.key)!.value] : null))
    }

    it('名稱與數值都放得下、只放得下名稱、太小不寫', () => {
      expect(texts([tile('SMT 一線', 120, 60)])).toEqual([['SMT 一線', '554 片']])
      expect(texts([tile('SMT 一線', 120, 24)])).toEqual([['SMT 一線', '']])
      expect(texts([tile('AB', 60, 60)], '1,234,567,890 片')).toEqual([['AB', '']])
      expect(texts([tile('A', 20, 60)])).toEqual([null])
      expect(texts([tile('A', 100, 10)])).toEqual([null])
    })

    it('名稱放不下就截短；同一層前面都一樣的留後面；連兩個字都放不下才不寫', () => {
      expect(texts([tile('自動光學檢查站', 60, 60)])).toEqual([['自動光…', '554 片']])
      expect(texts([tile('SMT 一線', 50, 60), tile('SMT 二線', 50, 60), tile('組裝', 50, 60)])).toEqual([['…一線', '554 片'], ['…二線', '554 片'], ['組裝', '554 片']])
      expect(texts([tile('自動光學檢查站', 40, 60)])).toEqual([null])
    })

    it('兩層：第一層的數值跟名稱同一行；第二層太矮時不寫', () => {
      expect(texts([tile('SMT 一線', 110, 100)], '554 片', 2)).toEqual([['SMT 一線', '554 片']])
      expect(texts([tile('SMT 一線', 80, 100)], '554 片', 2)).toEqual([['SMT 一線', '']])
      expect(texts([tile('換線', 80, 30, 2), tile('待料', 80, 40, 2)], '30 分', 2)).toEqual([null, ['待料', '30 分']])
    })
  })

  it('nodeKey 與路徑：同名不同層不衝突', () => {
    const root = buildHierarchy({ name: 'r', children: [{ name: 'x', children: [{ name: 'x', value: 1 }] }] })
    expect(pathOf(findByPath(root, ['x', 'x']))).toEqual(['x', 'x'])
  })
  it('searchTreemap：不分大小寫、整棵樹都找、依數量排序、帶完整路徑與佔比；空白關鍵字回傳空陣列', () => {
    const root = buildHierarchy(data)
    expect(searchTreemap(root, '  ')).toEqual([])
    const r = searchTreemap(root, 'A')
    expect(r.map((m) => m.name)).toEqual(['A', 'a1', 'a2'])
    expect(r[1]).toMatchObject({ names: ['A', 'a1'], value: 30, share: 0.3, hasChildren: false })
    expect(r[0]!.hasChildren).toBe(true)
    expect(searchTreemap(root, 'b1')[0]!.path).toEqual(pathOf(root.children!.find((c) => c.data.name === 'B')!.children![0]!))
    expect(searchTreemap(buildHierarchy({ name: 'x', children: [{ name: 'y', value: 0 }] }), 'y')[0]!.share).toBe(0)
  })
})
