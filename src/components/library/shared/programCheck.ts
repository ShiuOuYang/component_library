/**
 * 程式版本確認（ChptProgramCheck）：開工或換線前，確認每台機台載入的程式與版本和工單要求的一致。
 * 掃機台 → 帶出要求的程式 → 掃機台畫面上（或程式單上）的程式條碼 → 比對。
 *
 * 所有函式都是純函式。
 */

export interface ProgramRequirement {
  /** 機台代號 */
  machine: string
  label?: string
  /** 要求的程式名稱 */
  program: string
  /** 要求的版本；沒給時不比對版本 */
  rev?: string
}

export interface LoadedProgram {
  program: string
  rev?: string
}

export interface ProgramCheckRecord {
  id: string
  machine: string
  program: string
  rev?: string
  loadedProgram: string
  loadedRev?: string
  result: 'pass' | 'fail'
  /** 不符的地方 */
  mismatch?: 'program' | 'rev'
  at: number
  by?: string
}

export type ProgramStatus = 'unchecked' | 'pass' | 'fail' | 'stale'

function norm(s: string | undefined): string {
  return (s ?? '').trim().toUpperCase()
}

/**
 * 預設的程式條碼解析：`程式@版本`、`程式|版本` 或 `程式;版本`；只有一段時沒有版本。
 */
export function parseProgramCode(code: string): LoadedProgram | null {
  const parts = code.split(/[@|;]/).map((s) => s.trim())
  if (!parts[0]) return null
  return parts[1] ? { program: parts[0], rev: parts[1] } : { program: parts[0] }
}

/** 比對：程式名稱不同為 program；要求有版本而版本不同為 rev；一致回傳 null */
export function compareProgram(required: ProgramRequirement, loaded: LoadedProgram): 'program' | 'rev' | null {
  if (norm(required.program) !== norm(loaded.program)) return 'program'
  if (required.rev && norm(required.rev) !== norm(loaded.rev)) return 'rev'
  return null
}

/** 這台機台最近一次確認 */
export function lastProgramCheck(records: readonly ProgramCheckRecord[], machine: string): ProgramCheckRecord | null {
  let last: ProgramCheckRecord | null = null
  for (const r of records) if (norm(r.machine) === norm(machine) && (!last || r.at >= last.at)) last = r
  return last
}

/** 機台狀態：沒確認過、通過、不符；要求的程式或版本改了之後，舊的確認算 stale */
export function programStatus(records: readonly ProgramCheckRecord[], req: ProgramRequirement): ProgramStatus {
  const last = lastProgramCheck(records, req.machine)
  if (!last) return 'unchecked'
  if (norm(last.program) !== norm(req.program) || norm(last.rev) !== norm(req.rev)) return 'stale'
  return last.result
}

/** 全部機台都通過 */
export function allProgramsPass(records: readonly ProgramCheckRecord[], reqs: readonly ProgramRequirement[]): boolean {
  return reqs.length > 0 && reqs.every((r) => programStatus(records, r) === 'pass')
}
