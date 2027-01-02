<template>
  <div ref="root" class="relative flex flex-col gap-1" :class="props.fullWidth ? 'w-full' : 'w-fit'">
    <label v-if="props.label" :id="labelId" :for="id" class="text-sm text-content-secondary">
      {{ props.label }}
    </label>

    <div class="relative flex items-center" :class="props.fullWidth ? 'w-full' : 'self-start'">
      <button
        :id="id"
        ref="trigger"
        type="button"
        aria-haspopup="dialog"
        :aria-expanded="isOpen"
        :aria-controls="isOpen ? panelId : undefined"
        :aria-labelledby="buttonLabelledBy"
        :aria-invalid="invalid ? 'true' : undefined"
        :aria-describedby="describedBy"
        :aria-required="required || undefined"
        v-disabled="props.disabled"
        class="flex min-w-[12rem] items-center gap-2 rounded-md border text-left shadow-sm transition-colors focus:outline-none focus:ring-1"
        :class="[
          sizeClass,
          props.fullWidth ? 'w-full' : '',
          invalid
            ? 'border-danger focus:border-danger focus:ring-danger'
            : 'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus',
          props.disabled ? 'cursor-not-allowed bg-surface-tertiary text-content-disabled' : 'bg-surface-primary text-content-primary',
        ]"
        @click="toggle"
        @keydown="onTriggerKeydown"
      >
        <span :id="valueId" class="flex-1 truncate" :class="displayText ? (props.disabled ? '' : 'text-content-primary') : 'text-content-tertiary'">
          {{ displayText || (props.placeholder ?? t.common.pleaseSelect) }}
        </span>
        <ChptIcon
          :size="16"
          :color="props.disabled ? 'current' : 'content-tertiary'"
          class="shrink-0 transition-transform"
          :class="[isOpen ? 'rotate-180' : '', showClear ? 'invisible' : '']"
        >expand_more</ChptIcon>
      </button>

      <button
        v-if="showClear"
        type="button"
        :aria-label="t.clear"
        class="touch-target-sm absolute right-2 inline-flex text-content-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus rounded"
        @click="clear"
      >
        <ChptIcon :size="16" color="current">close</ChptIcon>
      </button>

      <div
        v-if="isOpen"
        :id="panelId"
        ref="panel"
        role="dialog"
        :aria-label="props.label ? t.cascader.choose(props.label) : t.cascader.chooseItem"
        v-stay-in-view
        class="absolute left-0 top-full z-dropdown mt-1 flex max-w-[calc(100vw-2rem)] overflow-x-auto rounded-lg border border-stroke-light bg-surface-primary shadow-lg"
        @keydown="onPanelKeydown"
      >
        <ul
          v-for="(column, level) in columns"
          :key="level"
          role="listbox"
          :aria-label="level === 0 ? props.label || t.cascader.level(1) : columnLabel(level)"
          class="max-h-64 w-44 shrink-0 overflow-auto border-r border-stroke-light py-1 last:border-r-0"
        >
          <li
            v-for="(node, index) in column.nodes"
            :key="String(node.value)"
            role="option"
            :tabindex="focusLevel === level && focusIndex === index ? 0 : -1"
            :aria-selected="activePath[level] === node.value"
            :aria-disabled="node.disabled || undefined"
            class="flex h-control-sm cursor-pointer items-center gap-2 px-3 text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus sr-only-parent"
            :class="
              node.disabled
                ? 'cursor-not-allowed text-content-disabled'
                : activePath[level] === node.value
                  ? 'bg-accent-subtle font-medium text-accent-on-subtle'
                  : 'text-content-primary hover:bg-surface-tertiary'
            "
            @click="onOptionClick(level, index)"
            @mouseenter="onOptionHover(level, index)"
          >
            <span class="flex-1 truncate">
              <slot name="option" :node="node" :level="level">{{ node.label }}</slot>
            </span>
            <ChptIcon
              v-if="loadingKey === keyOf([...activePath.slice(0, level), node.value])"
              :size="16"
              color="current"
              class="animate-spin"
            >progress_activity</ChptIcon>
            <template v-else-if="!isLeaf(node, level)">
              <ChptIcon :size="16" color="current">chevron_right</ChptIcon>
              <span class="sr-only">{{ t.cascader.hasChildren }}</span>
            </template>
          </li>
          <li v-if="!column.nodes.length" role="presentation" class="px-3 py-1.5 text-sm text-content-tertiary">
            {{ props.emptyText ?? t.common.noData }}
          </li>
        </ul>
      </div>
    </div>

    <p v-if="props.errorText" :id="errorId" role="alert" class="text-xs text-danger">{{ props.errorText }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowReactive, useId, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { onClickOutside } from '../shared/onClickOutside'
import { vDisabled } from '../shared/disabled'
import { useFormField } from '../shared/formContext'
import type { ComponentSize } from '../shared/types/ui.types'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vStayInView } from '../shared/stayInView'
import { isShortcut } from '../shared/typing'
import { useActiveItem } from '../shared/useActiveItem'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptCascader（CHPT 主題） - 級聯選擇
 *
 * 有層級的選項一欄一欄往右展開選：廠區 → 產線 → 機台、縣市 → 區 → 里。
 * v-model 是整條路徑的值陣列（['fab-a', 'smt', 'l1']），畫面顯示「FAB-A / SMT / Line 1」。
 *
 * - changeOnSelect：中間層也能當成答案（選到「SMT」就停）
 * - expandTrigger="hover"：滑過就展開下一層
 * - load(node)：子層用到才去查（節點沒有 children 且沒標 leaf: true 時視為還有下一層）
 *
 * 無障礙：
 *   - 觸發鈕開啟一個非模態 dialog，每一欄是一個 listbox（第 2 欄起以上一層的名稱命名）
 *   - ↑ ↓ 在同一欄移動、→ / Enter 進入下一層、← 回上一層、Home / End、Escape 關閉並歸還焦點
 *   - 有下一層的選項附帶「（有下一層）」給螢幕閱讀器
 */

