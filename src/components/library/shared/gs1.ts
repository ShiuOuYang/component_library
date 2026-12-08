/**
 * GS1 條碼解析（GS1-128、GS1 DataMatrix、GS1 QR）
 *
 * 外箱、藥品、醫材上的條碼常常一次帶好幾個欄位：GTIN、批號、效期、序號、數量……
 * 用「應用識別碼（AI）」串在一起，例如：
 *
 *   (01)09501101530003(17)261231(10)AB-123
 *   ]d2 01 09501101530003 17 261231 10 AB-123 <GS> 21 SN0001   ← 實際掃到的（沒有括號，可變長度欄位後接 GS）
 *
 * parseGs1(raw) 兩種格式都吃：
 * - 掃描槍送出的原始字串：開頭的符號識別碼（]C1、]d2、]Q3、]e0）自動去掉；可變長度欄位以 GS（\x1d）分隔。
 *   很多掃描槍在鍵盤模式下送不出 GS，會改成別的字元（例如 ~ 或 |），用 separator 指定
 * - 人看的格式：(01)09501101530003(10)AB-123
 *
 * 結果包含每個欄位（AI、名稱、原始值、轉好的值），以及常用欄位的捷徑（gtin、lot、expiry、serial…）。
 * GTIN / SSCC / GLN 會檢查檢查碼；日期 YYMMDD 轉成 'YYYY-MM-DD'（日為 00 時是該月最後一天）；
 * 310n 這類帶小數位的數值轉成數字。
 */

export type Gs1Format = 'numeric' | 'alphanumeric' | 'date' | 'decimal'

export interface Gs1AiDefinition {
  /** 欄位代號（常用欄位有捷徑屬性） */
  key: string
  /** 英文名稱（GS1 data title） */
  title: string
  format: Gs1Format
  /** 固定長度（不含 AI）；可變長度時為最大長度 */
  length: number
  fixed: boolean
  /** 有檢查碼（mod 10） */
  checkDigit?: boolean
  /** decimal：單位 */
  unit?: string
}

export interface Gs1Element {
  ai: string
  key: string
  title: string
  /** 條碼裡的原始值 */
  raw: string
  /** 轉好的值：日期 'YYYY-MM-DD'、decimal 為數字、其他為字串 */
  value: string | number
  /** 檢查碼正確（沒有檢查碼的欄位一律 true） */
  valid: boolean
  unit?: string
}

export type Gs1ErrorCode = 'empty' | 'unknown-ai' | 'too-short' | 'too-long' | 'invalid-format' | 'invalid-date' | 'check-digit' | 'duplicate-ai'

export interface Gs1Error {
  code: Gs1ErrorCode
  ai?: string
  /** 出錯的位置（去掉符號識別碼之後的字元索引） */
  at: number
}

export interface Gs1Result {
  /** 全部解析成功且檢查碼正確 */
  ok: boolean
  elements: Gs1Element[]
  errors: Gs1Error[]
  /** 符號識別碼（]C1 等），沒有時為空字串 */
  symbology: string
  gtin?: string
  lot?: string
  serial?: string
  /** 效期 'YYYY-MM-DD'（AI 17） */
  expiry?: string
  /** 製造日期（AI 11） */
  productionDate?: string
  /** 數量（AI 30 或 37） */
  quantity?: number
  sscc?: string
}

export interface ParseGs1Options {
  /** 掃描槍用來代替 GS 的字元（例如 '~'、'|'）；預設只認 \x1d */
  separator?: string
  /** 日期年份換算的基準年（預設今年）：與基準差 50 年以上時視為上 / 下個世紀 */
  referenceYear?: number
}

export const GS1_GS = '\x1d'

const def = (key: string, title: string, format: Gs1Format, length: number, fixed: boolean, extra: Partial<Gs1AiDefinition> = {}): Gs1AiDefinition => ({
  key,
  title,
  format,
  length,
  fixed,
  ...extra,
})

