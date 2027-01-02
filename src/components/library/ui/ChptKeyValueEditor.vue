<template>
  <div ref="rootEl" class="flex max-w-full min-w-0 flex-col gap-2" role="group" :aria-labelledby="props.label ? labelId : undefined" data-key-value-editor>
    <div v-if="props.label || props.max !== undefined" class="flex items-center justify-between gap-2">
      <span v-if="props.label" :id="labelId" class="text-sm font-medium text-content-primary">{{ props.label }}</span>
      <span v-if="props.max !== undefined" class="ml-auto text-xs tabular-nums text-content-tertiary">{{ rows.length }} / {{ props.max }}</span>
    </div>

    <p v-if="!rows.length" class="rounded-md border border-dashed border-stroke-default px-3 py-4 text-center text-sm text-content-tertiary" data-kv-empty>
      {{ props.emptyText || t.empty }}
    </p>

    <div v-else class="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-start gap-x-2 gap-y-1.5 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto]">
      <span class="text-xs text-content-tertiary" aria-hidden="true">{{ keyLabel }}</span>
      <span class="text-xs text-content-tertiary" aria-hidden="true">{{ valueLabel }}</span>
      <span aria-hidden="true"></span>
      <template v-for="(row, i) in rows" :key="row.id">
        <div class="min-w-0">
          <input
            v-value="row.key"
            type="text"
            v-bind="AS_TYPED"
            enterkeyhint="next"
            :placeholder="props.keyPlaceholder"
            v-disabled="props.disabled"
            :readonly="props.readonly"
            :list="props.keyOptions.length ? listId : undefined"
            :aria-label="`${keyLabel} ${t.row(i + 1)}`"
            :aria-invalid="duplicates.has(i) ? 'true' : undefined"
            :aria-describedby="duplicates.has(i) ? `${uid}-dup-${row.id}` : undefined"
            :class="[inputClass, duplicates.has(i) ? invalidClass : validClass]"
            data-kv-key
            @input="update(i, 'key', ($event.target as HTMLInputElement).value)"
            @paste="onPaste(i, $event)"
            @keydown="onKeyKeydown(i, $event)"
          />
          <p v-if="duplicates.has(i)" :id="`${uid}-dup-${row.id}`" class="mt-0.5 text-xs text-danger" data-kv-duplicate>{{ t.duplicate }}</p>
        </div>
        <input
          v-value="row.value"
          type="text"
          v-bind="AS_TYPED"
          enterkeyhint="next"
          :placeholder="props.valuePlaceholder"
          v-disabled="props.disabled"
          :readonly="props.readonly"
          :aria-label="`${valueLabel} ${t.row(i + 1)}`"
          :class="[inputClass, validClass]"
          data-kv-value
          @input="update(i, 'value', ($event.target as HTMLInputElement).value)"
          @keydown.enter.prevent="!isImeKey($event) && onValueEnter(i)"
        />
        <button
          v-if="!props.readonly"
          type="button"
          class="kv-btn"
          v-disabled="props.disabled || rows.length <= props.min"
          :aria-label="t.remove(rowLabel(i))"
          :title="t.remove(rowLabel(i))"
          data-kv-remove
          @click="remove(i)"
        >
          <ChptIcon :size="18" color="current">delete</ChptIcon>
        </button>
        <span v-else aria-hidden="true"></span>
      </template>
    </div>

    <datalist v-if="props.keyOptions.length" :id="listId">
      <option v-for="o in props.keyOptions" :key="o" :value="o"></option>
    </datalist>

    <div v-if="!props.readonly" class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <ChptButton ref="addBtn" size="sm" is-outline icon="add" :disabled="props.disabled || !canAdd" data-kv-add @click="add()">
        {{ props.addText || t.add }}
      </ChptButton>
      <span v-if="!canAdd && props.max !== undefined" class="text-xs text-content-tertiary">{{ t.max(props.max) }}</span>
      <span v-else-if="props.pasteHint" class="text-xs text-content-tertiary">{{ t.pasteHint }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { AS_TYPED, isImeKey, vValue } from '../shared/typing'
import { useLocale } from '../shared/config'
import { announce } from '../shared/useAnnouncer'
import { duplicateKeyIndexes, parseKeyValueText, type KeyValueItem } from '../shared/keyValue'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptKeyValueEditor（CHPT 主題） - 鍵值編輯器
 *
 * 設備參數、HTTP 標頭、標籤的自訂欄位、條碼的附加資料…一列一組「名稱 = 值」，可以增減。
 * v-model 是 `[{ key, value }]`（保留順序、允許暫時的空白列）；要物件時用 toKeyValueObject()。
 *
 * - 重複的名稱標紅並說明（allowDuplicate 可關掉）；validate() 回傳有沒有問題
 * - 在「名稱」欄貼上多行 `key=value`、`key: value`，或從 Excel 複製兩欄，自動拆成多列
 * - 值欄按 Enter 跳到下一列（最後一列時新增一列）；空白列的名稱欄按 Backspace 刪掉這列
 * - keyOptions：名稱的建議清單（datalist）
 * - 新增、刪除、貼上以 announce() 念出來；刪除後焦點留在附近的欄位
 */

interface ChptKeyValueEditorProps {
  /** 鍵值對（v-model） */
  modelValue?: KeyValueItem[]
  /** 整組的標題 */
  label?: string
  /** 欄位名稱（預設「名稱」「值」） */
  keyLabel?: string
  valueLabel?: string
  keyPlaceholder?: string
  valuePlaceholder?: string
  /** 名稱的建議清單 */
  keyOptions?: readonly string[]
  /** 最少 / 最多幾列 */
  min?: number
  max?: number
  /** 允許重複的名稱 */
  allowDuplicate?: boolean
  /** 比對重複時不分大小寫（HTTP 標頭） */
  ignoreCase?: boolean
  addText?: string
  emptyText?: string
  /** 在新增鈕旁提示可以貼上多行 */
  pasteHint?: boolean
  disabled?: boolean
  readonly?: boolean
}

const props = withDefaults(defineProps<ChptKeyValueEditorProps>(), {
  modelValue: () => [],
  label: '',
  keyLabel: '',
  valueLabel: '',
  keyPlaceholder: '',
  valuePlaceholder: '',
  keyOptions: () => [],
  min: 0,
  max: undefined,
  allowDuplicate: false,
  ignoreCase: false,
  addText: '',
  emptyText: '',
  pasteHint: false,
  disabled: false,
  readonly: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: KeyValueItem[]): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.keyValue)
useKeepFocus()
const keyLabel = computed(() => props.keyLabel || t.value.key)
const valueLabel = computed(() => props.valueLabel || t.value.value)

const uid = useId()
const labelId = `${uid}-label`
const listId = `${uid}-keys`

const inputClass =
  'h-control-sm w-full min-w-0 rounded-md border px-2 text-sm shadow-sm sm:px-3 transition-colors focus:outline-none focus:ring-1 bg-surface-primary text-content-primary disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:bg-surface-tertiary aria-disabled:bg-surface-tertiary disabled:text-content-disabled aria-disabled:text-content-disabled'
const validClass = 'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus'
const invalidClass = 'border-danger focus:border-danger focus:ring-danger'

interface Row extends KeyValueItem {
  id: number
}
let seq = 0
const toRows = (items: readonly KeyValueItem[] | null | undefined): Row[] =>
  (items ?? []).map((it) => ({ id: ++seq, key: String(it?.key ?? ''), value: String(it?.value ?? '') }))
const rows = ref<Row[]>(toRows(props.modelValue))
const plain = (): KeyValueItem[] => rows.value.map((r) => ({ key: r.key, value: r.value }))

// 外部改了值（不是自己送出去的那份）時重建
let lastEmitted: KeyValueItem[] | null = null
watch(
  () => props.modelValue,
  (v) => {
    if (v === lastEmitted) return
    const same = (v?.length ?? 0) === rows.value.length && (v ?? []).every((it, i) => it.key === rows.value[i].key && it.value === rows.value[i].value)
    if (!same) rows.value = toRows(v)
  },
  { deep: true },
)
function commit(): void {
  lastEmitted = plain()
  emit('update:modelValue', lastEmitted)
}

const duplicates = computed(() => (props.allowDuplicate ? new Set<number>() : duplicateKeyIndexes(rows.value, props.ignoreCase)))
const canAdd = computed(() => props.max === undefined || rows.value.length < props.max)
const rowLabel = (i: number): string => rows.value[i]?.key.trim() || t.value.row(i + 1)

// ---- 焦點 ----
// 直接從 DOM 找（函式 ref 在列被移除時的呼叫順序不可靠）
const rootEl = useTemplateRef<HTMLElement>('rootEl')
const field = (kind: 'key' | 'value', i: number): HTMLInputElement | undefined =>
  rootEl.value?.querySelectorAll<HTMLInputElement>(`[data-kv-${kind}]`)[i]
const addBtn = useTemplateRef<InstanceType<typeof ChptButton>>('addBtn')
function focusAdd(): void {
  const el = (addBtn.value as unknown as { $el?: HTMLElement } | null)?.$el
  el?.focus()
}

function update(i: number, field: 'key' | 'value', v: string): void {
  const row = rows.value[i]
  if (!row || row[field] === v) return
  row[field] = v
  commit()
}

function add(item: Partial<KeyValueItem> = {}): void {
  if (!canAdd.value || props.disabled || props.readonly) return
  rows.value.push({ id: ++seq, key: item.key ?? '', value: item.value ?? '' })
  commit()
  const n = rows.value.length
  announce(t.value.added(n))
  void nextTick(() => field('key', n - 1)?.focus())
}

function remove(i: number): void {
  if (rows.value.length <= props.min || props.disabled || props.readonly) return
  const label = rowLabel(i)
  rows.value.splice(i, 1)
  commit()
  announce(t.value.removed(label))
  void nextTick(() => {
    const next = field('key', Math.min(i, rows.value.length - 1))
    if (next) next.focus()
    else focusAdd()
  })
}

function onPaste(i: number, event: ClipboardEvent): void {
  if (props.disabled || props.readonly) return
  const text = event.clipboardData?.getData('text') ?? ''
  // 一般的單行文字照常貼上；多行或含分隔符號時才拆
  if (!/\n/.test(text.trim()) && !/[\t=:]/.test(text)) return
  let items = parseKeyValueText(text)
  if (!items.length) return
  event.preventDefault()
  const current = rows.value[i]
  const replace = !!current && !current.key && !current.value
  const room = props.max === undefined ? Infinity : props.max - rows.value.length + (replace ? 1 : 0)
  items = items.slice(0, Math.max(0, room))
  if (!items.length) return
  const inserted = items.map((it) => ({ id: ++seq, ...it }))
  rows.value.splice(replace ? i : i + 1, replace ? 1 : 0, ...inserted)
  commit()
  announce(t.value.pasted(inserted.length))
  const last = (replace ? i : i + 1) + inserted.length - 1
  void nextTick(() => field('value', last)?.focus())
}

function onValueEnter(i: number): void {
  if (i < rows.value.length - 1) field('key', i + 1)?.focus()
  else if (canAdd.value) add()
}

function onKeyKeydown(i: number, event: KeyboardEvent): void {
  if (isImeKey(event)) return
  const row = rows.value[i]
  if (event.key !== 'Backspace' || !row || row.key || row.value || props.readonly) return
  if (rows.value.length <= props.min) return
  event.preventDefault()
  rows.value.splice(i, 1)
  commit()
  void nextTick(() => {
    if (i > 0) field('value', i - 1)?.focus()
    else if (rows.value.length) field('key', 0)?.focus()
    else focusAdd()
  })
}

/** 沒有重複的名稱、也沒有「有值卻沒名稱」的列 */
function validate(): boolean {
  if (duplicates.value.size) return false
  return rows.value.every((r) => r.key.trim() || !r.value.trim())
}

defineExpose({
  add,
  validate,
  focus: () => {
    const first = field('key', 0)
    if (first) first.focus()
    else focusAdd()
  },
})
</script>

<style scoped>
.kv-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 2rem;
  height: 2rem;
  border-radius: 0.375rem;
  color: rgb(var(--t-content-tertiary));
}

@media (hover: hover) and (pointer: fine) {
  .kv-btn:hover:not(:disabled, [aria-disabled='true']) {
    background-color: rgb(var(--t-surface-tertiary));
    color: rgb(var(--t-danger));
  }
}

.kv-btn:is(:disabled, [aria-disabled='true']) {
  cursor: not-allowed;
  opacity: 0.35;
}

.kv-btn:focus-visible {
  outline: 2px solid rgb(var(--t-stroke-focus));
  outline-offset: -2px;
}
</style>
