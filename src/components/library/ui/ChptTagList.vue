<template>
  <div ref="root" role="group" :aria-label="groupLabel" class="relative flex min-w-0 items-center" data-tag-list :data-overflow="props.overflow">
    <ul class="flex min-w-0 items-center gap-1" :class="props.overflow === 'wrap' ? 'flex-wrap' : 'flex-nowrap'" role="list">
      <li
        v-for="(item, i) in visible"
        :key="keys[i]"
        class="flex"
        :class="shrinkOnly ? 'min-w-0' : 'shrink-0'"
        data-tag-item
      >
        <ChptTag
          :label="item.label"
          :color="item.color ?? props.color"
          :is-outline="item.outline ?? props.isOutline"
          :size="props.size"
          :icon="item.icon"
          :closable="props.closable"
          class="max-w-full"
          :title="shrinkOnly ? item.label : undefined"
          @close="emit('close', item, i)"
        >
          <span class="min-w-0 truncate">{{ item.label }}</span>
        </ChptTag>
      </li>
      <li v-if="hidden.length" class="flex shrink-0" data-tag-more>
        <ChptPopover placement="bottom-start" :aria-label="t.rest" width="16rem">
          <template #default="{ attrs }">
            <button
              type="button"
              v-bind="attrs"
              class="inline-flex items-center rounded-full bg-surface-tertiary font-medium text-content-secondary hover:bg-surface-secondary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
              :class="SIZE[props.size]"
            >
              +{{ hidden.length }}<span class="sr-only">{{ moreText }}</span>
            </button>
          </template>
          <template #content>
            <ul class="flex max-h-60 flex-wrap gap-1 overflow-y-auto" role="list" :aria-label="t.rest" :tabindex="hidden.length > 12 ? 0 : undefined" data-fill data-tag-rest>
              <li v-for="(item, j) in hidden" :key="keys[visible.length + j]" class="flex max-w-full">
                <ChptTag
                  :label="item.label"
                  :color="item.color ?? props.color"
                  :is-outline="item.outline ?? props.isOutline"
                  :size="props.size"
                  :icon="item.icon"
                  :closable="props.closable"
                  class="max-w-full"
                  @close="emit('close', item, visible.length + j)"
                >
                  <span class="min-w-0 break-all">{{ item.label }}</span>
                </ChptTag>
              </li>
            </ul>
          </template>
        </ChptPopover>
      </li>
    </ul>

    <!-- 量寬度用：與上面相同的標籤，看不見、不可操作，也不在無障礙樹上；外層 0×0 避免撐出捲軸 -->
    <div v-if="props.overflow === 'collapse'" class="pointer-events-none invisible absolute left-0 top-0 h-0 w-0 overflow-hidden" aria-hidden="true" inert>
      <div ref="measure" class="flex w-max items-center gap-1 whitespace-nowrap">
        <span v-for="(item, i) in normalized" :key="keys[i]" class="inline-flex" data-measure-item>
          <ChptTag :label="item.label" :size="props.size" :icon="item.icon" :closable="props.closable" :is-outline="item.outline ?? props.isOutline">{{ item.label }}</ChptTag>
        </span>
        <span class="inline-flex items-center rounded-full font-medium" :class="SIZE[props.size]" data-measure-more>+{{ normalized.length }}</span>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptTagList — 標籤清單（放不下時收成「+N」）
 *
 * 表格儲存格、卡片、清單列裡的一排標籤：寬度不夠時只顯示放得下的，最後一個是「+N」按鈕，點開看其餘標籤。
 * - overflow="collapse"（預設）：單行，依容器寬度自動計算（視窗縮放、內容變動時重算）
 * - overflow="wrap"：全部換行顯示；兩種模式都可以再用 max 限制最多幾個
 * - 外層 role="group" 帶名稱；「+N」按鈕的名稱是「+3 還有 3 個」，開啟非模態卡片，Esc 關閉並回到按鈕
 * - closable 時每個標籤有關閉鈕，送出 close(item, index)
 * - 容器要有寬度（區塊元素或給 width）；放在 inline 的容器裡會依內容撐開，永遠放得下
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ChptTag from './ChptTag.vue'
import ChptPopover from './ChptPopover.vue'
import { useLocale } from '../shared/config'
import type { ColorVariant, ComponentSize } from '../shared/types/ui.types'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowKeys } from '../shared/useRowKeys'

export interface TagListItem {
  /** 識別值（預設用 label） */
  key?: string | number
  label: string
  color?: ColorVariant | 'primary'
  /** 輪廓樣式（預設跟著 isOutline） */
  outline?: boolean
  icon?: string
}

defineOptions({ name: 'ChptTagList' })

