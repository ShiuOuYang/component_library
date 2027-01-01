import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ChptBadge from '@/components/library/ui/ChptBadge.vue'
import ChptTabs from '@/components/library/ui/ChptTabs.vue'

const badgeOf = (props: Record<string, unknown>, slot: string | null = '<button type="button">通知</button>') => mount(ChptBadge, { props, slots: slot === null ? {} : { default: slot } }).find<HTMLElement>('[data-badge]')
const edges = (el: HTMLElement) => ({ top: el.style.top, right: el.style.right, bottom: el.style.bottom, left: el.style.left })

describe('ChptBadge', () => {
  it('數量：超過上限寫 99+；0 和沒給不顯示，showZero 才顯示 0', () => {
    expect(badgeOf({ count: 5 }).text()).toBe('5')
    expect(badgeOf({ count: 99 }).text()).toBe('99')
    expect(badgeOf({ count: 100 }).text()).toBe('99+')
    expect(badgeOf({ count: 10, max: 9 }).text()).toBe('9+')
    expect(badgeOf({ count: 0 }).exists()).toBe(false)
    expect(badgeOf({}).exists()).toBe(false)
    expect(badgeOf({ count: 0, showZero: true }).text()).toBe('0')
  })

  it('疊在指定的角落，offset 往外移', () => {
    const corner = (position?: string, offset?: number) => {
      const badge = badgeOf({ count: 1, position, offset })
      expect(badge.classes()).toContain('absolute')
      return edges(badge.element)
    }
    expect(corner()).toEqual({ top: '0px', right: '0px', bottom: '', left: '' })
    expect(corner('top-left', 4)).toEqual({ top: '-4px', right: '', bottom: '', left: '-4px' })
    expect(corner('bottom-right', 6)).toEqual({ top: '', right: '-6px', bottom: '-6px', left: '' })
    expect(corner('bottom-left', -2)).toEqual({ top: '', right: '', bottom: '2px', left: '2px' })
  })

  it('沒有放內容時跟旁邊的文字排在一起，不會疊在後面的字上', () => {
    const badge = badgeOf({ count: 3, position: 'top-right', offset: 4 }, null)
    expect(badge.classes()).not.toContain('absolute')
    expect(edges(badge.element)).toEqual({ top: '', right: '', bottom: '', left: '' })
  })

  it('圓點：看得到大小、不寫數字，同時給了 count 也一樣', () => {
    for (const props of [{ isDot: true }, { isDot: true, count: 8 }, { isDot: true, count: 0 }]) {
      const dot = badgeOf(props)
      expect(dot.text()).toBe('')
      expect(dot.classes()).toEqual(expect.arrayContaining(['h-2.5', 'w-2.5']))
    }
  })

  it('顏色：狀態、自訂的底色；不認得的狀態用紅色', () => {
    expect(badgeOf({ count: 1 }).classes()).toContain('bg-danger-solid')
    expect(badgeOf({ count: 1, status: 'success' }).classes()).toContain('bg-success-solid')
    expect(badgeOf({ count: 1, status: 'none' }).classes()).toContain('bg-danger-solid')
    const own = badgeOf({ count: 1, status: 'success', color: 'bg-chart-3' }).classes()
    expect(own).toContain('bg-chart-3')
    expect(own).not.toContain('bg-success-solid')
  })

  it('頁籤上的數字排在標題後面，不會蓋住關閉鈕', () => {
    const w = mount(ChptTabs, { props: { modelValue: 0, tabs: [{ key: 'a', label: '待簽核', badge: 12 }], closable: true } })
    const badge = w.find('[data-badge]')
    expect(badge.text()).toBe('12')
    expect(badge.classes()).not.toContain('absolute')
  })
})
