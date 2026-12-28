<template>
  <Teleport :to="teleportTo">
    <Transition
      enter-active-class="transition-opacity duration-150"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="props.open && images.length"
        ref="panel"
        v-top-layer
        v-tap-guard
        role="dialog"
        aria-modal="true"
        :aria-label="dialogLabel"
        tabindex="-1"
        class="fixed inset-0 z-modal flex flex-col bg-black/85 focus:outline-none"
        @keydown="onKeydown"
        @wheel.prevent="onWheel"
      >
        <!-- 工具列 -->
        <div class="relative z-10 flex items-center justify-between gap-2 p-3 text-white">
          <span class="min-w-0 truncate text-sm" aria-live="polite">
            <span v-if="images.length > 1" class="mr-3 tabular-nums">{{ at + 1 }} / {{ images.length }}</span>{{ currentAlt }}
          </span>
          <div class="flex items-center gap-1">
            <button
              v-for="tool in tools"
              :key="tool.label"
              type="button"
              :aria-label="tool.label"
              :title="`${tool.label}（${tool.key}）`"
              v-disabled="tool.disabled"
              class="inline-flex h-control-md min-w-control-md items-center justify-center rounded-md text-white/90 hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40 aria-disabled:opacity-40 disabled:hover:bg-transparent aria-disabled:hover:bg-transparent"
              @click="tool.action"
            >
              <ChptIcon :size="22" color="current">{{ tool.icon }}</ChptIcon>
            </button>
            <span class="mx-1 h-6 w-px bg-white/25" aria-hidden="true"></span>
            <button
              ref="closeButton"
              type="button"
              :aria-label="t.common.close"
              :title="t.imageViewer.closeHint"
              class="inline-flex h-control-md min-w-control-md items-center justify-center rounded-md text-white/90 hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              @click="close"
            >
              <ChptIcon :size="24" color="current">close</ChptIcon>
            </button>
          </div>
        </div>

        <!-- 圖片 -->
        <div
          ref="area"
          class="relative flex min-h-0 flex-1 touch-none items-center justify-center overflow-hidden"
          :class="scale > 1 ? (gestures.pressed.value ? 'cursor-grabbing' : 'cursor-grab') : ''"
          @pointerdown="onPointerDown"
          @pointermove="gestures.move"
          @pointerup="gestures.up"
          @pointercancel="gestures.cancel"
          @dblclick="gestures.dblclick"
          @click="onAreaClick"
        >
          <img
            ref="picture"
            :key="keys[at]"
            :src="current.src"
            :alt="currentAlt"
            draggable="false"
            class="max-h-full max-w-full select-none object-contain transition-transform duration-150"
            :class="gestures.dragging.value ? '!transition-none' : ''"
            :style="{ transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale}) rotate(${rotation}deg)` }"
          />

          <button
            v-if="images.length > 1"
            type="button"
            :aria-label="t.common.prev"
            class="absolute left-3 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            @click="go(-1)"
            @dblclick.stop
          >
            <ChptIcon :size="28" color="current">chevron_left</ChptIcon>
          </button>
          <button
            v-if="images.length > 1"
            type="button"
            :aria-label="t.common.next"
            class="absolute right-3 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-black"
            @click="go(1)"
            @dblclick.stop
          >
            <ChptIcon :size="28" color="current">chevron_right</ChptIcon>
          </button>
        </div>

        <!-- 縮圖列 -->
        <div v-if="images.length > 1 && props.thumbnails" ref="strip" class="overflow-x-auto p-3" role="group" :aria-label="t.imageViewer.thumbnails">
          <!-- 用 mx-auto 置中：justify-center 在張數多到放不下時，最前面幾張會跑到左邊捲不到的地方 -->
          <div class="mx-auto flex w-max gap-2">
            <button
              v-for="(img, i) in images"
              :key="keys[i]"
              type="button"
              :aria-label="t.imageViewer.item(i + 1, img.alt ?? '')"
              :aria-current="i === at ? 'true' : undefined"
              class="size-14 shrink-0 overflow-hidden rounded-md ring-2 transition focus:outline-none focus-visible:ring-white"
              :class="i === at ? 'ring-white' : 'ring-transparent opacity-60 hover:opacity-100'"
              @click="show(i)"
            >
              <img :src="img.src" alt="" class="size-full object-cover" />
            </button>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { vTapGuard } from '../shared/tapGuard'
import { isTouch } from '../shared/touchDrag'
import { useOverlay } from '../shared/useOverlay'
import { useLocale } from '../shared/config'
import { useViewGestures, type Spot } from '../shared/viewGestures'
import { isShortcut } from '../shared/typing'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'
import { useRowKeys } from '../shared/useRowKeys'

