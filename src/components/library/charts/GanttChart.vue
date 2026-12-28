<template>
  <div ref="containerRef" class="gantt-chart flex flex-col" :style="containerStyle" @keydown="onKeydown">
    <!-- 標題與圖例（HTML：圖例要能用鍵盤切換） -->
    <div v-if="title || legendVisible" ref="headRef" class="flex flex-none flex-col items-center gap-1 pb-2">
      <p v-if="title" class="text-sm font-semibold text-content-primary">{{ title }}</p>
      <div v-if="legendVisible" class="flex flex-wrap justify-center gap-x-4 gap-y-1 pointer-coarse:gap-y-2" role="group" :aria-label="i18n.chart.statusLegend">
        <button
          v-for="item in legendItems"
          :key="item.value"
          type="button"
          class="inline-flex items-center gap-1.5 rounded px-1 text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
          :aria-pressed="!item.hidden"
          :title="item.hidden ? i18n.chart.show(item.label) : i18n.chart.hide(item.label)"
          @click="toggleStatus(item.value)"
        >
          <span class="h-3 w-6 shrink-0 rounded-sm" :style="{ background: item.color, opacity: item.hidden ? 0.35 : 1 }" aria-hidden="true"></span>
          <span :class="item.hidden ? 'text-content-tertiary line-through' : 'text-content-secondary'">
            {{ item.label }}<template v-if="showCounts"> ({{ item.count.toLocaleString() }})</template>
          </span>
        </button>
      </div>
    </div>

    <!-- 排程檢查：關鍵路徑、逾期、同列重疊 -->
    <div v-if="checksVisible" ref="checksRef" class="flex flex-none flex-wrap items-center gap-1.5 pb-2 text-xs pointer-coarse:gap-y-2" role="group" :aria-label="i18n.gantt.checks" data-checks>
      <button
        v-if="criticalPath.length"
        type="button"
        class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle touch-target"
        :aria-pressed="criticalFocus"
        :title="i18n.gantt.criticalOnly"
        data-critical-toggle
        @click="setCriticalOnly(!criticalFocus)"
      >
        <span class="gantt-critical-swatch inline-block h-2.5 w-4 shrink-0 rounded-sm" aria-hidden="true"></span>{{ criticalText }}
      </button>
      <span
        v-for="c in jumpChecks"
        :key="c.kind"
        class="inline-flex items-center gap-1.5 rounded-xl border border-stroke-light px-2 py-0.5 tabular-nums text-content-secondary"
        :data-check="c.kind"
      >
        <span :class="c.count ? 'text-danger' : ''">{{ c.text }}</span>
        <template v-if="c.count">
          <button type="button" class="gt-link touch-target pointer-coarse:min-w-control-xs" :aria-label="c.prev" data-export-ignore data-check-prev @click="jumpCheck(c.kind, -1)">‹</button>
          <button type="button" class="gt-link touch-target pointer-coarse:min-w-control-xs" :aria-label="c.next" data-export-ignore data-check-next @click="jumpCheck(c.kind, 1)">›</button>
        </template>
      </span>
      <span class="text-content-primary" aria-live="polite" data-check-text>{{ jumpText }}</span>
    </div>

    <!-- 時間軸：放在捲動區外面，列往下捲時一直看得到 -->
    <div ref="axisRef" class="flex flex-none border-b border-stroke-default" :style="{ height: `${AXIS_HEIGHT}px`, paddingRight: `${gutter}px` }">
      <div
        class="flex flex-none items-end truncate px-2 pb-1 text-xs font-semibold text-content-secondary"
        :style="{ width: `${labelW}px` }"
      >{{ labelHeader }}</div>
      <svg class="gantt-axis block min-w-0 max-w-full" :width="plotWidth" :height="AXIS_HEIGHT" aria-hidden="true">
        <g class="gantt-upper-axis">
          <line
            v-for="seg in upperTicks"
            :key="`u${seg.start}`"
            :x1="seg.x" :x2="seg.x" :y1="0" :y2="AXIS_HEIGHT"
            class="gantt-axis-line"
          />
          <text
            v-for="seg in upperTicks"
            v-show="seg.showLabel"
            :key="`ul${seg.start}`"
            :x="seg.labelX"
            :y="15"
            class="gantt-upper-label"
          >{{ seg.label }}</text>
        </g>
        <g class="gantt-lower-axis">
          <line
            v-for="t in lowerTicks"
            :key="`l${t.value}`"
            :x1="t.x" :x2="t.x" :y1="AXIS_HEIGHT - 6" :y2="AXIS_HEIGHT"
            class="gantt-axis-line"
          />
          <text
            v-for="t in lowerTicks"
            v-show="t.showLabel"
            :key="`ll${t.value}`"
            :x="t.x + 4"
            :y="AXIS_HEIGHT - 9"
            class="gantt-lower-label"
          >{{ t.label }}</text>
        </g>
        <g v-if="todayX !== null" class="gantt-today-marker">
          <rect :x="todayX - 16" :y="AXIS_HEIGHT - 18" width="32" height="16" rx="3" />
          <text :x="todayX" :y="AXIS_HEIGHT - 6" text-anchor="middle">{{ i18n.gantt.today }}</text>
        </g>
      </svg>
    </div>

    <!-- 列：可垂直捲動，只畫看得到的列（上千列也順） -->
    <!-- 可以捲動時讓鍵盤也能捲（Tab 到這裡再用方向鍵 / PageDown） -->
    <div
      ref="bodyRef"
      class="gantt-body relative isolate focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-stroke-focus"
      :class="{ 'is-scrollable': !autoHeight }"
      :style="bodyStyle"
      :tabindex="autoHeight ? undefined : 0"
      :role="autoHeight ? undefined : 'group'"
      :aria-label="autoHeight ? undefined : i18n.gantt.title"
      @scroll.passive="onScroll"
    >
      <!-- 疊在外框的焦點框下面：有底色的列名才不會蓋住它 -->
      <div class="relative z-[-1]" :style="{ height: `${contentHeight}px` }">
        <!-- 列名 -->
        <div
          v-for="r in visibleRows"
          :key="`label-${r.def.value}`"
          class="gantt-row-label absolute left-0 flex items-center border-b border-stroke-light px-2 text-sm text-content-primary"
          :class="{ 'bg-surface-secondary': r.index % 2 === 1, 'cursor-pointer': rowClickable }"
          :style="{ top: `${r.y}px`, height: `${rowHeight}px`, width: `${labelW}px` }"
          @click="onRowClick(r.index)"
        >
          <!-- 有人聽 row-click：鍵盤停在這顆看不見的按鈕上（插槽裡可能有別的按鈕，所以不把整格做成按鈕），Enter 的 click 冒泡到外層 -->
          <template v-if="rowClickable">
            <button
              type="button"
              class="sr-only"
              :tabindex="r.index === rowStop ? 0 : -1"
              :aria-label="r.def.label"
              data-row-button
              data-export-ignore
              @focus="rowAt = r.index"
              @keydown="onRowKeydown(r.index, $event)"
            ></button>
            <span class="focus-cover" aria-hidden="true" data-export-ignore></span>
          </template>
          <slot name="row-label" :row="r.def" :index="r.index" :tasks="rowData(r.index)">
            <span :class="labelW < props.labelWidth && rowHeight >= 32 ? 'line-clamp-2 break-words text-xs leading-tight' : 'truncate'" :title="r.def.label">{{ r.def.label }}</span>
          </slot>
        </div>

        <!-- 任務 -->
        <svg
          ref="plotRef"
          class="gantt-plot absolute top-0"
          :class="{ 'is-zoomed': isZoomed }"
          :style="{ left: `${labelW}px` }"
          :width="plotWidth"
          :height="contentHeight"
          :role="visibleBars.length ? 'group' : 'img'"
          :aria-label="ariaSummary"
        >
          <defs>
            <clipPath :id="clipId">
              <rect :width="plotWidth" :height="contentHeight" />
            </clipPath>
            <marker
              v-for="m in arrowMarkers"
              :id="m.id"
              :key="m.id"
              class="gantt-arrow"
              :class="{ 'is-violated': m.violated }"
              viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto"
            >
              <path d="M0,0 L8,4 L0,8 Z" />
            </marker>
          </defs>
          <!-- 空白處也要接得到拖曳平移 -->
          <rect class="gantt-surface" :width="plotWidth" :height="contentHeight" @click="clearJump" />
          <g class="gantt-rows">
            <rect
              v-for="r in visibleRows"
              v-show="r.index % 2 === 1"
              :key="`stripe-${r.def.value}`"
              class="gantt-stripe"
              :y="r.y" :width="plotWidth" :height="rowHeight"
            />
            <line
              v-for="r in visibleRows"
              :key="`sep-${r.def.value}`"
              class="gantt-row-sep"
              :x1="0" :x2="plotWidth" :y1="r.y + rowHeight - 0.5" :y2="r.y + rowHeight - 0.5"
            />
          </g>
          <g v-if="nonWorkingRects.length" class="gantt-nonworking">
            <rect v-for="r in nonWorkingRects" :key="r.key" :x="r.x" :width="r.w" :height="contentHeight" />
          </g>
          <g v-if="showGrid" class="gantt-grid">
            <line v-for="t in lowerTicks" :key="`g${t.value}`" :x1="t.x" :x2="t.x" :y1="0" :y2="contentHeight" />
            <line
              v-for="seg in upperTicks"
              :key="`gu${seg.start}`"
              class="is-major"
              :x1="seg.x" :x2="seg.x" :y1="0" :y2="contentHeight"
            />
          </g>
          <g :clip-path="`url(#${clipId})`">
            <!-- 相依箭頭：畫在長條底下，箭頭停在後續任務的左緣 -->
            <g v-if="visibleLinks.length" class="gantt-links">
              <path
                v-for="l in visibleLinks"
                :key="l.id"
                class="gantt-link"
                :class="{ 'is-violated': l.violated, 'is-active': l.active, 'is-critical': l.critical, 'is-dim': criticalFocus && !l.critical }"
                :d="l.d"
                :marker-end="`url(#${l.violated ? arrowMarkers[1].id : arrowMarkers[0].id})`"
              />
            </g>
            <!-- 逾期的尾巴：從該結束的時間拉到今天 -->
            <line
              v-for="o in overdueTails"
              :key="`od${o.key}`"
              class="gantt-overdue-tail"
              :x1="o.x1" :x2="o.x2" :y1="o.y" :y2="o.y"
              data-overdue-tail
            />
            <g
              v-for="bar in visibleBars"
              :key="barKeys[bar.taskIndex]"
              v-memo="[bar, hoverIndex === bar.taskIndex, tabStop === bar.taskIndex, criticalSet, overdueSet, criticalFocus, editable, barHeight, barRadius]"
              class="gantt-task"
              :class="{
                'is-hovered': hoverIndex === bar.taskIndex,
                'is-highlighted': bar.highlighted,
                'is-editable': editable,
                'is-dragging': bar.dragging,
                'is-critical': criticalSet.has(bar.taskIndex),
                'is-overdue': overdueSet.has(bar.taskIndex),
                'is-dim': criticalFocus && !criticalSet.has(bar.taskIndex),
              }"
              :data-key="bar.task.key"
              :tabindex="editable || tabStop === bar.taskIndex ? 0 : undefined"
              :role="editable || tabStop === bar.taskIndex ? taskRole : undefined"
              :aria-label="editable || tabStop === bar.taskIndex ? barName(bar.taskIndex) : undefined"
              :aria-describedby="editable ? helpId : undefined"
              @mouseenter="onBarEnter(bar.taskIndex, $event)"
              @mousemove="onBarMove(bar.taskIndex, $event)"
              @mouseleave="clearHover"
              @focus="onBarFocus(bar.taskIndex, $event)"
              @blur="onBarBlur"
              @click="onBarClick(bar.taskIndex)"
              @pointerdown="onBarPointerDown(bar.taskIndex, $event, 'move')"
              @keydown="onBarKeydown(bar.taskIndex, $event)"
            >
              <template v-if="bar.task.milestone">
                <path class="gantt-milestone" :d="bar.diamond" :style="{ fill: bar.color }" />
              </template>
              <template v-else>
                <rect
                  class="gantt-bar"
                  :x="bar.x" :y="bar.y" :width="bar.w" :height="barHeight"
                  :rx="barRadius"
                  :style="{ fill: bar.color }"
                />
                <template v-if="bar.progressW !== null">
                  <rect
                    class="gantt-progress-track"
                    :x="bar.x + 3" :y="bar.y + barHeight - 4.5" :width="Math.max(0, bar.w - 6)" height="2.5" rx="1.25"
                    :style="{ fill: bar.textColor }"
                  />
                  <rect
                    class="gantt-progress"
                    :x="bar.x + 3" :y="bar.y + barHeight - 4.5" :width="bar.progressW" height="2.5" rx="1.25"
                    :style="{ fill: bar.textColor }"
                  />
                </template>
              </template>
              <text
                v-if="bar.labelX !== null"
                class="gantt-bar-label"
                :x="bar.labelX"
                :y="bar.y + barHeight / 2 - (bar.progressW !== null && bar.labelInside ? 3 : 0)"
                dominant-baseline="central"
                :style="{ fill: bar.labelInside ? bar.textColor : chartTheme.text }"
              >{{ bar.labelText }}</text>
              <!-- 拉長縮短的把手：長條兩端各 6px -->
              <template v-if="editable && !bar.task.milestone && bar.w >= 16">
                <rect
                  class="gantt-handle is-start"
                  :x="bar.x" :y="bar.y" width="6" :height="barHeight"
                  @pointerdown.stop="onBarPointerDown(bar.taskIndex, $event, 'resize-start')"
                />
                <rect
                  class="gantt-handle"
                  :x="bar.x + bar.w - 6" :y="bar.y" width="6" :height="barHeight"
                  @pointerdown.stop="onBarPointerDown(bar.taskIndex, $event, 'resize-end')"
                />
              </template>
            </g>
            <rect
              v-for="c in conflictRects"
              :key="`cf${c.key}`"
              class="gantt-conflict"
              :x="c.x" :y="c.y" :width="c.w" :height="barHeight + 4"
              rx="2"
              data-conflict
            />
            <line
              v-if="todayX !== null"
              class="gantt-today"
              :x1="todayX" :x2="todayX" :y1="0" :y2="contentHeight"
            />
          </g>
        </svg>
      </div>

      <p v-if="!tasks.length" class="absolute inset-0 flex items-center justify-center text-sm text-content-tertiary">
        {{ emptyText ?? i18n.gantt.empty }}
      </p>
    </div>

    <p v-if="editable" :id="helpId" class="sr-only">
      {{ i18n.gantt.help }}{{ allowRowChange ? i18n.gantt.helpRows : '' }}{{ i18n.gantt.helpEnd }}
    </p>

    <p class="sr-only" aria-live="polite">{{ liveText }}</p>

    <button
      data-export-ignore
      v-if="isZoomed && showResetButton"
      type="button"
      class="absolute z-20 rounded-md border border-stroke-light bg-surface-primary/80 px-2.5 py-1 text-xs text-content-secondary shadow-sm backdrop-blur hover:bg-surface-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
      :style="resetTop === null ? { right: '8px', top: '8px' } : { right: `${margin.right + gutter}px`, top: `${resetTop}px` }"
      @click="resetZoom"
    >
      {{ i18n.chart.resetZoom }}
    </button>

    <!-- Tooltip：插槽可完全自訂；沒給插槽時用預設樣式 -->
    <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
      <div
        v-if="tooltipVisible && tooltipData && enableTooltip"
        v-tip
        class="pointer-events-none absolute z-30 min-w-40 rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs text-content-primary shadow-lg"
        role="tooltip"
        :style="tooltipStyle"
        data-tooltip
        data-export-ignore
      >
        <div class="mb-0.5 flex items-center gap-1.5 font-semibold">
          <span class="h-2.5 w-2.5 rounded-sm" :style="{ background: tooltipData.color }" aria-hidden="true"></span>
          {{ tooltipData.label || tooltipData.key }}
        </div>
        <div v-for="line in tooltipLines" :key="line" class="whitespace-pre text-content-secondary">{{ line }}</div>
      </div>
    </slot>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, onMounted, onUnmounted, ref, shallowRef, toRaw, useId, watch, watchEffect } from 'vue'
