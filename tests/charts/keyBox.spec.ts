import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { readFileSync, readdirSync } from 'node:fs'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { boxAround, boxStep, isArrow, mouseMoved, stretchBox, type KeyBox, type KeyRun } from '@/components/library/charts/utils/keyBox'
import { mountSample } from './mountSample'

/** 滑鼠可以框選的圖，鍵盤也可以：Shift 加方向鍵 */

let w: VueWrapper
afterEach(() => {
  w?.unmount()
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

const one = <T extends Element = HTMLElement>(sel: string) => w.element.querySelector(sel) as T
/** 唸給螢幕閱讀器的 */
const live = () => one('p[aria-live]').textContent!.trim()
const tip = () => one('[data-tooltip]')?.textContent ?? null
/** 整個元件的內容（不含範本裡的註解） */
const shown = () => w.html().replace(/<!--[\s\S]*?-->/g, '')
/** 事件目前送了幾次、最後一次的內容 */
const times = (event: string) => (w.emitted(event) ?? []).length
const last = <T>(event: string) => w.emitted(event)!.at(-1)![0] as T

async function open(name: string, extra: Record<string, unknown> = {}, target = () => one('[tabindex="0"]')): Promise<void> {
  w = await mountSample(name, extra)
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }))
  target().focus()
  await flushPromises()
}
/** 在有焦點的東西上按鍵，⇧ 開頭的是按著 Shift；回傳有沒有被攔下來 */
async function press(...keys: string[]): Promise<boolean> {
  let used = false
  for (const k of keys) {
    const shiftKey = k[0] === '⇧'
    // 真的鍵盤會先送出 Shift 本身
    if (shiftKey) document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', shiftKey, bubbles: true }))
    const event = new KeyboardEvent('keydown', { key: shiftKey ? k.slice(1) : k, shiftKey, bubbles: true, cancelable: true })
    document.activeElement!.dispatchEvent(event)
    used = event.defaultPrevented
    await flushPromises()
    await nextTick()
  }
  return used
}
/** by：滑鼠真的動了多少（Chrome 在版面變動後會補送一個沒有動的） */
async function mouseMove(el: Element, by: number): Promise<void> {
  const event = new MouseEvent('mousemove', { bubbles: true, clientX: 300, clientY: 200 })
  Object.defineProperties(event, { movementX: { value: by }, movementY: { value: 0 } })
  el.dispatchEvent(event)
  await nextTick()
}
const blur = async () => {
  ;(document.activeElement as HTMLElement).blur()
  await nextTick()
}

describe('框選的計算', () => {
  const size = { x: 200, y: 100 }
  /** 依序按幾次方向鍵 */
  function go(keys: string, from: KeyBox, inward = false): { box: KeyBox; run: KeyRun | null } {
    const names: Record<string, string> = { '→': 'ArrowRight', '←': 'ArrowLeft', '↑': 'ArrowUp', '↓': 'ArrowDown' }
    return [...keys].reduce<{ box: KeyBox; run: KeyRun | null }>((s, k) => stretchBox(s.box, s.run, names[k], size, 10, inward), { box: from, run: null })
  }
  const start = (): KeyBox => ({ x: [50, 60], y: [40, 50] })

  it('往按的方向撐大；馬上往回按就縮回來，縮過頭時換另一邊撐大', () => {
    expect(go('→→', start()).box).toEqual({ x: [50, 80], y: [40, 50] })
    expect(go('→→←', start()).box).toEqual({ x: [50, 70], y: [40, 50] })
    expect(go('→←', start()).box).toEqual(start())
    expect(go('→←←', start()).box).toEqual({ x: [40, 60], y: [40, 50] })
  })

  it('換了方向，前一個方向就定下來：繞一圈四邊都框得到', () => {
    expect(go('→→↑←↓', start()).box).toEqual({ x: [40, 80], y: [30, 60] })
  })

  it('到邊上就停，不會累計：往回按馬上有反應', () => {
    expect(go('↓'.repeat(20), start()).box.y).toEqual([40, 100])
    expect(go('↓'.repeat(20) + '↑', start()).box.y).toEqual([40, 90])
  })

  it('框在別的地方改過：從現在的框重新開始', () => {
    const { run } = go('→→', start())
    const moved: KeyBox = { x: [100, 120], y: [0, 100] }
    expect(stretchBox(moved, run, 'ArrowLeft', size, 10).box.x).toEqual([90, 120])
    // 換算成資料再換回來差一點點的，還是同一個框
    const near: KeyBox = { x: [50.2, 79.9], y: [40, 50] }
    expect(stretchBox(near, run, 'ArrowLeft', size, 10).box.x).toEqual([50, 70])
  })

  it('框有一部分在畫面外（放大之後）：不會被拉回來', () => {
    expect(go('→', { x: [-80, 260], y: [0, 10] }).box.x).toEqual([-80, 260])
    expect(go('←', { x: [-80, 60], y: [0, 10] }).box.x).toEqual([-80, 60])
  })

  it('inward：從整塊開始，按哪邊就只留那一側；至少留一步寬', () => {
    const whole: KeyBox = { x: [0, 200], y: [0, 100] }
    expect(go('→→', whole, true).box.x).toEqual([20, 200])
    expect(go('→→←←', whole, true).box).toEqual(whole)
    expect(go('→←←', whole, true).box.x).toEqual([0, 190])
    expect(go('→→↑', whole, true).box).toEqual({ x: [20, 200], y: [0, 90] })
    expect(go('↓'.repeat(30), whole, true).box.y).toEqual([90, 100])
  })

  it('剛開始的框夾在繪圖區裡；一步是短邊的二十分之一', () => {
    expect(boxAround(50, 40, 5, size)).toEqual({ x: [45, 55], y: [35, 45] })
    expect(boxAround(0, 100, 5, size)).toEqual({ x: [0, 5], y: [95, 100] })
    expect(boxStep(800, 400)).toBe(20)
    expect(boxStep(800, 40)).toBe(4)
    expect(['ArrowLeft', 'ArrowDown', 'Home', 'a'].map(isArrow)).toEqual([true, true, false, false])
  })

  it('滑鼠有沒有真的動', () => {
    const by = (movementX: number, movementY: number) => mouseMoved({ movementX, movementY } as MouseEvent)
    expect([by(0, 0), by(1, 0), by(0, -1)]).toEqual([false, true, true])
  })
})

