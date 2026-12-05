/**
 * 密碼強度評估（純函式，不碰 DOM）
 *
 * 分數 0–4（太弱 / 弱 / 普通 / 強 / 很強），依「猜中需要的嘗試次數」粗估：
 * - 字元集大小（有小寫 26、大寫 26、數字 10、符號 33）× 長度 → 位元數
 * - 常見密碼、連續字元（1234、abcd、qwer）、重複字元（aaa）會扣分並給提醒
 * - 未達最短長度最多「弱」
 *
 * 這是給使用者的即時回饋，不是安全保證；伺服器端仍要檢查（例如比對外洩密碼清單）。
 */

export type PasswordRequirement = 'lower' | 'upper' | 'digit' | 'symbol'
export type PasswordWarning = 'common' | 'sequence' | 'repeat' | 'short'

export interface PasswordRule {
  /** 識別值 */
  key: string
  /** 顯示文字 */
  label?: string
  /** 是否符合 */
  test: (value: string) => boolean
}

export interface PasswordCheck {
  key: string
  label?: string
  met: boolean
}

export interface PasswordStrengthResult {
  /** 0–4；空字串也是 0 */
  score: 0 | 1 | 2 | 3 | 4
  /** 估算的位元數（扣分後） */
  bits: number
  /** 規則檢查（長度 + requirements + 自訂規則） */
  checks: PasswordCheck[]
  /** 提醒 */
  warnings: PasswordWarning[]
  /** 規則全部符合且 score ≥ minScore */
  valid: boolean
}

export interface PasswordStrengthOptions {
  /** 最短長度（預設 8） */
  minLength?: number
  /** 必須包含的字元種類（預設小寫、大寫、數字） */
  requirements?: readonly PasswordRequirement[]
  /** 額外規則（例如不可包含帳號） */
  rules?: readonly PasswordRule[]
  /** valid 需要的最低分數（預設 2：普通） */
  minScore?: number
  /** 額外的常見密碼 / 禁用字（例如公司名稱），不分大小寫 */
  blocklist?: readonly string[]
}

const CLASS_TEST: Record<PasswordRequirement, RegExp> = {
  lower: /[a-z]/,
  upper: /[A-Z]/,
  digit: /[0-9]/,
  symbol: /[^A-Za-z0-9\s]/,
}
const CLASS_SIZE: Record<PasswordRequirement, number> = { lower: 26, upper: 26, digit: 10, symbol: 33 }

/** 最常見的密碼（小寫比對；整串或去掉結尾數字 / 符號後相同都算） */
const COMMON = new Set([
  'password', 'passw0rd', 'p@ssw0rd', 'p@ssword', '123456', '1234567', '12345678', '123456789', '1234567890',
  '111111', '000000', '123123', 'abc123', 'qwerty', 'qwerty123', 'qwertyuiop', '1q2w3e4r', '1qaz2wsx', 'zaq12wsx',
  'iloveyou', 'admin', 'administrator', 'welcome', 'letmein', 'monkey', 'dragon', 'sunshine', 'princess', 'football',
  'baseball', 'master', 'login', 'test', 'guest', 'root', 'changeme', 'secret', 'asdfgh', 'asdfghjkl', 'zxcvbn',
])

const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890']

/** 連續字元（遞增或遞減，含鍵盤列）長度 ≥ 4 的總長 */
function sequenceLength(v: string): number {
  const s = v.toLowerCase()
  let total = 0
  let run = 1
  let dir = 0
  const step = (a: string, b: string): number => {
    const d = b.charCodeAt(0) - a.charCodeAt(0)
    if ((d === 1 || d === -1) && /[a-z0-9]/.test(a) && /[a-z0-9]/.test(b)) return d
    for (const row of KEYBOARD_ROWS) {
      const i = row.indexOf(a)
      if (i >= 0 && row[i + 1] === b) return 2
      if (i > 0 && row[i - 1] === b) return -2
    }
    return 0
  }
  for (let i = 1; i <= s.length; i++) {
    const d = i < s.length ? step(s[i - 1], s[i]) : 0
    if (d !== 0 && (dir === 0 || d === dir)) {
      run++
      dir = d
    } else {
      if (run >= 4) total += run
      run = d !== 0 ? 2 : 1
      dir = d
    }
  }
  return total
}

/** 同一字元連續 ≥ 3 次的總長 */
function repeatLength(v: string): number {
  let total = 0
  const re = /(.)\1{2,}/g
  for (const m of v.matchAll(re)) total += m[0].length
  return total
}

function isCommon(v: string, blocklist: readonly string[]): boolean {
  const s = v.toLowerCase()
  const core = s.replace(/[\d\W_]+$/, '')
  if (COMMON.has(s) || (core.length >= 4 && COMMON.has(core))) return true
  return blocklist.some((w) => w && s.includes(w.toLowerCase()))
}

export function passwordStrength(value: string | null | undefined, options: PasswordStrengthOptions = {}): PasswordStrengthResult {
  const v = value ?? ''
  const minLength = options.minLength ?? 8
  const requirements = options.requirements ?? ['lower', 'upper', 'digit']
  const length = [...v].length

  const checks: PasswordCheck[] = [{ key: 'length', met: length >= minLength }]
  for (const r of requirements) checks.push({ key: r, met: CLASS_TEST[r].test(v) })
  for (const r of options.rules ?? []) checks.push({ key: r.key, label: r.label, met: !!v && r.test(v) })

  if (!v) return { score: 0, bits: 0, checks, warnings: [], valid: false }

  let charset = 0
  for (const k of Object.keys(CLASS_TEST) as PasswordRequirement[]) if (CLASS_TEST[k].test(v)) charset += CLASS_SIZE[k]
  if ([...v].some((ch) => ch.charCodeAt(0) > 0x7f)) charset += 100 // 中文等非 ASCII 字元
  charset = Math.max(charset, 10)

  const warnings: PasswordWarning[] = []
  const seq = sequenceLength(v)
  const rep = repeatLength(v)
  if (seq) warnings.push('sequence')
  if (rep) warnings.push('repeat')
  // 連續 / 重複的部分幾乎沒有亂度：只算 1 個字
  const effective = Math.max(1, length - Math.max(0, seq - 1) - Math.max(0, rep - 1))
  let bits = effective * Math.log2(charset)

  const common = isCommon(v, options.blocklist ?? [])
  if (common) {
    warnings.unshift('common')
    bits = Math.min(bits, 10)
  }
  if (length < minLength) warnings.push('short')

  let score: PasswordStrengthResult['score'] = bits < 28 ? 0 : bits < 36 ? 1 : bits < 60 ? 2 : bits < 80 ? 3 : 4
  if (length < minLength && score > 1) score = 1
  if (common) score = 0

  const minScore = options.minScore ?? 2
  const valid = checks.every((c) => c.met) && score >= minScore
  return { score, bits: Math.round(bits * 10) / 10, checks, warnings, valid }
}