import * as d3 from 'd3'
import { chartTheme } from './chartTheme'
import { useAutoResize } from './composables/useAutoResize'
import { useKeepFocus } from './composables/useKeepFocus'
import { useLiveTooltip } from './composables/useLiveTooltip'
import { usePointerDrag } from './composables/usePointerDrag'
import { useTooltipFit } from './composables/useTooltipFit'
import { isKeyboardFocus } from './utils/keyboardFocus'
import { tooltipPlacement } from './utils/tooltipPlacement'
import { useTouchHover } from './composables/useTouchHover'
import { letPageScroll } from './utils/brushGesture'
import { zoomFactor } from './utils/keyZoom'
import { cornerTaken } from './utils/cornerRoom'
import { resolveCanvasColor, wheelModifierPressed } from './utils/largeData'
import { zoomBounds } from './utils/statusScatter'
import {
  DAY,
  buildLinks,
  buildRows,
  estimateTextWidth,
  formatDuration,
  ganttConflicts,
  ganttCriticalPath,
  ganttDue,
  ganttOverdue,
  ganttSlack,
  groupByRow,
  linkPath,
  nonWorkingRanges,
  normalizeTasks,
  parseTime,
  readableTextColor,
  resolveSnap,
  snapDelta,
  snapEdge,
  timeExtent,
  timeTiers,
  upperSegments,
  type GanttRowDef,
  type GanttSnap,
  type GanttTask,
} from './utils/gantt'
import { useLocale } from '../shared/config'
import { firstKept, uniqueKeys } from '../shared/sameRow'
import { isInnerKey, isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * GanttChart —— 甘特圖
 *
 * - 每筆資料是一個任務：開始、結束、所在的列（機台、工單、負責人…）、狀態、進度
 * - 同一列可以有多個任務（例如一台機台一天排好幾張工單）
 * - 沒有結束時間的任務畫成里程碑（菱形）
 * - 時間軸分上下兩層（月／日、日／時…），依縮放程度自動切換
 * - 滾輪捲動列；Ctrl（⌘）+ 滾輪或觸控板捏合縮放時間軸，拖曳平移、雙擊重設
 * - 只畫看得到的列：上千列、上萬筆任務也能順暢捲動
 * - 相依箭頭（完成才開始）；後續任務開始得比前置任務結束早時標紅
 * - 非工作日（例如週末、假日）畫上底色
 * - 排程檢查：showCritical 標出決定完成時間的關鍵路徑、showOverdue 標出逾期、showConflicts 標出同一列時間重疊的任務，‹ › 逐一跳過去
 * - editable：拖曳移動、拉兩端調整長短、方向鍵微調。元件不改資料 —— 送出 task-change，由呼叫端更新 data
 */

/** 一種狀態的顯示設定 */
export interface GanttStatusDef {
  /** 資料中的狀態值 */
  value: string
  /** 圖例與提示框顯示的文字（預設同 value） */
  label?: string
  /** 長條顏色 */
  color: string
}

/** 列的設定：字串就是列值；物件可另給顯示文字 */
export type GanttRowInput = string | number | { value: string | number; label?: string }

/** 任務事件（task-hover、task-click）的 payload */
export interface GanttTaskEvent {
  datum: Record<string, unknown>
  key: string
  /** 所在列的值 */
  row: string
  /** 長條開始的時間點 */
  start: Date
  /** 長條結束的時間點（只寫日期且 inclusiveEndDate 時是隔天 00:00） */
  end: Date
  status: string
  milestone: boolean
  /** 0～1；沒有進度時為 null */
  progress: number | null
}

/** 編輯的方式 */
export type GanttChangeType = 'move' | 'resize-start' | 'resize-end'

/** task-change 的 payload：使用者拖曳或用鍵盤改了任務 */
export interface GanttTaskChange {
  datum: Record<string, unknown>
  key: string
  type: GanttChangeType
  /** 新的開始時間 */
  start: Date
  /** 新的結束時間點（只寫日期且 inclusiveEndDate 時是隔天 00:00） */
  end: Date
  /** 新的結束日（只寫日期且 inclusiveEndDate 時是那一天 00:00，可直接存回日期字串；其他情況同 end） */
  displayEnd: Date
  /** 新的列 */
  row: string
  /** 改之前的值 */
  previous: { start: Date; end: Date; displayEnd: Date; row: string }
}

/** 另外給的相依關係（前置任務 from 完成後，後續任務 to 才開始） */
export interface GanttDependency {
  from: string | number
  to: string | number
}

/** 滑鼠提示的資料 */
export interface GanttTooltip extends GanttTaskEvent {
  label: string
  rowLabel: string
  statusLabel: string
  color: string
  /** 相對圖表容器的位置 */
  position: { containerX: number; containerY: number; pageX: number; pageY: number }
}

type Row = Record<string, unknown>

interface GanttChartProps {
  // === 基礎配置 ===
  width?: number
  height?: number
  /** 跟著容器大小調整（容器需有高度；autoHeight 時只跟寬度） */
  autoResize?: boolean
  /** 高度依列數撐開，不捲動（忽略 height） */
  autoHeight?: boolean
  /** ResizeObserver 防抖延遲（毫秒） */
  debounceDelay?: number
  /** 圖表四周的留白 */
  margin?: { top: number; right: number; bottom: number; left: number }

  // === 數據配置 ===
  data: Row[]
  /** 列的順序與顯示文字；沒給時照資料出現的順序。清單外的列接在後面 */
  rows?: GanttRowInput[] | null

  // === 欄位映射（支援任意資料結構）===
  /** 資料鍵的欄位（highlightKey、事件的 key）；沒有此欄位時用索引 */
  keyField?: string
  /** 自訂資料鍵；優先於 keyField */
  keyFn?: ((datum: Row, index: number) => string) | null
  /** 所在列的欄位；空白時任務自成一列 */
  rowField?: string
  /** 任務名稱的欄位 */
  labelField?: string
  /** 開始時間的欄位（Date、毫秒數或日期字串） */
  startField?: string
  /** 結束時間的欄位；空白時畫成里程碑 */
  endField?: string
  /** 進度的欄位（0～100） */
  progressField?: string
  statusField?: string
  /** 為真時畫成里程碑 */
  milestoneField?: string
  /** 前置任務的欄位：一個鍵、鍵的陣列或以逗號分隔的字串（完成後本任務才開始） */
  dependencyField?: string

  // === 狀態配置 ===
  /** 狀態清單（決定顏色與圖例順序） */
  statuses?: GanttStatusDef[]
  /** 不在 statuses 裡的狀態用的顏色 */
  otherColor?: string
  /** 隱藏的狀態（可用 v-model:hidden-statuses 雙向綁定） */
  hiddenStatuses?: string[]

  // === 時間軸配置 ===
  /** 預設顯示的時間範圍；未指定時依資料（含 domainPadding） */
  timeDomain?: [Date | number | string, Date | number | string] | null
  /** 自動範圍兩端外推的比例 */
  domainPadding?: number
  /** 結束時間只寫日期（2026-10-24）時，算到那一天結束 */
  inclusiveEndDate?: boolean
  /** 下層刻度的格式；未指定時依縮放程度自動選 */
  timeFormat?: ((date: Date) => string) | null
  /** 非工作的星期（0 = 星期日，6 = 星期六），畫上底色 */
  nonWorkingDays?: number[]
  /** 假日（日期），畫上底色 */
  holidays?: (Date | number | string)[]

  // === 版面配置 ===
  /** 每列高度（px） */
  rowHeight?: number
  /** 長條高度（px） */
  barHeight?: number
  /** 左側列名欄寬（px） */
  labelWidth?: number
  /** 列名欄的標題（時間軸左邊） */
  labelHeader?: string

  // === 元素樣式配置 ===
  /** 長條圓角 */
  barRadius?: number

  // === 視覺配置 ===
  title?: string
  showLegend?: boolean
  /** 圖例顯示各狀態筆數 */
  showCounts?: boolean
  showGrid?: boolean
  /** 標出今天 */
  showToday?: boolean
  /** 「今天」的時間；未指定時用現在時間（每分鐘更新） */
  today?: Date | number | string | null
  /** 在長條上（放不下時在右邊）顯示任務名稱 */
  showBarLabels?: boolean
  /** 在長條底部畫出進度（0% 與 100% 不畫） */
  showProgress?: boolean
  /** 沒有任務時的提示 */
  emptyText?: string
  /** 畫出相依箭頭 */
  showDependencies?: boolean

  // === 排程檢查 ===
  /** 標出關鍵路徑（決定最後完成時間的那一串任務，需要相依關係） */
  showCritical?: boolean
  /** 只強調關鍵路徑，其他任務變淡（v-model:criticalOnly） */
  criticalOnly?: boolean
  /** 標出逾期：該結束了還沒完成的任務 */
  showOverdue?: boolean
  /** 算完成的狀態（逾期判斷用；進度 100% 也算完成） */
  doneStatuses?: string[]
  /** 標出同一列時間重疊的任務 */
  showConflicts?: boolean

  // === 相依配置 ===
  /** 另外給的相依關係（與 dependencyField 合併） */
  dependencies?: GanttDependency[] | null

  // === 互動配置 ===
  enableTooltip?: boolean
  /** 縮放時間軸、拖曳平移、雙擊重設 */
  enableZoom?: boolean
  /** 要按住哪個鍵才用滾輪縮放；預設 'ctrl'，一般滾輪留給列的捲動（'ctrl' 也接受 ⌘ 與觸控板捏合） */
  wheelZoomModifier?: 'none' | 'ctrl' | 'alt'
  /** 最大放大倍率 */
  maxZoomScale?: number
  showResetButton?: boolean
  /** 要標出的任務鍵（對應 keyFn / keyField） */
  highlightKey?: string | number | null

  // === 編輯配置 ===
  /** 可以拖曳移動、拉兩端調整長短、用方向鍵微調；改動用 task-change 送出，元件不改資料 */
  editable?: boolean
  /** 拖曳（或上下鍵）可以換到別的列 */
  allowRowChange?: boolean
  /** 吸附：'auto' 依縮放程度（看日以天、看時以 15 分…）；數字為毫秒；null 不吸附 */
  snap?: GanttSnap

  // === 企業級擴展點 ===
  customRenderers?: {
    /** 自訂長條顏色（優先於 statuses） */
    barColor?: (datum: Row, task: GanttTaskEvent) => string | null | undefined
    /** 自訂長條上的文字 */
    barLabel?: (datum: Row, task: GanttTaskEvent) => string
    /** 自訂提示框內容（每行一個字串，標題列之下） */
    tooltip?: (datum: Row, task: GanttTaskEvent) => string[]
  }
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<GanttChartProps>(), {
  width: 960,
  height: 420,
  autoResize: false,
  autoHeight: false,
  debounceDelay: 150,
  margin: () => ({ top: 8, right: 16, bottom: 8, left: 8 }),
  rows: null,
  keyField: 'id',
  keyFn: null,
  rowField: 'row',
  labelField: 'name',
  startField: 'start',
  endField: 'end',
  progressField: 'progress',
  statusField: 'status',
  milestoneField: 'milestone',
  dependencyField: 'dependsOn',
  // 不給時用預設四種狀態（statusDefs）；名稱取語系 gantt.statuses
  statuses: undefined,
  otherColor: '#6b7280',
  hiddenStatuses: () => [],
  timeDomain: null,
  domainPadding: 0.02,
  inclusiveEndDate: true,
  timeFormat: null,
  nonWorkingDays: () => [],
  holidays: () => [],
  rowHeight: 36,
  barHeight: 22,
  labelWidth: 160,
  labelHeader: '',
  barRadius: 3,
  title: '',
  showLegend: true,
  showCounts: false,
  showGrid: true,
  showToday: true,
  today: null,
  showBarLabels: true,
  showProgress: true,
  emptyText: undefined,
  showDependencies: true,
  dependencies: null,
  showCritical: false,
  criticalOnly: false,
  showOverdue: false,
  doneStatuses: () => ['done'],
  showConflicts: false,
  enableTooltip: true,
  enableZoom: true,
  wheelZoomModifier: 'ctrl',
  maxZoomScale: 500,
  showResetButton: true,
  highlightKey: null,
  editable: false,
  allowRowChange: false,
  snap: 'auto',
  customRenderers: () => ({}),
})

/** 狀態定義：沒傳 statuses 時用預設四種（顏色挑過，白字在上面的對比都在 4.5:1 以上） */
const statusDefs = computed<GanttStatusDef[]>(() => {
  if (props.statuses) return props.statuses
  const s = i18n.value.gantt.statuses
  return [
    { value: 'planned', label: s.planned, color: '#64748b' },
    { value: 'running', label: s.running, color: '#2563eb' },
    { value: 'done', label: s.done, color: '#047857' },
    { value: 'delayed', label: s.delayed, color: '#dc2626' },
  ]
})

const emit = defineEmits<{
  'chart-ready': [payload: { width: number; height: number }]
  'chart-resize': [payload: { width: number; height: number }]
  'task-hover': [payload: GanttTaskEvent]
  'task-click': [payload: GanttTaskEvent]
  'task-change': [payload: GanttTaskChange]
  'row-click': [payload: { row: string; label: string; tasks: Row[] }]
  'tooltip-show': [payload: GanttTooltip]
  'tooltip-hide': []
  'zoom-change': [payload: { timeDomain: [Date, Date]; scale: number }]
  'zoom-reset': []
  'legend-toggle': [payload: { status: string; hidden: boolean }]
  'update:hiddenStatuses': [value: string[]]
  'update:criticalOnly': [value: boolean]
}>()

/** 時間軸高度：上層（月、日）+ 下層（日、時） */
const AXIS_HEIGHT = 44
/** 視窗上下多畫幾列，快速捲動時不會先看到空白 */
const ROW_BUFFER = 3

// === Refs ===
const containerRef = ref<HTMLDivElement | null>(null)
const bodyRef = ref<HTMLDivElement | null>(null)
const plotRef = ref<SVGSVGElement | null>(null)

/** clip-path、箭頭的 id 每個實例唯一，同頁多張圖才不會互相覆蓋（不用 useId：不同 app 實例之間會重複） */
// useId：SSR 與用戶端一致（原本 Math.random() 會造成 hydration 不一致）
const instanceId = useId()
const clipId = `gantt-clip-${instanceId}`
const helpId = `gantt-help-${instanceId}`
const arrowMarkers = [
  { id: `gantt-arrow-${instanceId}`, violated: false },
  { id: `gantt-arrow-bad-${instanceId}`, violated: true },
]

// === 響應式尺寸 ===
const inner = useAutoResize(containerRef, props, () => {
  measureGutter()
  emit('chart-resize', { width: effectiveWidth.value, height: effectiveHeight.value })
})
useTouchHover(containerRef, { clear: clearHover, marks: '.gantt-task' })
// 量到的是內容區，不含 padding（margin），要加回來才是整張圖的大小
const effectiveWidth = computed(() => inner.effectiveWidth.value + (props.autoResize ? props.margin.left + props.margin.right : 0))
const effectiveHeight = computed(() => inner.effectiveHeight.value + (props.autoResize ? props.margin.top + props.margin.bottom : 0))

/** 捲軸佔掉的寬度（掛載與尺寸改變時量）；時間軸右側補同樣的寬度，刻度才會和長條對齊 */
const gutter = ref(0)

function measureGutter(): void {
  const el = bodyRef.value
  gutter.value = el && !props.autoHeight ? Math.max(0, el.offsetWidth - el.clientWidth) : 0
}

/** 🔧 圖窄、重設縮放會蓋住標題、圖例或檢查結果時，改放在時間軸那一排（離上緣多遠；null 是放右上角） */
const headRef = ref<HTMLDivElement | null>(null)
const checksRef = ref<HTMLDivElement | null>(null)
const axisRef = ref<HTMLDivElement | null>(null)
const resetTop = ref<number | null>(null)

/** 列名欄寬：圖窄時最多佔三分之一，時間軸才不會被擠到看不出長短（放不下的名稱換成兩行） */
const labelW = computed(() => Math.min(props.labelWidth, Math.max(72, Math.floor((effectiveWidth.value - props.margin.left - props.margin.right) / 3))))

const plotWidth = computed(() =>
  Math.max(0, Math.floor(effectiveWidth.value - props.margin.left - props.margin.right - labelW.value - gutter.value))
)

const containerStyle = computed(() => {
  const m = props.margin
  const padding = `${m.top}px ${m.right}px ${m.bottom}px ${m.left}px`
  if (props.autoResize) return { width: '100%', height: props.autoHeight ? 'auto' : '100%', padding }
  return { width: `${props.width}px`, height: props.autoHeight ? 'auto' : `${props.height}px`, padding }
})

// === 資料解析 ===

/**
 * 整理任務。
 * ✅ 先讀 length（push 仍會觸發重算），再用原始陣列掃描：不經 Vue Proxy，上萬筆也快
 */
const parsed = computed(() => {
  void props.data.length
  return normalizeTasks(toRaw(props.data) ?? [], {
    keyField: props.keyField,
    keyFn: props.keyFn,
    rowField: props.rowField,
    labelField: props.labelField,
    startField: props.startField,
    endField: props.endField,
    progressField: props.progressField,
    statusField: props.statusField,
    milestoneField: props.milestoneField,
    inclusiveEndDate: props.inclusiveEndDate,
  })
})
const tasks = computed<GanttTask[]>(() => parsed.value.tasks)
/** 🔧 每一條用任務的鍵認，不帶第幾筆：前面少一筆時，後面的長條不會全部重建、停在上面的焦點不會掉 */
const barKeys = computed(() => uniqueKeys(tasks.value.map((t) => t.key)))

/** 滑過、拖曳中的任務：記的是它的鍵，資料剛好在這時更新、順序變了，還是同一個任務 */
interface TaskRef {
  key: string
  /** 記下來時是第幾筆 */
  index: number
}
/** 現在是第幾筆；沒有或已經不在是 −1 */
function indexOfTask(ref: TaskRef | null): number {
  if (!ref) return -1
  return tasks.value[ref.index]?.key === ref.key ? ref.index : tasks.value.findIndex((t) => t.key === ref.key)
}

watch(
  () => parsed.value.skipped,
  (skipped) => {
    if (import.meta.env.DEV && skipped > 0) {
      console.warn(`[GanttChart] ${skipped} 筆任務的開始時間（${props.startField}）不是合法的時間，沒有畫出來`)
    }
  },
  { immediate: true }
)

const rowDefs = computed<GanttRowDef[]>(() => buildRows(tasks.value, props.rows))

/** 每列的任務索引，依開始時間排序（判斷名稱放不放得下要看下一個任務在哪） */
const rowGroups = computed(() => {
  const groups = groupByRow(tasks.value, rowDefs.value)
  const ts = tasks.value
  for (const g of groups) g.sort((a, b) => ts[a].start - ts[b].start || ts[a].end - ts[b].end)
  return groups
})

/** 列值 → 列索引 */
const rowIndexOf = computed(() => new Map(rowDefs.value.map((r, i) => [r.value, i])))

const contentHeight = computed(() => Math.max(1, rowDefs.value.length * props.rowHeight))

const bodyStyle = computed(() =>
  props.autoHeight
    ? { height: `${contentHeight.value}px`, overflow: 'hidden' }
    : { flex: '1 1 0%', minHeight: '0px' }
)

// === 狀態與隱藏 ===

const hidden = ref(new Set(props.hiddenStatuses))
watch(
  () => props.hiddenStatuses,
  (list) => {
    hidden.value = new Set(list)
  }
)

/** 未知狀態的圖例 key */
const OTHER = '__other__'

const statusIndex = computed(() => new Map(statusDefs.value.map((s, i) => [s.value, i])))

function statusKey(status: string): string {
  return statusIndex.value.has(status) ? status : OTHER
}

const legendItems = computed(() => {
  const counts = new Map<string, number>()
  for (const t of tasks.value) {
    const k = statusKey(t.status)
    counts.set(k, (counts.get(k) ?? 0) + 1)
  }
  const items = statusDefs.value.map((s) => ({
    value: s.value,
    label: s.label ?? s.value,
    color: s.color,
    count: counts.get(s.value) ?? 0,
    hidden: hidden.value.has(s.value),
  }))
  if (counts.get(OTHER)) {
    items.push({ value: OTHER, label: i18n.value.chart.others, color: props.otherColor, count: counts.get(OTHER)!, hidden: hidden.value.has(OTHER) })
  }
  return items
})

const legendVisible = computed(() => props.showLegend && legendItems.value.length > 0)

function toggleStatus(value: string): void {
  const next = new Set(hidden.value)
  const nowHidden = !next.has(value)
  if (nowHidden) next.add(value)
  else next.delete(value)
  hidden.value = next
  clearHover()
  emit('legend-toggle', { status: value, hidden: nowHidden })
  emit('update:hiddenStatuses', [...next])
}

function statusInfo(status: string): { label: string; color: string } {
  const i = statusIndex.value.get(status)
  if (i === undefined) return { label: status || i18n.value.chart.others, color: props.otherColor }
  const def = statusDefs.value[i]
  return { label: def.label ?? def.value, color: def.color }
}

const ariaSummary = computed(() => {
  const l = i18n.value
  const text = l.gantt.summary(rowDefs.value.length, tasks.value.length)
  return l.chart.titled(props.title || l.gantt.title, props.enableZoom && tasks.value.length ? text + l.chart.clauseSeparator + l.chart.zoomKeys : text)
})

// === 今天 ===

const now = ref(Date.now())
let nowTimer: ReturnType<typeof setInterval> | null = null

const todayTime = computed(() => {
  const t = parseTime(props.today)
  return Number.isFinite(t) ? t : now.value
})

// === 比例尺 ===

const baseDomain = computed<[number, number]>(() => {
  const d = props.timeDomain
  if (d) {
    const a = parseTime(d[0])
    const b = parseTime(d[1])
    if (Number.isFinite(a) && Number.isFinite(b) && a !== b) return [Math.min(a, b), Math.max(a, b)]
  }
  return timeExtent(tasks.value, props.domainPadding, todayTime.value)
})

/** 所有任務的起訖（縮放邊界用） */
const allTimes = computed(() => {
  const ts = tasks.value
  const out = new Float64Array(ts.length * 2)
  ts.forEach((t, i) => {
    out[i * 2] = t.start
    out[i * 2 + 1] = t.end
  })
  return out
})

/**
 * 縮放邊界：設定的範圍與任務實際範圍的聯集。
 * timeDomain 只是預設視窗 —— 任務超出時往外縮或平移仍看得到
 */
const zoomLimits = computed(() => zoomBounds(baseDomain.value, allTimes.value, props.domainPadding))

/** 目前的縮放（只用 X 方向） */
const zoomTransform = shallowRef<d3.ZoomTransform>(d3.zoomIdentity)
const isZoomed = computed(() => {
  const t = zoomTransform.value
  return Math.abs(t.k - 1) > 1e-9 || Math.abs(t.x) > 1e-6
})

watchEffect(
  () => {
    // 這些會改變標題、圖例與檢查結果的大小
    void [effectiveWidth.value, props.title, props.showCounts, legendVisible.value, legendItems.value, checksVisible.value]
    const taken = isZoomed.value && props.showResetButton && cornerTaken(containerRef.value, [headRef.value, checksRef.value], i18n.value.chart.resetZoom)
    resetTop.value = taken ? (axisRef.value?.offsetTop ?? 0) + Math.round((AXIS_HEIGHT - 26) / 2) : null
  },
  { flush: 'post' }
)

const baseX = computed(() => d3.scaleTime().domain(baseDomain.value).range([0, plotWidth.value]))
const xScale = computed(() => zoomTransform.value.rescaleX(baseX.value))

/** 目前每個像素代表幾毫秒（拖曳換算、吸附單位用） */
const msPerPx = computed(() => {
  const [d0, d1] = xScale.value.domain().map((d) => d.getTime())
  return plotWidth.value > 0 ? (d1 - d0) / plotWidth.value : DAY
})

const snapUnit = computed(() => resolveSnap(props.snap, msPerPx.value))

// === 非工作時段 ===

const nonWorkingDaySet = computed(() => new Set(props.nonWorkingDays))
const holidaySet = computed(() => {
  const out = new Set<number>()
  for (const h of props.holidays) {
    const t = parseTime(h)
    if (Number.isFinite(t)) out.add(d3.timeDay.floor(new Date(t)).getTime())
  }
  return out
})

const nonWorkingRects = computed(() => {
  if (plotWidth.value <= 0) return []
  // 一天不到 2px（縮到看好幾個月）時不畫：底色糊成一片，反而看不清
  if (DAY / msPerPx.value < 2) return []
  const xs = xScale.value
  const domain = xs.domain().map((d) => d.getTime()) as [number, number]
  return nonWorkingRanges(domain, nonWorkingDaySet.value, holidaySet.value).map(([a, b]) => {
    const x = xs(new Date(a))
    return { key: a, x, w: xs(new Date(b)) - x }
  })
})

// === 時間軸 ===

const lowerTicks = computed(() => {
  const xs = xScale.value
  const w = plotWidth.value
  if (w <= 0) return []
  const ticks = xs.ticks(Math.max(2, Math.floor(w / 70)))
  const [d0, d1] = xs.domain().map((d) => d.getTime())
  const step = ticks.length >= 2 ? ticks[1].getTime() - ticks[0].getTime() : d1 - d0
  const tiers = timeTiers(step, i18n.value)
  const fmt = props.timeFormat ?? tiers.lowerFormat
  return ticks.map((t, i) => {
    const x = xs(t)
    const label = fmt(t)
    const nextX = i + 1 < ticks.length ? xs(ticks[i + 1]) : w
    return { value: t.getTime(), x, label, showLabel: nextX - x >= estimateTextWidth(label, 11) + 6 && x + 4 < w }
  })
})

const upperTicks = computed(() => {
  const xs = xScale.value
  const w = plotWidth.value
  if (w <= 0) return []
  const ticks = lowerTicks.value
  const domain = xs.domain().map((d) => d.getTime()) as [number, number]
  const step = ticks.length >= 2 ? ticks[1].value - ticks[0].value : domain[1] - domain[0]
  return upperSegments(domain, timeTiers(step, i18n.value)).map((seg) => {
    const x = xs(new Date(seg.start))
    const x2 = xs(new Date(seg.end))
    // ✅ 區段開頭被捲出畫面時，文字貼著左緣（像固定的標題）
    const labelX = Math.max(x, 0) + 4
    return { ...seg, x, labelX, showLabel: x2 - labelX >= estimateTextWidth(seg.label, 12) + 4 }
  })
})

const todayX = computed(() => {
  if (!props.showToday || plotWidth.value <= 0) return null
  const x = xScale.value(new Date(todayTime.value))
  return x >= 0 && x <= plotWidth.value ? x : null
})

// === 只畫看得到的列 ===

const scrollTop = ref(0)

function onScroll(): void {
  if (!bodyRef.value) return
  scrollTop.value = bodyRef.value.scrollTop
  // 鍵盤移到的任務要捲一下才看得到：提示框跟著它，不收起來
  if (byKey) followBar()
  else clearHover()
}

/**
 * 目前看得到的列。
 * 視窗高度用整張圖的高度估（比實際的捲動區大一點，多畫幾列無妨）：
 * jsdom 與 SSR 量不到 clientHeight，用估計值才不會一列都不畫
 */
const visibleRange = computed(() => {
  const n = rowDefs.value.length
  if (!n) return [0, -1] as const
  if (props.autoHeight) return [0, n - 1] as const
  const h = props.rowHeight
  const first = Math.max(0, Math.floor(scrollTop.value / h) - ROW_BUFFER)
  const last = Math.min(n - 1, Math.ceil((scrollTop.value + effectiveHeight.value) / h) + ROW_BUFFER)
  return [first, last] as const
})

const visibleRows = computed(() => {
  const [first, last] = visibleRange.value
  const out: { def: GanttRowDef; index: number; y: number }[] = []
  for (let i = first; i <= last; i++) out.push({ def: rowDefs.value[i], index: i, y: i * props.rowHeight })
  return out
})

// === 任務長條 ===

/** 任務目前畫在哪：拖曳中的任務用預覽值 */
function placement(i: number): { start: number; end: number; row: number } {
  const t = tasks.value[i]
  const row = rowIndexOf.value.get(t.row) ?? -1
  const d = drag.value
  return d && dragIndex.value === i ? { start: d.start, end: d.end, row: shiftRow(row, d.rows) } : { start: t.start, end: t.end, row }
}

/** 往下（正）或往上（負）移幾列，不超出頭尾 */
const shiftRow = (row: number, by: number) => (by ? Math.min(rowDefs.value.length - 1, Math.max(0, row + by)) : row)

function eventPayload(i: number): GanttTaskEvent {
  const t = tasks.value[i]
  const p = placement(i)
  return {
    datum: parsedRows()[t.index],
    key: t.key,
    row: rowDefs.value[p.row]?.value ?? t.row,
    start: new Date(p.start),
    end: new Date(p.end),
    status: t.status,
    milestone: t.milestone,
    progress: t.progress,
  }
}

function parsedRows(): Row[] {
  return toRaw(props.data) ?? []
}

/** 非 CSS 變數的顏色 → 文字色（同一個顏色只算一次） */
const textColorCache = new Map<string, '#ffffff' | '#111827'>()

function textColorFor(color: string): '#ffffff' | '#111827' {
  // CSS 變數會隨深淺色模式改變，不快取
  if (color.includes('var(')) return readableTextColor(resolveCanvasColor(color, containerRef.value))
  let c = textColorCache.get(color)
  if (!c) {
    c = readableTextColor(color)
    textColorCache.set(color, c)
  }
  return c
}

/** 目前的高亮鍵 */
const highlightTarget = computed(() => {
  const k = props.highlightKey
  return k === null || k === undefined || k === '' ? null : String(k)
})

interface BarView {
  taskIndex: number
  task: GanttTask
  x: number
  y: number
  w: number
  color: string
  textColor: string
  diamond: string
  progressW: number | null
  labelText: string
  labelX: number | null
  labelInside: boolean
  highlighted: boolean
  dragging: boolean
}

/**
 * 一條任務的畫法。
 * @param nextStartX 同一列下一個任務的左緣（名稱放在右邊時不能壓到它）
 * @returns 完全在畫面外時回傳 null
 */
function makeBar(i: number, start: number, end: number, r: number, nextStartX: number, dragging: boolean): BarView | null {
  const xs = xScale.value
  const w = plotWidth.value
  const t = tasks.value[i]
  const bh = props.barHeight
  const half = bh / 2
  const y = r * props.rowHeight + (props.rowHeight - bh) / 2
  const x0 = xs(new Date(start))
  const x1 = t.milestone ? x0 : xs(new Date(end))
  // ✅ 完全在畫面外的任務不畫
  if (x1 + half < -2 || x0 - half > w + 2) return null
  const custom = props.customRenderers
  const payload = custom.barColor || custom.barLabel ? eventPayload(i) : null
  const color = (payload && custom.barColor?.(payload.datum, payload)) || statusInfo(t.status).color
  const textColor = textColorFor(color)
  const bw = t.milestone ? 0 : Math.max(2, x1 - x0)
  const labelText = props.showBarLabels ? (payload && custom.barLabel ? custom.barLabel(payload.datum, payload) : t.label) : ''

  // 名稱：長條裡放得下就放裡面（被捲出左緣時貼著左緣）；放不下就放右邊，
  // 但右邊要有空間 —— 不能壓到同一列的下一個任務
  let labelX: number | null = null
  let labelInside = false
  if (labelText) {
    const tw = estimateTextWidth(labelText)
    const visibleStart = Math.max(x0, 0)
    const visibleEnd = Math.min(x0 + bw, w)
    const outsideX = (t.milestone ? x0 + half : x0 + bw) + 6
    if (!t.milestone && visibleEnd - visibleStart >= tw + 12) {
      labelX = visibleStart + 6
      labelInside = true
    } else if (outsideX + tw + 6 <= Math.min(nextStartX, w)) {
      labelX = outsideX
    }
  }

  return {
    taskIndex: i,
    task: t,
    x: x0,
    y,
    w: bw,
    color,
    textColor,
    diamond: `M${x0},${y} L${x0 + half},${y + half} L${x0},${y + bh} L${x0 - half},${y + half} Z`,
    // 0% 與 100% 不畫：狀態已經說明了，每條都畫一條線反而雜亂
    progressW: props.showProgress && t.progress !== null && t.progress > 0 && t.progress < 1 && bw > 12 ? (bw - 6) * t.progress : null,
    labelText,
    labelX,
    labelInside,
    highlighted: (highlightTarget.value !== null && t.key === highlightTarget.value) || jumpKeys.value.includes(t.key),
    dragging,
  }
}

const visibleBars = computed<BarView[]>(() => {
  const xs = xScale.value
  const ts = tasks.value
  const groups = rowGroups.value
  const [first, last] = visibleRange.value
  const half = props.barHeight / 2
  const out: BarView[] = []
  if (plotWidth.value <= 0) return out
  const dragged = dragIndex.value
  for (let r = first; r <= last; r++) {
    // 只看這一列可見的任務，名稱才不會被藏起來的任務擋住；拖曳中的任務另外畫在最上層
    const group = groups[r].filter((i) => i !== dragged && !hidden.value.has(statusKey(ts[i].status)))
    for (let g = 0; g < group.length; g++) {
      const i = group[g]
      const next = group[g + 1]
      const nextStartX = next === undefined ? Infinity : xs(new Date(ts[next].start)) - (ts[next].milestone ? half : 0)
      const bar = makeBar(i, ts[i].start, ts[i].end, r, nextStartX, false)
      if (bar) out.push(bar)
    }
  }
  if (dragged >= 0) {
    const p = placement(dragged)
    const bar = p.row >= first && p.row <= last ? makeBar(dragged, p.start, p.end, p.row, Infinity, true) : null
    if (bar) out.push(bar)
  }
  return out
})

// === 相依箭頭 ===

const links = computed(() => buildLinks(tasks.value, parsedRows(), props.dependencyField, props.dependencies))

const visibleLinks = computed(() => {
  if (!props.showDependencies || !links.value.length || plotWidth.value <= 0) return []
  const xs = xScale.value
  const w = plotWidth.value
  const ts = tasks.value
  const rh = props.rowHeight
  const half = props.barHeight / 2
  const [first, last] = visibleRange.value
  const inView = (r: number) => r >= first && r <= last
  const focus = dragIndex.value >= 0 ? dragIndex.value : hoverIndex.value
  const out: { id: string; d: string; violated: boolean; active: boolean; critical: boolean }[] = []
  for (const link of links.value) {
    const a = placement(link.from)
    const b = placement(link.to)
    if (a.row < 0 || b.row < 0 || (!inView(a.row) && !inView(b.row))) continue
    if (hidden.value.has(statusKey(ts[link.from].status)) || hidden.value.has(statusKey(ts[link.to].status))) continue
    const x1 = xs(new Date(a.end)) + (ts[link.from].milestone ? half : 0)
    const x2 = xs(new Date(b.start)) - (ts[link.to].milestone ? half : 0)
    // 兩端都在畫面同一側的外面：不畫
    if ((x1 < -20 && x2 < -20) || (x1 > w + 20 && x2 > w + 20)) continue
    out.push({
      id: `${link.from}>${link.to}`,
      d: linkPath(x1, a.row * rh + rh / 2, x2, b.row * rh + rh / 2, rh),
      violated: b.start < a.end,
      active: focus === link.from || focus === link.to,
      critical: criticalSet.value.has(link.from) && criticalSet.value.has(link.to),
    })
  }
  return out
})

// === 排程檢查 ===

const isShown = (i: number) => !hidden.value.has(statusKey(tasks.value[i].status))
const nameOf = (i: number) => tasks.value[i].label || tasks.value[i].key

const criticalPath = computed(() => (props.showCritical ? ganttCriticalPath(tasks.value, links.value) : []))
const criticalSet = computed(() => new Set(criticalPath.value))
const criticalText = computed(() => {
  const l = criticalPath.value
  return l.length ? i18n.value.gantt.critical(l.length, formatTime(maxOf(l.map((i) => tasks.value[i].displayEnd)))) : ''
})
/** 一段時間裡的非工作時間（週末、假日） */
const offTime = (a: number, b: number) =>
  nonWorkingRanges([a, b], nonWorkingDaySet.value, holidaySet.value).reduce((sum, [x, y]) => sum + Math.max(0, Math.min(b, y) - Math.max(a, x)), 0)
const slack = computed(() => (props.showCritical ? ganttSlack(tasks.value, links.value, offTime) : new Map<number, number>()))
const criticalOnlyState = ref(props.criticalOnly)
watch(
  () => props.criticalOnly,
  (v) => {
    criticalOnlyState.value = v
  }
)
const criticalFocus = computed(() => criticalOnlyState.value && criticalPath.value.length > 0)
function setCriticalOnly(v: boolean): void {
  if (v === criticalOnlyState.value) return
  criticalOnlyState.value = v
  emit('update:criticalOnly', v)
}

const overdue = computed(() => (props.showOverdue ? ganttOverdue(tasks.value, todayTime.value, props.doneStatuses).filter(isShown) : []))
const overdueSet = computed(() => new Set(overdue.value))
const conflicts = computed(() => (props.showConflicts ? ganttConflicts(tasks.value, rowGroups.value.map((g) => g.filter(isShown))) : []))

const overdueTails = computed(() => {
  const xs = xScale.value
  const x2 = xs(new Date(todayTime.value))
  const [first, last] = visibleRange.value
  return overdue.value.flatMap((i) => {
    const p = placement(i)
    if (p.row < first || p.row > last) return []
    const x1 = xs(new Date(p.end))
    return x2 > x1 ? [{ key: i, x1, x2, y: p.row * props.rowHeight + props.rowHeight / 2 }] : []
  })
})
const conflictRects = computed(() => {
  // 拖曳中的任務已經不在原位，先不畫
  if (drag.value) return []
  const xs = xScale.value
  const [first, last] = visibleRange.value
  return conflicts.value
    .filter((c) => c.row >= first && c.row <= last)
    .map((c) => {
      const x = xs(new Date(c.start))
      return { key: `${c.first}-${c.second}`, x, y: c.row * props.rowHeight + (props.rowHeight - props.barHeight) / 2 - 2, w: Math.max(3, xs(new Date(c.end)) - x) }
    })
})

type CheckKind = 'overdue' | 'conflict'
/** 開了檢查就一直顯示（沒有問題時是 0），改好排程時版面才不會跳 */
const jumpChecks = computed(() => {
  const g = i18n.value.gantt
  const out: { kind: CheckKind; count: number; text: string; prev: string; next: string }[] = []
  if (props.showOverdue) out.push({ kind: 'overdue', count: overdue.value.length, text: g.overdue(overdue.value.length), prev: g.prevOverdue, next: g.nextOverdue })
  if (props.showConflicts) out.push({ kind: 'conflict', count: conflicts.value.length, text: g.conflicts(conflicts.value.length), prev: g.prevConflict, next: g.nextConflict })
  return out
})
const checksVisible = computed(() => tasks.value.length > 0 && (criticalPath.value.length > 0 || jumpChecks.value.length > 0))
const overdueText = (i: number) => i18n.value.gantt.overdueBy(formatDuration(todayTime.value - ganttDue(tasks.value[i]), i18n.value))
const conflictText = (other: number, c: { start: number; end: number }) => i18n.value.gantt.conflictWith(nameOf(other), formatDuration(c.end - c.start, i18n.value))

/** ‹ › 跳到的任務（重疊時是兩個）：在圖上框出來，說明寫在上面 */
let jumpKind: CheckKind | null = null
const jumpKeys = ref<string[]>([])
const jumpText = ref('')
function clearJump(): void {
  jumpKind = null
  jumpKeys.value = []
  jumpText.value = ''
}
/** 跳到的那個現在排第幾；已經處理好、不在清單裡的是 −1 */
function jumpIndex(): number {
  const marked = (i: number) => jumpKeys.value.includes(tasks.value[i].key)
  if (jumpKind === 'overdue') return overdue.value.findIndex(marked)
  return jumpKind ? conflicts.value.findIndex((c) => marked(c.first) && marked(c.second)) : -1
}
/** 框出第幾個，寫上說明 */
function markJump(kind: CheckKind, at: number): void {
  jumpKind = kind
  if (kind === 'overdue') {
    const i = overdue.value[at]
    jumpKeys.value = [tasks.value[i].key]
    jumpText.value = i18n.value.chart.titled(nameOf(i), overdueText(i))
  } else {
    const c = conflicts.value[at]
    jumpKeys.value = [tasks.value[c.first].key, tasks.value[c.second].key]
    jumpText.value = i18n.value.chart.titled(nameOf(c.second), conflictText(c.first, c))
  }
}
// 🔧 資料更新後還沒處理好的繼續框著（原本每次更新都清掉）；清空、還沒填回來時不算
watch(tasks, (list) => {
  if (!jumpKind || !list.length) return
  const at = jumpIndex()
  if (at < 0) clearJump()
  else markJump(jumpKind, at)
})
/** 跳到下一個（1）或上一個（−1）逾期任務／重疊的地方，並捲到畫面裡；沒有時回傳 false */
function jumpCheck(kind: CheckKind, dir: 1 | -1): boolean {
  const n = kind === 'overdue' ? overdue.value.length : conflicts.value.length
  if (!n) return false
  const at = jumpKind === kind ? jumpIndex() : -1
  const next = at < 0 ? (dir > 0 ? 0 : n - 1) : (at + dir + n) % n
  markJump(kind, next)
  if (kind === 'overdue') {
    const t = tasks.value[overdue.value[next]]
    scrollToTask(t.key)
    revealTime(t.end, t.end)
  } else {
    const c = conflicts.value[next]
    scrollToTask(tasks.value[c.second].key)
    revealTime(c.start, c.end)
  }
  return true
}

/** 提示框多寫的幾行 */
function checkLines(i: number): string[] {
  const g = i18n.value.gantt
  const out: string[] = []
  if (overdueSet.value.has(i)) out.push(overdueText(i))
  for (const c of conflicts.value) {
    if (c.first === i || c.second === i) out.push(conflictText(c.first === i ? c.second : c.first, c))
  }
  const s = slack.value.get(i)
  if (s !== undefined) out.push(s > 0 ? g.slack(formatDuration(s, i18n.value)) : g.noSlack)
  return out
}

function rowData(r: number): Row[] {
  const rows = parsedRows()
  return (rowGroups.value[r] ?? []).map((i) => rows[tasks.value[i].index])
}

const instance = getCurrentInstance()
/** 有人聽 row-click 才需要停在列名上 */
const rowClickable = computed(() => !!instance?.vnode.props?.onRowClick)
/** 沒有被捲到上面去的第一列 */
const topRow = computed(() => (props.autoHeight ? 0 : Math.min(rowDefs.value.length - 1, Math.ceil(scrollTop.value / props.rowHeight))))
/** 鍵盤停在哪一列的列名：所有列名只佔一個 Tab 停駐點，↑ ↓ 換列；捲走了就從看得到的第一列開始 */
const rowAt = ref(-1)
const rowStop = computed(() => {
  const [first, last] = visibleRange.value
  return rowAt.value >= first && rowAt.value <= last ? rowAt.value : topRow.value
})
function onRowKeydown(r: number, event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const last = rowDefs.value.length - 1
  const to = { ArrowUp: r - 1, ArrowDown: r + 1, Home: 0, End: last }[event.key]
  if (to === undefined) return
  event.preventDefault()
  rowAt.value = Math.max(0, Math.min(last, to))
  showRow(rowAt.value)
  void nextTick(() => bodyRef.value?.querySelector<HTMLElement>('[data-row-button][tabindex="0"]')?.focus())
}

function onRowClick(r: number): void {
  const def = rowDefs.value[r]
  if (def) emit('row-click', { row: def.value, label: def.label, tasks: rowData(r) })
}

// === 滑鼠提示與點擊 ===

const tooltipData = ref<GanttTooltip | null>(null)
const tooltipVisible = ref(false)
const hoverTask = shallowRef<TaskRef | null>(null)
const hoverIndex = computed(() => indexOfTask(hoverTask.value))

const fmtDate = d3.timeFormat('%Y/%m/%d')
const fmtDateTime = d3.timeFormat('%Y/%m/%d %H:%M')

/** 剛好是午夜的時間只顯示日期 */
function formatTime(ms: number): string {
  const d = new Date(ms)
  return d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0 ? fmtDate(d) : fmtDateTime(d)
}

const tooltipLines = computed(() => {
  const t = tooltipData.value
  if (!t) return []
  if (props.customRenderers.tooltip) return props.customRenderers.tooltip(t.datum, t)
  const task = tasks.value[hoverIndex.value]
  const lines: string[] = []
  const l = i18n.value
  const g = l.gantt
  const kv = l.chart.titled
  if (t.rowLabel && t.rowLabel !== t.label) lines.push(kv(g.row, t.rowLabel))
  if (t.status) lines.push(kv(g.status, t.statusLabel))
  if (!task || t.milestone) {
    lines.push(kv(g.time, formatTime(t.start.getTime())))
    return task ? [...lines, ...checkLines(hoverIndex.value)] : lines
  }
  // 拖曳中顯示預覽的時間
  const start = t.start.getTime()
  const end = t.end.getTime()
  const shift = task.end - task.displayEnd
  lines.push(kv(g.start, formatTime(start)), kv(g.end, formatTime(end - shift)), kv(g.duration, formatDuration(end - start, l)))
  if (t.progress !== null) lines.push(kv(g.progress, `${Math.round(t.progress * 100)}%`))
  return drag.value ? lines : [...lines, ...checkLines(hoverIndex.value)]
})

const vTip = useTooltipFit()
useKeepFocus()
const tooltipStyle = computed(() => {
  const t = tooltipData.value
  if (!t) return {}
  return tooltipPlacement(t.position.containerX, t.position.containerY, effectiveWidth.value, effectiveHeight.value)
})

/** 拖曳平移中不顯示提示 */
let panning = false

/** 滑鼠（或鍵盤停著的長條）在畫面上的位置 */
type Point = Pick<MouseEvent, 'clientX' | 'clientY'>

function showTooltip(i: number, event: Point): void {
  const t = tasks.value[i]
  if (!t) return
  const rect = containerRef.value?.getBoundingClientRect()
  const position = {
    pageX: event.clientX,
    pageY: event.clientY,
    containerX: event.clientX - (rect?.left ?? 0),
    containerY: event.clientY - (rect?.top ?? 0),
  }
  tooltipData.value = { ...detailOf(i), position }
  tooltipVisible.value = true
}

function detailOf(i: number): Omit<GanttTooltip, 'position'> {
  const t = tasks.value[i]
  const payload = eventPayload(i)
  const info = statusInfo(t.status)
  const rowDef = rowDefs.value.find((r) => r.value === payload.row)
  const color = (props.customRenderers.barColor?.(payload.datum, payload)) || info.color
  return { ...payload, label: t.label, rowLabel: rowDef?.label ?? payload.row, statusLabel: info.label, color }
}
// 🔧 資料更新時滑鼠沒動，提示框還是舊的時間、進度與狀態
useLiveTooltip(tooltipData, tooltipVisible, () => (hoverIndex.value < 0 ? null : detailOf(hoverIndex.value)), clearHover)

function onBarEnter(i: number, event: Point): void {
  if (panning || drag.value) return
  hoverTask.value = { key: tasks.value[i].key, index: i }
  showTooltip(i, event)
  emit('task-hover', eventPayload(i))
  if (tooltipData.value) emit('tooltip-show', tooltipData.value)
}

function onBarMove(i: number, event: Point): void {
  if (panning || drag.value) return
  // 平移結束後游標還在長條上：mouseenter 不會再來，從 mousemove 接回來
  if (hoverIndex.value !== i) onBarEnter(i, event)
  else showTooltip(i, event)
}

function clearHover(): void {
  if (!hoverTask.value) return
  hoverTask.value = null
  tooltipVisible.value = false
  emit('tooltip-hide')
}

function onBarClick(i: number): void {
  // 拖曳放開時瀏覽器也會送 click：那不是「點一下」
  if (consumeClick()) return
  clearJump()
  emit('task-click', eventPayload(i))
}

// === 鍵盤：停在任務上看提示、按 Enter 等同點一下 ===

/** 焦點最後停在哪一個任務 */
const focusTask = shallowRef<TaskRef | null>(null)
// 停著的任務不見了（做完、取消）：換成補上它位置的那一個，不是回到第一個
watch(tasks, (now, before) => {
  const was = focusTask.value
  if (!was || indexOfTask(was) >= 0) return
  const kept = firstKept(before, now, was.index, (t) => t.key)
  if (kept) focusTask.value = { key: now[kept.is].key, index: kept.is }
})
/**
 * 不能編輯時整張圖只佔一個 Tab 停駐點，方向鍵移到別的任務；可以編輯時方向鍵是改時間，每個任務都能 Tab 到。
 * 上次停的任務不在畫面上（捲走、縮放到外面、用圖例藏起來）就換成看得到的第一個
 */
const tabStop = computed(() => {
  const bars = visibleBars.value
  if (props.editable || !bars.length) return -1
  const at = indexOfTask(focusTask.value)
  if (bars.some((b) => b.taskIndex === at)) return at
  const top = topRow.value * props.rowHeight
  return (bars.find((b) => b.y >= top) ?? bars[0]).taskIndex
})

/** 沒有人聽 task-click、也不能編輯：停在上面只是看提示 */
const taskRole = computed(() => (props.editable || instance?.vnode.props?.onTaskClick ? 'button' : 'img'))

/** 報讀的名稱：任務與起訖 */
function barName(i: number): string {
  const t = tasks.value[i]
  const p = placement(i)
  const l = i18n.value
  return l.chart.titled(t.label || t.key, t.milestone ? formatTime(p.start) : l.gantt.span(formatTime(p.start), formatTime(p.end - (t.end - t.displayEnd))))
}

/** 提示框是鍵盤叫出來的：畫面動了就跟著那個任務 */
let byKey = false
function onBarFocus(i: number, event: FocusEvent): void {
  focusTask.value = { key: tasks.value[i].key, index: i }
  if (!isKeyboardFocus(event)) return
  byKey = true
  followBar()
}
function onBarBlur(): void {
  if (!byKey) return
  byKey = false
  clearHover()
}
/** 提示框放在長條的下緣、看得到的那一段的中間；整條都捲出去時收起來 */
function followBar(): void {
  const i = indexOfTask(focusTask.value)
  const bar = i < 0 ? undefined : barEl(tasks.value[i].key)?.querySelector('.gantt-bar, .gantt-milestone')?.getBoundingClientRect()
  const plot = plotRef.value?.getBoundingClientRect()
  const body = bodyRef.value?.getBoundingClientRect()
  if (!bar || !plot || !body || bar.bottom < body.top || bar.top > body.bottom || bar.right < plot.left || bar.left > plot.right) return clearHover()
  onBarMove(i, { clientX: (Math.max(bar.left, plot.left) + Math.min(bar.right, plot.right)) / 2, clientY: Math.min(bar.bottom, body.bottom) })
}

/** 往那個方向的下一個任務（←→ 同一列、↑↓ 上下有任務的列裡時間最接近的）；到底了就是自己 */
function neighbourOf(i: number, key: string): number {
  const ts = tasks.value
  const shown = (r: number) => (rowGroups.value[r] ?? []).filter((j) => !hidden.value.has(statusKey(ts[j].status)))
  const row = rowIndexOf.value.get(ts[i].row) ?? 0
  const list = shown(row)
  if (key === 'Home') return list[0]
  if (key === 'End') return list[list.length - 1]
  if (key === 'ArrowLeft' || key === 'ArrowRight') return list[list.indexOf(i) + (key === 'ArrowRight' ? 1 : -1)] ?? i
  const dir = key === 'ArrowDown' ? 1 : -1
  const mid = (ts[i].start + ts[i].end) / 2
  /** 中間點離那個任務多遠（在裡面是 0） */
  const away = (j: number) => Math.max(ts[j].start - mid, mid - ts[j].end, 0)
  for (let r = row + dir; r >= 0 && r < rowDefs.value.length; r += dir) {
    const near = shown(r)
    if (near.length) return near.reduce((best, j) => (away(j) < away(best) ? j : best))
  }
  return i
}

// === 編輯：拖曳 ===
interface DragState extends TaskRef {
  type: GanttChangeType
  /** 按下時的游標位置 */
  x0: number
  y0: number
  origStart: number
  origEnd: number
  /** 預覽值 */
  start: number
  end: number
  /** 往下移了幾列 */
  rows: number
}

/** 拖曳中的預覽；只是按著還沒移動時為 null（可能只是點一下） */
const drag = shallowRef<DragState | null>(null)
/** 🔧 原本記的是第幾筆：拖到一半資料剛好更新、順序變了，放開時會改到別的任務 */
const dragIndex = computed(() => indexOfTask(drag.value))
let pressed: DragState | null = null
// 按 Esc 或手指改成捲動頁面：回到原位，不送事件
const { onPointerdown, consumeClick } = usePointerDrag<DragState>({
  start: () => pressed,
  move: onDragMove,
  end: onDragEnd,
  cancel: () => {
    drag.value = null
    clearHover()
  },
})

function onBarPointerDown(i: number, event: PointerEvent, type: GanttChangeType): void {
  const t = tasks.value[i]
  if (!props.editable || !t) return
  pressed = {
    key: t.key,
    index: i,
    type: t.milestone ? 'move' : type,
    x0: event.clientX,
    y0: event.clientY,
    origStart: t.start,
    origEnd: t.end,
    start: t.start,
    end: t.end,
    rows: 0,
  }
  onPointerdown(event)
}

function onDragMove(event: PointerEvent, d: DragState): void {
  const dx = event.clientX - d.x0
  const dy = event.clientY - d.y0
  const unit = snapUnit.value
  const minDuration = unit || 60_000
  const dt = dx * msPerPx.value
  let { origStart: start, origEnd: end } = d
  let rows = 0
  if (d.type === 'move') {
    const shift = snapDelta(dt, unit)
    start += shift
    end += shift
    if (props.allowRowChange) {
      const row = rowIndexOf.value.get(tasks.value[indexOfTask(d)]?.row) ?? 0
      rows = shiftRow(row, Math.round(dy / props.rowHeight)) - row
    }
  } else if (Math.abs(dt) >= unit / 2) {
    // 拉邊：對齊整點、整天；移動不到半個單位時維持原值（不會一碰就跳到最近的整點）
    if (d.type === 'resize-start') start = Math.min(snapEdge(start + dt, unit), end - minDuration)
    else end = Math.max(snapEdge(end + dt, unit), start + minDuration)
  }
  drag.value = { ...d, start, end, rows }
  hoverTask.value = d
  showTooltip(dragIndex.value, event)
}

function onDragEnd(): void {
  const d = drag.value
  const i = dragIndex.value
  const row = i < 0 ? -1 : placement(i).row
  drag.value = null
  clearHover()
  // 拖到一半任務被刪掉了：沒有東西可以改
  if (d && i >= 0 && (d.start !== d.origStart || d.end !== d.origEnd || d.rows)) emitChange(i, d.type, d.start, d.end, row)
}

function emitChange(i: number, type: GanttChangeType, start: number, end: number, row: number): void {
  const t = tasks.value[i]
  // 只寫日期的結束時間被算到隔天 00:00；送出時同時給「那一天」，呼叫端才能直接存回日期字串
  const shift = t.end - t.displayEnd
  emit('task-change', {
    datum: parsedRows()[t.index],
    key: t.key,
    type,
    start: new Date(start),
    end: new Date(end),
    displayEnd: new Date(end - shift),
    row: rowDefs.value[row]?.value ?? t.row,
    previous: { start: new Date(t.start), end: new Date(t.end), displayEnd: new Date(t.displayEnd), row: t.row },
  })
}

// === 編輯：鍵盤 ===

/**
 * Enter、空白鍵等同點一下，Esc 收起提示框。
 * 不能編輯時方向鍵移到別的任務；可以編輯時微調（以吸附單位為一步；不吸附時一步一小時）：
 * ←→ 移動、Shift + ←→ 調整結束、Alt + ←→ 調整開始、↑↓ 換列（allowRowChange）
 */
function onBarKeydown(i: number, event: KeyboardEvent): void {
  const t = tasks.value[i]
  // Alt + ← 平常是上一頁；可以編輯時是調整開始時間
  const resizing = props.editable && event.altKey && !event.ctrlKey && !event.metaKey
  if (!t || (isShortcut(event) && !resizing)) return
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    clearJump()
    emit('task-click', eventPayload(i))
    return
  }
  if (event.key === 'Escape') {
    // 拖曳中的 Esc 是取消拖曳；提示框已經收起來就交給外層
    if (!tooltipVisible.value || drag.value) return
    event.preventDefault()
    clearHover()
    return
  }
  if (!props.editable) {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const to = neighbourOf(i, event.key)
    if (to === i) return
    const next = tasks.value[to]
    showRow(rowIndexOf.value.get(next.row) ?? 0)
    revealTime(next.start, next.end)
    focusTask.value = { key: next.key, index: to }
    refocus(next.key)
    return
  }
  const step = snapUnit.value || 3_600_000
  let { start, end } = t
  const origRow = rowIndexOf.value.get(t.row) ?? 0
  let row = origRow
  let type: GanttChangeType = 'move'
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    const dir = event.key === 'ArrowRight' ? 1 : -1
    if (event.shiftKey && !t.milestone) {
      type = 'resize-end'
      end = Math.max(end + dir * step, start + step)
    } else if (event.altKey && !t.milestone) {
      type = 'resize-start'
      start = Math.min(start + dir * step, end - step)
    } else {
      start += dir * step
      end += dir * step
    }
  } else if ((event.key === 'ArrowUp' || event.key === 'ArrowDown') && props.allowRowChange) {
    row = Math.min(rowDefs.value.length - 1, Math.max(0, origRow + (event.key === 'ArrowDown' ? 1 : -1)))
  } else {
    return
  }
  event.preventDefault()
  if (start === t.start && end === t.end && row === origRow) return
  emitChange(i, type, start, end, row)
  refocus(t.key)
}