describe('ScatterChart', () => {
  const picked = () => last<{ label: string }[]>('select').map((d) => d.label)
  const box = () => one('[data-box]')

  it('從目前的點往那個方向框大，框進來的點變了才通知；提示收起，不擋住正在框的地方', async () => {
    await open('ScatterChart')
    // 還沒有目前的點：先走到第一點
    expect(await press('⇧ArrowRight')).toBe(true)
    expect(box()).toBeNull()
    await press('Home', '⇧ArrowUp')
    expect(picked()).toEqual(['a0'])
    expect(box()).not.toBeNull()
    expect(tip()).toBeNull()
    expect(live()).toBe('已選取 1 點（平均 0，0）')
    // 一路框到右上角
    await press(...Array(24).fill('⇧ArrowUp'), ...Array(40).fill('⇧ArrowRight'))
    expect(picked()).toHaveLength(12)
    const told = times('select')
    expect(told).toBeLessThan(13)
    // 邊緣到最右邊的點有一段空白：縮過去了才通知一次
    await press(...Array(5).fill('⇧ArrowLeft'))
    expect(picked()).toHaveLength(10)
    expect(times('select')).toBe(told + 1)
  })

  it('Enter 確定：框收起、選到的留著，還停在原來的點，不算點擊', async () => {
    await open('ScatterChart')
    await press('Home', '⇧ArrowRight', 'Enter')
    expect(box()).toBeNull()
    expect(one('[data-selected-text]').textContent).toContain('已選取 1 點')
    expect(tip()).toContain('a0')
    expect(times('point-click')).toBe(0)
  })

  it('Esc 取消：選取清掉，還停在原來的點；再按一次收起提示，之後放行', async () => {
    await open('ScatterChart')
    await press('Home', '⇧ArrowRight')
    expect(await press('Escape')).toBe(true)
    expect(picked()).toEqual([])
    expect(tip()).toContain('a0')
    expect(live()).toContain('a0')
    expect(await press('Escape')).toBe(true)
    expect(tip()).toBeNull()
    expect(await press('Escape')).toBe(false)
  })

  it('放開 Shift 移動、離開、滑鼠真的動了：框收起，選到的留著；滑鼠沒動時補送的事件不算', async () => {
    await open('ScatterChart')
    const surface = one('[data-overlay], svg rect[fill="transparent"]')
    await press('Home', '⇧ArrowRight')
    await mouseMove(surface, 0)
    expect(box()).not.toBeNull()
    await mouseMove(surface, 3)
    expect(box()).toBeNull()
    await press('Home', '⇧ArrowRight')
    expect(box()).not.toBeNull()
    await press('ArrowRight')
    expect(box()).toBeNull()
    expect(tip()).not.toBeNull()
    await press('⇧ArrowRight')
    await blur()
    expect(box()).toBeNull()
    expect(one('[data-selected-text]')).not.toBeNull()
  })

  it('不能框選時 Shift 加方向鍵就是一般的移動，說明也不提', async () => {
    await open('ScatterChart', { brushable: false })
    await press('Home', '⇧ArrowRight')
    expect(box()).toBeNull()
    expect(times('select')).toBe(0)
    expect(tip()).not.toContain('a0')
    expect(shown()).not.toContain('Shift')
  })
})

