/**
 * 一列放什麼由外面的插槽決定的清單（主從檢視、時間軸、固定欄表格），還有 JSON 檢視、留言、直排的核取方塊，
 * 有上百筆時只畫看得到的附近（shared/useRowWindow）：插槽裡打到一半的字捲走再回來還在，畫過的列不重畫。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, type Component, type ComponentPublicInstance } from 'vue'
import ChptCheckbox from '@/components/library/ui/ChptCheckbox.vue'
import ChptCommentThread from '@/components/library/ui/ChptCommentThread.vue'
import ChptFixedTable from '@/components/library/ui/ChptFixedTable.vue'
import ChptJsonViewer from '@/components/library/ui/ChptJsonViewer.vue'
import ChptMasterDetail from '@/components/library/ui/ChptMasterDetail.vue'
import ChptTimeline from '@/components/library/ui/ChptTimeline.vue'
import type { CommentItem } from '@/components/library/shared/commentThread'
import { click, drawsOnlyNearby, find, press, range, settled, show, text, type Case } from './longList'

const ME = { id: 'me', name: '王小明' }
const comments = (n: number): CommentItem[] => range(n, (i) => ({ id: `c${i}`, author: i % 2 ? ME : { id: 'u2', name: '李小華' }, body: `第 ${i} 則`, createdAt: 1_760_000_000_000 + i * 60_000 }))
const columns = [{ dataIndex: 'lot', title: '批號', width: 100 }, { dataIndex: 'qty', title: '數量', width: 80 }]
const lots = (n: number) => range(n, (i) => ({ lot: `L-${i}`, qty: i }))
const CASES: Case[] = [
  { name: 'ChptMasterDetail', component: ChptMasterDetail, props: (n) => ({ items: range(n, (i) => ({ id: i })), modelValue: null, mode: 'split' }), box: '[role=listbox]', row: '[role=option]', counts: true },
  { name: 'ChptTimeline', component: ChptTimeline, props: (n) => ({ items: range(n, (i) => ({ title: `步驟 ${i}`, content: '開始生產' })) }), box: 'ol', row: 'li:not([data-window-gap])', counts: true },
  { name: 'ChptCommentThread', component: ChptCommentThread, props: (n) => ({ modelValue: comments(n), currentUser: ME }), box: 'ol', row: '[data-comment]', counts: true },
  { name: 'ChptJsonViewer', component: ChptJsonViewer, props: (n) => ({ data: range(n - 1, (i) => i), pageSize: 5000 }), box: '[role=tree]', row: '[role=treeitem]' },
  { name: 'ChptFixedTable', component: ChptFixedTable, props: (n) => ({ data: lots(n), columns, isFixed: false }), box: 'tbody', row: 'tr:not([data-window-gap])' },
  { name: 'ChptCheckbox', component: ChptCheckbox, props: (n) => ({ direction: 'column', checkAll: true, items: range(n, (i) => ({ label: `P-${i}`, value: i })), modelValue: [] }), box: '[role=group]', row: 'label:not([data-check-all])' },
]
const byName = (name: string) => CASES.find((c) => c.name === name)!
/** 元件自己的方法 */
const api = <T,>({ wrapper }: Awaited<ReturnType<typeof show>>, component: unknown) => wrapper!.findComponent(component as never).vm as ComponentPublicInstance & T
const ctrlF = async () => {
  document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true, cancelable: true }))
  await settled()
}

drawsOnlyNearby(CASES)

it.each(CASES)('$name：瀏覽器的搜尋（Ctrl+F）找得到每一筆', async (c) => {
  const { rows } = await show(c, 300)
  await ctrlF()
  expect(rows()).toHaveLength(300)
})