/** 呼叫端更新資料後，長條可能被移到別的列（DOM 節點搬家會失去焦點）—— 把焦點接回來 */
function refocus(key: string): void {
  void nextTick(() => {
    const el = barEl(key)
    if (el && document.activeElement !== el) el.focus()
  })
}
function barEl(key: string): SVGGElement | undefined {
  return Array.from(plotRef.value?.querySelectorAll<SVGGElement>('.gantt-task') ?? []).find((g) => g.dataset.key === key)
}
// 改了時間、換了列、縮放之後：提示框跟著移過去
watch(visibleBars, () => byKey && !drag.value && followBar(), { flush: 'post' })

// === 縮放（d3.zoom，只用 X 方向） ===

let zoomBehavior: d3.ZoomBehavior<SVGSVGElement, unknown> | null = null
/** 縮放中看到的時間範圍（範圍或尺寸改變後用來還原畫面） */
let lastVisible: [number, number] | null = null


/** 以水平為主的滾輪（觸控板左右滑、Shift + 滾輪）：平移時間軸，不縮放 */
function horizontalDelta(event: WheelEvent): number {
  if (event.shiftKey && event.deltaX === 0) return event.deltaY
  return Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : 0
}

function setupZoom(): void {
  const el = plotRef.value
  if (!el) return
  const w = plotWidth.value
  const h = contentHeight.value
  const [b0, b1] = zoomLimits.value.map((v) => baseX.value(new Date(v)))
  const tx0 = Math.min(0, b0)
  const tx1 = Math.max(w, b1)
  // 最小倍率：整個邊界剛好放得進繪圖區（任務都在預設範圍內時為 1）
  const kMin = Math.min(1, w > 0 ? w / (tx1 - tx0) : 1)
  // d3.zoom 把 transform 存在元素的 __zoom 上，重新綁定時不會清掉 —— 手動歸零
  d3.select(el).property('__zoom', d3.zoomIdentity)
  zoomBehavior = d3
    .zoom<SVGSVGElement, unknown>()
    .scaleExtent([kMin, Math.max(1, props.maxZoomScale)])
    .extent([[0, 0], [w, h]])
    .translateExtent([[tx0, 0], [tx1, h]])
    // 🔧 d3 預設按住 Ctrl 時滾輪量 ×10（為了觸控板捏合的小增量），但這裡的滾輪縮放本來就要按 Ctrl ——
    //    一般滑鼠滾一格就放大 4 倍。只有小增量（捏合）才 ×10
    .wheelDelta((event: WheelEvent) => {
      const unit = event.deltaMode === 1 ? 0.05 : event.deltaMode ? 1 : 0.002
      const pinch = event.ctrlKey && event.deltaMode === 0 && Math.abs(event.deltaY) < 50
      return -event.deltaY * unit * (pinch ? 10 : 1)
    })
    .filter((event: Event) => {
      if (!props.enableZoom) return false
      if (event.type === 'wheel') {
        const we = event as WheelEvent
        return horizontalDelta(we) === 0 && wheelModifierPressed(we, props.wheelZoomModifier)
      }
      if (event.type === 'dblclick') return false // 雙擊改為重設縮放
      // 可編輯時，在任務上按下是拖曳任務，不是平移
      if (props.editable && (event.target as Element | null)?.closest?.('.gantt-task')) return false
      return !(event as MouseEvent).button
    })
    .on('zoom', (event: d3.D3ZoomEvent<SVGSVGElement, unknown>) => {
      // 拖曳平移中不顯示提示（只是點一下不算，點擊時提示框照常留著）
      if (event.sourceEvent?.type === 'mousemove') {
        panning = true
        clearHover()
      }
      // 只取 X 方向：列的位置由垂直捲動決定
      zoomTransform.value = d3.zoomIdentity.translate(event.transform.x, 0).scale(event.transform.k)
      lastVisible = isZoomed.value ? (xScale.value.domain().map((d) => d.getTime()) as [number, number]) : null
      emit('zoom-change', { timeDomain: xScale.value.domain() as [Date, Date], scale: event.transform.k })
    })
    .on('end', () => {
      panning = false
    })
  // 只有左右方向：手指上下滑一律交給頁面（或圖裡的捲動區）
  d3.select(el).call(zoomBehavior).on('dblclick.zoom', null).call(letPageScroll, 'zoom')
}