describe('MarginalScatterChart', () => {
  const box = () => one('[data-brush]')
  it('從目前的點框大，兩邊的直方圖跟著標；Enter 確定、Esc 清除，都還停在原來的點', async () => {
    await open('MarginalScatterChart', { brush: null })
    await press('ArrowRight', 'ArrowRight', '⇧ArrowRight', '⇧ArrowRight', '⇧ArrowRight', '⇧ArrowUp', '⇧ArrowUp')
    expect(live()).toMatch(/^框選 3 點/)
    expect(tip()).toBeNull()
    const { x, y } = last<{ x: [number, number]; y: [number, number] }>('update:brush')
    expect(x[0]).toBeLessThan(1)
    expect(y[0]).toBeLessThan(4)
    expect(y[1]).toBeGreaterThan(8)
    await press('Enter')
    expect(times('point-click')).toBe(0)
    expect(box()).not.toBeNull()
    expect(tip()).toContain('P1')

    await press('⇧ArrowUp', 'Escape')
    expect(last('update:brush')).toBeNull()
    expect(tip()).toContain('P1')
    expect(await press('Escape')).toBe(true)
    expect(await press('Escape')).toBe(false)
  })

  it('沒有目前的點：接著調整現有的框；兩者都沒有就先走到第一點', async () => {
    await open('MarginalScatterChart', { brush: { x: [2, 6], y: [5, 20] } })
    await press('⇧ArrowRight')
    const { x, y } = last<{ x: [number, number]; y: [number, number] }>('update:brush')
    expect(x[0]).toBeCloseTo(2)
    expect(x[1]).toBeGreaterThan(6)
    expect(y.map((v) => +v.toFixed(3))).toEqual([5, 20])
    w.unmount()
    await open('MarginalScatterChart')
    await press('⇧ArrowRight')
    expect(times('update:brush')).toBe(0)
    expect(tip()).toContain('P0')
  })

  it('滑鼠沒動時補送的事件不會打斷；真的動了、按了別的鍵、離開就收', async () => {
    await open('MarginalScatterChart')
    const surface = one('[data-plot] rect[fill="transparent"]')
    await press('ArrowRight', '⇧ArrowRight')
    await mouseMove(surface, 0)
    await press('⇧ArrowRight')
    // 接著撐大，不是重新開始
    const wide = last<{ x: [number, number] }>('update:brush').x
    await press('⇧ArrowLeft')
    expect(last<{ x: [number, number] }>('update:brush').x[1]).toBeLessThan(wide[1])
    await blur()
    expect(tip()).toBeNull()
    expect(box()).not.toBeNull()
  })
})

