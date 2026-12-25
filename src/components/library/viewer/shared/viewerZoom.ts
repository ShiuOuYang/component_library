/**
 * 檢視器（Gerber、PCB）的縮放與平移
 *
 * 滑鼠照 d3.zoom：滾輪縮放、按著拖動。手指不給 d3 管 —— 它會攔下所有觸控，頁面往下滑到檢視器就卡住；
 * 改用 useViewGestures：還沒放大時上下滑留給頁面，兩指縮放、點兩下放大。
 *
 * 換圖層顏色、容器變大變小、資料更新都要整張重畫；重畫之後留在原本看的地方。
 */
import { computed, ref, type ComputedRef, type Ref } from 'vue'
import * as d3 from 'd3'
import { isTouch } from '../../shared/touchDrag'
import { useViewGestures, type Spot, type ViewGestures } from '../../shared/viewGestures'
import type { Bounds, FitTransform } from './viewportFit'

type SvgSelection = d3.Selection<SVGSVGElement, unknown, null, undefined>
type GroupSelection = d3.Selection<SVGGElement, unknown, null, undefined>

/** 點兩下放大到幾倍 */
const CLOSER = 2.5
/** 方向鍵：往哪邊看（畫面往反方向移） */
const LOOK: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

export interface ViewerZoomOptions {
  /** 縮放倍率的範圍 */
  range: () => [number, number]
  change: (zoom: number) => void
}

export interface ViewerFrame {
  width: number
  height: number
  bounds: Bounds
  fit: FitTransform
  /** 哪一塊板子：跟上次不同就顯示整張，相同就留在原本看的地方 */
  board: string
}

export interface ViewerZoom {
  zoom: Ref<number>
  /** 綁在 svg 的 style 上：還沒放大、沒移動過時，手指上下滑是捲動頁面 */
  touchAction: ComputedRef<'none' | 'pan-y'>
  /** 綁在 svg 上的手指手勢 */
  touch: Pick<ViewGestures, 'down' | 'move' | 'up' | 'cancel' | 'dblclick'>
  /** 綁在 svg 的 keydown 上：＋－ 縮放、0 看整張，放大後方向鍵移動（Shift 一次移多一點） */
  key: (event: KeyboardEvent) => void
  /** 重畫之後呼叫：接到新畫的群組上 */
  attach: (svg: SvgSelection, group: GroupSelection, frame: ViewerFrame) => void
  detach: () => void
  zoomIn: () => void
  zoomOut: () => void
  reset: () => void
}

export function useViewerZoom({ range, change }: ViewerZoomOptions): ViewerZoom {
  const zoom = ref(1)
  const moved = ref(false)
  let svg: SvgSelection | null = null
  let behavior: d3.ZoomBehavior<SVGSVGElement, unknown> | null = null
  let last: ViewerFrame | null = null
  /** 最近按下的是手指：瀏覽器之後補送的滑鼠事件不是滑鼠，d3 收到會把剛開始的動畫中斷 */
  let finger = false

  const now = () => (svg ? d3.zoomTransform(svg.node()!) : d3.zoomIdentity)
  const clamp = (k: number) => Math.min(Math.max(k, range()[0]), range()[1])
  const go = (view: d3.ZoomTransform) => {
    if (svg && behavior) svg.call(behavior.transform, view)
  }
  const glide = (ms: number) => svg!.transition().duration(ms)

  function mark({ k, x, y }: d3.ZoomTransform): void {
    zoom.value = k
    moved.value = k !== 1 || x !== 0 || y !== 0
  }

  /** 容器大小、圖的範圍變了：畫面中間還是板子上的同一個位置，看起來一樣大 */
  function carry(view: d3.ZoomTransform, from: ViewerFrame, to: ViewerFrame): d3.ZoomTransform {
    const ratio = to.fit.scale / from.fit.scale
    const k = clamp(view.k / ratio)
    const [px, py] = view.invert([from.width / 2, from.height / 2])
    // 從左緣往右、從上緣往下多遠（像素）；上緣是 y1 + geoHeight（Y 軸向上）
    const left = (from.bounds.x1 - to.bounds.x1) * to.fit.scale
    const top = (to.bounds.y1 + to.fit.geoHeight - from.bounds.y1 - from.fit.geoHeight) * to.fit.scale
    const x = to.fit.offsetX + left + (px - from.fit.offsetX) * ratio
    const y = to.fit.offsetY + top + (py - from.fit.offsetY) * ratio
    return d3.zoomIdentity.translate(to.width / 2 - x * k, to.height / 2 - y * k).scale(k)
  }

  function attach(next: SvgSelection, group: GroupSelection, frame: ViewerFrame): void {
    const same = last?.board === frame.board && moved.value
    const view = same ? carry(now(), last!, frame) : d3.zoomIdentity
    const before = zoom.value
    last = frame
    svg = next.interrupt()
    behavior = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent(range())
      .touchable(false)
      .filter((event: MouseEvent) => event.type === 'wheel' || (!finger && !event.ctrlKey && !event.button))
      .on('zoom', ({ transform }: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
        group.attr('transform', transform.toString())
        mark(transform)
        change(transform.k)
      })
    svg.property('__zoom', view).call(behavior).on('dblclick.zoom', null)
    group.attr('transform', view.toString())
    mark(view)
    if (view.k !== before) change(view.k)
  }

  function reset(): void {
    if (svg && behavior) glide(500).call(behavior.transform, d3.zoomIdentity)
  }
  function by(factor: number): void {
    if (svg && behavior) glide(300).call(behavior.scaleBy, factor)
  }

  const gestures = useViewGestures<d3.ZoomTransform>({
    scrolls: () => !moved.value,
    save: () => {
      svg?.interrupt()
      return now()
    },
    restore: go,
    drag: (dx, dy) => {
      const { k, x, y } = now()
      go(d3.zoomIdentity.translate(x + dx, y + dy).scale(k))
    },
    pinch: (factor, at, dx, dy) => {
      const view = now()
      const k = clamp(view.k * factor)
      const [x, y] = view.invert([at.x - dx, at.y - dy])
      go(d3.zoomIdentity.translate(at.x - x * k, at.y - y * k).scale(k))
    },
    // 看整張時放大點的地方，已經放大就回到整張
    double: ({ x, y }: Spot) => {
      if (moved.value) reset()
      else if (svg && behavior) glide(300).call(behavior.scaleTo, clamp(CLOSER), [x, y])
    },
  })
  function down(event: PointerEvent): void {
    finger = isTouch(event)
    if (finger) gestures.down(event)
  }
  function key(event: KeyboardEvent): void {
    // Ctrl + ＋－0 是瀏覽器自己的縮放
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const look = LOOK[event.key]
    if (event.key === '+' || event.key === '=') by(1.5)
    else if (event.key === '-' || event.key === '_') by(0.67)
    else if (event.key === '0') reset()
    // 看整張的時候沒有東西可以移，方向鍵留給頁面捲動
    else if (look && moved.value && svg) {
      const step = event.shiftKey ? 200 : 50
      svg.interrupt()
      const { k, x, y } = now()
      go(d3.zoomIdentity.translate(x - look[0] * step, y - look[1] * step).scale(k))
    } else return
    event.preventDefault()
  }

  return {
    zoom,
    touchAction: computed(() => (moved.value ? 'none' : 'pan-y')),
    touch: { ...gestures, down },
    key,
    attach,
    detach: () => svg?.interrupt().on('.zoom', null),
    zoomIn: () => by(1.5),
    zoomOut: () => by(0.67),
    reset,
  }
}