describe('插槽', () => {
  /** 插槽畫了第幾列 */
  const drew: number[] = []
  const unit = ref('片')
  const clicks = ref(0)
  const blank = ref(false)
  const host = (components: Record<string, Component>, template: string) => ({
    components,
    props: { rows: { type: Array, required: true } },
    setup: () => ({ unit, clicks, blank, columns, saw: (index: number) => void drew.push(index) }),
    template: `<p>{{ clicks }}</p>${template}`,
  })
  const OWN = '{{ saw(index) }}<b>{{ unit }}</b><input :data-in="index" />'
  const rows = (n: number) => ({ rows: range(n, (i) => ({ id: i, key: i, title: `第 ${i} 筆`, lot: `L-${i}`, content: `預設 ${i}`, toString: () => `預設 ${i}` })) })
  const HOSTS: Case[] = [
    { name: 'ChptMasterDetail', component: host({ ChptMasterDetail }, `<ChptMasterDetail :items="rows" mode="split"><template #item="{ index }"><template v-if="!blank">${OWN}</template></template></ChptMasterDetail>`), props: rows, box: '[role=listbox]', row: '[role=option]' },
    { name: 'ChptTimeline', component: host({ ChptTimeline }, `<ChptTimeline :items="rows"><template #content="{ index }"><template v-if="!blank">${OWN}</template></template></ChptTimeline>`), props: rows, box: 'ol', row: 'li:not([data-window-gap])' },
    { name: 'ChptFixedTable', component: host({ ChptFixedTable }, `<ChptFixedTable :data="rows" :columns="columns" :is-fixed="false"><template #td-lot="{ rowIndex: index }"><template v-if="!blank">${OWN}</template></template></ChptFixedTable>`), props: rows, box: 'tbody', row: 'tr:not([data-window-gap])' },
  ]
  beforeEach(() => {
    unit.value = '片'
    blank.value = false
    drew.length = 0
  })

  describe.each(HOSTS)('$name', (c) => {
    const input = (index: number) => find<HTMLInputElement>(`[data-in="${index}"]`)

    it('打到一半的字，捲走再回來還在', async () => {
      const { layout, box, rows, to } = await show(c, 1000)
      const typed = input(3)
      typed.value = '打一半'
      await to(20_000)
      expect(layout.blank(box())).toBe(0)
      expect(rows().length).toBeLessThan(160)
      expect(typed.isConnected).toBe(true)
      await to(0)
      expect(input(3)).toBe(typed)
      expect(layout.total(box())).toBe(32_000)
    })

    it('捲動只畫新的，外面重畫時一列都不重畫', async () => {
      const { to } = await show(c, 1000)
      const last = Math.max(...drew)
      expect(drew).toEqual(range(last + 1, (i) => i))
      drew.length = 0
      await to(3000)
      expect(drew.length).toBeGreaterThan(0)
      expect(new Set(drew).size).toBe(drew.length)
      expect(Math.min(...drew)).toBeGreaterThan(last)
      drew.length = 0
      clicks.value++
      await settled()
      expect(find('p').textContent).toBe(String(clicks.value))
      expect(drew).toEqual([])
    })

    it('插槽用到的資料變了，畫出來的都跟著變', async () => {
      const { rows } = await show(c, 1000)
      unit.value = '盤'
      await settled()
      expect(rows().map((row) => row.querySelector('b')?.textContent)).toEqual(rows().map(() => '盤'))
    })

    it('全部捲過一遍之後，沒有空白，上下捲都不用再算', async () => {
      const { box, rows, to } = await show(c, 150)
      for (let y = 0; y <= 4800; y += 300) await to(y)
      expect(rows()).toHaveLength(150)
      expect(box().querySelector('[data-window-gap]')).toBeNull()
      const ask = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockClear()
      await to(0)
      expect(ask).not.toHaveBeenCalled()
    })

    it('插槽沒有內容時，畫原本的', async () => {
      blank.value = true
      const { rows } = await show(c, 200)
      expect(input(0)).toBeNull()
      const word = c.name === 'ChptFixedTable' ? 'L-7' : '預設 7'
      expect(rows()[7].textContent).toContain(word)
    })
  })

  it('時間軸的節點也可以自己放；沒有內容時畫原本的圓點，畫過的一樣留著', async () => {
    const dots = host({ ChptTimeline }, '<ChptTimeline :items="rows"><template #dot="{ item, index }"><i v-if="index % 2">{{ item.title }}</i></template></ChptTimeline>')
    const { rows: drawn, to } = await show({ ...byName('ChptTimeline'), component: dots, props: rows }, 200)
    const first = drawn()[1]
    expect(first.querySelector('i')!.textContent).toBe('第 1 筆')
    expect(drawn()[2].querySelector('i')).toBeNull()
    expect(drawn()[2].querySelector('.bg-accent-solid')).not.toBeNull()
    await to(5000)
    expect(first.isConnected).toBe(true)
  })

  it('時間軸：資料沒有 content，只用插槽放，也看得到', async () => {
    const bare = host({ ChptTimeline }, '<ChptTimeline :items="rows"><template #content="{ item }"><i>{{ item.title }} 的說明</i></template></ChptTimeline>')
    const { rows: drawn } = await show({ ...byName('ChptTimeline'), component: bare, props: (n) => ({ rows: range(n, (i) => ({ key: i, title: `第 ${i} 筆` })) }) }, 3)
    expect(drawn().map((row) => row.querySelector('i')?.textContent)).toEqual(['第 0 筆 的說明', '第 1 筆 的說明', '第 2 筆 的說明'])
  })
})

