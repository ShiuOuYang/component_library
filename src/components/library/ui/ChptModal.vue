<template>
  <Teleport :to="teleportTo">
    <!-- dialog 模式：簡潔置中確認框 -->
    <Transition
      v-if="mode === 'dialog'"
      enter-active-class="transition-opacity duration-200"
      enter-from-class="opacity-0"
      leave-active-class="transition-opacity duration-150"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        v-top-layer
        v-tap-guard
        v-above-keyboard
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
        :style="{ zIndex: dialogZIndex }"
      >
        <div
          class="fixed inset-0"
          aria-hidden="true"
          :style="{ backgroundColor: `rgba(0,0,0,${props.backdropOpacity})` }"
          @click="handleBackdrop"
        />

        <Transition
          appear
          enter-active-class="transition-all duration-200"
          enter-from-class="opacity-0 scale-95"
          enter-to-class="opacity-100 scale-100"
          leave-active-class="transition-all duration-150"
          leave-to-class="opacity-0 scale-95"
        >
          <div
            ref="dialogPanel"
            role="dialog"
            aria-modal="true"
            :aria-label="props.title ? undefined : (props.ariaLabel ?? t.modal.label)"
            :aria-labelledby="props.title ? titleId : undefined"
            tabindex="-1"
            class="relative bg-surface-primary text-content-primary rounded-xl shadow-2xl flex flex-col max-h-[min(85vh,100%)] max-w-full focus:outline-none"
            :style="dialogBoxStyle"
          >
            <div
              v-if="props.title"
              class="flex items-center justify-between px-5 py-4 border-b border-stroke-light"
            >
              <h3 :id="titleId" class="font-semibold text-content-primary">{{ props.title }}</h3>
              <button
                v-if="props.closable"
                type="button"
                class="flex items-center cursor-pointer text-content-tertiary hover:text-content-primary transition-colors touch-target-md"
                :aria-label="t.common.close"
                @click="handleClose"
              >
                <ChptIcon :size="20">close</ChptIcon>
              </button>
            </div>

            <div class="flex-1 overflow-y-auto px-5 py-4" :style="dialogBodyStyle" data-overlay-body>
              <slot />
            </div>

            <div v-if="$slots.footer" class="px-5 py-3 border-t border-stroke-light bg-surface-secondary rounded-b-xl" data-overlay-body>
              <slot name="footer" />
            </div>
          </div>
        </Transition>
      </div>
    </Transition>

    <!-- window 模式：完整多視窗，可拖曳/縮放/最大化/最小化到口袋 -->
    <Transition
      v-else
      enter-active-class="transition-opacity duration-300"
      enter-from-class="opacity-0"
      enter-to-class="opacity-100"
      leave-active-class="transition-opacity duration-300"
      leave-from-class="opacity-100"
      leave-to-class="opacity-0"
    >
      <div
        v-if="isOpen"
        v-show="!isMinimized"
        v-top-layer="!isMinimized && currentZIndex"
        v-tap-guard
        class="fixed inset-0"
        :class="{ 'pointer-events-none': props.backdropOpacity === 0 }"
        :style="{ zIndex: currentZIndex }"
      >
        <div
          class="absolute inset-0"
          aria-hidden="true"
          :class="{ 'pointer-events-none': props.backdropOpacity === 0 }"
          :style="{ backgroundColor: `rgba(0, 0, 0, ${props.backdropOpacity})` }"
          @click="handleBackdrop"
        />

        <div
          ref="modalRef"
          role="dialog"
          :aria-modal="props.backdropOpacity > 0 ? 'true' : 'false'"
          :aria-label="props.title ? undefined : (props.ariaLabel ?? t.modal.label)"
          :aria-labelledby="props.title ? titleId : undefined"
          tabindex="-1"
          class="relative flex flex-col bg-surface-primary text-content-primary overflow-hidden pointer-events-auto focus:outline-none"
          :class="[roundedClass, shadowClass, borderClass]"
          :style="windowStyle"
          @pointerdown="handleBringToFront"
          @focusin="liftWindow"
        >
          <div
            ref="headerRef"
            class="flex flex-none items-center justify-between px-4 py-3 bg-gradient-to-r border-b border-stroke-light cursor-move select-none"
            :class="[headerBgColor, canDrag ? 'touch-none' : '']"
            @pointerdown="startDrag"
          >
            <div class="flex items-center gap-2">
              <!-- 整條標題列都可以拖；這一顆讓只用鍵盤的人也移得動 -->
              <button
                v-show="props.draggable"
                v-disabled="!canDrag"
                type="button"
                class="-m-1 rounded p-1 text-content-tertiary transition-colors hover:text-content-primary"
                :class="canDrag ? 'cursor-move' : 'cursor-default'"
                :title="t.modal.drag"
                data-window-handle
                @keydown="onHandleKey($event, 'move')"
              >
                <svg class="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z"/>
                </svg>
              </button>
              <h3 :id="titleId" class="text-lg font-semibold" :class="headerTextColor">
                <slot name="title">{{ title }}</slot>
              </h3>
            </div>

            <div class="flex items-center gap-1">
              <button type="button"
                v-if="showMinimizeButton"
                @click="toggleMinimize"
                class="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-warning-subtle active:bg-warning-subtle-hover transition-all text-content-tertiary hover:text-warning"
                :title="isMinimized ? t.modal.restore : t.modal.minimize"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                  <path stroke-linecap="round" d="M5 12h14"/>
                </svg>
              </button>
              <button type="button"
                v-if="showMaximizeButton"
                @click="toggleMaximize"
                class="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-surface-tertiary/60 active:bg-surface-muted/60 transition-all text-content-tertiary hover:text-content-primary"
                :title="isMaximized ? t.modal.restore : t.modal.maximize"
              >
                <svg v-if="isMaximized" class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                  <rect x="3" y="3" width="7" height="7" rx="1"/>
                  <rect x="14" y="14" width="7" height="7" rx="1"/>
                </svg>
                <svg v-else class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                  <rect x="3" y="3" width="18" height="18" rx="2"/>
                </svg>
              </button>
              <button type="button"
                v-if="showCloseButton"
                @click="handleClose"
                class="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-danger-subtle active:bg-danger-subtle-hover transition-all text-content-tertiary hover:text-danger"
                :title="t.common.close"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" stroke-width="2.5">
                  <path stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/>
                </svg>
              </button>
            </div>
          </div>

          <div v-show="!isMinimized" class="relative flex min-h-0 flex-col overflow-auto">
            <div class="overflow-auto" :class="[contentPadding, crampedWindow ? 'flex-none' : 'min-h-0']" data-overlay-body>
              <slot></slot>
            </div>
            <!-- 右下角是拉大小的地方，手指用的比較大：按鈕離遠一點 -->
            <div
              v-if="hasFooterSlot"
              class="flex-none px-4 py-3 border-t border-stroke-light"
              data-overlay-body
              :class="[footerBgColor, props.resizable && !isMaximized ? 'pointer-coarse:pr-10' : '']"
            >
              <slot name="footer"></slot>
            </div>
          </div>

          <!-- 用鍵盤停在上面時往內移一點：視窗的圓角會切掉外框 -->
          <button
            v-if="props.resizable && !isMaximized && !isMinimized && mode === 'window'"
            type="button"
            class="absolute bottom-0 right-0 flex w-4 h-4 items-end justify-end rounded-sm touch-none cursor-se-resize opacity-60 hover:opacity-100 focus-visible:bottom-1.5 focus-visible:right-1.5 focus-visible:opacity-100 transition-opacity pointer-coarse:h-8 pointer-coarse:w-8"
            :title="t.modal.resize"
            data-window-handle
            @pointerdown="startResize"
            @keydown="onHandleKey($event, 'resize')"
          >
            <svg class="w-4 h-4 text-content-tertiary rotate-45" fill="currentColor" viewBox="0 0 20 20">
              <path d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"/>
            </svg>
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import {
  ref, computed, watch, onMounted, onUnmounted, useSlots, nextTick, type CSSProperties,
} from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useId, useTemplateRef } from 'vue'
import { useModalManager, generateModalId } from '../shared/useModalManager'
import { useOverlay } from '../shared/useOverlay'
import { useLocale } from '../shared/config'
import { vDisabled } from '../shared/disabled'
import { vTapGuard } from '../shared/tapGuard'
import { isTouch } from '../shared/touchDrag'
import { isCramped, revealField, useVisibleArea, vAboveKeyboard } from '../shared/visibleArea'
import { isShortcut } from '../shared/typing'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptModal（CHPT 主題） - 通用模態框 / 多視窗
 *
 * 整合 DraggableModal 的豐富功能，提供兩種佈局模式：
 *
 * mode="dialog"：簡潔置中確認框（可調整尺寸、遮罩點擊關閉）
 *  - 適合：表單、確認、訊息對話框
 *
 * mode="window"：完整多視窗工作面板
 *  - 支援拖曳移動、拖曳縮放、最大化/還原、最小化到口袋（ModalDock）
 *  - 多個 window 同時開啟時自動管理 z-index
 *
 * 外部控制：透過 template ref 呼叫 open/close/minimize/maximize/restore，
 * 或使用 useModalManager() 的 restoreAll()/closeAll()。
 * 需搭配 <ModalDock /> 顯示被最小化的 window。
 */

