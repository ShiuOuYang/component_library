<template>
  <div ref="root" class="flex cursor-default select-text flex-col gap-2 font-normal" data-fill data-filter-panel @keydown.enter="onEnter">
    <template v-if="kind === 'list'">
      <input
        v-if="searchable"
        v-live
        v-model="query"
        type="text"
        v-bind="AS_TYPED"
        enterkeyhint="done"
        :placeholder="t.search"
        :aria-label="t.search"
        :class="[INPUT, 'shrink-0']"
        data-filter-search
        @keydown="onSearchKey"
      />
      <!-- 找到的整批換上；要一項一項加的照樣勾 -->
      <button
        v-if="query.trim() && found.length"
        type="button"
        class="shrink-0 rounded px-1 py-1 text-left text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus pointer-coarse:py-2"
        data-filter-found
        @click="pickFound"
      >{{ t.onlyFound(found.length) }}</button>
      <label v-else-if="!query.trim() && choices.length > 1" :class="[ROW, 'shrink-0']">
        <input type="checkbox" class="size-4 shrink-0 cursor-pointer accent-[rgb(var(--t-accent-solid))]" :checked="everything" v-controlled :indeterminate="!everything && picked.size > 0" data-filter-all @change="pickAll" />
        <span>{{ i18n.common.selectAll }}</span>
      </label>
      <!-- ↑ ↓ 在選項之間移動；Tab 只停一次，選項上百個時才走得出去 -->
      <ul ref="list" class="max-h-60 min-h-0 overflow-y-auto" role="list" v-bind="range.bind" @keydown="onListKey">
        <template v-for="{ key, gap, row: choice, index } in shown.items" :key="key">
          <li v-if="gap" v-bind="gap"></li>
          <li
            v-else
            :data-window-row="shown.long ? index : undefined"
            :aria-setsize="shown.long ? found.length : undefined"
            :aria-posinset="shown.long ? index + 1 : undefined"
          >
            <label :class="ROW">
              <input
                type="checkbox"
                class="size-4 shrink-0 cursor-pointer accent-[rgb(var(--t-accent-solid))]"
                :checked="everything || picked.has(choice.name)"
                v-controlled
                :tabindex="index === stop ? 0 : -1"
                :data-filter-choice="index"
                @focus="stop = index"
                @change="toggle(choice)"
              />
              <span class="min-w-0 flex-1 truncate" :title="labelOf(choice)">{{ labelOf(choice) }}</span>
              <span v-if="choice.count !== undefined" class="text-xs tabular-nums text-content-tertiary">{{ count(choice.count) }}</span>
            </label>
          </li>
        </template>
        <li v-if="!found.length" class="px-1 py-1 text-content-tertiary">{{ i18n.common.noMatch }}</li>
      </ul>
    </template>

    <template v-else-if="kind === 'range'">
      <!-- 數字左右並排；日期欄比較寬，上下各一列 -->
      <div class="flex gap-2" :class="isDate ? 'flex-col' : ''">
        <label v-for="edge in EDGES" :key="edge" class="flex min-w-0 flex-1 gap-1" :class="isDate ? 'items-center' : 'flex-col'">
          <span class="text-xs text-content-secondary" :class="isDate ? 'w-10 shrink-0' : ''">{{ edgeLabels[edge] }}</span>
          <input v-if="isDate" v-model="typed[edge]" type="date" :class="INPUT" :data-filter-edge="edge" @input="typeDate" @change="apply(true)" />
          <input
            v-else
            v-live
            v-model="typed[edge]"
            type="text"
            :inputmode="keyboard"
            v-bind="AS_TYPED"
            enterkeyhint="done"
            :aria-invalid="wrong[edge] || undefined"
            :aria-describedby="wrong[edge] ? errorId : undefined"
            :class="[INPUT, 'tabular-nums', wrong[edge] ? 'border-danger' : '']"
            :data-filter-edge="edge"
            @input="apply(false)"
            @change="apply(true)"
          />
        </label>
      </div>
      <p v-if="wrong.from || wrong.to" :id="errorId" class="text-xs text-danger" role="alert">{{ i18n.table.invalidNumber }}</p>
      <p v-else-if="bounds" class="text-xs text-content-tertiary">{{ t.bounds(boundText('from'), boundText('to')) }}</p>
      <label v-if="blanks || onlyBlank" :class="ROW">
        <input type="checkbox" class="size-4 shrink-0 cursor-pointer accent-[rgb(var(--t-accent-solid))]" :checked="onlyBlank" v-controlled data-filter-blank @change="emit('change', onlyBlank ? undefined : [null])" />
        <span class="min-w-0 flex-1">{{ t.onlyBlank }}</span>
        <span v-if="blanks" class="text-xs tabular-nums text-content-tertiary">{{ count(blanks) }}</span>
      </label>
    </template>

    <label v-else class="flex flex-col gap-1">
      <span class="text-xs text-content-secondary">{{ t.contains }}</span>
      <input v-live v-model="typed.text" type="text" v-bind="AS_TYPED" enterkeyhint="done" :class="INPUT" data-filter-text @input="apply(false)" @change="apply(true)" />
    </label>

    <div class="flex shrink-0 items-center justify-between gap-2 border-t border-stroke-light pt-2">
      <span class="text-xs tabular-nums text-content-secondary" data-filter-total>{{ i18n.table.searchResults(props.source.total) }}</span>
      <button
        type="button"
        v-disabled="!isFiltering(props.filter)"
        class="rounded px-2 py-0.5 text-xs text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm disabled:cursor-not-allowed disabled:text-content-disabled disabled:hover:bg-transparent aria-disabled:cursor-not-allowed aria-disabled:text-content-disabled aria-disabled:hover:bg-transparent"
        data-filter-clear
        @click="clear"
      >{{ config.locale.clear }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * FilterPanel — ChptTable 欄名旁打開的篩選面板
 *
 * 勾了、打了馬上照著篩，不用按確定。每次打開都是新的一個，搜尋的字、停在哪一項不會留到下次
 */
import { computed, nextTick, onMounted, reactive, ref, useId, watch } from 'vue'
import { useConfig, useLocale } from '../../shared/config'
import { vControlled } from '../../shared/controlled'
import { vDisabled } from '../../shared/disabled'
import { localeNumber } from '../../shared/intl'
import { AS_TYPED, isImeKey, isInnerKey, isShortcut, plainNumber, useNumberKeyboard, vLive } from '../../shared/typing'
import { useKeepFocus } from '../../shared/useKeepFocus'
import { useRangeCheck } from '../../shared/useRangeCheck'
import { useRowWindow } from '../../shared/useRowWindow'
import { dateKey } from '../../charts/utils/calendarHeatmap'
import { isFiltering, nameOf, type ColumnFilter, type FilterChoice, type FilterRange, type FilterSource } from './columnFilters'
import { isNothing, readDate, readNumber } from './columnOrder'

const props = defineProps<{
  source: FilterSource
  filter?: ColumnFilter
  /** 打開後直接停在第一個輸入框；用手指打開的不要，螢幕鍵盤會跳出來 */
  autofocus?: boolean
}>()
const emit = defineEmits<{
  change: [filter: ColumnFilter | undefined]
  /** 選好了，收起來 */
  close: []
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.table.filter)
const config = useConfig()
useKeepFocus()

/** 選項超過幾個才有搜尋框 */
const SEARCH_FROM = 8
const INPUT =
  'h-control-sm w-full min-w-0 rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:border-stroke-focus focus:outline-none focus:ring-1 focus:ring-stroke-focus'
const ROW = 'flex cursor-pointer items-center gap-2 rounded px-1 py-1 hover:bg-surface-secondary pointer-coarse:py-2'

// 打開之後就不換：資料剛好變了，正在填的那一種不會換成別的
const { kind, type } = props.source
const isDate = type === 'date'
const count = (n: number): string => localeNumber(n, config.value.locale.code)
/** 只看沒有資料的：不管哪一種面板都是這個寫法 */
const onlyBlank = computed(() => Array.isArray(props.filter) && props.filter.length > 0 && props.filter.every(isNothing))

// ---- 勾選 ----
const query = ref('')
const picked = computed(() => new Set(Array.isArray(props.filter) ? props.filter.map(nameOf) : []))
/** 全部勾著跟沒有篩選是一樣的：勾著哪些要自己記 */
const all = ref(false)
const everything = computed(() => all.value && !isFiltering(props.filter))

/** 打開之後才出現的值接在後面、變成 0 筆的留著：正要勾的那一項不會移走 */
let known: readonly FilterChoice[] = []
const choices = computed<readonly FilterChoice[]>(() => {
  if (kind !== 'list') return []
  const now = new Map(props.source.choices().map((choice) => [choice.name, choice]))
  const stay = known.map((choice) => now.get(choice.name) ?? { ...choice, ...(choice.count === undefined ? {} : { count: 0 }) })
  const names = new Set(known.map((choice) => choice.name))
  known = [...stay, ...[...now.values()].filter((choice) => !names.has(choice.name))]
  return known
})
const searchable = computed(() => choices.value.length > SEARCH_FROM)
const labelOf = (choice: FilterChoice): string => choice.label || t.value.blank
const found = computed(() => {
  const text = query.value.trim().toLowerCase()
  return text ? choices.value.filter((choice) => labelOf(choice).toLowerCase().includes(text)) : choices.value
})

function pick(next: readonly FilterChoice[]): void {
  all.value = next.length === choices.value.length
  emit('change', all.value || !next.length ? undefined : next.map((choice) => choice.value))
}
/** 按住 Shift 勾：從上一次勾的到這一項一起改，只算找到的 */
const range = useRangeCheck<string>(() => found.value.map((choice) => choice.name))
function toggle(choice: FilterChoice): void {
  const isOn = (name: string): boolean => everything.value || picked.value.has(name)
  const { keys, on } = range.pick(choice.name, isOn)
  const changed = new Set(keys)
  pick(choices.value.filter(({ name }) => (changed.has(name) ? on : isOn(name))))
}
const pickAll = (): void => pick(everything.value ? [] : choices.value)
function pickFound(): void {
  pick(found.value)
  emit('close')
}

// ---- 清單的鍵盤 ----
const root = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)
/** Tab 停在第幾項 */
const stop = ref(0)
watch(query, () => (stop.value = 0))
const shown = useRowWindow({ rows: () => found.value, keyOf: (choice) => choice.name, box: () => list.value, estimate: () => 28, keep: () => [stop.value] })

