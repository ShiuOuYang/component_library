<template>
  <div class="flex flex-col gap-3" role="group" :aria-label="t.region" data-chpt-lot-split>
    <!-- 母批資訊 -->
    <div class="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      <span v-if="label" class="text-base font-semibold text-content-primary">{{ label }}</span>
      <span v-if="parentLot" class="font-mono text-sm text-content-secondary" data-lot-split-parent>{{ t.parent(parentLot) }}</span>
      <span class="text-sm text-content-secondary" data-lot-split-total>{{ t.total(fmt(total), unit) }}</span>
    </div>

    <!-- 快速拆批 -->
    <div v-if="!disabled" class="flex flex-wrap items-end gap-2 rounded-lg border border-stroke-light bg-surface-secondary p-3">
      <div class="w-36 shrink-0">
        <ChptInputNumber
        v-model="packInput"
        full-width
        size="sm"
        :label="t.packSize"
        :unit="unit"
        :min="0"
        :precision="decimals || undefined"
        :controls="false"
        data-lot-split-pack
        @keydown.enter.prevent="!isImeKey($event) && byPack()"
      />
      </div>
      <div class="w-full sm:w-auto">
        <ChptSegmented v-model="modeInput" :options="modeOptions" size="sm" block :aria-label="t.modeLabel" />
      </div>
      <ChptButton size="sm" icon="view_module" :disabled="!(packInput && packInput > 0)" data-lot-split-by-pack @click="byPack()">
        {{ t.byPack }}
      </ChptButton>
      <span class="mx-1 hidden h-8 w-px bg-stroke-light sm:block" aria-hidden="true" />
      <div class="w-24 shrink-0">
        <ChptInputNumber
        v-model="countInput"
        full-width
        size="sm"
        :label="t.count"
        :min="1"
        :max="maxLots"
        :precision="0"
        :controls="false"
        data-lot-split-count
        @keydown.enter.prevent="!isImeKey($event) && byCount()"
      />
      </div>
      <ChptButton size="sm" is-outline icon="splitscreen" :disabled="!(countInput && countInput > 0)" data-lot-split-by-count @click="byCount()">
        {{ t.byCount }}
      </ChptButton>
    </div>

    <!-- 合計 -->
    <div class="flex flex-col gap-1.5" data-lot-split-summary>
      <div class="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
        <span class="text-content-secondary">
          {{ t.allocated }} <strong class="tabular-nums text-content-primary">{{ fmt(check.sum) }}</strong> / {{ fmt(total) }} {{ unit }}
        </span>
        <span class="inline-flex items-center gap-1 font-medium" :class="statusClass" data-lot-split-status>
          <ChptIcon :size="16" color="current">{{ statusIcon }}</ChptIcon>
          {{ statusText }}
        </span>
      </div>
      <div class="flex h-2 overflow-hidden rounded-full bg-surface-tertiary" aria-hidden="true">
        <div
          v-for="(row, i) in rows"
          :key="row.key"
          class="h-full border-r border-surface-primary last:border-r-0"
          :class="check.remaining < 0 ? 'bg-danger' : i % 2 ? 'bg-primary/70' : 'bg-primary'"
          :style="{ width: `${barWidth(row.qty)}%` }"
        />
      </div>
    </div>

    <!-- 子批 -->
    <ol v-if="rows.length" class="flex flex-col divide-y divide-stroke-light rounded-lg border border-stroke-light" :aria-label="t.listLabel(rows.length)" data-lot-split-list>
      <li
        v-for="(row, i) in rows"
        :key="row.key"
        class="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-[minmax(0,1fr)_10rem_3.5rem_auto]"
        data-lot-split-row
      >
        <div class="min-w-0">
          <div class="truncate font-mono text-sm font-medium text-content-primary" data-lot-split-id>{{ lotIdOf(i) }}</div>
          <div v-if="rowError(i)" class="text-xs text-danger">{{ rowError(i) }}</div>
        </div>
        <ChptInputNumber
          class="order-3 col-span-2 sm:order-none sm:col-span-1"
          size="sm"
          full-width
          :model-value="row.qty"
          :min="0"
          :precision="decimals || undefined"
          :unit="unit"
          :disabled="disabled"
          :invalid="Boolean(rowError(i))"
          :aria-label="t.qtyLabel(lotIdOf(i))"
          data-lot-split-qty
          @update:model-value="(v) => setQty(i, v)"
        />
        <span class="hidden text-right text-xs tabular-nums text-content-secondary sm:block">{{ percent(row.qty) }}</span>
        <ChptButton
          v-if="!disabled"
          size="sm"
          is-outline
          color="secondary"
          icon="close"
          :aria-label="t.remove(lotIdOf(i))"
          :disabled="rows.length <= 1"
          data-lot-split-remove
          @click="remove(i)"
        />
      </li>
    </ol>
    <p v-else class="rounded-lg border border-dashed border-stroke-default p-4 text-center text-sm text-content-secondary">{{ t.empty }}</p>

    <div v-if="!disabled" class="flex flex-wrap gap-2">
      <ChptButton size="sm" is-outline icon="add" :disabled="rows.length >= maxLots" data-lot-split-add @click="addLot()">{{ t.add }}</ChptButton>
      <ChptButton v-if="rows.length && check.remaining !== 0" size="sm" is-outline icon="vertical_align_bottom" data-lot-split-fill @click="fillRemaining()">
        {{ check.remaining > 0 ? t.fillLast : t.trimLast }}
      </ChptButton>
      <ChptButton v-if="rows.length" size="sm" is-outline color="secondary" icon="restart_alt" data-lot-split-clear @click="clear()">{{ t.clear }}</ChptButton>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSegmented from './ChptSegmented.vue'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { checkLotSplit, childLotId, roundQty, splitByCount, splitByPack, type LotSplitCheck, type LotSplitMode } from '../shared/lotSplit'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isImeKey } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptLotSplit（CHPT 主題） - 拆批數量
 *
 * 一批（棧板、一卷料、一張工單）要拆成幾個子批時用：
 * - 依包裝量拆（餘數放最後 / 放第一批 / 每批平均），或平均分成幾批
 * - 每批數量可以手動改；新增一批時帶入還沒分配的數量，「剩餘補到最後一批」一鍵補齊
 * - 合計與總量對不上、數量不是正數、超過單批上限（`maxQty`）時標示，`check.ok` 為 false
 * - 子批號依 `idPattern` 自動編（{parent}-{nn} → L2412-001-01），刪掉中間一批會重新編號
 * - 有小數的物料（kg、m）用 `decimals`，計算不會有浮點誤差
 */