/**
 * ChptImageViewer（CHPT 主題） - 全螢幕圖片檢視
 *
 * ChptImage 點開預覽用的就是它；也可以單獨用來看一組圖（檢驗照片、AOI 瑕疵圖）：
 * ```vue
 * <ChptImageViewer v-model:open="open" v-model:index="i" :images="photos" />
 * ```
 *
 * 操作：
 *   - ← → 上 / 下一張，+ / − 或滾輪縮放（對著游標的位置），0 重設，R 旋轉，Esc 關閉
 *   - 點兩下放大那個位置、再點兩下還原；放大後可以拖曳移動（不會整張拖出畫面）
 *   - 手指：兩指縮放、左右滑換上 / 下一張
 *   - 點圖片外的空白處關閉
 * 無障礙：模態 dialog（焦點困在裡面、背景不捲動、關閉後焦點回到原本的元素），
 * 目前第幾張與說明文字以 live region 報讀。
 *
 * 正在看的時候圖片更新了（現場又拍了幾張、刪掉幾張），還是看同一張，放大與旋轉也留著；
 * 換了位置的送出 update:index。
 */

export interface ViewerImage {
  src: string
  alt?: string
}

interface ChptImageViewerProps {
  open?: boolean
  images: (string | ViewerImage)[]
  /** v-model:index：目前第幾張 */
  index?: number
  /** 到最後一張再往後時回到第一張 */
  loop?: boolean
  thumbnails?: boolean
  minScale?: number
  maxScale?: number
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptImageViewerProps>(), {
  open: false,
  index: 0,
  loop: true,
  thumbnails: true,
  minScale: 0.25,
  maxScale: 8,
})

const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'update:index', value: number): void
  (e: 'close'): void
}>()

const teleportTo = useOverlayTarget()
const panel = useTemplateRef<HTMLElement>('panel')
const closeButton = useTemplateRef<HTMLButtonElement>('closeButton')
const area = useTemplateRef<HTMLElement>('area')
const picture = useTemplateRef<HTMLImageElement>('picture')
const strip = useTemplateRef<HTMLElement>('strip')

const images = computed<ViewerImage[]>(() => props.images.map((img) => (typeof img === 'string' ? { src: img } : img)))
const keys = useRowKeys(() => images.value.map((img) => img.src))
const index = ref(props.index)
/** 看得到的是第幾張：給的超過張數時是最後一張 */
const at = computed(() => Math.min(index.value, images.value.length - 1))
watch([() => props.index, keys], ([given, now], [was, before]) => {
  if (given !== was) {
    index.value = given
    return
  }
  // 正在看的時候圖片更新了：前面多了、少了幾張，還是看同一張
  const seen = Math.min(index.value, before.length - 1)
  if (!props.open || !now.length || seen < 0) return
  const same = now.indexOf(before[seen])
  if (same < 0) reset() // 這一張被拿掉了：接著看遞補上來的
  const next = same < 0 ? Math.min(seen, now.length - 1) : same
  if (next === index.value) return
  index.value = next
  emit('update:index', next)
})
const current = computed(() => images.value[at.value] ?? { src: '' })
const currentAlt = computed(() => current.value.alt ?? '')
const dialogLabel = computed(() => (currentAlt.value ? t.value.imageViewer.labelWithAlt(currentAlt.value) : t.value.imageViewer.label))

// ---- 縮放 / 旋轉 / 平移 ----

const scale = ref(1)
const rotation = ref(0)
const offset = reactive({ x: 0, y: 0 })

function reset(): void {
  scale.value = 1
  rotation.value = 0
  offset.x = 0
  offset.y = 0
}

/** 圖片的邊緣最多離開畫面邊緣這麼多（px）：左右的按鈕會蓋住邊緣，要能挪出來看 */
const SPARE = 64

/** 移到這裡（圖片中心離畫面中心多遠）；不會整張拖出畫面 */
function place(x: number, y: number): void {
  const img = picture.value
  const box = area.value
  const lying = rotation.value % 180 !== 0
  const limit = (size = 0, room = 0) => (room ? Math.max(0, (size * scale.value - room) / 2 + SPARE) : Infinity)
  const maxX = limit(lying ? img?.offsetHeight : img?.offsetWidth, box?.clientWidth)
  const maxY = limit(lying ? img?.offsetWidth : img?.offsetHeight, box?.clientHeight)
  offset.x = Math.min(maxX, Math.max(-maxX, x))
  offset.y = Math.min(maxY, Math.max(-maxY, y))
}

/** 縮放到 next 倍，at（離畫面中心多遠）底下的東西留在原地；不給時以畫面中心縮放 */
function zoomTo(next: number, at: Spot = { x: 0, y: 0 }): void {
  const before = scale.value
  scale.value = Math.min(props.maxScale, Math.max(props.minScale, next))
  if (scale.value <= 1) {
    offset.x = 0
    offset.y = 0
    return
  }
  const f = scale.value / before
  place(at.x - (at.x - offset.x) * f, at.y - (at.y - offset.y) * f)
}
function zoom(factor: number, at?: Spot): void {
  zoomTo(+(scale.value * factor).toFixed(3), at)
}
/** 從圖片區左上角算的位置 → 離中心多遠 */
function fromCenter({ x, y }: Spot): Spot {
  return { x: x - (area.value?.clientWidth ?? 0) / 2, y: y - (area.value?.clientHeight ?? 0) / 2 }
}