type ModalSize = 'sm' | 'md' | 'lg' | 'xl'
type ChptModalMode = 'dialog' | 'window'

interface ChptModalProps {
  /** v-model 值 */
  modelValue?: boolean
  /** 佈局模式：dialog 對話框 / window 多視窗 */
  mode?: ChptModalMode
  /**
   * 無標題時的無障礙名稱。
   * role="dialog" 一定要有可及名稱，否則螢幕閱讀器只會念「對話方塊」。
   */
  ariaLabel?: string
  /** 標題 */
  title?: string
  /** 視窗 ID（window 多實例時用） */
  id?: string
  /** 寬度（px/百分比） */
  width?: string | number
  /** 高度（px/百分比） */
  height?: string | number
  /** 預設尺寸（dialog 模式） */
  size?: ModalSize
  /** 是否全寬 */
  fullWidth?: boolean
  /** 是否顯示關閉按鈕 */
  closable?: boolean
  /** 點擊遮罩是否關閉 */
  maskClosable?: boolean
  /** 遮罩透明度（0~1） */
  backdropOpacity?: number
  /** 內容區高度上限 */
  bodyHeight?: number | string

  // ===== window 專屬 =====
  draggable?: boolean
  resizable?: boolean
  minimizable?: boolean
  maximizable?: boolean
  x?: number | null
  y?: number | null
  minWidth?: number
  minHeight?: number
  /**
   * window：最大寬度（px）。預設為視窗寬度減 40。
   * 自 DraggableModal 移植 —— 原本 ChptModal 把這個上限寫死在 constrainToViewport()。
   */
  maxWidth?: number
  /** window：最大高度（px）。預設為視窗高度減 40 */
  maxHeight?: number
  defaultMaximized?: boolean
  headerBgColor?: string
  headerTextColor?: string
  borderClass?: string
  roundedClass?: string
  shadowClass?: string
  contentPadding?: string
  footerBgColor?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptModalProps>(), {
  modelValue: false,
  mode: 'dialog',
  ariaLabel: undefined,
  title: '',
  id: undefined,
  width: undefined,
  height: undefined,
  size: 'md',
  fullWidth: false,
  closable: true,
  maskClosable: true,
  backdropOpacity: 0.5,
  bodyHeight: undefined,

  draggable: true,
  resizable: true,
  minimizable: true,
  maximizable: true,
  x: null,
  y: null,
  minWidth: 300,
  minHeight: 200,
  maxWidth: undefined,
  maxHeight: undefined,
  defaultMaximized: false,
  // 原本是固定色階的淺藍漸層：深色模式下標題（跟著主題變白）在淺藍底上幾乎看不見
  headerBgColor: 'from-accent-subtle to-surface-secondary',
  headerTextColor: 'text-content-primary',
  borderClass: 'border border-stroke-default',
  roundedClass: 'rounded-lg',
  shadowClass: 'shadow-2xl',
  contentPadding: 'p-4',
  footerBgColor: 'bg-surface-secondary',
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'open'): void
  (e: 'close'): void
  (e: 'minimize', value: boolean): void
  (e: 'maximize'): void
  (e: 'restore'): void
}>()
/** 開著嗎；沒綁 v-model 時自己記著（用 ref 的 open()／close() 開關） */
const isOpen = useOwnValue<boolean>(() => props.modelValue, (v) => emit('update:modelValue', v))

