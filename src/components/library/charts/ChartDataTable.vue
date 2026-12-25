<template>
  <div class="chpt-chart-data-table flex flex-col" data-chart-table>
    <!-- 可以捲動的區域要能用鍵盤捲，所以本身可聚焦 -->
    <div
      v-scroll-region.hint.pin
      v-uncover-focus
      class="chart-scroller min-h-0 flex-1 overflow-auto rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
      role="region"
      tabindex="0"
      :aria-label="props.label"
    >
      <table class="w-full border-separate border-spacing-0 text-xs tabular-nums">
        <thead>
          <tr>
            <th
              v-for="c in props.columns"
              :key="c.key"
              scope="col"
              class="sticky top-0 z-[2] whitespace-nowrap border-b border-stroke-default bg-surface-primary px-2 py-1 font-medium text-content-secondary first:z-[3] first:pl-0 last:pr-0"
              :class="c.numeric ? 'text-right' : 'text-left'"
              :aria-sort="ariaSort(c.key)"
            >
              <button
                type="button"
                class="rounded-sm py-0.5 hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
                :class="props.sort?.key === c.key ? 'text-content-primary' : ''"
                :title="t.chartFrame.sortBy(c.title)"
                :data-sort-col="c.key"
                @click="emit('sort', c)"
              >
                {{ c.title }}<span v-if="props.sort?.key === c.key" aria-hidden="true">{{ props.sort.dir === 'asc' ? ' ▲' : ' ▼' }}</span>
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in shown" :key="i" class="group text-content-primary hover:bg-surface-secondary">
            <component
              :is="j === 0 && !c.numeric ? 'th' : 'td'"
              v-for="(c, j) in props.columns"
              :key="c.key"
              :scope="j === 0 && !c.numeric ? 'row' : undefined"
              class="border-b border-stroke-light px-2 py-1 font-normal first:pl-0 last:pr-0 group-hover:first:bg-surface-secondary"
              :class="[c.numeric ? 'text-right' : 'text-left', { 'whitespace-nowrap': c.numeric || isShort(c.text(row)) }]"
            >{{ c.text(row) }}</component>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="props.rows.length > ROW_CAP" class="pt-1 text-xs text-content-secondary" data-row-cap>
      {{ t.chartFrame.rowCap(ROW_CAP.toLocaleString(t.code), props.rows.length.toLocaleString(t.code)) }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useLocale } from '../shared/config'
import { vScrollRegion } from '../shared/scrollRegion'
import { textWidth } from '../shared/textClip'
import type { DataRow, DataTableColumn, DataTableSort } from './utils/dataTable'
import { useKeepFocus } from './composables/useKeepFocus'
import { vUncoverFocus } from '../shared/uncoverFocus'

/**
 * 圖表外框的資料表檢視（ChptChartFrame 內部使用，沒有匯出）
 *
 * 一般的表格請用 ChptTable；這裡只做「看圖上的數字」要的：表頭固定、點標題排序
 */
const props = defineProps<{
  /** 已經排好的資料 */
  rows: readonly DataRow[]
  columns: readonly DataTableColumn[]
  sort: DataTableSort | null
  label: string
}>()
const emit = defineEmits<{ (e: 'sort', column: DataTableColumn): void }>()

/** 一次畫幾千列會卡；要全部資料就下載 CSV */
const ROW_CAP = 500

const t = useLocale()
useKeepFocus()
const shown = computed(() => props.rows.slice(0, ROW_CAP))

/** 短的字（十來個中文字、含秒的日期時間）不折行：放不下時左右捲就好，折行反而每一列高低不齊 */
const isShort = (text: string): boolean => textWidth(text) <= 136

function ariaSort(key: string): 'ascending' | 'descending' | undefined {
  if (props.sort?.key !== key) return undefined
  return props.sort.dir === 'asc' ? 'ascending' : 'descending'
}
</script>
