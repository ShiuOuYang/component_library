<template>
  <component :is="tag" data-highlight :data-highlight-count="count"><template v-for="(part, i) in parts" :key="i"><mark v-if="part.match" :class="markClassOf(part.keyword)" :data-keyword="part.keyword">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></component>
</template>

<script setup lang="ts">
/**
 * ChptHighlight — 關鍵字標示
 *
 * 把文字裡的關鍵字包成 <mark>：搜尋結果、表格篩選、日誌、說明文件。
 * - 多個關鍵字（陣列，或字串加 splitWords 以空白拆開）；長的關鍵字優先
 * - 預設不分大小寫；wholeWord 只在英數字邊界生效，中文不受影響
 * - multicolor：每個關鍵字輪流用不同顏色
 *
 * 切段邏輯是純函式 splitHighlight，也可以直接拿去自己渲染。
 */
import { computed } from 'vue'
import { splitHighlight } from '../shared/highlight'

export type HighlightTone = 'warning' | 'accent' | 'success' | 'danger' | 'info' | 'bold'

defineOptions({ name: 'ChptHighlight' })

const props = withDefaults(
  defineProps<{
    /** 原文 */
    text?: string | number | null
    /** 關鍵字：字串或字串陣列 */
    query?: string | string[] | null
    /** 字串 query 以空白拆成多個關鍵字 */
    splitWords?: boolean
    /** 區分大小寫 */
    caseSensitive?: boolean
    /** 整字比對（只在英數字邊界生效） */
    wholeWord?: boolean
    /** 標示的顏色；bold 只加粗不上底色 */
    tone?: HighlightTone
    /** 每個關鍵字輪流用不同顏色（忽略 tone） */
    multicolor?: boolean
    /** 自訂 <mark> 的 class（取代 tone） */
    markClass?: string
    /** 外層元素 */
    tag?: string
  }>(),
  {
    text: '',
    query: '',
    splitWords: false,
    caseSensitive: false,
    wholeWord: false,
    tone: 'warning',
    multicolor: false,
    markClass: '',
    tag: 'span',
  },
)

const TONES: Record<HighlightTone, string> = {
  warning: 'rounded-sm bg-warning-subtle px-0.5 text-warning-on-subtle',
  accent: 'rounded-sm bg-accent-subtle px-0.5 text-accent-on-subtle',
  success: 'rounded-sm bg-success-subtle px-0.5 text-success-on-subtle',
  danger: 'rounded-sm bg-danger-subtle px-0.5 text-danger-on-subtle',
  info: 'rounded-sm bg-info-subtle px-0.5 text-info-on-subtle',
  bold: 'bg-transparent font-semibold text-current',
}
const CYCLE: HighlightTone[] = ['warning', 'info', 'success', 'accent', 'danger']

const parts = computed(() =>
  splitHighlight(props.text, props.query, { splitWords: props.splitWords, caseSensitive: props.caseSensitive, wholeWord: props.wholeWord }),
)
/** 標示了幾處 */
const count = computed(() => parts.value.filter((p) => p.match).length)

function markClassOf(keyword: number): string {
  if (props.markClass) return props.markClass
  if (props.multicolor) return TONES[CYCLE[keyword % CYCLE.length]]
  return TONES[props.tone] ?? TONES.warning
}

defineExpose({ count })
</script>
