import { describe, expect, it } from 'vitest'
import { files, sources } from './templates'

/**
 * 能拖的東西用手指也拖得動、滑過去也捲得動頁面（shared/touchDrag.ts、shared/viewGestures.ts）。
 * 新的元件忘了寫時，在這裡就看得出來。圖表另外看（tests/charts/touchAction.spec.ts）
 */
/** 拖曳要處理的三件事，少了哪一個 */
function missing(source: string): string[] {
  const code = source.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
  const found: string[] = []
  // 用手指滑的時候沒有 mousemove：只聽滑鼠事件的話，手指拖不動
  if (/addEventListener\('mousemove'|@mousemove="[^"]*([dD]rag|[rR]esiz|[pP]an)/.test(code) && !code.includes('pointermove')) found.push('只有滑鼠事件')
  if (!code.includes('pointermove') || !code.includes('pointerdown')) return found
  // 瀏覽器決定改成捲動、來電、切換視窗：送 pointercancel，不會有 pointerup。不處理的話會卡在拖曳中
  if (!code.includes('pointercancel')) found.push('pointercancel')
  // 沒說怎麼滑的話，手指一動瀏覽器就改成捲動
  if (!/touch-(none|pan-[xy]|manipulation|action)|touchAction/.test(code)) found.push('touch-action')
  return found
}
const checked = files.filter((f) => !f.includes('/charts/'))

describe('手指也能拖', () => {
  it('能拖的元件：聽 pointer 事件、處理 pointercancel、設 touch-action', () => {
    expect(checked.length).toBeGreaterThan(300)
    expect(checked.flatMap((f) => missing(sources.get(f)!).map((what) => `${f}: ${what}`))).toEqual([])
    // 真的有檢查到能拖的
    expect(checked.filter((f) => /pointermove/.test(sources.get(f)!)).length).toBeGreaterThan(15)
  })

  it('檢查的方法有效', () => {
    const listen = (...types: string[]) => types.map((type) => `window.addEventListener('${type}', on)`).join('\n')
    expect(missing(listen('mousemove', 'mouseup'))).toEqual(['只有滑鼠事件'])
    expect(missing('<div @mousemove="onDragMove($event)">')).toEqual(['只有滑鼠事件'])
    expect(missing('<li @mousemove="active = i">')).toEqual([])
    expect(missing(listen('pointerdown', 'pointermove', 'pointerup'))).toEqual(['pointercancel', 'touch-action'])
    expect(missing(`${listen('pointerdown', 'pointermove', 'pointerup', 'pointercancel')}\n<i class="touch-none">`)).toEqual([])
    expect(missing(`${listen('pointerdown', 'pointermove')}\n// pointercancel、touch-none 只寫在註解裡不算`)).toEqual(['pointercancel', 'touch-action'])
    // 只是滑過去看：不是拖
    expect(missing('<svg @pointermove="show" @pointerleave="hide">')).toEqual([])
  })
})
