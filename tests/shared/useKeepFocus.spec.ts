import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref, type PropType, type SetupContext } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import { markPlace, useKeepFocus } from '@/components/library/shared/useKeepFocus'
import { useScanListener } from '@/components/library/shared/useScanListener'

type Render = () => ReturnType<typeof h> | null
const Box = defineComponent({
  props: { draw: { type: Function as PropType<Render>, required: true }, part: { type: Function as PropType<() => Element | null>, default: undefined }, back: Boolean },
  setup(props) {
    useKeepFocus(props.part, { back: props.back })
    return () => props.draw()
  },
})

let w: VueWrapper
const $ = (id: string) => document.getElementById(id)!
const focused = () => (document.activeElement === document.body ? '' : document.activeElement!.id)
const button = (id: string, attrs: Record<string, unknown> = {}) => h('button', { key: id, id, ...attrs }, id)
function show(draw: Render, more: { part?: () => Element | null; back?: boolean } = {}) {
  w = mount(Box, { props: { draw, ...more }, attachTo: document.body })
}
const key = (name: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init })
  ;(document.activeElement ?? document.body).dispatchEvent(event)
  return event.defaultPrevented
}
let time = 0
/** 用鍵盤按下去：瀏覽器在 keydown 之後送 click。跟上一次隔一秒，剛交過去的也按得到 */
async function press(id: string, name = 'Enter') {
  vi.spyOn(performance, 'now').mockReturnValue((time += 1000))
  $(id).focus()
  if (!key(name)) $(id).click()
  await settled()
}
/** 等畫面更新、交過去 */
const settled = async () => {
  for (let i = 0; i < 4; i++) await nextTick()
}

