<template>
  <div class="json-viewer flex flex-col gap-2 text-sm sr-only-parent">
    <!-- 工具列 -->
    <div v-if="props.toolbar" class="flex flex-wrap items-center gap-2">
      <h3 v-if="props.title" class="text-base font-semibold text-content-primary">{{ props.title }}</h3>
      <form v-if="props.searchable" role="search" class="flex min-w-0 flex-1 basis-48 items-center gap-1.5" @submit.prevent="step(1)">
        <label class="relative min-w-0 flex-1">
          <span class="sr-only">{{ t.jsonViewer.search }}</span>
          <span class="material-symbols-outlined pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 text-lg text-content-tertiary" aria-hidden="true">search</span>
          <input
            v-live
            v-model="query"
            type="search"
            v-bind="AS_TYPED"
            :placeholder="t.jsonViewer.search"
            class="h-control-sm w-full rounded-md border border-stroke-default bg-surface-primary pl-8 pr-2 text-sm text-content-primary placeholder:text-content-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          />
        </label>
        <template v-if="query.trim()">
          <span class="whitespace-nowrap text-xs tabular-nums text-content-secondary" aria-live="polite">{{ t.jsonViewer.found(hitIndex, hits.length) }}</span>
          <ChptButton size="xs" is-outline icon="keyboard_arrow_up" :disabled="!hits.length" :aria-label="t.jsonViewer.prev" @click="step(-1)" />
          <ChptButton size="xs" is-outline icon="keyboard_arrow_down" :disabled="!hits.length" :aria-label="t.jsonViewer.next" @click="step(1)" />
        </template>
      </form>
      <span class="ml-auto flex flex-wrap gap-1.5">
        <ChptButton size="xs" is-outline icon="unfold_more" @click="expandAll()">{{ t.jsonViewer.expandAll }}</ChptButton>
        <ChptButton size="xs" is-outline icon="unfold_less" @click="collapseAll()">{{ t.jsonViewer.collapseAll }}</ChptButton>
        <ChptButton v-if="props.copyable" size="xs" is-outline icon="content_copy" @click="copy(JSON.stringify(props.data, null, 2), 'all')">{{ t.jsonViewer.copyAll }}</ChptButton>
      </span>
    </div>
    <div v-if="diff" class="flex flex-wrap gap-x-3 text-xs">
      <span :style="{ color: role('success') }">{{ t.jsonViewer.added(diff.count.added) }}</span>
      <span :style="{ color: role('danger') }">{{ t.jsonViewer.removed(diff.count.removed) }}</span>
      <span :style="{ color: role('warning') }">{{ t.jsonViewer.changed(diff.count.changed) }}</span>
    </div>

    <!-- 樹 -->
    <ul
      ref="listRef"
      class="overflow-auto rounded-lg border border-stroke-light bg-surface-primary py-1 font-mono text-[13px] leading-6"
      :style="{ maxHeight: props.maxHeight ? `${props.maxHeight}px` : undefined }"
      role="tree"
      :aria-label="props.title || t.jsonViewer.title"
      @keydown="onKeydown"
    >
      <template v-for="{ key, gap, row: r, index: i } in shown.items" :key="key">
        <li v-if="gap" v-bind="gap"></li>
        <li
          v-else
          :data-row="i"
          :data-window-row="shown.long ? i : undefined"
          :role="r.more ? 'none' : 'treeitem'"
          :aria-level="r.more ? undefined : r.depth + 1"
          :aria-setsize="shown.long && !r.more ? places[i].group.size : undefined"
          :aria-posinset="shown.long && !r.more ? places[i].at : undefined"
          :aria-expanded="r.more || r.removed || !isContainer(r) ? undefined : r.expanded"
          :aria-selected="r.key === currentHit || undefined"
          :tabindex="r.more ? undefined : i === tabStop ? 0 : -1"
          class="group flex min-w-max items-start gap-1 pr-3 focus-visible:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
          :class="rowClass(r)"
          :style="{ paddingLeft: `${8 + r.depth * 16}px` }"
          @click="onRowClick(r, i)"
          @focus="activeIndex = i"
        >
          <template v-if="r.more">
            <button
              type="button"
              class="rounded px-1 text-xs text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target"
              @click.stop="showMore(r.more.parentKey)"
            >{{ t.jsonViewer.more(r.more.remaining) }}</button>
          </template>
          <template v-else>
            <span class="inline-flex w-4 shrink-0 justify-center text-content-tertiary" aria-hidden="true">
              <span v-if="isContainer(r) && !r.removed" class="material-symbols-outlined text-base leading-6">{{ r.expanded ? 'expand_more' : 'chevron_right' }}</span>
            </span>
            <span v-if="r.name !== null" class="shrink-0" :style="{ color: typeof r.name === 'number' ? role('content-tertiary') : role('content-primary') }">{{ typeof r.name === 'number' ? r.name : JSON.stringify(r.name) }}</span>
            <span v-if="r.name !== null" class="shrink-0 text-content-tertiary">:</span>
            <!-- 值 -->
            <span v-if="isContainer(r)" class="text-content-tertiary">
              {{ r.type === 'array' ? '[' : '{' }}<template v-if="!r.expanded || r.removed"><span class="px-1 text-xs">{{ t.jsonViewer.items(r.size, r.type === 'array') }}</span>{{ r.type === 'array' ? ']' : '}' }}</template>
            </span>
            <span v-else class="whitespace-pre-wrap break-all" :style="{ color: typeColor(r.type) }">
              {{ textOf(r) }}
              <button
                v-if="!expandedStrings.has(r.key) && previewValue(r.value, props.maxStringLength).truncated"
                type="button"
                class="ml-1 rounded px-1 font-sans text-xs text-accent hover:underline touch-target"
                @click.stop="expandString(r.key)"
              >{{ t.jsonViewer.showFull }}</button>
            </span>
            <span v-if="changeOf(r)" class="ml-2 shrink-0 rounded px-1.5 font-sans text-[11px] font-medium" :class="changeClass(changeOf(r)!)">{{ t.jsonViewer.changes[changeOf(r)!] }}</span>
            <!-- 複製：滑過、選到這一列才出現（手指點一下就是選到）。focus-within：按這兩顆時焦點會移過來，不能因此不見 -->
            <span v-if="props.copyable && !r.removed" class="ml-2 hidden shrink-0 gap-1 font-sans group-focus-within:inline-flex group-hover:inline-flex pointer-coarse:gap-2">
              <button type="button" tabindex="-1" class="rounded px-1 text-xs text-content-secondary hover:bg-surface-tertiary touch-target" @click.stop="copy(valueText(r.value), 'value')">{{ t.jsonViewer.copyValue }}</button>
              <button type="button" tabindex="-1" class="rounded px-1 text-xs text-content-secondary hover:bg-surface-tertiary touch-target" @click.stop="copy(pathString(r.path, props.rootName), 'path')">{{ t.jsonViewer.copyPath }}</button>
            </span>
          </template>
        </li>
      </template>
    </ul>
    <p class="text-xs text-content-tertiary">{{ t.jsonViewer.hint }}</p>
    <span class="sr-only" aria-live="polite">{{ announcement }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptJsonViewer JSON 檢視器 —— 看 API 回應、設定檔、記錄內容。
 * 樹狀展開 / 收合、依型別上色、搜尋並展開到符合的位置、複製值或路徑（data.items[3].name）；
 * 很長的陣列分段顯示、很長的字串截斷；給 compare 時標出新增、刪除、變更。
 */
import { computed, nextTick, ref, watch } from 'vue'
import { AS_TYPED, isInnerKey, isShortcut, vLive } from '../shared/typing'
import ChptButton from './ChptButton.vue'
import { useLocale } from '../shared/config'
import { copyToClipboard } from '../shared/useClipboard'
import {
  ancestorPathKeys,
  containerKeys,
  diffJson,
  flattenJson,
  neededBy,
  pathKey,
  pathString,
  placesOf,
  previewValue,
  searchJson,
  withRemoved,
  type JsonChange,
  type JsonPath,
  type JsonRow,
  type JsonType,
  type ShownRow,
} from '../shared/jsonViewer'
import { useActiveItem } from '../shared/useActiveItem'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOpenKeys } from '../shared/useOpenKeys'
import { useRowWindow, WINDOW_OVER } from '../shared/useRowWindow'
import { useTextMeter, widestAt } from '../shared/useTextMeter'

