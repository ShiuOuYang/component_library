<template>
  <span
    v-if="text"
    class="inline-flex min-w-0 items-center gap-1 text-xs"
    :class="stale ? 'font-medium text-warning' : 'text-content-tertiary'"
    :title="absolute"
    data-freshness
    :data-stale="stale || undefined"
  >
    <ChptIcon :size="13" :weight="500" color="current">{{ stale ? 'warning' : 'schedule' }}</ChptIcon>
    {{ text }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ChptIcon from '../ui/ChptIcon.vue'
import { useLocale } from '../shared/config'
import { formatAbsoluteTime, formatRelativeTime, toTime, useNow, type TimeInput } from '../shared/relativeTime'

/**
 * 資料更新時間：「3 分鐘前更新」；太久沒更新時改成警示（圖示與文字，不只靠顏色）
 *
 * ChptKpiCard 與 ChptChartFrame 內部使用，沒有匯出。父層用 v-if 決定要不要放 ——
 * 掛載後才訂閱共用時鐘，沒有給時間的卡片就不會每 30 秒重算一次
 */
const props = defineProps<{
  updatedAt: TimeInput
  /** 超過幾分鐘算過時；不給時不判斷 */
  staleAfter?: number | null
}>()

const t = useLocale()
const now = useNow()
const time = computed(() => toTime(props.updatedAt))
const stale = computed(() => props.staleAfter != null && now.value - time.value > props.staleAfter * 60_000)
const absolute = computed(() => formatAbsoluteTime(time.value, t.value.code))
const text = computed(() => {
  // 伺服器時鐘比瀏覽器快一點時不要寫成「1 分鐘後更新」
  const ago = formatRelativeTime(Math.min(time.value, now.value), { now: now.value, locale: t.value.code, justNow: t.value.relativeTime.justNow })
  if (!ago) return ''
  return stale.value ? t.value.chart.staleData(ago) : t.value.chart.updatedAgo(ago)
})
</script>