describe('ChptMasterDetail', () => {
  const at = () => Number(document.activeElement!.getAttribute('data-master-detail-item'))
  const detail = () => find('[data-master-detail-detail]')

  it('End、Home、上下鍵走得到沒畫出來的，右邊跟著換；捲走之後從原本的地方接著走', async () => {
    const { all, to, rows } = await show(byName('ChptMasterDetail'), 1000)
    await click(rows()[2])
    for (const [key, index] of [['End', 999], ['ArrowUp', 998], ['Home', 0], ['ArrowDown', 1]] as const) {
      await press(key)
      expect(at(), key).toBe(index)
      expect(all.value.modelValue, key).toBe(index)
    }
    await to(20_000)
    expect(at()).toBe(1)
    await press('ArrowDown')
    expect(at()).toBe(2)
    expect(document.querySelectorAll('[role=option][tabindex="0"]')).toHaveLength(1)
  })

  it('焦點在別的地方時捲走，用 Tab 還是回到停著的那一筆', async () => {
    const { to } = await show(byName('ChptMasterDetail'), 1000)
    await click(find('[data-master-detail-item="2"]'))
    ;(document.activeElement as HTMLElement).blur()
    await to(20_000)
    expect(find('[role=option][tabindex="0"]').dataset.masterDetailItem).toBe('2')
  })

  it('外面選了很遠的：Tab 停在它那裡，從它接著走', async () => {
    const { all, layout, box } = await show(byName('ChptMasterDetail'), 1000)
    all.value = { ...all.value, modelValue: 700 }
    await settled()
    const chosen = find('[role=option][aria-selected=true]')
    expect(chosen.dataset.masterDetailItem).toBe('700')
    expect(chosen.tabIndex).toBe(0)
    chosen.focus()
    await settled()
    await press('ArrowDown')
    expect(at()).toBe(701)
    expect(layout.blank(box())).toBe(0)
  })

  it('兩頁模式：選了很遠的進明細，返回時焦點回到它', async () => {
    const shown = await show(byName('ChptMasterDetail'), 1000, { mode: 'stack' })
    await shown.to(16_000)
    await click(find('[data-master-detail-item="505"]'))
    expect(document.activeElement).toBe(detail())
    await click(find('[data-master-detail-back]'))
    expect(at()).toBe(505)
  })
})

