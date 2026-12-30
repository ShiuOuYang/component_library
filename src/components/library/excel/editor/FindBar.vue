<template>
  <div
    class="relative flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-stroke-light bg-surface-secondary px-2 py-1.5"
    role="search"
    :aria-label="t.title"
    data-excel-find
    @mousedown.stop="onMousedown"
    @keydown="onKeydown"
  >
    <div class="flex min-w-0 flex-1 basis-60 items-center gap-1">
      <input ref="textInput" v-live v-model="text" v-bind="AS_TYPED" enterkeyhint="search" class="find-input text-sm" :placeholder="t.text" :aria-label="t.text" />
      <button type="button" class="find-btn" v-disabled="!found.length" :title="t.prev" :aria-label="t.prev" @click="step(-1)">↑</button>
      <button type="button" class="find-btn" v-disabled="!found.length" :title="t.next" :aria-label="t.next" @click="step(1)">↓</button>
      <span v-if="text && (found.length || !result)" class="whitespace-nowrap px-1 text-xs tabular-nums" :class="found.length ? 'text-content-secondary' : 'text-danger'" aria-hidden="true">{{
        found.length ? t.count(at + 1, found.length) : t.none
      }}</span>
      <span class="sr-only" role="status">{{ spoken }}</span>
    </div>

    <div class="flex flex-wrap items-center gap-1">
      <button v-for="{ key, short, label } in toggles" :key="key" type="button" class="find-btn" :class="{ on: options[key] }" :aria-pressed="options[key]" :title="label" :aria-label="label" @click="options[key] = !options[key]">{{ short }}</button>
      <button v-if="grid.editable()" type="button" class="find-btn" :class="{ on: replacing }" :aria-expanded="replacing" @click="replacing = !replacing">{{ t.more }}</button>
    </div>
    <button type="button" class="find-btn ml-auto" :title="i18n.common.close" :aria-label="i18n.common.close" @click="emit('close')">✕</button>

    <div v-if="replacing && grid.editable()" class="flex basis-full flex-wrap items-center gap-1">
      <input ref="toInput" v-live v-model="to" v-bind="AS_TYPED" enterkeyhint="enter" class="find-input text-sm" :placeholder="t.to" :aria-label="t.to" />
      <button type="button" class="find-btn" v-disabled="!found.length || isFixed" @click="replace">{{ t.replace }}</button>
      <button type="button" class="find-btn" v-disabled="!found.some((one) => one.typed)" @click="replaceAll">{{ t.replaceAll }}</button>
      <span v-if="note" class="px-1 text-xs text-content-secondary" aria-hidden="true">{{ note }}</span>
      <button v-if="result?.count" type="button" class="find-btn" @click="emit('undo')">{{ t.undo }}</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, inject, ref } from 'vue'
import { cellRef } from '../formula/cellRef'
import { vDisabled } from '../../shared/disabled'
import { AS_TYPED, isImeKey, vLive } from '../../shared/typing'
import { useLocale } from '../../shared/config'
import { EXCEL_FIND } from './find'
import { EXCEL_GRID } from './grid'

/**
 * ChptExcelEditor 的尋找與取代那一列：放在表格上面，不蓋住格子。
 *
 * 邊打邊走到找到的第一格，Enter 下一格、Shift + Enter 上一格，Esc 關掉
 */

const emit = defineEmits<{ close: []; undo: [] }>()

const i18n = useLocale()
const t = computed(() => i18n.value.excelEditor.find)
const grid = inject(EXCEL_GRID)!
const { text, to, options, replacing, many, range, found, at, result, step, replace, replaceAll } = inject(EXCEL_FIND)!

const rangeText = computed(() => {
  const { rs, re, cs, ce } = range()
  return `${cellRef(rs, cs)}:${cellRef(re, ce)}`
})

interface Toggle {
  key: keyof typeof options
  short: string
  label: string
}
const toggles = computed<Toggle[]>(() => {
  const all: Toggle[] = [
    { key: 'exact', short: 'Aa', label: t.value.exact },
    { key: 'whole', short: t.value.wholeShort, label: t.value.whole },
  ]
  if (grid.formulas()) all.push({ key: 'formulas', short: t.value.formulasShort, label: t.value.formulas })
  // 選了好幾格時才有：只找裡面的
  if (many()) all.push({ key: 'within', short: t.value.within(rangeText.value), label: t.value.within(rangeText.value) })
  return all
})

/** 停著的這一格換不掉 */
const isFixed = computed(() => at.value >= 0 && !found.value[at.value].typed)
/** 取代了幾格，或為什麼不能取代 */
const note = computed(() => {
  if (!result.value) return isFixed.value ? t.value.fixed : ''
  return t.value.replaced(result.value.count, result.value.left)
})

/** 報讀：走到哪一格、裡面是什麼 */
const spoken = computed(() => {
  if (result.value) return note.value
  if (!text.value) return ''
  if (!found.value.length) return t.value.none
  const one = found.value[at.value]
  if (!one) return t.value.count(0, found.value.length)
  return t.value.where(cellRef(one.r, one.c), String(grid.textOf(grid.sheet.value, one.r, one.c)), at.value + 1, found.value.length)
})

const textInput = ref<HTMLInputElement | null>(null)
const toInput = ref<HTMLInputElement | null>(null)

function onKeydown(e: KeyboardEvent) {
  if (isImeKey(e)) return
  if (e.key === 'Escape') emit('close')
  else if (e.key === 'Enter' && e.target === textInput.value) step(e.shiftKey ? -1 : 1)
  else if (e.key === 'Enter' && e.target === toInput.value) replace()
  else return
  e.preventDefault()
}

/** 按按鈕、按空白的地方，焦點都留在原地：接著打字、按 Enter */
function onMousedown(e: MouseEvent) {
  if (!(e.target as Element).closest('input')) e.preventDefault()
}

defineExpose({
  /** 上次打的留著，選起來：接著打就換掉 */
  focus(part: 'text' | 'to' = 'text') {
    const input = part === 'to' ? toInput.value : textInput.value
    input?.focus()
    input?.select()
  },
})
</script>

<style scoped>
.find-input {
  @apply h-7 min-w-0 max-w-60 flex-1 basis-40 rounded border border-stroke-default bg-surface-primary px-2 text-content-primary placeholder:text-content-tertiary focus:outline-none focus:ring-1 focus:ring-success;
}
.find-btn {
  @apply inline-flex h-7 min-w-7 items-center justify-center whitespace-nowrap rounded border border-stroke-light bg-surface-primary px-1.5 text-xs font-medium text-content-primary transition-colors duration-150;
  @apply hover:bg-surface-tertiary hover:border-stroke-default disabled:opacity-40 aria-disabled:opacity-40 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed;
}
.find-btn.on {
  @apply bg-success-subtle-hover text-success-on-subtle border-success-subtle-border;
}
</style>