export interface ChptJsonViewerProps {
  /** 要顯示的資料（任何可 JSON 化的值） */
  data: unknown
  /** 舊版資料；給了就顯示差異 */
  compare?: unknown
  /** 一開始展開幾層（0 = 只有根） */
  expandDepth?: number
  /** 複製路徑時的開頭，例如 'data' → data.items[0] */
  rootName?: string
  /** 字串超過這個長度時截斷 */
  maxStringLength?: number
  /** 陣列 / 物件一次顯示幾個子項 */
  pageSize?: number
  toolbar?: boolean
  searchable?: boolean
  copyable?: boolean
  title?: string
  maxHeight?: number | null
}

const t = useLocale()
const props = withDefaults(defineProps<ChptJsonViewerProps>(), {
  compare: undefined,
  expandDepth: 1,
  rootName: '',
  maxStringLength: 120,
  pageSize: 100,
  toolbar: true,
  searchable: true,
  copyable: true,
  title: '',
  maxHeight: null,
})

const emit = defineEmits<{
  /** 點一列 */
  (e: 'select', detail: { path: JsonPath; pathText: string; value: unknown }): void
  /** 複製了什麼 */
  (e: 'copy', detail: { text: string; kind: 'value' | 'path' | 'all' }): void
}>()
useKeepFocus()

