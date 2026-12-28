import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount } from '@vue/test-utils'
import GerberViewer from '@/components/library/viewer/GerberViewer.vue'

/**
 * jsdom 的 getBoundingClientRect 永遠回 0，而元件會據此判定「容器尺寸為 0」
 * 並直接報錯，因此測試前要先給容器一個尺寸。
 */
const VIEWPORT = { width: 800, height: 600 }

function stubContainerSize(): void {
  Element.prototype.getBoundingClientRect = function (): DOMRect {
    return {
      width: VIEWPORT.width,
      height: VIEWPORT.height,
      top: 0,
      left: 0,
      right: VIEWPORT.width,
      bottom: VIEWPORT.height,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect
  }
}

const GERBER = [
  '%FSLAX36Y36*%',
  '%MOMM*%',
  '%ADD10C,0.5*%',
  '%ADD11R,1.0X2.0*%',
  'G01*',
  'D10*',
  'X1000000Y1000000D03*',
  'X5000000Y1000000D03*',
  'D11*',
  'X3000000Y4000000D03*',
  'X1000000Y1000000D02*',
  'X5000000Y5000000D01*',
  'M02*',
].join('\n')

const DRILL = ['M48', 'METRIC', 'T01C0.8', '%', 'T01', 'X2.0Y2.0', 'X4.0Y2.0', 'M30'].join('\n')

type Wrapper = ReturnType<typeof mount>

/**
 * 等到載入流程結束。
 *
 * Gerber 走 tracespace 時會 await 兩個動態 import，那不只是 microtask，
 * 光靠 nextTick 等不到 —— 必須讓 event loop 真的轉幾圈，因此輪詢
 * 「還在載入中」的畫面是否消失。
 */
async function waitUntilLoaded(wrapper: Wrapper): Promise<void> {
  for (let i = 0; i < 100; i++) {
    await nextTick()
    // 看 spinner 而不是文字：錯誤訊息裡也有「載入」兩個字
    if (!wrapper.find('.animate-spin').exists()) return
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
  throw new Error(`載入未在預期時間內完成，畫面停在：${wrapper.text().slice(0, 80)}`)
}

/** 掛載並等到載入流程跑完 */
async function mountViewer(props: Record<string, unknown> = {}) {
  const wrapper = mount(GerberViewer, {
    props: { autoResize: false, ...props },
    attachTo: document.body,
  })
  await waitUntilLoaded(wrapper)
  return wrapper
}

beforeEach(() => {
  stubContainerSize()
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

describe('GerberViewer', () => {
  describe('載入與渲染', () => {
    it('用 gerberText 渲染出圖形，並發出 loaded', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })

      expect(wrapper.find('svg').exists()).toBe(true)
      expect(wrapper.find('.gerber-world').exists()).toBe(true)
      expect(wrapper.findAll('.gerber-world *').length).toBeGreaterThan(0)

      const loaded = wrapper.emitted('loaded')!
      expect(loaded).toBeTruthy()
      const payload = loaded[0][0] as { successCount: number; layerCount: number }
      expect(payload.successCount).toBe(1)
      expect(payload.layerCount).toBe(1)
      wrapper.unmount()
    })

    it('沒有任何來源時報錯並發出 error', async () => {
      const wrapper = await mountViewer()

      expect(wrapper.emitted('error')).toBeTruthy()
      expect(wrapper.text()).toContain('請提供 src、gerberText 或 layers 屬性')
      wrapper.unmount()
    })

    it('資訊面板顯示單位與圖形數', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER, showInfo: true })

      const info = wrapper.text()
      expect(info).toContain('公厘')
      expect(info).toContain('個圖形')
      wrapper.unmount()
    })

    it('showInfo=false 時不顯示資訊面板', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER, showInfo: false })
      expect(wrapper.text()).not.toContain('個圖形')
      wrapper.unmount()
    })

    it('showControls 決定是否顯示縮放按鈕', async () => {
      const on = await mountViewer({ gerberText: GERBER, showControls: true })
      expect(on.findAll('button').length).toBeGreaterThan(0)

      const off = await mountViewer({ gerberText: GERBER, showControls: false })
      expect(off.findAll('button')).toHaveLength(0)

      on.unmount()
      off.unmount()
    })

    it('backgroundColor 套用到 SVG', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER, backgroundColor: 'rgb(9, 9, 9)' })
      expect(wrapper.find('svg').attributes('style')).toContain('rgb(9, 9, 9)')
      wrapper.unmount()
    })
  })

  describe('Excellon 鑽孔檔', () => {
    it('鑽孔檔畫成圓形，數量等於孔數', async () => {
      const wrapper = await mountViewer({ gerberText: DRILL })

      expect(wrapper.findAll('.gerber-world circle')).toHaveLength(2)
      wrapper.unmount()
    })

    it('鑽孔半徑取自鑽頭直徑的一半', async () => {
      const wrapper = await mountViewer({ gerberText: DRILL })

      // T01C0.8 → 半徑 0.4
      expect(Number(wrapper.find('.gerber-world circle').attributes('r'))).toBeCloseTo(0.4)
      wrapper.unmount()
    })

    it('槽孔畫成圓角矩形', async () => {
      const slotFile = ['M48', 'METRIC', 'T01C1.0', '%', 'T01', 'X2.0Y2.0G85X6.0Y2.0', 'M30'].join('\n')
      const wrapper = await mountViewer({ gerberText: slotFile })

      const rect = wrapper.find('.gerber-world rect')
      expect(rect.exists()).toBe(true)
      // 寬 = 孔距 4 + 直徑 1
      expect(Number(rect.attributes('width'))).toBeCloseTo(5)
      expect(Number(rect.attributes('height'))).toBeCloseTo(1)
      wrapper.unmount()
    })
  })

  describe('多圖層', () => {
    it('每個圖層各自一個 <g>', async () => {
      const wrapper = await mountViewer({
        layers: [
          { gerberText: GERBER, name: '銅箔' },
          { gerberText: DRILL, name: '鑽孔' },
        ],
      })

      expect(wrapper.find('#gerber-layer-0').exists()).toBe(true)
      expect(wrapper.find('#gerber-layer-1').exists()).toBe(true)
      wrapper.unmount()
    })

    it('多圖層時顯示圖層面板，列出每個圖層名稱', async () => {
      const wrapper = await mountViewer({
        layers: [
          { gerberText: GERBER, name: '銅箔' },
          { gerberText: DRILL, name: '鑽孔' },
        ],
      })

      expect(wrapper.text()).toContain('銅箔')
      expect(wrapper.text()).toContain('鑽孔')
      expect(wrapper.text()).toContain('圖層 (2)')
      // 每列是切換按鈕（鍵盤可操作），aria-pressed 反映是否顯示
      const toggle = wrapper.findAll('button[aria-pressed]').find((b) => b.text().includes('鑽孔'))!
      expect(toggle.attributes('aria-pressed')).toBe('true')
      await toggle.trigger('click')
      expect(toggle.attributes('aria-pressed')).toBe('false')
      wrapper.unmount()
    })

    it('單一圖層時不顯示圖層面板', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })
      expect(wrapper.text()).not.toContain('圖層 (1)')
      wrapper.unmount()
    })

    it('visible=false 的圖層渲染時就是隱藏的', async () => {
      const wrapper = await mountViewer({
        layers: [
          { gerberText: GERBER, name: 'A' },
          { gerberText: DRILL, name: 'B', visible: false },
        ],
      })

      expect(wrapper.find('#gerber-layer-1').attributes('display')).toBe('none')
      wrapper.unmount()
    })

    it('點擊圖層列切換顯示狀態', async () => {
      const wrapper = await mountViewer({
        layers: [
          { gerberText: GERBER, name: 'A' },
          { gerberText: DRILL, name: 'B' },
        ],
      })

      expect(wrapper.find('#gerber-layer-1').attributes('display')).toBeUndefined()

      // 圖層面板的第二列
      const rows = wrapper.findAll('[title="B"]')
      await rows[0].trigger('click')

      expect(wrapper.find('#gerber-layer-1').attributes('display')).toBe('none')
      wrapper.unmount()
    })

    it('關掉的圖層：更新時還是關著；外面自己改了照外面的；換了檔案才全部重來', async () => {
      const layers = (color: string, extra: Record<string, unknown> = {}) => [
        { gerberText: GERBER, name: 'A', color },
        { gerberText: DRILL, name: 'B', ...extra },
      ]
      const wrapper = await mountViewer({ layers: layers('#111111') })
      const hidden = () => ['A', 'B'].filter((_, i) => wrapper.find(`#gerber-layer-${i}`).attributes('display') === 'none')
      const update = async (next: unknown) => {
        await wrapper.setProps({ layers: next } as never)
        await waitUntilLoaded(wrapper)
      }
      await wrapper.find('[title="B"]').trigger('click')
      expect(hidden()).toEqual(['B'])
      await update(layers('#222222'))
      expect(hidden()).toEqual(['B'])
      // 順序換了也認得出是哪一層
      await update([{ gerberText: GERBER, name: 'A', color: '#333333', visible: false }, { gerberText: DRILL, name: 'B' }])
      expect(hidden()).toEqual(['A', 'B'])
      await update(layers('#333333', { visible: false }))
      await update(layers('#333333', { visible: true }))
      expect(hidden()).toEqual([])
      await wrapper.find('[title="B"]').trigger('click')
      expect(hidden()).toEqual(['B'])
      await update([{ gerberText: DRILL, name: 'A' }, { gerberText: GERBER, name: 'B' }])
      expect(hidden()).toEqual([])
      wrapper.unmount()
    })

    it('沒給名稱時用序號當預設名稱', async () => {
      const wrapper = await mountViewer({
        layers: [{ gerberText: GERBER }, { gerberText: DRILL }],
      })

      expect(wrapper.text()).toContain('圖層 1')
      expect(wrapper.text()).toContain('圖層 2')
      wrapper.unmount()
    })

    it('部分圖層失敗時仍渲染成功的那些', async () => {
      const wrapper = await mountViewer({
        layers: [
          { gerberText: GERBER, name: 'ok' },
          { name: '沒有內容' }, // 既沒有 src 也沒有 gerberText
        ],
      })

      const payload = wrapper.emitted('loaded')![0][0] as { successCount: number }
      expect(payload.successCount).toBe(1)
      wrapper.unmount()
    })

    it('全部圖層失敗時報錯', async () => {
      const wrapper = await mountViewer({ layers: [{ name: 'a' }, { name: 'b' }] })

      expect(wrapper.emitted('error')).toBeTruthy()
      expect(wrapper.text()).toContain('所有圖層均載入失敗')
      wrapper.unmount()
    })
  })

  describe('D02 移動軌跡', () => {
    it('預設不畫移動軌跡', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })

      const dashed = wrapper
        .findAll('.gerber-world line')
        .filter((l) => l.attributes('stroke-dasharray'))
      expect(dashed).toHaveLength(0)
      wrapper.unmount()
    })

    it('showMovePath=true 時畫出虛線軌跡', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER, showMovePath: true })

      const dashed = wrapper
        .findAll('.gerber-world line')
        .filter((l) => l.attributes('stroke-dasharray'))
      expect(dashed.length).toBeGreaterThan(0)
      wrapper.unmount()
    })

    it('按 D02 按鈕可即時切換，不需重新載入', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })

      const d02Button = wrapper.findAll('button').find((b) => b.text() === 'D02')!
      expect(d02Button).toBeTruthy()

      await d02Button.trigger('click')
      await nextTick()

      const dashed = wrapper
        .findAll('.gerber-world line')
        .filter((l) => l.attributes('stroke-dasharray'))
      expect(dashed.length).toBeGreaterThan(0)
      // 沒有重新發出 loaded（代表沒有重跑載入流程）
      expect(wrapper.emitted('loaded')).toHaveLength(1)
      wrapper.unmount()
    })
  })

  describe('解析路徑', () => {
    it('有效的 Gerber 走 tracespace（不是回退的手動解析）', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })

      // tracespace 的圖層不會有行為色階圖例（那是手動解析才有的）
      expect(wrapper.text()).not.toContain('Region (G36/G37)')
      // 但圖形照樣畫出來了
      expect(wrapper.findAll('.gerber-world *').length).toBeGreaterThan(0)
      wrapper.unmount()
    })

    it('沒自帶座標格式的檔案一律走手動解析，並顯示行為圖例', async () => {
      // 沒有 %FS 參數塊 —— 這種檔案交給 tracespace 會吃到前一次解析的殘留狀態
      const unplottable = ['D10*', 'X1000000Y1000000D03*', 'X3000000Y3000000D01*'].join('\n')
      const wrapper = await mountViewer({ gerberText: unplottable })

      // 行為色階圖例只有手動解析的圖層才有
      expect(wrapper.text()).toContain('Region (G36/G37)')
      expect(wrapper.findAll('.gerber-world line').length).toBeGreaterThan(0)
      wrapper.unmount()
    })

    it('D02 軌跡在 tracespace 路徑下也畫得出來', async () => {
      // tracespace 的 ImageTree 不含提筆移動，必須另外掃原始檔才有軌跡
      const wrapper = await mountViewer({ gerberText: GERBER, showMovePath: true })

      const dashed = wrapper
        .findAll('.gerber-world line')
        .filter((l) => l.attributes('stroke-dasharray'))
      expect(dashed.length).toBeGreaterThan(0)
      wrapper.unmount()
    })

    it('Excellon 圖層不提供 D02 切換（沒有提筆移動的概念）', async () => {
      const wrapper = await mountViewer({ gerberText: DRILL })

      expect(wrapper.findAll('button').find((b) => b.text() === 'D02')).toBeUndefined()
      wrapper.unmount()
    })
  })

  describe('非同步載入的競態', () => {
    /**
     * 可控制回應時機的 fetch：每個 URL 一個待決的請求，測試決定誰先回來。
     * 請求被 abort 時照瀏覽器的行為以 AbortError 拒絕。
     */
    function controllableFetch() {
      const pending = new Map<string, { resolve: (text: string) => void; reject: (e: unknown) => void; signal?: AbortSignal }>()
      const fetchMock = vi.fn((url: string, init?: RequestInit) =>
        new Promise((resolve, reject) => {
          const signal = init?.signal ?? undefined
          signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
          pending.set(url, {
            resolve: (text) => resolve({ ok: true, status: 200, text: () => Promise.resolve(text) }),
            reject,
            signal,
          })
        })
      )
      vi.stubGlobal('fetch', fetchMock)
      return { fetchMock, pending }
    }

    /** 讓 fetch 之後的 await（解析、動態 import）跑完 */
    const settle = async () => {
      for (let i = 0; i < 20; i++) {
        await nextTick()
        await new Promise((resolve) => setTimeout(resolve, 5))
      }
    }

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('快速切換 src：舊請求較慢回來也不會重畫、不會多發 loaded', async () => {
      const { pending } = controllableFetch()
      const wrapper = mount(GerberViewer, { props: { autoResize: false, src: 'old.drl' }, attachTo: document.body })
      await settle()
      await wrapper.setProps({ src: 'new.gbr' })
      await settle()

      pending.get('new.gbr')!.resolve(GERBER)
      await waitUntilLoaded(wrapper)
      pending.get('old.drl')!.resolve(DRILL)
      await settle()

      expect(wrapper.emitted('loaded')).toHaveLength(1)
      expect(wrapper.emitted('error')).toBeUndefined()
      // 畫面是新的 Gerber（4 個圖形），不是舊的鑽孔檔（2 個孔）
      expect(wrapper.text()).toContain('4 個圖形')
      expect(wrapper.text()).not.toContain('2 個圖形')
      wrapper.unmount()
    })

    it('舊請求先回來時，不會在新請求還在載入中就報「全部失敗」或關掉載入中', async () => {
      const { pending } = controllableFetch()
      const wrapper = mount(GerberViewer, { props: { autoResize: false, src: 'a.gbr' }, attachTo: document.body })
      await settle()
      await wrapper.setProps({ src: 'b.gbr' })
      await settle()

      pending.get('a.gbr')!.resolve(GERBER)
      await settle()
      expect(wrapper.emitted('error')).toBeUndefined()
      expect(wrapper.find('.animate-spin').exists()).toBe(true)

      pending.get('b.gbr')!.resolve(GERBER)
      await waitUntilLoaded(wrapper)
      expect(wrapper.emitted('loaded')).toHaveLength(1)
      wrapper.unmount()
    })

    it('換來源時取消上一批還沒回來的請求', async () => {
      const { pending } = controllableFetch()
      const wrapper = mount(GerberViewer, { props: { autoResize: false, src: 'a.gbr' }, attachTo: document.body })
      await settle()
      await wrapper.setProps({ src: 'b.gbr' })
      await settle()

      expect(pending.get('a.gbr')!.signal?.aborted).toBe(true)
      expect(pending.get('b.gbr')!.signal?.aborted).toBe(false)
      wrapper.unmount()
    })

    it('卸載時取消請求，之後回來的結果不再發事件', async () => {
      const { pending } = controllableFetch()
      const wrapper = mount(GerberViewer, { props: { autoResize: false, src: 'a.gbr' }, attachTo: document.body })
      await settle()
      wrapper.unmount()

      expect(pending.get('a.gbr')!.signal?.aborted).toBe(true)
      await settle()
      expect(wrapper.emitted('loaded')).toBeUndefined()
      expect(wrapper.emitted('error')).toBeUndefined()
    })

    it('只改顏色不重新抓檔：fillColor 重畫、backgroundColor 只換底色', async () => {
      const { fetchMock, pending } = controllableFetch()
      const wrapper = mount(GerberViewer, { props: { autoResize: false, src: 'a.gbr', fillColor: '#00ff88' }, attachTo: document.body })
      await settle()
      pending.get('a.gbr')!.resolve(GERBER)
      await waitUntilLoaded(wrapper)
      expect(fetchMock).toHaveBeenCalledTimes(1)

      await wrapper.setProps({ fillColor: '#ff0000' })
      await settle()
      expect(wrapper.html()).toContain('#ff0000')
      expect(wrapper.html()).not.toContain('#00ff88')

      await wrapper.setProps({ backgroundColor: 'rgb(1, 2, 3)' })
      await settle()
      expect(wrapper.find('svg').attributes('style')).toContain('rgb(1, 2, 3)')

      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(wrapper.emitted('loaded')).toHaveLength(1)
      wrapper.unmount()
    })

    it('layers 只改顏色、名稱、顯示不重新抓檔；改 src 才重新載入', async () => {
      const { fetchMock, pending } = controllableFetch()
      const wrapper = mount(GerberViewer, {
        props: { autoResize: false, layers: [{ src: 'a.gbr', name: '頂層', color: '#00ff88' }, { gerberText: DRILL, name: '鑽孔' }] },
        attachTo: document.body,
      })
      await settle()
      pending.get('a.gbr')!.resolve(GERBER)
      await waitUntilLoaded(wrapper)

      await wrapper.setProps({ layers: [{ src: 'a.gbr', name: '銅箔', color: '#ff0000', visible: false }, { gerberText: DRILL, name: '鑽孔' }] })
      await settle()
      expect(fetchMock).toHaveBeenCalledTimes(1)
      expect(wrapper.text()).toContain('銅箔')
      expect(wrapper.html()).toContain('#ff0000')
      expect(wrapper.find('#gerber-layer-0').attributes('display')).toBe('none')

      await wrapper.setProps({ layers: [{ src: 'b.gbr', name: '銅箔' }, { gerberText: DRILL, name: '鑽孔' }] })
      await settle()
      expect(fetchMock).toHaveBeenCalledTimes(2)
      wrapper.unmount()
    })

    it('改顏色重畫時保留目前的縮放', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })
      const svg = wrapper.find('svg').element as SVGSVGElement & { __zoom?: { k: number } }
      ;(wrapper.vm as unknown as { zoomIn: () => void }).zoomIn()
      await new Promise((resolve) => setTimeout(resolve, 400)) // 等縮放動畫跑完
      const zoomed = svg.__zoom!.k
      expect(zoomed).toBeGreaterThan(1)

      await wrapper.setProps({ fillColor: '#123456' })
      await settle()
      expect(wrapper.html()).toContain('#123456')
      expect(svg.__zoom!.k).toBeCloseTo(zoomed)
      expect(wrapper.find('.gerber-root').attributes('transform')).toContain(`scale(${zoomed}`)
      wrapper.unmount()
    })
  })

  describe('手動解析的圖形', () => {
    /** 沒有 %FS（走手動解析），但有定義 aperture：四種焊墊形狀、走線、含內洞的 region */
    const MANUAL = [
      '%ADD10C,0.5*%',
      '%ADD11R,1.0X2.0*%',
      '%ADD12O,1.0X0.6*%',
      '%ADD13P,1.2X5X30*%',
      '%ADD14C,0.2*%',
      'D10*', 'X1000000Y1000000D03*',
      'D11*', 'X3000000Y1000000D03*',
      'D12*', 'X5000000Y1000000D03*',
      'D13*', 'X7000000Y1000000D03*',
      'D14*', 'X0Y0D02*', 'X2000000Y2000000D01*',
      'G36*', 'X0Y3000000D02*', 'X4000000Y3000000D01*', 'X4000000Y6000000D01*', 'X0Y6000000D01*', 'X0Y3000000D01*',
      'X1000000Y4000000D02*', 'X2000000Y4000000D01*', 'X2000000Y5000000D01*', 'X1000000Y5000000D01*', 'G37*',
      'M02*',
    ].join('\n')

    it('圓形、矩形、橢圓、多邊形焊墊與走線、region 各自畫出', async () => {
      const wrapper = await mountViewer({ gerberText: MANUAL })
      const world = wrapper.find('.gerber-world')
      expect(world.findAll('circle').length).toBeGreaterThanOrEqual(1)
      const rects = world.findAll('rect')
      expect(rects.length).toBeGreaterThanOrEqual(2)
      // 橢圓（obround）的圓角是短邊的一半
      expect(rects.some((r) => Number(r.attributes('rx')) > 0)).toBe(true)
      // 多邊形 5 個頂點
      const poly = world.find('polygon')
      expect(poly.attributes('points')!.split(' ')).toHaveLength(5)
      // 走線線寬取 aperture 直徑
      expect(world.findAll('line').some((l) => l.attributes('stroke-width') === '0.2')).toBe(true)
      // region：兩個子輪廓（外框 + 內洞），evenodd 填充
      const region = world.findAll('path').find((p) => p.attributes('fill-rule') === 'evenodd')!
      expect(region.attributes('d')!.match(/M/g)).toHaveLength(2)
      wrapper.unmount()
    })
  })

  describe('tracespace 的路徑與區域', () => {
    it('含 region 與弧線的 Gerber 畫出填色區域', async () => {
      const text = [
        '%FSLAX36Y36*%', '%MOMM*%', '%ADD10C,0.2*%', 'D10*',
        'G36*', 'X0Y0D02*', 'G01*', 'X4000000Y0D01*', 'X4000000Y4000000D01*', 'X0Y4000000D01*', 'X0Y0D01*', 'G37*',
        'G75*', 'X6000000Y0D02*', 'G03*', 'X6000000Y4000000I0J2000000D01*',
        'M02*',
      ].join('\n')
      const wrapper = await mountViewer({ gerberText: text })
      const paths = wrapper.findAll('.gerber-world path')
      expect(paths.length).toBeGreaterThan(0)
      expect(paths.some((p) => /Z$/.test(p.attributes('d') ?? ''))).toBe(true)
      wrapper.unmount()
    })
  })

  describe('手機與窄畫面', () => {
    /** 整個檢視器 width 寬；圖層面板在左邊時佔 160 */
    function stubLayout(width: number) {
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
        const beside = this.classList.contains('flex-1') && this.classList.contains('h-full') ? 160 : 0
        return new DOMRect(beside, 0, width - beside, 600)
      })
    }
    const layers = [{ gerberText: GERBER, name: '頂層' }, { gerberText: DRILL, name: '鑽孔' }]

    it('圖照主視圖的大小畫：不會有一塊畫到圖層面板的寬度外面去', async () => {
      stubLayout(1000)
      const wrapper = await mountViewer({ layers })
      expect(wrapper.find('svg').attributes('width')).toBe('840')
      expect(wrapper.find('.gerber-viewer').classes()).not.toContain('flex-col')
      wrapper.unmount()
    })

    it('不到 480 寬：圖層改放上面，圖例只列有的類型', async () => {
      stubLayout(360)
      const wrapper = await mountViewer({ layers })
      const legend = () => wrapper.findAll('.border-green-800\\/60 span').map((s) => s.text())
      expect(wrapper.find('.gerber-viewer').classes()).toContain('flex-col')
      expect(wrapper.find('svg').attributes('width')).toBe('360')
      const few = legend()
      wrapper.unmount()
      stubLayout(1000)
      const wide = await mountViewer({ layers })
      const all = wide.findAll('.border-green-800\\/60 span').map((s) => s.text())
      expect(few.length).toBeGreaterThan(0)
      expect(few.length).toBeLessThan(all.length)
      expect(all).toEqual(expect.arrayContaining(few))
      wide.unmount()
    })

    it('手指滑過去是捲動頁面，板子不動；左右拖才移動，重抓之後還在原本的地方', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })
      const svg = wrapper.find('svg').element as SVGSVGElement & { __zoom?: { x: number; y: number } }
      const fire = (type: string, x: number, y: number) => svg.dispatchEvent(new PointerEvent(`pointer${type}`, { clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', bubbles: true }))
      expect(svg.style.touchAction).toBe('pan-y')
      fire('down', 300, 300)
      fire('move', 300, 260)
      fire('cancel', 300, 260)
      expect(svg.__zoom).toMatchObject({ x: 0, y: 0 })
      fire('down', 300, 300)
      fire('move', 315, 300)
      fire('move', 365, 310)
      fire('up', 365, 310)
      expect(svg.__zoom).toMatchObject({ x: 50, y: 10 })
      await nextTick()
      expect(svg.style.touchAction).toBe('none')
      ;(wrapper.vm as unknown as { reload: () => void }).reload()
      await waitUntilLoaded(wrapper)
      expect(svg.__zoom).toMatchObject({ x: 50, y: 10 })
      await wrapper.setProps({ gerberText: DRILL })
      await waitUntilLoaded(wrapper)
      expect(svg.__zoom).toMatchObject({ x: 0, y: 0 })
      wrapper.unmount()
    })
  })

  describe('縮放與尺寸', () => {
    it('放大、縮小、重設與雙擊重設', async () => {
      // 縮放是 d3 transition：它的時鐘是 performance.now()（真實時間），假計時器推不動，
      // 機器忙的時候動畫還沒跑完就去讀值會失敗。改成等「最後送出的縮放倍率」到達終值。
      const wrapper = await mountViewer({ gerberText: GERBER })
      const vm = wrapper.vm as unknown as { zoomIn: () => void; zoomOut: () => void; resetView: () => void }
      const lastZoom = () => (wrapper.emitted('zoom-change')?.at(-1)?.[0] as { zoom: number } | undefined)?.zoom
      // 還要等 transition 真的結束（d3 把進行中的 transition 掛在節點的 __transition 上，結束後移除）：
      // 只看倍率「接近」終值時，重設動畫還差一點（例如 1.0003）就開始下一次放大，scaleBy 會從那裡乘 1.5 變成 1.5005
      const svgEl = wrapper.find('svg').element as SVGSVGElement & { __transition?: unknown }
      const settleAt = (zoom: number) =>
        vi.waitFor(
          () => {
            expect(svgEl.__transition).toBeUndefined()
            expect(lastZoom()).toBeCloseTo(zoom, 3)
          },
          { timeout: 3000, interval: 20 },
        )
      vm.zoomIn()
      await settleAt(1.5)
      vm.zoomOut()
      await settleAt(1.5 * 0.67)
      vm.resetView()
      await settleAt(1)
      vm.zoomIn()
      await settleAt(1.5)
      wrapper.find('svg').element.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
      await settleAt(1)
      wrapper.unmount()
    })

    it('容器尺寸改變時（防抖後）重畫，不重新載入', async () => {
      let onResize: (() => void) | null = null
      const observe = vi.fn()
      const disconnect = vi.fn()
      vi.stubGlobal('ResizeObserver', class {
        constructor(cb: () => void) { onResize = cb }
        observe = observe
        disconnect = disconnect
        unobserve() {}
      })
      const wrapper = mount(GerberViewer, { props: { gerberText: GERBER }, attachTo: document.body })
      await waitUntilLoaded(wrapper)
      expect(observe).toHaveBeenCalled()
      const before = wrapper.find('svg').attributes('width')
      VIEWPORT.width = 400
      vi.useFakeTimers()
      onResize!()
      onResize!() // 連續觸發只重畫一次
      vi.advanceTimersByTime(250)
      vi.useRealTimers()
      expect(wrapper.find('svg').attributes('width')).not.toBe(before)
      expect(wrapper.emitted('loaded')).toHaveLength(1)
      wrapper.unmount()
      expect(disconnect).toHaveBeenCalled()
      VIEWPORT.width = 800
      vi.unstubAllGlobals()
    })
  })

  describe('對外方法', () => {
    it('defineExpose 提供縮放與重載方法', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })
      const vm = wrapper.vm as unknown as Record<string, unknown>

      for (const method of ['zoomIn', 'zoomOut', 'resetView', 'reload', 'toggleLayer']) {
        expect(typeof vm[method]).toBe('function')
      }
      wrapper.unmount()
    })

    it('reload 會重新跑一次載入流程', async () => {
      const wrapper = await mountViewer({ gerberText: GERBER })
      expect(wrapper.emitted('loaded')).toHaveLength(1)

      ;(wrapper.vm as unknown as { reload: () => void }).reload()
      await waitUntilLoaded(wrapper)

      expect(wrapper.emitted('loaded')).toHaveLength(2)
      wrapper.unmount()
    })
  })

  describe('錯誤狀態', () => {
    it('錯誤時顯示重試按鈕，按下會重新載入', async () => {
      const wrapper = await mountViewer()
      expect(wrapper.text()).toContain('重試')

      const retry = wrapper.findAll('button').find((b) => b.text() === '重試')!
      await retry.trigger('click')
      await waitUntilLoaded(wrapper)

      // 仍然沒有來源，所以再錯一次
      expect(wrapper.emitted('error')).toHaveLength(2)
      wrapper.unmount()
    })
  })
})