const liveText = ref('')
/** ＋ − 縮放（以停著的任務為中心，沒有時用正中間）、0 重設；Esc 收起提示框之後再按是重設縮放 */
function onKeydown(event: KeyboardEvent): void {
  if (!props.enableZoom || isInnerKey(event) || isShortcut(event) || drag.value) return
  const k = event.key === 'Escape' ? (isZoomed.value ? Infinity : null) : zoomFactor(event.key)
  const el = plotRef.value
  if (k === null || !el || !zoomBehavior) return
  event.preventDefault()
  // 已經看得到全部、或已經放到最大：沒有事做，也不通知
  if (k > 1 ? !isZoomed.value : zoomTransform.value.k >= zoomBehavior.scaleExtent()[1]) return
  if (k === Infinity) resetZoom()
  else {
    const t = (event.target as Element).closest('.gantt-task') ? tasks.value[indexOfTask(focusTask.value)] : undefined
    const inPlot = (v: number) => Math.min(plotWidth.value, Math.max(0, xScale.value(new Date(v))))
    d3.select(el).call(zoomBehavior.scaleBy, 1 / k, [t ? (inPlot(t.start) + inPlot(t.end)) / 2 : plotWidth.value / 2, 0])
  }
  const l = i18n.value.chart
  const [a, b] = xScale.value.domain()
  liveText.value = isZoomed.value ? l.zoomedTo(formatTime(a.getTime()), formatTime(b.getTime())) : l.zoomedOut
}