// ===== 共用 =====
const slots = useSlots()
const hasFooterSlot = computed(() => !!slots.footer)

// ===== dialog 尺寸 =====
const sizeWidthMap: Record<ModalSize, string> = {
  sm: '400px', md: '600px', lg: '800px', xl: '1000px',
}
const dialogBoxStyle = computed(() => {
  const width = props.fullWidth
    ? '100%'
    : props.width !== undefined
      ? typeof props.width === 'number' ? `${props.width}px` : props.width
      : sizeWidthMap[props.size]
  return { width }
})
const dialogBodyStyle = computed(() => {
  if (props.bodyHeight === undefined) return {}
  const height = typeof props.bodyHeight === 'number' ? `${props.bodyHeight}px` : props.bodyHeight
  return { maxHeight: height }
})
const dialogZIndex = computed(() => 50)

// ===== window: Modal 管理器 =====
const {
  registerMinimized, unregisterMinimized, getZIndex, bringToFront, registerZIndex, unregisterZIndex,
} = useModalManager()

const modalId = props.id ?? generateModalId()
const currentZIndex = computed(() => getZIndex(modalId))

// ===== 無障礙 =====
/** 標題元素的 id，供 aria-labelledby 指向 */
const titleId = `${useId()}-title`

const teleportTo = useOverlayTarget()
// dialog / window 兩種模式各有自己的面板容器，焦點陷阱要套在目前這個上
const dialogPanelRef = useTemplateRef<HTMLElement>('dialogPanel')
const windowPanelRef = useTemplateRef<HTMLElement>('modalRef')
const panelRef = computed(() =>
  props.mode === 'dialog' ? dialogPanelRef.value : windowPanelRef.value
)


