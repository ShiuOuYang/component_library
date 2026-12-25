import { afterEach, describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptMarquee from '@/components/library/ui/ChptMarquee.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locales/enUS'

/** 公告跑馬燈：超出才捲動、暫停（滑鼠、焦點、按鈕）、減少動態時靜態、複本不給螢幕閱讀器 */

const ITEMS = [
  { id: 1, text: 'SMT-02 下午 2 點停線保養', level: 'warning' as const },
  { id: 2, text: '新版作業指導書已上線', href: '#wi' },
  '本週良率目標 99.2%',
]

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
  vi.restoreAllMocks()
})

/** jsdom 沒有排版：用 scrollWidth / clientWidth 模擬「放不下」或「放得下」 */
function fakeWidths(listWidth: number, viewportWidth: number) {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.tagName === 'UL' ? listWidth : 0
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.tagName === 'DIV' ? viewportWidth : 0
  })
}
function fakeReducedMotion(reduce: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) => ({ matches: reduce && q.includes('reduce'), media: q, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList,
  )
}
async function mountIt(props: Record<string, unknown> = {}) {
  w = mount(ChptMarquee, { props: { items: ITEMS, ...props }, attachTo: document.body })
  await nextTick()
  return w
}
const track = () => w!.find('.chpt-marquee__track')
const toggle = () => w!.find('[data-marquee-toggle]')

describe('ChptMarquee', () => {
  it('是以「公告」命名的區塊，公告是清單；連結與色點', async () => {
    fakeWidths(200, 600)
    await mountIt()
    expect(w!.find('section').attributes('aria-label')).toBe('公告')
    const items = w!.findAll('ul:not([data-marquee-clone]) > li')
    expect(items.map((li) => li.text())).toEqual(['SMT-02 下午 2 點停線保養', '新版作業指導書已上線', '本週良率目標 99.2%'])
    expect(items[0].find('.bg-warning-solid').exists()).toBe(true)
    expect(items[1].find('a').attributes('href')).toBe('#wi')
  })

  it('放得下：不捲動、沒有複本與暫停鈕', async () => {
    fakeWidths(200, 600)
    fakeReducedMotion(false)
    await mountIt()
    expect(track().classes()).not.toContain('is-animated')
    expect(w!.find('[data-marquee-clone]').exists()).toBe(false)
    expect(toggle().exists()).toBe(false)
  })

  it('放不下：捲動，時長依寬度與速度；複本 aria-hidden、裡面沒有連結', async () => {
    fakeWidths(1200, 400)
    fakeReducedMotion(false)
    await mountIt({ speed: 100 })
    expect(track().classes()).toContain('is-animated')
    expect(track().attributes('style')).toContain('animation-duration: 12s')
    const clone = w!.find('[data-marquee-clone]')
    expect(clone.attributes('aria-hidden')).toBe('true')
    expect(clone.find('a').exists()).toBe(false)
  })

  it('滑鼠移入、鍵盤聚焦時暫停；離開後繼續', async () => {
    fakeWidths(1200, 400)
    fakeReducedMotion(false)
    await mountIt()
    const vp = w!.find('.chpt-marquee__track').element.parentElement!
    const state = () => track().attributes('style')
    expect(state()).toContain('running')
    vp.dispatchEvent(new PointerEvent('pointerenter'))
    await nextTick()
    expect(state()).toContain('paused')
    vp.dispatchEvent(new PointerEvent('pointerleave'))
    await nextTick()
    expect(state()).toContain('running')
    vp.dispatchEvent(new FocusEvent('focusin', { bubbles: true }))
    await nextTick()
    expect(state()).toContain('paused')
    vp.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await nextTick()
    expect(state()).toContain('running')
  })

  it('暫停鈕：固定名稱、aria-pressed 切換', async () => {
    fakeWidths(1200, 400)
    fakeReducedMotion(false)
    await mountIt()
    expect(toggle().attributes('aria-label')).toBe('暫停公告輪播')
    expect(toggle().attributes('aria-pressed')).toBe('false')
    await toggle().trigger('click')
    expect(toggle().attributes('aria-pressed')).toBe('true')
    expect(track().attributes('style')).toContain('paused')
    await toggle().trigger('click')
    expect(track().attributes('style')).toContain('running')
  })

  it('prefers-reduced-motion：就算放不下也不捲動，清單可換行', async () => {
    fakeWidths(1200, 400)
    fakeReducedMotion(true)
    await mountIt()
    expect(track().classes()).not.toContain('is-animated')
    expect(w!.find('ul').classes()).toContain('flex-wrap')
    expect(toggle().exists()).toBe(false)
  })

  it('點連結送出 item-click（原本的項目與位置）', async () => {
    fakeWidths(200, 600)
    await mountIt()
    await w!.find('a').trigger('click')
    expect(w!.emitted('item-click')![0]).toEqual([ITEMS[1], 1])
  })

  it('label、tone 與英文語系', async () => {
    fakeWidths(1200, 400)
    fakeReducedMotion(false)
    w = mount({ render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptMarquee, { items: ['a'], tone: 'danger' })) }, { attachTo: document.body })
    await nextTick()
    expect(w.find('section').attributes('aria-label')).toBe('Announcements')
    expect(w.find('section').classes()).toContain('bg-danger-subtle')
    expect(w.find('[data-marquee-toggle]').attributes('aria-label')).toBe('Pause announcements')
    w.unmount()
    w = mount(ChptMarquee, { props: { items: ['a'], label: '系統公告' } })
    expect(w.find('section').attributes('aria-label')).toBe('系統公告')
  })
})
