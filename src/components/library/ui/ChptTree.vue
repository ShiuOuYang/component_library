<template>
  <div
    ref="root"
    role="tree"
    :aria-label="props.ariaLabel || undefined"
    :aria-multiselectable="props.checkable ? 'true' : undefined"
    class="flex flex-col text-sm"
    v-bind="range.bind"
    @keydown="onKeydown"
  >
    <template v-for="{ key, gap, row, index: i } in shown.items" :key="key">
    <div v-if="gap" v-bind="gap"></div>
    <div
      v-else
      :ref="(el) => setRowRef(row.node.key, el)"
      role="treeitem"
      :data-window-row="shown.long ? i : undefined"
      :aria-level="row.level"
      :aria-setsize="row.setSize"
      :aria-posinset="row.posInSet"
      :aria-expanded="row.hasChildren ? isExpanded(row.node.key) : undefined"
      :aria-selected="props.selectable && !props.checkable ? row.node.key === model : undefined"
      :aria-checked="props.checkable ? ariaChecked(row.node) : undefined"
      :aria-disabled="row.node.disabled ? 'true' : undefined"
      :aria-busy="loading.has(row.node.key) ? 'true' : undefined"
      :tabindex="i === tabStop ? 0 : -1"
      class="group flex items-center gap-1 rounded-md pr-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
      :class="[
        rowHeight,
        row.node.disabled
          ? 'cursor-not-allowed text-content-disabled'
          : props.selectable && row.node.key === model && !props.checkable
            ? 'cursor-pointer bg-accent-subtle text-accent-on-subtle'
            : 'cursor-pointer text-content-primary hover:bg-surface-tertiary',
      ]"
      :style="{ paddingLeft: `${(row.level - 1) * props.indent + 4}px` }"
      @click="onRowClick(row.node, i, $event)"
      @focus="activeIndex = i"
    >
      <!-- 展開箭頭（葉節點留同寬空位，文字才會對齊） -->
      <span
        class="inline-flex h-5 w-5 flex-shrink-0 items-center justify-center rounded text-content-tertiary"
        :class="row.hasChildren ? 'hover:bg-surface-muted hover:text-content-primary' : ''"
        aria-hidden="true"
        @click.stop="row.hasChildren && toggleExpand(row.node.key)"
      >
        <ChptIcon v-if="loading.has(row.node.key)" :size="16" color="current" class="animate-spin" data-loading>progress_activity</ChptIcon>
        <ChptIcon
          v-else-if="row.hasChildren"
          :size="18"
          color="current"
          class="transition-transform duration-150"
          :class="isExpanded(row.node.key) ? 'rotate-90' : ''"
        >chevron_right</ChptIcon>
      </span>

      <!-- 勾選框（純視覺；狀態由 treeitem 的 aria-checked 表達，點整列即可切換） -->
      <span
        v-if="props.checkable"
        class="inline-flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border transition-colors"
        :class="checkboxClass(row.node)"
        aria-hidden="true"
        @click.stop="toggleCheck(row.node, $event)"
      >
        <ChptIcon v-if="checkState(row.node) === 'checked'" :size="14" :weight="600" color="current">check</ChptIcon>
        <span v-else-if="checkState(row.node) === 'mixed'" class="h-0.5 w-2 rounded bg-current"></span>
      </span>

      <ChptIcon v-if="row.node.icon" :size="16" color="current" class="flex-shrink-0 opacity-70">{{ row.node.icon }}</ChptIcon>

      <span class="min-w-0 flex-1 truncate">
        <slot name="label" :node="row.node" :level="row.level">
          <template v-for="(part, p) in highlight(row.node.label)" :key="p">
            <mark v-if="part.match" class="rounded-sm bg-warning-subtle px-0.5 text-warning-on-subtle">{{ part.text }}</mark>
            <template v-else>{{ part.text }}</template>
          </template>
        </slot>
      </span>

      <!-- 懶載入失敗：留在這一列，點「重試」或按 → 再載一次 -->
      <span v-if="loadErrors.has(row.node.key)" class="flex flex-shrink-0 items-center gap-1 text-xs text-danger" data-load-error>
        <ChptIcon :size="14" color="current">error</ChptIcon>
        <span>{{ t.tree.loadFailed }}</span>
        <button
          type="button"
          tabindex="-1"
          class="rounded px-1 font-medium underline hover:bg-danger-subtle touch-target"
          :aria-label="t.tree.retryLabel(row.node.label)"
          data-retry
          @click.stop="retry(row.node)"
        >{{ t.tree.retry }}</button>
      </span>

      <span v-if="$slots.extra" class="flex-shrink-0" @click.stop>
        <slot name="extra" :node="row.node" :level="row.level"></slot>
      </span>
    </div>
    </template>

    <p v-if="!rows.length" class="px-2 py-3 text-content-tertiary">{{ props.filterText ? t.common.noMatch : (props.emptyText ?? t.common.noData) }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { useActiveItem } from '../shared/useActiveItem'
import { useKeepFocus } from '../shared/useKeepFocus'
import { isInnerKey, isShortcut } from '../shared/typing'
import { useRangeCheck } from '../shared/useRangeCheck'
import { useOwnValue } from '../shared/useOwnValue'
import { useRowWindow } from '../shared/useRowWindow'

/**
 * ChptTree（CHPT 主題） - 樹狀清單
 *
 * 用途：有階層的資料 —— 組織 / 廠區 / 產線、料號 BOM、權限設定。
 * 支援單選（v-model）與多選勾選（v-model:checked，父子三態連動）、篩選並高亮。
 *
 * 行為照 WAI-ARIA 的 tree：
 *   - 整棵樹只有一個 Tab 停駐點；↑ ↓ 在看得到的節點間移動
 *   - → 展開，已展開時移到第一個子節點；← 收合，已收合時移到父節點
 *   - Home / End 到頭尾；Enter 選取；Space 勾選（checkable）或選取；* 展開同層所有節點
 *   - 打字跳到該字開頭的節點
 *
 * 勾選規則：勾父節點 = 勾所有未停用的子孫；子節點部分勾選時父節點是「部分」（aria-checked="mixed"）。
 * 按住 Shift 勾：從上一次勾的到這一列一起改。中間展開著的父節點照底下勾了哪些算，不會連範圍外的子節點也勾起來。
 * v-model:checked 回傳所有「完整勾選」的節點 key（含父節點），與 Element Plus 的 getCheckedKeys 相同。
 *
 * 懶載入（load）：沒有 children、也沒標 isLeaf 的節點視為「還沒載入」，第一次展開時呼叫 load(node) 取得子節點。
 *   - 載入中箭頭換成轉圈、treeitem 加 aria-busy；失敗時該列顯示「重試」（或按 →），不會自動重打
 *   - 回傳空陣列就變成葉節點；載過的結果會留著，要重抓用 reload(key)
 *   - 已勾選的父節點載入子節點時，子節點跟著勾選
 *   - 篩選、expandAll 只看已載入的節點（不會為了篩選或全部展開把整棵樹載下來）
 */

export interface TreeNode {
  key: string | number
  label: string
  children?: TreeNode[]
  disabled?: boolean
  /** Material Symbols 圖示 */
  icon?: string
  /** 懶載入時標記為葉節點（不會出現展開箭頭、不會呼叫 load） */
  isLeaf?: boolean
  [extra: string]: unknown
}

type Key = string | number

interface ChptTreeProps {
  data: TreeNode[]
  /** v-model：單選的節點 key */
  modelValue?: Key | null
  /** 可以點選（單選）節點 */
  selectable?: boolean
  /** 顯示勾選框（多選） */
  checkable?: boolean
  /** v-model:checked：勾選的 key */
  checked?: Key[]
  /** v-model:expanded：展開的 key；不給時元件自己管理 */
  expanded?: Key[]
  /** 預設全部展開 */
  defaultExpandAll?: boolean
  /** 篩選文字：顯示符合的節點與其祖先，並自動展開、高亮 */
  filterText?: string
  /** 每一層縮排（px） */
  indent?: number
  /** 列高 */
  size?: 'sm' | 'md'
  /** 樹的名稱（給螢幕閱讀器） */
  ariaLabel?: string
  /** 沒有資料時的文字 */
  emptyText?: string
  /** 懶載入：展開還沒有 children 的節點時呼叫，回傳子節點 */
  load?: (node: TreeNode) => Promise<TreeNode[]>
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptTreeProps>(), {
  modelValue: null,
  selectable: true,
  checkable: false,
  checked: () => [],
  expanded: undefined,
  defaultExpandAll: false,
  filterText: '',
  indent: 20,
  size: 'md',
  ariaLabel: '',
  emptyText: undefined,
  load: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', key: Key): void
  (e: 'update:checked', keys: Key[]): void
  (e: 'update:expanded', keys: Key[]): void
  /** 點選節點 */
  (e: 'select', node: TreeNode): void
  /** 勾選變更：節點、是否勾選、全部勾選的 key */
  (e: 'check', node: TreeNode, checked: boolean, keys: Key[]): void
  (e: 'expand', node: TreeNode, expanded: boolean): void
  /** 懶載入完成 */
  (e: 'load', node: TreeNode, children: TreeNode[]): void
  /** 懶載入失敗 */
  (e: 'load-error', node: TreeNode, error: unknown): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const checkedKeys = useOwnValue<Key[]>(() => props.checked, (v) => emit('update:checked', v), 'checked')
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<Key | null, Key>(() => props.modelValue, (v) => emit('update:modelValue', v))
useKeepFocus()
const root = useTemplateRef<HTMLElement>('root')

const rowHeight = computed(() => (props.size === 'sm' ? 'h-7' : 'h-8'))

// ---------------------------------------------------------------------------
// 子節點：靜態的 children，或懶載入回來的
// ---------------------------------------------------------------------------

/** 懶載入回來的子節點（依父節點 key） */
const loaded = ref(new Map<Key, TreeNode[]>())
const loading = ref(new Set<Key>())
const loadErrors = ref(new Map<Key, unknown>())

/** 還沒有 children、需要靠 load 取得的節點 */
const isLazy = (n: TreeNode) => !!props.load && n.children === undefined && !n.isLeaf
const kids = (n: TreeNode): TreeNode[] => n.children ?? loaded.value.get(n.key) ?? []

// ---------------------------------------------------------------------------
// 索引：父節點、所有節點
// ---------------------------------------------------------------------------

const index = computed(() => {
  const parent = new Map<Key, TreeNode | null>()
  const byKey = new Map<Key, TreeNode>()
  const walk = (nodes: TreeNode[], p: TreeNode | null) => {
    for (const n of nodes) {
      parent.set(n.key, p)
      byKey.set(n.key, n)
      const c = kids(n)
      if (c.length) walk(c, n)
    }
  }
  walk(props.data, null)
  return { parent, byKey }
})

/** 有子節點，或還沒載入（載入前一律當作可以展開） */
const hasChildren = (n: TreeNode) => kids(n).length > 0 || (isLazy(n) && !loaded.value.has(n.key))

// ---------------------------------------------------------------------------
// 展開（可受控）
// ---------------------------------------------------------------------------

function allParentKeys(nodes: TreeNode[], out: Key[] = []): Key[] {
  for (const n of nodes) {
    // 只算已有子節點的（不會為了全部展開把懶載入的節點全部載下來）
    if (kids(n).length) {
      out.push(n.key)
      allParentKeys(kids(n), out)
    }
  }
  return out
}

const innerExpanded = ref<Set<Key>>(new Set(props.defaultExpandAll ? allParentKeys(props.data) : []))
const expandedSet = computed(() => (props.expanded ? new Set(props.expanded) : innerExpanded.value))

function setExpanded(next: Set<Key>): void {
  if (!props.expanded) innerExpanded.value = next
  emit('update:expanded', [...next])
}

/** 篩選中使用者手動收合的節點（篩選文字一改就重設） */
const filterCollapsed = ref<Set<Key>>(new Set())

function isExpanded(key: Key): boolean {
  // 篩選中：有符合的子孫就自動展開（不改使用者原本的展開狀態，清掉篩選後還原）
  if (filterActive.value) return hasMatchingDescendant.value.has(key) && !filterCollapsed.value.has(key)
  return expandedSet.value.has(key)
}

function toggleExpand(key: Key, force?: boolean): void {
  const node = index.value.byKey.get(key)
  if (!node || !hasChildren(node)) return
  const open = force ?? !isExpanded(key)
  // 載入失敗後收合再展開 = 重試
  if (open && loadErrors.value.has(key)) clearError(key)
  if (filterActive.value) {
    const collapsed = new Set(filterCollapsed.value)
    if (open) collapsed.delete(key)
    else collapsed.add(key)
    filterCollapsed.value = collapsed
    emit('expand', node, open)
    return
  }
  const next = new Set(expandedSet.value)
  if (open) next.add(key)
  else next.delete(key)
  setExpanded(next)
  emit('expand', node, open)
}

// ---------------------------------------------------------------------------
// 篩選
// ---------------------------------------------------------------------------

const needle = computed(() => props.filterText.trim().toLowerCase())
const filterActive = computed(() => needle.value !== '')
watch(needle, () => {
  filterCollapsed.value = new Set()
})

/** 篩選中看得到的節點（本身符合或有子孫符合） */
const filterVisible = computed(() => {
  const visible = new Set<Key>()
  if (!filterActive.value) return visible
  const walk = (nodes: TreeNode[]): boolean => {
    let any = false
    for (const n of nodes) {
      const self = n.label.toLowerCase().includes(needle.value)
      const c = kids(n)
      const child = c.length ? walk(c) : false
      if (self || child) {
        visible.add(n.key)
        any = true
      }
    }
    return any
  }
  walk(props.data)
  return visible
})

const hasMatchingDescendant = computed(() => {
  const set = new Set<Key>()
  for (const key of filterVisible.value) {
    let p = index.value.parent.get(key)
    while (p) {
      set.add(p.key)
      p = index.value.parent.get(p.key) ?? null
    }
  }
  return set
})

function highlight(label: string): { text: string; match: boolean }[] {
  if (!filterActive.value) return [{ text: label, match: false }]
  const lower = label.toLowerCase()
  const parts: { text: string; match: boolean }[] = []
  let i = 0
  while (i < label.length) {
    const at = lower.indexOf(needle.value, i)
    if (at === -1) {
      parts.push({ text: label.slice(i), match: false })
      break
    }
    if (at > i) parts.push({ text: label.slice(i, at), match: false })
    parts.push({ text: label.slice(at, at + needle.value.length), match: true })
    i = at + needle.value.length
  }
  return parts
}

// ---------------------------------------------------------------------------
// 攤平成看得到的列
// ---------------------------------------------------------------------------

interface Row {
  node: TreeNode
  level: number
  setSize: number
  posInSet: number
  hasChildren: boolean
}

const rows = computed<Row[]>(() => {
  const out: Row[] = []
  const walk = (nodes: TreeNode[], level: number) => {
    const shown = filterActive.value ? nodes.filter((n) => filterVisible.value.has(n.key)) : nodes
    shown.forEach((node, i) => {
      out.push({ node, level, setSize: shown.length, posInSet: i + 1, hasChildren: hasChildren(node) })
      if (hasChildren(node) && isExpanded(node.key)) walk(kids(node), level + 1)
    })
  }
  walk(props.data, 1)
  return out
})

// ---------------------------------------------------------------------------
// 勾選（三態）
// ---------------------------------------------------------------------------

const checkedSet = computed(() => new Set(checkedKeys.value))

type CheckState = 'checked' | 'unchecked' | 'mixed'

/** 節點的勾選狀態：葉節點看自己；父節點看所有未停用的子孫葉節點 */
const stateCache = computed(() => {
  const cache = new Map<Key, CheckState>()
  const visit = (n: TreeNode): CheckState => {
    let state: CheckState
    if (!hasChildren(n)) {
      state = checkedSet.value.has(n.key) ? 'checked' : 'unchecked'
    } else {
      const states = kids(n).filter((c) => !c.disabled).map(visit)
      kids(n).filter((c) => c.disabled).forEach(visit)
      if (!states.length) state = checkedSet.value.has(n.key) ? 'checked' : 'unchecked'
      else if (states.every((s) => s === 'checked')) state = 'checked'
      else if (states.every((s) => s === 'unchecked')) state = 'unchecked'
      else state = 'mixed'
    }
    cache.set(n.key, state)
    return state
  }
  props.data.forEach(visit)
  return cache
})

function checkState(n: TreeNode): CheckState {
  return stateCache.value.get(n.key) ?? 'unchecked'
}

function ariaChecked(n: TreeNode): 'true' | 'false' | 'mixed' {
  const s = checkState(n)
  return s === 'checked' ? 'true' : s === 'mixed' ? 'mixed' : 'false'
}

function checkboxClass(n: TreeNode): string {
  const s = checkState(n)
  if (n.disabled) return 'border-stroke-light bg-surface-tertiary text-content-disabled'
  if (s === 'unchecked') return 'border-stroke-medium bg-surface-primary group-hover:border-stroke-focus'
  return 'border-accent-solid bg-accent-solid text-white'
}

const range = useRangeCheck<Key>(() => rows.value.filter((row) => !row.node.disabled).map((row) => row.node.key))

/** 勾選 / 取消：影響自己與所有未停用的子孫，再重算祖先；按著 Shift 時從上一次勾的到這一列一起改 */
function toggleCheck(node: TreeNode, { shiftKey }: { shiftKey: boolean }): void {
  if (node.disabled) return
  const span = range.pick(node.key, (key) => stateCache.value.get(key) === 'checked', shiftKey)
  const turnOn = span.on
  const next = new Set(checkedSet.value)
  const apply = (n: TreeNode) => {
    if (n.disabled) return
    if (turnOn) next.add(n.key)
    else next.delete(n.key)
    kids(n).forEach(apply)
  }
  // 子節點也在範圍裡的父節點不整個勾：範圍可能只到它的第二個子節點
  const inSpan = new Set(span.keys)
  const changed = span.keys.flatMap((key) => {
    const n = index.value.byKey.get(key)
    return n && (key === node.key || !kids(n).some((child) => inSpan.has(child.key))) ? [n] : []
  })
  changed.forEach(apply)

  // 祖先：所有未停用子節點都勾了才算勾，否則移除
  for (let p of new Set(changed.map((n) => index.value.parent.get(n.key) ?? null))) {
    while (p) {
      const enabled = kids(p).filter((c) => !c.disabled)
      if (enabled.length && enabled.every((c) => next.has(c.key))) next.add(p.key)
      else next.delete(p.key)
      p = index.value.parent.get(p.key) ?? null
    }
  }

  const keys = [...next]
  checkedKeys.value = keys
  emit('check', node, turnOn, keys)
}

// ---------------------------------------------------------------------------
// 懶載入
// ---------------------------------------------------------------------------

/** 每個節點最近一次載入的序號：舊的回應晚到時丟掉 */
const loadSeq = new Map<Key, number>()
let alive = true
onBeforeUnmount(() => {
  alive = false
})

function clearError(key: Key): void {
  const next = new Map(loadErrors.value)
  next.delete(key)
  loadErrors.value = next
}

function setLoading(key: Key, on: boolean): void {
  const next = new Set(loading.value)
  if (on) next.add(key)
  else next.delete(key)
  loading.value = next
}

async function loadNode(node: TreeNode): Promise<void> {
  if (!props.load) return
  const key = node.key
  const seq = (loadSeq.get(key) ?? 0) + 1
  loadSeq.set(key, seq)
  clearError(key)
  setLoading(key, true)
  const stale = () => !alive || loadSeq.get(key) !== seq
  try {
    const children = (await props.load(node)) ?? []
    if (stale()) return
    const next = new Map(loaded.value)
    next.set(key, children)
    loaded.value = next
    inheritCheck(node, children)
    emit('load', node, children)
  } catch (error) {
    if (stale()) return
    const next = new Map(loadErrors.value)
    next.set(key, error)
    loadErrors.value = next
    emit('load-error', node, error)
  } finally {
    if (!stale()) setLoading(key, false)
  }
}

/** 已勾選的父節點：新載入的子節點也勾起來 */
function inheritCheck(node: TreeNode, children: TreeNode[]): void {
  if (!props.checkable || !checkedSet.value.has(node.key)) return
  const next = new Set(checkedSet.value)
  const add = (n: TreeNode) => {
    if (n.disabled) return
    next.add(n.key)
    kids(n).forEach(add)
  }
  children.forEach(add)
  if (next.size !== checkedSet.value.size) checkedKeys.value = [...next]
}

/** 展開了、但還沒載入的節點：載入（受控的 expanded、預設展開、* 都會走到這裡）；失敗過的要使用者重試 */
watch(
  expandedSet,
  (set) => {
    if (!props.load) return
    for (const key of set) {
      const node = index.value.byKey.get(key)
      if (node && isLazy(node) && !loaded.value.has(key) && !loading.value.has(key) && !loadErrors.value.has(key)) loadNode(node)
    }
  },
  { immediate: true }
)

function retry(node: TreeNode): void {
  if (!isExpanded(node.key)) toggleExpand(node.key, true)
  if (!loading.value.has(node.key)) loadNode(node)
}

/** 丟掉節點的載入結果；展開中就重新載入 */
function reload(key: Key): void {
  const node = index.value.byKey.get(key)
  if (!node || !isLazy(node)) return
  const next = new Map(loaded.value)
  next.delete(key)
  loaded.value = next
  clearError(key)
  if (expandedSet.value.has(key)) loadNode(node)
}

// ---------------------------------------------------------------------------
// 選取與焦點
// ---------------------------------------------------------------------------

/** 停在哪一個節點：資料更新、篩選後它不見了，就不停在任何一個，按 Enter 不會選到別的；方向鍵從原本的位置接著走 */
const active = useActiveItem(() => rows.value, {
  keyOf: (row) => row.node.key,
  initial: () => Math.max(0, rows.value.findIndex((r) => r.node.key === model.value)),
  back: { box: () => root.value, focus: focusRow },
})
const activeIndex = active.index
active.reset()
/** 按 Tab 進來停在哪一個 */
const tabStop = computed(() => (activeIndex.value >= 0 ? activeIndex.value : Math.max(0, rows.value.findIndex((r) => r.node.key === model.value))))
/** ✅ 展開上千個節點時只畫看得到的附近；停著的那一個不管捲到哪裡都在，按 Tab 才進得來 */
const shown = useRowWindow({
  rows: () => rows.value,
  keyOf: (row) => row.node.key,
  box: () => root.value,
  estimate: () => (props.size === 'sm' ? 28 : 32),
  keep: () => [tabStop.value],
})
const rowEls = new Map<Key, HTMLElement>()

function setRowRef(key: Key, el: unknown): void {
  if (el instanceof HTMLElement) rowEls.set(key, el)
  else rowEls.delete(key)
}

function focusRow(i: number): void {
  const key = rows.value[i]?.node.key
  if (key === undefined) return
  activeIndex.value = i
  nextTick(() => rowEls.get(key)?.focus())
}

function select(node: TreeNode): void {
  if (node.disabled) return
  if (props.selectable && node.key !== model.value) model.value = node.key
  emit('select', node)
}

function onRowClick(node: TreeNode, i: number, event: MouseEvent): void {
  activeIndex.value = i
  if (node.disabled) return
  if (props.checkable) toggleCheck(node, event)
  else select(node)
}

function onKeydown(event: KeyboardEvent): void {
  if (isInnerKey(event) || isShortcut(event)) return
  const list = rows.value
  const i = activeIndex.value
  const move = (j: number) => {
    event.preventDefault()
    focusRow(j)
  }

  switch (event.key) {
    case 'ArrowDown':
      return move(active.from(1) + 1)
    case 'ArrowUp':
      return move(active.from(-1) - 1)
    case 'Home':
      return move(0)
    case 'End':
      return move(list.length - 1)
  }
  const row = list[i]
  if (!row) return
  const node = row.node

  switch (event.key) {
    case 'ArrowRight':
      event.preventDefault()
      if (!row.hasChildren) return
      if (!isExpanded(node.key)) toggleExpand(node.key, true)
      else if (loadErrors.value.has(node.key)) retry(node)
      // 已展開：移到第一個子節點（還在載入、沒有子節點時不動）
      else if (list[i + 1]?.level === row.level + 1) move(i + 1)
      return
    case 'ArrowLeft': {
      event.preventDefault()
      if (row.hasChildren && isExpanded(node.key)) {
        toggleExpand(node.key, false)
        return
      }
      const parent = index.value.parent.get(node.key)
      if (parent) focusRow(list.findIndex((r) => r.node.key === parent.key))
      return
    }
    case 'Enter':
    case ' ':
      event.preventDefault()
      if (node.disabled) return
      if (props.checkable) toggleCheck(node, event)
      else select(node)
      return
    case '*': {
      // 展開同層所有節點
      event.preventDefault()
      const parent = index.value.parent.get(node.key)
      const siblings = parent ? kids(parent) : props.data
      const next = new Set(expandedSet.value)
      for (const s of siblings) if (hasChildren(s)) next.add(s.key)
      setExpanded(next)
      return
    }
    default:
      if (event.key.length === 1) {
        const ch = event.key.toLowerCase()
        for (let step = 1; step <= list.length; step++) {
          const j = (i + step) % list.length
          if (list[j].node.label.toLowerCase().startsWith(ch)) {
            focusRow(j)
            break
          }
        }
      }
  }
}

defineExpose({
  expandAll: () => setExpanded(new Set(allParentKeys(props.data))),
  collapseAll: () => setExpanded(new Set()),
  /** 所有完整勾選的節點（含父節點） */
  getCheckedNodes: () => checkedKeys.value.map((k) => index.value.byKey.get(k)).filter(Boolean) as TreeNode[],
  /** 部分勾選的父節點 key（例如送出「有權限的模組」時需要一起帶上） */
  getHalfCheckedKeys: () => [...stateCache.value].filter(([, s]) => s === 'mixed').map(([k]) => k),
  focus: () => focusRow(tabStop.value),
  /** 懶載入：丟掉某個節點已載入的子節點，展開中就重新載入 */
  reload,
  /** 依 key 找節點（含懶載入回來的） */
  getNode: (key: Key) => index.value.byKey.get(key) ?? null,
})
</script>