describe('ScatterMatrixChart', () => {
  const box = () => one('[data-brush]')
  type Brush = { x: string; y: string; x0: number; x1: number; y0: number; y1: number }

  it('下三角的格子從整格開始，按哪邊就只留那一側；退回整格等於沒有框選', async () => {
    await open('ScatterMatrixChart', { brush: null })
    await press('ArrowRight', '⇧ArrowRight')
    const first = last<Brush>('update:brush')
    expect([first.x, first.y]).toEqual(['x', 'y'])
    expect(live()).toBe('框選 4 / 5 筆')
    expect(tip()).toBeNull()
    expect(box()).not.toBeNull()
    await press('⇧ArrowRight')
    expect(last<Brush>('update:brush').x0).toBeGreaterThan(first.x0)
    expect(last<Brush>('update:brush').x1).toBeCloseTo(first.x1)
    await press('⇧ArrowLeft', '⇧ArrowLeft')
    expect(last('update:brush')).toBeNull()
    // 再往左：換成只留左邊
    await press('⇧ArrowLeft')
    expect(last<Brush>('update:brush').x1).toBeLessThan(first.x1)
    // 上下照畫面的方向
    await press('⇧ArrowDown')
    expect(last<Brush>('update:brush').y1).toBeLessThan(first.y1)
  })

  it('Enter 確定，不會送出 pair-click；框選完的不留框；Esc 清除，還停在這一格', async () => {
    await open('ScatterMatrixChart')
    await press('ArrowRight', '⇧ArrowRight', 'Enter')
    expect(times('pair-click')).toBe(0)
    expect(box()).toBeNull()
    expect(tip()).not.toBeNull()
    await press('⇧ArrowRight', 'Escape')
    expect(last('update:brush')).toBeNull()
    expect(tip()).not.toBeNull()
    expect(await press('Escape')).toBe(true)
    expect(await press('Escape')).toBe(false)
  })

  it('對角線、上三角沒有散佈圖：Shift 加方向鍵就是一般的移動；滑鼠真的動了就收', async () => {
    await open('ScatterMatrixChart')
    await press('ArrowRight', 'ArrowRight', '⇧ArrowRight')
    expect(times('update:brush')).toBe(0)
    await press('ArrowLeft', 'ArrowLeft', '⇧ArrowUp')
    expect(box()).not.toBeNull()
    const cell = one('[data-cell], svg rect')
    await mouseMove(cell, 0)
    expect(box()).not.toBeNull()
    await blur()
    expect(box()).toBeNull()
    expect(last('update:brush')).not.toBeNull()
  })
})

describe('BeeswarmChart', () => {
  const range = () => last<[number, number] | null>('update:valueRange')

  it('按著 Shift 移動：從那一點選到目前的點；回到起點就清除，放開之後重新開始', async () => {
    await open('BeeswarmChart', { valueRange: null })
    await press('⇧ArrowRight')
    expect(times('update:valueRange')).toBe(0)
    await press('⇧ArrowRight')
    expect(range()).toEqual([48, 52])
    expect(live()).toContain('範圍 48 – 52')
    await press('⇧ArrowRight')
    expect(range()).toEqual([48, 61])
    await press('⇧ArrowLeft', '⇧ArrowLeft')
    expect(range()).toBeNull()
    expect(live()).toBe('已清除範圍')

    await press('ArrowRight', '⇧ArrowRight')
    expect(range()).toEqual([52, 61])
    // 換一組也算：選到那一點的數值
    await press('⇧ArrowDown')
    expect(range()).toEqual([50, 52])
    await blur()
    await press()
    expect(range()).toEqual([50, 52])
  })

  it('直立的圖用上下鍵；關掉範圍選取時就是一般的移動，說明也不提', async () => {
    await open('BeeswarmChart', { orientation: 'vertical' })
    expect(one('[data-plot]').getAttribute('aria-label')).toContain('Shift 加上下鍵選一段數值')
    await press('ArrowUp', '⇧ArrowUp')
    expect(range()).toEqual([48, 52])
    w.unmount()
    await open('BeeswarmChart', { enableRangeSelect: false })
    await press('ArrowRight', '⇧ArrowRight')
    expect(times('update:valueRange')).toBe(0)
    expect(tip()).toContain('52')
    expect(shown()).not.toContain('Shift')
  })
})

describe('ParallelCoordinatesChart', () => {
  const title = (i: number) => () => w.element.querySelectorAll('[data-title-hit]')[i].parentElement!
  const brush = (key = 'a') => last<Record<string, [number, number]>>('update:brushes')[key]

  it('軸名稱上 ↑↓ 調整下緣、Shift 加 ↑↓ 調整上緣；一格是整數倍；退回整條軸就是沒有框選', async () => {
    await open('ParallelCoordinatesChart', {}, title(0))
    // 溫度 10～90，一格 2
    expect(await press('ArrowUp')).toBe(true)
    expect(brush()).toEqual([12, 90])
    expect(live()).toMatch(/溫度.*12.*90/)
    expect(document.activeElement!.getAttribute('aria-label')).toMatch(/12.*90/)
    await press('⇧ArrowDown', '⇧ArrowDown')
    expect(brush()).toEqual([12, 86])
    await press('⇧ArrowUp', '⇧ArrowUp')
    expect(brush()).toEqual([12, 90])
    await press('ArrowDown')
    expect(brush()).toBeUndefined()
    const told = times('update:brushes')
    await press('ArrowDown', '⇧ArrowUp')
    expect(times('update:brushes')).toBe(told)
  })

  it('上下緣不會交錯；拖出來的不是整數倍時，先對齊到下一格', async () => {
    await open('ParallelCoordinatesChart', { brushes: { a: [50.5, 53.2] } }, title(0))
    await press('ArrowUp')
    expect(brush()).toEqual([52, 53.2])
    const told = times('update:brushes')
    await press('ArrowUp')
    expect(times('update:brushes')).toBe(told)
    await press('⇧ArrowUp', 'ArrowDown')
    expect(brush()).toEqual([50, 54])
  })

  it('上下反轉的軸：照畫面的方向', async () => {
    const axes = [{ key: 'a', label: '溫度', reverse: true }, { key: 'b', label: '壓力' }]
    await open('ParallelCoordinatesChart', { axes }, title(0))
    // 最下面是 90：下緣往上就是變小
    await press('ArrowUp')
    expect(brush()).toEqual([10, 88])
    await press('⇧ArrowDown')
    expect(brush()).toEqual([12, 88])
  })
})

