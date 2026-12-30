import { parse } from '@vue/compiler-sfc'
import { describe, expect, it } from 'vitest'
import { attr, directives, files, handlerOf, has, modifiersOf, nameOf, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 只用鍵盤也做得完每件事、看得到焦點在哪裡（docs/DESIGN_SYSTEM.md 的「鍵盤與焦點」）。
 * 真的「看不看得到」只有瀏覽器知道；這裡擋的是寫法上一定會出問題的那幾種
 */
interface Sfc {
  script: string
  style: string
}
const partsOf = (source: string): Sfc => {
  const { descriptor } = parse(source)
  return { script: `${descriptor.script?.content ?? ''}\n${descriptor.scriptSetup?.content ?? ''}`, style: descriptor.styles.map((s) => s.content).join('\n') }
}
const parts = new Map([...sources].map(([f, source]) => [f, partsOf(source)]))

/** 元素用到的樣式：直接寫的、:class 裡的，還有 :class 用到的變數（function rowClass()、const LINK = …） */
function classesOf(node: Node, script: string): string {
  let out = attr(node, 'class') ?? ''
  for (const { exp } of directives(node, 'bind', 'class')) {
    const source = exp?.loc.source ?? ''
    out += ` ${source}`
    for (const id of new Set(source.match(/\b[A-Za-z_]\w*\b/g) ?? [])) {
      const found = new RegExp(`(?:const|function) ${id}\\b[\\s\\S]{0,1200}`).exec(script)
      if (found) out += ` ${found[0].split(/\n(?:const|function|\/\*\*|\/\/|\}|let|watch)/)[0]}`
    }
  }
  return out
}
const heard = (node: Node, ...events: string[]) => events.some((e) => directives(node, 'on', e).some((p) => p.exp))
const tabIndex = (node: Node) => attr(node, 'tabindex') ?? directives(node, 'bind', 'tabindex')[0]?.exp?.loc.source
const NATIVE = new Set(['a', 'button', 'input', 'label', 'option', 'select', 'summary', 'textarea'])
/** 按 Tab 停得到：原生控制項，或 tabindex 不是只有 -1（-1 是程式把焦點移過去用的，不是給人停的） */
const reachable = (node: Node) => {
  const at = tabIndex(node)
  if (at === undefined) return NATIVE.has(node.tag!) && node.tag !== 'label'
  return !/^-1$|\? -1 : undefined$/.test(at.trim())
}

type Rule = (tree: Node | undefined, sfc: Sfc) => [line: number, what: string][]
const scan = (rule: Rule) => files.flatMap((f) => rule(trees.get(f), parts.get(f)!).map(([line, what]) => ({ at: `${f}:${line} ${what}`, who: `${nameOf(f)} ${what}` })))
/** 一段寫在測試裡的元件，確認規則真的認得出來 */
const check = (rule: Rule, template: string, rest = '') => {
  const source = `<template>${template}</template>\n${rest}`
  return rule(treeOf(source), partsOf(source)).length
}
/** 剛好就是例外清單那些：多一個是新的漏網，少一個是例外已經用不到 */
const only = (found: { who: string }[], allowed: Record<string, string>) => expect([...new Set(found.map((f) => f.who))].sort()).toEqual(Object.keys(allowed).sort())

/** 按鈕只聽「按下去」：Enter、空白鍵送的是 click，不會有反應 */
const pressOnly: Rule = (tree) => {
  const out: [number, string][] = []
  walk(tree, (node) => {
    if (['a', 'button'].includes(node.tag!) && heard(node, 'mousedown', 'pointerdown', 'touchstart') && !heard(node, 'click', 'keydown')) out.push([node.loc.start.line, `<${node.tag}>`])
  })
  return out
}

const nameIn = (source: string) => /^(\w+)/.exec(source)?.[1] ?? source
/** 能點的不是按鈕，自己（或外層）又停不到、沒有接按鍵 */
const mouseOnly: Rule = (tree) => {
  const out: [number, string][] = []
  // 同一件事在別的地方有鍵盤做得到的入口（線與名稱都能點，停在線上按 Enter）
  const byKey = new Set<string>()
  walk(tree, (node) => {
    if (!reachable(node) || !(NATIVE.has(node.tag!) || heard(node, 'keydown'))) return
    for (const event of ['click', 'dblclick']) for (const d of directives(node, 'on', event)) byKey.add(nameIn(d.exp?.loc.source ?? ''))
  })
  walk(tree, (node, above) => {
    if (NATIVE.has(node.tag!) || /^[A-Z]/.test(node.tag!) || ['component', 'slot'].includes(node.tag!)) return
    const line = [node, ...above]
    if (line.some(reachable) && line.some((el) => heard(el, 'keydown', 'keyup'))) return
    // 遮罩：點外面關閉，鍵盤用 Esc（tests/ui/escapeLayers.spec.ts）；清單的選項：按鍵由輸入框接
    if (/(?:^|\s)inset-0/.test(attr(node, 'class') ?? '') || attr(node, 'role') === 'option') return
    let button = false
    walk(node, (el) => { if (el !== node && el.tag === 'button') button = true })
    if (button) return
    for (const d of [...directives(node, 'on', 'click'), ...directives(node, 'on', 'dblclick')]) {
      const source = d.exp?.loc.source ?? ''
      // .capture 是攔截；focus() 是點標籤文字時把焦點放進輸入框
      if (!source || modifiersOf(d).includes('capture') || /^focus(?:\(\))?$/.test(source) || byKey.has(nameIn(source))) continue
      out.push([node.loc.start.line, nameIn(source)])
    }
  })
  return out
}
const MOUSE_ONLY: Record<string, string> = {
  'ChptDataTooltip handleTooltipClick': '點一下關閉；鍵盤用 Esc',
  'ChptPopconfirm toggle': '包住使用者自己的按鈕，按 Enter 的 click 會冒泡上來',
  'ChptPopover onTriggerClick': '包住使用者自己的按鈕，按 Enter 的 click 會冒泡上來',
  'ChptSearchInput removeRecent': '清單停在這一筆時按 Delete',
  'ChptSlider onTrackClick': '點軌道跳過去；鍵盤停在把手上用方向鍵',
  'EnterpriseHeatmap onClick': '格子由 D3 畫，停留點與按鍵在格子上',
  'EnterprisePareto onClick': '長條由 D3 畫，停留點與按鍵在長條上',
  'ExcelRow grid': '雙擊列標題的邊恢復列高；鍵盤在 ChptExcelEditor 按 Alt + Shift + 0',
  'NetworkGraph onCanvasDblClick': '節點多到用 Canvas 畫時沒有節點元素，鍵盤用搜尋框選取',
  'ScatterChart onClick': '接滑鼠的透明層；鍵盤停在外面的 svg 上',
}

/** 會變的焦點樣式：focus-visible:ring-2、group-focus-visible:border-… */
const FOCUS_STYLE = /(?<![\w-])(?:group-|peer-)?focus(?:-visible|-within)?:(?!outline-none|z-)[\w[!-]/
const HOLDS_FOCUS = /focus-within:(?!outline-none)|has-\[[^\]]*focus/
/** 拿掉瀏覽器的焦點框，又沒有自己畫 */
const noRing: Rule = (tree, { script, style }) => {
  const out: [number, string][] = []
  walk(tree, (node, above) => {
    const classes = classesOf(node, script)
    if (!/(?<![\w-])outline-none/.test(classes) || !reachable(node) || FOCUS_STYLE.test(classes)) return
    if (above.some((el) => HOLDS_FOCUS.test(classesOf(el, script)))) return
    let inside = false
    walk(node, (el) => { if (el !== node && /group-focus/.test(classesOf(el, script))) inside = true })
    // 後面的兄弟元素畫：.focus-cover、peer
    const siblings = above.length ? above[above.length - 1].children! : tree!.children!
    if (inside || siblings.slice(siblings.indexOf(node) + 1).some((el) => el.type === 1 && /focus-cover|peer-focus/.test(classesOf(el, script)))) return
    // 樣式表裡寫的 .x:focus-visible
    if ((attr(node, 'class') ?? '').split(/\s+/).some((x) => x && new RegExp(`\\.${x}[^{},]*:focus`).test(style))) return
    // SVG 自己畫：記下鍵盤停在哪一個
    if (directives(node, 'on', 'focus').some((d) => watchesKeyboard(d.exp?.loc.source ?? '', script))) return
    out.push([node.loc.start.line, `<${node.tag}>`])
  })
  return out
}
/** 處理焦點時看是不是鍵盤停過來的：直接寫，或寫在呼叫的函式裡（onFocus、onFocus(id)） */
const watchesKeyboard = (expression: string, script: string) =>
  [expression, ...[...expression.matchAll(/(\w+)\(/g)].map((m) => m[1])].some((name) => /isKeyboardFocus|:focus-visible/.test(handlerOf(name, script)))
const NO_RING: Record<string, string> = {
  'ChptCommandPalette <input>': '面板裡唯一的輸入框，打開時游標就在裡面，不會到別的地方',
  'ChptFishbone <input>': '改名時才出現的輸入框，外框本來就是焦點的顏色；離開就收掉',
}

/** 自己記「鍵盤停在哪一個」的，離開時要清掉：不然會同時看到兩個焦點框 */
const staysOn: Rule = (tree, { script }) => {
  const out: [number, string][] = []
  walk(tree, (node, above) => {
    if (!directives(node, 'on', 'focus').some((d) => watchesKeyboard(d.exp?.loc.source ?? '', script))) return
    if (!heard(node, 'blur') && ![node, ...above].some((el) => heard(el, 'focusout'))) out.push([node.loc.start.line, `<${node.tag}>`])
  })
  return out
}

/** 會捲的框把焦點框畫在自己裡面：會被裡面有底色的東西蓋住 */
const coveredRing: Rule = (tree, { script }) => {
  const out: [number, string][] = []
  walk(tree, (node) => {
    const classes = classesOf(node, script)
    const region = directives(node, 'scroll-region').some((d) => !modifiersOf(d).includes('hint'))
    if (/overflow-(?:x-|y-)?auto/.test(classes) && /focus-visible:ring-inset/.test(classes) && (region || tabIndex(node) !== undefined)) out.push([node.loc.start.line, `<${node.tag}>`])
  })
  return out
}
/** 實心的藍底配畫在裡面的藍框：看不到 */
const sameColour: Rule = (tree, { script }) => {
  const out: [number, string][] = []
  walk(tree, (node) => {
    const classes = classesOf(node, script)
    if (/(?<![\w-])(?:aria-[\w[\]=-]+:)?bg-(?:accent|danger|success|warning|info)(?:-solid)?(?![\w/-])/.test(classes) && /focus-visible:ring-inset/.test(classes)) out.push([node.loc.start.line, `<${node.tag}>`])
  })
  return out
}

/** 固定住的表頭、頁首、底部按鈕列會蓋住焦點停到的東西 */
const uncovers = (source: string) => {
  const code = source.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\//g, '').replace(/(?:^|\s)\/\/.*$/gm, '')
  // sticky = false、sticky ? 是變數，不是樣式
  return !/(?<![\w-])sticky(?![\w-]|\s*[=?,)])|position:\s*sticky/.test(code) || code.includes('v-uncover-focus')
}
const STICKY: Record<string, string> = {
  AttributeAgreementChart: '表格標題的文字左右捲動時留在左邊，自己一列、下面沒有東西',
  ChartAxisPin: '圖上釘住的座標軸：焦點在圖形上，移動時由圖表自己捲',
  ChptExcelEditor: '作用中的格子不是焦點，由 scrollActiveIntoView 扣掉表頭與凍結欄',
  ChptRecipeEditor: '寬畫面才有的側欄，跟表格並排、不會重疊',
  ChptStorageMap: '寬畫面才有的側欄，跟平面圖並排、不會重疊',
  ExcelRow: 'ChptExcelEditor 的一列，同上',
  GageRRChart: '表格標題的文字左右捲動時留在左邊，自己一列、下面沒有東西',
  GridFacetChart: '列名與欄名：焦點在小圖上，移動時由圖表自己捲',
}

describe('只用鍵盤也做得完每件事', () => {
  it('按鈕接的是 click，不是只有按下去', () => {
    expect(scan(pressOnly).map((f) => f.at)).toEqual([])
    expect(check(pressOnly, '<button type="button" @mousedown.prevent="add">＋</button>')).toBe(1)
    expect(check(pressOnly, '<button type="button" @mousedown.prevent @click="add">＋</button>')).toBe(0)
  })

  it('能點的東西停得到、接得到按鍵；做不到的在別的地方有鍵盤的做法', () => {
    only(scan(mouseOnly), MOUSE_ONLY)
    expect(check(mouseOnly, '<div @click="open(row)">明細</div>')).toBe(1)
    expect(check(mouseOnly, '<tr @dblclick="edit(row)"><td>明細</td></tr>')).toBe(1)
    // 只有 tabindex 沒有接按鍵，或只有按鍵停不到
    expect(check(mouseOnly, '<div tabindex="0" @click="open(row)">明細</div>')).toBe(1)
    expect(check(mouseOnly, '<div tabindex="-1" @click="open(row)" @keydown="onKey">明細</div>')).toBe(1)
    expect(check(mouseOnly, '<div role="button" tabindex="0" @click="open(row)" @keydown.enter="open(row)">明細</div>')).toBe(0)
    expect(check(mouseOnly, '<div @click="open(row)"><button type="button" class="sr-only">明細</button></div>')).toBe(0)
    expect(check(mouseOnly, '<svg><g :tabindex="i === stop ? 0 : -1" @click="pick(i)" @keydown="onKey" /><rect @click="pick(i)" /></svg>')).toBe(0)
  })
})

describe('看得到焦點在哪裡', () => {
  it('拿掉瀏覽器的焦點框（outline-none），要自己畫一個', () => {
    only(scan(noRing), NO_RING)
    expect(check(noRing, '<span role="slider" tabindex="0" class="h-7 w-4 outline-none" />')).toBe(1)
    expect(check(noRing, '<g role="button" :tabindex="up ? 0 : undefined" :class="up ? \'outline-none\' : \'\'" @click="back" />')).toBe(1)
    // 疊上來的順序不算焦點樣式
    expect(check(noRing, '<button type="button" class="outline-none focus-visible:z-10">＋</button>')).toBe(1)
    expect(check(noRing, '<button type="button" class="outline-none focus-visible:ring-2">＋</button>')).toBe(0)
    expect(check(noRing, '<label class="focus-within:ring-2"><input class="outline-none"></label>')).toBe(0)
    expect(check(noRing, '<div tabindex="0" class="outline-none" /><span class="focus-cover" />')).toBe(0)
    expect(check(noRing, '<div :tabindex="open ? -1 : undefined" class="outline-none" />')).toBe(0)
    expect(check(noRing, '<g class="arc outline-none" tabindex="0" />', '<style scoped>.arc:focus-visible { stroke: red }</style>')).toBe(0)
  })

  it('自己記鍵盤停在哪一個的，離開時清掉（不會同時有兩個焦點框）', () => {
    expect(scan(staysOn).map((f) => f.at)).toEqual([])
    const script = "<script setup>\nfunction onFocus(id) {\n  ring.value = els.get(id).matches(':focus-visible') ? id : null\n}\n</script>"
    expect(check(staysOn, '<g tabindex="0" @focus="onFocus(id)" />', script)).toBe(1)
    expect(check(staysOn, '<g tabindex="0" @focus="onFocus(id)" @blur="ring = null" />', script)).toBe(0)
    expect(check(staysOn, '<svg @focusout="ring = null"><g tabindex="0" @focus="onFocus(id)" /></svg>', script)).toBe(0)
  })

  it('會捲的框：焦點框用 .focus-cover 畫在最上面，不畫在自己裡面', () => {
    expect(scan(coveredRing).map((f) => f.at)).toEqual([])
    expect(check(coveredRing, '<div v-scroll-region class="overflow-x-auto focus-visible:ring-2 focus-visible:ring-inset" />')).toBe(1)
    expect(check(coveredRing, '<div v-scroll-region.hint class="overflow-x-auto focus-visible:ring-2 focus-visible:ring-inset" />')).toBe(0)
  })

  it('實心底色的選中按鈕：用 SOLID_SELECTED，不把藍框畫在藍底上', () => {
    expect(scan(sameColour).map((f) => f.at)).toEqual([])
    expect(check(sameColour, '<button type="button" class="aria-pressed:bg-accent-solid focus-visible:ring-inset">日</button>')).toBe(1)
    expect(check(sameColour, '<button type="button" class="aria-pressed:bg-accent-subtle focus-visible:ring-inset">日</button>')).toBe(0)
  })

  it('有固定住的東西（sticky）就要加 v-uncover-focus', () => {
    expect(files.filter((f) => !uncovers(sources.get(f)!)).map(nameOf).sort()).toEqual(Object.keys(STICKY))
    expect(uncovers('<thead class="sticky top-0" />')).toBe(false)
    expect(uncovers('<style>.bar { position: sticky }</style>')).toBe(false)
    expect(uncovers('<div v-uncover-focus><thead class="sticky top-0" /></div>')).toBe(true)
    expect(uncovers('function show(text, sticky = false) { timer = sticky ? null : 1 }')).toBe(true)
  })

  it('每個 v-uncover-focus 裡真的有固定住的東西，或自己就是', () => {
    // 加了卻沒有東西會蓋住：每次焦點移動都白量一次
    const idle = files.filter((f) => {
      let used = false
      walk(trees.get(f), (node) => { if (has(node, 'uncover-focus')) used = true })
      return used && !/sticky|fixed/.test(sources.get(f)!)
    })
    expect(idle).toEqual([])
  })
})
