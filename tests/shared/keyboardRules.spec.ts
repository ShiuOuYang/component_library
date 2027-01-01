import { readdirSync, readFileSync } from 'node:fs'
import postcss, { type AtRule, type Rule } from 'postcss'
import { describe, expect, it } from 'vitest'
import { attr, directives, files, handlerOf, has, isText, isTyped, kindsOf, modifiersOf, nameOf, sources, treeOf, trees, walk, type Node } from './templates'

/**
 * 手機、平板的螢幕鍵盤（shared/typing.ts、shared/visibleArea.ts）：
 * 代碼照打不改字、按 Enter 真的送出 Enter、數字有數字鍵盤、浮層不躲在鍵盤後面。
 * 新的元件忘了寫時，在這裡就看得出來
 */
const bound = (node: Node, name: string) => directives(node, 'bind', name).length > 0
const asTyped = (node: Node) => directives(node, 'bind').some((p) => !p.arg && p.exp?.loc.source === 'AS_TYPED')
const at = (node: Node) => `${node.loc.start.line} <${node.tag}>`

/** 搜尋框、只寫了其中幾個屬性的代碼欄位：要整組用 AS_TYPED，不然 iPhone 還是會改字 */
function halfTyped(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag !== 'input' || !isText(node) || asTyped(node)) return
    const wants = kindsOf(node).includes('search') || ['spellcheck', 'autocapitalize', 'autocorrect'].some((name) => attr(node, name) !== undefined)
    if (wants) found.push(at(node))
  })
  return found
}

/** 圖示是掃描、識別證的 ChptInput 是打代碼的，要有 code */
function plainCodes(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag === 'ChptInput' && /^(?:qr_code|barcode|badge|sensors)/.test(attr(node, 'prefix-icon') ?? '') && attr(node, 'code') === undefined) found.push(at(node))
  })
  return found
}

/** 自己處理 Enter 的文字、數字輸入框沒有 enterkeyhint。type="search" 的鍵盤本來就送 Enter */
function lostEnter(source: string): string[] {
  const found: string[] = []
  walk(treeOf(source), (node) => {
    if (node.tag !== 'input' || !isTyped(node) || kindsOf(node).includes('search') || attr(node, 'enterkeyhint') || bound(node, 'enterkeyhint')) return
    const enter = directives(node, 'on', 'keydown').some((on) => modifiersOf(on).includes('enter') || /'Enter'/.test(handlerOf(on.exp?.loc.source.trim() ?? '', source)))
    if (enter) found.push(at(node))
  })
  return found
}

/** 只有正數的 type="number" 沒有 inputmode：iPhone 會跳出整個符號鍵盤 */
function bigKeyboard(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    if (node.tag === 'input' && attr(node, 'type') === 'number' && Number(attr(node, 'min') ?? -1) >= 0 && !attr(node, 'inputmode') && !bound(node, 'inputmode')) found.push(at(node))
  })
  return found
}

/** 蓋滿畫面、裡面可以打字（或放什麼都可以的插槽）的浮層：下半截——多半就是「確定」——在鍵盤後面 */
function behindKeyboard(tree: Node | undefined): string[] {
  const found: string[] = []
  walk(tree, (node) => {
    const words = `${attr(node, 'class') ?? ''} ${directives(node, 'bind', 'class')[0]?.exp?.loc.source ?? ''}`
    if (!/\binset-0\b/.test(words) || !/\bfixed\b/.test(words) || has(node, 'above-keyboard')) return
    let typed = false
    walk(node, (inner) => (typed ||= inner.tag === 'slot' || isTyped(inner) || /^Chpt\w*(?:Input|Number|Select|Picker|Complete)$/.test(inner.tag ?? '')))
    if (typed) found.push(at(node))
  })
  return found
}