// ===== window state =====
const isMinimized = ref(false)
const isMaximized = ref(props.defaultMaximized)

const modalX = ref(0)
const modalY = ref(0)
const modalWidth = ref(0)
const modalHeight = ref(0)

interface ModalState { x: number; y: number; width: number; height: number }
const beforeMaximize = ref<ModalState>({
  x: 0, y: 0,
  width: typeof props.width === 'number' ? props.width : 600,
  height: typeof props.height === 'number' ? props.height : 400,
})

// ===== window 控制項顯示 =====
const showMinimizeButton = computed(() => props.minimizable && props.mode === 'window')
const showMaximizeButton = computed(() => props.maximizable && props.mode === 'window')
const showCloseButton = computed(() => props.closable)

// ===== window 初始化 =====
function initializeModal(): void {
  modalWidth.value = typeof props.width === 'number'
    ? props.width
    : typeof props.width === 'string' ? parseInt(props.width, 10) : 600
  modalHeight.value = typeof props.height === 'number'
    ? props.height
    : typeof props.height === 'string' ? parseInt(props.height, 10) : 400

  if (props.x !== null && props.y !== null) {
    modalX.value = props.x
    modalY.value = props.y
  } else {
    moveToCenter()
  }

  if (props.defaultMaximized) {
    beforeMaximize.value = { x: modalX.value, y: modalY.value, width: modalWidth.value, height: modalHeight.value }
    isMaximized.value = true
  }
  constrainToViewport()
}

