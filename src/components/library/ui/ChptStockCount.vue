<template>
  <div ref="root" class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-stock-count>
    <!-- 進度 -->
    <div class="flex flex-col gap-1.5" data-stock-count-summary>
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
        <span class="text-sm text-content-secondary">
          {{ t.progressLabel }}
          <strong class="text-lg tabular-nums text-content-primary" data-stock-count-progress>{{ summary.counted }}</strong>
          / {{ summary.total }}
        </span>
        <span v-if="!blind" class="flex flex-wrap gap-x-3 gap-y-1 text-xs" data-stock-count-chips>
          <span class="text-success">{{ t.status.match }} {{ summary.match }}</span>
          <span v-if="tolerance" class="text-content-secondary">{{ t.status.within }} {{ summary.within }}</span>
          <span :class="summary.over ? 'text-warning' : 'text-content-secondary'">{{ t.status.over }} {{ summary.over }}</span>
          <span :class="summary.short ? 'text-danger' : 'text-content-secondary'">{{ t.status.short }} {{ summary.short }}</span>
        </span>
      </div>
      <ChptProgress :model-value="progressPct" :stroke-width="6" :show-label="false" :aria-label="t.progress(summary.counted, summary.total)" />
    </div>

    <!-- 工具列 -->
    <div class="flex flex-wrap items-center gap-2">
      <div class="w-full sm:w-auto">
        <ChptSegmented v-model="filter" :options="filterOptions" size="sm" block :aria-label="t.filterLabel" />
      </div>
      <form class="flex min-w-0 flex-1 gap-2" role="search" @submit.prevent="submitQuery">
        <div class="min-w-0 flex-1">
          <ChptInput
            v-model="query"
            code
            size="sm"
            full-width
            prefix-icon="search"
            :placeholder="t.searchPlaceholder"
            :aria-label="t.searchPlaceholder"
            clearable
            data-stock-count-search
          />
        </div>
      </form>
      <ChptButton v-if="exportable" size="sm" is-outline icon="download" :disabled="!items.length" data-stock-count-export @click="exportFile">{{ t.export }}</ChptButton>
    </div>

    <!-- 清單 -->
    <ul
      v-if="visible.length"
      ref="listEl"
      class="flex flex-col divide-y divide-stroke-light overflow-y-auto rounded-lg border border-stroke-light"
      :style="{ maxHeight }"
      :aria-label="t.listLabel(visible.length)"
      data-stock-count-list
    >
      <template v-for="{ key, gap, row, index } in shown.items" :key="key">
        <li v-if="gap" v-bind="gap"></li>
        <li
          v-else
          class="grid items-center gap-x-3 gap-y-1.5 px-3 py-2 transition-colors"
          :class="[gridClass, row.item.code === activeCode ? 'bg-primary/10' : '']"
          :data-stock-count-row="row.item.code"
          :data-status="row.variance.status"
          :data-window-row="shown.long ? index : undefined"
          :aria-setsize="shown.long ? visible.length : undefined"
          :aria-posinset="shown.long ? index + 1 : undefined"
        >
          <div class="col-span-2 min-w-0 sm:col-span-1">
            <div class="flex min-w-0 items-baseline gap-2">
              <span class="truncate font-mono text-sm font-medium text-content-primary">{{ row.item.code }}</span>
              <span v-if="row.item.location" class="shrink-0 rounded bg-surface-tertiary px-1.5 text-xs text-content-secondary">{{ row.item.location }}</span>
            </div>
            <div v-if="row.item.name" class="truncate text-xs text-content-secondary">{{ row.item.name }}</div>
          </div>
          <div v-if="!blind" class="text-sm tabular-nums text-content-secondary sm:text-right" data-stock-count-system>
            <span class="mr-1 sm:hidden">{{ t.system }}</span>{{ fmt(row.item.systemQty) }}
          </div>
          <ChptInputNumber
            :class="blind ? '' : 'col-start-2 row-start-2 sm:col-start-auto sm:row-start-auto'"
            size="sm"
            full-width
            :model-value="row.counted"
            :min="0"
            :precision="decimals || undefined"
            :unit="row.item.unit"
            :disabled="disabled"
            :aria-label="t.countedLabel(row.item.code)"
            data-stock-count-input
            @update:model-value="(v) => setCount(row.item.code, v)"
          />
          <div v-if="!blind" class="col-span-2 text-xs sm:col-span-1 sm:text-right" :class="statusClass[row.variance.status]" data-stock-count-variance>
            {{ varianceText(row.variance) }}
          </div>
        </li>
      </template>
    </ul>
    <p v-else class="rounded-lg border border-dashed border-stroke-default p-4 text-center text-sm text-content-secondary" data-stock-count-empty>
      {{ items.length ? t.noMatch : t.empty }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptProgress from './ChptProgress.vue'
import ChptSegmented from './ChptSegmented.vue'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import { exportCsv } from '../shared/exportData'
import {
  findStockItem,
  stockVariance,
  summarizeStockCount,
  type StockCountSummary,
  type StockCounts,
  type StockItem,
  type StockTolerance,
  type StockVariance,
} from '../shared/stockCount'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'
import { useRowWindow } from '../shared/useRowWindow'

/**
 * ChptStockCount（CHPT 主題） - 盤點
 *
 * 依儲位清單逐項輸入實盤數量，和帳面比對：
 * - 相符 / 容差內 / 盤盈 / 盤虧 / 未盤，即時統計與進度
 * - 掃描槍掃料號（或箱碼等其他條碼）：`scan-mode="locate"` 跳到該項並把游標放進數量欄；
 *   `increment` 每掃一次 +1（逐件點數）；掃到清單外的料號會警示
 * - `blind` 盲盤：不顯示帳面數量與差異，避免照抄帳面
 * - 篩選未盤、異常；搜尋料號、品名、儲位；匯出 CSV（盲盤時不含帳面與差異）
 * - 全部盤完送出 `complete`
 */

type Filter = 'all' | 'pending' | 'exceptions' | 'counted'

interface ChptStockCountProps {
  /** 盤點清單 */
  items: StockItem[]
  /** 實盤數量（料號 → 數量） */
  modelValue?: StockCounts
  /** 容差；null 表示要完全相符 */
  tolerance?: StockTolerance | null
  /** 盲盤（不顯示帳面數量與差異） */
  blind?: boolean
  /** 掃描：locate 跳到該項；increment 每掃一次 +1 */
  scanMode?: 'locate' | 'increment'
  /** 整頁監聽掃描槍 */
  listen?: boolean
  /** 小數位數 */
  decimals?: number
  /** 清單最大高度（CSS） */
  maxHeight?: string
  /** 顯示匯出按鈕 */
  exportable?: boolean
  /** 匯出檔名（不含副檔名） */
  filename?: string
  /** 提示音 */
  sound?: boolean
  /** 停用 */
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptStockCountProps>(), {
  modelValue: () => ({}),
  tolerance: null,
  blind: false,
  scanMode: 'locate',
  listen: true,
  decimals: 0,
  maxHeight: '28rem',
  exportable: true,
  filename: 'stock-count',
  sound: true,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', counts: StockCounts): void
  /** 某一項的實盤數量改變 */
  (e: 'count', item: StockItem, qty: number | null): void
  /** 掃到條碼（清單外的 item 為 undefined） */
  (e: 'scan', code: string, item: StockItem | undefined): void
  /** 全部盤完 */
  (e: 'complete', summary: StockCountSummary): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<StockCounts>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.stockCount)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })
