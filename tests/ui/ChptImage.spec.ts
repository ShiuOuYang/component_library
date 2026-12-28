import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ChptImage from '@/components/library/ui/ChptImage.vue'
import ChptImageViewer from '@/components/library/ui/ChptImageViewer.vue'
import { finger } from '../shared/finger'

let wrapper: ReturnType<typeof mount> | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  document.body.style.overflow = ''
  vi.restoreAllMocks()
})

const viewer = () => document.body.querySelector<HTMLElement>('[role="dialog"]')
const btn = (label: string) => document.body.querySelector<HTMLButtonElement>(`[role="dialog"] button[aria-label="${label}"]`)!
const imgTransform = () => document.body.querySelector<HTMLImageElement>('[role="dialog"] img')!.style.transform
const key = async (k: string) => {
  viewer()!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
  await nextTick()
}

describe('ChptImage', () => {
  it('載入中骨架 → 載入完成；外框大小固定', async () => {
    const w = mount(ChptImage, { props: { src: 'a.png', alt: '焊點橋接', width: 120, height: '80px' } })
    wrapper = w
    expect(w.find('.animate-pulse').exists()).toBe(true)
    expect(w.attributes('style')).toContain('width: 120px')
    expect(w.attributes('style')).toContain('height: 80px')
    await w.find('img').trigger('load')
    expect(w.find('.animate-pulse').exists()).toBe(false)
    expect(w.emitted('load')).toHaveLength(1)
  })

  it('載入失敗：顯示圖示與替代文字（role=img）', async () => {
    const w = mount(ChptImage, { props: { src: 'bad.png', alt: '焊點橋接' } })
    wrapper = w
    await w.find('img').trigger('error')
    const fallback = w.find('[role="img"]')
    expect(fallback.attributes('aria-label')).toBe('焊點橋接（圖片無法載入）')
    expect(w.find('img').exists()).toBe(false)
    expect(w.emitted('error')).toHaveLength(1)
  })

  it('fit 與 lazy', () => {
    const w = mount(ChptImage, { props: { src: 'a.png', alt: '', fit: 'contain' } })
    wrapper = w
    expect(w.find('img').classes()).toContain('object-contain')
    expect(w.find('img').attributes('loading')).toBe('lazy')
  })

  it('preview：圖片包在有名稱的按鈕裡，點了開啟全螢幕檢視', async () => {
    const w = mount(ChptImage, { props: { src: 'a.png', alt: '焊點橋接', preview: true }, attachTo: document.body })
    wrapper = w
    const button = w.find('button')
    expect(button.attributes('aria-label')).toBe('放大檢視：焊點橋接')
    await button.trigger('click')
    await nextTick()
    expect(viewer()!.getAttribute('aria-modal')).toBe('true')
    expect(viewer()!.getAttribute('aria-label')).toBe('圖片檢視：焊點橋接')
    expect(w.emitted('preview')?.[0]).toEqual([0])
  })

  it('可以放大的圖：滑過才出現放大鏡；沒有滑鼠時載入完就一直在角落', async () => {
    const w = mount(ChptImage, { props: { src: 'a.png', alt: '焊點橋接', preview: true } })
    wrapper = w
    const zoom = () => w.find('[data-image-zoom]').classes()
    expect(zoom()).toEqual(expect.arrayContaining(['opacity-0', 'group-hover:opacity-100', 'group-focus-visible:opacity-100']))
    expect(zoom()).not.toContain('no-hover:opacity-100')
    await w.find('img').trigger('load')
    expect(zoom()).toEqual(expect.arrayContaining(['no-hover:opacity-100', 'no-hover:bottom-1', 'no-hover:right-1']))
  })

  it('previewSrcList：從自己的位置開始', async () => {
    const w = mount(ChptImage, {
      props: { src: 'b.png', alt: 'B', preview: true, previewSrcList: ['a.png', 'b.png', 'c.png'] },
      attachTo: document.body,
    })
    wrapper = w
    await w.find('button').trigger('click')
    await nextTick()
    expect(viewer()!.textContent).toContain('2 / 3')
    // 看到別張時整組更新了：不會跳回自己這一張；關掉再開才是從自己開始
    await key('ArrowRight')
    expect(viewer()!.textContent).toContain('3 / 3')
    await w.setProps({ previewSrcList: ['new.png', 'a.png', 'b.png', 'c.png'] })
    await nextTick()
    expect(viewer()!.textContent).toContain('4 / 4')
    btn('關閉').click()
    await nextTick()
    await w.find('button').trigger('click')
    await nextTick()
    expect(viewer()!.textContent).toContain('3 / 4')
  })
})

