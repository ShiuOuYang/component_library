/**
 * 氣瓶管理：依存放區檢查氣瓶是否固定、戴保護蓋、類別相容、區域容量，以及空瓶是否逾期未退。
 */

export type GasClass = 'flammable' | 'oxidizer' | 'toxic' | 'corrosive' | 'inert'
export const GAS_CLASSES: readonly GasClass[] = ['flammable', 'oxidizer', 'toxic', 'corrosive', 'inert']

/** 預設不可同區存放的類別（有防火牆或足夠間距的區域可標 separated） */
export const DEFAULT_GAS_INCOMPATIBLE: readonly (readonly [GasClass, GasClass])[] = [
  ['flammable', 'oxidizer'],
  ['flammable', 'toxic'],
]

export type CylinderStatus = 'full' | 'inUse' | 'empty'

export interface GasType {
  /** 例如 O2、C2H2 */
  id: string
  name: string
  gasClass: GasClass
}

export interface GasCylinder {
  /** 瓶號 */
  id: string
  gas: string
  gasClass: GasClass
  status: CylinderStatus
  zone: string
  /** 已用鏈條或支架固定 */
  secured: boolean
  /** 保護蓋已鎖上（使用中不需要） */
  capOn: boolean
  /** 進廠時間 ms */
  receivedAt: number
  /** 變成空瓶的時間 ms */
  emptyAt?: number
}

export interface GasZone {
  id: string
  name: string
  /** 最多幾支 */
  capacity?: number
  /** 只允許這些類別；不給表示都可以 */
  allow?: GasClass[]
  /** 區內有防火牆或足夠間距，可存放不相容類別 */
  separated?: boolean
}

export type CylinderIssueKind = 'unsecured' | 'noCap' | 'returnDue' | 'mixed' | 'overCapacity' | 'notAllowed'

export interface CylinderIssue {
  kind: CylinderIssueKind
  zone: string
  /** 與氣瓶有關的問題 */
  cylinder?: string
  /** mixed：衝突的兩個類別 */
  classes?: [GasClass, GasClass]
}

/** 列出所有問題，依區域順序 */
export function cylinderIssues(
  cylinders: readonly GasCylinder[],
  zones: readonly GasZone[],
  now = Date.now(),
  opts: { incompatible?: readonly (readonly [GasClass, GasClass])[]; returnDays?: number } = {},
): CylinderIssue[] {
  const incompatible = opts.incompatible ?? DEFAULT_GAS_INCOMPATIBLE
  const returnDays = opts.returnDays ?? 30
  const out: CylinderIssue[] = []
  for (const z of zones) {
    const inZone = cylinders.filter((c) => c.zone === z.id)
    for (const c of inZone) {
      if (!c.secured) out.push({ kind: 'unsecured', zone: z.id, cylinder: c.id })
      if (c.status !== 'inUse' && !c.capOn) out.push({ kind: 'noCap', zone: z.id, cylinder: c.id })
      if (c.status === 'empty' && c.emptyAt !== undefined && now - c.emptyAt > returnDays * 86_400_000) out.push({ kind: 'returnDue', zone: z.id, cylinder: c.id })
      if (z.allow && !z.allow.includes(c.gasClass)) out.push({ kind: 'notAllowed', zone: z.id, cylinder: c.id })
    }
    if (!z.separated) {
      const present = new Set(inZone.map((c) => c.gasClass))
      for (const [a, b] of incompatible) if (present.has(a) && present.has(b)) out.push({ kind: 'mixed', zone: z.id, classes: [a, b] })
    }
    if (z.capacity !== undefined && inZone.length > z.capacity) out.push({ kind: 'overCapacity', zone: z.id })
  }
  return out
}

export type CylinderRejectKind = 'noId' | 'duplicate' | 'noGas' | 'noZone' | 'notAllowed' | 'notFound' | 'notEmpty'