const root = useTemplateRef<HTMLElement>('root')

const filter = ref<Filter>('all')
const query = ref('')
const activeCode = ref<string | null>(null)

const rows = computed(() =>
  props.items.map((item) => {
    const counted = model.value[item.code]
    return { item, counted: typeof counted === 'number' ? counted : null, variance: stockVariance(item.systemQty, counted, props.tolerance) }
  }),
)
const summary = computed(() => summarizeStockCount(props.items, model.value, props.tolerance))
const progressPct = computed(() => (summary.value.total ? Math.round((summary.value.counted / summary.value.total) * 100) : 0))

const filterOptions = computed(() => {
  const s = summary.value
  const opts: Array<{ label: string; value: Filter }> = [
    { label: t.value.filters.all(s.total), value: 'all' },
    { label: t.value.filters.pending(s.pending), value: 'pending' },
  ]
  if (props.blind) opts.push({ label: t.value.filters.counted(s.counted), value: 'counted' })
  else opts.push({ label: t.value.filters.exceptions(s.exceptions), value: 'exceptions' })
  return opts
})

const visible = computed(() => {
  const q = query.value.trim().toLowerCase()
  return rows.value.filter((r) => {
    if (filter.value === 'pending' && r.variance.status !== 'pending') return false
    if (filter.value === 'counted' && r.variance.status === 'pending') return false
    if (filter.value === 'exceptions' && r.variance.status !== 'over' && r.variance.status !== 'short') return false
    if (!q) return true
    const i = r.item
    return [i.code, i.name, i.location, ...(i.barcodes ?? [])].some((v) => v && v.toLowerCase().includes(q))
  })
})

const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({
  rows: () => visible.value,
  keyOf: (row) => row.item.code,
  box: () => listEl.value,
  estimate: (row) => (row.item.name ? 53 : 49),
  // 掃到的那一項要捲得過去
  keep: () => [visible.value.findIndex((row) => row.item.code === activeCode.value)],
})