beforeEach(() => {
  // 前一個測試可能是用滑鼠按的
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Shift', bubbles: true }))
})
afterEach(() => {
  w?.unmount()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

describe('按了之後不見了', () => {
  /** 一列兩顆：編輯、刪除 */
  function rows(names: string[], extra: Render = () => null) {
    const list = ref(names)
    show(() => h('div', [h('ul', list.value.map((n) => h('li', { key: n }, [button(`e${n}`), button(`d${n}`, { onClick: () => (list.value = list.value.filter((x) => x !== n)) })]))), extra()]))
    return list
  }

  it('刪掉一列：下一列的同一顆；刪的是最後一列：前一列的', async () => {
    rows(['1', '2', '3'])
    await press('d2')
    expect(focused()).toBe('d3')
    await press('d3')
    expect(focused()).toBe('d1')
  })

  it('每一列的按鈕不一樣多：還是下一列（沒有就上一列）的同一顆，不是同一個位置的', async () => {
    const list = ref(['1', '2', '3', '4'])
    const remove = (n: string) => button(`d${n}`, { class: 'del', onClick: () => (list.value = list.value.filter((x) => x !== n)) })
    // 1、3 多一個開關；4 不能刪，最後是新增
    const row = (n: string) => h('li', { key: n }, [h('span', [button(`e${n}`)]), n === '1' || n === '3' ? h('input', { id: `c${n}`, type: 'checkbox' }) : null, n === '4' ? null : remove(n)])
    show(() => h('div', [h('ul', [...list.value.map(row), h('li', { key: 'end' }, [button('add'), button('group')])]), button('del')]))
    await press('d1')
    expect(focused()).toBe('d2')
    await press('d3')
    expect(focused()).toBe('d2')
    // 隔壁都沒有同一種的：接著的那一個
    await press('d2')
    expect(focused()).toBe('e4')
  })

  it('樣式一樣、做的事不一樣的不算：先找名稱一樣的，再找 data-* 一樣的', async () => {
    const list = ref(['1', '2', '3'])
    const icon = (id: string, label: string, attrs: Record<string, unknown> = {}) => h('button', { id, class: 'icon', 'aria-label': label, ...attrs }, 'close')
    // 接著的是群組；上一列有同一顆
    show(() => h('ul', [...list.value.map((n) => h('li', { key: n }, [icon(`d${n}`, '刪除條件', { onClick: () => (list.value = list.value.filter((x) => x !== n)) })])), h('li', { key: 'g' }, [button('and'), icon('dg', '刪除群組')])]))
    await press('d3')
    expect(focused()).toBe('d2')
    w.unmount()
    // 每一列的名稱都不一樣
    list.value = ['1', '2']
    const named = (n: string) => h('li', { key: n }, [icon(`e${n}`, `編輯 ${n}`, { 'data-edit': n }), icon(`d${n}`, `刪除 ${n}`, { 'data-remove': n, onClick: () => (list.value = list.value.filter((x) => x !== n)) })])
    show(() => h('ul', [...list.value.map(named), h('li', { key: 'g' }, [icon('eg', '編輯 群組', { 'data-edit': '' }), icon('dg', '刪除 群組', { 'data-remove-group': '' })])]))
    await press('d2')
    expect(focused()).toBe('d1')
    await press('d1')
    expect(focused()).toBe('eg')
  })

  it('同一種的有好幾顆：先找字一樣的，再看是第幾顆', async () => {
    const list = ref(['1', '2', '3'])
    const small = (id: string, text: string, n: string) => h('button', { id, class: 'xs', onClick: () => (list.value = list.value.filter((x) => x !== n)) }, text)
    show(() => h('ul', list.value.map((n) => h('li', { key: n }, [n === '2' ? small('view2', '檢視', n) : null, small(`edit${n}`, '編輯', n), small(`done${n}`, n === '3' ? '再開' : '完成', n)]))))
    await press('done1')
    expect(focused()).toBe('done2')
    await press('done2')
    expect(focused()).toBe('done3')
  })

  it('全部刪完：清單外面的下一個；都沒有時停在元件上，離開後恢復原狀', async () => {
    rows(['1'], () => button('add'))
    await press('d1')
    expect(focused()).toBe('add')
    w.unmount()
    const list = rows(['1'])
    await press('d1')
    expect(document.activeElement).toBe(w.element)
    expect(w.attributes('tabindex')).toBe('-1')
    list.value = ['2']
    await settled()
    $('d2').focus()
    expect(w.attributes('tabindex')).toBeUndefined()
  })

  it('原地換成別的按鈕：就是它；整塊換掉：新內容的第一個', async () => {
    const step = ref(0)
    const next = { onClick: () => step.value++ }
    show(() =>
      h('div', [
        button('help'),
        step.value < 2 ? h('div', { key: 'a' }, [button('set'), step.value === 0 ? button('start', next) : button('stop', next)]) : h('div', { key: 'b' }, [h('div', { key: 'c' }, [button('x'), button('y'), button('z')])]),
      ]),
    )
    await press('start')
    expect(focused()).toBe('stop')
    // 前後還有別的（help）也一樣
    await press('stop')
    expect(focused()).toBe('x')
  })

  it('整塊重新產生、還是同一顆（換下一筆）：就是它', async () => {
    const n = ref(1)
    show(() => h('div', [button('help'), h('div', { key: n.value }, [h('button', { id: `prev${n.value}` }, '上一筆'), h('button', { id: `next${n.value}`, onClick: () => n.value++ }, '下一筆')])]))
    await press('next1')
    expect(focused()).toBe('next2')
  })

  it('原本停用的恢復了、最後一列後面補上新的一列：也算', async () => {
    const running = ref(false)
    show(() => h('div', [running.value ? null : button('start', { onClick: () => (running.value = true) }), button('stop', { disabled: !running.value }), button('reset')]))
    await press('start')
    expect(focused()).toBe('stop')
    w.unmount()
    // 一頁兩列，後面還有
    const all = ref(['1', '2', '3', '4'])
    const row = (n: string) => h('li', { key: n }, [button(`e${n}`), h('button', { id: `d${n}`, onClick: () => (all.value = all.value.filter((x) => x !== n)) }, '刪除')])
    show(() => h('div', [h('ul', all.value.slice(0, 2).map(row)), button('next')]))
    await press('d2')
    expect(focused()).toBe('d3')
  })

  it('根節點整個換掉：新內容的第一個；元件自己也不在了就不管', async () => {
    const done = ref(false)
    show(() => (done.value ? h('section', [button('again'), button('print')]) : h('form', [button('a'), button('ok', { onClick: () => (done.value = true) })])))
    await press('ok')
    expect(focused()).toBe('again')
    w.unmount()

    // 外面那一層沒有用到；元件還在、只是什麼都沒畫的也一樣
    const gone = ref(false)
    w = mount({ render: () => h('div', [button('out'), gone.value ? null : h(Box, { draw: () => h('div', [button('p'), button('q', { onClick: () => (gone.value = true) })]) })]) }, { attachTo: document.body })
    await press('q')
    expect(focused()).toBe('')
    w.unmount()
    w = mount({ render: () => h('div', [h(Box, { draw: () => (gone.value ? null : button('q', { onClick: () => (gone.value = true) })) }), button('out')]) }, { attachTo: document.body })
    gone.value = false
    await settled()
    await press('q')
    expect(focused()).toBe('')
  })

  it('按 ✕ 整個元件不見的（一排標籤）：下一個標籤的 ✕，最後一個就往前；都沒有了就回到進來之前的', async () => {
    const tags = ref(['1', '2', '3'])
    const Tag = {
      props: ['n'],
      setup(p: { n: string }) {
        useKeepFocus(undefined, { siblings: true })
        return () => h('span', [button(`x${p.n}`, { class: 'close', onClick: () => (tags.value = tags.value.filter((x) => x !== p.n)) })])
      },
    }
    w = mount({ render: () => h('div', [h('p', [button('a')]), ...tags.value.map((n) => h(Tag, { key: n, n })), button('add')]) }, { attachTo: document.body })
    $('add').focus()
    await press('x2')
    expect(focused()).toBe('x3')
    await press('x3')
    expect(focused()).toBe('x1')
    // 一路交過來的，還記得最早是從哪裡進來的
    await press('x1')
    expect(focused()).toBe('add')
    tags.value = ['4', '5']
    await settled()
    // 直接在裡面開始按的：不知道要回哪裡，就不動
    ;(document.activeElement as HTMLElement).blur()
    await press('x4')
    await press('x5')
    expect(focused()).toBe('')
  })

  it('通知都關掉了：回到進來之前的那一個', async () => {
    const list = ref(['1', '2'])
    show(() => h('div', [h('section', { id: 'region' }, list.value.map((n) => button(`x${n}`, { onClick: () => (list.value = list.value.filter((x) => x !== n)) }))), button('work')]), {
      part: () => document.getElementById('region'),
      back: true,
    })
    $('work').focus()
    await press('x1')
    expect(focused()).toBe('x2')
    await press('x2')
    expect(focused()).toBe('work')
  })

  it('清單整個重新載入：原本位置上還是同一種按鈕就是它；換成別的內容才從頭開始', async () => {
    const rows = ref<string[] | null>(['1', '2', '3'])
    const result = ref(false)
    const row = (n: string) => h('li', { key: n }, [button(`e${n}`, { class: 'edit' }), button(`d${n}`, { class: 'del', onClick: () => (rows.value = null) })])
    show(() =>
      h('div', [
        rows.value
          ? h('ul', { key: `list${rows.value.length}` }, rows.value.map(row))
          : result.value
            ? h('div', { key: 'done' }, ['x', 'y', 'z', 'p', 'q'].map((n) => button(n, { class: 'edit' })))
            : h('p', { 'aria-busy': 'true' }),
      ]),
    )
    await press('d2')
    expect(focused()).toBe('')
    rows.value = ['1', '3']
    await settled()
    expect(focused()).toBe('d3')
    // 原本四顆，換上來的兩顆：還在一半以上
    await press('d3')
    rows.value = ['1']
    await settled()
    expect(focused()).toBe('d1')
    await press('d1')
    result.value = true
    await settled()
    expect(focused()).toBe('x')
  })

  it('一個包一個：裡面的整個不見了，還有外面的可以交', async () => {
    const open = ref(true)
    show(() => h('div', [button('row'), open.value ? h(Box, { draw: () => h('div', [button('close', { onClick: () => (open.value = false) })]) }) : null]))
    await press('close')
    expect(focused()).toBe('row')
  })

  it('停用的、標成停用的、看不到的跳過；容器本身可以聚焦也算', async () => {
    const gone = ref(false)
    show(() =>
      h('div', [gone.value ? null : button('go', { onClick: () => (gone.value = true) }), button('a', { disabled: true }), button('b', { 'aria-disabled': 'true' }), h('div', { style: 'display: none' }, [button('c')]), button('d', { hidden: true }), button('e')]),
    )
    await press('go')
    expect(focused()).toBe('e')
    w.unmount()

    gone.value = false
    show(() => h('div', [h('div', { id: 'pad', tabindex: 0 }, [gone.value ? null : button('go', { onClick: () => (gone.value = true) })])]))
    await press('go')
    expect(focused()).toBe('pad')
  })

  it('過一下才不見（等伺服器回應）也一樣；用別的方式按的（Delete、選了一個選項）也算', async () => {
    const list = rows(['1', '2', '3'])
    $('e1').focus()
    key('Delete')
    await settled()
    expect(focused()).toBe('e1')
    list.value = ['2', '3']
    await settled()
    expect(focused()).toBe('e2')
    $('d2').focus()
    $('d2').dispatchEvent(new Event('change', { bubbles: true }))
    list.value = ['3']
    await settled()
    expect(focused()).toBe('d3')
  })

  it('用程式聚焦的（tabindex="-1"）：看它排在哪裡，也不會交給 Tab 走不到的', async () => {
    const gone = ref(false)
    show(() => h('div', [button('a'), gone.value ? null : button('go', { tabindex: -1, onClick: () => (gone.value = true) }), button('x', { tabindex: -1 }), button('b'), button('c')]))
    await press('go')
    expect(focused()).toBe('b')
  })

  it('還在載入（aria-busy）：等好了才交；等的時候自己去了別的地方就不搶', async () => {
    const step = ref('idle')
    show(() => h('div', [h('div', [step.value === 'idle' ? button('open', { onClick: () => (step.value = 'wait') }) : step.value === 'wait' ? h('p', { key: 'w', 'aria-busy': 'true' }) : button('shot')]), button('file')]))
    await press('open')
    expect(focused()).toBe('')
    key('Enter')
    step.value = 'on'
    await settled()
    expect(focused()).toBe('shot')

    for (const leave of [() => key('Tab'), () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })), () => $('file').focus()]) {
      step.value = 'idle'
      await settled()
      await press('open')
      leave()
      const at = focused()
      step.value = 'on'
      await settled()
      expect(focused()).toBe(at)
    }
  })

  it('按之前就在載入的、按鈕自己標的 aria-busy：不用等', async () => {
    const gone = ref(false)
    show(() => h('div', [h('p', { 'aria-busy': 'true' }), gone.value ? null : button('go', { onClick: () => (gone.value = true) }), button('save', { 'aria-busy': gone.value || undefined })]))
    await press('go')
    expect(focused()).toBe('save')
  })

  it('元件自己接著移動焦點：以它為準，中間不會先跳到旁邊', async () => {
    const list = ref(['a', 'b'])
    const heard = vi.fn()
    show(() =>
      h('div', [
        ...list.value.map((n) =>
          button(n, {
            onFocus: () => heard(n),
            onClick: () => {
              list.value = list.value.filter((x) => x !== n)
              void nextTick(() => $('name').focus())
            },
          }),
        ),
        h('input', { id: 'name' }),
      ]),
    )
    await press('a')
    expect(focused()).toBe('name')
    expect(heard.mock.calls).toEqual([['a']])
  })
})