/** 水平滾輪平移；已經到底（平移不動）時不攔截，交還給頁面 */
function onWheel(event: WheelEvent): void {
  if (!props.enableZoom || !zoomBehavior || !plotRef.value) return
  const dx = horizontalDelta(event)
  if (dx === 0) return
  const before = zoomTransform.value.x
  d3.select(plotRef.value).call(zoomBehavior.translateBy, -dx / zoomTransform.value.k, 0)
  if (zoomTransform.value.x !== before) event.preventDefault()
}

/** 回到預設範圍 */
function resetZoom(): void {
  if (plotRef.value && zoomBehavior) {
    d3.select(plotRef.value).call(zoomBehavior.transform, d3.zoomIdentity)
  }
  zoomTransform.value = d3.zoomIdentity
  lastVisible = null
  emit('zoom-reset')
}

/**
 * 繪圖區大小或範圍改變：舊的 transform 是像素位移，已經對不上，要重設邊界。
 * 🔧 縮放中時還原原本看到的時間範圍 —— 否則拖曳改了排程（資料範圍變大）、或視窗縮放，畫面就跳回全覽
 */
watch(
  () => [plotWidth.value, contentHeight.value, baseDomain.value[0], baseDomain.value[1], zoomLimits.value[0], zoomLimits.value[1]],
  () => {
    const el = plotRef.value
    if (!el) return
    const keep = isZoomed.value ? lastVisible : null
    if (zoomBehavior) d3.select(el).on('.zoom', null)
    zoomTransform.value = d3.zoomIdentity
    lastVisible = null
    setupZoom()
    if (!keep || !zoomBehavior || plotWidth.value <= 0) return
    // 🔧 換成完全不同時段的排程：原本那一段什麼都沒有，回到全覽（資料一時是空的不算）
    const [first, last] = props.timeDomain ? zoomLimits.value : timeExtent(tasks.value, 0, todayTime.value)
    if (tasks.value.length && (keep[1] <= first || keep[0] >= last)) {
      emit('zoom-reset')
      return
    }
    const bx = baseX.value
    const span = bx(new Date(keep[1])) - bx(new Date(keep[0]))
    if (span > 0) {
      const k = plotWidth.value / span
      d3.select(el).call(zoomBehavior.transform, d3.zoomIdentity.translate(-k * bx(new Date(keep[0])), 0).scale(k))
    }
  }
)