describe('StatusScatterMap', () => {
  // 上面固定留 8px：繪圖區 400×400，一步 20px
  const PLOT = { width: 400, height: 408, margin: { top: 0, right: 0, bottom: 0, left: 0 }, xDomain: [0, 100], yDomain: [0, 100] }
  const data = [
    { id: 'A', x: 50, y: 50, status: 'PASS' },
    { id: 'B', x: 60, y: 50, status: 'FAIL' },
  ]
  const aim = () => one('[data-aim]')?.getAttribute('transform')?.match(/-?[\d.]+/g)?.map((v) => Math.round(+v)) ?? null
  type Range = { x: [number, number]; y: [number, number] }
  const box = () => last<Range>('update:selection')
  const zoom = () => last<{ scale: number; xDomain: [number, number] }>('zoom-change')
  const start = async (extra: Record<string, unknown> = {}) => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    await open('StatusScatterMap', { ...PLOT, data, ...extra })
  }

  it('方向鍵移動十字線，旁邊的點顯示提示並唸出來；Enter 等同點那一點；Esc 收起', async () => {
    await start()
    expect(aim()).toBeNull()
    await press('ArrowRight')
    expect(aim()).toEqual([220, 200])
    expect(live()).toMatch(/X：55.*這裡沒有點/)
    expect(tip()).toBeNull()
    await press('ArrowRight')
    expect(tip()).toContain('FAIL')
    expect(live()).toContain('FAIL')
    expect(await press('Enter')).toBe(true)
    expect(last('point-click')).toMatchObject({ key: 'B' })
    // 走到底就停
    await press(...Array(12).fill('ArrowRight'), ...Array(12).fill('ArrowUp'))
    expect(aim()).toEqual([400, 0])
    // 旁邊沒有點時 Enter 不攔
    expect(await press('Enter')).toBe(false)
    expect(await press('Escape')).toBe(true)
    expect(aim()).toBeNull()
    expect(await press('Escape')).toBe(false)
  })

  it('＋ − 以十字線為中心縮放；放大後先移動畫面，十字線留在中間，畫面到底了才往邊上走', async () => {
    await start()
    await press('ArrowRight', 'ArrowRight', '+', '+')
    expect(aim()![0]).toBeCloseTo(240, -1)
    expect(tip()).toContain('FAIL')
    const at = zoom().xDomain[0]
    await press('ArrowRight', 'ArrowRight', 'ArrowRight')
    expect(zoom().xDomain[0]).toBeGreaterThan(at)
    expect(aim()![0]).toBeLessThanOrEqual(240)
    await press(...Array(30).fill('ArrowRight'))
    expect(zoom().xDomain[1]).toBeCloseTo(100)
    expect(aim()![0]).toBe(400)
    // 往回走：先走回中間，畫面才開始動
    const right = zoom().xDomain[1]
    await press('ArrowLeft', 'ArrowLeft')
    expect(zoom().xDomain[1]).toBe(right)
    expect(aim()![0]).toBe(360)
    await press('0')
    expect(times('zoom-reset')).toBe(1)
    // Esc 依序：十字線 → 縮放 → 放行
    await press('+')
    expect([await press('Escape'), await press('Escape'), await press('Escape')]).toEqual([true, true, false])
    expect(times('zoom-reset')).toBe(2)
  })

  it('Shift 加方向鍵從十字線框選；Enter 確定、Esc 清除，十字線都還在', async () => {
    await start()
    await press('ArrowRight', 'ArrowRight', '⇧ArrowLeft', '⇧ArrowLeft', '⇧ArrowLeft')
    expect(box().x[0]).toBeLessThan(50)
    expect(box().x[1]).toBeGreaterThan(60)
    expect(live()).toContain('已框選 2 點')
    expect(tip()).toBeNull()
    await press('⇧ArrowRight', '⇧ArrowRight')
    expect(live()).toContain('已框選 1 點')
    await press('Enter')
    expect(aim()).toEqual([240, 200])
    expect(times('point-click')).toBe(0)
    expect(tip()).toContain('FAIL')
    await press('⇧ArrowUp', 'Escape')
    expect(w.emitted('update:selection')!.at(-1)![0]).toBeNull()
    expect(aim()).toEqual([240, 200])
  })

  it('沒有十字線時接著調整現有的框；什麼都沒有時從正中間開始', async () => {
    await start({ selection: { x: [20, 40], y: [20, 40] } })
    await press('⇧ArrowRight')
    expect(box().x.map((v) => Math.round(v))).toEqual([20, 45])
    expect(aim()).toBeNull()
    w.unmount()
    await start({ enableBoxSelect: true })
    await press('⇧ArrowRight')
    expect(box().x[0]).toBeLessThan(50)
    expect(aim()).toEqual([200, 200])
  })

  it('滑鼠真的動了、離開就收起十字線；滑鼠停著不動時補送的事件不算', async () => {
    await start()
    const surface = one('.ssm-surface')
    await press('ArrowRight', 'ArrowRight')
    await mouseMove(surface, 0)
    surface.dispatchEvent(new MouseEvent('mouseleave'))
    await nextTick()
    expect(tip()).toContain('FAIL')
    await mouseMove(surface, 5)
    expect(aim()).toBeNull()
    await press('ArrowRight')
    await blur()
    expect(aim()).toBeNull()
  })

  it('不能框選、不能縮放時：Shift 加方向鍵就是一般的移動，說明也只寫能用的', async () => {
    await start({ enableBoxSelect: false, enableZoom: false })
    await press('⇧ArrowRight')
    expect(aim()).toEqual([220, 200])
    expect(times('update:selection')).toBe(0)
    expect(await press('+')).toBe(false)
    expect(shown()).not.toMatch(/Shift|縮放/)
  })
})

