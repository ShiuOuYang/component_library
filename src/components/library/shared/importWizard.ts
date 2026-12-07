/**
 * 匯入精靈的純邏輯（ChptImportWizard 使用，也可以單獨拿來做後端以外的檢查）
 *
 * - parseCsv：RFC 4180（雙引號、跳脫的 ""、欄位內換行、CRLF、BOM），自動判斷 , ; Tab
 * - decodeText：先試 UTF-8，失敗改用 Big5（台灣的 Excel 另存 CSV 常是 Big5）
 * - toImportTable：第一個非空白列當標題，其餘為資料列（保留原始列號，錯誤訊息才對得上 Excel 的列）
 * - autoMapColumns：依 key / label / aliases 自動對應欄位（不分大小寫、忽略空白與 _ -）
 * - validateImport：型別轉換、必填、選項、唯一、自訂檢查
 */
import { zhTW, type ChptLocale } from './locale'

export type ImportFieldType = 'string' | 'number' | 'integer' | 'date' | 'boolean'

export interface ImportField {
  /** 匯入後資料的屬性名稱 */
  key: string
  /** 顯示名稱（也是範本的標題） */
  label: string
  required?: boolean
  /** 預設 'string' */
  type?: ImportFieldType
  /** 檔案標題的其他寫法（自動對應用），例如 ['Line', '線別'] */
  aliases?: readonly string[]
  /** 只能是這些值（不分大小寫，轉成這裡的寫法） */
  options?: readonly string[]
  /** 同一個檔案裡不能重複 */
  unique?: boolean
  /** 範本裡的範例值 */
  example?: string
  /** 自訂檢查：回傳錯誤訊息字串或 false 表示錯誤 */
  validate?: (value: unknown, row: Record<string, unknown>) => string | boolean | null | undefined
}

export interface ImportTableRow {
  /** 在原始檔案的列號（1 起算，含標題列） */
  line: number
  cells: string[]
}

export interface ImportTable {
  headers: string[]
  rows: ImportTableRow[]
}

/** 欄位 key → 檔案欄位索引（null：不匯入） */
export type ImportMapping = Record<string, number | null>

export interface ImportRowResult {
  line: number
  values: Record<string, unknown>
  /** 欄位 key → 錯誤訊息 */
  errors: Record<string, string>
  valid: boolean
}

export type ImportMessages = ChptLocale['importWizard']['validation']

/** 自動判斷分隔字元：看第一列（引號外）哪個最多 */
export function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { ',': 0, ';': 0, '\t': 0 }
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (ch === '"') quoted = !quoted
    else if (!quoted && (ch === '\n' || ch === '\r')) break
    else if (!quoted && ch in counts) counts[ch]++
  }
  let best = ','
  for (const d of [';', '\t']) if (counts[d] > counts[best]) best = d
  return best
}

/** 解析 CSV 成二維字串陣列 */
export function parseCsv(input: string, delimiter?: string): string[][] {
  const text = input.charCodeAt(0) === 0xfeff ? input.slice(1) : input
  const sep = delimiter ?? detectDelimiter(text)
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  let i = 0
  while (i < text.length) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i += 2
          continue
        }
        quoted = false
      } else cell += ch
      i++
      continue
    }
    if (ch === '"' && cell === '') quoted = true
    else if (ch === sep) {
      row.push(cell)
      cell = ''
    } else if (ch === '\r' || ch === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
      if (ch === '\r' && text[i + 1] === '\n') i++
    } else cell += ch
    i++
  }
  if (cell !== '' || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows
}

/** 位元組轉文字：UTF-8 失敗時改用 Big5 */
export function decodeText(bytes: Uint8Array, encoding: string = 'auto'): string {
  if (encoding !== 'auto') return new TextDecoder(encoding).decode(bytes)
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    try {
      return new TextDecoder('big5').decode(bytes)
    } catch {
      return new TextDecoder('utf-8').decode(bytes)
    }
  }
}

const isBlank = (cells: readonly unknown[]) => cells.every((c) => cellText(c).trim() === '')

/** 儲存格 → 文字；Excel 的日期（Date）轉成 YYYY-MM-DD（有時間才加時間） */
export function cellText(v: unknown): string {
  if (v == null) return ''
  if (v instanceof Date) {
    if (Number.isNaN(v.getTime())) return ''
    const d = `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`
    const [h, m, s] = [v.getHours(), v.getMinutes(), v.getSeconds()]
    if (!h && !m && !s) return d
    return `${d} ${pad(h)}:${pad(m)}${s ? `:${pad(s)}` : ''}`
  }
  return String(v)
}

/** 二維陣列 → 標題 + 資料列（略過空白列，保留原始列號；lineOffset：矩陣第一列在檔案裡的前面還有幾列） */
export function toImportTable(matrix: readonly (readonly unknown[])[], lineOffset = 0): ImportTable {
  let h = 0
  while (h < matrix.length && isBlank(matrix[h])) h++
  if (h >= matrix.length) return { headers: [], rows: [] }
  const headers = matrix[h].map((c) => cellText(c).trim())
  const rows: ImportTableRow[] = []
  for (let i = h + 1; i < matrix.length; i++) {
    const r = matrix[i]
    if (isBlank(r)) continue
    rows.push({ line: i + 1 + lineOffset, cells: r.map(cellText) })
  }
  // 標題後面整欄都是空的（Excel 常見）：去掉
  let width = headers.length
  while (width > 0 && headers[width - 1] === '' && rows.every((r) => !r.cells[width - 1]?.trim())) width--
  return { headers: headers.slice(0, width), rows }
}