export interface CascaderOption {
  value: string | number
  label: string
  children?: CascaderOption[]
  disabled?: boolean
  /** 明確標示為葉節點（搭配 load 時用：沒有這個標記的節點都會嘗試載入下一層） */
  leaf?: boolean
  [key: string]: unknown
}

type Value = string | number

interface ChptCascaderProps {
  /** v-model：路徑值陣列 */
  modelValue?: Value[] | null
  options?: CascaderOption[]
  label?: string
  placeholder?: string
  /** 顯示時各層之間的分隔 */
  separator?: string
  /** 顯示整條路徑；false 時只顯示最後一層 */
  showAllLevels?: boolean
  /** 中間層也可以選 */
  changeOnSelect?: boolean
  /** 展開下一層的方式 */
  expandTrigger?: 'click' | 'hover'
  /** 延遲載入子層 */
  load?: (node: CascaderOption, path: CascaderOption[]) => Promise<CascaderOption[]>
  clearable?: boolean
  disabled?: boolean
  size?: ComponentSize
  fullWidth?: boolean
  errorText?: string
  emptyText?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptCascaderProps>(), {
  modelValue: null,
  options: () => [],
  label: '',
  placeholder: undefined,
  separator: ' / ',
  showAllLevels: true,
  changeOnSelect: false,
  expandTrigger: 'click',
  load: undefined,
  clearable: false,
  disabled: false,
  size: 'sm',
  fullWidth: false,
  errorText: '',
  emptyText: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: Value[] | null): void
  (e: 'change', value: Value[] | null, nodes: CascaderOption[]): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<Value[] | null>(() => props.modelValue, (v) => emit('update:modelValue', v))
useKeepFocus()

const { id, errorId, invalid, describedBy, required, labelledBy } = useFormField(() => props.errorText)
const uid = useId()
const panelId = `${uid}-panel`
const labelId = `${uid}-label`
const valueId = `${uid}-value`
/**
 * 觸發鈕的名稱 = 標籤 + 目前的值（「機台 FAB-A / SMT / SMT-01」）。
 * ⚠️ 只靠 <label for> 的話，按鈕的名稱會被標籤整個蓋掉，螢幕閱讀器只唸「機台，按鈕」，聽不到選了什麼。
 */
const buttonLabelledBy = computed(() =>
  [labelledBy.value ?? (props.label ? labelId : undefined), valueId].filter(Boolean).join(' ')
)

const root = useTemplateRef<HTMLElement>('root')
const trigger = useTemplateRef<HTMLButtonElement>('trigger')
const panel = useTemplateRef<HTMLElement>('panel')

const isOpen = ref(false)
/** 面板裡目前展開的路徑（還沒確定之前可以跟 modelValue 不同） */
const activePath = ref<Value[]>([])
const focusLevel = ref(0)

// ---- 延遲載入 ----

const keyOf = (path: Value[]) => JSON.stringify(path)
/** load 回來的子層，以路徑為 key */
const loaded = shallowReactive(new Map<string, CascaderOption[]>())
const loadingKey = ref<string | null>(null)

function childrenOf(node: CascaderOption, path: Value[]): CascaderOption[] | undefined {
  return node.children ?? loaded.get(keyOf(path))
}

function isLeaf(node: CascaderOption, level: number): boolean {
  if (node.leaf !== undefined) return node.leaf
  const path = [...activePath.value.slice(0, level), node.value]
  const children = childrenOf(node, path)
  if (children) return children.length === 0
  return !props.load
}

/** 從根依序走訪路徑，回傳每一層的節點（走不到的地方就停） */
function resolve(path: Value[]): CascaderOption[] {
  const nodes: CascaderOption[] = []
  let list: CascaderOption[] | undefined = props.options
  for (let i = 0; i < path.length && list; i++) {
    const node: CascaderOption | undefined = list.find((n) => n.value === path[i])
    if (!node) break
    nodes.push(node)
    list = childrenOf(node, path.slice(0, i + 1))
  }
  return nodes
}

const columns = computed(() => {
  const cols: { nodes: CascaderOption[] }[] = [{ nodes: props.options }]
  const nodes = resolve(activePath.value)
  nodes.forEach((node, i) => {
    const children = childrenOf(node, activePath.value.slice(0, i + 1))
    if (children && children.length) cols.push({ nodes: children })
  })
  return cols
})

function columnLabel(level: number): string {
  return resolve(activePath.value)[level - 1]?.label ?? t.value.cascader.level(level + 1)
}

const selectedNodes = computed(() => resolve(model.value ?? []))

const displayText = computed(() => {
  const path = model.value ?? []
  if (!path.length) return ''
  const nodes = selectedNodes.value
  // 延遲載入的子層還沒載過時，找不到的部分直接顯示值本身
  const labels = path.map((v, i) => nodes[i]?.label ?? String(v))
  return props.showAllLevels ? labels.join(props.separator) : labels[labels.length - 1]
})

const showClear = computed(() => props.clearable && !props.disabled && !!model.value?.length)

// ---- 焦點 ----

/** 停在哪一個選項：開著時選項更新了（多一個、順序變了）還是同一個，按 Enter 才不會選錯 */
const active = useActiveItem(() => columns.value[focusLevel.value]?.nodes ?? [], {
  keyOf: (node) => node.value,
  skip: (node) => node.disabled,
  back: { box: () => columnEl(focusLevel.value), focus: (index) => void focusOption(focusLevel.value, index) },
})
const focusIndex = active.index
const columnEl = (level: number) => panel.value?.querySelectorAll('[role="listbox"]')[level]

async function focusOption(level: number, index: number): Promise<void> {
  if (index < 0) return
  focusLevel.value = level
  focusIndex.value = index
  await nextTick()
  columnEl(level)?.querySelectorAll<HTMLElement>('[role="option"]')[index]?.focus()
}

/** 第 level 欄第一個可以選的 */
const firstEnabled = (level: number): number => columns.value[level]?.nodes.findIndex((n) => !n.disabled) ?? -1

// ---- 開關 ----

async function open(): Promise<void> {
  if (props.disabled || isOpen.value) return
  // 從目前的值開始（只保留還對得上選項的那一段）
  const nodes = resolve(model.value ?? [])
  activePath.value = nodes.map((n) => n.value)
  isOpen.value = true
  const level = Math.max(0, nodes.length - 1)
  const column = columns.value[level]?.nodes ?? []
  const index = nodes.length ? column.findIndex((n) => n.value === nodes[level].value) : firstEnabled(0)
  await focusOption(level, Math.max(0, index))
}

function close(returnFocus = false): void {
  if (!isOpen.value) return
  isOpen.value = false
  if (returnFocus) trigger.value?.focus()
}

function toggle(): void {
  if (isOpen.value) close()
  else open()
}

function commit(path: Value[]): void {
  const value = path.length ? [...path] : null
  model.value = value
  emit('change', value, resolve(path))
}

function clear(): void {
  commit([])
  trigger.value?.focus()
}

// ---- 展開 / 選取 ----

/** 展開某一欄的某個節點；回傳是否有下一層 */
async function expand(level: number, index: number): Promise<boolean> {
  const node = columns.value[level]?.nodes[index]
  if (!node || node.disabled) return false
  const path = [...activePath.value.slice(0, level), node.value]
  activePath.value = path
  focusLevel.value = level
  focusIndex.value = index

  if (!node.children && props.load && node.leaf !== true && !loaded.has(keyOf(path))) {
    const key = keyOf(path)
    loadingKey.value = key
    try {
      const children = await props.load(node, resolve(path))
      loaded.set(key, children ?? [])
    } catch {
      loaded.set(key, [])
    } finally {
      if (loadingKey.value === key) loadingKey.value = null
    }
    // 載入期間使用者可能已經改點別的
    if (keyOf(activePath.value) !== key) return false
  }
  return !isLeaf(node, level)
}

async function activate(level: number, index: number, viaKeyboard: boolean): Promise<void> {
  // 先記著是哪一個：載入下一層的時候選項可能更新了，第幾個就不是它了
  const node = columns.value[level]?.nodes[index]
  if (!node || node.disabled) return
  const hasChildren = await expand(level, index)
  if (hasChildren) {
    if (props.changeOnSelect) commit(activePath.value)
    if (viaKeyboard) await focusOption(level + 1, firstEnabled(level + 1))
    return
  }
  if (activePath.value[level] !== node.value) return
  commit(activePath.value)
  close(true)
}

function onOptionClick(level: number, index: number): void {
  activate(level, index, false)
}

function onOptionHover(level: number, index: number): void {
  if (props.expandTrigger !== 'hover') return
  const node = columns.value[level]?.nodes[index]
  if (!node || node.disabled || isLeaf(node, level)) return
  expand(level, index)
}

// ---- 鍵盤 ----

function onTriggerKeydown(event: KeyboardEvent): void {
  // Alt + ↓ 也是打開清單的按法（跟瀏覽器的下拉選單一樣）
  if (isShortcut(event) && !event.altKey) return
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    open()
  }
}

