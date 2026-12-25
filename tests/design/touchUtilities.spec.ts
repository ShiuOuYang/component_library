import postcss, { type AtRule, type Container, type Rule } from 'postcss'
import tailwindcss from 'tailwindcss'
import { beforeAll, describe, expect, it } from 'vitest'
import config from '../../tailwind.config.js'
import { control } from '../../src/design/tokens.js'

/**
 * 給手指與螢幕閱讀器用的工具類別（src/design/tokensPlugin.js、tailwind.config.js）：
 * 編出來的 CSS 有沒有、包在哪個 @media 裡、跟元素自己寫的 class 誰先誰後
 */

const HOVER = '(hover: hover) and (pointer: fine)'
const CLASSES = [
  ...['touch-target', 'touch-target-sm', 'touch-target-md', 'touch-target-lg', 'touch-target-y', 'touch-target-y-sm', 'touch-target-y-lg', 'touch-target-[28px]'],
  ...['relative', 'absolute', 'fixed', 'sticky', 'sr-only', 'sr-only-parent'],
  ...['opacity-0', 'opacity-100', 'hover:bg-accent', 'group-hover:opacity-100', 'no-hover:opacity-100', 'pointer-coarse:py-2', 'py-2', 'py-0.5'],
  'focus-cover',
  ...['h-control-xs', 'min-w-control-xs', 'w-8', ...Object.keys(control).map((size) => `w-control-${size}`)],
]

let root: Container
/** 選擇器（.touch-target 這類）→ 規則；at 是包在外面的 @media */
interface Found { at: string; index: number; body: Record<string, string> }
const rules = new Map<string, Found[]>()

beforeAll(async () => {
  const result = await postcss([tailwindcss({ ...config, safelist: [], content: [{ raw: `<i class="${CLASSES.join(' ')}">` }] })]).process('@tailwind components; @tailwind utilities;', { from: undefined })
  root = result.root as Container
  let index = 0
  root.walkRules((rule: Rule) => {
    const above: string[] = []
    for (let up = rule.parent as AtRule | undefined; up; up = up.parent as AtRule | undefined) if (up.type === 'atrule') above.push(up.params)
    const body: Record<string, string> = {}
    rule.each((d) => {
      if (d.type === 'decl') body[d.prop] = d.value
    })
    const key = rule.selector.replace(/\\/g, '')
    rules.set(key, [...(rules.get(key) ?? []), { at: above.join(' / '), index: index++, body }])
  })
})
const only = (selector: string): Found => {
  const found = rules.get(selector) ?? []
  expect(found, selector).toHaveLength(1)
  return found[0]
}

describe('手指按得到的範圍', () => {
  it('touch-target*：只在手指裝置往外多出一圈，尺寸跟控制項高度同一組', () => {
    const sizes = { '': control.xs.height, '-sm': control.sm.height, '-md': control.md.height, '-lg': control.lg.height, '-[28px]': '28px' }
    for (const [suffix, size] of Object.entries(sizes)) {
      const box = only(`.touch-target${suffix}`)
      expect(box.at).toBe('(pointer: coarse)')
      expect(box.body.position).toBe('relative')
      const ring = only(`.touch-target${suffix}::before`)
      expect(ring.at).toBe('(pointer: coarse)')
      expect(ring.body).toMatchObject({ position: 'absolute', width: `max(100%, ${size})`, height: `max(100%, ${size})` })
    }
  })

  it('touch-target-y*：高度照尺寸，寬度只保證最小的那一級（左右並排的不會互相蓋到）', () => {
    const width = `max(100%, ${control.xs.height})`
    expect(only('.touch-target-y::before').body).toMatchObject({ width, height: width })
    expect(only('.touch-target-y-sm::before').body).toMatchObject({ width, height: `max(100%, ${control.sm.height})` })
    expect(only('.touch-target-y-lg::before').body).toMatchObject({ width, height: `max(100%, ${control.lg.height})` })
  })

  it('元素自己寫的定位排在後面，蓋得過 touch-target 與 sr-only-parent 的 relative', () => {
    for (const own of ['.absolute', '.fixed', '.sticky']) {
      expect(only(own).index).toBeGreaterThan(only('.touch-target').index)
      expect(only(own).index).toBeGreaterThan(only('.sr-only-parent').index)
    }
  })

  it('pointer-coarse:py-2 蓋得過元素原本的 py-0.5', () => {
    const coarse = only('.pointer-coarse:py-2')
    expect(coarse.at).toBe('(pointer: coarse)')
    expect(coarse.index).toBeGreaterThan(only('.py-0.5').index)
  })
})

describe('滑過才有的樣子', () => {
  it('hover: 與 group-hover: 只在有滑鼠時生效，手指點過之後不會卡住', () => {
    expect(only('.hover:bg-accent:hover').at).toBe(HOVER)
    expect(only('.group:hover .group-hover:opacity-100').at).toBe(HOVER)
  })

  it('no-hover: 剛好相反，而且蓋得過 opacity-0', () => {
    const shown = only('.no-hover:opacity-100')
    expect(shown.at).toBe(`not all and ${HOVER}`)
    expect(shown.index).toBeGreaterThan(only('.opacity-0').index)
  })
})

describe('只給螢幕閱讀器的文字', () => {
  it('sr-only 是絕對定位，sr-only-parent 給它一個位置的依據', () => {
    expect(only('.sr-only').body.position).toBe('absolute')
    expect(only('.sr-only-parent').body).toEqual({ position: 'relative' })
  })

  it('sr-only fixed：元件最外層就是報讀區時，fixed 蓋得過 sr-only 的 absolute', () => {
    expect(only('.fixed').index).toBeGreaterThan(only('.sr-only').index)
  })
})

describe('控制項的寬度', () => {
  it('w-control-* 跟高度同一組；原本只有 h- 與 min-w-，工具列的方形圖示鈕寫了 w-control-sm 卻沒有寬度', () => {
    for (const [size, g] of Object.entries(control)) expect(only(`.w-control-${size}`).body.width).toBe(g.height)
    expect(only('.w-8').body.width).toBe('2rem')
  })
})

describe('焦點框畫在最上面', () => {
  it('focus-cover：平常不佔位置，前面那個東西有鍵盤焦點時才出現；蓋得過固定的表頭，但不擋滑鼠', () => {
    const { body } = only('.focus-cover')
    expect(body).toMatchObject({ display: 'none', position: 'absolute', inset: '0', 'pointer-events': 'none' })
    // 表格的固定表頭最高到 z-30
    expect(Number(body['z-index'])).toBeGreaterThan(30)
    // 畫在裡面，才不會被外層切掉
    expect(body['outline-offset']).toBe('-2px')
    expect(only(':focus-visible ~ .focus-cover').body).toEqual({ display: 'block' })
  })
})
