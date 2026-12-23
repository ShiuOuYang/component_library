<template>
  <div class="axis-rail" :style="{ left: `${props.from}px`, width: `${Math.max(0, props.contentWidth - props.from)}px`, height: `${props.height}px` }" data-export-ignore>
    <svg class="axis-pin" :width="props.to - props.from" :height="props.height" :viewBox="`${props.from} 0 ${props.to - props.from} ${props.height}`" aria-hidden="true" data-axis-pin>
      <text v-for="(tick, i) in props.ticks" :key="i" :x="props.to - 6" :y="tick.y" dy="0.35em" text-anchor="end" font-size="10" :style="{ fill: chartTheme.textMuted }">{{ tick.text }}</text>
      <slot />
    </svg>
  </div>
</template>

<script setup lang="ts">
import { chartTheme } from './chartTheme'

/**
 * 左右捲動時固定在左邊的座標軸與名稱（圖表內部使用，沒有匯出）
 *
 * 圖比框寬、要左右捲的時候，刻度與名稱會跟著捲出去，看得到線卻不知道是多少、是誰。
 * 這裡把 svg 的 from～to 這一段再畫一次，捲到它要離開時停在左邊，蓋住捲過去的內容。
 *
 * - 放在捲動框裡、svg 的後面，捲動了才放（v-if="view[0] > 1"，view 從 useChartScroll 來）；捲動框要有 v-scroll-region，底色才會一樣
 * - 座標跟原圖一樣；刻度給 ticks，其他東西畫在 slot
 * - 圖表外框匯出時會把圖攤開來畫，不需要它
 *
 * 🔧 不用 <use href="#…"> 引用原圖：同一頁有兩個 Vue app 時 useId() 會重複，捲動後會顯示成另一張圖的刻度
 */
interface ChartAxisPinProps {
  /** 刻度的數值，靠右對齊 */
  ticks?: readonly { y: number; text: string }[]
  /** 固定哪一段（svg 座標）：從 from 到 to。左邊有可以捲走的東西時 from 大於 0 */
  from?: number
  to: number
  /** 整張圖的寬度 */
  contentWidth: number
  height: number
}

const props = withDefaults(defineProps<ChartAxisPinProps>(), {
  ticks: () => [],
  from: 0,
})
</script>

<style scoped>
.axis-rail {
  position: absolute;
  top: 0;
  z-index: 1;
  pointer-events: none;
}
.axis-pin {
  position: sticky;
  left: 0;
  display: block;
  /* 蓋住的東西看不到，也不能被指到 */
  pointer-events: auto;
  background-color: var(--scroll-surface, rgb(var(--t-surface-primary)));
  /* 右緣的分隔線與陰影，跟固定的表格欄一樣 */
  box-shadow: 1px 0 0 rgb(var(--t-stroke-light)), 8px 0 8px -8px rgb(var(--t-content-primary) / 0.35);
}
</style>
