<template>
  <div ref="containerRef" class="yield-funnel flex flex-col gap-3 sr-only-parent" :style="props.autoResize ? { width: '100%' } : { width: `${props.width}px` }">
    <div v-if="props.title || result.rty !== null" class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 v-if="props.title" class="text-sm font-semibold text-content-primary">{{ props.title }}</h3>
      <p v-if="result.rty !== null" class="funnel-rty text-sm text-content-secondary">
        {{ i18n.funnel.rty }}
        <strong class="text-base tabular-nums text-content-primary">{{ pctText(result.rty) }}</strong>
      </p>
    </div>

    <p v-if="!result.rows.length" class="py-6 text-center text-sm text-content-tertiary">{{ props.emptyText ?? i18n.funnel.empty }}</p>

    <ol v-else class="flex flex-col" :aria-label="focusable ? listLabel : undefined" @keydown="onKeydown" @mouseleave="clearHover">
      <li v-for="(row, i) in result.rows" :key="names[i]" class="funnel-step" :data-key="names[i]" :data-selected="isSelected(row) ? '' : undefined">
        <!-- 兩站之間：這一站的良率與損失（移到這裡時，上一站的提示框要收起來） -->
        <div
          v-if="i > 0"
          class="funnel-link flex flex-wrap items-center gap-x-2 gap-y-0.5 py-1 text-xs tabular-nums"
          :style="{ paddingLeft: props.align === 'center' ? undefined : `${props.labelWidth + 12}px`, justifyContent: props.align === 'center' ? 'center' : undefined }"
          @mouseenter="clearHover"
        >
          <span aria-hidden="true" class="text-content-tertiary">↓</span>
          <span class="whitespace-nowrap text-content-secondary">{{ i18n.funnel.stepYield }} {{ row.stepYield === null ? '—' : pctText(row.stepYield) }}</span>
          <span v-if="row.loss > 0" class="whitespace-nowrap" :class="isWorst(i) ? 'font-medium' : 'text-content-tertiary'" :style="isWorst(i) ? { color: chartTheme.danger } : undefined">
            {{ i18n.funnel.loss(fmt(row.loss)) }}
          </span>
          <span
            v-if="isWorst(i)"
            class="funnel-worst whitespace-nowrap rounded px-1.5 py-px text-[11px] font-medium"
            :style="{ color: chartTheme.danger, boxShadow: `inset 0 0 0 1px ${chartPalette.critical}` }"
          >{{ i18n.funnel.worst }}</span>
        </div>

        <div class="relative" @mouseenter="show(i)">
          <component
            :is="interactive ? 'button' : 'div'"
            :type="interactive ? 'button' : undefined"
            class="funnel-row grid w-full items-center gap-x-3 rounded-sm text-left"
            :class="[
              interactive ? 'cursor-pointer hover:bg-surface-tertiary' : '',
              focusable ? 'focus:outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--t-stroke-focus))]' : '',
            ]"
            :style="{
              gridTemplateColumns: `${props.labelWidth}px minmax(0, 1fr) auto`,
              opacity: anySelected && !isSelected(row) ? 0.5 : 1,
              boxShadow: isSelected(row) ? `0 0 0 2px ${chartTheme.text}` : undefined,
            }"
            :tabindex="focusable ? (names[i] === tabKey ? 0 : -1) : undefined"
            :aria-label="rowLabel(row, i)"
            :aria-pressed="props.selectable !== 'none' ? isSelected(row) : undefined"
            @click="onRowClick(i)"
            @focus="onFocus(i)"
            @blur="clearHover"
          >
            <span class="truncate text-sm text-content-primary" :class="{ 'font-semibold': isSelected(row) }" :title="row.label">{{ row.label }}</span>
            <span class="relative flex" :style="{ height: `${trackHeight}px`, justifyContent: props.align === 'center' ? 'center' : 'flex-start' }" aria-hidden="true">
              <span
                class="funnel-bar block h-full rounded-sm"
                :style="{ width: pct(row.count / maxCount), background: barColor, minWidth: row.count > 0 ? '2px' : '0' }"
              ></span>
            </span>
            <span class="flex min-w-[5.5rem] flex-col items-end leading-tight tabular-nums">
              <span class="text-sm font-semibold text-content-primary">{{ fmt(row.count) }}<span v-if="props.unit" class="ml-0.5 text-xs font-normal text-content-tertiary">{{ props.unit }}</span></span>
              <span v-if="i > 0" class="text-xs text-content-tertiary">{{ i18n.funnel.cumulative }} {{ row.cumulative === null ? '—' : pctText(row.cumulative) }}</span>
            </span>
          </component>

          <!-- 提示框：只在滑到 / 聚焦的那一站畫 -->
          <template v-if="tooltipVisible && cur === i">
            <slot name="tooltip" :tooltip-data="tooltipData" :tooltip-visible="tooltipVisible">
              <div
                v-if="props.enableTooltip && tooltipData"
                v-tip.outside
                class="pointer-events-none absolute z-10 whitespace-nowrap rounded-md border border-stroke-light bg-surface-primary px-2.5 py-1.5 text-xs shadow-lg"
                :style="{ left: `${props.labelWidth + 12}px`, bottom: 'calc(100% + 4px)', '--tip-x': '50%' }"
                role="tooltip"
                data-tooltip
                data-export-ignore
              >
                <div class="font-medium text-content-primary">{{ row.label }}</div>
                <div class="tabular-nums text-content-primary">{{ fmt(row.count) }}{{ props.unit }}</div>
                <template v-if="i > 0">
                  <div class="tabular-nums text-content-secondary">
                    {{ i18n.funnel.stepYield }} {{ row.stepYield === null ? '—' : pctText(row.stepYield) }}{{ i18n.funnel.separator }}{{ i18n.funnel.cumulative }} {{ row.cumulative === null ? '—' : pctText(row.cumulative) }}
                  </div>
                  <div v-if="row.loss > 0" class="tabular-nums" :style="{ color: isWorst(i) ? chartTheme.danger : undefined }">
                    {{ i18n.funnel.lossShare(fmt(row.loss), pctText(row.lossShare)) }}
                  </div>
                  <div v-if="tooltipData.rtyIfFixed !== null" class="tabular-nums" :style="{ color: chartTheme.success }">{{ i18n.funnel.ifFixed(pctText(tooltipData.rtyIfFixed)) }}</div>
                </template>
              </div>
            </slot>
          </template>
        </div>
      </li>
    </ol>
    <!-- 選取的站都改善到 100% 時的直通率（what-if）：寫在下方，點選時各站不會往下掉 -->
    <p v-if="whatIf !== null" class="funnel-what-if text-sm tabular-nums" :style="{ color: chartTheme.success }">{{ i18n.funnel.whatIf(pctText(whatIf)) }}</p>
    <p class="sr-only" aria-live="polite">{{ liveText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, getCurrentInstance, nextTick, ref, watch } from 'vue'
import { chartPalette, chartTheme } from './chartTheme'
import { useFrameRows } from './composables/useFrameHeight'
import { useFollowKeys } from './composables/useFollowItem'
import { useItemCursor } from './composables/useItemCursor'
import { useKeepFocus } from './composables/useKeepFocus'
import { useTooltipFit } from './composables/useTooltipFit'
import { useTouchHover } from './composables/useTouchHover'
import { computeFunnel, funnelWhatIf, type FunnelRow, type FunnelStep } from './utils/bullet'
import { numberText } from './utils/numberText'
import { uniqueKeys } from './utils/trackItems'
import { useLocale } from '../shared/config'
import { isShortcut } from '../shared/typing'
import { maxOf } from './utils/extent'

/**
 * YieldFunnel —— 良率漏斗（各站剩下多少）
 *
 * 依製程順序列出每一站通過後的數量：長條寬度是數量、兩站之間標出站良率與損失數，
 * 標題列是直通率（RTY = 最後一站 / 投入）。損失最多的那一站以紅字與「最大損失」標籤標出 ——
 * 改善要先從那一站下手。
 *
 * - align：'left' 長條靠左（好比較長度）；'center' 置中（漏斗外觀）
 * - 綁 @step-click 時每一站變成按鈕（點下去看該站的不良明細）
 * - 滑過或聚焦一站顯示提示框：站良率、累計、損失與佔總損失比例，以及「這站改善到 100% 時直通率會變多少」
 * - selectable：點站選取（v-model:selected-keys），下方顯示「選取的站都改善到 100% 時」的直通率
 * - 整張圖只有一個 Tab 停點，↑ ↓ / Home / End 逐站、Esc 關閉提示
 */

/** tooltip 插槽拿到的資料 */
export interface YieldFunnelTooltip {
  step: FunnelStep
  row: FunnelRow
  index: number
  /** 這一站良率改善到 100% 時的直通率；第一站或沒有損失時為 null */
  rtyIfFixed: number | null
}

interface YieldFunnelProps {
  /** 依製程順序；第一站的 count 是投入數 */
  steps: FunnelStep[]
  title?: string
  unit?: string
  align?: 'left' | 'center'
  /** 標出損失最多的站 */
  highlightWorst?: boolean
  /** 長條顏色；不給時用主色 */
  color?: string
  width?: number
  autoResize?: boolean
  labelWidth?: number
  barHeight?: number
  /** 百分比小數位數 */
  percentDigits?: number
  valueFormat?: ((value: number) => string) | null
  emptyText?: string
  /** 滑過或聚焦一站時顯示提示框（tooltip 插槽不受影響） */
  enableTooltip?: boolean
  /** 點站選取：單選或複選；選取的站會算「改善到 100%」的直通率 */
  selectable?: 'none' | 'single' | 'multiple'
  /** 選取的站（key，沒給 key 時是位置；可 v-model:selected-keys） */
  selectedKeys?: string[]
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const i18n = useLocale()
const props = withDefaults(defineProps<YieldFunnelProps>(), {
  title: '',
  unit: '',
  align: 'left',
  highlightWorst: true,
  color: undefined,
  width: 520,
  autoResize: false,
  labelWidth: 96,
  barHeight: 24,
  percentDigits: 1,
  valueFormat: null,
  emptyText: undefined,
  enableTooltip: true,
  selectable: 'none',
  selectedKeys: () => [],
})

const emit = defineEmits<{
  (e: 'step-click', step: FunnelStep, row: FunnelRow): void
  (e: 'step-hover', step: FunnelStep | null, row: FunnelRow | null): void
  (e: 'update:selectedKeys', keys: string[]): void
}>()

const containerRef = ref<HTMLElement | null>(null)
useTouchHover(containerRef, { clear: clearHover })
const instance = getCurrentInstance()
const clickable = computed(() => !!instance?.vnode.props?.onStepClick)
const interactive = computed(() => clickable.value || props.selectable !== 'none')
const focusable = computed(() => props.enableTooltip || interactive.value)

const result = computed(() => computeFunnel(props.steps))
const maxCount = computed(() => maxOf(result.value.rows.map((r) => r.count), 1))
/** 長條的粗細：在 ChptChartFrame 裡有剩的高度時加粗，其他地方就是 barHeight */
const trackHeight = useFrameRows(props, { prop: 'barHeight', rowHeight: () => props.barHeight, minRow: () => props.barHeight, rows: () => result.value.rows.length })

const isWorst = (i: number) => props.highlightWorst && i === result.value.worstIndex

/** 所有長條同一個顏色：寬度才是重點；最大損失用文字與標籤標出，不靠長條換色 */
const barColor = computed(() => props.color ?? chartPalette.primary)

const fmt = (v: number) => (props.valueFormat ? props.valueFormat(v) : numberText(v, 6, 0, 6))
const pct = (r: number) => `${(Math.max(0, Math.min(1, r)) * 100).toFixed(3)}%`
const pctText = (r: number) => `${(r * 100).toFixed(props.percentDigits)}%`

function rowLabel(row: FunnelRow, i: number): string {
  const parts = [row.label, `${fmt(row.count)}${props.unit}`]
  if (row.stepYield !== null) parts.push(`${i18n.value.funnel.stepYield} ${pctText(row.stepYield)}`)
  if (row.loss > 0) parts.push(i18n.value.funnel.loss(fmt(row.loss)))
  if (row.cumulative !== null && row.stepYield !== null) parts.push(`${i18n.value.funnel.cumulative} ${pctText(row.cumulative)}`)
  if (isWorst(i)) parts.push(i18n.value.funnel.worst)
  return parts.join(', ')
}

// === 選取與 what-if ===
const selected = ref(new Set(props.selectedKeys))
watch(
  () => props.selectedKeys,
  (keys) => {
    selected.value = new Set(keys)
  }
)
useFollowKeys({
  items: () => props.steps,
  selected,
  model: { name: 'selectedKeys', given: () => props.selectedKeys },
  moved: (keys) => emit('update:selectedKeys', keys),
})
const isSelected = (row: FunnelRow) => selected.value.has(row.key)
const anySelected = computed(() => result.value.rows.some((r) => selected.value.has(r.key)))
const whatIf = computed(() => {
  if (!anySelected.value) return null
  const idx = result.value.rows.map((r, i) => (selected.value.has(r.key) ? i : -1)).filter((i) => i > 0)
  return idx.length ? funnelWhatIf(result.value, idx) : null
})

// === 提示框與鍵盤 ===
/** 每一站的名稱：沒給 key 時用標題。位置不能當名稱，資料重新排過後就是別站了 */
const names = computed(() => uniqueKeys(props.steps.map((s) => s.key ?? s.label)))
const cur = useItemCursor(() => names.value, clearHover)
const vTip = useTooltipFit()
useKeepFocus()
const tooltipVisible = ref(false)
const liveText = ref('')
const rovingKey = ref<string | null>(null)
const tabKey = computed(() => (rovingKey.value !== null && names.value.includes(rovingKey.value) ? rovingKey.value : (names.value[0] ?? null)))
const tooltipData = computed<YieldFunnelTooltip | null>(() => {
  const i = cur.value
  const row = i === null ? undefined : result.value.rows[i]
  if (i === null || !row) return null
  return { step: props.steps[i], row, index: i, rtyIfFixed: i > 0 && row.loss > 0 ? funnelWhatIf(result.value, [i]) : null }
})
const listLabel = computed(() => `${props.title || i18n.value.funnel.title}${i18n.value.funnel.separator}${i18n.value.funnel.keyHint}`)

function show(i: number): void {
  const row = result.value.rows[i]
  if (!row) return
  if (cur.value === i && tooltipVisible.value) return
  cur.value = i
  tooltipVisible.value = true
  emit('step-hover', props.steps[i], row)
}
function onFocus(i: number): void {
  rovingKey.value = names.value[i] ?? null
  show(i)
}
function clearHover(): void {
  if (!tooltipVisible.value) return
  tooltipVisible.value = false
  emit('step-hover', null, null)
}

function onRowClick(i: number): void {
  const row = result.value.rows[i]
  if (!row || !interactive.value) return
  if (clickable.value) emit('step-click', props.steps[i], row)
  if (props.selectable === 'none') return
  const was = selected.value.has(row.key)
  let next: Set<string>
  if (props.selectable === 'single') next = was ? new Set() : new Set([row.key])
  else {
    next = new Set(selected.value)
    if (was) next.delete(row.key)
    else next.add(row.key)
  }
  selected.value = next
  emit('update:selectedKeys', [...next])
  const l = i18n.value.funnel
  liveText.value = `${row.label}${l.separator}${was ? l.unselected : l.isSelected}`
  // 選取改變後播報 what-if 結果
  void nextTick(() => {
    if (whatIf.value !== null) liveText.value += `${l.separator}${l.whatIf(pctText(whatIf.value))}`
  })
}

function focusIndex(i: number): void {
  const name = names.value[i]
  if (name === undefined) return
  rovingKey.value = name
  void nextTick(() => {
    const el = containerRef.value?.querySelector<HTMLElement>(`.funnel-step[data-key="${CSS.escape(name)}"] .funnel-row`)
    el?.focus()
    // 🔧 有些環境 focus 不會觸發事件：直接顯示
    if (!el || document.activeElement !== el) show(i)
  })
}

function onKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const n = result.value.rows.length
  if (!n || !focusable.value) return
  const i = cur.value ?? -1
  let next: number
  switch (event.key) {
    case 'ArrowDown':
      next = i < 0 ? 0 : Math.min(n - 1, i + 1)
      break
    case 'ArrowUp':
      next = i < 0 ? 0 : Math.max(0, i - 1)
      break
    case 'Home':
      next = 0
      break
    case 'End':
      next = n - 1
      break
    case 'Escape':
      if (!tooltipVisible.value) return
      event.preventDefault()
      clearHover()
      return
    default:
      return
  }
  event.preventDefault()
  focusIndex(next)
}
</script>