const role = (name: string) => `rgb(var(--t-${name}))`
const isContainer = (r: Pick<JsonRow, 'type'>) => r.type === 'object' || r.type === 'array'
const typeColor = (type: JsonType) =>
  ({ string: role('success'), number: role('info'), boolean: role('warning'), null: role('content-tertiary'), undefined: role('content-tertiary') })[type as 'string'] ??
  role('content-primary')

// ---- 展開 ----
// 🔧 只記按過的：每次抓回來都是新的物件，展開、收起的和「還有 N 筆」按過的都要留著
const {
  keys: expanded,
  set: setOpen,
  toggle,
  expandAll,
  collapseAll,
} = useOpenKeys({ initial: () => containerKeys(props.data, props.expandDepth - 1), all: () => containerKeys(props.data) })
/** 每個容器列到第幾個；沒按過「還有 N 項」的沒有 */
const limits = ref(new Map<string, number>())
function showMore(parentKey: string): void {
  const next = new Map(limits.value)
  next.set(parentKey, (next.get(parentKey) ?? props.pageSize) + props.pageSize)
  limits.value = next
}
/** 🔧 藏在「還有 N 項」裡面的也列出來：原本搜尋寫著找到了，畫面上卻沒有 */
function showUpTo(path: JsonPath): void {
  const page = Math.max(1, props.pageSize)
  const more = neededBy(props.data, path).filter(([key, count]) => count > (limits.value.get(key) ?? props.pageSize))
  if (more.length) limits.value = new Map([...limits.value, ...more.map(([key, count]) => [key, Math.ceil(count / page) * page] as const)])
}
const expandedStrings = ref(new Set<string>())
const expandString = (key: string) => (expandedStrings.value = new Set([...expandedStrings.value, key]))
const textOf = (r: ShownRow) => (expandedStrings.value.has(r.key) ? JSON.stringify(r.value) : previewValue(r.value, props.maxStringLength).text)

// ---- 差異 ----
const diff = computed(() => (props.compare === undefined ? null : diffJson(props.compare, props.data)))
const changeOf = (r: ShownRow): JsonChange | null => (r.removed ? 'removed' : diff.value?.changes.get(r.key) ?? null)
const changeClass = (c: JsonChange) =>
  c === 'added' ? 'bg-success-subtle text-success-on-subtle' : c === 'removed' ? 'bg-danger-subtle text-danger-on-subtle' : 'bg-warning-subtle text-warning-on-subtle'

// ---- 列 ----
const rows = computed(() => flattenJson(props.data, expanded.value, { pageSize: props.pageSize, shown: limits.value }))
const viewRows = computed<ShownRow[]>(() => (diff.value?.removed.length ? withRemoved(rows.value, diff.value.removed) : rows.value))
/** 每一列在它那一層是第幾個 */
const places = computed(() => placesOf(viewRows.value))
function rowClass(r: ShownRow): string[] {
  const c = changeOf(r)
  const cls = [r.key === currentHit.value ? 'bg-accent-subtle' : hitKeys.value.has(r.key) ? 'bg-warning-subtle' : '']
  if (r.removed) cls.push('line-through opacity-70')
  if (c === 'added') cls.push('bg-success-subtle')
  else if (c === 'removed') cls.push('bg-danger-subtle')
  if (isContainer(r) && !r.removed) cls.push('cursor-pointer')
  return cls
}

// ---- 搜尋 ----
const query = ref('')
const hits = computed(() => searchJson(props.data, query.value))
const hitKeys = computed(() => new Set(hits.value.map(pathKey)))
const hitIndex = ref(0)
const currentHit = computed(() => (hits.value.length && hitIndex.value > 0 ? pathKey(hits.value[hitIndex.value - 1]) : null))
/** 上一次找的字 */
let sought = ''
watch(hits, (now, before) => {
  const again = query.value === sought && hitIndex.value > 0
  sought = query.value
  if (again && now.length) {
    // 🔧 字沒變、是資料更新了：還是停在那一個，畫面不動
    const mine = pathKey(before[hitIndex.value - 1])
    const at = now.findIndex((path) => pathKey(path) === mine)
    hitIndex.value = at >= 0 ? at + 1 : Math.min(hitIndex.value, now.length)
    return
  }
  hitIndex.value = now.length ? 1 : 0
  if (now.length) reveal(now[0])
})
/** 要捲過去的那一列：先畫出來才捲得到 */
const target = ref<string | null>(null)
const targetAt = computed(() => (target.value === null ? -1 : viewRows.value.findIndex((r) => r.key === target.value)))
function reveal(path: JsonPath): void {
  setOpen(ancestorPathKeys(path), true)
  showUpTo(path)
  target.value = pathKey(path)
  void nextTick(() => rowEl(targetAt.value)?.scrollIntoView?.({ block: 'nearest' }))
}
function step(dir: 1 | -1): void {
  const n = hits.value.length
  if (!n) return
  hitIndex.value = ((hitIndex.value - 1 + dir + n) % n) + 1
  reveal(hits.value[hitIndex.value - 1])
}