/** 大小在上下限之內 */
function constrainSize(): void {
  // 上限原本寫死為視窗尺寸減 40；改為可由 maxWidth / maxHeight 覆寫，
  // 未提供時維持原本的預設值。
  const limitWidth = props.maxWidth ?? window.innerWidth - 40
  const limitHeight = props.maxHeight ?? window.innerHeight - 40
  modalWidth.value = Math.max(props.minWidth, Math.min(modalWidth.value, limitWidth))
  modalHeight.value = Math.max(props.minHeight, Math.min(modalHeight.value, limitHeight))
}
/** 先定大小再定位置：用還沒縮小的大小去算，視窗會往左上跳 */
function constrainToViewport(): void {
  constrainSize()
  modalX.value = Math.max(0, Math.min(modalX.value, window.innerWidth - modalWidth.value))
  modalY.value = Math.max(0, Math.min(modalY.value, window.innerHeight - modalHeight.value))
}
function place(s: ModalState): void {
  modalX.value = s.x; modalY.value = s.y
  modalWidth.value = s.width; modalHeight.value = s.height
  constrainToViewport()
}
function moveToCenter(): void {
  constrainSize()
  modalX.value = (window.innerWidth - modalWidth.value) / 2
  modalY.value = (window.innerHeight - modalHeight.value) / 2
}

// ===== window：螢幕鍵盤 =====
const area = useVisibleArea()
/** 正在視窗裡打字：暫時移到鍵盤上面、縮短，鍵盤收起來就回到原位 */
const lifted = ref(false)
/** 在頁面上打字時，沒有遮罩的視窗不要跳過去擋住 */
function liftWindow(): void {
  lifted.value = area.value.keyboard && (lifted.value || props.backdropOpacity > 0 || !!windowPanelRef.value?.contains(document.activeElement))
}
watch(area, () => {
  liftWindow()
  if (lifted.value) nextTick(() => windowPanelRef.value && revealField(windowPanelRef.value))
})
/** 實際畫在哪裡、多高 */
const shown = computed(() => {
  if (!lifted.value) return { y: modalY.value, height: modalHeight.value }
  const { top, bottom } = area.value
  const height = Math.min(modalHeight.value, Math.max(bottom - top, 160))
  return { y: Math.max(top, Math.min(modalY.value, bottom - height)), height }
})

/** 只剩一小條（橫拿手機）：頁尾跟內容一起捲 */
const crampedWindow = computed(() => lifted.value && isCramped(area.value))

// ===== window 樣式 =====
const windowStyle = computed<CSSProperties>(() => {
  if (isMaximized.value) {
    /**
     * 用四邊撐滿，不寫 100vw / 100vh：
     * 手機的網址列露出來時 100vh 比看得到的高，最下面那一截永遠捲不到；100vw 含頁面的捲軸，視窗自己的捲軸會被蓋住
     */
    const { top, bottom } = area.value
    const tall = lifted.value ? { top: `${top}px`, height: `${bottom - top}px` } : { top: '0px', bottom: '0px', height: 'auto' }
    return { position: 'fixed', left: '0px', right: '0px', width: 'auto', ...tall, zIndex: currentZIndex.value }
  }
  // 一載入就開著的：第一次畫的時候還不知道多大。先藏起來、不裁切——焦點這時就移進去了，0 高的視窗會把內容捲掉一截
  if (!modalHeight.value) return { position: 'fixed', top: '0px', left: '0px', opacity: 0, zIndex: currentZIndex.value }
  if (isMinimized.value) {
    return { position: 'fixed', top: `${modalY.value}px`, left: `${modalX.value}px`, width: `${modalWidth.value}px`, height: 'auto', zIndex: currentZIndex.value }
  }
  return { position: 'fixed', top: `${shown.value.y}px`, left: `${modalX.value}px`, width: `${modalWidth.value}px`, height: `${shown.value.height}px`, zIndex: currentZIndex.value }
})

// ===== 拖標題列移動、拖右下角縮放（滑鼠、手指、觸控筆都可以） =====
const canDrag = computed(() => props.draggable && !isMaximized.value)
/** 拖曳中才有：移除監聽，把頁面的游標與文字選取還原 */
let stopPointer: (() => void) | null = null