export interface LotSplitRow {
  /** 列的唯一鍵（元件產生） */
  key: string
  /** 數量；空白時 null */
  qty: number | null
  /** 子批號（依順序自動編） */
  lotId: string
}

export interface LotSplitChange extends LotSplitCheck {
  rows: LotSplitRow[]
}

interface ChptLotSplitProps {
  /** 子批（v-model） */
  modelValue?: LotSplitRow[]
  /** 母批總量 */
  total: number
  /** 母批號 */
  parentLot?: string
  /** 子批號格式：{parent} 母批號、{n} {nn} {nnn} 序號、{a} 字母 */
  idPattern?: string
  /** 單位 */
  unit?: string
  /** 小數位數 */
  decimals?: number
  /** 預設包裝量（快速拆批欄位的初始值） */
  packSize?: number | null
  /** 餘數放哪裡 */
  mode?: LotSplitMode
  /** 單批上限（例如箱子、料架容量） */
  maxQty?: number | null
  /** 最多幾批 */
  maxLots?: number
  /** 允許只拆一部分（合計可小於總量，剩下留在母批） */
  allowPartial?: boolean
  /** 標題 */
  label?: string
  /** 停用（只顯示） */
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptLotSplitProps>(), {
  modelValue: () => [],
  parentLot: '',
  idPattern: '{parent}-{nn}',
  unit: '',
  decimals: 0,
  packSize: null,
  mode: 'remainder-last',
  maxQty: null,
  maxLots: 99,
  allowPartial: false,
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', rows: LotSplitRow[]): void
  /** 子批改變時（含合計檢查結果） */
  (e: 'change', value: LotSplitChange): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<LotSplitRow[]>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.lotSplit)
useKeepFocus()

const rows = computed(() => model.value)
const packInput = ref<number | null>(props.packSize)
const countInput = ref<number | null>(null)
const modeInput = ref<LotSplitMode>(props.mode)
watch(
  () => props.packSize,
  (v) => (packInput.value = v),
)
watch(
  () => props.mode,
  (v) => (modeInput.value = v),
)

const modeOptions = computed(() => [
  { label: t.value.modes['remainder-last'], value: 'remainder-last' },
  { label: t.value.modes['remainder-first'], value: 'remainder-first' },
  { label: t.value.modes.even, value: 'even' },
])

let seq = 0
const newKey = (): string => `lot-${Date.now().toString(36)}-${++seq}`
const lotIdOf = (i: number): string => childLotId(props.parentLot, i + 1, props.idPattern)

const check = computed(() =>
  checkLotSplit(
    props.total,
    rows.value.map((r) => r.qty),
    { decimals: props.decimals, allowPartial: props.allowPartial, ...(props.maxQty != null ? { maxQty: props.maxQty } : {}) },
  ),
)

const nf = computed(() => new Intl.NumberFormat(undefined, { minimumFractionDigits: props.decimals, maximumFractionDigits: props.decimals }))
const fmt = (n: number): string => nf.value.format(n)

const statusText = computed(() => {
  const c = check.value
  if (!rows.value.length) return t.value.notSplit
  if (c.remaining < 0) return t.value.over(fmt(-c.remaining), props.unit)
  if (c.remaining > 0) return props.allowPartial ? t.value.keep(fmt(c.remaining), props.unit) : t.value.short(fmt(c.remaining), props.unit)
  return t.value.balanced
})
const statusClass = computed(() => {
  const c = check.value
  if (!rows.value.length) return 'text-content-secondary'
  if (c.remaining < 0 || c.invalid.length || c.overMax.length) return 'text-danger'
  if (c.remaining > 0 && !props.allowPartial) return 'text-warning'
  return 'text-success'
})
const statusIcon = computed(() => (statusClass.value === 'text-success' ? 'check_circle' : statusClass.value === 'text-content-secondary' ? 'info' : 'error'))

function rowError(i: number): string {
  if (check.value.invalid.includes(i)) return t.value.invalidQty
  if (check.value.overMax.includes(i) && props.maxQty != null) return t.value.overMax(fmt(props.maxQty), props.unit)
  return ''
}

function barWidth(qty: number | null): number {
  if (!qty || qty <= 0) return 0
  const base = Math.max(props.total, check.value.sum)
  return base > 0 ? (qty / base) * 100 : 0
}
function percent(qty: number | null): string {
  if (!qty || qty <= 0 || !(props.total > 0)) return ''
  return `${Math.round((qty / props.total) * 1000) / 10}%`
}

function commit(list: Array<{ key?: string; qty: number | null }>): void {
  const next: LotSplitRow[] = list.map((r, i) => ({ key: r.key ?? newKey(), qty: r.qty, lotId: lotIdOf(i) }))
  model.value = next
  const c = checkLotSplit(
    props.total,
    next.map((r) => r.qty),
    { decimals: props.decimals, allowPartial: props.allowPartial, ...(props.maxQty != null ? { maxQty: props.maxQty } : {}) },
  )
  emit('change', { ...c, rows: next })
}

function applySplit(qtys: number[]): boolean {
  if (!qtys.length) {
    speak(t.value.cannotSplit(props.maxLots), { politeness: 'assertive' })
    return false
  }
  commit(qtys.map((qty) => ({ qty })))
  speak(t.value.splitDone(qtys.length))
  return true
}

/** 依包裝量拆（不給時用欄位的值） */
function byPack(size: number | null = packInput.value, mode: LotSplitMode = modeInput.value): boolean {
  if (props.disabled || !size || size <= 0) return false
  return applySplit(splitByPack(props.total, size, { mode, decimals: props.decimals, maxLots: props.maxLots }))
}

/** 平均分成 count 批 */
function byCount(count: number | null = countInput.value): boolean {
  if (props.disabled || !count || count <= 0 || count > props.maxLots) {
    if (count && count > props.maxLots) speak(t.value.cannotSplit(props.maxLots), { politeness: 'assertive' })
    return false
  }
  return applySplit(splitByCount(props.total, count, { decimals: props.decimals }))
}

function setQty(i: number, qty: number | null): void {
  commit(rows.value.map((r, j) => (j === i ? { key: r.key, qty: qty === null ? null : roundQty(qty, props.decimals) } : r)))
}

/** 新增一批（帶入還沒分配的數量，沒有時空白） */
function addLot(qty?: number | null): void {
  if (props.disabled || rows.value.length >= props.maxLots) return
  const remaining = check.value.remaining
  const value = qty !== undefined ? qty : remaining > 0 ? (props.maxQty != null ? Math.min(remaining, props.maxQty) : remaining) : null
  const id = lotIdOf(rows.value.length)
  commit([...rows.value, { qty: value }])
  speak(t.value.added(id))
}

function remove(i: number): void {
  if (props.disabled || rows.value.length <= 1) return
  const id = lotIdOf(i)
  commit(rows.value.filter((_, j) => j !== i))
  speak(t.value.removed(id))
}

/** 把還沒分配（或分超過）的數量加到最後一批 */
function fillRemaining(): boolean {
  const list = rows.value
  if (props.disabled || !list.length) return false
  const remaining = check.value.remaining
  if (remaining === 0) return true
  const lastIndex = list.length - 1
  const next = roundQty((list[lastIndex].qty ?? 0) + remaining, props.decimals)
  if (next <= 0) {
    speak(t.value.cannotFill, { politeness: 'assertive' })
    return false
  }
  setQty(lastIndex, next)
  return true
}

function clear(): void {
  if (props.disabled) return
  commit([])
  speak(t.value.cleared)
}

// 母批號或格式改了：子批號跟著改
watch(
  () => [props.parentLot, props.idPattern] as const,
  () => {
    if (rows.value.some((r, i) => r.lotId !== lotIdOf(i))) commit(rows.value)
  },
)

defineExpose({ check, byPack, byCount, addLot, fillRemaining, clear })
</script>
