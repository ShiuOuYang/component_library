/**
 * 欄位設定（顯示 / 順序 / 固定）的狀態與套用
 *
 * ```ts
 * const settings = ref<ColumnSettingsState | null>(null)
 * const shownColumns = computed(() => applyColumnSettings(columns, settings.value))
 * // <ChptColumnSettings v-model="settings" :columns="columns.map((c) => ({ key: c.key, label: c.title }))" />
 * // <ChptTable :columns="shownColumns" … />
 * ```
 * - 狀態只記 key，存進 localStorage 或後端都很小；欄位定義改了（新增、刪除欄）時 normalize 會補齊與清掉
 * - 新增的欄放在它在預設順序裡的前一欄後面，不會全部堆到最後
 */

export type ColumnPin = 'start' | 'end'

export interface ColumnSettingsColumn {
  key: string
  label: string
  /** 一定顯示、不能拖曳（例如工單號） */
  locked?: boolean
  /** 預設隱藏 */
  hidden?: boolean
  /** 預設固定在哪一側 */
  fixed?: ColumnPin
}

export interface ColumnSettingsState {
  /** 欄位順序（key） */
  order: string[]
  /** 隱藏的欄位（key） */
  hidden: string[]
  /** 固定的欄位；null 表示使用者取消固定（覆蓋表格欄位原本的 fixed） */
  fixed: Record<string, ColumnPin | null>
}

const isPin = (v: unknown): v is ColumnPin => v === 'start' || v === 'end'

/** 欄位的預設設定 */
export function defaultColumnSettings(columns: readonly ColumnSettingsColumn[]): ColumnSettingsState {
  const fixed: Record<string, ColumnPin | null> = {}
  for (const c of columns) if (isPin(c.fixed)) fixed[c.key] = c.fixed
  return {
    order: columns.map((c) => c.key),
    hidden: columns.filter((c) => c.hidden && !c.locked).map((c) => c.key),
    fixed,
  }
}

/**
 * 依目前的欄位定義整理設定：去掉不存在的欄、補上新欄、鎖定的欄不能隱藏、至少留 minVisible 欄顯示。
 * state 是 null（或讀不到的資料）時回傳預設值。
 */
export function normalizeColumnSettings(
  columns: readonly ColumnSettingsColumn[],
  state?: Partial<ColumnSettingsState> | null,
  minVisible = 1,
): ColumnSettingsState {
  const defaults = defaultColumnSettings(columns)
  if (!state || typeof state !== 'object') return ensureVisible(columns, defaults, minVisible)
  const known = new Map(columns.map((c) => [c.key, c]))

  const order: string[] = []
  const seen = new Set<string>()
  for (const k of Array.isArray(state.order) ? state.order : []) {
    if (typeof k === 'string' && known.has(k) && !seen.has(k)) {
      order.push(k)
      seen.add(k)
    }
  }
  // 新欄：放在預設順序裡前一欄的後面
  columns.forEach((c, i) => {
    if (seen.has(c.key)) return
    let at = 0
    for (let j = i - 1; j >= 0; j--) {
      const idx = order.indexOf(columns[j].key)
      if (idx !== -1) {
        at = idx + 1
        break
      }
    }
    order.splice(at, 0, c.key)
    seen.add(c.key)
  })

  const hidden = Array.isArray(state.hidden)
    ? [...new Set(state.hidden.filter((k): k is string => typeof k === 'string' && known.has(k) && !known.get(k)!.locked))]
    : defaults.hidden

  let fixed: Record<string, ColumnPin | null> = defaults.fixed
  if (state.fixed && typeof state.fixed === 'object' && !Array.isArray(state.fixed)) {
    fixed = {}
    for (const [k, v] of Object.entries(state.fixed)) {
      if (known.has(k) && (isPin(v) || v === null)) fixed[k] = v
    }
  }
  return ensureVisible(columns, { order, hidden, fixed }, minVisible)
}