describe('說明', () => {
  const DIR = 'src/components/library/charts'
  /** 按著 Shift 才做得到的事，說明裡要寫 → 打開那個功能的 props */
  const TOLD: Record<string, Record<string, unknown>> = {
    BeeswarmChart: {},
    BoxPlotChart: { probeable: true },
    CalendarHeatmap: {},
    CandlestickChart: { rangeSelectable: true },
    CapabilityHistogram: { rangeSelectable: true },
    CumulativeFlowChart: {},
    EcdfChart: { rangeSelectable: true },
    FanChart: { rangeSelectable: true },
    GanttChart: { editable: true },
    GridFacetChart: {},
    HexbinChart: { brushable: true },
    HorizonChart: {},
    MarginalScatterChart: {},
    ParallelCoordinatesChart: {},
    PolarAreaChart: { selectable: true },
    ProbabilityPlot: {},
    PunchCardChart: { rangeSelectable: true },
    RadialHeatmapChart: { spanSelectable: true },
    ScatterChart: { brushable: true },
    ScatterMatrixChart: {},
    StackedAreaChart: { rangeSelectable: true },
    StatusScatterMap: {},
    TimeSeriesChart: { rangeSelectable: true },
    WaferMap: { regionSelect: true },
    WaterfallChart: { selectable: true },
  }
  /** 不用寫的，與原因 */
  const OWN: Record<string, string> = {
    ContourPlot: 'Shift 只是一次走大一點',
    GaugeChart: 'Shift 只是一次走大一點',
    LineBalanceChart: 'Shift 只是一次走大一點',
    NetworkGraph: '工具列有「找最短路徑」的按鈕，不用按 Shift',
    StateTimeline: '只用在滾輪：Shift 加滾輪就是左右捲動',
  }
  const uses = readdirSync(DIR)
    .filter((f) => f.endsWith('.vue') && /\.shiftKey/.test(readFileSync(`${DIR}/${f}`, 'utf8')))
    .map((f) => f.replace('.vue', ''))

  it('用到 Shift 的圖都在上面', () => {
    expect(uses.sort()).toEqual([...Object.keys(TOLD), ...Object.keys(OWN)].sort())
  })

  it.each(Object.entries(TOLD))('%s 寫了 Shift 怎麼用', async (name, props) => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    w = await mountSample(name, props)
    expect(shown()).toContain('Shift')
  })
})