describe('ChptJsonViewer', () => {
  const tree = (props: Record<string, unknown>) => show(byName('ChptJsonViewer'), 0, { pageSize: 5000, ...props })
  const focus = () => text(document.activeElement)
  const find1 = async (word: string) => {
    const input = find<HTMLInputElement>('input[type=search]')
    input.value = word
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await settled()
  }
  const inView = (el: Element, box: Element) => el.getBoundingClientRect().top >= box.getBoundingClientRect().top && el.getBoundingClientRect().bottom <= box.getBoundingClientRect().bottom

  it('搜尋到沒畫出來的：捲過去看得到，下一個、上一個也是', async () => {
    const { box, layout } = await tree({ data: range(1000, (i) => (i % 400 === 7 ? '異常' : i)) })
    const hit = () => find('[role=treeitem][aria-selected=true]')
    await find1('異常')
    for (const [key, name] of [['', '7'], ['下一個', '407'], ['下一個', '807'], ['下一個', '7'], ['上一個', '807']]) {
      if (key) await click(find(`button[aria-label="${key}"]`))
      expect(hit().textContent, `${key} → ${name}`).toContain(`${name}:`)
      expect(inView(hit(), box()), name).toBe(true)
      expect(layout.blank(box())).toBe(0)
    }
  })

  it('外面叫它展開到很遠的地方', async () => {
    const shown = await tree({ data: { list: range(900, (i) => ({ id: i })) } })
    api<{ reveal: (path: (string | number)[]) => void }>(shown, ChptJsonViewer).reveal(['list', 812, 'id'])
    await settled()
    const row = shown.rows().find((el) => el.textContent!.includes('"id":812'))!
    expect(inView(row, shown.box())).toBe(true)
  })

  it('End、Home 到頭尾，← 回到很遠的上一層', async () => {
    const { rows } = await tree({ data: { list: range(900, (i) => i), last: 1 }, expandDepth: 2 })
    rows()[0].focus()
    await press('End')
    expect(focus()).toContain('"last":1')
    await press('ArrowUp')
    expect(focus()).toContain('899:899')
    await press('ArrowLeft')
    expect(focus()).toContain('"list":')
    await press('End')
    await press('Home')
    expect(document.activeElement).toBe(rows()[0])
  })

  it('End 停在最後一筆，不停在「還有 N 項」', async () => {
    const { rows } = await tree({ data: range(900, (i) => i), pageSize: 300 })
    rows()[0].focus()
    await press('End')
    expect(focus()).toContain('299:299')
  })

  it('報讀器聽到的是在它那一層的第幾個，不是整份的第幾列', async () => {
    const { rows, to } = await tree({ data: { a: range(500, (i) => i), b: range(700, (i) => i), c: 1 }, expandDepth: 2, pageSize: 600 })
    const say = (row: Element) => ['level', 'posinset', 'setsize'].map((name) => Number(row.getAttribute(`aria-${name}`)))
    expect(say(rows()[0])).toEqual([1, 1, 1])
    expect(say(rows()[1])).toEqual([2, 1, 3])
    expect(say(rows()[2])).toEqual([3, 1, 500])
    await to(600 * 32)
    const row = rows().find((el) => el.dataset.row === '602')!
    // 根、a、a 的 500 個、b 之後：第 602 列是 b 的第 100 個
    expect(row.textContent).toContain('99:99')
    expect(say(row)).toEqual([3, 100, 700])
  })

  it('最寬的那一列捲到哪裡都畫著，左右捲得到的範圍才不會變', async () => {
    const { rows, to } = await tree({ data: range(1000, (i) => (i === 640 ? 'x'.repeat(90) : i)) })
    const has = () => rows().some((row) => row.dataset.row === '641')
    expect(has()).toBe(true)
    await to(30_000)
    expect(has()).toBe(true)
  })

  it('比對：上千個刪掉的接在最後，寫出裡面有幾項', async () => {
    const { rows, to, layout, box } = await tree({ data: { list: [{ id: 0 }] }, compare: { list: range(1200, (i) => ({ id: i, no: i })) }, expandDepth: 2 })
    // 根、list、第一筆，再來是刪掉的 1,199 筆
    expect(layout.total(box())).toBe(1202 * 32)
    await to(1202 * 32)
    const last = rows()[rows().length - 1]
    expect(last.textContent).toContain('1199')
    expect(last.textContent).toContain('2 個鍵')
  })
})

describe('ChptCommentThread', () => {
  const box = () => find<HTMLTextAreaElement>('[data-reply-box] textarea')
  const type = async (el: HTMLTextAreaElement, value: string) => {
    el.value = value
    el.dispatchEvent(new Event('input', { bubbles: true }))
    await settled()
  }
  const button = (id: string, name: string) => [...find(`[data-comment="${id}"]`).querySelectorAll('button')].find((b) => b.textContent!.trim() === name)!

  it('回覆寫到一半捲走再回來，還在', async () => {
    const { to } = await show(byName('ChptCommentThread'), 1000)
    await click(button('c4', '回覆'))
    const reply = box()
    await type(reply, '先寫一半')
    reply.blur()
    await to(20_000)
    expect(box()).toBe(reply)
    await to(0)
    expect(box().value).toBe('先寫一半')
  })

  it('問要不要刪除時捲走再回來，還在問', async () => {
    const { to } = await show(byName('ChptCommentThread'), 1000)
    const mine = [...document.querySelectorAll('[data-comment] button')].find((b) => b.textContent!.trim() === '刪除')!
    const id = mine.closest<HTMLElement>('[data-comment]')!.dataset.comment!
    await click(mine)
    ;(document.activeElement as HTMLElement).blur()
    await to(20_000)
    expect(button(id, '取消')).toBeDefined()
  })

  it('外面叫它回覆很遠的那一則：畫出來，游標在輸入框裡', async () => {
    const shown = await show(byName('ChptCommentThread'), 1000)
    api<{ reply: (id: string) => void }>(shown, ChptCommentThread).reply('c800')
    await settled()
    expect(find('[data-comment="c800"]').contains(box())).toBe(true)
    expect(document.activeElement).toBe(box())
    expect(shown.layout.blank(shown.box())).toBe(0)
  })

  it('正在改的是回覆：它回的那一則整串留著', async () => {
    const list = comments(1000)
    list[5] = { ...list[5], replies: [{ id: 'r1', author: ME, body: '收到', createdAt: list[5].createdAt }] }
    const { to } = await show(byName('ChptCommentThread'), 0, { modelValue: list })
    await click(button('r1', '編輯'))
    ;(document.activeElement as HTMLElement).blur()
    await to(20_000)
    expect(find('[data-comment="c5"] [data-comment="r1"]')).not.toBeNull()
    expect(document.querySelectorAll('[data-window-row]').length).toBeLessThan(80)
  })
})

