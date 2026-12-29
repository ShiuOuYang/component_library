/**
 * 提示框照實際大小放哪裡（純函式）：不跑出畫面、不蓋住指到的標記與游標
 */

/** 視窗座標的範圍 */
export interface TipArea {
  left: number
  top: number
  right: number
  bottom: number
}

/** 游標或手指的位置 */
export interface TipPointer {
  x: number
  y: number
  /** 手指或觸控筆：手會擋住下方 */
  touch: boolean
  /** 正指著圖面上的標記：標記很大、或標示的位置很遠時，提示框靠過來 */
  follow: boolean
}

export interface TooltipSpot {
  left: number
  top: number
  /** false：哪裡都放不下，只能貼在角落（可能蓋到標記或游標） */
  fits: boolean
}

export interface TooltipFitInput {
  /** 提示框的實際大小 */
  width: number
  height: number
  /** 指到的標記。只是一個點時四邊相同 */
  anchor: TipArea
  /** 用鍵盤操作時沒有 */
  pointer: TipPointer | null
  /** 依序試：先留在圖裡，放不下才用看得到的整個範圍 */
  areas: TipArea[]
  /**
   * 先試哪裡。right（預設）、left：放旁邊，再試另一邊、下方、上方。
   * above：只放上方或下方（一整列、迷你圖：旁邊是同一筆資料，不能蓋）
   */
  prefer?: 'right' | 'left' | 'above'
}

/** 提示框與標記的間隔 */
export const TIP_GAP = 12
/** 標記超過游標這麼遠的部分不算：大格子、固定畫在某個高度的標示，提示框才不會離游標很遠 */
const REACH = 56

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))

/** 標記在游標附近的部分；整個都很遠時，沿著標記的方向靠過來 */
function nearby(anchor: TipArea, { x, y }: { x: number; y: number }): TipArea {
  return {
    left: clamp(anchor.left, x - REACH, x + REACH),
    right: clamp(anchor.right, x - REACH, x + REACH),
    top: clamp(anchor.top, y - REACH, y + REACH),
    bottom: clamp(anchor.bottom, y - REACH, y + REACH),
  }
}

/** 標記有一部分離游標太遠：這時提示框是照游標放的，游標移動時要跟著 */
export const isFar = (a: TipArea, { x, y }: { x: number; y: number }): boolean => a.left < x - REACH || a.right > x + REACH || a.top < y - REACH || a.bottom > y + REACH

/** 游標箭頭、手指（連同手掌）會擋住的範圍 */
function footprint({ x, y, touch }: TipPointer): TipArea {
  return touch ? { left: x - 24, top: y - 24, right: x + 24, bottom: y + 48 } : { left: x - 10, top: y - 10, right: x + TIP_GAP, bottom: y + 20 }
}

/** 游標動了以後，已經放好的提示框要不要換位置：擋到游標（或手），或離太遠了 */
export function isMisplaced(box: TipArea, pointer: TipPointer): boolean {
  const foot = footprint(pointer)
  if (box.left < foot.right && box.right > foot.left && box.top < foot.bottom && box.bottom > foot.top) return true
  return pointer.follow && Math.max(box.left - pointer.x, pointer.x - box.right, box.top - pointer.y, pointer.y - box.bottom) > REACH + TIP_GAP
}

/**
 * 提示框放哪裡（純計算，視窗座標）
 *
 * 滑鼠：標記的右邊 → 左邊 → 下方 → 上方；手指：上方優先，手才不會擋住。
 * 會蓋到游標時往外推，推出範圍就換下一個位置；標記旁邊都放不下，就只避開游標。
 * 還是放不下（提示框比畫面大）時，貼齊範圍、離游標遠的那一角。
 */
export function fitTooltip({ width: w, height: h, anchor: mark, pointer, areas, prefer = 'right' }: TooltipFitInput): TooltipSpot {
  const foot = pointer && footprint(pointer)
  const upFirst = prefer === 'above' || !!pointer?.touch
  const sides = prefer === 'left' ? (['left', 'right'] as const) : (['right', 'left'] as const)
  const hits = (x: number, y: number) => !!foot && x < foot.right && x + w > foot.left && y < foot.bottom && y + h > foot.top
  // 差半個像素以內算放得下：名稱很長、寬度剛好等於畫面時，量到的大小有小數
  const fits = (x: number, y: number, a: TipArea) =>
    x >= a.left - 0.5 && x + w <= a.right + 0.5 && y >= a.top - 0.5 && y + h <= a.bottom + 0.5 ? { left: x, top: y, fits: true } : null

  /** 放在 o 的旁邊：放得下就偏下（手指則是偏上），放不下就往另一頭移 */
  const beside = (o: TipArea, gap: number, a: TipArea, side: 'right' | 'left') => {
    const midY = (o.top + o.bottom) / 2
    const [down, up] = [midY + TIP_GAP, midY - TIP_GAP - h]
    const wanted = upFirst ? (up >= a.top ? up : down) : down + h <= a.bottom ? down : up
    const y = clamp(wanted, a.top, a.bottom - h)
    let x = side === 'right' ? o.right + gap : o.left - gap - w
    if (hits(x, y)) x = side === 'right' ? foot!.right : foot!.left - w
    return fits(x, y, a)
  }
  /** 放在 o 的上方或下方：左右可以移，不超出範圍 */
  const stacked = (o: TipArea, gap: number, a: TipArea, side: 'above' | 'below') => {
    const midX = (o.left + o.right) / 2
    const x = clamp(upFirst ? midX - w / 2 : midX + TIP_GAP, a.left, a.right - w)
    let y = side === 'below' ? o.bottom + gap : o.top - gap - h
    if (hits(x, y)) y = side === 'below' ? foot!.bottom : foot!.top - h
    return fits(x, y, a)
  }
  const around = (o: TipArea, gap: number) => {
    if (upFirst) {
      for (const a of areas) {
        const spot = stacked(o, gap, a, 'above')
        if (spot) return spot
      }
    }
    for (const a of areas) {
      const spot =
        (prefer === 'above' ? null : (beside(o, gap, a, sides[0]) ?? beside(o, gap, a, sides[1]))) ?? stacked(o, gap, a, 'below') ?? stacked(o, gap, a, 'above')
      if (spot) return spot
    }
    return null
  }

  const near = pointer?.follow ? nearby(mark, pointer) : mark
  // 一整列都不能蓋：高度照原本的
  const anchor = prefer === 'above' ? { ...near, top: mark.top, bottom: mark.bottom } : near
  const spot = around(anchor, TIP_GAP) ?? (foot && around(foot, 0))
  if (spot) return spot

  const a = areas[areas.length - 1]
  const left = clamp((anchor.left + anchor.right) / 2 + TIP_GAP, a.left, Math.max(a.left, a.right - w))
  const bottom = Math.max(a.top, a.bottom - h)
  return { left, top: hits(left, bottom) ? a.top : bottom, fits: false }
}
