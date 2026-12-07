/**
 * 文字比對（ChptTextDiff 使用，也可以單獨用）
 *
 * - diffSequence：Myers O((N+M)D) 差異演算法，先去掉前後相同的部分；差異太大時（超過 maxEdits）退回「整段刪除＋整段新增」
 * - diffText：逐行比對；相鄰的刪除＋新增配對成「修改」，再逐字比對標出行內差異
 *   （英數字以單字為單位、中文以字為單位；兩行差太多時不標行內差異，避免滿滿碎片）
 * - diffHunks：只顯示變更與前後幾行，其餘摺疊
 */

export type DiffOpType = 'equal' | 'insert' | 'delete'

export interface DiffOp {
  type: DiffOpType
  /** 在 a 的索引（insert 時為 -1） */
  a: number
  /** 在 b 的索引（delete 時為 -1） */
  b: number
}

export interface TextDiffPart {
  text: string
  changed: boolean
}

export type TextDiffLineType = 'equal' | 'added' | 'removed' | 'changed'

export interface TextDiffLine {
  type: TextDiffLineType
  /** 左邊（修改前）行號，1 起算 */
  leftNo: number | null
  rightNo: number | null
  left: string | null
  right: string | null
  /** 修改的行：行內差異 */
  leftParts?: TextDiffPart[]
  rightParts?: TextDiffPart[]
}

export interface TextDiffOptions {
  /** 比對時忽略空白的多寡與行首尾空白 */
  ignoreWhitespace?: boolean
  ignoreCase?: boolean
  /** 差異步數上限，超過就不再細算（預設 2000） */
  maxEdits?: number
}

export interface TextDiffStats {
  added: number
  removed: number
  changed: number
}

/** 兩段序列的差異（編輯腳本） */
export function diffSequence<T>(a: readonly T[], b: readonly T[], equals: (x: T, y: T) => boolean = Object.is, maxEdits = 2000): DiffOp[] {
  let start = 0
  while (start < a.length && start < b.length && equals(a[start], b[start])) start++
  let endA = a.length
  let endB = b.length
  while (endA > start && endB > start && equals(a[endA - 1], b[endB - 1])) {
    endA--
    endB--
  }
  const ops: DiffOp[] = []
  for (let i = 0; i < start; i++) ops.push({ type: 'equal', a: i, b: i })
  for (const op of myers(a.slice(start, endA), b.slice(start, endB), equals, maxEdits)) {
    ops.push({ type: op.type, a: op.a < 0 ? -1 : op.a + start, b: op.b < 0 ? -1 : op.b + start })
  }
  for (let i = 0; i < a.length - endA; i++) ops.push({ type: 'equal', a: endA + i, b: endB + i })
  return ops
}

function myers<T>(a: readonly T[], b: readonly T[], equals: (x: T, y: T) => boolean, maxEdits: number): DiffOp[] {
  const n = a.length
  const m = b.length
  const fallback = (): DiffOp[] => [
    ...a.map((_, i): DiffOp => ({ type: 'delete', a: i, b: -1 })),
    ...b.map((_, j): DiffOp => ({ type: 'insert', a: -1, b: j })),
  ]
  if (!n || !m) return fallback()
  const max = n + m
  const offset = max
  const v = new Int32Array(2 * max + 2)
  // trace[d] 存第 d 步開始前、k ∈ [-d, d] 的 v（只存用得到的範圍，記憶體 O(D²)）
  const trace: Int32Array[] = []
  let done = false
  for (let d = 0; d <= max && !done; d++) {
    if (d > maxEdits) return fallback()
    trace.push(v.slice(offset - d, offset + d + 1))
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1]) ? v[offset + k + 1] : v[offset + k - 1] + 1
      let y = x - k
      while (x < n && y < m && equals(a[x], b[y])) {
        x++
        y++
      }
      v[offset + k] = x
      if (x >= n && y >= m) {
        done = true
        break
      }
    }
  }
  const ops: DiffOp[] = []
  let x = n
  let y = m
  for (let d = trace.length - 1; d >= 0; d--) {
    const tv = trace[d]
    const at = (k: number) => tv[k + d] ?? 0
    const k = x - y
    const prevK = k === -d || (k !== d && at(k - 1) < at(k + 1)) ? k + 1 : k - 1
    const prevX = at(prevK)
    const prevY = prevX - prevK
    while (x > prevX && y > prevY) {
      ops.push({ type: 'equal', a: x - 1, b: y - 1 })
      x--
      y--
    }
    if (d > 0) {
      if (x === prevX) ops.push({ type: 'insert', a: -1, b: y - 1 })
      else ops.push({ type: 'delete', a: x - 1, b: -1 })
    }
    x = prevX
    y = prevY
  }
  return ops.reverse()
}

/** 文字切成行（結尾的換行不算一行） */
export function splitLines(text: string): string[] {
  if (!text) return []
  const lines = text.split(/\r\n|\r|\n/)
  if (lines[lines.length - 1] === '') lines.pop()
  return lines
}

/** 行內比對的切詞：英數字一個單字、空白一段、其他（中文、標點）一個字 */
export function tokenize(line: string): string[] {
  return line.match(/[A-Za-z0-9_]+|\s+|[\s\S]/gu) ?? []
}