/** 字級設在哪些 class 上（只看 <style>） */
function sizedClasses(source: string): string[] {
  const css = [...source.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, , body]) => /(?:^|[;\s])font(?:-size)?\s*:|@apply[^;]*\stext-(?:xs|sm|base|\d?[lx]+|\[)/.test(body)).flatMap(([, selector]) => [...selector.matchAll(/\.([\w-]+)/g)].map((m) => m[1]))
}
/** 字級寫在 <style>、style 或 text-[13px] 的輸入框：styles/library.css 管不到，iPhone 一點就把整頁放大 */
function ownSize(source: string): string[] {
  const sized = sizedClasses(source)
  const found: string[] = []
  walk(treeOf(source), (node) => {
    if (!isTyped(node)) return
    const written = ['class', 'style'].flatMap((name) => [attr(node, name) ?? '', directives(node, 'bind', name)[0]?.exp?.loc.source ?? '']).join(' ')
    // 變數、函式：看它的內容（到下一個不縮排的行為止）
    const words = [written, ...[...written.matchAll(/[a-z_$][\w$]*/gi)].map(([name]) => new RegExp(`(?:const|function) ${name.replace(/\$/g, '\\$&')}\\b[\\s\\S]*?\\n(?=\\S)`).exec(source)?.[0] ?? '')].join('\n')
    if (/\btext-\[\d|font-?size/i.test(words) || sized.some((name) => new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(words))) found.push(at(node))
  })
  return found
}

/** 看過了、不用寫的 */
const BEHIND: Record<string, string> = {
  ChptModal: 'window 模式自己移動、縮短視窗',
  ChptDropOverlay: '拖檔案進來時才有，不會同時打字',
  ChptIdleTimeout: '插槽只放說明文字；打開時焦點移到按鈕，鍵盤就收起來',
  ChptChartFrame: '全螢幕看圖：工具列在最上面，跟著鍵盤縮短的話圖會一直重畫',
}
/** 直接用 window.innerHeight 的：鍵盤打開時它不會變小，要改用 visibleArea() */
const INNER_HEIGHT: Record<string, string> = {
  'shared/visibleArea.ts': '就是這裡',
  'ui/ChptModal.vue': '拖曳、縮放的範圍；打字時另外處理',
  'ui/ChptAnchor.vue': '是不是捲到底',
  'shared/uncoverFocus.ts': '看固定的橫條蓋在哪裡；橫條照整個版面排，不管鍵盤',
  'shared/useRowWindow.ts': '算要畫到第幾列；被鍵盤蓋住的也先畫好，鍵盤收起來時才不會空著',
  'excel/ChptExcelEditor.vue': '拖曳選取時，游標不超出表格',
}
const HALF: Record<string, string> = { ChptPinInput: '驗證碼的字母一律大寫' }
const ENTER: Record<string, string> = {
  ChptAutocomplete: '點清單裡的就好；表單裡「下一個」才方便',
  ChptSelect: '點清單裡的就好；表單裡「下一個」才方便',
  ChptTimePicker: '離開那一格就收，按「下一個」一樣',
  ChptCronInput: '離開那一格就收，按「下一個」一樣',
}
const list = (find: (file: string) => string[]) => files.flatMap((f) => find(f).map((where) => ({ name: nameOf(f), at: `${f}:${where}` })))
function expectOnly(hits: { name: string; at: string }[], fine: Record<string, string>): void {
  expect(hits.filter(({ name }) => !fine[name]).map((hit) => hit.at)).toEqual([])
  // 例外清單裡已經用不到的要拿掉
  expect(Object.keys(fine).filter((name) => !hits.some((hit) => hit.name === name))).toEqual([])
}

describe('手機、平板的螢幕鍵盤', () => {
  it('搜尋框、代碼欄位用 v-bind="AS_TYPED"，不自動改字', () => {
    expect(files.length).toBeGreaterThan(400)
    expectOnly(list((f) => halfTyped(trees.get(f))), HALF)
  })

  it('掃描、識別證的 ChptInput 加 code', () => {
    expectOnly(list((f) => plainCodes(trees.get(f))), {})
  })

  it('按 Enter 要做事的輸入框有 enterkeyhint（不然 Android 的鍵盤只會跳到下一格）', () => {
    expectOnly(list((f) => lostEnter(sources.get(f)!)), ENTER)
  })

  it('只有正數的 type="number" 有 inputmode', () => {
    expectOnly(list((f) => bigKeyboard(trees.get(f))), {})
  })

  it('蓋滿畫面、可以打字的浮層有 v-above-keyboard', () => {
    expectOnly(list((f) => behindKeyboard(trees.get(f))), BEHIND)
  })

  it('自己算位置的用 visibleArea()，不用 window.innerHeight', () => {
    const root = 'src/components/library'
    const using = (readdirSync(root, { recursive: true }) as string[]).filter((f) => /\.(vue|ts)$/.test(f) && readFileSync(`${root}/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '').includes('innerHeight'))
    expect(using.sort()).toEqual(Object.keys(INNER_HEIGHT).sort())
  })

  it('iPhone：輸入框的字級寫成 class（text-sm、text-xs 或不寫），styles/library.css 才放大得到 16px', () => {
    expectOnly(list((f) => ownSize(sources.get(f)!)), {})
    const guard: Rule[] = []
    postcss.parse(readFileSync('src/styles/library.css', 'utf8')).walkAtRules('supports', (rule: AtRule) => {
      if (rule.params === '(-webkit-touch-callout: none)') rule.walkRules((inner) => void guard.push(inner))
    })
    const sizes = (word: string) => guard.filter((rule) => rule.selector.includes(word) && !rule.selector.includes('::')).flatMap((rule) => rule.nodes).flatMap((n) => (n.type === 'decl' && n.prop === 'font-size' ? [n.value] : []))
    expect(sizes('.text-xs')).toEqual(['16px'])
    expect(sizes('.text-sm')).toEqual(['16px'])
    expect(sizes('contenteditable')).toEqual(['max(16px, 100%)'])
  })

  it('檢查的方法有效', () => {
    const sfc = (template: string, script = '') => `<template>\n${template}\n</template>\n<script setup lang="ts">\n${script}\n</script>`
    const tree = (template: string) => treeOf(sfc(template))
    expect(halfTyped(tree('<input type="search"><input spellcheck="false"><input autocorrect="off" type="text">'))).toEqual(['2 <input>', '2 <input>', '2 <input>'])
    expect(halfTyped(tree('<input type="search" v-bind="AS_TYPED"><input><input type="password" spellcheck="false"><textarea spellcheck="false" />'))).toEqual([])
    expect(plainCodes(tree('<ChptInput prefix-icon="badge" /><ChptInput prefix-icon="search" /><ChptInput code prefix-icon="qr_code_scanner" />'))).toEqual(['2 <ChptInput>'])
    const save = 'function save(e: KeyboardEvent) { if (e.key === \'Enter\') emit("save") }'
    expect(lostEnter(sfc('<input @keydown.enter="save()"><input type="number" @keydown="save">', save))).toEqual(['2 <input>', '2 <input>'])
    expect(lostEnter(sfc('<input type="search" @keydown.enter="save()"><input enterkeyhint="done" @keydown="save"><input :enterkeyhint="a" @keydown="save"><input @keydown.esc="save()">', save))).toEqual([])
    expect(behindKeyboard(tree('<div class="fixed inset-0"><form><textarea /></form></div><div class="inset-0" :class="a ? \'fixed\' : \'absolute\'"><slot /></div><div class="fixed inset-0"><ChptScanInput /></div>'))).toEqual(['2 <div>', '2 <div>', '2 <div>'])
    expect(behindKeyboard(tree('<div v-above-keyboard class="fixed inset-0"><input /></div><div class="fixed inset-0"><button /><input type="checkbox"></div><div class="absolute inset-0"><input /></div>'))).toEqual([])
    const styled = (template: string, css: string, script = '') => `${sfc(template, script)}\n<style scoped>\n${css}\n</style>`
    expect(ownSize(styled('<input class="a"><textarea class="b" /><input class="text-[13px]"><input style="font-size: 12px">', '.a { @apply h-7 text-xs; }\n.b:focus { font: inherit; }'))).toEqual(['2 <input>', '2 <textarea>', '2 <input>', '2 <input>'])
    expect(ownSize(styled('<input :class="big"><input :style="look">', '', "const big = 'px-2 text-[13px]'\nconst look = {\n  fontSize: '14px',\n}\n"))).toEqual(['2 <input>', '2 <input>'])
    expect(ownSize(styled('<input class="a text-xs"><input type="checkbox" class="b"><span class="b">1</span><input :class="CONTROL">', '.a { @apply h-7; }\n.b { font-size: 12px; }\n.a-b { font-size: 12px; }', "const CONTROL = 'px-2 text-sm'\nconst look = { fontSize: '14px' }\n"))).toEqual([])
    expect(bigKeyboard(tree('<input type="number" min="0">'))).toEqual(['2 <input>'])
    expect(bigKeyboard(tree('<input type="number"><input type="number" min="-5"><input type="number" min="0" inputmode="numeric"><input type="number" min="1" :inputmode="a">'))).toEqual([])
  })
})