function focusRow(event: Event, index: number): void {
  if (!found.value.length) return
  event.preventDefault()
  stop.value = Math.min(Math.max(0, index), found.value.length - 1)
  void nextTick(() => list.value?.querySelector<HTMLElement>(`[data-filter-choice="${stop.value}"]`)?.focus())
}
/** 搜尋框往下：到第一個選項 */
function onSearchKey(event: KeyboardEvent): void {
  if (event.key === 'ArrowDown' && !isShortcut(event) && !isImeKey(event)) focusRow(event, 0)
}
function onListKey(event: KeyboardEvent): void {
  if (isInnerKey(event) || isShortcut(event)) return
  const to = { ArrowDown: stop.value + 1, ArrowUp: stop.value - 1, Home: 0, End: found.value.length - 1 }[event.key]
  if (to === undefined) return
  // 從第一項再往上：回到搜尋框
  const search = to < 0 && root.value?.querySelector<HTMLElement>('[data-filter-search]')
  if (!search) return focusRow(event, to)
  event.preventDefault()
  search.focus()
}

// ---- 範圍、包含的字 ----
const EDGES = ['from', 'to'] as const
type Edge = (typeof EDGES)[number]
const errorId = `${useId()}-error`
const typed = reactive({ from: '', to: '', text: '' })
const wrong = reactive({ from: false, to: false })
const edgeLabels = computed(() => (isDate ? { from: t.value.from, to: t.value.to } : { from: t.value.min, to: t.value.max }))
const bounds = computed(() => (kind === 'range' ? props.source.bounds() : null))
const blanks = computed(() => (kind === 'range' ? props.source.blanks() : 0))
/** 日期只到天：API 給的可能是 2026-02-01T08:30:00Z，日期欄只收 2026-02-01 */
function textOf(value: unknown): string {
  const day = isDate ? readDate(value) : null
  return day !== null ? dateKey(new Date(day)) : String(value ?? '')
}
const boundText = (edge: Edge): string => textOf(bounds.value?.[edge])
const keyboard = useNumberKeyboard(() => ({ negative: (readNumber(bounds.value?.from)?.n ?? 0) < 0, decimal: true }))

