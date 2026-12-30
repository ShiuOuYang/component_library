<template>
  <ol ref="list" class="relative">
    <template v-for="{ key, gap, row: entry, index } in shown.items" :key="key">
      <li v-if="gap" v-bind="gap"></li>
      <TimelineRow
        v-else
        :item="entry.item"
        :index="index"
        :last="index === entries.length - 1"
        :dashed="!!entries[index + 1]?.item.pending"
        :from="rowSlots()"
        :data-window-row="shown.long ? index : undefined"
        :aria-setsize="shown.long ? entries.length : undefined"
        :aria-posinset="shown.long ? index + 1 : undefined"
      />
    </template>
  </ol>
</template>

<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import TimelineRow from './timeline/TimelineRow.vue'
import { useRowKeys } from '../shared/useRowKeys'
import { useRowSlots } from '../shared/useRowSlots'
import { useRowWindow } from '../shared/useRowWindow'

/**
 * ChptTimeline（CHPT 主題） - 時間軸
 *
 * 用途：依時間排列的事件 —— 工單流程紀錄、設備異常歷程、審核軌跡。
 * 與 ChptSteps 的分工：Steps 是「接下來要做的步驟」（有目前位置），
 * Timeline 是「已經發生的事」（可以一直往下長）。
 *
 * 語意上是有序清單 <ol>；時間用 <time>，可帶機器可讀的 datetime。
 * 上百筆時捲到附近才畫，不用另外設定。
 */

type TimelineColor = 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export interface TimelineItem {
  key?: string | number
  title?: string
  content?: string
  /** 顯示用的時間文字 */
  time?: string
  /** 機器可讀的時間（ISO 8601），給 <time datetime> */
  datetime?: string
  /** 節點顏色 */
  color?: TimelineColor
  /** 空心節點 */
  hollow?: boolean
  /** 以 Material Symbols 圖示取代圓點 */
  icon?: string
  /** 進行中（旋轉的節點、虛線、淡色標題） */
  pending?: boolean
  /** 目前所在的節點（aria-current） */
  current?: boolean
}

interface ChptTimelineProps {
  items: TimelineItem[]
  /** 反轉順序（最新的在最上面） */
  reverse?: boolean
}

const props = withDefaults(defineProps<ChptTimelineProps>(), {
  reverse: false,
})

const slots = defineSlots<{
  /** 節點 */
  dot?: (scope: { item: TimelineItem; index: number }) => unknown
  /** 內容 */
  content?: (scope: { item: TimelineItem; index: number }) => unknown
}>()

const ordered = computed(() => (props.reverse ? [...props.items].reverse() : props.items))
const keys = useRowKeys(() => ordered.value, (item) => item.key)
const entries = computed(() => ordered.value.map((item, i) => ({ item, key: keys.value[i] })))

const rowSlots = useRowSlots()
const list = useTemplateRef<HTMLElement>('list')
// ✅ 上百筆時捲到附近才畫。用插槽放自己的內容的，畫過的就留著：裡面可能有打到一半的字、展開的說明
const shown = useRowWindow({
  rows: () => entries.value,
  keyOf: (entry) => entry.key,
  box: () => list.value,
  estimate: ({ item }) => (item.content || slots.content ? 62 : 40),
  stay: () => !!(slots.content || slots.dot),
})
</script>
