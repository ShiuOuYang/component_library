<template>
  <div class="flex flex-col gap-1" :class="props.fullWidth ? 'w-full' : ''">
    <label v-if="props.label" :for="id" class="text-sm text-content-secondary">
      {{ props.label }}
    </label>

    <!-- 原生模式：沒用到多選、搜尋、清除、遠端時，照舊用 <select>（手機上是系統選單，最好用） -->
    <select
      v-if="!custom"
      :id="id"
      :value="model"
      v-controlled
      v-disabled="props.disabled"
      :aria-invalid="invalid ? 'true' : undefined"
      :aria-describedby="describedBy"
      :aria-required="required || undefined"
      @change="handleChange"
      class="border rounded-md shadow-sm focus:outline-none focus:ring-1 transition-colors"
      :class="[
        sizeClass,
        props.fullWidth ? 'w-full' : '',
        invalid
          ? 'border-danger focus:border-danger focus:ring-danger'
          : 'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus',
        props.disabled ? 'bg-surface-tertiary cursor-not-allowed text-content-disabled' : 'bg-surface-primary text-content-primary',
      ]"
    >
      <option v-if="props.placeholder" value="" disabled>
        {{ props.placeholder }}
      </option>
      <option
        v-for="option in props.options"
        :key="getOptionValue(option)"
        :value="getOptionValue(option)"
        :disabled="getOptionDisabled(option)"
      >
        {{ getOptionLabel(option) }}
      </option>
    </select>

    <!-- 自訂模式：combobox + listbox -->
    <div v-else class="relative" :class="props.fullWidth ? 'w-full' : 'self-start min-w-[12rem]'" data-select-custom>
      <div
        class="flex flex-wrap items-center gap-1 rounded-md border shadow-sm transition-colors focus-within:ring-1"
        :class="[
          boxClass,
          invalid ? 'border-danger focus-within:ring-danger' : 'focus-within:border-stroke-focus focus-within:ring-stroke-focus ' + (open ? 'border-stroke-focus ring-1 ring-stroke-focus' : 'border-stroke-default'),
          props.disabled ? 'cursor-not-allowed bg-surface-tertiary text-content-disabled' : 'cursor-pointer bg-surface-primary text-content-primary',
        ]"
        @mousedown="onBoxMousedown"
      >
        <template v-if="props.multiple">
          <span
            v-for="v in shownTags"
            :key="String(v)"
            class="inline-flex max-w-full items-center gap-0.5 rounded bg-surface-tertiary py-0.5 pl-1.5 pr-0.5 text-xs text-content-primary"
            :data-tag="String(v)"
          >
            <span class="truncate">{{ labelOf(v) }}</span>
            <button
              v-if="!props.disabled"
              type="button"
              tabindex="-1"
              class="touch-target inline-flex rounded text-content-secondary hover:text-content-primary"
              :aria-label="t.removeTag(labelOf(v))"
              v-tap-guard="false"
              data-remove-tag
              @mousedown.prevent.stop
              @click.stop="unpick(v)"
            >
              <ChptIcon :size="14" color="current">close</ChptIcon>
            </button>
          </span>
          <span v-if="hiddenTagCount > 0" class="rounded bg-surface-tertiary px-1.5 py-0.5 text-xs text-content-secondary" :title="hiddenTagTitle" data-more-tags>
            {{ t.more(hiddenTagCount) }}
          </span>
        </template>

        <input
          :id="id"
          ref="inputRef"
          type="text"
          v-bind="AS_TYPED"
          role="combobox"
          aria-autocomplete="list"
          :aria-expanded="open"
          :aria-controls="listId"
          :aria-activedescendant="open && activeIndex >= 0 ? optionId(activeIndex) : undefined"
          :aria-invalid="invalid ? 'true' : undefined"
          :aria-describedby="describedBy"
          :aria-required="required || undefined"
          :readonly="!searchable"
          v-disabled="props.disabled"
          v-value="inputText"
          :placeholder="inputPlaceholder"
          class="flex-1 border-none bg-transparent p-0 text-inherit outline-none placeholder:text-content-tertiary"
          :class="[
            // 不能搜尋時輸入框只是放焦點與佔位文字：有標籤時縮到最窄，標籤和圖示才能排在同一行
            searchable ? 'min-w-[4rem]' : props.multiple && hasValue ? 'w-2 min-w-0 cursor-pointer caret-transparent' : 'min-w-[4rem] cursor-pointer caret-transparent',
            props.disabled ? 'cursor-not-allowed' : '',
          ]"
          @input="onInput"
          @keydown="onKeydown"
          @blur="onBlur"
        />

        <button
          v-if="props.clearable && hasValue && !props.disabled"
          type="button"
          tabindex="-1"
          :aria-label="t.clear"
          class="touch-target-y-sm inline-flex text-content-tertiary hover:text-content-primary"
          data-clear
          @mousedown.prevent.stop
          @click.stop="clearAll"
        >
          <ChptIcon :size="16" color="current">close</ChptIcon>
        </button>
        <ChptIcon :size="18" :color="props.disabled ? 'current' : 'content-tertiary'" class="pointer-events-none" aria-hidden="true">
          {{ open ? 'expand_less' : 'expand_more' }}
        </ChptIcon>
      </div>

      <!-- listbox 一直存在於 DOM（aria-controls 要指得到），沒開時隱藏 -->
      <ul
        :id="listId"
        ref="listRef"
        role="listbox"
        :aria-label="props.label || props.placeholder || t.listLabel"
        :aria-multiselectable="props.multiple || undefined"
        :aria-busy="props.loading || undefined"
        v-stay-in-view.full
        class="absolute left-0 top-full z-dropdown mt-1 max-h-64 w-full min-w-[12rem] overflow-auto rounded-lg border border-stroke-light bg-surface-primary py-1 shadow-lg"
        :class="[open ? '' : 'hidden', virtualOn ? '[overflow-anchor:none]' : '']"
        @mousedown.prevent
        @scroll="onListScroll"
      >
        <li v-if="virtualOn && windowRange.top > 0" role="presentation" aria-hidden="true" :style="{ height: `${windowRange.top}px` }" data-virtual-spacer></li>
        <template v-for="{ key, gap, row: item, index: at } in renderItems" :key="key">
          <li v-if="gap" v-bind="gap"></li>
          <li
            v-else-if="item.header"
            role="presentation"
            :data-window-row="shown.long ? at : undefined"
            class="px-3 pb-0.5 pt-2 text-xs font-semibold text-content-tertiary"
            :class="virtualOn ? 'flex items-end truncate' : ''"
            :style="virtualOn ? { height: `${rowHeight}px` } : undefined"
            :data-group="item.header"
          >
            {{ item.header }}
          </li>
          <li
            v-else
            :id="optionId(item.index)"
            role="option"
            :data-window-row="shown.long ? at : undefined"
            :aria-selected="isSelected(item.row.value)"
            :aria-disabled="item.row.disabled || undefined"
            :aria-setsize="partial ? rows.length : undefined"
            :aria-posinset="partial ? item.index + 1 : undefined"
            class="flex items-center gap-2 px-3 py-1.5 text-sm"
            :style="virtualOn ? { height: `${rowHeight}px` } : undefined"
            :class="[
              item.row.disabled
                ? 'cursor-not-allowed text-content-disabled'
                : item.index === activeIndex
                  ? 'cursor-pointer bg-accent-subtle text-accent-on-subtle'
                  : 'cursor-pointer text-content-primary hover:bg-surface-tertiary',
            ]"
            :data-option="String(item.row.value)"
            @click="choose(item.index, $event)"
            @mousemove="!item.row.disabled && (activeIndex = item.index)"
          >
            <ChptIcon v-if="props.multiple" :size="16" color="current" aria-hidden="true">
              {{ isSelected(item.row.value) ? 'check_box' : 'check_box_outline_blank' }}
            </ChptIcon>
            <span class="min-w-0 flex-1">
              <slot name="option" :option="item.row.option" :selected="isSelected(item.row.value)">
                <span class="block truncate">{{ item.row.label }}</span>
                <span v-if="item.row.description" class="block truncate text-xs text-content-tertiary">{{ item.row.description }}</span>
              </slot>
            </span>
            <ChptIcon v-if="!props.multiple && isSelected(item.row.value)" :size="16" color="current" aria-hidden="true">check</ChptIcon>
          </li>
        </template>
        <li v-if="virtualOn && windowRange.bottom > 0" role="presentation" aria-hidden="true" :style="{ height: `${windowRange.bottom}px` }" data-virtual-spacer></li>
        <li v-if="props.loading" role="presentation" class="px-3 py-1.5 text-sm text-content-tertiary" data-loading>{{ i18n.common.loadingEllipsis }}</li>
        <li v-else-if="!rows.length" role="presentation" class="px-3 py-1.5 text-sm text-content-tertiary" data-empty>
          {{ query ? (props.noMatchText ?? t.noMatch) : (props.emptyText ?? t.empty) }}
        </li>
      </ul>
      <span class="sr-only" aria-live="polite">{{ liveMessage }}</span>
    </div>

    <p v-if="props.errorText" :id="errorId" role="alert" class="text-xs text-danger">
      {{ props.errorText }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { vTapGuard } from '../shared/tapGuard'
import { AS_TYPED, isImeKey, isShortcut, vValue } from '../shared/typing'
import { resolveSize, useConfig, useLocale } from '../shared/config'
import { useFormField } from '../shared/formContext'
import type { ComponentSize, Recordable, SelectOption } from '../shared/types/ui.types'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRangeCheck } from '../shared/useRangeCheck'
import { vStayInView } from '../shared/stayInView'
import { useOwnValue } from '../shared/useOwnValue'
import { vControlled } from '../shared/controlled'
import { useActiveItem } from '../shared/useActiveItem'
import { useRowAnchor } from '../shared/useRowAnchor'
import { useRowWindow, type WindowItem } from '../shared/useRowWindow'