/** 常用的 AI（其餘 AI 會回報 unknown-ai） */
const AI_TABLE: Record<string, Gs1AiDefinition> = {
  '00': def('sscc', 'SSCC', 'numeric', 18, true, { checkDigit: true }),
  '01': def('gtin', 'GTIN', 'numeric', 14, true, { checkDigit: true }),
  '02': def('content', 'CONTENT', 'numeric', 14, true, { checkDigit: true }),
  '10': def('lot', 'BATCH/LOT', 'alphanumeric', 20, false),
  '11': def('productionDate', 'PROD DATE', 'date', 6, true),
  '12': def('dueDate', 'DUE DATE', 'date', 6, true),
  '13': def('packDate', 'PACK DATE', 'date', 6, true),
  '15': def('bestBefore', 'BEST BEFORE', 'date', 6, true),
  '16': def('sellBy', 'SELL BY', 'date', 6, true),
  '17': def('expiry', 'USE BY OR EXPIRY', 'date', 6, true),
  '20': def('variant', 'VARIANT', 'numeric', 2, true),
  '21': def('serial', 'SERIAL', 'alphanumeric', 20, false),
  '22': def('cpv', 'CPV', 'alphanumeric', 20, false),
  '240': def('additionalId', 'ADDITIONAL ID', 'alphanumeric', 30, false),
  '241': def('customerPartNo', 'CUST. PART No.', 'alphanumeric', 30, false),
  '250': def('secondarySerial', 'SECONDARY SERIAL', 'alphanumeric', 30, false),
  '30': def('quantity', 'VAR. COUNT', 'numeric', 8, false),
  '37': def('count', 'COUNT', 'numeric', 8, false),
  '400': def('orderNumber', 'ORDER NUMBER', 'alphanumeric', 30, false),
  '401': def('ginc', 'GINC', 'alphanumeric', 30, false),
  '402': def('gsin', 'GSIN', 'numeric', 17, true, { checkDigit: true }),
  '403': def('route', 'ROUTE', 'alphanumeric', 30, false),
  '410': def('shipTo', 'SHIP TO LOC', 'numeric', 13, true, { checkDigit: true }),
  '411': def('billTo', 'BILL TO', 'numeric', 13, true, { checkDigit: true }),
  '412': def('purchaseFrom', 'PURCHASE FROM', 'numeric', 13, true, { checkDigit: true }),
  '413': def('shipFor', 'SHIP FOR LOC', 'numeric', 13, true, { checkDigit: true }),
  '414': def('location', 'LOC No.', 'numeric', 13, true, { checkDigit: true }),
  '415': def('payTo', 'PAY TO', 'numeric', 13, true, { checkDigit: true }),
  '420': def('shipToPostal', 'SHIP TO POST', 'alphanumeric', 20, false),
  '422': def('origin', 'ORIGIN', 'numeric', 3, true),
  '7003': def('expiryTime', 'EXPIRY TIME', 'numeric', 10, true),
  '8020': def('refNo', 'REF No.', 'alphanumeric', 25, false),
  '90': def('internal', 'INTERNAL', 'alphanumeric', 30, false),
}
for (let n = 91; n <= 99; n++) AI_TABLE[String(n)] = def(`internal${n}`, 'INTERNAL', 'alphanumeric', 90, false)

/** 帶小數位的計量 AI（310n–369n 的常用部分）：前三碼 → 名稱與單位 */
const DECIMAL_AIS: Record<string, { key: string; title: string; unit: string }> = {
  '310': { key: 'netWeightKg', title: 'NET WEIGHT (kg)', unit: 'kg' },
  '311': { key: 'lengthM', title: 'LENGTH (m)', unit: 'm' },
  '312': { key: 'widthM', title: 'WIDTH (m)', unit: 'm' },
  '313': { key: 'heightM', title: 'HEIGHT (m)', unit: 'm' },
  '314': { key: 'areaM2', title: 'AREA (m2)', unit: 'm2' },
  '315': { key: 'netVolumeL', title: 'NET VOLUME (l)', unit: 'l' },
  '316': { key: 'netVolumeM3', title: 'NET VOLUME (m3)', unit: 'm3' },
  '330': { key: 'grossWeightKg', title: 'GROSS WEIGHT (kg)', unit: 'kg' },
}

/** 依 GS1 規範，這些開頭的 AI 長度固定（不需要 GS 結尾） */
const PREDEFINED_PREFIX = ['00', '01', '02', '03', '04', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '31', '32', '33', '34', '35', '36', '41']