/** 停著的那一欄不見了（上一層的選項更新時沒有了）：回到還在的最後一欄 */
watch(() => columns.value.length, (n) => {
  if (!isOpen.value || focusLevel.value < n) return
  focusLevel.value = n - 1
  focusIndex.value = columns.value[n - 1].nodes.findIndex((node) => node.value === activePath.value[n - 1])
})

function onPanelKeydown(event: KeyboardEvent): void {
  if (isShortcut(event)) return
  const level = focusLevel.value
  switch (event.key) {
    case 'ArrowDown':
      event.preventDefault()
      focusOption(level, active.next(1))
      break
    case 'ArrowUp':
      event.preventDefault()
      focusOption(level, active.next(-1))
      break
    case 'Home':
      event.preventDefault()
      focusOption(level, active.first())
      break
    case 'End':
      event.preventDefault()
      focusOption(level, active.first(-1))
      break
    case 'ArrowRight': {
      event.preventDefault()
      const node = columns.value[level]?.nodes[focusIndex.value]
      if (node && !node.disabled && !isLeaf(node, level)) activate(level, focusIndex.value, true)
      break
    }
    case 'ArrowLeft':
      event.preventDefault()
      if (level > 0) {
        const parentIndex = columns.value[level - 1].nodes.findIndex((n) => n.value === activePath.value[level - 1])
        activePath.value = activePath.value.slice(0, level)
        focusOption(level - 1, Math.max(0, parentIndex))
      }
      break
    case 'Enter':
    case ' ':
      event.preventDefault()
      activate(level, focusIndex.value, true)
      break
    case 'Escape':
      event.preventDefault()
      event.stopPropagation()
      close(true)
      break
    case 'Tab':
      close()
      break
  }
}

onClickOutside(root, () => close())

const sizeClass = computed(() => {
  const map: Record<ComponentSize, string> = {
    xs: 'text-xs h-control-xs px-2',
    sm: 'text-sm h-control-sm px-3',
    md: 'text-base h-control-md px-4',
    lg: 'text-lg h-control-lg px-6',
    xl: 'text-xl h-control-xl px-5',
  }
  return map[props.size]
})

defineExpose({ open, close: () => close(), getCheckedNodes: () => selectedNodes.value })
</script>