describe('ChptImageViewer', () => {
  function mountViewer(props: Record<string, unknown> = {}) {
    const w = mount(ChptImageViewer, {
      props: {
        open: true,
        images: [{ src: '1.png', alt: '第一張' }, { src: '2.png', alt: '第二張' }, '3.png'],
        ...props,
        'onUpdate:open': (v: unknown) => w.setProps({ open: v }),
        'onUpdate:index': (v: unknown) => w.setProps({ index: v }),
      },
      attachTo: document.body,
    })
    wrapper = w
    return w
  }

  it('開啟時焦點在關閉鈕、背景不捲動；Escape 關閉', async () => {
    const w = mountViewer()
    await nextTick()
    await nextTick()
    expect(document.activeElement?.getAttribute('aria-label')).toBe('關閉')
    expect(document.body.style.overflow).toBe('hidden')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await nextTick()
    expect(w.props('open')).toBe(false)
    expect(w.emitted('close')).toHaveLength(1)
  })

  it('← → 切換（循環）並報讀第幾張', async () => {
    const w = mountViewer()
    await nextTick()
    expect(viewer()!.querySelector('[aria-live]')!.textContent).toContain('1 / 3')
    await key('ArrowLeft')
    expect(w.props('index')).toBe(2)
    await key('ArrowRight')
    expect(w.props('index')).toBe(0)
    btn('下一張').click()
    await nextTick()
    expect(w.props('index')).toBe(1)
    expect(viewer()!.querySelector('[aria-live]')!.textContent).toContain('第二張')
  })

  it('loop=false 時停在頭尾', async () => {
    const w = mountViewer({ loop: false })
    await nextTick()
    await key('ArrowLeft')
    expect(w.emitted('update:index')).toBeUndefined()
  })

  it('+ / − / 0 / R：縮放、重設、旋轉；切換時重設', async () => {
    mountViewer()
    await nextTick()
    await key('+')
    expect(imgTransform()).toContain('scale(1.25)')
    await key('-')
    await key('-')
    expect(imgTransform()).toContain('scale(0.8)')
    await key('0')
    expect(imgTransform()).toContain('scale(1)')
    await key('r')
    expect(imgTransform()).toContain('rotate(90deg)')
    await key('ArrowRight')
    expect(imgTransform()).toContain('rotate(0deg)')
  })

  it('正在看的時候圖片更新了：還是同一張、放大與旋轉都在，換了位置的送出 update:index', async () => {
    const w = mountViewer({ images: ['a.png', 'b.png', 'c.png'], index: 1 })
    await nextTick()
    const shown = () => document.body.querySelector<HTMLImageElement>('[role="dialog"] img')!
    await key('+')
    await key('r')
    const [img, look] = [shown(), imgTransform()]
    // 現場又拍了兩張，新的在最前面；沒有收下 update:index 也一樣
    await w.setProps({ images: ['e.png', 'd.png', 'a.png', 'b.png', 'c.png'] })
    expect(w.props('index')).toBe(3)
    expect(shown()).toBe(img)
    expect(shown().getAttribute('src')).toBe('b.png')
    expect(imgTransform()).toBe(look)
    // 內容一樣：什麼都不送
    const sent = w.emitted('update:index')!.length
    await w.setProps({ images: ['e.png', 'd.png', 'a.png', 'b.png', 'c.png'] })
    expect(w.emitted('update:index')).toHaveLength(sent)
    // 這一張被拿掉了：接著看遞補上來的，從原本的大小開始
    await w.setProps({ images: ['e.png', 'd.png', 'a.png', 'c.png'] })
    expect(shown().getAttribute('src')).toBe('c.png')
    expect(imgTransform()).toContain('scale(1)')
    expect(imgTransform()).toContain('rotate(0deg)')
    // 外面同時換了 index：照外面的
    await w.setProps({ images: ['z.png', 'e.png', 'd.png', 'a.png', 'c.png'], index: 0 })
    expect(shown().getAttribute('src')).toBe('z.png')
  })

  it('關著的時候圖片更新了：index 不動', async () => {
    const w = mountViewer({ images: ['a.png', 'b.png'], index: 1, open: false })
    await w.setProps({ images: ['n.png', 'a.png', 'b.png'] })
    expect(w.emitted('update:index')).toBeUndefined()
  })

  it('縮放有上下限，到頂時按鈕停用', async () => {
    mountViewer({ maxScale: 1.5 })
    await nextTick()
    await key('+')
    await key('+')
    expect(imgTransform()).toContain('scale(1.5)')
    expect(btn('放大').disabled).toBe(true)
  })

  it('縮圖列：目前那張 aria-current，點了切換', async () => {
    const w = mountViewer()
    await nextTick()
    const thumbs = Array.from(viewer()!.querySelectorAll<HTMLButtonElement>('[aria-label="縮圖"] button'))
    expect(thumbs).toHaveLength(3)
    expect(thumbs[0].getAttribute('aria-current')).toBe('true')
    expect(thumbs[1].getAttribute('aria-label')).toBe('第 2 張：第二張')
    thumbs[2].click()
    await nextTick()
    expect(w.props('index')).toBe(2)
  })

  // ---- 拖曳與手指 ----

  /** 圖片區 400×300，圖片剛好填滿寬度（400×200） */
  const stage = () => viewer()!.querySelector<HTMLElement>('.touch-none')!
  const view = () => {
    const [, x, y, k] = /translate\((.+)px, (.+)px\) scale\((.+?)\)/.exec(imgTransform())!
    return [x, y, k].map((v) => Math.round(Number(v) * 100) / 100)
  }
  async function mountStage(props: Record<string, unknown> = {}) {
    const w = mountViewer(props)
    await nextTick()
    const area = stage()
    area.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300)
    Object.defineProperties(area, { clientWidth: { value: 400 }, clientHeight: { value: 300 } })
    const size = (key: string, value: number) => vi.spyOn(HTMLImageElement.prototype, key as 'offsetWidth', 'get').mockReturnValue(value)
    size('offsetWidth', 400)
    size('offsetHeight', 200)
    return { w, area }
  }
  const settle = async () => {
    await nextTick()
    await nextTick()
  }

  it('手指左右滑換張；滑不夠遠、滑到底都回到原位', async () => {
    const { w, area } = await mountStage({ loop: false })
    const f = finger(area)
    const swipe = async (from: number, to: number) => {
      f.down(from, 100)
      f.move(from + Math.sign(to - from) * 15, 100)
      f.move(to, 100)
      await nextTick()
      const mid = view()
      f.up(to, 100)
      await settle()
      return mid
    }
    // 第一張往右拉：前面沒有了，只拉得動一點點
    expect((await swipe(100, 215))[0]).toBe(25)
    expect(w.props('index')).toBe(0)
    expect(view()).toEqual([0, 0, 1])
    expect((await swipe(300, 255))[0]).toBe(-30)
    expect(w.props('index')).toBe(0)
    await swipe(300, 200)
    expect(w.props('index')).toBe(1)
    expect(view()).toEqual([0, 0, 1])
    await swipe(100, 200)
    expect(w.props('index')).toBe(0)
  })

  it('兩指張開放大兩指中間；放大之後拖曳看別的地方，不會整張拖出畫面', async () => {
    const { w, area } = await mountStage()
    const [a, b] = [finger(area), finger(area, 2)]
    a.down(150, 150)
    b.down(250, 150)
    b.move(350, 150)
    b.up(350, 150)
    a.up(150, 150)
    await settle()
    // 兩指中間從 200 移到 250：那個位置還在兩指中間
    expect(view()).toEqual([50, 0, 2])
    a.down(300, 150)
    a.move(285, 150)
    a.move(-3000, -3000)
    a.up(-3000, -3000)
    await settle()
    // 圖 800×400、畫面 400×300：左右最多移 200、上下 50，再多 64 讓邊緣離開按鈕
    expect(view()).toEqual([-264, -114, 2])
    expect(w.props('index')).toBe(0)
  })

  it('點兩下放大點的地方，再點兩下還原；滑鼠滾輪對著游標縮放', async () => {
    const { area } = await mountStage()
    const dbl = () => area.dispatchEvent(new MouseEvent('dblclick', { clientX: 300, clientY: 150, bubbles: true }))
    dbl()
    await nextTick()
    expect(view()).toEqual([-150, 0, 2.5])
    dbl()
    await nextTick()
    expect(view()).toEqual([0, 0, 1])
    area.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, clientX: 300, clientY: 150, bubbles: true, cancelable: true }))
    await nextTick()
    expect(view()).toEqual([-15, 0, 1.15])
  })

  it('從空白處開始拖，放開時不會關掉；點一下空白處才關', async () => {
    const { w, area } = await mountStage()
    await key('+')
    await key('+')
    const f = finger(area)
    f.down(300, 290)
    f.move(280, 290)
    f.move(250, 290)
    f.up(250, 290)
    area.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(w.props('open')).toBe(true)
    area.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(w.props('open')).toBe(false)
  })

  it('拖到一半被系統中斷：回到原本的位置與大小', async () => {
    const { area } = await mountStage()
    await key('+')
    const before = view()
    const f = finger(area)
    f.down(200, 150)
    f.move(180, 150)
    f.move(120, 150)
    await nextTick()
    expect(view()).not.toEqual(before)
    f.cancel(120, 150)
    await nextTick()
    expect(view()).toEqual(before)
  })

  it('換張時，現在這張的縮圖捲到看得到的地方', async () => {
    const scrollTo = vi.fn()
    HTMLElement.prototype.scrollTo = scrollTo as unknown as typeof HTMLElement.prototype.scrollTo
    const { w } = await mountStage()
    await key('ArrowRight')
    await settle()
    expect(w.props('index')).toBe(1)
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }))
    Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo')
  })
})
