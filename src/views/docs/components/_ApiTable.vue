<template>
  <div class="mt-5">
    <h3 v-if="title" class="text-base font-semibold text-content-primary mb-2">{{ title }}</h3>
    <!-- 窄螢幕表格超出寬度時才可聚焦（v-scroll-region）：鍵盤使用者 Tab 進來後用方向鍵左右捲 -->
    <div
      ref="scroller"
      v-scroll-region="regionLabel"
      class="overflow-x-auto border border-stroke-light rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
      data-api-table
    >
      <table class="w-full text-sm">
        <thead class="bg-surface-tertiary">
          <tr>
            <th v-if="hasName" class="px-3 py-2 text-left font-semibold w-44">名稱</th>
            <th class="px-3 py-2 text-left font-semibold">{{ typeTitle }}</th>
            <th v-if="hasDefault" class="px-3 py-2 text-left font-semibold w-32">預設</th>
            <!-- 手機上寧可左右捲，也不要一行只剩兩個字 -->
            <th class="min-w-56 px-3 py-2 text-left font-semibold">說明</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-stroke-light">
          <tr v-for="(row, i) in rows" :key="i">
            <td v-if="hasName" class="px-3 py-2 font-mono text-xs align-top">{{ row.name }}</td>
            <td class="px-3 py-2 font-mono text-xs text-content-secondary align-top">{{ row.type || row.params || '—' }}</td>
            <td v-if="hasDefault" class="px-3 py-2 font-mono text-xs text-content-tertiary align-top">{{ row.def || '—' }}</td>
            <td class="px-3 py-2 text-content-primary align-top">{{ row.desc }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { vScrollRegion } from '@/components/library/shared/scrollRegion'

const props = defineProps({
  title: { type: String, default: '' },
  rows: { type: Array, default: () => [] },
  // 中間那一欄的標題；不是元件 API 的表格才需要改
  typeTitle: { type: String, default: '型別 / 參數' },
  // 這張表在說明哪個元件（空白分隔可列多個）；不是元件 API 的表格寫 '-'。
  // 不顯示在畫面上，給 scripts/check-doc-api.mjs 比對文件與元件實際的 props / events / slots / expose
  of: { type: String, default: '' },
})

const hasName = computed(() => props.rows.some((r) => r.name))
const hasDefault = computed(() => props.rows.some((r) => 'def' in r))

/**
 * 可捲動時的區域名稱：帶上所在章節的標題（沒有章節標題時用元件名），
 * 同一頁好幾張「Props」表、甚至同一個元件的兩張 Props 表才分得出來
 */
const scroller = ref(null)
const sectionTitle = ref('')
const regionLabel = computed(() => {
  const of = props.of && props.of !== '-' ? props.of : ''
  const section = sectionTitle.value
  // 章節標題已含元件名（例如「ChptInput 輸入框」）就不重複；只寫「API」這種通用標題時補上元件名
  const owner = [of && !section.includes(of) ? of : '', section].filter(Boolean).join(' ')
  return `${owner ? `${owner} ` : ''}${props.title || 'API'}（可左右捲動）`
})
onMounted(() => {
  sectionTitle.value = scroller.value?.closest('section')?.querySelector('h2')?.textContent?.trim() ?? ''
})
</script>
