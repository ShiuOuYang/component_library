<template>
  <li class="relative flex gap-3" :class="props.last ? '' : 'pb-5'" :aria-current="props.item.current ? 'step' : undefined">
    <!-- 連接線：最後一個節點不畫；通往「進行中」節點的那一段畫虛線 -->
    <span
      v-if="!props.last"
      class="absolute top-2.5 -bottom-2.5 w-px"
      :class="props.dashed ? 'border-l border-dashed border-stroke-default' : 'bg-stroke-default'"
      :style="{ left: `${DOT_SIZE / 2 - 0.5}px` }"
      aria-hidden="true"
    ></span>

    <!-- 節點容器固定一行文字高（h-5 = text-sm 的行高），圓點才會對齊標題，而不是對齊整個項目的垂直中央 -->
    <span class="relative z-[1] flex h-5 flex-shrink-0 items-center justify-center" :style="{ width: `${DOT_SIZE}px` }" aria-hidden="true">
      <RowSlot :from="props.from" name="dot" :scope="{ item: props.item, index: props.index }">
        <span v-if="props.item.icon" class="inline-flex items-center justify-center rounded-full bg-surface-primary" :class="colorIn(TEXT)">
          <ChptIcon :size="DOT_SIZE" :fill="1" :weight="400" color="current">{{ props.item.icon }}</ChptIcon>
        </span>
        <span v-else-if="props.item.pending" class="inline-block h-3 w-3 rounded-full border-2 border-stroke-medium border-t-transparent animate-spin"></span>
        <span v-else class="inline-block h-3 w-3 rounded-full" :class="props.item.hollow ? ['border-2 bg-surface-primary', colorIn(BORDER)] : colorIn(DOT)"></span>
      </RowSlot>
    </span>

    <!-- 內容 -->
    <div class="min-w-0 flex-1">
      <div class="flex min-h-5 flex-wrap items-baseline gap-x-2">
        <span v-if="props.item.title" class="text-sm font-medium" :class="props.item.pending ? 'text-content-tertiary' : 'text-content-primary'">
          {{ props.item.title }}
        </span>
        <time v-if="props.item.time" class="text-xs tabular-nums text-content-tertiary" :datetime="props.item.datetime">{{ props.item.time }}</time>
      </div>
      <div v-if="props.item.content || props.from.slots.content" class="mt-0.5 text-sm text-content-secondary">
        <RowSlot :from="props.from" name="content" :scope="{ item: props.item, index: props.index }">{{ props.item.content }}</RowSlot>
      </div>
    </div>
  </li>
</template>

<script setup lang="ts">
/**
 * ChptTimeline 的一筆。
 *
 * ✅ 一筆一個元件：捲動時多畫幾筆，畫過的不用再比一次
 */
import ChptIcon from '../ChptIcon.vue'
import { RowSlot, type RowSlots } from '../../shared/useRowSlots'
import type { TimelineItem } from '../ChptTimeline.vue'

const props = defineProps<{
  item: TimelineItem
  /** 第幾筆 */
  index: number
  /** 最後一筆：下面沒有線 */
  last: boolean
  /** 下一筆還在進行中：線畫虛線 */
  dashed: boolean
  /** 外面給的插槽 */
  from: RowSlots
}>()

const DOT_SIZE = 16

type TimelineColor = NonNullable<TimelineItem['color']>
/** 完整 class 名稱的對照表（Tailwind 只認得完整字串，不能動態拼接） */
const DOT: Record<TimelineColor, string> = {
  primary: 'bg-accent-solid',
  success: 'bg-success-solid',
  warning: 'bg-warning-solid',
  danger: 'bg-danger-solid',
  info: 'bg-info-solid',
  neutral: 'bg-surface-muted',
}
const BORDER: Record<TimelineColor, string> = {
  primary: 'border-accent',
  success: 'border-success',
  warning: 'border-warning',
  danger: 'border-danger',
  info: 'border-info',
  neutral: 'border-stroke-medium',
}
const TEXT: Record<TimelineColor, string> = {
  primary: 'text-accent',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  info: 'text-info',
  neutral: 'text-content-tertiary',
}
const colorIn = (classes: Record<TimelineColor, string>) => classes[props.item.color ?? 'primary'] ?? classes.primary
</script>