describe('按的是別的地方，焦點還回來之後才不見', () => {
  it('從選單刪除：選單把焦點還給那一列的按鈕，那一列接著不見：下一列的', async () => {
    const list = ref(['1', '2', '3'])
    show(() => h('div', list.value.map((n) => button(`more${n}`))))
    const menu = document.body.appendChild(document.createElement('button'))
    menu.id = 'menu'
    menu.onclick = () => {
      $('more2').focus()
      list.value = ['1', '3']
    }
    await press('menu')
    expect(focused()).toBe('more3')
    // 用滑鼠按選單的不動
    menu.onclick = () => {
      $('more3').focus()
      list.value = ['1']
    }
    menu.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    menu.click()
    await settled()
    expect(focused()).toBe('')
  })

  it('打字（空白鍵、Delete）、選字時按的 Enter 不算按下', async () => {
    const gone = ref(false)
    show(() => h('div', [gone.value ? null : h('input', { id: 'name' }), button('next')]))
    for (const event of [[' '], ['Delete'], ['Enter', { isComposing: true }]] as const) {
      $('name').focus()
      key(...event)
      gone.value = true
      await settled()
      expect(focused()).toBe('')
      gone.value = false
      await settled()
    }
    await press('name')
    gone.value = true
    await settled()
    expect(focused()).toBe('next')
  })

  /** 開對話框：記住位置，焦點移到「確定」 */
  function dialog(from: string) {
    $(from).focus()
    const back = markPlace()
    const ok = document.body.appendChild(document.createElement('button'))
    ok.id = 'ok'
    ok.focus()
    return () => {
      back()
      ok.remove()
    }
  }

  it('關掉對話框：還給開啟它的按鈕，按著不放的 Enter 不會再打開一次', () => {
    show(() => h('div', [button('del')]))
    const close = dialog('del')
    key('Enter')
    close()
    expect(focused()).toBe('del')
    expect(key('Enter', { repeat: true })).toBe(true)
  })

  it.each([
    ['用鍵盤關的', () => key('Enter'), 'd3'],
    ['用滑鼠關的', () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })), ''],
  ])('關掉對話框時，開啟它的那一列已經不在了：%s', async (_, act, expected) => {
    const list = ref(['1', '2', '3'])
    show(() => h('div', list.value.map((n) => button(`d${n}`))))
    const close = dialog('d2')
    act()
    list.value = ['1', '3']
    await settled()
    close()
    expect(focused()).toBe(expected)
  })

  it('關掉對話框時清單還在載入：等好了再交', async () => {
    const list = ref<string[] | null>(['1', '2', '3'])
    show(() => h('div', [h('div', { 'aria-busy': list.value ? undefined : 'true' }, list.value?.map((n) => button(`d${n}`)))]))
    const close = dialog('d2')
    key('Enter')
    list.value = null
    await settled()
    close()
    expect(focused()).toBe('')
    list.value = ['1', '3']
    await settled()
    expect(focused()).toBe('d3')
  })

  it('不在任何範圍裡開的：照樣還回去；不在了就算了', () => {
    show(() => h('div'))
    const out = document.body.appendChild(document.createElement('button'))
    out.id = 'out'
    dialog('out')()
    expect(focused()).toBe('out')
    const close = dialog('out')
    out.remove()
    close()
    expect(focused()).toBe('')
  })
})

