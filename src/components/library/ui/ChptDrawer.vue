<template>
  <Teleport :to="teleportTo">
    <!--
      外層在面板滑出動畫結束後才移除（rendered），遮罩與面板各自有進出場動畫。
      ⚠️ 原本把位移 class 放在 enter-active-class：整段動畫期間面板都停在畫面外，結束時才瞬間跳進來；
         離場時外層的 v-if 直接拿掉整塊，面板的滑出動畫根本沒機會跑。
    -->
    <!-- 滑出動畫期間不擋住背後的點擊 -->
    <div v-if="rendered" v-top-layer v-tap-guard v-above-keyboard class="fixed inset-0 z-50" :class="isOpen ? '' : 'pointer-events-none'">
      <!-- 遮罩 -->
      <Transition
        appear
        enter-active-class="transition-opacity duration-200"
        enter-from-class="opacity-0"
        leave-active-class="transition-opacity duration-200"
        leave-to-class="opacity-0"
      >
        <div
          v-if="isOpen"
          class="fixed inset-0"
          aria-hidden="true"
          :style="{ backgroundColor: `rgba(0,0,0,${props.backdropOpacity})` }"
          @click="handleBackdrop"
        />
      </Transition>

      <!-- 抽屜 -->
      <Transition
        appear
        enter-active-class="transition-transform duration-300 ease-out motion-reduce:transition-none"
        :enter-from-class="offscreenClass"
        leave-active-class="transition-transform duration-200 ease-in motion-reduce:transition-none"
        :leave-to-class="offscreenClass"
        @after-leave="rendered = false"
      >
        <div
          v-if="isOpen"
          ref="panel"
            role="dialog"
            aria-modal="true"
            :aria-label="props.title ? undefined : (props.ariaLabel ?? t.drawer.label)"
            :aria-labelledby="props.title ? titleId : undefined"
            tabindex="-1"
            class="absolute bg-surface-primary text-content-primary shadow-2xl flex flex-col max-w-full max-h-full focus:outline-none"
            :class="[panelClasses]"
            :style="panelStyle"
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

            <div class="flex-1 overflow-y-auto px-5 py-4" data-overlay-body>
              <slot />
            </div>

            <div v-if="$slots.footer" class="px-5 py-3 border-t border-stroke-light bg-surface-secondary" data-overlay-body>
              <slot name="footer" />
            </div>
          </div>
        </Transition>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, useId, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vTapGuard } from '../shared/tapGuard'
import { useOverlay } from '../shared/useOverlay'
import { useLocale } from '../shared/config'
import { vAboveKeyboard } from '../shared/visibleArea'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptDrawer（CHPT 主題） - 抽屜 / 側滑面板
 *
 * 特性：
 * - v-model 控制開關
 * - 四個方向滑出、可設定尺寸
 * - Teleport 掛載到 body
 * - 完整 Props / Emits 型別定義
 * - 無障礙：role="dialog"、焦點陷阱與歸還、背景捲動鎖、Escape 關閉
 *   （原本這三件事一件都沒有，鍵盤使用者打開後 Tab 會直接跑到背後的頁面）
 * - 開啟時聚焦內容裡第一個可操作的元素（標題列的關閉鈕排最後）；內容裡可用 autofocus 指定
 * - size 超過視窗時以視窗為上限（手機上不會被切掉）；偏好減少動態時不做滑動動畫
 */

type DrawerPlacement = 'left' | 'right' | 'top' | 'bottom'

interface ChptDrawerProps {
  /** v-model 值 */
  modelValue?: boolean
  /** 標題 */
  title?: string
  /** 滑出方向 */
  placement?: DrawerPlacement
  /** 尺寸（水平放寬度，垂直放高度，px/百分比） */
  size?: number | string
  /** 是否顯示關閉按鈕 */
  closable?: boolean
  /** 點擊遮罩是否關閉 */
  maskClosable?: boolean
  /** 遮罩透明度 */
  backdropOpacity?: number
  /** 無標題時的無障礙名稱（role="dialog" 一定要有可及名稱） */
  ariaLabel?: string
  /** 按 Escape 是否關閉 */
  closeOnEscape?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptDrawerProps>(), {
  modelValue: false,
  title: '',
  placement: 'right',
  size: 360,
  closable: true,
  maskClosable: true,
  backdropOpacity: 0.4,
  ariaLabel: undefined,
  closeOnEscape: true,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'close'): void
}>()
/** 開著嗎；沒綁 v-model 時自己記著（用 ref 的 open()／close() 開關） */
const isOpen = useOwnValue<boolean>(() => props.modelValue, (v) => emit('update:modelValue', v))

/** 面板定位 class */
const panelClasses = computed(() => {
  const map: Record<DrawerPlacement, string> = {
    left: 'left-0 top-0 bottom-0 border-r border-stroke-light',
    right: 'right-0 top-0 bottom-0 border-l border-stroke-light',
    top: 'top-0 left-0 right-0 border-b border-stroke-light',
    bottom: 'bottom-0 left-0 right-0 border-t border-stroke-light',
  }
  return map[props.placement]
})

/** 面板尺寸 */
const panelStyle = computed(() => {
  const size =
    typeof props.size === 'number' ? `${props.size}px` : props.size
  if (props.placement === 'left' || props.placement === 'right') {
    return { width: size }
  }
  return { height: size }
})

/** 面板在畫面外的位置（進場起點 / 離場終點） */
const offscreenClass = computed(() => {
  const map: Record<DrawerPlacement, string> = {
    left: '-translate-x-full',
    right: 'translate-x-full',
    top: '-translate-y-full',
    bottom: 'translate-y-full',
  }
  return map[props.placement]
})

/** 外層是否還在 DOM：開啟時立刻放上，關閉時等面板滑出動畫結束才拿掉 */
const rendered = ref(isOpen.value)
watch(
  () => isOpen.value,
  (open) => {
    if (open) rendered.value = true
  }
)

function handleClose(): void {
  isOpen.value = false
  emit('close')
}

function handleBackdrop(): void {
  if (props.maskClosable) handleClose()
}

// ===== 無障礙 =====
/** 標題元素的 id，供 aria-labelledby 指向 */
const titleId = `${useId()}-title`
const teleportTo = useOverlayTarget()
const panelRef = useTemplateRef<HTMLElement>('panel')

// 放在 handleClose 之後：useOverlay 的 watch 是 immediate 的，提前呼叫會撞上 TDZ
useOverlay(() => isOpen.value, panelRef, {
  onEscape: () => handleClose(),
  closeOnEscape: () => props.closable && props.closeOnEscape,
})

defineExpose({
  /** 打開 */
  open: () => {
    isOpen.value = true
  },
  /** 關閉（與按關閉鈕相同，會送出 close） */
  close: handleClose,
})
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>
