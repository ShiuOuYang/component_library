import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { elementToSvg } from '@/components/library/charts/utils/chartExport'
import { mountSample } from './mountSample'
import { CHART_SAMPLES } from './samples'
import { parseSvg, stubCanvas, stubPresentationAttributes, stubTextLayout } from './exportLayout'

/** 可以開的功能全部打開（多出來的按鈕、選單、提示文字也要檢查） */
function everythingOn(s: (typeof CHART_SAMPLES)[number]): Record<string, unknown> {
  const defs = (s.component as unknown as { props: Record<string, { type: unknown; default?: unknown }> }).props
  const on = Object.entries(defs).filter(([key, def]) => [def.type].flat().includes(Boolean) && def.default === false && !(key in s.props) && !/^(auto|include|loading|readonly|clustered|directed|flip|reverse|limit)/.test(key))
  return { ...Object.fromEntries(on.map(([key]) => [key, true])), ...('title' in defs ? { title: '六月產線' } : {}) }
}

const CHARTS = 'src/components/library/charts'
/** 只有操作用的按鈕：清除、重設、關閉、上一個／下一個、全部展開…（麵包屑、圖例、切換看得出現在的狀態，不在這裡） */
const OPERATIONS =
  /(?<![\w-])data-(clear(-[\w-]+)?|reset(-[\w-]+)?|takt-reset|sim-(clear|close|reset|step)|close(-[\w-]+)?|(prev|next)-[\w-]+|\w+-(prev|next)|facet-back|include-all|toggle-exclude|pin-(optimum|remove)|zoom-(range|related)|(expand|collapse)-all|add-change-btn|show-all-layers|drill-back|find-window|collapse-others|to-base|remove-change|clusters-(dec|inc))(?=[\s=>])/

it.each(readdirSync(CHARTS).filter((file) => file.endsWith('.vue')))('%s：操作用的按鈕標了 data-export-ignore', (file) => {
  const template = readFileSync(`${CHARTS}/${file}`, 'utf8').split('\n</template>')[0]
  /** 目前在幾層標了 data-export-ignore 的元素裡（整塊都不匯出的，裡面的按鈕不用再標） */
  const open: { tag: string; ignored: boolean }[] = []
  const missing: string[] = []
  for (const [, end, tag, rest, close] of template.matchAll(/<(\/?)([\w-]+)((?:[^>"]|"[^"]*")*?)(\/?)>/g)) {
    if (end) {
      while (open.length && open.pop()!.tag !== tag);
      continue
    }
    const names = rest.replace(/"[^"]*"/g, '""')
    const ignored = !!open[open.length - 1]?.ignored || /(?<![\w:-])data-export-ignore/.test(names)
    if (/^(button|ChptButton)$/.test(tag) && !ignored && OPERATIONS.test(names)) missing.push(names.trim())
    if (!close && !/^(input|br|img|hr)$/.test(tag)) open.push({ tag, ignored })
  }
  expect(missing).toEqual([])
})

describe.each(CHART_SAMPLES.map((s) => [s.name, s] as const))('匯出 %s', (name, s) => {
  let restore = () => {}
  beforeEach(() => {
    restore = stubTextLayout()
    stubPresentationAttributes()
    stubCanvas()
    // 每個元素都一樣大、文字不換行：這裡只看寫出來的內容，不看位置
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 4000, 400))
  })
  afterEach(() => {
    restore()
    vi.restoreAllMocks()
  })

  it('檔案合法、乾淨，沒有操作用的文字；匯出後頁面不變', async () => {
    const wrapper = await mountSample(name, everythingOn(s))
    const root = wrapper.element as HTMLElement
    // 螢幕閱讀器專用的文字在瀏覽器裡是 1×1 px，本來就不匯出；這裡沒有載入樣式表
    root.querySelectorAll<HTMLElement>('.sr-only').forEach((node) => (node.style.display = 'none'))
    const before = root.outerHTML
    const { svg } = elementToSvg(root)
    expect(root.outerHTML).toBe(before)
    wrapper.unmount()

    const out = parseSvg(svg)
    const nodes = [out, ...out.querySelectorAll('*')]
    const names = new Set(nodes.flatMap((n) => [...n.attributes].map((a) => a.name)))
    // 頁面用的屬性、只有瀏覽器認得的寫法
    expect([...names].filter((n) => /^(class|role|tabindex|on|data-|aria-|dominant-baseline|alignment-baseline|paint-order)/.test(n))).toEqual([])
    expect(nodes.filter((n) => n.tagName === 'foreignObject' || n.tagName === 'style')).toEqual([])
    expect(svg.match(/rgba?\([^)]*\)|var\(--[^)]*\)|currentColor|url\("/g)).toBeNull()
    // 引用到的都在檔案裡
    const ids = nodes.filter((n) => n.id).map((n) => n.id)
    expect(new Set(ids).size).toBe(ids.length)
    const used = [...svg.matchAll(/url\(#([^)]+)\)|href="#([^"]+)"/g)].map((m) => m[1] ?? m[2])
    expect(used.filter((id) => !ids.includes(id))).toEqual([])
    // 底色以外真的有畫出東西
    expect(nodes.filter((n) => /^(path|rect|circle|line|polygon|polyline|image|text)$/.test(n.tagName)).length).toBeGreaterThan(3)

    const text = [...out.querySelectorAll('text')].map((t) => t.textContent!)
    expect(text.filter((t) => /點一下|點選|點擊|點節點|拖曳|拖過|拖一段|滾輪|雙擊|框選|按 ?Esc|滑鼠|手指|清除|重設|取消選取|搜尋/.test(t))).toEqual([])
  })
})