describe('不該動的時候', () => {
  const pair = () => {
    const gone = ref(false)
    show(() => h('div', [gone.value ? null : button('go', { onClick: () => (gone.value = true) }), button('next')]))
    return gone
  }

  it('用滑鼠、手指按的', async () => {
    pair()
    $('go').dispatchEvent(new Event('pointerdown', { bubbles: true }))
    $('go').focus()
    $('go').click()
    await settled()
    expect(focused()).toBe('')
  })

  it('沒有按、自己不見的（資料更新）', async () => {
    const gone = pair()
    $('go').focus()
    gone.value = true
    await settled()
    expect(focused()).toBe('')
  })

  it('按了之後自己離開，過一下才不見', async () => {
    const gone = ref(false)
    show(() => h('div', [gone.value ? null : button('go'), button('next')]))
    await press('go')
    $('go').blur()
    await settled()
    gone.value = true
    await settled()
    expect(focused()).toBe('')
    // 按了之後又用滑鼠點了一下
    gone.value = false
    await settled()
    await press('go')
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    gone.value = true
    await settled()
    expect(focused()).toBe('')
  })

  it('不在這個元件裡、SVG 裡的標記', async () => {
    const gone = ref(false)
    show(() => h('div', [h('svg', [gone.value ? null : h('g', { id: 'mark', tabindex: 0 })]), button('next')]))
    const mark = $('mark')
    mark.focus()
    mark.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    gone.value = true
    await settled()
    expect(focused()).toBe('')
  })
})