/** 找出字串開頭的 AI */
export function lookupGs1Ai(text: string): (Gs1AiDefinition & { ai: string }) | null {
  const dec = DECIMAL_AIS[text.slice(0, 3)]
  if (dec && /^\d$/.test(text.charAt(3))) {
    return { ai: text.slice(0, 4), key: dec.key, title: dec.title, format: 'decimal', length: 6, fixed: true, unit: dec.unit }
  }
  for (const len of [2, 3, 4]) {
    const ai = text.slice(0, len)
    if (ai.length === len && AI_TABLE[ai]) return { ai, ...AI_TABLE[ai] }
  }
  return null
}

/** mod 10 檢查碼（GTIN、SSCC、GLN 共用）：傳入不含檢查碼的數字 */
export function gs1CheckDigit(digits: string): number {
  if (!/^\d+$/.test(digits)) throw new Error(`Not digits: "${digits}"`)
  let sum = 0
  for (let i = digits.length - 1, w = 3; i >= 0; i--, w = w === 3 ? 1 : 3) sum += Number(digits[i]) * w
  return (10 - (sum % 10)) % 10
}

/** 整串（含檢查碼）是否正確 */
export function isValidGs1Number(code: string): boolean {
  if (!/^\d{2,}$/.test(code)) return false
  return gs1CheckDigit(code.slice(0, -1)) === Number(code[code.length - 1])
}

/** GTIN-8 / 12 / 13 / 14 檢查碼是否正確 */
export function isValidGtin(code: string): boolean {
  return [8, 12, 13, 14].includes(code.length) && isValidGs1Number(code)
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** YYMMDD → 'YYYY-MM-DD'；日 00 表示該月最後一天。不合法時 null */
export function parseGs1Date(yymmdd: string, referenceYear = new Date().getFullYear()): string | null {
  const m = /^(\d{2})(\d{2})(\d{2})$/.exec(yymmdd)
  if (!m) return null
  const yy = Number(m[1])
  const month = Number(m[2])
  let day = Number(m[3])
  if (month < 1 || month > 12) return null
  // 以基準年為中心的 100 年視窗
  const century = Math.floor(referenceYear / 100) * 100
  let year = century + yy
  if (year - referenceYear >= 50) year -= 100
  else if (referenceYear - year > 50) year += 100
  const last = new Date(year, month, 0).getDate()
  if (day === 0) day = last
  if (day > last) return null
  return `${year}-${pad(month)}-${pad(day)}`
}

const SYMBOLOGY = /^\][A-Za-z]\d/

function hasControlChar(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    if (c < 0x20 || c === 0x7f) return true
  }
  return false
}

const stripGs = (text: string): string => text.split(GS1_GS).join('')

function convert(d: Gs1AiDefinition & { ai: string }, raw: string, referenceYear: number | undefined): { value: string | number; error?: Gs1ErrorCode } {
  if (d.format === 'numeric' && !/^\d+$/.test(raw)) return { value: raw, error: 'invalid-format' }
  if (d.format === 'decimal') {
    if (!/^\d{6}$/.test(raw)) return { value: raw, error: 'invalid-format' }
    const places = Number(d.ai[3])
    return { value: Number(raw) / 10 ** places }
  }
  if (d.format === 'date') {
    const date = parseGs1Date(raw, referenceYear)
    return date ? { value: date } : { value: raw, error: 'invalid-date' }
  }
  if (d.format === 'alphanumeric' && hasControlChar(raw)) return { value: raw, error: 'invalid-format' }
  if (d.key === 'quantity' || d.key === 'count') return { value: Number(raw) }
  return { value: raw }
}

