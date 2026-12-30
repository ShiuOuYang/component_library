import { nextTick } from 'vue'
import type { CellPos } from '../formula/cellRef'
import { cycleAbsolute, isFormula, takesRef } from '../formula/draft'

/** 從哪一格點到哪一格；點標題的是整欄、整列 */
export interface Pick {
  axis: 'cell' | 'row' | 'col'
  from: CellPos
  to: CellPos
}

interface Host {
  /** 正在打公式的輸入框；沒有在打的是 null */
  input: () => HTMLInputElement | null
  /** 打的字 */
  text: () => string
  /** 換成這樣 */
  retype: (text: string) => void
  /** 點的那一塊在公式裡怎麼寫；before 是它前面的字 */
  write: (pick: Pick, before: string) => string
}

/**
 * 打公式時點格子，把位址帶進公式。接著點別的就換掉那一段，打了別的字才算定下來。
 *
 * ⚠️ 原本一點別的格子，打到一半的 =SUM( 就收下來寫進格子：位址只能看著欄名、列號自己打
 */
export function usePointing({ input, text, retype, write }: Host) {
  /** 點出來的那一段：寫的是什麼、在公式的第幾個字 */
  let last: (Pick & { at: number; text: string }) | null = null

  /** 游標所在的輸入框。輸入法還在組字的不算：打的字還沒收進來 */
  const field = () => {
    const el = input()
    return el?.value === text() ? el : null
  }

  /** 剛點出來的，游標還停在它後面 */
  function current() {
    const el = field()
    if (!el || !last) return null
    const end = last.at + last.text.length
    return el.selectionStart === end && el.selectionEnd === end && el.value.startsWith(last.text, last.at) ? last : null
  }

  /** 位址放在公式的第幾個字到第幾個字；放不下的是 null */
  function slot(): [start: number, end: number] | null {
    const now = current()
    if (now) return [now.at, now.at + now.text.length]
    const el = field()
    const [start, end] = [el?.selectionStart ?? 0, el?.selectionEnd ?? 0]
    return el && takesRef(el.value, start, end) ? [start, end] : null
  }

  /** 換成 next，選起來第 start 到 end 個字 */
  function change(next: string, start: number, end = start): void {
    const el = input()
    retype(next)
    nextTick(() => {
      if (!el) return
      el.setSelectionRange(start, end)
      // 格子比公式窄：剛放進去的要看得到，瀏覽器只有在打字時才會自己捲
      if (end === next.length) el.scrollLeft = el.scrollWidth
    })
  }

  function put([start, end]: [number, number], { axis, from, to }: Pick, glue = ''): string {
    const before = text().slice(0, start) + glue
    const ref = write({ axis, from, to }, before)
    last = { axis, from, to, at: before.length, text: ref }
    change(before + ref + text().slice(end), before.length + ref.length)
    return ref
  }

  return {
    /** 現在點格子會帶進公式 */
    ready: (): boolean => slot() !== null,
    current,

    /**
     * 點了一格（或標題）；傳回帶進公式的字，沒有地方放的是空的。
     * extend 是從上一次點的連到這裡，add 是上一次點的留著、再加一個
     */
    start(pick: Pick, { extend = false, add = false } = {}): string {
      const at = slot()
      const now = current()
      if (!at) return ''
      if (now && add) return put([at[1], at[1]], pick, ',')
      return put(at, now && extend ? { ...pick, from: now.from } : pick)
    },

    /** 在放得下位址的地方放別的字（函式），接著打；傳回有沒有地方放 */
    insert(words: string): boolean {
      const at = slot()
      if (at) change(text().slice(0, at[0]) + words + text().slice(at[1]), at[0] + words.length)
      return !!at
    },

    /** 拖到這一格 */
    drag(to: CellPos): void {
      if (last && (to.r !== last.to.r || to.c !== last.to.c)) put([last.at, last.at + last.text.length], { ...last, to })
    },

    /** F4：切換游標碰到的位址有沒有 $；剛點出來的整段一起換 */
    cycle(): void {
      const el = field()
      if (!el || !isFormula(el.value)) return
      const now = current()
      const [start, end] = now ? [now.at, now.at + now.text.length] : [el.selectionStart ?? 0, el.selectionEnd ?? 0]
      const next = cycleAbsolute(el.value, start, end)
      if (!next) return
      if (now) last = { ...now, text: next.text.slice(next.start, next.end) }
      change(next.text, now ? next.end : next.start, next.end)
    },
  }
}