const gridClass = computed(() =>
  props.blind ? 'grid-cols-[minmax(0,1fr)_9rem]' : 'grid-cols-[minmax(0,1fr)_9rem] sm:grid-cols-[minmax(0,1fr)_5.5rem_9rem_8rem]',
)
const statusClass: Record<StockVariance['status'], string> = {
  pending: 'text-content-tertiary',
  match: 'text-success',
  within: 'text-content-secondary',
  over: 'text-warning font-medium',
  short: 'text-danger font-medium',
}

const nf = computed(() => new Intl.NumberFormat(undefined, { maximumFractionDigits: Math.max(props.decimals, 0) }))
const fmt = (n: number): string => nf.value.format(n)
const signed = (n: number): string => (n > 0 ? `+${fmt(n)}` : `\u2212${fmt(Math.abs(n))}`)

function varianceText(v: StockVariance): string {
  if (v.status === 'pending') return t.value.status.pending
  if (v.status === 'match') return t.value.status.match
  const pct = v.percent !== null && Number.isFinite(v.percent) ? ` (${v.percent > 0 ? '+' : '\u2212'}${Math.abs(Math.round(v.percent * 10) / 10)}%)` : ''
  return `${t.value.status[v.status]} ${signed(v.diff ?? 0)}${pct}`
}

function setCount(code: string, qty: number | null): void {
  const item = props.items.find((i) => i.code === code)
  if (!item || props.disabled) return
  const before = summary.value.pending
  const next: StockCounts = { ...model.value, [code]: qty }
  model.value = next
  emit('count', item, qty)
  const after = summarizeStockCount(props.items, next, props.tolerance)
  if (before > 0 && after.pending === 0 && after.total > 0) {
    beep.play('done')
    speak(t.value.completeAnnounce(after.total, after.exceptions))
    emit('complete', after)
  }
}

async function reveal(code: string, focusInput: boolean): Promise<void> {
  activeCode.value = code
  if (!visible.value.some((r) => r.item.code === code)) {
    filter.value = 'all'
    query.value = ''
  }
  await nextTick()
  const el = root.value?.querySelector<HTMLElement>(`[data-stock-count-row="${CSS.escape(code)}"]`)
  el?.scrollIntoView?.({ block: 'nearest' })
  if (focusInput) {
    const input = el?.querySelector<HTMLInputElement>('input')
    input?.focus()
    input?.select?.()
  }
}

/** 掃到或輸入一個條碼：找到時跳過去（increment 模式 +1），回傳品項 */
function locate(code: string): StockItem | undefined {
  const item = findStockItem(props.items, code)
  emit('scan', code, item)
  if (!item) {
    beep.play('ng')
    speak(t.value.notFound(code.trim()), { politeness: 'assertive' })
    return undefined
  }
  if (props.scanMode === 'increment' && !props.disabled) {
    const current = model.value[item.code]
    const qty = (typeof current === 'number' ? current : 0) + 1
    setCount(item.code, qty)
    beep.play('ok')
    speak(t.value.incremented(item.name || item.code, fmt(qty)))
    void reveal(item.code, false)
  } else {
    beep.play('tap')
    speak(t.value.located(item.name || item.code, item.location ?? ''))
    void reveal(item.code, true)
  }
  return item
}

function submitQuery(): void {
  const q = query.value.trim()
  if (!q) return
  const item = findStockItem(props.items, q)
  if (item) {
    query.value = ''
    locate(item.code)
  }
}

function exportFile(): void {
  const statusText = (v: StockVariance): string => (v.status === 'pending' ? '' : t.value.status[v.status])
  type Row = (typeof rows.value)[number]
  const cols = [
    { key: 'location', title: t.value.cols.location, value: (r: Row) => r.item.location ?? '' },
    { key: 'code', title: t.value.cols.code, value: (r: Row) => r.item.code },
    { key: 'name', title: t.value.cols.name, value: (r: Row) => r.item.name ?? '' },
    { key: 'unit', title: t.value.cols.unit, value: (r: Row) => r.item.unit ?? '' },
    ...(props.blind ? [] : [{ key: 'system', title: t.value.cols.system, value: (r: Row) => r.item.systemQty }]),
    { key: 'counted', title: t.value.cols.counted, value: (r: Row) => r.counted ?? '' },
    ...(props.blind
      ? []
      : [
          { key: 'diff', title: t.value.cols.diff, value: (r: Row) => r.variance.diff ?? '' },
          { key: 'status', title: t.value.cols.status, value: (r: Row) => statusText(r.variance) },
        ]),
  ]
  exportCsv(rows.value, cols, props.filename)
}

useScanListener({
  onScan: (code) => void locate(code),
  enabled: () => props.listen && !props.disabled,
})

defineExpose({ locate, summary, setCount, exportFile })
</script>