/** 解析 GS1 條碼字串 */
export function parseGs1(input: string, options: ParseGs1Options = {}): Gs1Result {
  const result: Gs1Result = { ok: false, elements: [], errors: [], symbology: '' }
  let text = (input ?? '').replace(/[\r\n]+$/, '')
  const sym = SYMBOLOGY.exec(text)
  if (sym) {
    result.symbology = sym[0]
    text = text.slice(sym[0].length)
  }
  if (options.separator) text = text.split(options.separator).join(GS1_GS)
  if (!stripGs(text).trim()) {
    result.errors.push({ code: 'empty', at: 0 })
    return result
  }

  const push = (d: Gs1AiDefinition & { ai: string }, raw: string, at: number): void => {
    if (result.elements.some((e) => e.ai === d.ai)) result.errors.push({ code: 'duplicate-ai', ai: d.ai, at })
    const { value, error } = convert(d, raw, options.referenceYear)
    if (error) result.errors.push({ code: error, ai: d.ai, at })
    const valid = !d.checkDigit || isValidGs1Number(raw)
    if (!valid) result.errors.push({ code: 'check-digit', ai: d.ai, at })
    result.elements.push({ ai: d.ai, key: d.key, title: d.title, raw, value, valid, ...(d.unit ? { unit: d.unit } : {}) })
  }

  if (text.trimStart().startsWith('(')) {
    // 人看的格式：(AI)值(AI)值
    const re = /\((\d{2,4})\)([^(]*)/g
    let m: RegExpExecArray | null
    let consumed = text.length - text.trimStart().length
    while ((m = re.exec(text))) {
      if (m.index !== consumed) break
      consumed = m.index + m[0].length
      const raw = stripGs(m[2]).trim()
      const d = lookupGs1Ai(m[1])
      if (!d || d.ai !== m[1]) {
        result.errors.push({ code: 'unknown-ai', ai: m[1], at: m.index })
        continue
      }
      if (d.fixed && raw.length < d.length) result.errors.push({ code: 'too-short', ai: d.ai, at: m.index })
      else if (raw.length > d.length) result.errors.push({ code: 'too-long', ai: d.ai, at: m.index })
      push(d, raw, m.index)
    }
    if (consumed < text.trimEnd().length) result.errors.push({ code: 'invalid-format', at: consumed })
  } else {
    // 原始格式：AI 緊接著值；可變長度的值以 GS 結尾
    let i = 0
    while (i < text.length) {
      if (text[i] === GS1_GS) {
        i++
        continue
      }
      const d = lookupGs1Ai(text.slice(i, i + 4))
      if (!d) {
        result.errors.push({ code: 'unknown-ai', ai: text.slice(i, i + 2), at: i })
        break
      }
      const start = i + d.ai.length
      const predefined = PREDEFINED_PREFIX.includes(d.ai.slice(0, 2))
      let raw: string
      if (d.fixed && predefined) {
        raw = text.slice(start, start + d.length)
        if (raw.includes(GS1_GS) || raw.length < d.length) {
          result.errors.push({ code: 'too-short', ai: d.ai, at: i })
          raw = raw.split(GS1_GS)[0]
          i = start + raw.length
        } else {
          i = start + d.length
        }
      } else {
        const gs = text.indexOf(GS1_GS, start)
        const end = gs === -1 ? text.length : gs
        raw = text.slice(start, end)
        i = end
        if (raw.length > d.length) result.errors.push({ code: 'too-long', ai: d.ai, at: start })
        else if (d.fixed && raw.length < d.length) result.errors.push({ code: 'too-short', ai: d.ai, at: start })
      }
      push(d, raw, start)
    }
  }

  for (const e of result.elements) {
    if (e.key === 'gtin') result.gtin = e.raw
    else if (e.key === 'lot') result.lot = e.raw
    else if (e.key === 'serial') result.serial = e.raw
    else if (e.key === 'sscc') result.sscc = e.raw
    else if (e.key === 'expiry' && typeof e.value === 'string' && e.value.includes('-')) result.expiry = e.value
    else if (e.key === 'productionDate' && typeof e.value === 'string' && e.value.includes('-')) result.productionDate = e.value
    else if ((e.key === 'quantity' || e.key === 'count') && typeof e.value === 'number') result.quantity = e.value
  }
  result.ok = result.errors.length === 0 && result.elements.length > 0
  return result
}

/** 轉成人看的格式：(01)09501101530003(10)AB-123 */
export function formatGs1(elements: readonly Pick<Gs1Element, 'ai' | 'raw'>[]): string {
  return elements.map((e) => `(${e.ai})${e.raw}`).join('')
}

/** 組出條碼要用的原始字串（可變長度欄位後面補 GS；固定長度的排前面比較省空間，這裡照給的順序） */
export function buildGs1(elements: readonly Pick<Gs1Element, 'ai' | 'raw'>[], separator = GS1_GS): string {
  return elements
    .map((e, i) => {
      const d = lookupGs1Ai(e.ai)
      const needsGs = !d || !(d.fixed && PREDEFINED_PREFIX.includes(e.ai.slice(0, 2)))
      return `${e.ai}${e.raw}${needsGs && i < elements.length - 1 ? separator : ''}`
    })
    .join('')
}