// === 對外方法 ===

/** 捲到某一列（放在最上面）；找不到時回傳 false */
function scrollToRow(row: string | number): boolean {
  const r = rowDefs.value.findIndex((d) => d.value === String(row))
  if (r < 0) return false
  if (bodyRef.value) {
    bodyRef.value.scrollTop = r * props.rowHeight
    scrollTop.value = bodyRef.value.scrollTop
  }
  return true
}

/** 鍵盤移到某一列：剛好捲到整列看得到 */
function showRow(r: number): void {
  const body = bodyRef.value
  if (!body || props.autoHeight) return
  const top = r * props.rowHeight
  const viewH = body.clientHeight || effectiveHeight.value
  if (top < body.scrollTop) body.scrollTop = top
  else if (top + props.rowHeight > body.scrollTop + viewH) body.scrollTop = top + props.rowHeight - viewH
  scrollTop.value = body.scrollTop
}

/**
 * 讓某個任務出現在畫面上：列捲進視窗；任務在目前的時間範圍外時，把它移到中間。
 * 找不到時回傳 false。
 */
function scrollToTask(key: string | number): boolean {
  const i = tasks.value.findIndex((t) => t.key === String(key))
  if (i < 0) return false
  const t = tasks.value[i]
  const r = rowDefs.value.findIndex((d) => d.value === t.row)
  const body = bodyRef.value
  if (body && r >= 0) {
    const top = r * props.rowHeight
    const viewH = body.clientHeight || effectiveHeight.value
    if (top < body.scrollTop || top + props.rowHeight > body.scrollTop + viewH) {
      body.scrollTop = Math.max(0, top - (viewH - props.rowHeight) / 2)
      scrollTop.value = body.scrollTop
    }
  }
  revealTime(t.start, t.end)
  return true
}