describe('剛交過去的那一個', () => {
  function chain() {
    const list = ref(['1', '2', '3', '4'])
    show(() => h('div', list.value.map((n) => button(`d${n}`, { onClick: () => (list.value = list.value.filter((x) => x !== n)) }))))
  }

  it('按著不放、連著按的 Enter 不算；停一下再按就算', async () => {
    chain()
    await press('d1')
    expect(focused()).toBe('d2')
    const after = (ms: number) => vi.spyOn(performance, 'now').mockReturnValue(time + ms)
    after(300)
    expect(key('Enter')).toBe(true)
    // 連著按的從最後一次算起
    after(650)
    expect(key(' ')).toBe(true)
    after(4000)
    expect(key('Enter', { repeat: true })).toBe(true)
    after(4401)
    expect(key('Enter')).toBe(false)
    after(4402)
    expect(key('Enter')).toBe(false)
  })

  it('按了別的鍵、移到別的地方：馬上可以按', async () => {
    chain()
    await press('d1')
    expect(key('ArrowDown')).toBe(false)
    expect(key('Enter')).toBe(false)
    await press('d3')
    expect(focused()).toBe('d4')
    $('d2').focus()
    expect(key('Enter')).toBe(false)
  })
})

describe('掃描槍也是鍵盤，但不是有人在用鍵盤操作', () => {
  /** 一個字隔 15 毫秒打進去，最後送 Enter；回傳 Enter 有沒有被攔下來 */
  function scan(code: string) {
    const at = (ms: number) => vi.spyOn(performance, 'now').mockReturnValue((time += ms))
    at(1000)
    for (const char of code) {
      key(char)
      at(15)
    }
    return key('Enter')
  }

  it('手指點的按鈕還有焦點時掃描，之後按鈕不見了：不動', async () => {
    const gone = ref(false)
    show(() => h('div', [gone.value ? null : button('start'), button('stop')]))
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    $('start').focus()
    expect(scan('WO-2025 01')).toBe(false)
    gone.value = true
    await settled()
    expect(focused()).toBe('')
  })

  it('手指點了輸入框、自己打字也一樣；打完按 Enter 才算', async () => {
    const gone = ref(false)
    show(() => h('div', [gone.value ? null : h('input', { id: 'name' }), button('next')]))
    const type = async (enter: boolean) => {
      gone.value = false
      await settled()
      document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
      $('name').focus()
      const now = vi.spyOn(performance, 'now')
      for (const char of 'abcd') {
        now.mockReturnValue((time += 120))
        key(char)
      }
      now.mockReturnValue((time += 120))
      if (enter) key('Enter')
      gone.value = true
      await settled()
      return focused()
    }
    expect(await type(false)).toBe('')
    expect(await type(true)).toBe('next')
  })

  it('掃描的 Enter 不會按到剛交過去的按鈕，過了一會才掃也一樣；自己按的照常', async () => {
    const gone = ref(false)
    show(() => h('div', [gone.value ? null : button('go', { onClick: () => (gone.value = true) }), button('cancel')]))
    await press('go')
    expect(focused()).toBe('cancel')
    expect(scan('A12345')).toBe(true)
    expect(scan('A12346')).toBe(true)
    vi.spyOn(performance, 'now').mockReturnValue((time += 1000))
    expect(key('Enter')).toBe(false)
  })

  it('全頁都在等掃描時不交給輸入框（下一筆會打進去）', async () => {
    const waiting = ref(true)
    const Station = {
      setup() {
        useScanListener({ onScan: () => {}, enabled: waiting })
        const step = ref(0)
        useKeepFocus()
        return () => h('div', [h('p', [button(`b${step.value}`, { onClick: () => step.value++ })].slice(step.value % 2)), h('input', { id: 'qty' }), button('done')])
      },
    }
    w = mount(Station, { attachTo: document.body })
    await press('b0')
    expect(focused()).toBe('done')
    w.unmount()
    waiting.value = false
    w = mount(Station, { attachTo: document.body })
    await press('b0')
    expect(focused()).toBe('qty')
  })
})

