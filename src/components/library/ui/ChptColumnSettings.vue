<template>
  <div v-if="props.inline" class="w-full" data-column-settings>
    <component :is="Panel" />
  </div>
  <ChptPopover v-else :placement="props.placement" :title="t.title" :width="props.pinnable ? '20rem' : '17rem'" data-column-settings>
    <template #default="{ attrs }">
      <button
        type="button"
        v-bind="attrs"
        class="inline-flex items-center gap-1 rounded border border-stroke-default bg-surface-primary px-2 text-content-primary hover:bg-surface-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="props.size === 'sm' ? 'h-7 text-xs' : 'h-9 text-sm'"
        data-column-settings-trigger
      >
        <span class="material-symbols-outlined text-base" aria-hidden="true">view_column</span>
        {{ props.label ?? t.button }}
        <span v-if="hiddenSet.size" class="rounded bg-accent-subtle px-1 text-[10px] tabular-nums text-accent-on-subtle" data-column-settings-count>
          {{ visibleCount }}/{{ props.columns.length }}
        </span>
      </button>
    </template>
    <template #content>
      <component :is="Panel" />
    </template>
  </ChptPopover>
</template>

<script setup lang="ts">
/**
 * ChptColumnSettings — 表格欄位設定
 *
 * 勾選要顯示的欄位、拖曳（或鍵盤）調整順序、固定在左 / 右側，一鍵重設：
 * ```vue
 * <ChptColumnSettings v-model="settings" :columns="settingColumns" persist-key="wo-list" pinnable />
 * <ChptTable :columns="applyColumnSettings(columns, settings)" … />
 * ```
 * - 狀態只記 key（order / hidden / fixed），用 applyColumnSettings 套到任何表格的欄位
 * - persistKey 時記在瀏覽器（localStorage，鍵為 chpt-columns:{persistKey}）；外部給 v-model 時以外部為準
 * - 沒給 v-model 初值時，建立後會送出一次 update:modelValue（記住的設定或預設值），父層拿到就能套用
 * - 鎖定的欄一定顯示、不能拖曳；至少留 minVisible 欄
 * - 排序沿用 ChptSortableList：拖曳把手，或聚焦把手後空白鍵拿起、方向鍵移動、空白鍵放下
 */
import { computed, defineComponent, h, nextTick, ref, shallowRef, watch, withDirectives } from 'vue'
import ChptPopover from './ChptPopover.vue'
import ChptSortableList from './ChptSortableList.vue'
import { useLocale } from '../shared/config'
import { vDisabled } from '../shared/disabled'
import { readStoredJSON, writeStoredJSON } from '../shared/safeStorage'
import {
  defaultColumnSettings,
  normalizeColumnSettings,
  orderedColumnKeys,
  sameColumnSettings,
  type ColumnPin,
  type ColumnSettingsColumn,
  type ColumnSettingsState,
} from '../shared/columnSettings'
import type { SortItem } from '../shared/sortableList'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRangeCheck } from '../shared/useRangeCheck'

defineOptions({ name: 'ChptColumnSettings' })

