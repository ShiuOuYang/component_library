import * as d3 from 'd3'

/**
 * icicle —— 冰柱圖（IcicleChart）的版面
 *
 * 階層資料每一層是一欄，由左到右：第一欄是全部，往右逐層拆開；每個矩形的高度和數值成正比。
 * 和旭日圖（Sunburst）表達的東西一樣，但用直角座標，長方形的長度比扇形的角度好比較，名稱也放得下。
 *
 * 位置都用單位座標：v0～v1 是在數值軸上的範圍（0～1），depth 是第幾欄。畫的時候再依視窗換算成像素。
 */

export interface IcicleDatum {
  name: string
  /** 葉子的數值；有 children 時忽略（由子節點加總） */
  value?: number
  children?: IcicleDatum[]
}

export interface IcicleNode {
  /** 路徑組成的唯一識別 */
  id: string
  /** 從第一層到自己的名稱（不含根） */
  path: string[]
  name: string
  depth: number
  value: number
  /** 在數值軸上的範圍（0～1） */
  v0: number
  v1: number
  parentId: string | null
  /** 子節點 id（依數值由大到小，也就是由上到下） */
  childIds: string[]
  /** 底下還有幾層（葉子為 0） */
  height: number
  /** 第一層祖先的名稱（決定顏色）；根為 '' */
  top: string
  /** 佔父節點的比例；根為 1 */
  share: number
  /** 佔全部的比例 */
  rootShare: number
}

const SEP = '\u001f'

/** 路徑 → id（名稱裡有斜線也不會混淆） */
export function icicleNodeId(path: readonly string[]): string {
  return path.length ? path.join(SEP) : SEP
}

/** 計算版面；回傳所有數值大於 0 的節點，先根後子（同層依數值由大到小） */
export function icicleLayout(data: IcicleDatum | null | undefined): IcicleNode[] {
  if (!data) return []
  const root = d3
    .hierarchy<IcicleDatum>(data, (d) => d.children)
    .sum((d) => (d.children && d.children.length ? 0 : Math.max(0, Number(d.value) || 0)))
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
  const total = root.value ?? 0
  if (!total) return []
  const part = d3.partition<IcicleDatum>().size([1, root.height + 1])(root)
  const out: IcicleNode[] = []
  const idOf = new Map<d3.HierarchyRectangularNode<IcicleDatum>, string>()
  part.each((n) => {
    if (!(n.value && n.value > 0)) return
    const path = n.ancestors().reverse().slice(1).map((a) => String(a.data.name ?? ''))
    const id = icicleNodeId(path)
    idOf.set(n, id)
    out.push({
      id,
      path,
      name: String(n.data.name ?? ''),
      depth: n.depth,
      value: n.value,
      v0: n.x0,
      v1: n.x1,
      parentId: n.parent ? idOf.get(n.parent) ?? null : null,
      childIds: [],
      height: n.height,
      top: path[0] ?? '',
      share: n.parent && n.parent.value ? n.value / n.parent.value : 1,
      rootShare: n.value / total,
    })
  })
  const byId = new Map(out.map((n) => [n.id, n]))
  for (const n of out) if (n.parentId) byId.get(n.parentId)?.childIds.push(n.id)
  return out
}

/** 依路徑找節點；找不到時退回最近的祖先（資料更新後原本的焦點不見了） */
export function findIcicleNode(nodes: readonly IcicleNode[], path: readonly string[]): IcicleNode | undefined {
  for (let len = path.length; len >= 0; len--) {
    const id = icicleNodeId(path.slice(0, len))
    const n = nodes.find((x) => x.id === id)
    if (n) return n
  }
  return undefined
}

export interface IcicleView {
  /** 數值軸上看得到的範圍 */
  v0: number
  v1: number
  /** 最左欄是第幾層 */
  d0: number
  /** 畫面上有幾欄 */
  cols: number
}

/** 以某個節點為焦點的視窗：它佔滿整個高度、放在最左欄，往右最多顯示 levels 欄 */
export function icicleView(node: Pick<IcicleNode, 'v0' | 'v1' | 'depth' | 'height'>, levels: number): IcicleView {
  return { v0: node.v0, v1: node.v1, d0: node.depth, cols: Math.max(1, Math.min(Math.max(1, Math.round(levels)), node.height + 1)) }
}

/** 兩個視窗之間的線性內插（動畫用） */
export function lerpView(a: IcicleView, b: IcicleView, p: number): IcicleView {
  const l = (x: number, y: number) => x + (y - x) * p
  return { v0: l(a.v0, b.v0), v1: l(a.v1, b.v1), d0: l(a.d0, b.d0), cols: l(a.cols, b.cols) }
}

export type IcicleMove = 'parent' | 'child' | 'prev' | 'next'

/**
 * 鍵盤移動：parent 往左一欄、child 往右到最大的子節點、prev / next 同一欄的上一個 / 下一個（可跨父節點）
 * @param within 只在這個節點底下移動（焦點）；超出時停在原地
 */
export function icicleStep(nodes: readonly IcicleNode[], cur: IcicleNode, move: IcicleMove, within?: IcicleNode): IcicleNode {
  const inside = (n: IcicleNode) => !within || (n.depth >= within.depth && n.v0 >= within.v0 - 1e-12 && n.v1 <= within.v1 + 1e-12)
  if (move === 'parent') {
    const p = cur.parentId ? nodes.find((n) => n.id === cur.parentId) : undefined
    return p && inside(p) ? p : cur
  }
  if (move === 'child') {
    const c = cur.childIds.length ? nodes.find((n) => n.id === cur.childIds[0]) : undefined
    return c ?? cur
  }
  const column = nodes.filter((n) => n.depth === cur.depth && inside(n)).sort((a, b) => a.v0 - b.v0)
  const i = column.findIndex((n) => n.id === cur.id)
  const j = move === 'next' ? i + 1 : i - 1
  return column[j] ?? cur
}

/** 搜尋節點：名稱包含關鍵字（不分大小寫，不含根），依數值由大到小 */
export function searchIcicle(nodes: readonly IcicleNode[], query: string): IcicleNode[] {
  const q = query.trim().toLowerCase()
  if (!q) return []
  return nodes
    .filter((n) => n.depth > 0 && n.name.toLowerCase().includes(q))
    .sort((a, b) => b.value - a.value || a.depth - b.depth || a.path.join('/').localeCompare(b.path.join('/')))
}