/**
 * ChptSelect（CHPT 主題） - 下拉選單
 *
 * 兩種模式，依用到的功能自動切換：
 * - 原生模式（預設）：<select>，手機上是系統選單
 * - 自訂模式：用到 multiple / filterable / clearable / remote 任一個時，改成 WAI-ARIA combobox + listbox
 *   - 多選：選取的值顯示成標籤，超過 maxTagCount 個收合成「+N」；Backspace 刪最後一個；按住 Shift 選一整段
 *   - 搜尋：filterable 依顯示文字過濾（不分大小寫）；remote 時不在本地過濾，改發 search 事件（防抖）由使用端換 options
 *   - 分組：選項物件有 group 欄位（或 groupKey 指定的欄位）時，依出現順序分組並顯示組名
 *   - 鍵盤：↓ / ↑ 移動（略過停用的選項）、Home / End、Enter 選取、Escape 關閉、Tab 離開
 *   - 遠端搜尋換掉 options 之後，已選的值仍顯示原本的文字（元件記得看過的選項）
 *   - 大量選項：超過 100 列時只畫看得到的附近，不用設定；virtual 是每列固定高度（itemHeight）的版本
 */

export type SelectValue = string | number
export type SelectModelValue = SelectValue | SelectValue[] | null

export interface ChptSelectProps {
  /** v-model 值；多選時是陣列 */
  modelValue?: SelectModelValue
  /** 選項：字串陣列或 SelectOption 物件陣列 */
  options?: Array<SelectOption | string | number>
  /** Label */
  label?: string
  /** 佔位符 */
  placeholder?: string
  /** 尺寸 */
  size?: ComponentSize
  /** 是否禁用 */
  disabled?: boolean
  /** 是否全寬 */
  fullWidth?: boolean
  /** 物件選項的 value key */
  valueKey?: string
  /** 物件選項的 label key */
  labelKey?: string
  /** 物件選項的 disabled key */
  disabledKey?: string
  /** 物件選項的分組 key */
  groupKey?: string
  /** 是否將值轉為數字（原生模式） */
  numberValue?: boolean
  /** 錯誤訊息 */
  errorText?: string
  /** 多選 */
  multiple?: boolean
  /** 可輸入文字過濾選項 */
  filterable?: boolean
  /** 可一鍵清除 */
  clearable?: boolean
  /** 遠端搜尋：不在本地過濾，輸入時發 search 事件 */
  remote?: boolean
  /** 遠端搜尋的防抖（毫秒） */
  searchDelay?: number
  /** 載入中（遠端搜尋時由使用端控制） */
  loading?: boolean
  /** 多選時最多顯示幾個標籤，其餘收合成 +N；0 表示全部顯示 */
  maxTagCount?: number
  /** 多選時最多可選幾個；0 表示不限 */
  maxCount?: number
  /** 沒有選項時的文字 */
  emptyText?: string
  /** 搜尋沒有結果時的文字 */
  noMatchText?: string
  /**
   * 虛擬捲動：清單只渲染看得到的列，每列固定高度（itemHeight），option 插槽的內容要放得進這個高度（自訂模式才有作用）。
   * 沒設定時，超過 100 列也只畫看得到的附近，每列高度可以不同。
   */
  virtual?: boolean
  /** 虛擬捲動時每列的高度（px）；0 = 自動（有 description 時 48，否則 32） */
  itemHeight?: number
}