const props = withDefaults(
  defineProps<{
    /** 可以設定的欄位（key、顯示名稱、預設值） */
    columns: ColumnSettingsColumn[]
    /** 設定（v-model） */
    modelValue?: ColumnSettingsState | null
    /** 記在瀏覽器的鍵；同一個系統裡每張表格給不同的值 */
    persistKey?: string
    /** 可以調整順序 */
    reorderable?: boolean
    /** 可以固定在左 / 右側 */
    pinnable?: boolean
    /** 至少顯示幾欄 */
    minVisible?: number
    /** 直接顯示設定面板（放在側欄、設定頁），不用按鈕彈出 */
    inline?: boolean
    /** 按鈕文字，預設「欄位」 */
    label?: string
    placement?: 'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | 'left' | 'right'
    size?: 'sm' | 'md'
  }>(),
  {
    modelValue: null,
    persistKey: '',
    reorderable: true,
    pinnable: false,
    minVisible: 1,
    inline: false,
    label: undefined,
    placement: 'bottom-end',
    size: 'sm',
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', state: ColumnSettingsState): void
  /** 使用者改了設定（勾選、排序、固定、重設） */
  (e: 'change', state: ColumnSettingsState): void
  /** 按下「重設」 */
  (e: 'reset'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.columnSettings)
useKeepFocus()

const storageKey = computed(() => (props.persistKey ? `chpt-columns:${props.persistKey}` : ''))
function readPersisted(): Partial<ColumnSettingsState> | null {
  if (!storageKey.value) return null
  return readStoredJSON<Partial<ColumnSettingsState> | null>(storageKey.value, null, (v) => !!v && typeof v === 'object' && !Array.isArray(v))
}

const state = shallowRef<ColumnSettingsState>(normalizeColumnSettings(props.columns, props.modelValue ?? readPersisted(), props.minVisible))
// 父層還沒有值（或欄位定義變了，需要補齊）時先送一次，讓表格一開始就套用
if (!sameColumnSettings(props.modelValue, state.value)) emit('update:modelValue', state.value)

watch(
  () => props.modelValue,
  (value) => {
    if (value && !sameColumnSettings(value, state.value)) state.value = normalizeColumnSettings(props.columns, value, props.minVisible)
  },
)
watch(
  () => [props.columns, props.minVisible] as const,
  () => {
    const next = normalizeColumnSettings(props.columns, state.value, props.minVisible)
    if (!sameColumnSettings(next, state.value)) {
      state.value = next
      emit('update:modelValue', next)
    }
  },
  { deep: true },
)

const panelEl = ref<HTMLElement | null>(null)

/** 焦點所在的控制項（把手、勾選框、固定鈕），用 data 屬性描述，重新渲染後找回同一個 */
function focusedControl(): string | null {
  const el = document.activeElement
  if (!(el instanceof HTMLElement) || !panelEl.value?.contains(el)) return null
  const grip = el.getAttribute('data-grip')
  if (grip !== null) return `[data-grip="${CSS.escape(grip)}"]`
  const visible = el.getAttribute('data-column-visible')
  if (visible !== null) return `[data-column-visible="${CSS.escape(visible)}"]`
  const side = el.getAttribute('data-column-pin')
  const row = el.closest('[data-column-row]')?.getAttribute('data-column-row')
  if (side !== null && row) return `[data-column-row="${CSS.escape(row)}"] [data-column-pin="${side}"]`
  return null
}

function commit(next: ColumnSettingsState): void {
  // 固定、排序會讓那一列在 DOM 裡搬家，搬動的節點會失去焦點（落到 body，Esc 也關不掉面板）—— 渲染後放回去
  const selector = focusedControl()
  state.value = next
  emit('update:modelValue', next)
  emit('change', next)
  if (storageKey.value) writeStoredJSON(storageKey.value, next)
  // 要在改狀態之後才排 nextTick，才會等到這次重新渲染完成
  if (selector) {
    void nextTick(() => {
      const root = panelEl.value
      const active = document.activeElement
      if (root && (!active || active === document.body || !root.contains(active))) {
        root.querySelector<HTMLElement>(selector)?.focus()
      }
    })
  }
}

const byKey = computed(() => new Map(props.columns.map((c) => [c.key, c])))
const hiddenSet = computed(() => new Set(state.value.hidden))
const visibleCount = computed(() => props.columns.length - hiddenSet.value.size)
const isDefault = computed(() => sameColumnSettings(state.value, normalizeColumnSettings(props.columns, null, props.minVisible)))
/** 面板上的順序就是表格上的順序（固定在左的在前、右的在後） */
const displayKeys = computed(() => orderedColumnKeys(state.value).filter((k) => byKey.value.has(k)))

/** 按住 Shift 勾：從上一次勾的到這一欄一起改；鎖定的不動，也一樣至少留 minVisible 欄 */
const range = useRangeCheck<string>(() => displayKeys.value.filter((key) => !byKey.value.get(key)?.locked))
function toggleVisible(key: string): void {
  const col = byKey.value.get(key)
  if (!col || col.locked) return
  const { keys, on } = range.pick(key, (k) => !hiddenSet.value.has(k))
  const changed = keys.filter((k) => hiddenSet.value.has(k) === on).slice(0, on ? undefined : Math.max(0, visibleCount.value - props.minVisible))
  if (!changed.length) return
  const { hidden } = state.value
  commit({ ...state.value, hidden: on ? hidden.filter((k) => !changed.includes(k)) : [...hidden, ...changed] })
}

function togglePin(key: string, side: ColumnPin): void {
  const pinned = state.value.fixed[key] === side
  commit({ ...state.value, fixed: { ...state.value.fixed, [key]: pinned ? null : side } })
}

function onSort(items: SortItem[]): void {
  commit({ ...state.value, order: items.map((x) => x.id) })
}

const announce = ref('')
function reset(): void {
  commit(normalizeColumnSettings(props.columns, defaultColumnSettings(props.columns), props.minVisible))
  emit('reset')
  announce.value = ''
  void nextTick(() => {
    announce.value = t.value.resetDone
  })
}

// ---- 面板（按鈕彈出與 inline 共用） ----
const ROW_BTN =
  'inline-flex h-7 w-7 shrink-0 items-center justify-center rounded text-content-tertiary hover:bg-surface-secondary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'

function renderRow(key: string) {
  const col = byKey.value.get(key)!
  const visible = !hiddenSet.value.has(key)
  const lastVisible = visible && visibleCount.value <= props.minVisible
  const pin = state.value.fixed[key] ?? null
  const pinButton = (side: ColumnPin) =>
    h(
      'button',
      {
        type: 'button',
        class: [ROW_BTN, pin === side ? 'bg-accent-solid text-white hover:bg-accent-solid-hover hover:text-white' : ''],
        'aria-pressed': pin === side,
        'aria-label': side === 'start' ? t.value.pinStart(col.label) : t.value.pinEnd(col.label),
        title: side === 'start' ? t.value.pinStart(col.label) : t.value.pinEnd(col.label),
        'data-column-pin': side,
        onClick: () => togglePin(key, side),
      },
      [h('span', { class: 'material-symbols-outlined text-base', 'aria-hidden': 'true' }, side === 'start' ? 'align_horizontal_left' : 'align_horizontal_right')],
    )
  return h('div', { class: 'flex min-w-0 items-center gap-1', 'data-column-row': key }, [
    h('label', { class: ['flex min-w-0 flex-1 items-center gap-2 py-0.5', col.locked || lastVisible ? 'cursor-not-allowed' : 'cursor-pointer'] }, [
      withDirectives(
        h('input', {
          type: 'checkbox',
          class: 'size-4 shrink-0 cursor-[inherit] accent-[rgb(var(--t-accent-solid))] disabled:opacity-40 aria-disabled:opacity-40',
          checked: visible,
          'data-column-visible': key,
          onChange: (e: Event) => {
            toggleVisible(key)
            // 沒有真的切換（最後一欄）時把勾勾放回去
            ;(e.target as HTMLInputElement).checked = !hiddenSet.value.has(key)
          },
        }),
        [[vDisabled, col.locked || lastVisible]],
      ),
      h('span', { class: ['truncate', visible ? 'text-content-primary' : 'text-content-tertiary'] }, col.label),
      col.locked && !props.reorderable
        ? h('span', { class: 'material-symbols-outlined shrink-0 text-base text-content-tertiary', role: 'img', 'aria-label': t.value.locked, title: t.value.locked }, 'lock')
        : null,
    ]),
    ...(props.pinnable ? [pinButton('start'), pinButton('end')] : []),
  ])
}

const Panel = defineComponent({
  name: 'ChptColumnSettingsPanel',
  setup() {
    return () =>
      h('div', { ref: panelEl, class: 'flex flex-col text-sm sr-only-parent', 'data-fill': '', 'data-column-settings-panel': '', ...range.bind }, [
        h('div', { class: 'mb-2 flex items-center justify-between gap-2' }, [
          h('span', { class: 'text-xs text-content-secondary', 'data-column-settings-summary': '' }, t.value.shown(visibleCount.value, props.columns.length)),
          withDirectives(
            h(
              'button',
              {
                type: 'button',
                class:
                  'rounded px-2 py-0.5 text-xs text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:opacity-40 disabled:hover:bg-transparent aria-disabled:hover:bg-transparent',
                'data-column-settings-reset': '',
                onClick: reset,
              },
              t.value.reset,
            ),
            [[vDisabled, isDefault.value]],
          ),
        ]),
        props.reorderable
          ? h(
              'div',
              { class: 'max-h-72 overflow-y-auto p-1' },
              h(
                ChptSortableList,
                {
                  modelValue: displayKeys.value.map((k) => ({ id: k, label: byKey.value.get(k)!.label, locked: !!byKey.value.get(k)!.locked })),
                  label: t.value.list,
                  'onUpdate:modelValue': onSort,
                },
                { item: ({ item }: { item: SortItem }) => renderRow(item.id) },
              ),
            )
          : h(
              'ul',
              { class: 'max-h-72 space-y-1 overflow-y-auto', role: 'list', 'aria-label': t.value.list },
              displayKeys.value.map((k) => h('li', { key: k, class: 'rounded-md px-1' }, renderRow(k))),
            ),
        h('span', { class: 'sr-only', 'aria-live': 'polite', 'data-column-settings-live': '' }, announce.value),
      ])
  },
})

defineExpose({ reset })
</script>