const norm = (s: string) => s.trim().toLowerCase().replace(/[\s_\-\u3000]+/g, '')

/** 依 key / label / aliases 自動對應；每個檔案欄位只用一次 */
export function autoMapColumns(headers: readonly string[], fields: readonly ImportField[]): ImportMapping {
  const used = new Set<number>()
  const normalized = headers.map(norm)
  const mapping: ImportMapping = {}
  for (const f of fields) {
    const names = [f.key, f.label, ...(f.aliases ?? [])].map(norm).filter(Boolean)
    const idx = normalized.findIndex((h, i) => !used.has(i) && h !== '' && names.includes(h))
    mapping[f.key] = idx === -1 ? null : idx
    if (idx !== -1) used.add(idx)
  }
  return mapping
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/** 2024-01-31、2024/1/31、2024.01.31（可加時間）→ 'YYYY-MM-DD'（或 'YYYY-MM-DD HH:mm[:ss]'）；不合法回傳 null */
export function normalizeDate(raw: string): string | null {
  const m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(raw.trim())
  if (!m) return null
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(y, mo - 1, d)
  if (date.getFullYear() !== y || date.getMonth() !== mo - 1 || date.getDate() !== d) return null
  const out = `${m[1]}-${pad(mo)}-${pad(d)}`
  if (m[4] == null) return out
  const [hh, mm] = [Number(m[4]), Number(m[5])]
  const ss = m[6] == null ? null : Number(m[6])
  if (hh > 23 || mm > 59 || (ss != null && ss > 59)) return null
  return `${out} ${pad(hh)}:${pad(mm)}${ss == null ? '' : `:${pad(ss)}`}`
}

interface Converted {
  value: unknown
  error?: string
}

function convert(raw: string, field: ImportField, msg: ImportMessages): Converted {
  const s = raw.trim()
  if (s === '') return field.required ? { value: null, error: msg.required } : { value: null }
  switch (field.type ?? 'string') {
    case 'number':
    case 'integer': {
      const n = Number(s.replace(/,(?=\d{3}(\D|$))/g, ''))
      if (!Number.isFinite(n)) return { value: s, error: msg.notNumber }
      if (field.type === 'integer' && !Number.isInteger(n)) return { value: s, error: msg.notInteger }
      return { value: n }
    }
    case 'date': {
      const d = normalizeDate(s)
      return d ? { value: d } : { value: s, error: msg.notDate }
    }
    case 'boolean': {
      const l = s.toLowerCase()
      if (['true', '1', 'y', 'yes', msg.booleanTrue.toLowerCase()].includes(l)) return { value: true }
      if (['false', '0', 'n', 'no', msg.booleanFalse.toLowerCase()].includes(l)) return { value: false }
      return { value: s, error: msg.notBoolean }
    }
    default:
      return { value: s }
  }
}

/** 套用對應、轉型並檢查每一列 */
export function validateImport(
  table: ImportTable,
  mapping: ImportMapping,
  fields: readonly ImportField[],
  messages: ImportMessages = zhTW.importWizard.validation,
): ImportRowResult[] {
  const out: ImportRowResult[] = table.rows.map((r) => {
    const values: Record<string, unknown> = {}
    const errors: Record<string, string> = {}
    for (const f of fields) {
      const col = mapping[f.key]
      const raw = col == null ? '' : (r.cells[col] ?? '')
      const c = convert(raw, f, messages)
      let value = c.value
      if (!c.error && value != null && f.options?.length) {
        const hit = f.options.find((o) => o.toLowerCase() === String(value).toLowerCase())
        if (hit === undefined) errors[f.key] = messages.invalidOption(f.options.join(messages.listSeparator))
        else value = hit
      }
      values[f.key] = value
      if (c.error) errors[f.key] = c.error
    }
    return { line: r.line, values, errors, valid: true }
  })

  // 唯一：同一個值第二次出現起標錯
  for (const f of fields) {
    if (!f.unique) continue
    const first = new Map<string, number>()
    for (const row of out) {
      const v = row.values[f.key]
      if (v == null || v === '' || row.errors[f.key]) continue
      const k = String(v).trim().toLowerCase()
      const at = first.get(k)
      if (at === undefined) first.set(k, row.line)
      else row.errors[f.key] = messages.duplicate(at)
    }
  }

  // 自訂檢查（轉型成功才跑，拿得到整列轉好的值）
  for (const row of out) {
    for (const f of fields) {
      if (!f.validate || row.errors[f.key]) continue
      const r = f.validate(row.values[f.key], row.values)
      if (typeof r === 'string' && r) row.errors[f.key] = r
      else if (r === false) row.errors[f.key] = messages.invalid
    }
    row.valid = Object.keys(row.errors).length === 0
  }
  return out
}

/** CSV 欄位跳脫 */
export function csvCell(v: unknown): string {
  const s = v == null ? '' : String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** 組 CSV 文字（含 BOM，Excel 才不會亂碼） */
export function toCsv(rows: readonly (readonly unknown[])[]): string {
  return '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n')
}
