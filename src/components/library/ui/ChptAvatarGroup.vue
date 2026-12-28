<template>
  <div role="group" :aria-label="groupLabel" class="inline-flex items-center" data-avatar-group>
    <ul class="flex items-center" role="list">
      <li
        v-for="(item, i) in visible"
        :key="keys[i]"
        class="relative flex rounded-full ring-2 ring-surface-primary"
        :class="[i > 0 ? overlapClass : '', props.shape === 'square' ? 'rounded-md' : 'rounded-full']"
        :style="{ zIndex: visible.length - i }"
        data-avatar-item
      >
        <ChptTooltip :content="item.name || item.alt || ''" :disabled="!(item.name || item.alt)">
          <ChptAvatar :src="item.src" :alt="item.alt" :name="item.name" :variant="item.variant ?? 'neutral'" :size="props.size" :shape="props.shape" :class="textClass" />
        </ChptTooltip>
      </li>
      <li v-if="hidden.length" class="relative flex" :class="visible.length ? overlapClass : ''" data-avatar-more>
        <ChptPopover placement="bottom-start" :aria-label="t.rest" :padded="false" width="15rem">
          <template #default="{ attrs }">
            <button
              type="button"
              v-bind="attrs"
              class="touch-target-lg inline-flex items-center justify-center bg-surface-tertiary font-medium text-content-secondary ring-2 ring-surface-primary hover:bg-surface-secondary focus-visible:outline-none focus-visible:ring-accent"
              :class="[sizeClass, props.shape === 'square' ? 'rounded-md' : 'rounded-full']"
            >
              +{{ hidden.length }}<span class="sr-only">{{ moreText }}</span>
            </button>
          </template>
          <template #content>
            <ul class="max-h-64 overflow-y-auto py-1" role="list" :aria-label="t.rest" :tabindex="hidden.length > 6 ? 0 : undefined" data-fill data-avatar-rest>
              <li v-for="(item, i) in hidden" :key="keys[i + visible.length]" class="flex items-center gap-2 px-3 py-1.5 text-sm text-content-primary">
                <ChptAvatar :src="item.src" :alt="item.alt" :name="item.name" :variant="item.variant ?? 'neutral'" size="xs" :shape="props.shape" aria-hidden="true" />
                <span class="min-w-0 truncate" data-avatar-name>{{ item.name || item.alt }}</span>
              </li>
            </ul>
          </template>
        </ChptPopover>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptAvatarGroup — 頭像群組
 *
 * 負責人、簽核人、線上成員：頭像疊在一起，超過 max 時最後放「+N」，點開列出其餘的人。
 * - 外層 role="group" + 名稱（label，預設「成員」）；每個頭像是 role="img" 並以姓名命名
 * - 滑過頭像顯示姓名提示
 * - 「+N」是按鈕（名稱「+3 還有 3 人」，以畫面上的文字開頭），開啟非模態卡片；Esc 關閉並回到按鈕
 */
import { computed } from 'vue'
import ChptAvatar from './ChptAvatar.vue'
import ChptPopover from './ChptPopover.vue'
import ChptTooltip from './ChptTooltip.vue'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowKeys } from '../shared/useRowKeys'

export interface AvatarGroupItem {
  /** 識別值（預設用 name） */
  key?: string | number
  /** 姓名：沒圖片時取縮寫，也是頭像的名稱與提示 */
  name?: string
  /** 圖片 */
  src?: string
  /** 圖片替代文字（沒給時用 name） */
  alt?: string
  /** 文字頭像配色 */
  variant?: 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'
}

defineOptions({ name: 'ChptAvatarGroup' })

const props = withDefaults(
  defineProps<{
    /** 成員 */
    items?: AvatarGroupItem[]
    /** 最多顯示幾個頭像（含「+N」）；0 或不設為全部顯示 */
    max?: number
    /** 群組名稱（例如「負責人」）；預設語系「成員」 */
    label?: string
    /** 尺寸 */
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
    /** 形狀 */
    shape?: 'circle' | 'square'
    /** 頭像重疊程度：tight 疊得多、normal 一般、none 不重疊 */
    spacing?: 'tight' | 'normal' | 'none'
  }>(),
  { items: () => [], max: 5, label: '', size: 'md', shape: 'circle', spacing: 'normal' },
)

const i18n = useLocale()
const t = computed(() => i18n.value.avatarGroup)
useKeepFocus()
const groupLabel = computed(() => props.label || t.value.label)

/** 超過 max 時，「+N」佔掉一格 */
const visibleCount = computed(() => {
  const n = props.items.length
  const max = Math.floor(props.max || 0)
  if (max <= 0 || n <= max) return n
  return Math.max(1, max - 1)
})
const visible = computed(() => props.items.slice(0, visibleCount.value))
const hidden = computed(() => props.items.slice(visibleCount.value))
/** 「+3」後面補「還有 3 人」；前面的空白讓輔助科技念成兩段（模板裡的開頭空白會被編譯器去掉） */
const moreText = computed(() => ` ${t.value.more(hidden.value.length)}`)

const keys = useRowKeys(() => props.items, (item) => item.key ?? (item.name || undefined))

const SIZE: Record<string, string> = {
  xs: 'h-6 w-6 text-[10px]',
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-base',
  xl: 'h-20 w-20 text-lg',
}
const sizeClass = computed(() => SIZE[props.size] ?? SIZE.md)
/** 疊起來後每個頭像露出的寬度變小：縮寫字縮一級（與「+N」相同），兩個中文字才不會被前一個頭像蓋到 */
const TEXT: Record<string, string> = { xs: '!text-[10px]', sm: '!text-xs', md: '!text-sm', lg: '!text-base', xl: '!text-lg' }
const textClass = computed(() => TEXT[props.size] ?? TEXT.md)

const OVERLAP: Record<string, Record<string, string>> = {
  tight: { xs: '-ml-2', sm: '-ml-2.5', md: '-ml-3', lg: '-ml-5', xl: '-ml-7' },
  normal: { xs: '-ml-1', sm: '-ml-1.5', md: '-ml-2', lg: '-ml-3', xl: '-ml-4' },
  none: { xs: 'ml-1', sm: 'ml-1', md: 'ml-1.5', lg: 'ml-2', xl: 'ml-2' },
}
const overlapClass = computed(() => OVERLAP[props.spacing]?.[props.size] ?? OVERLAP.normal.md)
</script>
