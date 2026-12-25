<template>
  <span
    ref="triggerEl"
    class="inline-flex"
    @mouseenter="handleEnter"
    @mouseleave="handleLeave"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <slot></slot>

    <Teleport to="body">
      <Transition
        enter-active-class="transition-opacity duration-150 ease-out"
        enter-from-class="opacity-0"
        enter-to-class="opacity-100"
        leave-active-class="transition-opacity duration-100 ease-in"
        leave-from-class="opacity-100"
        leave-to-class="opacity-0"
      >
        <div
          v-if="visible"
          :id="tooltipId"
          ref="tooltipEl"
          role="tooltip"
          class="fixed z-tooltip"
          :style="{ left: left + 'px', top: top + 'px' }"
          :class="themeClass"
          @mouseenter="cancelHide"
          @mouseleave="handleLeave"
        >
          <!-- 箭頭指示器（純視覺） -->
          <div
            v-if="props.showArrow"
            aria-hidden="true"
            class="absolute w-3 h-3 rotate-45"
            :class="arrowClass"
          ></div>

          <div class="relative z-10 px-3 py-2 text-xs rounded-lg shadow-xl border break-words"
               :class="[themeClass, maxWidthClass]">
            <slot name="content" :content="props.content">{{ props.content }}</slot>
          </div>
        </div>
      </Transition>
    </Teleport>
  </span>
</template>

<script setup lang="ts">
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick, useId } from 'vue'
import { isImeKey } from '../shared/typing'
import { useVisibleArea, visibleArea } from '../shared/visibleArea'

/**
 * ChptTooltip（CHPT 主題）- 通用提示框
 *
 * 整合原 CommonTooltip，提供直覺的 content 觸發：
 * - 透過 slot 包裝觸發元素（hover / focus）即顯示
 * - content prop + #content 插槽自訂內容
 * - placement 定位 + showArrow 箭頭 + theme 主題
 */

type TooltipPlacement = 'top' | 'bottom' | 'left' | 'right'
type TooltipTheme = 'dark' | 'light' | 'info' | 'warning' | 'error'

interface ChptTooltipProps {
  /** 提示內容 */
  content?: string
  /** 位置 */
  placement?: TooltipPlacement
  /** 主題 */
  theme?: TooltipTheme
  /** 顯示箭頭 */
  showArrow?: boolean
  /** 最大寬度（Tailwind max-w class） */
  maxWidth?: string
  /** 是否禁用 */
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptTooltipProps>(), {
  content: '',
  placement: 'top',
  theme: 'dark',
  showArrow: true,
  maxWidth: 'max-w-xs',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'show'): void
  (e: 'hide'): void
}>()

const triggerEl = ref<HTMLElement | null>(null)
const tooltipEl = ref<HTMLElement | null>(null)
const visible = ref(false)

/** tooltip 的 id，供觸發元素的 aria-describedby 指向 */
const tooltipId = `${useId()}-tooltip`
const left = ref(0)
const top = ref(0)
let hideTimer: ReturnType<typeof setTimeout> | null = null

/** 主題對應 class */
const themeClass = computed(() => {
  const map: Record<TooltipTheme, string> = {
    dark: 'bg-neutral-800/95 border-neutral-600/50 text-white',
    light: 'bg-white/95 border-neutral-200 text-neutral-800 shadow-lg',
    info: 'bg-info-800/95 border-info-600/50 text-info-50',
    warning: 'bg-warning-800/95 border-warning-600/50 text-warning-50',
    error: 'bg-danger-800/95 border-danger-600/50 text-danger-50',
  }
  return map[props.theme] ?? map.dark
})

/** 箭頭位置 class */
const arrowClass = computed(() => {
  const map: Record<TooltipPlacement, string> = {
    top: '-bottom-1.5 left-1/2 -translate-x-1/2',
    bottom: '-top-1.5 left-1/2 -translate-x-1/2',
    left: '-right-1.5 top-1/2 -translate-y-1/2',
    right: '-left-1.5 top-1/2 -translate-y-1/2',
  }
  return map[props.placement] ?? map.top
})

const maxWidthClass = computed(() => props.maxWidth)

