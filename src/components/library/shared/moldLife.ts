/**
 * moldLife - 模具壽命（ChptMoldLife 使用，也可在後端做同樣的判斷）
 *
 * 每副模具累計打數：到保養打數要先保養才能再上機，到壽命上限就停用；
 * 接近保養或壽命時提早提醒。
 */

export interface Mold {
  id: string
  name: string
  /** 一模幾穴 */
  cavities?: number
  /** 累計打數 */
  shots: number
  /** 上次保養後的打數 */
  sincePm: number
  /** 保養間隔（打數）；0 表示不管控 */
  pmInterval: number
  /** 壽命上限（打數）；0 表示不管控 */
  life: number
  /** 上次保養時間 */
  lastPmAt?: number
}

export type MoldState = 'ok' | 'pmSoon' | 'nearEnd' | 'pmDue' | 'endOfLife'

export interface MoldStatus {
  state: MoldState
  /** 距離保養還有幾打；不管控時為 null */
  pmLeft: number | null
  /** 剩餘壽命打數；不管控時為 null */
  lifeLeft: number | null
  pmRatio: number | null
  lifeRatio: number | null
}

export type MoldRejectKind = 'unknown' | 'pmDue' | 'endOfLife' | 'notMounted'

/** 依代碼找模具（不分大小寫） */
export function findMold(molds: readonly Mold[], id: string): Mold | null {
  const key = id.trim().toUpperCase()
  return molds.find((m) => m.id.toUpperCase() === key) ?? null
}

/** 模具狀態；warn 是提早提醒的比例（預設 0.9） */
export function moldStatus(mold: Mold, warn = 0.9): MoldStatus {
  const pmRatio = mold.pmInterval > 0 ? mold.sincePm / mold.pmInterval : null
  const lifeRatio = mold.life > 0 ? mold.shots / mold.life : null
  let state: MoldState = 'ok'
  if (lifeRatio !== null && lifeRatio >= 1) state = 'endOfLife'
  else if (pmRatio !== null && pmRatio >= 1) state = 'pmDue'
  else if (lifeRatio !== null && lifeRatio >= warn) state = 'nearEnd'
  else if (pmRatio !== null && pmRatio >= warn) state = 'pmSoon'
  return {
    state,
    pmLeft: mold.pmInterval > 0 ? Math.max(0, mold.pmInterval - mold.sincePm) : null,
    lifeLeft: mold.life > 0 ? Math.max(0, mold.life - mold.shots) : null,
    pmRatio,
    lifeRatio,
  }
}

/** 上機前的檢查：要保養或壽命已到的不能上機 */
export function checkMoldMount(mold: Mold | null): MoldRejectKind | null {
  if (!mold) return 'unknown'
  const { state } = moldStatus(mold)
  if (state === 'endOfLife') return 'endOfLife'
  if (state === 'pmDue') return 'pmDue'
  return null
}

/** 加打數（回傳新的模具物件） */
export function addMoldShots(mold: Mold, n: number): Mold {
  const k = Math.max(0, Math.floor(n))
  return { ...mold, shots: mold.shots + k, sincePm: mold.sincePm + k }
}

/** 完成保養：保養後打數歸零（回傳新的模具物件） */
export function completeMoldPm(mold: Mold, at: number): Mold {
  return { ...mold, sincePm: 0, lastPmAt: at }
}

/** 打數換算產出數（打數 × 穴數） */
export function moldOutput(mold: Mold, shots = mold.shots): number {
  return shots * (mold.cavities ?? 1)
}
