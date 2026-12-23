import { describe, expect, it } from 'vitest'
import { findPackNode, packLabelFit, packLabels, packLayout, packNodeId, packView } from '@/components/library/charts/utils/circlePack'

const DATA = {
  name: '全廠',
  children: [
    { name: 'SMT', children: [{ name: 'L1', value: 30 }, { name: 'L2', value: 10 }] },
    { name: 'DIP', children: [{ name: 'W1', value: 20 }, { name: 'W2', value: 0 }] },
    { name: '組裝', value: 40 },
  ],
}

describe('circlePack utils', () => {
  it('節點：先根後子、同層依數值排序、加總、佔比、第一層祖先；數值 0 的節點略過', () => {
    const nodes = packLayout(DATA, 1000, 3)
    expect(nodes[0]).toMatchObject({ id: packNodeId([]), depth: 0, value: 100, parentId: null, share: 1, rootShare: 1, top: '' })
    expect(nodes[0].x).toBeCloseTo(500)
    expect(nodes[0].r).toBeCloseTo(500)
    const byName = new Map(nodes.map((n) => [n.path.join('/'), n]))
    expect(nodes.some((n) => n.name === 'W2')).toBe(false)
    expect(byName.get('SMT')).toMatchObject({ value: 40, share: 0.4, rootShare: 0.4, top: 'SMT', depth: 1 })
    expect(byName.get('SMT/L2')).toMatchObject({ value: 10, share: 0.25, rootShare: 0.1, top: 'SMT', parentId: packNodeId(['SMT']) })
    expect(byName.get('DIP')!.childIds).toEqual([packNodeId(['DIP', 'W1'])])
    // 同層依數值：組裝(40) / SMT(40) 同值保持原序，DIP(20) 最後
    expect(nodes[0].childIds.map((id) => id.split('\u001f')[0])).toEqual(['SMT', '組裝', 'DIP'])
    // 子圓在父圓裡面
    const smt = byName.get('SMT')!
    const l1 = byName.get('SMT/L1')!
    expect(Math.hypot(l1.x - smt.x, l1.y - smt.y) + l1.r).toBeLessThanOrEqual(smt.r + 1e-6)
    expect(packLayout(null, 100)).toEqual([])
    expect(packLayout({ name: 'x', children: [{ name: 'a', value: 0 }] }, 100)).toEqual([])
  })

  it('依路徑找節點（不存在時退回祖先）、視窗、標籤裁切；名稱有斜線也不混淆', () => {
    const nodes = packLayout(DATA, 1000)
    expect(findPackNode(nodes, ['SMT', 'L1'])!.name).toBe('L1')
    expect(findPackNode(nodes, ['SMT', '不存在'])!.name).toBe('SMT')
    expect(findPackNode(nodes, [])!.depth).toBe(0)
    const smt = findPackNode(nodes, ['SMT'])!
    expect(packView(smt)).toEqual([smt.x, smt.y, smt.r * 2])
    expect(packLabelFit('SMT', 40)).toBe('SMT')
    expect(packLabelFit('自動光學檢查站', 20)).toBe('自動…')
    expect(packLabelFit('長名稱', 6)).toBe('')
    // 一起截：前面都一樣的留後面，各依自己的圓
    expect(packLabels([{ name: 'SMT_LINE_02_L1', r: 24 }, { name: 'SMT_LINE_02_L2', r: 24 }, { name: '組裝', r: 40 }, { name: '包裝', r: 5 }])).toEqual(['…2_L1', '…2_L2', '組裝', ''])
    expect(packNodeId(['a/b'])).not.toBe(packNodeId(['a', 'b']))
  })
})