describe('範圍', () => {
  it('只管自己的那一塊：裡面別人的內容不管；晚一點才出現的也算', async () => {
    const tabs = ref(['1', '2'])
    const open = ref(false)
    const body = ref(true)
    show(
      () => h('div', [open.value ? h('div', { id: 'bar' }, tabs.value.map((n) => button(`x${n}`, { onClick: () => (tabs.value = tabs.value.filter((v) => v !== n)) }))) : null, h('div', [body.value ? button('own', { onClick: () => (body.value = false) }) : null, button('own2')])]),
      { part: () => document.getElementById('bar') },
    )
    await press('own')
    expect(focused()).toBe('')
    open.value = true
    await settled()
    await press('x1')
    expect(focused()).toBe('x2')
  })

  it('根節點就是另一個元件的：裡面那個拿掉之後，外層的還在', async () => {
    const inner = ref(true)
    const list = ref(['1', '2'])
    const Root = {
      setup(_: unknown, { slots }: SetupContext) {
        useKeepFocus(() => (inner.value ? document.getElementById('root') : null))
        return () => h('div', { id: 'root', 'data-inner': inner.value }, slots.default?.())
      },
    }
    show(() => h(Root, () => list.value.map((n) => button(`d${n}`, { onClick: () => (list.value = list.value.filter((x) => x !== n)) }))))
    inner.value = false
    await settled()
    await press('d1')
    expect(focused()).toBe('d2')
  })

  it('順序換了：焦點還在同一個項目', async () => {
    const list = ref(['1', '2', '3'])
    show(() => h('div', list.value.map((n) => button(`b${n}`))))
    $('b3').focus()
    list.value = ['3', '1', '2']
    await settled()
    expect(focused()).toBe('b3')
    list.value = ['2', '1', '3']
    await settled()
    expect(focused()).toBe('b3')
  })
})
