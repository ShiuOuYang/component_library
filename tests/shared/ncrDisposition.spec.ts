import { describe, expect, it } from 'vitest'
import {
  DEFAULT_DISPOSITION_RULES,
  dispositionCost,
  requiredApprovers,
  validateDisposition,
  type DispositionLine,
  type NcrInfo,
} from '@/components/library/shared/ncrDisposition'

const NCR: NcrInfo = { no: 'NCR-001', part: 'P-100', ngQty: 100, unitCost: 250 }

describe('ncrDisposition', () => {
  it('數量分配：不足、超過、剛好', () => {
    expect(validateDisposition(NCR, [])).toMatchObject({ allocated: 0, remaining: 100, ok: false, issues: [{ code: 'empty' }] })
    const under = validateDisposition(NCR, [{ id: 'a', type: 'scrap', qty: 60 }])
    expect(under).toMatchObject({ allocated: 60, remaining: 40, ok: false })
    expect(under.issues).toEqual([{ code: 'under', qty: 40 }])
    const over = validateDisposition(NCR, [
      { id: 'a', type: 'scrap', qty: 60 },
      { id: 'b', type: 'rework', qty: 50 },
    ])
    expect(over.issues).toEqual([{ code: 'over', qty: 10 }])
    expect(over.remaining).toBe(-10)
    expect(
      validateDisposition(NCR, [
        { id: 'a', type: 'scrap', qty: 60 },
        { id: 'b', type: 'rework', qty: 40 },
      ]).ok,
    ).toBe(true)
  })

  it('每一行的檢查：數量、特採理由、供應商', () => {
    const r = validateDisposition(NCR, [
      { id: 'a', type: 'scrap', qty: 2.5 },
      { id: 'b', type: 'rework', qty: 0 },
      { id: 'c', type: 'uai', qty: 40, note: '  ' },
      { id: 'd', type: 'rtv', qty: 57 },
    ])
    expect(r.issues.filter((x) => x.lineId).map((x) => [x.lineId, x.code])).toEqual([
      ['a', 'badQty'],
      ['b', 'badQty'],
      ['c', 'needNote'],
      ['d', 'needSupplier'],
    ])
    expect(r.allocated).toBe(99.5) // 小數照數字累加、0 以下不算
    expect(r.issues).toContainEqual({ code: 'under', qty: 0.5 })
    // NCR 有預設供應商時退供應商不用另外填
    expect(validateDisposition({ ...NCR, supplier: 'ACME' }, [{ id: 'd', type: 'rtv', qty: 100 }]).ok).toBe(true)
    expect(validateDisposition(NCR, [{ id: 'c', type: 'uai', qty: 100, note: '外觀輕微，客戶同意' }]).ok).toBe(true)
  })

  it('損失金額與可求償金額', () => {
    const lines: DispositionLine[] = [
      { id: 'a', type: 'scrap', qty: 10 },
      { id: 'b', type: 'rework', qty: 50, costPerUnit: 30 },
      { id: 'c', type: 'uai', qty: 15, note: 'ok' },
      { id: 'd', type: 'rtv', qty: 20, supplier: 'ACME' },
      { id: 'e', type: 'sort', qty: 5, costPerUnit: 4 },
      { id: 'f', type: 'rework', qty: -3, costPerUnit: 30 },
      { id: 'g', type: 'rework', qty: 1, costPerUnit: Number.NaN },
    ]
    const c = dispositionCost(NCR, lines)
    expect(c.byType).toEqual({ rework: 1500, scrap: 2500, uai: 0, rtv: 0, sort: 20 })
    expect(c.total).toBe(4020)
    expect(c.recoverable).toBe(5000)
    expect(c.qtyByType).toEqual({ rework: 51, scrap: 10, uai: 15, rtv: 20, sort: 5 })
    expect(dispositionCost({ ...NCR, unitCost: -1 }, [{ id: 'a', type: 'scrap', qty: 10 }]).total).toBe(0)
  })

  it('簽核角色：依處置、依金額門檻、不重複', () => {
    const lines: DispositionLine[] = [
      { id: 'a', type: 'uai', qty: 10, note: 'ok' },
      { id: 'b', type: 'scrap', qty: 90 },
      { id: 'c', type: 'sort', qty: 0 }, // 數量 0 的不算
    ]
    expect(requiredApprovers(lines, 1000)).toEqual([
      { role: 'qa', types: ['scrap', 'uai'] },
      { role: 'customer', types: ['uai'] },
    ])
    const big = requiredApprovers(lines, 60000)
    expect(big.map((a) => a.role)).toEqual(['qa', 'customer', 'plantManager'])
    expect(big[2]).toEqual({ role: 'plantManager', types: [], threshold: 50000 })
    // 自訂規則：門檻依金額由小到大套用，已經需要的角色加上門檻
    const rules = {
      approvers: { scrap: ['qa'] },
      costApprovals: [
        { threshold: 100000, roles: ['gm'] },
        { threshold: 10000, roles: ['qa', 'finance'] },
      ],
    }
    expect(requiredApprovers([{ id: 'b', type: 'scrap', qty: 5 }], 20000, rules)).toEqual([
      { role: 'qa', types: ['scrap'], threshold: 10000 },
      { role: 'finance', types: [], threshold: 10000 },
    ])
    expect(requiredApprovers([{ id: 'x', type: 'rework', qty: 5 }], 0, rules)).toEqual([])
    expect(DEFAULT_DISPOSITION_RULES.approvers.rtv).toContain('purchasing')
  })
})