describe('ChptCheckbox', () => {
  it('全選連沒畫出來的也勾；捲到哪裡都看得出勾了沒', async () => {
    const { all, rows, to } = await show(byName('ChptCheckbox'), 1000)
    await click(find('[data-check-all] input'))
    expect(all.value.modelValue).toEqual(range(1000, (i) => i))
    await to(20_000)
    const ticks = () => rows().map((row) => row.querySelector('input')!.checked)
    expect(ticks()).toEqual(rows().map(() => true))
    await click(rows()[0].querySelector('input')!)
    expect(all.value.modelValue).toHaveLength(999)
    expect(ticks().filter((on) => !on)).toHaveLength(1)
  })

  it('最寬的一直畫著（彈出的面板才不會忽寬忽窄）', async () => {
    const items = range(1000, (i) => ({ label: i === 640 ? '最長的那一個選項的名稱' : `P-${i}`, value: i }))
    const { rows, to } = await show(byName('ChptCheckbox'), 0, { items })
    const has = () => rows().some((row) => row.textContent!.includes('最長的'))
    expect(has()).toBe(true)
    await to(30_000)
    expect(has()).toBe(true)
  })

  it('橫排會自己換行，一律全部畫；改成直排才只畫一部分', async () => {
    const { all, rows } = await show(byName('ChptCheckbox'), 300, { direction: 'row' })
    expect(rows()).toHaveLength(300)
    expect(find('[data-window-row]')).toBeNull()
    all.value = { ...all.value, direction: 'column' }
    await settled()
    expect(rows().length).toBeLessThan(80)
  })
})

describe('ChptFixedTable', () => {
  const wide = () => [...document.querySelectorAll('th')].map((th) => [...th.querySelectorAll(':scope > span[aria-hidden]')].map((el) => el.textContent))

  it('每一欄最寬的字一直在欄名下面撐著，捲動時欄寬不變；自己放內容的欄位不用', async () => {
    const data = lots(1000)
    data[640].lot = '最長的那一個批號'
    const { to } = await show(byName('ChptFixedTable'), 0, { data })
    expect(wide()[0][0]).toBe('最長的那一個批號')
    expect(wide()[1]).toHaveLength(3)
    const before = wide()
    await to(30_000)
    expect(wide()).toEqual(before)
  })

  it('自己畫的那一欄不看原始的字：畫出來的可能短很多', async () => {
    const own = { components: { ChptFixedTable }, props: ['data'], setup: () => ({ columns }), template: '<ChptFixedTable :data="data" :columns="columns" :is-fixed="false"><template #td-lot>有</template></ChptFixedTable>' }
    await show({ ...byName('ChptFixedTable'), component: own }, 0, { data: lots(300) })
    expect(wide()[0]).toEqual([])
    expect(wide()[1]).toHaveLength(3)
  })

  it('一百列以內不用撐', async () => {
    await show(byName('ChptFixedTable'), 100)
    expect(wide()).toEqual([[], []])
  })

  it('報讀器知道總共幾列、現在第幾列（欄名也算一列）', async () => {
    const { rows, to } = await show(byName('ChptFixedTable'), 1000)
    await to(16_000)
    expect(find('table').getAttribute('aria-rowcount')).toBe('1001')
    expect(find('thead tr').getAttribute('aria-rowindex')).toBe('1')
    for (const row of rows()) expect(Number(row.getAttribute('aria-rowindex'))).toBe(Number(row.dataset.windowRow) + 2)
  })

  it('篩選的選項也只畫看得到的；全部勾選、只勾一個，沒畫出來的也算', async () => {
    const { rows, layout, box } = await show(byName('ChptFixedTable'), 1000)
    await click(find('thead [data-filter]'))
    await layout.resized()
    await settled()
    const options = () => document.querySelectorAll('[data-filter-panel] label')
    expect(options().length).toBeGreaterThan(5)
    expect(options().length).toBeLessThan(80)
    await click(find('[data-filter-panel] button'))
    expect(layout.total(box())).toBe(32_000)
    await click(find('[data-filter-panel] button'))
    await click(find('[data-filter-panel] label input'))
    expect(rows().map((row) => text(row.querySelector('td')))).toEqual(['L-0'])
  })
})

afterEach(() => vi.useRealTimers())