function trackPointer(event: PointerEvent, cursor: string, next: (at: ModalState, dx: number, dy: number) => Partial<ModalState>): void {
  // 拖到一半又碰到第二根手指：不理它
  if (event.button !== 0 || (stopPointer && isTouch(event))) return
  event.preventDefault()
  stopPointer?.()
  const { pointerId, clientX, clientY } = event
  const from: ModalState = { x: modalX.value, y: modalY.value, width: modalWidth.value, height: modalHeight.value }
  // 螢幕鍵盤打開時畫在別的地方：從看到的位置開始拖
  const at: ModalState = { ...from, ...shown.value }
  const onMove = (e: PointerEvent) => {
    if (e.pointerId === pointerId) place({ ...from, ...next(at, e.clientX - clientX, e.clientY - clientY) })
  }
  const onEnd = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return
    // 被系統中斷（來電、切換程式的手勢）：回到拖之前的樣子
    if (e.type === 'pointercancel') place(from)
    stopPointer?.()
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onEnd)
  window.addEventListener('pointercancel', onEnd)
  document.body.style.userSelect = 'none'; document.body.style.cursor = cursor
  stopPointer = () => {
    stopPointer = null
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onEnd)
    window.removeEventListener('pointercancel', onEnd)
    document.body.style.userSelect = ''; document.body.style.cursor = ''
  }
}
function startDrag(event: PointerEvent): void {
  // 標題列上的按鈕、自己放在標題裡的輸入框照常操作
  if (!canDrag.value || (event.target as Element).closest('button:not([data-window-handle]), a, input, select, textarea, [contenteditable]')) return
  trackPointer(event, 'move', (at, dx, dy) => ({ x: at.x + dx, y: at.y + dy }))
}
function startResize(event: PointerEvent): void {
  if (!props.resizable) return
  trackPointer(event, 'se-resize', (at, dx, dy) => ({ y: at.y, width: at.width + dx, height: at.height + dy }))
}

// ===== 只用鍵盤：停在標題列的把手上移動，停在右下角縮放 =====
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }
function onHandleKey(event: KeyboardEvent, action: 'move' | 'resize'): void {
  const dir = ARROWS[event.key]
  if (!dir || isShortcut(event) || (action === 'move' && !canDrag.value)) return
  event.preventDefault()
  // 按住 Shift 一次移多一點
  const [dx, dy] = dir.map((d) => d * (event.shiftKey ? 100 : 20))
  const [x, y, width, height] = [modalX.value, modalY.value, modalWidth.value, modalHeight.value]
  place(action === 'move' ? { x: x + dx, y: y + dy, width, height } : { x, y, width: width + dx, height: height + dy })
}

// ===== 最小化 / 最大化 =====
function doMinimize(): void {
  if (props.mode !== 'window') return
  isMinimized.value = true
  registerMinimized({
    id: modalId,
    title: props.title,
    headerBgColor: props.headerBgColor,
    restore: doRestore,
    close: handleClose,
  })
  emit('minimize', true)
}
function doRestore(): void {
  isMinimized.value = false
  unregisterMinimized(modalId)
  emit('minimize', false)
}
function toggleMinimize(): void {
  if (props.mode !== 'window') return
  if (isMinimized.value) doRestore(); else doMinimize()
}
function toggleMaximize(): void {
  if (props.mode !== 'window') return
  if (!isMaximized.value) {
    beforeMaximize.value = { x: modalX.value, y: modalY.value, width: modalWidth.value, height: modalHeight.value }
    isMaximized.value = true
    emit('maximize')
  } else {
    place(beforeMaximize.value)
    isMaximized.value = false
    emit('restore')
  }
}

// ===== 關閉 / 遮罩 =====
function handleClose(): void {
  if (props.mode === 'window' && isMinimized.value) {
    isMinimized.value = false
    unregisterMinimized(modalId)
  }
  isOpen.value = false
  emit('close')
}
function handleBackdrop(): void {
  if (props.maskClosable) handleClose()
}

/**
 * 浮層無障礙行為：焦點陷阱、焦點歸還、背景捲動鎖、Escape 只關最上層。
 *
 * ⚠️ 必須放在 isMinimized 與 handleClose 宣告之後 —— useOverlay 內部的 watch
 *    是 immediate 的，會立刻求值傳進來的 getter，提前呼叫會撞上 const 的 TDZ。
 */