// ---- 互動 ----
const listRef = ref<HTMLUListElement | null>(null)
const announcement = ref('')
const rowKey = (r: ShownRow) => r.key + (r.removed ? '#removed' : '')
const rowEl = (i: number) => listRef.value?.querySelector<HTMLElement>(`[data-row="${i}"]`)
/** 停著的那一列：資料更新時跟著它走 */
const active = useActiveItem(() => viewRows.value, { keyOf: rowKey, back: { box: () => listRef.value, focus: focusRow } })
const activeIndex = active.index
const tabStop = computed(() => Math.max(0, activeIndex.value))
function onRowClick(r: ShownRow, i: number): void {
  if (r.more || r.removed) return
  activeIndex.value = i
  if (isContainer(r)) toggle(r.key)
  emit('select', { path: r.path, pathText: pathString(r.path, props.rootName), value: r.value })
}
function focusRow(i: number): void {
  activeIndex.value = i
  void nextTick(() => rowEl(i)?.focus())
}
/** 從第 i 列往下、往上一列；「還有 N 筆」停不住，跳過去 */
function move(i: number, dir: 1 | -1): void {
  do i += dir
  while (viewRows.value[i]?.more)
  if (viewRows.value[i]) focusRow(i)
}
function onKeydown(e: KeyboardEvent): void {
  if (isInnerKey(e) || isShortcut(e)) return
  // 按鍵從哪一列來的；那一列更新後不見了的（焦點停在清單上）只有上下能按，接著原本的位置走
  const row = e.target === e.currentTarget ? null : (e.target as Element).closest<HTMLElement>('[data-row]')
  const at = row ? Number(row.dataset.row) : activeIndex.value
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const dir = e.key === 'ArrowDown' ? 1 : -1
    return move(at >= 0 ? at : active.from(dir), dir)
  }
  if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault()
    return e.key === 'Home' ? focusRow(0) : move(viewRows.value.length, -1)
  }
  const r = viewRows.value[at] as ShownRow | undefined
  if (!r) return
  switch (e.key) {
    case 'ArrowRight':
      e.preventDefault()
      if (isContainer(r) && !r.removed && !r.expanded) toggle(r.key)
      else if (isContainer(r) && r.expanded) move(at, 1)
      return
    case 'ArrowLeft':
      e.preventDefault()
      if (isContainer(r) && r.expanded) toggle(r.key)
      else if (r.path.length) focusRow(viewRows.value.findIndex((x) => x.key === pathKey(r.path.slice(0, -1))))
      return
    case 'Enter':
      e.preventDefault()
      return onRowClick(r, at)
    case 'c':
      if (props.copyable && !r.removed) copy(valueText(r.value), 'value')
  }
}

// ---- 列很多時 ----
const meter = useTextMeter(() => listRef.value)
/** 每一列都不換行，左右捲得到多遠看最寬的那一列：它一直畫著，捲動時才不會忽遠忽近 */
const widest = computed(() => {
  const measure = meter.value
  if (!measure || viewRows.value.length <= WINDOW_OVER) return -1
  return widestAt(viewRows.value, (r) => {
    const name = r.name === null ? '' : `${typeof r.name === 'number' ? r.name : JSON.stringify(r.name)}:`
    const text = isContainer(r) ? t.value.jsonViewer.items(r.size, r.type === 'array') : textOf(r)
    return r.depth * 16 + (changeOf(r) ? 48 : 0) + measure(name) + measure(text)
  })
})
// ✅ 展開上千列時只畫看得到的附近那幾十列
const shown = useRowWindow({
  rows: () => viewRows.value,
  keyOf: rowKey,
  box: () => listRef.value,
  estimate: () => 24,
  keep: () => [tabStop.value, targetAt.value, widest.value],
})

// ---- 複製 ----
const valueText = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v, null, 2) ?? String(v))
async function copy(text: string, kind: 'value' | 'path' | 'all'): Promise<void> {
  try {
    await copyToClipboard(text)
    announcement.value = t.value.jsonViewer.copied[kind]
  } catch {
    announcement.value = t.value.jsonViewer.copyFailed
  }
  emit('copy', { text, kind })
}

defineExpose({ expandAll, collapseAll, reveal })
</script>
