/**
 * 無塵室著裝：依序完成每個步驟，有最短時間的步驟（例如風淋、洗手）要滿時間才算完成。
 */

export interface GownStep {
  id: string
  label: string
  /** 最短秒數；有設定時要先開始計時，滿時間才能完成 */
  minSeconds?: number
  icon?: string
}

export interface GownPerson {
  id: string
  name: string
  /** 受過著裝訓練（預設 true） */
  trained?: boolean
}

export interface GownStepDone {
  step: string
  at: number
}

export interface GownRecord {
  id: string
  person: string
  startedAt: number
  at: number
  /** 全程秒數 */
  seconds: number
  steps: GownStepDone[]
  by?: string
}

export type GownRejectKind = 'unknownPerson' | 'notTrained' | 'outOfOrder' | 'tooShort' | 'notStarted'

const norm = (s: string) => s.trim().toUpperCase()

export function findGownPerson(people: readonly GownPerson[], code: string): GownPerson | null {
  const c = norm(code)
  return people.find((p) => norm(p.id) === c) ?? null
}

/** 下一個要做的步驟；全部完成時為 null */
export function nextGownStep(steps: readonly GownStep[], done: readonly GownStepDone[]): GownStep | null {
  return steps[done.length] ?? null
}

/**
 * 完成一個步驟前的檢查。timerStartedAt 為這個步驟開始計時的時間（計時步驟才需要）。
 */
export function checkGownStep(
  steps: readonly GownStep[],
  done: readonly GownStepDone[],
  stepId: string,
  timerStartedAt: number | null,
  now = Date.now(),
): GownRejectKind | null {
  const next = nextGownStep(steps, done)
  if (!next || next.id !== stepId) return 'outOfOrder'
  if (next.minSeconds) {
    if (timerStartedAt === null) return 'notStarted'
    if (now - timerStartedAt < next.minSeconds * 1000) return 'tooShort'
  }
  return null
}

/** 計時步驟還要幾秒 */
export function gownSecondsLeft(step: GownStep, timerStartedAt: number | null, now = Date.now()): number {
  if (!step.minSeconds) return 0
  if (timerStartedAt === null) return step.minSeconds
  return Math.max(0, Math.ceil(step.minSeconds - (now - timerStartedAt) / 1000))
}

/** 平均著裝秒數 */
export function gownAverageSeconds(records: readonly GownRecord[]): number | null {
  if (!records.length) return null
  return Math.round(records.reduce((s, r) => s + r.seconds, 0) / records.length)
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 下一個紀錄編號：GW-年月日-流水號 */
export function nextGownId(records: readonly GownRecord[], at = Date.now()): string {
  const d = new Date(at)
  const prefix = `GW-${pad(d.getFullYear() % 100)}${pad(d.getMonth() + 1)}${pad(d.getDate())}-`
  let n = 0
  for (const r of records) if (r.id.startsWith(prefix)) n = Math.max(n, Number(r.id.slice(prefix.length)) || 0)
  return prefix + String(n + 1).padStart(3, '0')
}

/** 預設步驟的 id、最短秒數與圖示（名稱來自語系 gowningCheck.defaultSteps） */
export const DEFAULT_GOWN_STEPS = [
  { id: 'shoes', icon: 'steps' },
  { id: 'wash', minSeconds: 20, icon: 'wash' },
  { id: 'hairnet', icon: 'face' },
  { id: 'mask', icon: 'masks' },
  { id: 'hood', icon: 'person' },
  { id: 'coverall', icon: 'checkroom' },
  { id: 'boots', icon: 'footprint' },
  { id: 'gloves', icon: 'back_hand' },
  { id: 'mirror', icon: 'visibility' },
  { id: 'airShower', minSeconds: 15, icon: 'air' },
] as const satisfies readonly Omit<GownStep, 'label'>[]

export type DefaultGownStepId = (typeof DEFAULT_GOWN_STEPS)[number]['id']