/** 這段時間完全在畫面外時，把它移到中間 */
function revealTime(start: number, end: number): void {
  const [d0, d1] = xScale.value.domain().map((d) => d.getTime())
  if ((end >= d0 && start <= d1) || !plotRef.value || !zoomBehavior) return
  const mid = baseX.value(new Date((start + end) / 2))
  d3.select(plotRef.value).call(zoomBehavior.translateTo, mid, contentHeight.value / 2)
}

// === 生命週期 ===

/** 註冊監聽的元素（卸載時 template ref 已是 null，要記住元素本身才移除得掉） */
let plotEl: SVGSVGElement | null = null

onMounted(() => {
  measureGutter()
  if ((props.showToday || props.showOverdue) && !Number.isFinite(parseTime(props.today))) {
    nowTimer = setInterval(() => {
      now.value = Date.now()
    }, 60_000)
  }

  plotEl = plotRef.value
  plotEl?.addEventListener('dblclick', resetZoom)
  plotEl?.addEventListener('wheel', onWheel, { passive: false })
  setupZoom()

  emit('chart-ready', { width: effectiveWidth.value, height: effectiveHeight.value })
})

onUnmounted(() => {
  // 1. 「今天」的計時器
  if (nowTimer) {
    clearInterval(nowTimer)
    nowTimer = null
  }
  // 2. d3.zoom（實例事件）
  if (plotEl) d3.select(plotEl).on('.zoom', null)
  zoomBehavior = null
  // 3. DOM 事件
  plotEl?.removeEventListener('dblclick', resetZoom)
  plotEl?.removeEventListener('wheel', onWheel)
  plotEl = null
})

