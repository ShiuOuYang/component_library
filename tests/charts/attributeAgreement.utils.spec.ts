import { describe, expect, it } from 'vitest'
import { analyzeAgreement, betaInv, clopperPearson, cohenKappa, fleissKappa, kappaLevel, type AgreementRecord } from '@/components/library/charts/utils/attributeAgreement'

const rec = (part: string, appraiser: string, rating: string, standard?: string | null): AgreementRecord => ({ part, appraiser, rating, standard })

describe('attributeAgreement', () => {
  it('Clopper–Pearson 精確信賴區間（對照 Minitab）', () => {
    const [lo20, hi20] = clopperPearson(20, 20)
    expect(lo20).toBeCloseTo(0.8316, 4)
    expect(hi20).toBe(1)
    const [lo, hi] = clopperPearson(16, 20)
    expect(lo).toBeCloseTo(0.5634, 4)
    expect(hi).toBeCloseTo(0.9427, 4)
    const [z0, z1] = clopperPearson(0, 10)
    expect(z0).toBe(0)
    expect(z1).toBeCloseTo(0.3085, 4)
    expect(clopperPearson(0, 0).every(Number.isNaN)).toBe(true)
    expect(betaInv(0.5, 1, 1)).toBeCloseTo(0.5, 9)
  })

  it('Fleiss 與 Cohen kappa', () => {
    // Fleiss (1971) 的範例簡化：完全一致 → 1
    expect(
      fleissKappa([
        [3, 0],
        [0, 3],
        [3, 0],
      ]),
    ).toBeCloseTo(1, 9)
    // 每個對象一半一半 → 負值
    expect(
      fleissKappa([
        [1, 1],
        [1, 1],
      ]),
    ).toBeCloseTo(-1, 9)
    // 全部同一類：無法計算
    expect(Number.isNaN(fleissKappa([[2, 0]]))).toBe(true)
    expect(Number.isNaN(fleissKappa([[1, 0]]))).toBe(true) // 少於 2 次判定的對象不計
    // Cohen：教科書例子 po = 0.7、pe = 0.5 → 0.4
    const pairs: [string, string][] = [
      ...Array(20).fill(['Y', 'Y']),
      ...Array(5).fill(['Y', 'N']),
      ...Array(10).fill(['N', 'Y']),
      ...Array(15).fill(['N', 'N']),
    ]
    expect(cohenKappa(pairs, ['Y', 'N'])).toBeCloseTo(0.4, 9)
    expect(Number.isNaN(cohenKappa([], ['Y']))).toBe(true)
    expect(Number.isNaN(cohenKappa([['Y', 'Y']], ['Y', 'N']))).toBe(true)
    expect(kappaLevel(0.95)).toBe('excellent')
    expect(kappaLevel(0.7)).toBe('acceptable')
    expect(kappaLevel(0.2)).toBe('poor')
    expect(kappaLevel(NaN)).toBeNull()
  })

  it('四種一致率、誤判與零件明細', () => {
    const recs: AgreementRecord[] = []
    const std: Record<string, string> = { p1: 'OK', p2: 'NG', p3: 'OK', p4: 'NG' }
    const ratings: Record<string, Record<string, string[]>> = {
      A: { p1: ['OK', 'OK'], p2: ['NG', 'NG'], p3: ['OK', 'OK'], p4: ['NG', 'NG'] },
      B: { p1: ['OK', 'NG'], p2: ['NG', 'NG'], p3: ['OK', 'OK'], p4: ['OK', 'OK'] },
    }
    for (const [a, byPart] of Object.entries(ratings)) for (const [p, list] of Object.entries(byPart)) for (const r of list) recs.push(rec(p, a, r, std[p]))
    recs.push(rec('', 'A', 'OK'), rec('p9', 'A', ''))
    const res = analyzeAgreement(recs)
    expect(res.categories).toEqual(['OK', 'NG'])
    expect(res.parts).toEqual(['p1', 'p2', 'p3', 'p4'])
    expect(res.trials).toBe(2)
    expect(res.hasStandard).toBe(true)
    const [A, B] = res.byAppraiser
    expect(A.within).toMatchObject({ matched: 4, inspected: 4, rate: 1 })
    expect(A.vsStandard).toMatchObject({ matched: 4, inspected: 4 })
    expect(A.withinKappa).toBeCloseTo(1, 9)
    expect(A.vsStandardKappa).toBeCloseTo(1, 9)
    expect(A.misclassified).toEqual({})
    expect(B.within).toMatchObject({ matched: 3, inspected: 4 })
    expect(B.vsStandard).toMatchObject({ matched: 2, inspected: 4 })
    expect(B.mixed).toBe(1)
    expect(B.misclassified).toEqual({ OK: { NG: 1 }, NG: { OK: 2 } })
    expect(res.between).toMatchObject({ matched: 2, inspected: 4 })
    expect(res.allVsStandard).toMatchObject({ matched: 2, inspected: 4 })
    expect(Number.isFinite(res.betweenKappa)).toBe(true)
    expect(Number.isFinite(res.allVsStandardKappa)).toBe(true)
    expect(res.details.find((d) => d.part === 'p4')).toMatchObject({ standard: 'NG', allAgree: false, allCorrect: false })
    expect(res.details.find((d) => d.part === 'p2')).toMatchObject({ allAgree: true, allCorrect: true })
  })

  it('沒有標準、只判一次、指定類別順序、缺漏的評估者', () => {
    const recs = [rec('p1', 'A', 'B'), rec('p1', 'B', 'B'), rec('p2', 'A', 'C'), rec('p2', 'B', 'A'), rec('p3', 'A', 'A')]
    const res = analyzeAgreement(recs, ['A', 'B'])
    expect(res.categories).toEqual(['A', 'B', 'C']) // 指定之外出現的類別接在後面
    expect(res.hasStandard).toBe(false)
    expect(res.byAppraiser[0].within).toBeNull() // 只判一次
    expect(Number.isNaN(res.byAppraiser[0].withinKappa)).toBe(true)
    expect(res.byAppraiser[0].vsStandard).toBeNull()
    expect(Number.isNaN(res.byAppraiser[0].vsStandardKappa)).toBe(true)
    // p3 只有 A 判：不計入評估者之間
    expect(res.between).toMatchObject({ matched: 1, inspected: 2 })
    expect(res.allVsStandard).toBeNull()
    expect(res.details[2]).toMatchObject({ part: 'p3', allCorrect: null, ratings: { A: ['A'], B: [] } })
    // 只有一位評估者：沒有評估者之間
    expect(analyzeAgreement([rec('p1', 'A', 'x'), rec('p1', 'A', 'x')]).between).toBeNull()
    expect(analyzeAgreement([]).parts).toEqual([])
  })
})