/** 顯示的欄太少時，依順序把前面的欄拿回來 */
function ensureVisible(columns: readonly ColumnSettingsColumn[], state: ColumnSettingsState, minVisible: number): ColumnSettingsState {
  const need = Math.min(Math.max(0, minVisible), columns.length)
  const hidden = new Set(state.hidden)
  let visible = columns.length - hidden.size
  for (const k of state.order) {
    if (visible >= need) break
    if (hidden.delete(k)) visible++
  }
  return hidden.size === state.hidden.length ? state : { ...state, hidden: state.order.filter((k) => hidden.has(k)) }
}

/** 兩份設定是否相同（順序不同的 hidden 視為相同） */
export function sameColumnSettings(a: ColumnSettingsState | null | undefined, b: ColumnSettingsState | null | undefined): boolean {
  if (!a || !b) return a === b
  if (a.order.length !== b.order.length || a.order.some((k, i) => k !== b.order[i])) return false
  const ha = new Set(a.hidden)
  if (ha.size !== new Set(b.hidden).size || b.hidden.some((k) => !ha.has(k))) return false
  const fa = Object.entries(a.fixed).filter(([, v]) => v !== undefined)
  const fb = Object.entries(b.fixed).filter(([, v]) => v !== undefined)
  return fa.length === fb.length && fa.every(([k, v]) => b.fixed[k] === v)
}

/** 依顯示順序排好的欄位 key：固定在左的在前、固定在右的在後，其餘照 order */
export function orderedColumnKeys(state: ColumnSettingsState): string[] {
  const side = (k: string) => (state.fixed[k] === 'start' ? 0 : state.fixed[k] === 'end' ? 2 : 1)
  return state.order.map((k, i) => ({ k, i })).sort((x, y) => side(x.k) - side(y.k) || x.i - y.i).map((x) => x.k)
}

export interface ApplyColumnSettingsOptions<C> {
  /** 從欄位取 key；預設取 key，沒有時取 title */
  keyOf?: (column: C) => string
}

type FixedLike = boolean | string | null | undefined

function sideOf(value: FixedLike): number {
  if (value === true || value === 'start' || value === 'left') return 0
  if (value === 'end' || value === 'right') return 2
  return 1
}

/**
 * 把設定套到表格欄位：拿掉隱藏的、照順序排、套用固定（固定在左的排最前、右的排最後）。
 * 設定裡沒有的欄（例如操作欄）不會被隱藏，留在原本跟在哪一欄後面的位置。
 * 回傳新的陣列；有改到 fixed 的欄會複製一份，其餘是原本的物件。
 */
export function applyColumnSettings<C extends object>(
  columns: readonly C[],
  state: ColumnSettingsState | null | undefined,
  options: ApplyColumnSettingsOptions<C> = {},
): C[] {
  if (!state) return [...columns]
  const keyOf =
    options.keyOf ??
    ((c: C) => {
      const r = c as { key?: unknown; title?: unknown }
      return String(r.key ?? r.title ?? '')
    })
  const rank = new Map(state.order.map((k, i) => [k, i]))
  const hidden = new Set(state.hidden)
  // 設定裡沒有的欄排在前一個有設定的欄後面（rank + 0.5）；最前面的排在所有欄之前
  let lastRank = -1
  const rows: { column: C; side: number; rank: number; index: number }[] = []
  columns.forEach((column, index) => {
    const key = keyOf(column)
    const managed = rank.has(key)
    if (managed) lastRank = rank.get(key)!
    if (managed && hidden.has(key)) return
    let out = column
    let fixed = (column as { fixed?: FixedLike }).fixed
    if (managed && Object.prototype.hasOwnProperty.call(state.fixed, key)) {
      const pin = state.fixed[key]
      if (pin !== (fixed ?? null)) {
        out = { ...column, fixed: pin ?? undefined }
        fixed = pin
      }
    }
    rows.push({ column: out, side: sideOf(fixed), rank: managed ? lastRank : lastRank + 0.5, index })
  })
  return rows.sort((a, b) => a.side - b.side || a.rank - b.rank || a.index - b.index).map((r) => r.column)
}