function normalizer(o: TextDiffOptions): (s: string) => string {
  return (s) => {
    let r = s
    if (o.ignoreWhitespace) r = r.replace(/\s+/g, ' ').trim()
    if (o.ignoreCase) r = r.toLowerCase()
    return r
  }
}

/** 兩行的行內差異；相似度太低時回傳 null（整行標示即可） */
export function diffInline(left: string, right: string, options: TextDiffOptions = {}): { left: TextDiffPart[]; right: TextDiffPart[] } | null {
  const norm = normalizer(options)
  const ta = tokenize(left)
  const tb = tokenize(right)
  const ops = diffSequence(ta, tb, (x, y) => norm(x) === norm(y) || (!!options.ignoreWhitespace && /^\s+$/.test(x) && /^\s+$/.test(y)), 500)
  let same = 0
  const lp: TextDiffPart[] = []
  const rp: TextDiffPart[] = []
  const push = (parts: TextDiffPart[], text: string, changed: boolean) => {
    const last = parts[parts.length - 1]
    if (last && last.changed === changed) last.text += text
    else parts.push({ text, changed })
  }
  for (const op of ops) {
    if (op.type === 'equal') {
      same += ta[op.a].length
      push(lp, ta[op.a], false)
      push(rp, tb[op.b], false)
    } else if (op.type === 'delete') push(lp, ta[op.a], true)
    else push(rp, tb[op.b], true)
  }
  const longest = Math.max(left.length, right.length)
  // 相同的字不到一半：拆成碎片反而難讀，整行標示就好
  if (longest > 0 && same / longest < 0.5) return null
  return { left: lp, right: rp }
}

/** 逐行比對 */
export function diffText(left: string, right: string, options: TextDiffOptions = {}): TextDiffLine[] {
  const a = splitLines(left)
  const b = splitLines(right)
  const norm = normalizer(options)
  const na = a.map(norm)
  const nb = b.map(norm)
  const ops = diffSequence(
    na.map((_, i) => i),
    nb.map((_, j) => j),
    (i, j) => na[i] === nb[j],
    options.maxEdits ?? 2000,
  )
  const out: TextDiffLine[] = []
  let i = 0
  while (i < ops.length) {
    const op = ops[i]
    if (op.type === 'equal') {
      out.push({ type: 'equal', leftNo: op.a + 1, rightNo: op.b + 1, left: a[op.a], right: b[op.b] })
      i++
      continue
    }
    // 一段連續的刪除 / 新增：依序配對成修改，多出來的維持刪除或新增
    const dels: number[] = []
    const ins: number[] = []
    while (i < ops.length && ops[i].type !== 'equal') {
      if (ops[i].type === 'delete') dels.push(ops[i].a)
      else ins.push(ops[i].b)
      i++
    }
    const pairs = Math.min(dels.length, ins.length)
    for (let p = 0; p < pairs; p++) {
      const l = a[dels[p]]
      const r = b[ins[p]]
      const inline = diffInline(l, r, options)
      out.push({
        type: 'changed',
        leftNo: dels[p] + 1,
        rightNo: ins[p] + 1,
        left: l,
        right: r,
        leftParts: inline?.left ?? [{ text: l, changed: true }],
        rightParts: inline?.right ?? [{ text: r, changed: true }],
      })
    }
    for (const d of dels.slice(pairs)) out.push({ type: 'removed', leftNo: d + 1, rightNo: null, left: a[d], right: null })
    for (const n of ins.slice(pairs)) out.push({ type: 'added', leftNo: null, rightNo: n + 1, left: null, right: b[n] })
  }
  return out
}

export function diffStats(lines: readonly TextDiffLine[]): TextDiffStats {
  const s: TextDiffStats = { added: 0, removed: 0, changed: 0 }
  for (const l of lines) {
    if (l.type === 'added') s.added++
    else if (l.type === 'removed') s.removed++
    else if (l.type === 'changed') s.changed++
  }
  return s
}

export type TextDiffItem =
  | { kind: 'line'; index: number }
  | { kind: 'gap'; from: number; to: number }

/**
 * 只保留變更與前後 context 行，其餘相同的行摺成 gap（from..to，含頭不含尾）
 * 只摺 2 行以上（摺 1 行還要多一列按鈕，沒有意義）
 */
export function diffHunks(lines: readonly TextDiffLine[], context = 3): TextDiffItem[] {
  const keep = new Array<boolean>(lines.length).fill(false)
  lines.forEach((l, i) => {
    if (l.type === 'equal') return
    for (let j = Math.max(0, i - context); j <= Math.min(lines.length - 1, i + context); j++) keep[j] = true
  })
  const out: TextDiffItem[] = []
  let i = 0
  while (i < lines.length) {
    if (keep[i]) {
      out.push({ kind: 'line', index: i })
      i++
      continue
    }
    let j = i
    while (j < lines.length && !keep[j]) j++
    if (j - i >= 2) out.push({ kind: 'gap', from: i, to: j })
    else for (let k = i; k < j; k++) out.push({ kind: 'line', index: k })
    i = j
  }
  return out
}

/** 變更區塊的起始行索引（上一處 / 下一處變更用） */
export function changeStarts(lines: readonly TextDiffLine[]): number[] {
  const out: number[] = []
  lines.forEach((l, i) => {
    if (l.type !== 'equal' && (i === 0 || lines[i - 1].type === 'equal')) out.push(i)
  })
  return out
}