defineExpose({
  resetZoom,
  scrollToRow,
  scrollToTask,
  containerRef,
  /** 關鍵路徑、逾期、同列重疊的任務鍵（需要開對應的 show*） */
  checks: () => ({
    critical: criticalPath.value.map((i) => tasks.value[i].key),
    overdue: overdue.value.map((i) => tasks.value[i].key),
    conflicts: conflicts.value.map((c) => ({ first: tasks.value[c.first].key, second: tasks.value[c.second].key, start: new Date(c.start), end: new Date(c.end) })),
  }),
  /** 跳到下一個（1）或上一個（−1）逾期任務（'overdue'）或重疊的地方（'conflict'） */
  jumpCheck,
})
</script>

<style scoped>
.gantt-chart {
  position: relative;
  box-sizing: border-box;
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
}

.gantt-body.is-scrollable {
  overflow-x: hidden;
  overflow-y: auto;
  /* 捲軸寬度固定保留：有沒有捲軸，時間軸和長條都對得齊 */
  scrollbar-gutter: stable;
}

.gantt-axis,
.gantt-plot {
  overflow: hidden;
  user-select: none;
}

.gantt-surface {
  fill: transparent;
}

.gantt-plot.is-zoomed {
  cursor: grab;
}

.gantt-plot.is-zoomed:active {
  cursor: grabbing;
}

.gantt-axis-line {
  stroke: rgb(var(--t-stroke-medium));
  shape-rendering: crispEdges;
}

.gantt-upper-label {
  font-size: 12px;
  font-weight: 600;
  fill: rgb(var(--t-content-primary));
}

.gantt-lower-label {
  font-size: 11px;
  fill: rgb(var(--t-content-secondary));
}

.gantt-stripe {
  fill: rgb(var(--t-surface-secondary));
}

.gantt-row-sep {
  stroke: rgb(var(--t-stroke-light));
  shape-rendering: crispEdges;
}

.gantt-grid line {
  stroke: rgb(var(--t-stroke-light));
  shape-rendering: crispEdges;
}

.gantt-grid line.is-major {
  stroke: rgb(var(--t-stroke-medium));
}

.gantt-task {
  cursor: pointer;
  outline: none;
}

.gantt-task.is-editable {
  cursor: grab;
}

.gantt-task.is-dragging {
  cursor: grabbing;
  opacity: 0.85;
}

.gantt-handle {
  fill: transparent;
  cursor: ew-resize;
}

/* 手指沒有滑鼠準：把手往長條外面加寬 */
@media (pointer: coarse) {
  .gantt-handle {
    width: 16px;
  }

  .gantt-handle.is-start {
    transform: translateX(-10px);
  }
}

.gantt-nonworking rect {
  fill: rgb(var(--t-stroke-light));
  opacity: 0.5;
}

.gantt-link {
  fill: none;
  stroke: rgb(var(--t-content-tertiary));
  stroke-width: 1.25;
}

.gantt-link.is-active {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1.75;
}

.gantt-link.is-violated {
  stroke: rgb(var(--t-danger));
}

.gantt-arrow path {
  fill: rgb(var(--t-content-tertiary));
}

.gantt-arrow.is-violated path {
  fill: rgb(var(--t-danger));
}

.gantt-bar,
.gantt-milestone {
  stroke: transparent;
  stroke-width: 2;
}

.gantt-task.is-hovered .gantt-bar,
.gantt-task.is-hovered .gantt-milestone {
  stroke: rgb(var(--t-content-secondary));
}

.gantt-task.is-highlighted .gantt-bar,
.gantt-task.is-highlighted .gantt-milestone {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 2.5;
}

/* 關鍵路徑：深色外框 */
.gantt-task.is-critical .gantt-bar,
.gantt-task.is-critical .gantt-milestone {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 1.75;
}

.gantt-critical-swatch {
  border: 2px solid rgb(var(--t-content-primary));
}

.gantt-task.is-overdue .gantt-bar,
.gantt-task.is-overdue .gantt-milestone {
  stroke: rgb(var(--t-danger));
  stroke-width: 2;
}

/* ‹ › 跳到的、呼叫端標出的任務：外框更粗，和關鍵路徑分得開 */
.gantt-task.is-critical.is-highlighted .gantt-bar,
.gantt-task.is-overdue.is-highlighted .gantt-bar,
.gantt-task.is-critical.is-highlighted .gantt-milestone,
.gantt-task.is-overdue.is-highlighted .gantt-milestone {
  stroke: rgb(var(--t-content-primary));
  stroke-width: 3.5;
}

/* 鍵盤焦點蓋過所有狀態的外框 */
.gantt-task.gantt-task:focus-visible .gantt-bar,
.gantt-task.gantt-task:focus-visible .gantt-milestone {
  stroke: rgb(var(--t-stroke-focus));
  stroke-width: 3;
}

.gantt-link.is-critical {
  stroke-width: 2.25;
}

.gantt-link.is-critical:not(.is-violated) {
  stroke: rgb(var(--t-content-primary));
}

.gantt-task.is-dim,
.gantt-link.is-dim {
  opacity: 0.3;
}

.gantt-overdue-tail {
  stroke: rgb(var(--t-danger));
  stroke-width: 2;
  stroke-dasharray: 2 3;
}

.gantt-conflict {
  fill: rgb(var(--t-danger) / 0.35);
  stroke: rgb(var(--t-danger));
  stroke-width: 1.5;
  pointer-events: none;
}

.gantt-progress-track {
  opacity: 0.3;
}

.gantt-progress {
  opacity: 0.9;
}

.gantt-bar-label {
  font-size: 12px;
  pointer-events: none;
  user-select: none;
}

.gantt-today {
  stroke: rgb(var(--t-danger));
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
  pointer-events: none;
}

.gantt-today-marker rect {
  fill: rgb(var(--t-danger-solid));
}

.gantt-today-marker text {
  font-size: 10px;
  fill: rgb(var(--t-content-on-solid));
}

.gantt-row-label {
  box-sizing: border-box;
}

.gt-link {
  border-radius: 0.25rem;
  padding: 0 0.25rem;
  color: rgb(var(--t-accent));
}

@media (hover: hover) and (pointer: fine) {
  .gt-link:hover {
    text-decoration: underline;
  }
}

.gt-link:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: 1px;
}
</style>
