<template>
  <section
    :aria-label="props.label || t.label"
    class="flex min-w-0 items-center gap-2 rounded-md border px-2 py-1"
    :class="toneClass"
    data-chpt-marquee
  >
    <ChptIcon :size="18" color="current" class="shrink-0" aria-hidden="true">{{ props.icon }}</ChptIcon>

    <div
      ref="viewport"
      class="relative -my-1 min-w-0 flex-1 overflow-hidden py-1"
      @pointerenter="hovered = true"
      @pointerleave="hovered = false"
      @focusin="focused = true"
      @focusout="focused = false"
    >
      <div
        class="chpt-marquee__track flex"
        :class="animate ? 'is-animated w-max' : ''"
        :style="animate ? { animationDuration: `${duration}s`, animationPlayState: running ? 'running' : 'paused' } : undefined"
      >
        <!-- 真正的清單：螢幕閱讀器照順序讀；不捲動時可換行 -->
        <ul ref="list" class="flex shrink-0 items-center gap-x-8 gap-y-1" :class="animate ? 'pr-8' : 'flex-wrap'">
          <li v-for="(item, i) in normalized" :key="item.key" class="flex items-center gap-1.5 whitespace-nowrap text-sm">
            <span v-if="item.level" class="h-2 w-2 shrink-0 rounded-full" :class="DOT[item.level]" aria-hidden="true"></span>
            <a
              v-if="item.href"
              :href="item.href"
              class="text-content-primary underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus rounded pointer-coarse:py-0.5"
              @click="emit('item-click', props.items[i], i)"
            >{{ item.text }}</a>
            <span v-else class="text-content-primary">{{ item.text }}</span>
          </li>
        </ul>
        <!-- 無縫循環用的第二份：只給眼睛看 -->
        <ul v-if="animate" class="flex shrink-0 items-center gap-x-8 pr-8" aria-hidden="true" data-marquee-clone>
          <li v-for="item in normalized" :key="`clone-${item.key}`" class="flex items-center gap-1.5 whitespace-nowrap text-sm">
            <span v-if="item.level" class="h-2 w-2 shrink-0 rounded-full" :class="DOT[item.level]"></span>
            <span class="text-content-primary">{{ item.text }}</span>
          </li>
        </ul>
      </div>
    </div>

    <!-- 會動超過 5 秒的內容要能停下來（WCAG 2.2.2）：固定名稱 + aria-pressed -->
    <button
      v-if="animate"
      type="button"
      :aria-label="t.pause"
      :aria-pressed="paused"
      class="inline-flex h-control-xs min-w-control-xs shrink-0 items-center justify-center rounded text-content-secondary hover:text-content-primary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
      data-marquee-toggle
      @click="paused = !paused"
    >
      <ChptIcon :size="16" color="current" aria-hidden="true">{{ paused ? 'play_arrow' : 'pause' }}</ChptIcon>
    </button>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch, nextTick } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptMarquee（CHPT 主題） - 公告跑馬燈
 *
 * 產線看板、系統頂端的公告列：內容超出寬度時橫向循環捲動，放得下時就靜靜擺著。
 *
 *   - 滑鼠移入、鍵盤聚焦到連結時暫停；另有暫停鈕（aria-pressed）可以一直停著
 *   - prefers-reduced-motion：不捲動，改成可換行的靜態清單
 *   - 清單是 <ul>，螢幕閱讀器照順序讀；循環用的複本 aria-hidden，不會重複念
 *   - 不是 live region：公告持續在動，不該一直打斷使用者
 *
 * 每則公告可以有 level（info / warning / danger，前面的色點）與 href（連結）。
 */

export type MarqueeLevel = 'info' | 'warning' | 'danger'
export interface MarqueeItem {
  /** 唯一鍵（沒給時用位置） */
  id?: string | number
  text: string
  level?: MarqueeLevel
  href?: string
}

interface ChptMarqueeProps {
  /** 公告：字串或 { text, level?, href? } */
  items?: (string | MarqueeItem)[]
  /** 捲動速度（px / 秒） */
  speed?: number
  /** 區塊名稱（預設取語系「公告」） */
  label?: string
  /** 左側圖示（Material Symbols） */
  icon?: string
  /** 整條的色調 */
  tone?: 'neutral' | 'info' | 'warning' | 'danger'
}

const props = withDefaults(defineProps<ChptMarqueeProps>(), {
  items: () => [],
  speed: 60,
  label: '',
  icon: 'campaign',
  tone: 'neutral',
})

const emit = defineEmits<{
  /** 點了公告連結 */
  (e: 'item-click', item: string | MarqueeItem, index: number): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.marquee)
useKeepFocus()

const DOT: Record<MarqueeLevel, string> = {
  info: 'bg-info-solid',
  warning: 'bg-warning-solid',
  danger: 'bg-danger-solid',
}
const toneClass = computed(
  () =>
    ({
      neutral: 'border-stroke-light bg-surface-secondary text-content-secondary',
      info: 'border-info bg-info-subtle text-info-on-subtle',
      warning: 'border-warning bg-warning-subtle text-warning-on-subtle',
      danger: 'border-danger bg-danger-subtle text-danger-on-subtle',
    })[props.tone],
)

const normalized = computed(() =>
  props.items.map((item, i) => {
    const o = typeof item === 'string' ? { text: item } : item
    return { key: o.id ?? i, text: o.text, level: o.level, href: o.href }
  }),
)

// ---- 要不要捲動 ----
const viewport = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)
const overflow = ref(false)
const listWidth = ref(0)
const reducedMotion = ref(false)

function measure(): void {
  const vp = viewport.value
  const ul = list.value
  if (!vp || !ul) return
  // 量的是「一份」清單的寬度；捲動中有 pr-8 的間隔，算進循環距離
  listWidth.value = ul.scrollWidth
  overflow.value = ul.scrollWidth > vp.clientWidth + 1
}

const animate = computed(() => overflow.value && !reducedMotion.value && normalized.value.length > 0)
const duration = computed(() => Math.max(4, listWidth.value / Math.max(1, props.speed)))

const hovered = ref(false)
const focused = ref(false)
const paused = ref(false)
const running = computed(() => !paused.value && !hovered.value && !focused.value)

let ro: ResizeObserver | null = null
let mql: MediaQueryList | null = null
const onMotionChange = () => {
  reducedMotion.value = !!mql?.matches
}

onMounted(() => {
  if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
    // 某些環境（測試、舊瀏覽器的 polyfill）matchMedia 會回傳 undefined
    mql = window.matchMedia('(prefers-reduced-motion: reduce)') ?? null
    onMotionChange()
    mql?.addEventListener?.('change', onMotionChange)
  }
  measure()
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => measure())
    if (viewport.value) ro.observe(viewport.value)
    if (list.value) ro.observe(list.value)
  }
})
onBeforeUnmount(() => {
  ro?.disconnect()
  mql?.removeEventListener?.('change', onMotionChange)
})
// 公告改變時重新量（ResizeObserver 也會觸發，這裡確保沒有 ResizeObserver 的環境也正確）
watch(normalized, () => nextTick(measure))

defineExpose({ measure })
</script>

<style scoped>
@keyframes chpt-marquee {
  from {
    transform: translateX(0);
  }
  to {
    transform: translateX(-50%);
  }
}
.chpt-marquee__track.is-animated {
  animation-name: chpt-marquee;
  animation-timing-function: linear;
  animation-iteration-count: infinite;
}
/* 保險：就算還沒量到使用者設定，也不要動 */
@media (prefers-reduced-motion: reduce) {
  .chpt-marquee__track.is-animated {
    animation: none;
  }
}
</style>
