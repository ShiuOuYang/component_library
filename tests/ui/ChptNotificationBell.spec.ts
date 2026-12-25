import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref } from 'vue'
import ChptNotificationBell, { type NotificationBellItem } from '@/components/library/ui/ChptNotificationBell.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const NOW = new Date('2026-12-06T08:00:00Z').getTime()
const base = (): NotificationBellItem[] => [
  { id: 1, title: 'SMT-02 停機', body: '貼片機吸嘴異常', time: NOW - 5 * 60_000, tone: 'danger' },
  { id: 2, title: '工單 WO-101 已完工', time: NOW - 2 * 3600_000, tone: 'success' },
  { id: 3, title: '保養提醒', time: NOW - 26 * 3600_000, read: true },
]

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

/** 父層照事件更新 items（與實際使用相同） */
function mountHost(initial = base(), props: Record<string, unknown> = {}) {
  const items = ref(initial)
  const log: { event: string; payload: unknown }[] = []
  const w = mount(
    {
      render: () =>
        h(ChptNotificationBell, {
          items: items.value,
          now: NOW,
          ...props,
          onRead: (ids: (string | number)[]) => {
            log.push({ event: 'read', payload: ids })
            items.value = items.value.map((i) => (ids.includes(i.id) ? { ...i, read: true } : i))
          },
          'onRead-all': (ids: (string | number)[]) => {
            log.push({ event: 'read-all', payload: ids })
            items.value = items.value.map((i) => ({ ...i, read: true }))
          },
          onSelect: (item: NotificationBellItem) => log.push({ event: 'select', payload: item.id }),
        }),
    },
    { attachTo: document.body },
  )
  mounted.push(w)
  return { w, items, log }
}
const trigger = (w: VueWrapper) => w.find('[data-notification-trigger]')
const openPanel = async (w: VueWrapper) => {
  await trigger(w).trigger('click')
  await nextTick()
}
const rows = (w: VueWrapper) => w.findAll('[data-notification-item]')