const props = withDefaults(
  defineProps<{
    /** 標籤：字串或物件 */
    items?: (string | TagListItem)[]
    /** 最多顯示幾個標籤（不含「+N」）；0 為不限制 */
    max?: number
    /** collapse：單行、放不下收成 +N；wrap：換行全部顯示 */
    overflow?: 'collapse' | 'wrap'
    /** 群組名稱（例如「技能」）；預設語系「標籤」 */
    label?: string
    color?: ColorVariant | 'primary'
    isOutline?: boolean
    size?: ComponentSize
    /** 每個標籤顯示關閉鈕 */
    closable?: boolean
  }>(),
  { items: () => [], max: 0, overflow: 'collapse', label: '', color: 'primary', isOutline: false, size: 'sm', closable: false },
)

const emit = defineEmits<{
  /** 按下標籤的關閉鈕 */
  (e: 'close', item: TagListItem, index: number): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.tagList)
useKeepFocus()
const groupLabel = computed(() => props.label || t.value.label)

const normalized = computed<TagListItem[]>(() => props.items.map((it) => (typeof it === 'string' ? { label: it } : it)))
const keys = useRowKeys(() => normalized.value, (item) => item.key ?? item.label)

// ---- 放得下幾個 ----
const root = ref<HTMLElement | null>(null)
const measure = ref<HTMLElement | null>(null)
/** 依寬度算出來的數量（wrap 模式或還沒量時是全部） */
const fitCount = ref(Number.POSITIVE_INFINITY)
const GAP = 4

function recompute(): void {
  if (props.overflow !== 'collapse') {
    fitCount.value = Number.POSITIVE_INFINITY
    return
  }
  const box = root.value
  const m = measure.value
  if (!box || !m) return
  const available = box.clientWidth
  const widths = Array.from(m.querySelectorAll<HTMLElement>('[data-measure-item]')).map((el) => el.offsetWidth)
  const more = m.querySelector<HTMLElement>('[data-measure-more]')?.offsetWidth ?? 32
  const limit = maxLimit.value
  const candidates = widths.slice(0, limit)
  const total = candidates.reduce((a, b) => a + b, 0) + GAP * Math.max(0, candidates.length - 1)
  const needMore = candidates.length < widths.length
  if (total + (needMore ? GAP + more : 0) <= available) {
    fitCount.value = Number.POSITIVE_INFINITY
    return
  }
  // 留下「+N」的位置，從前面開始放
  const room = available - more - GAP
  let used = 0
  let n = 0
  for (const w of candidates) {
    if (used + w > room) break
    used += w + GAP
    n++
  }
  // 至少放一個（太窄時那一個會截斷並加 title）
  fitCount.value = Math.max(1, n)
}

const maxLimit = computed(() => {
  const max = Math.floor(props.max || 0)
  return max > 0 ? max : Number.POSITIVE_INFINITY
})
const visibleCount = computed(() => Math.min(normalized.value.length, maxLimit.value, fitCount.value))
const visible = computed(() => normalized.value.slice(0, visibleCount.value))
const hidden = computed(() => normalized.value.slice(visibleCount.value))
/** 寬度只夠放一個、而且不是全部時：那一個可以縮小截斷 */
const shrinkOnly = computed(() => props.overflow === 'collapse' && visibleCount.value === 1 && hidden.value.length > 0)
/** 「+3」後面補「還有 3 個」；前面的空白讓輔助科技念成兩段（模板裡的開頭空白會被編譯器去掉） */
const moreText = computed(() => ` ${t.value.more(hidden.value.length)}`)

const SIZE: Record<ComponentSize, string> = {
  xs: 'text-[10px] px-1.5 py-0.5',
  sm: 'text-xs px-2 py-1',
  md: 'text-sm px-2.5 py-1',
  lg: 'text-base px-3 py-1.5',
  xl: 'text-lg px-3.5 py-2',
}

// ---- 量測時機 ----
let ro: ResizeObserver | null = null
onMounted(() => {
  recompute()
  if (typeof ResizeObserver !== 'undefined') {
    ro = new ResizeObserver(() => recompute())
    if (root.value) ro.observe(root.value)
    if (measure.value) ro.observe(measure.value)
  }
  // 字型（含圖示字型）載入後寬度會變
  void document.fonts?.ready?.then(() => recompute())
})
onBeforeUnmount(() => ro?.disconnect())
watch(
  () => [props.items, props.size, props.overflow, props.max, props.closable],
  () =>
    nextTick(() => {
      if (measure.value && ro) ro.observe(measure.value)
      recompute()
    }),
  { deep: true },
)

defineExpose({ recompute })
</script>