/** 計算 tooltip 位置 */
function computePosition(): void {
  if (!triggerEl.value || !tooltipEl.value) return
  const trigger = triggerEl.value.getBoundingClientRect()
  const tooltip = tooltipEl.value.getBoundingClientRect()
  const gap = 8

  let l = 0
  let t = 0
  switch (props.placement) {
    case 'top':
      l = trigger.left + trigger.width / 2 - tooltip.width / 2
      t = trigger.top - tooltip.height - gap
      break
    case 'bottom':
      l = trigger.left + trigger.width / 2 - tooltip.width / 2
      t = trigger.bottom + gap
      break
    case 'left':
      l = trigger.left - tooltip.width - gap
      t = trigger.top + trigger.height / 2 - tooltip.height / 2
      break
    case 'right':
      l = trigger.right + gap
      t = trigger.top + trigger.height / 2 - tooltip.height / 2
      break
  }

  // 邊界限制
  const padding = 8
  const area = visibleArea()
  l = Math.max(padding, Math.min(l, window.innerWidth - tooltip.width - padding))
  t = Math.max(area.top + padding, Math.min(t, area.bottom - tooltip.height - padding))

  left.value = l
  top.value = t
}

/**
 * aria-describedby 要掛在「真正會拿到焦點的元素」上。
 * 原本掛在外層包裝的 <span>：它不可聚焦，螢幕閱讀器唸的是插槽裡按鈕自己的描述 —— 提示永遠不會被唸到。
 */
function describedTarget(): HTMLElement | null {
  const root = triggerEl.value
  if (!root) return null
  const focusable = root.querySelector<HTMLElement>('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])')
  return focusable ?? (root.firstElementChild as HTMLElement | null)
}

function linkDescription(on: boolean): void {
  const el = describedTarget()
  if (!el) return
  const ids = (el.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((x) => x && x !== tooltipId)
  if (on) ids.push(tooltipId)
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '))
  else el.removeAttribute('aria-describedby')
}

/** 游標從觸發元素移到提示本身時不要關（WCAG 1.4.13：提示內容要能被滑鼠停留） */
function cancelHide(): void {
  if (hideTimer) {
    clearTimeout(hideTimer)
    hideTimer = null
  }
}

/**
 * Esc 在任何地方都能關（WCAG 1.4.13：可關閉）——原本只有焦點在觸發元素裡才有效，滑鼠停留時關不掉。
 * 提示也算一層：對話框裡的提示顯示中，這次按鍵只收提示，對話框要再按一次才關。
 * 只標記「用掉了」、不擋傳遞：焦點所在的控制項仍會收到（展開的選單照常收起來）。
 */
function onGlobalKeydown(event: KeyboardEvent): void {
  if (event.key !== 'Escape' || !visible.value || isImeKey(event)) return
  event.preventDefault()
  cancelHide()
  visible.value = false
  linkDescription(false)
  emit('hide')
}

function show(): void {
  if (props.disabled) return
  cancelHide()
  if (!visible.value) {
    visible.value = true
    emit('show')
    // window 的 capture 階段：要比對話框的處理先執行
    window.addEventListener('keydown', onGlobalKeydown, true)
  }
  nextTick(() => {
    linkDescription(true)
    computePosition()
  })
}

function hide(): void {
  cancelHide()
  hideTimer = setTimeout(() => {
    hideTimer = null
    visible.value = false
    linkDescription(false)
    window.removeEventListener('keydown', onGlobalKeydown, true)
    emit('hide')
  }, 100)
}

function handleEnter(): void {
  show()
}

function handleLeave(): void {
  hide()
}

function handleFocusIn(): void {
  show()
}

function handleFocusOut(): void {
  hide()
}

/** 視窗調整時重新定位 */
function handleResize(): void {
  if (visible.value) computePosition()
}

onMounted(() => window.addEventListener('resize', handleResize))
watch(useVisibleArea(), handleResize)
onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('keydown', onGlobalKeydown, true)
  if (hideTimer) clearTimeout(hideTimer)
})

watch(() => props.placement, () => {
  if (visible.value) nextTick(() => computePosition())
})
</script>

<style scoped>
.rotate-45 {
  border-left: inherit;
  border-bottom: inherit;
}
</style>