describe('ChptNotificationBell', () => {
  it('鈴鐺名稱含未讀數，徽章對報讀器隱藏；超過 max 顯示 N+', async () => {
    const { w, items } = mountHost()
    expect(trigger(w).attributes('aria-label')).toBe('通知，2 則未讀')
    expect(trigger(w).attributes('aria-haspopup')).toBe('dialog')
    const badge = w.find('[data-notification-badge]')
    expect(badge.text()).toBe('2')
    expect(badge.attributes('aria-hidden')).toBe('true')
    items.value = Array.from({ length: 120 }, (_, i) => ({ id: i, title: `n${i}` }))
    await nextTick()
    expect(w.find('[data-notification-badge]').text()).toBe('99+')
    items.value = []
    await nextTick()
    expect(w.find('[data-notification-badge]').exists()).toBe(false)
    expect(trigger(w).attributes('aria-label')).toBe('通知')
  })

  it('打開：具名對話框、清單、未讀前綴、相對時間', async () => {
    const { w } = mountHost()
    await openPanel(w)
    const dialog = w.find('[role="dialog"]')
    expect(dialog.attributes('aria-label')).toBe('通知')
    expect(trigger(w).attributes('aria-expanded')).toBe('true')
    expect(rows(w).map((r) => r.attributes('data-read'))).toEqual(['false', 'false', 'true'])
    const first = rows(w)[0].find('[data-notification-open]')
    expect(first.text()).toContain('未讀：')
    expect(first.text()).toContain('SMT-02 停機')
    expect(first.text()).toContain('貼片機吸嘴異常')
    expect(first.find('time').text()).toBe('5 分鐘前')
    expect(rows(w)[2].find('[data-notification-open]').text()).not.toContain('未讀：')
    expect(rows(w)[2].find('[data-notification-mark]').exists()).toBe(false)
  })

  it('全部 / 未讀頁籤（v-model:tab）', async () => {
    const { w } = mountHost()
    await openPanel(w)
    const radios = w.findAll('[data-notification-tabs] [role="radio"]')
    expect(radios.map((r) => r.text())).toEqual(['全部', '未讀 2'])
    await radios[1].trigger('click')
    expect(rows(w)).toHaveLength(2)
    expect(w.findComponent(ChptNotificationBell).emitted('update:tab')?.[0]).toEqual(['unread'])
  })

  it('標示單則已讀：送 read，焦點移到同一則的開啟按鈕', async () => {
    const { w, log } = mountHost()
    await openPanel(w)
    const mark = rows(w)[0].find('[data-notification-mark]')
    expect(mark.attributes('aria-label')).toBe('標示為已讀：SMT-02 停機')
    ;(mark.element as HTMLElement).focus()
    await mark.trigger('click')
    await nextTick()
    await nextTick()
    expect(log).toEqual([{ event: 'read', payload: [1] }])
    expect(rows(w)[0].attributes('data-read')).toBe('true')
    expect(document.activeElement).toBe(rows(w)[0].find('[data-notification-open]').element)
    expect(trigger(w).attributes('aria-label')).toBe('通知，1 則未讀')
  })

  it('標示已讀的按鈕：平常是未讀的藍點，滑過才換成打勾；沒有滑鼠時直接是打勾', async () => {
    const { w } = mountHost()
    await openPanel(w)
    const [dot, check] = rows(w)[0].find('[data-notification-mark]').findAll('span')
    expect(dot.classes()).toEqual(expect.arrayContaining(['bg-accent-solid', 'group-hover:hidden', 'no-hover:hidden']))
    expect(check.classes()).toEqual(expect.arrayContaining(['hidden', 'group-hover:inline-flex', 'no-hover:inline-flex']))
  })

  it('在「未讀」頁籤標示已讀：該則消失，焦點移到原位置的下一則', async () => {
    const { w } = mountHost(base(), { tab: 'unread' })
    await openPanel(w)
    expect(rows(w)).toHaveLength(2)
    await rows(w)[0].find('[data-notification-mark]').trigger('click')
    await nextTick()
    await nextTick()
    expect(rows(w)).toHaveLength(1)
    expect(document.activeElement).toBe(rows(w)[0].find('[data-notification-open]').element)
  })

  it('全部標示為已讀：送 read-all 與目前未讀的 id；之後按鈕消失、未讀頁籤顯示空狀態', async () => {
    const { w, log } = mountHost()
    await openPanel(w)
    await w.find('[data-notification-read-all]').trigger('click')
    await nextTick()
    expect(log).toEqual([{ event: 'read-all', payload: [1, 2] }])
    expect(w.find('[data-notification-read-all]').exists()).toBe(false)
    await w.findAll('[data-notification-tabs] [role="radio"]')[1].trigger('click')
    expect(w.find('[data-notification-empty]').text()).toBe('沒有未讀通知')
  })

  it('點通知：送 select，未讀的同時送 read；markReadOnSelect=false 時不送', async () => {
    const { w, log } = mountHost()
    await openPanel(w)
    await rows(w)[1].find('[data-notification-open]').trigger('click')
    expect(log).toEqual([
      { event: 'read', payload: [2] },
      { event: 'select', payload: 2 },
    ])
    const other = mountHost(base(), { markReadOnSelect: false })
    await openPanel(other.w)
    await rows(other.w)[0].find('[data-notification-open]').trigger('click')
    expect(other.log).toEqual([{ event: 'select', payload: 1 }])
  })

  it('新通知報讀；載入時既有的與新進但已讀的不報讀', async () => {
    const { w, items } = mountHost()
    const live = () => w.find('[data-notification-live]').text()
    expect(live()).toBe('')
    items.value = [{ id: 9, title: '舊的已讀', read: true }, ...items.value]
    await nextTick()
    expect(live()).toBe('')
    items.value = [{ id: 10, title: '品質異常 Q-88' }, ...items.value]
    await nextTick()
    expect(live()).toBe('新通知：品質異常 Q-88')
    items.value = [{ id: 11, title: 'a' }, { id: 12, title: 'b' }, ...items.value]
    await nextTick()
    expect(live()).toBe('2 則新通知')
  })

  it('空狀態、empty 與 footer 插槽、自訂 item 插槽', async () => {
    const w = mount(ChptNotificationBell, {
      props: { items: [] },
      slots: { footer: '<a href="/inbox">查看全部</a>', empty: '一切正常' },
      attachTo: document.body,
    })
    mounted.push(w)
    await openPanel(w)
    expect(w.find('[data-notification-empty]').text()).toBe('一切正常')
    expect(w.find('a[href="/inbox"]').exists()).toBe(true)
    const custom = mount(ChptNotificationBell, {
      props: { items: base() },
      slots: { item: ({ item }: { item: NotificationBellItem }) => `#${item.id} ${item.title}` },
      attachTo: document.body,
    })
    mounted.push(custom)
    await openPanel(custom)
    expect(rows(custom)[0].find('[data-notification-open]').text()).toBe('#1 SMT-02 停機')
  })

  it('英文語系', async () => {
    const w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptNotificationBell, { items: base(), now: NOW })) }, { attachTo: document.body })
    mounted.push(w)
    await nextTick()
    expect(trigger(w).attributes('aria-label')).toBe('Notifications, 2 unread')
    await openPanel(w)
    expect(w.find('[data-notification-read-all]').text()).toBe('Mark all as read')
    expect(rows(w)[0].find('[data-notification-mark]').attributes('aria-label')).toBe('Mark as read: SMT-02 停機')
  })
})