/** 自己送出去的：外面傳回來時不要蓋掉正在打的字（打到「1.」還沒打完） */
let sent: ColumnFilter | undefined
watch(
  () => props.filter,
  (filter) => {
    if (filter && filter === sent) return
    const range: FilterRange = filter && typeof filter === 'object' && !Array.isArray(filter) ? filter : {}
    Object.assign(typed, { from: textOf(range.from), to: textOf(range.to), text: typeof filter === 'string' ? filter : '' })
    Object.assign(wrong, { from: false, to: false })
  },
  { immediate: true },
)

/** 這一格打的：沒打是 undefined，還沒打完、看不懂的是 null */
function edgeOf(edge: Edge): string | number | null | undefined {
  const text = typed[edge].trim()
  if (!text) return undefined
  // 日期欄打到一半的年份是 0002、0020、0202
  if (isDate) return text < '1000' ? null : text
  return readNumber(plainNumber(text))?.n ?? null
}

/** `settled`：打完了（離開、按 Enter）。伺服器端查詢等打完才送，不會每打一個字就查一次 */
function apply(settled: boolean): void {
  if (kind === 'text') {
    if (!settled && props.source.lazy) return
    return send(typed.text.trim() || undefined)
  }
  let [from, to] = [edgeOf('from'), edgeOf('to')]
  Object.assign(wrong, { from: !isDate && from === null && (settled || wrong.from), to: !isDate && to === null && (settled || wrong.to) })
  if (from === null || to === null || (!settled && props.source.lazy)) return
  if (from !== undefined && to !== undefined && from > to) {
    // 打到一半的「到」常常比「從」小，打完了還是顛倒的才換過來
    if (!settled) return
    ;[from, to] = [to, from]
    Object.assign(typed, { from: typed.to, to: typed.from })
  }
  send(from === undefined && to === undefined ? undefined : { ...(from === undefined ? {} : { from }), ...(to === undefined ? {} : { to }) })
}
/** 日期欄刪掉一段時，瀏覽器給的是空的：還在改，不是要取消 */
function typeDate(event: Event): void {
  if (!(event.target as HTMLInputElement).validity?.badInput) apply(false)
}
function send(filter: ColumnFilter | undefined): void {
  if (JSON.stringify(filter) === JSON.stringify(props.filter)) return
  sent = filter
  emit('change', filter)
}

// ---- 收起來、清掉 ----
function onEnter(event: KeyboardEvent): void {
  if (isImeKey(event) || (event.target as Element).closest('button')) return
  // 表格外面的表單不要跟著送出
  event.preventDefault()
  if (kind !== 'list') apply(true)
  else if (query.value.trim()) return found.value.length ? pickFound() : undefined
  if (!wrong.from && !wrong.to) emit('close')
}
function clear(): void {
  all.value = false
  query.value = ''
  emit('change', undefined)
}

onMounted(() => {
  if (props.autofocus) void nextTick(() => root.value?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true }))
})
</script>