const props = withDefaults(defineProps<ChptSelectProps>(), {
  modelValue: '',
  options: () => [],
  label: '',
  placeholder: '',
  // 沒傳時看 ChptConfigProvider，再沒有才是 'sm'（見 shared/config.ts）
  size: undefined,
  disabled: false,
  fullWidth: false,
  valueKey: '',
  labelKey: '',
  disabledKey: 'disabled',
  groupKey: 'group',
  numberValue: false,
  errorText: '',
  multiple: false,
  filterable: false,
  clearable: false,
  remote: false,
  searchDelay: 300,
  loading: false,
  maxTagCount: 3,
  maxCount: 0,
  emptyText: undefined,
  noMatchText: undefined,
  virtual: false,
  itemHeight: 0,
})

const config = useConfig()
const size = computed(() => resolveSize(props.size, config, 'sm'))
const i18n = useLocale()
const t = computed(() => i18n.value.selectBox)

const emit = defineEmits<{
  (e: 'update:modelValue', value: SelectModelValue): void
  /** 選取值改變（自訂模式） */
  (e: 'change', value: SelectModelValue): void
  /** 輸入搜尋文字（remote 時已防抖） */
  (e: 'search', query: string): void
  /** 按清除鈕 */
  (e: 'clear'): void
  /** 選單打開 / 關閉 */
  (e: 'visible-change', open: boolean): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<SelectModelValue>(() => props.modelValue, (v) => emit('update:modelValue', v))
useKeepFocus()

/**
 * id 與錯誤狀態：放在 ChptFormItem 裡時用 FormItem 給的 id（它的 <label for> 才指得到），
 * 驗證失敗時自動變紅框並以 aria-describedby 指向 FormItem 的錯誤訊息。
 */
const { id, errorId, invalid, describedBy, required } = useFormField(() => props.errorText)

/**
 * 尺寸對應的幾何，高度取自 design tokens 的 control
 * （xs 24 / sm 32 / md 40 / lg 48 / xl 56px），與按鈕同一套。
 *
 * ⚠️ 原本靠 py-* 撐高度，算出來是 22 / 30 / 38 / 46px —— 比同尺寸的按鈕
 *    各矮 2px。工具列上輸入框與按鈕並排時，就是這 2px 讓整列看起來沒對齊。
 *    改用 h-control-* 後兩者完全一致（Tailwind 的 border-box 已把邊框算進去）。
 */
const sizeClass = computed(() => {
  const map: Record<ComponentSize, string> = {
    xs: 'text-xs h-control-xs px-2',
    sm: 'text-sm h-control-sm px-3',
    md: 'text-base h-control-md px-4',
    lg: 'text-lg h-control-lg px-6',
    xl: 'text-xl h-control-xl px-5',
  }
  return map[size.value]
})
/** 自訂模式的外框：多選時標籤會換行，所以用最小高度 */
const boxClass = computed(() => {
  const map: Record<ComponentSize, string> = {
    xs: 'text-xs min-h-control-xs px-1.5 py-0.5',
    sm: 'text-sm min-h-control-sm px-2 py-1',
    md: 'text-base min-h-control-md px-3 py-1',
    lg: 'text-lg min-h-control-lg px-4 py-1.5',
    xl: 'text-xl min-h-control-xl px-4 py-2',
  }
  return map[size.value]
})

const isObject = (option: SelectOption | string | number): option is SelectOption =>
  typeof option === 'object' && option !== null

/**
 * 用 valueKey / labelKey / disabledKey 取值時，選項其實可以是任意形狀的物件
 * （SelectOption 只是最常見的那一種），而 SelectOption 沒有索引簽章，
 * 直接 `as Record<...>` 會被 TS 擋下。統一從這裡經 unknown 轉一次。
 */
const asRecord = (option: SelectOption): Recordable => option as unknown as Recordable

/** 取得選項的值 */
function getOptionValue(option: SelectOption | string | number): string | number {
  if (isObject(option)) {
    return props.valueKey
      ? (asRecord(option)[props.valueKey] as string | number)
      : option.value
  }
  return option
}

/** 取得選項的顯示文字 */
function getOptionLabel(option: SelectOption | string | number): string {
  if (isObject(option)) {
    return props.labelKey ? String(asRecord(option)[props.labelKey]) : option.label
  }
  return String(option)
}

/** 取得選項是否禁用 */
function getOptionDisabled(option: SelectOption | string | number): boolean {
  if (isObject(option)) {
    return Boolean(asRecord(option)[props.disabledKey])
  }
  return false
}

/** 變更事件（原生模式） */
function handleChange(event: Event): void {
  let value: string | number = (event.target as HTMLSelectElement).value
  if (props.numberValue && value !== '') {
    value = Number(value)
  }
  commit(value)
}

// ============ 自訂模式 ============

const custom = computed(() => props.multiple || props.filterable || props.clearable || props.remote)
const searchable = computed(() => props.filterable || props.remote)
const uid = useId()
const listId = `${uid}-list`
const optionId = (i: number) => `${uid}-opt-${i}`
const inputRef = ref<HTMLInputElement | null>(null)

const open = ref(false)
const query = ref('')
const liveMessage = ref('')

const keyOf = (v: SelectValue) => `${typeof v}:${v}`
/** 看過的選項文字（遠端搜尋換掉 options 後，已選的值仍要顯示原本的文字） */
const seen = new Map<string, string>()
watch(
  () => props.options,
  (opts) => opts.forEach((o) => seen.set(keyOf(getOptionValue(o)), getOptionLabel(o))),
  { immediate: true },
)

interface Row {
  key: string
  value: SelectValue
  label: string
  description?: string
  disabled: boolean
  group: string
  /** 這一列是某組的第一列時，組名 */
  header?: string
  option: SelectOption | string | number
}

const allRows = computed<Row[]>(() => {
  const rows = props.options.map((option) => {
    const value = getOptionValue(option)
    const label = getOptionLabel(option)
    const group = isObject(option) ? asRecord(option)[props.groupKey] : undefined
    return {
      key: keyOf(value),
      value,
      label,
      description: isObject(option) ? option.description : undefined,
      disabled: getOptionDisabled(option),
      group: group === undefined || group === null || group === '' ? '' : String(group),
      option,
    }
  })
  // 依組出現的順序排（同組的放一起），沒有組的放最前面
  const groups = new Map<string, Row[]>([['', []]])
  for (const r of rows) groups.set(r.group, groups.get(r.group) ?? []).get(r.group)!.push(r)
  return [...groups].flatMap(([header, members]) => members.map((r, i) => (header && i === 0 ? { ...r, header } : r)))
})

const rows = computed<Row[]>(() => {
  const q = query.value.trim().toLowerCase()
  if (!q || props.remote) return allRows.value
  const matched = allRows.value.filter((r) => r.label.toLowerCase().includes(q) || String(r.value).toLowerCase().includes(q))
  // 過濾後重新標組名（原本的第一列可能被濾掉）
  let last: string | undefined
  return matched.map((r) => {
    const header = r.group && r.group !== last ? r.group : undefined
    last = r.group
    return { ...r, header }
  })
})

/** 停在哪一個選項：選項更新了（前面多一筆、順序變了）還是同一個，按 Enter 才不會選錯 */
const active = useActiveItem(() => rows.value, {
  keyOf: (r) => r.key,
  skip: (r) => r.disabled,
  // 打開時停在目前選取的；搜尋中、沒有選取時是第一個可選的
  initial: (first) => {
    const i = query.value ? -1 : rows.value.findIndex((r) => isSelected(r.value) && !r.disabled)
    return i >= 0 ? i : first
  },
})
const activeIndex = active.index

const selectedValues = computed<SelectValue[]>(() => {
  const v = model.value
  if (props.multiple) return Array.isArray(v) ? v : v === '' || v === null || v === undefined ? [] : [v]
  return v === '' || v === null || v === undefined || Array.isArray(v) ? [] : [v]
})
const selectedKeys = computed(() => new Set(selectedValues.value.map(keyOf)))
const isSelected = (v: SelectValue) => selectedKeys.value.has(keyOf(v))
const hasValue = computed(() => selectedValues.value.length > 0)
/** ✅ 值 → 文字：每個標籤都要查，選項上千筆時不能每次從頭找（重複的值用第一個） */
const labels = computed(() => new Map(allRows.value.map((r) => [r.key, r.label] as const).reverse()))
const labelOf = (v: SelectValue) => labels.value.get(keyOf(v)) ?? seen.get(keyOf(v)) ?? String(v)

const shownTags = computed(() => (props.maxTagCount > 0 ? selectedValues.value.slice(0, props.maxTagCount) : selectedValues.value))
const hiddenTagCount = computed(() => selectedValues.value.length - shownTags.value.length)
const hiddenTagTitle = computed(() => selectedValues.value.slice(shownTags.value.length).map(labelOf).join(t.value.listSep))

const inputText = computed(() => {
  if (searchable.value && open.value) return query.value
  if (props.multiple) return ''
  return hasValue.value ? labelOf(selectedValues.value[0]) : ''
})
const inputPlaceholder = computed(() => {
  if (props.multiple) return hasValue.value ? '' : props.placeholder
  // 單選搜尋中：把目前的值當提示
  if (searchable.value && open.value && hasValue.value) return labelOf(selectedValues.value[0])
  return props.placeholder
})

function setOpen(v: boolean) {
  if (props.disabled || open.value === v) return
  open.value = v
  emit('visible-change', v)
  if (v) {
    shownQuery = ''
    active.reset()
  } else {
    query.value = ''
    activeIndex.value = -1
  }
}

function move(step: 1 | -1) {
  if (!open.value) return setOpen(true)
  activeIndex.value = active.next(step)
}

// ===== 目前項目捲進可視範圍 =====
const listRef = ref<HTMLElement | null>(null)
/** 清單最高多高（max-h-64）；畫面放不下時 v-stay-in-view 會再縮矮 */
const LIST_MAX = 256
/**
 * ⚠️ 原本用方向鍵往下移，選單（最高 16rem）不會跟著捲：第 9 個之後的項目被選到了卻看不見，
 *    只能靠螢幕閱讀器知道停在哪。
 */
function revealActive(): void {
  if (!open.value || activeIndex.value < 0) return
  if (virtualOn.value) return revealVirtual(activeIndex.value)
  nextTick(() => document.getElementById(optionId(activeIndex.value))?.scrollIntoView?.({ block: 'nearest' }))
}
watch([active.key, open], revealActive)

// ===== 虛擬捲動 =====
interface RenderItem {
  key: string
  /** 組名列 */
  header?: string
  /** 選項列在 rows 裡的索引 */
  index: number
  row: Row
}
const virtualOn = computed(() => props.virtual && custom.value)
const rowHeight = computed(() => props.itemHeight || (rows.value.some((r) => r.description) ? 48 : 32))
const rowOffset = computed(() => {
  const h = rowHeight.value
  return (i: number) => i * h
})
/** 組名與選項攤平成一列一列（組名也佔一列） */
const flatItems = computed<RenderItem[]>(() => {
  const out: RenderItem[] = []
  rows.value.forEach((row, index) => {
    if (row.header) out.push({ key: `h:${row.key}`, header: row.header, index, row })
    out.push({ key: row.key, index, row })
  })
  return out
})
/** 選項索引 → 在攤平清單裡的位置 */
const flatPos = computed(() => {
  const pos: number[] = []
  flatItems.value.forEach((item, i) => {
    if (!item.header) pos[item.index] = i
  })
  return pos
})
const scrollTop = ref(0)
const OVERSCAN = 6
const windowRange = computed(() => {
  const h = rowHeight.value
  const n = flatItems.value.length
  const top = Math.min(scrollTop.value, Math.max(0, n * h - LIST_MAX))
  const start = Math.max(0, Math.floor(top / h) - OVERSCAN)
  const end = Math.min(n, Math.ceil((top + LIST_MAX) / h) + OVERSCAN)
  return { start, end, top: start * h, bottom: (n - end) * h }
})
/** ✅ 沒開 virtual 時，列很多也只畫看得到的附近（每列高度可以不同）；停著的那一個一定在，鍵盤、報讀器才指得到 */
const shown = useRowWindow({
  rows: () => (virtualOn.value ? [] : flatItems.value),
  keyOf: (item) => item.key,
  box: () => listRef.value,
  estimate: (item) => (item.header ? 26 : item.row.description ? 48 : 32),
  keep: () => [flatPos.value[activeIndex.value] ?? -1],
})
const renderItems = computed<WindowItem<RenderItem>[]>(() => {
  if (!virtualOn.value) return shown.items
  const { start, end } = windowRange.value
  return flatItems.value.slice(start, end).map((row, i) => ({ key: row.key, row, index: start + i }))
})
/** 清單裡不是每個選項都在：報讀器要另外告訴它總共幾個 */
const partial = computed(() => virtualOn.value || shown.long)
function onListScroll() {
  if (virtualOn.value && listRef.value) scrollTop.value = listRef.value.scrollTop
}
/**
 * 讓第 index 個選項落在可視範圍：先改 scrollTop（同一輪就把那一列渲染出來，
 * aria-activedescendant 才指得到元素），清單顯示後再同步到 DOM。
 */
function revealVirtual(index: number) {
  const h = rowHeight.value
  const pos = flatPos.value[index]
  if (pos === undefined) return
  // 是組內第一個時連組名一起露出來
  const top = (flatItems.value[pos - 1]?.header ? pos - 1 : pos) * h
  const bottom = (pos + 1) * h
  const reveal = () => {
    // 上下的內距（py-1）不算
    const view = listRef.value?.clientHeight ? listRef.value.clientHeight - 8 : LIST_MAX
    if (top < scrollTop.value) scrollTop.value = top
    else if (bottom > scrollTop.value + view) scrollTop.value = bottom - view
  }
  reveal()
  nextTick(() => {
    // 剛打開時要等清單排好，才知道有沒有被縮矮
    reveal()
    if (listRef.value && listRef.value.scrollTop !== scrollTop.value) listRef.value.scrollTop = scrollTop.value
  })
}

// ===== 不能搜尋時：打字跳到開頭相符的選項（WAI-ARIA select-only combobox） =====
let typeBuffer = ''
let typeTimer: ReturnType<typeof setTimeout> | undefined
function typeahead(char: string): void {
  clearTimeout(typeTimer)
  typeTimer = setTimeout(() => (typeBuffer = ''), 500)
  if (!open.value) setOpen(true)
  // 同一個字重複按：在開頭相符的選項間輪替；否則累積成字串比對
  const repeat = typeBuffer.length > 0 && [...typeBuffer].every((c) => c === char)
  typeBuffer += char.toLowerCase()
  const needle = repeat ? char.toLowerCase() : typeBuffer
  const n = rows.value.length
  const start = repeat || typeBuffer.length === 1 ? activeIndex.value + 1 : Math.max(activeIndex.value, 0)
  for (let k = 0; k < n; k++) {
    const i = (start + k) % n
    const row = rows.value[i]
    if (!row.disabled && row.label.toLowerCase().startsWith(needle)) {
      activeIndex.value = i
      return
    }
  }
}
onBeforeUnmount(() => clearTimeout(typeTimer))

function commit(next: SelectModelValue) {
  model.value = next
  emit('change', next)
}

/** 多選：這幾個都選起來（最多到 maxCount），或都取消 */
function pick(values: readonly SelectValue[], on: boolean) {
  const wanted = values.filter((v) => isSelected(v) !== on)
  const room = on && props.maxCount > 0 ? Math.max(0, props.maxCount - selectedValues.value.length) : wanted.length
  const changed = wanted.slice(0, room)
  const keys = new Set(changed.map(keyOf))
  if (changed.length) commit(on ? [...selectedValues.value, ...changed] : selectedValues.value.filter((v) => !keys.has(keyOf(v))))
  if (wanted.length > room) liveMessage.value = t.value.maxReached(props.maxCount)
  else if (changed.length === 1) liveMessage.value = on ? t.value.selected(labelOf(changed[0])) : t.value.deselected(labelOf(changed[0]))
  else if (changed.length) liveMessage.value = on ? t.value.selectedMany(changed.length) : t.value.deselectedMany(changed.length)
}
const unpick = (v: SelectValue) => pick([v], false)

/** 按住 Shift 選：從上一次選的到這一個一起改，只算搜尋後看得到、沒停用的 */
const range = useRangeCheck<SelectValue>(() => rows.value.filter((r) => !r.disabled).map((r) => r.value))

function choose(index: number, { shiftKey }: { shiftKey: boolean }) {
  const row = rows.value[index]
  if (!row || row.disabled || props.disabled) return
  if (props.multiple) {
    const { keys, on } = range.pick(row.value, isSelected, shiftKey)
    pick(keys, on)
    activeIndex.value = index
    // 搜尋後選了一個就清掉搜尋字，方便接著找下一個
    query.value = ''
    inputRef.value?.focus()
  } else {
    commit(row.value)
    liveMessage.value = t.value.selected(row.label)
    setOpen(false)
  }
}

function clearAll() {
  commit(props.multiple ? [] : '')
  emit('clear')
  query.value = ''
  liveMessage.value = t.value.cleared
  inputRef.value?.focus()
}

let timer: ReturnType<typeof setTimeout> | null = null
onBeforeUnmount(() => timer && clearTimeout(timer))
function onInput(e: Event) {
  query.value = (e.target as HTMLInputElement).value
  if (!open.value) setOpen(true)
  active.reset()
  if (props.remote) {
    if (timer) clearTimeout(timer)
    const q = query.value
    timer = setTimeout(() => emit('search', q), props.searchDelay)
  } else {
    emit('search', query.value)
  }
}

/** 畫面上的是哪個搜尋字的結果；remote 時字先變、結果晚一點才回來 */
let shownQuery = ''
/** 這次是換了搜尋字，不是選項自己更新了 */
const searched = () => query.value !== shownQuery
watch(rows, () => (shownQuery = query.value), { flush: 'post' })
useRowAnchor({
  scroller: () => listRef.value,
  rows: () => flatItems.value,
  keyOf: (item) => item.key,
  offsets: () => rowOffset.value,
  scrollTop,
  skip: () => !virtualOn.value || !open.value || searched(),
})
watch(rows, (rs) => {
  if (searched()) {
    if (virtualOn.value) {
      scrollTop.value = 0
      if (listRef.value) listRef.value.scrollTop = 0
    }
    // 停在第一個，除非等結果的時候自己移過了
    if (open.value && !active.moved()) active.reset()
    revealActive()
  }
  if (open.value && query.value) liveMessage.value = t.value.results(rs.length)
})

function onKeydown(e: KeyboardEvent) {
  // Alt + ↓ 是打開清單的按法（跟瀏覽器的下拉選單一樣），其他快捷鍵交給瀏覽器
  const opening = e.altKey && e.key === 'ArrowDown'
  if (isImeKey(e) || (isShortcut(e) && !opening && e.key !== 'Backspace')) return
  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      if (e.altKey) return setOpen(true)
      return move(1)
    case 'ArrowUp':
      e.preventDefault()
      return move(-1)
    case 'Home':
      if (!open.value) return
      e.preventDefault()
      activeIndex.value = active.first()
      return
    case 'End':
      if (!open.value) return
      e.preventDefault()
      activeIndex.value = active.first(-1)
      return
    case 'Enter':
      e.preventDefault()
      if (!open.value) return setOpen(true)
      if (activeIndex.value >= 0) choose(activeIndex.value, e)
      return
    case ' ':
      // 正在打字跳選項（例如「Line 2」）時空白是比對字串的一部分
      if (!searchable.value && typeBuffer) {
        e.preventDefault()
        return typeahead(' ')
      }
      // 可搜尋時空白是字元；不可搜尋時跟 Enter 一樣
      if (searchable.value && open.value) return
      e.preventDefault()
      if (!open.value) return setOpen(true)
      if (activeIndex.value >= 0) choose(activeIndex.value, e)
      return
    case 'Escape':
      if (open.value) {
        e.preventDefault()
        setOpen(false)
      }
      return
    case 'Tab':
      setOpen(false)
      return
    case 'Backspace':
      if (props.multiple && !query.value && hasValue.value) {
        unpick(selectedValues.value[selectedValues.value.length - 1])
      }
      return
    default:
      if (!searchable.value && e.key.length === 1 && e.key !== ' ') {
        e.preventDefault()
        typeahead(e.key)
      }
  }
}

function onBlur() {
  setOpen(false)
}
function onBoxMousedown(e: MouseEvent) {
  if (props.disabled) return
  // 點外框任何地方都把焦點留在輸入框，並切換開關
  if (e.target !== inputRef.value) e.preventDefault()
  inputRef.value?.focus()
  setOpen(!open.value)
}

defineExpose({
  /** 打開選單 */
  open: () => {
    inputRef.value?.focus()
    setOpen(true)
  },
  /** 關閉選單 */
  close: () => setOpen(false),
  /** 聚焦 */
  focus: () => inputRef.value?.focus(),
})
</script>