useOverlay(
  // window 模式最小化到口袋時不算開啟，否則焦點會被困在看不見的面板裡
  () => isOpen.value && !(props.mode === 'window' && isMinimized.value),
  panelRef,
  {
    onEscape: () => handleClose(),
    closeOnEscape: () => props.closable,
    lockScroll: props.mode === 'dialog',
    /**
     * window 模式：有遮罩（backdropOpacity > 0）時背景點不到、aria-modal 也是 true，焦點要困在視窗裡；
     * 遮罩為 0 時是非模態多視窗，不困住焦點。
     * 兩種都在開啟時把焦點移進視窗、關閉時還回去 —— 原本 window 模式完全不動焦點，
     * 鍵盤使用者打開視窗後焦點還停在觸發鈕上，要 Tab 過整頁才進得去。
     */
    trapFocus: props.mode === 'dialog' || props.backdropOpacity > 0,
    moveFocus: true,
  }
)
function handleBringToFront(): void {
  if (props.mode === 'window') bringToFront(modalId)
}

// ===== 鍵盤 / resize =====
/**
 * Escape 的處理已移交 useOverlay 的全域堆疊。
 *
 * 原本每個 Modal 實例各自綁 document 的 keydown，同時開三個視窗時
 * 按一次 Escape 會三個一起關；現在只有堆疊最上層會收到。
 */
function handleWindowResize(): void {
  if (props.mode === 'window' && isOpen.value) constrainToViewport()
}

// ===== watch modelValue =====
watch(() => isOpen.value, (newVal) => {
  if (!newVal) return
  if (props.mode === 'window') {
    // 畫之前就要定好大小：畫好的時候焦點已經移進去
    initializeModal()
    nextTick(() => { registerZIndex(modalId); bringToFront(modalId); emit('open') })
  } else {
    emit('open')
  }
})

watch(() => props.defaultMaximized, (newVal) => {
  if (props.mode !== 'window') return
  isMaximized.value = newVal
})

onMounted(() => {
  window.addEventListener('resize', handleWindowResize)
  if (isOpen.value && props.mode === 'window') {
    nextTick(() => { registerZIndex(modalId); bringToFront(modalId); initializeModal() })
  }
})

onUnmounted(() => {
  unregisterZIndex(modalId)
  if (isMinimized.value) unregisterMinimized(modalId)
  window.removeEventListener('resize', handleWindowResize)
  // ⚠️ 拖曳／縮放到一半被卸載（v-model 設成 false、路由切換）時，原本只移除監聽，
  //    body 的 cursor 與 user-select 留著 —— 整頁游標卡在「移動」、文字選不起來。
  stopPointer?.()
})

// ===== 外部控制 API =====
defineExpose({
  modalId,
  open: () => {
    isOpen.value = true
  },
  close: handleClose,
  minimize: doMinimize,
  maximize: () => { if (props.mode === 'window' && !isMaximized.value) toggleMaximize() },
  restore: () => {
    if (props.mode === 'window' && isMaximized.value) toggleMaximize()
    if (isMinimized.value) doRestore()
  },
  setPosition: (x: number, y: number) => { if (props.mode !== 'window') return; modalX.value = x; modalY.value = y; constrainToViewport() },
  setSize: (width: number, height: number) => { if (props.mode !== 'window') return; modalWidth.value = width; modalHeight.value = height; constrainToViewport() },
  center: () => { if (props.mode !== 'window') return; moveToCenter(); constrainToViewport() },
})
</script>

<style scoped>
.select-none { -webkit-user-select: none; -moz-user-select: none; -ms-user-select: none; user-select: none; }
.cursor-move { cursor: move !important; }
.cursor-se-resize { cursor: se-resize !important; }
.overflow-auto::-webkit-scrollbar { width: 6px; height: 6px; }
.overflow-auto::-webkit-scrollbar-track { background: rgb(var(--t-surface-tertiary)); border-radius: 3px; }
.overflow-auto::-webkit-scrollbar-thumb { background: rgb(var(--t-stroke-default)); border-radius: 3px; }
.overflow-auto::-webkit-scrollbar-thumb:hover { background: rgb(var(--t-stroke-medium)); }
</style>