function rotate(): void {
  rotation.value = (rotation.value + 90) % 360
  // 躺著跟直著的邊界不一樣
  place(offset.x, offset.y)
}

function onWheel(event: WheelEvent): void {
  const box = area.value?.getBoundingClientRect()
  zoom(event.deltaY < 0 ? 1.15 : 1 / 1.15, fromCenter({ x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) }))
}

// ---- 拖曳、兩指縮放、點兩下、左右滑換張 ----

/** 沒放大時手指左右滑了多少：超過一段就換張 */
let swipe = 0
const SWIPE = 48

const gestures = useViewGestures({
  // 全螢幕的檢視後面沒有要捲的東西
  scrolls: () => false,
  save: () => {
    swipe = 0
    return { scale: scale.value, x: offset.x, y: offset.y }
  },
  restore: (v) => {
    scale.value = v.scale
    offset.x = v.x
    offset.y = v.y
  },
  drag: (dx, dy, _at, event) => {
    if (scale.value > 1) place(offset.x + dx, offset.y + dy)
    else if (isTouch(event) && images.value.length > 1) {
      swipe += dx
      // 前後沒有了：拉得動一點點，看得出到底了
      offset.x = canGo(swipe < 0 ? 1 : -1) ? swipe : swipe / 4
    }
  },
  pinch: (factor, at, dx, dy) => {
    swipe = 0
    // 先以手指原本的中間點縮放，再跟著手指移動
    zoomTo(scale.value * factor, fromCenter({ x: at.x - dx, y: at.y - dy }))
    if (scale.value > 1) place(offset.x + dx, offset.y + dy)
  },
  end: () => {
    if (!swipe) return
    const dir = swipe < 0 ? 1 : -1
    offset.x = 0
    if (Math.abs(swipe) > SWIPE && canGo(dir)) go(dir)
  },
  double: (at) => (scale.value > 1 ? zoomTo(1) : zoomTo(Math.min(props.maxScale, 2.5), fromCenter(at))),
})
function onPointerDown(event: PointerEvent): void {
  if (!(event.target as HTMLElement).closest('button')) gestures.down(event)
}
function onAreaClick(event: MouseEvent): void {
  // 點圖片外的空白處關閉；從空白處開始拖的，放開時不要關掉
  if (!gestures.consumeClick() && event.target === event.currentTarget) close()
}

// ---- 切換 ----

function show(i: number): void {
  const n = images.value.length
  if (!n) return
  const next = props.loop ? (i + n) % n : Math.min(n - 1, Math.max(0, i))
  if (next === index.value) return
  index.value = next
  reset()
  emit('update:index', next)
}

function go(dir: 1 | -1): void {
  show(at.value + dir)
}
function canGo(dir: 1 | -1): boolean {
  return props.loop || !!images.value[at.value + dir]
}

// 縮圖很多時，現在這張的縮圖要看得到
watch(
  at,
  (i) => {
    const row = strip.value
    const thumb = row?.firstElementChild?.children[i] as HTMLElement | undefined
    if (row && thumb) row.scrollTo?.({ left: thumb.offsetLeft - (row.clientWidth - thumb.offsetWidth) / 2, behavior: 'smooth' })
  },
  { flush: 'post' }
)

function close(): void {
  emit('update:open', false)
  emit('close')
}

const tools = computed(() => [
  { label: t.value.imageViewer.zoomOut, icon: 'zoom_out', key: '−', action: () => zoom(1 / 1.25), disabled: scale.value <= props.minScale },
  { label: t.value.imageViewer.zoomIn, icon: 'zoom_in', key: '+', action: () => zoom(1.25), disabled: scale.value >= props.maxScale },
  { label: t.value.imageViewer.reset, icon: 'fit_screen', key: '0', action: reset, disabled: false },
  { label: t.value.imageViewer.rotate, icon: 'rotate_right', key: 'R', action: rotate, disabled: false },
])

function onKeydown(event: KeyboardEvent): void {
  // 焦點在按鈕上時，Enter / Space 留給按鈕
  if (isShortcut(event)) return
  switch (event.key) {
    case 'ArrowLeft':
      event.preventDefault()
      go(-1)
      break
    case 'ArrowRight':
      event.preventDefault()
      go(1)
      break
    case '+':
    case '=':
      event.preventDefault()
      zoom(1.25)
      break
    case '-':
    case '_':
      event.preventDefault()
      zoom(1 / 1.25)
      break
    case '0':
      event.preventDefault()
      reset()
      break
    case 'r':
    case 'R':
      event.preventDefault()
      rotate()
      break
  }
}

// 每次打開都從原始大小開始
watch(
  () => props.open,
  (open) => {
    if (open) {
      index.value = props.index
      reset()
    }
  }
)

useOverlay(() => props.open && images.value.length > 0, panel, {
  onEscape: close,
  initialFocus: () => closeButton.value,
})

defineExpose({ zoomIn: () => zoom(1.25), zoomOut: () => zoom(1 / 1.25), reset, rotate, next: () => go(1), prev: () => go(-1) })
</script>
