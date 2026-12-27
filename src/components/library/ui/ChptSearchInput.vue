<template>
  <div ref="root" class="relative" :class="props.fullWidth ? 'w-full' : 'inline-block'" data-search-input @focusout="onFocusOut">
    <div class="relative flex items-center">
      <span class="pointer-events-none absolute left-2.5 flex items-center text-content-tertiary" aria-hidden="true">
        <svg v-if="props.loading" class="search-spin" :width="iconSize" :height="iconSize" viewBox="0 0 24 24" fill="none" data-search-loading>
          <circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="3" opacity="0.25" />
          <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round" />
        </svg>
        <ChptIcon v-else :size="iconSize" color="current">search</ChptIcon>
      </span>

      <input
        :id="id"
        ref="inputRef"
        type="search"
        v-bind="AS_TYPED"
        :role="hasRecent ? 'combobox' : undefined"
        enterkeyhint="search"
        :aria-label="props.label || t.label"
        :aria-autocomplete="hasRecent ? 'list' : undefined"
        :aria-expanded="hasRecent ? isOpen : undefined"
        :aria-controls="hasRecent ? listId : undefined"
        :aria-activedescendant="isOpen && active >= 0 ? optionId(active) : undefined"
        :aria-describedby="isOpen && active >= 0 ? hintId : undefined"
        :aria-keyshortcuts="ariaShortcut"
        :aria-busy="props.loading || undefined"
        v-value="model"
        :placeholder="props.placeholder ?? t.placeholder"
        v-disabled="props.disabled"
        class="search-field rounded-md border shadow-sm transition-colors focus:outline-none focus:ring-1"
        :class="[
          sizeClass,
          props.fullWidth ? 'w-full' : 'w-64 max-w-full',
          'border-stroke-default focus:border-stroke-focus focus:ring-stroke-focus',
          props.disabled ? 'cursor-not-allowed bg-surface-tertiary text-content-disabled' : 'bg-surface-primary text-content-primary',
        ]"
        :style="{ paddingLeft: '2rem', paddingRight: showHint ? (hintWide ? '4rem' : '2.5rem') : showClear ? '2rem' : undefined }"
        data-search-field
        @input="onInput"
        @keydown="onKeydown"
        @focus="onFocus"
        @click="openRecent"
      />

      <button
        v-if="showClear"
        type="button"
        :aria-label="t.clear"
        class="touch-target-sm absolute right-2 inline-flex rounded text-content-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        data-search-clear
        @mousedown.prevent
        @click="clear(true)"
      >
        <ChptIcon :size="16" color="current">close</ChptIcon>
      </button>
      <span v-else-if="showHint" class="pointer-events-none absolute right-2 text-content-tertiary" aria-hidden="true" data-search-hint>
        <ChptKbd :hotkey="props.hotkey" />
      </span>
    </div>

    <!-- 最近搜尋：listbox 一直在 DOM（aria-controls 要指得到），沒開時隱藏 -->
    <div
      v-if="hasRecent"
      v-stay-in-view.full
      class="absolute left-0 top-full z-dropdown mt-1 flex w-full min-w-[14rem] flex-col overflow-hidden rounded-lg border border-stroke-light bg-surface-primary shadow-lg"
      :class="isOpen ? '' : 'hidden'"
      data-search-popup
    >
      <div class="flex shrink-0 items-center justify-between gap-2 px-3 pb-1 pt-2">
        <span :id="`${id}-recent`" class="text-xs font-medium text-content-tertiary">{{ t.recent }}</span>
        <button
          type="button"
          class="touch-target-sm rounded text-xs text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          data-search-clear-recent
          @mousedown.prevent
          @click="clearRecent"
        >
          {{ t.clearRecent }}
        </button>
      </div>
      <ul :id="listId" role="listbox" :aria-labelledby="`${id}-recent`" class="max-h-64 min-h-0 overflow-auto pb-1" @mousedown.prevent>
        <li
          v-for="(term, i) in visibleRecent"
          :id="optionId(i)"
          :key="term"
          role="option"
          :aria-selected="i === active"
          class="flex cursor-pointer items-center gap-2 px-3 py-1.5 text-sm"
          :class="i === active ? 'bg-accent-subtle text-accent-on-subtle' : 'text-content-primary hover:bg-surface-tertiary'"
          data-search-recent
          @click="choose(i)"
          @mousemove="active = i"
        >
          <ChptIcon :size="16" color="current" class="shrink-0" :class="i === active ? '' : 'text-content-tertiary'" aria-hidden="true">history</ChptIcon>
          <span class="min-w-0 flex-1 truncate" data-search-term>{{ term }}</span>
          <!-- 滑鼠用的移除鈕；鍵盤用 Delete（listbox 的選項裡不能放可聚焦元素） -->
          <span
            class="inline-flex shrink-0 rounded p-0.5 hover:bg-surface-secondary hover:text-content-primary"
            :class="i === active ? 'text-accent-on-subtle' : 'text-content-tertiary'"
            aria-hidden="true"
            data-search-remove
            @click.stop="removeRecent(term)"
          >
            <ChptIcon :size="14" color="current">close</ChptIcon>
          </span>
        </li>
      </ul>
    </div>
    <span :id="hintId" class="sr-only">{{ t.removeHint }}</span>
    <span class="sr-only" aria-live="polite" data-search-live>{{ live }}</span>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptSearchInput — 搜尋框
 *
 * 清單頁、表格上方、頁首的搜尋。和 ChptInput 的差別是「搜尋」該有的行為都內建：
 * - 打字時 v-model 即時更新，`search` 事件延遲 `debounce` 毫秒才送（給 API 用）；按 Enter 立刻送
 * - 清除鈕（✕）與 Esc 清除；清空時立刻送 `search('')`
 * - 按 `/`（`hotkey`）從頁面任何地方聚焦搜尋框；輸入框裡打 / 不會被攔
 * - `recentKey`：記住最近搜尋（localStorage），聚焦時列出、打字時篩選；↑↓ 選、Enter 套用、Delete 移除
 * - `resultCount`：搜尋完成後禮貌報讀「找到 N 筆」
 * - `loading`：放大鏡換成轉圈
 */
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptKbd from './ChptKbd.vue'
import { vDisabled } from '../shared/disabled'
import { AS_TYPED, isImeKey, isShortcut, vValue } from '../shared/typing'
import { useOwnValue } from '../shared/useOwnValue'
import { resolveSize, useConfig, useLocale } from '../shared/config'
import { useHotkey } from '../shared/useHotkey'
import { formatHotkey, isMac } from '../shared/commandSearch'
import { readStoredJSON, writeStoredJSON } from '../shared/safeStorage'
import type { ComponentSize } from '../shared/types/ui.types'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vStayInView } from '../shared/stayInView'

defineOptions({ name: 'ChptSearchInput' })

interface ChptSearchInputProps {
  modelValue?: string
  /** 預留文字；預設「搜尋…」 */
  placeholder?: string
  /** 無障礙名稱；預設「搜尋」 */
  label?: string
  size?: ComponentSize
  disabled?: boolean
  fullWidth?: boolean
  /** 打字後多久送出 search（毫秒）；0 表示每次輸入都送 */
  debounce?: number
  /** 至少幾個字才送出 search（清空時一律送出） */
  minLength?: number
  /** 搜尋中：放大鏡換成轉圈 */
  loading?: boolean
  /** 顯示清除鈕 */
  clearable?: boolean
  /** 聚焦搜尋框的快捷鍵（與 useHotkey 同寫法）；空字串停用 */
  hotkey?: string
  /** 最近搜尋存在 localStorage 的鍵名；不給就不記錄 */
  recentKey?: string
  /** 最近搜尋最多幾筆 */
  recentMax?: number
  /** 搜尋結果筆數；改變時報讀「找到 N 筆」 */
  resultCount?: number | null
}

const props = withDefaults(defineProps<ChptSearchInputProps>(), {
  modelValue: '',
  placeholder: undefined,
  label: '',
  size: undefined,
  disabled: false,
  fullWidth: false,
  debounce: 300,
  minLength: 0,
  loading: false,
  clearable: true,
  hotkey: '/',
  recentKey: '',
  recentMax: 8,
  resultCount: undefined,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  /** 該搜尋了：debounce 後、Enter、選了最近搜尋、清除 */
  (e: 'search', value: string): void
  (e: 'clear'): void
}>()

/** 目前的內容；沒綁 v-model 時自己記著 */
const model = useOwnValue<string | undefined, string>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.searchInput)
useKeepFocus()
const config = useConfig()
const size = computed(() => resolveSize(props.size, config, 'sm'))
const sizeClass = computed(
  () =>
    ({
      xs: 'h-control-xs text-xs',
      sm: 'h-control-sm text-sm',
      md: 'h-control-md text-base',
      lg: 'h-control-lg text-lg',
      xl: 'h-control-xl text-xl',
    })[size.value],
)
const iconSize = computed(() => (size.value === 'xs' ? 14 : size.value === 'lg' || size.value === 'xl' ? 20 : 16))

const id = `chpt-search-${useId()}`
const listId = `${id}-list`
const hintId = `${id}-hint`
const optionId = (i: number) => `${id}-opt-${i}`

const root = ref<HTMLElement | null>(null)
const inputRef = ref<HTMLInputElement | null>(null)
const focused = ref(false)

// ---- 送出 search ----
let timer: ReturnType<typeof setTimeout> | null = null
let lastSent: string | null = null
function cancelPending(): void {
  if (timer) clearTimeout(timer)
  timer = null
}
function send(value: string, force = false): void {
  cancelPending()
  const v = value.trim()
  if (v && v.length < props.minLength) return
  if (!force && v === lastSent) return
  lastSent = v
  emit('search', v)
}
function schedule(value: string): void {
  cancelPending()
  if (!value.trim()) return send('')
  if (props.debounce <= 0) return send(value)
  timer = setTimeout(() => send(value), props.debounce)
}
onBeforeUnmount(cancelPending)

function onInput(e: Event): void {
  const value = (e.target as HTMLInputElement).value
  model.value = value
  schedule(value)
  active.value = -1
  open.value = true
}

function clear(refocus: boolean): void {
  model.value = ''
  emit('clear')
  send('')
  if (refocus) inputRef.value?.focus()
}

// ---- 最近搜尋 ----
const recent = ref<string[]>([])
const hasRecent = computed(() => !!props.recentKey)
function loadRecent(): void {
  recent.value = props.recentKey ? readStoredJSON<string[]>(props.recentKey, [], (v) => Array.isArray(v) && v.every((x) => typeof x === 'string')) : []
}
watch(() => props.recentKey, loadRecent, { immediate: true })
function saveRecent(): void {
  if (props.recentKey) writeStoredJSON(props.recentKey, recent.value)
}
function addRecent(term: string): void {
  const v = term.trim()
  if (!v || !props.recentKey) return
  recent.value = [v, ...recent.value.filter((x) => x !== v)].slice(0, Math.max(1, props.recentMax))
  saveRecent()
}
function removeRecent(term: string): void {
  recent.value = recent.value.filter((x) => x !== term)
  saveRecent()
  announce(t.value.removed(term))
  const n = visibleRecent.value.length
  if (!n) close()
  else if (active.value >= n) active.value = n - 1
  inputRef.value?.focus()
}
function clearRecent(): void {
  recent.value = []
  saveRecent()
  open.value = false
  inputRef.value?.focus()
}

const visibleRecent = computed(() => {
  const q = (model.value ?? '').trim().toLowerCase()
  if (!q) return recent.value
  return recent.value.filter((x) => x.toLowerCase() !== q && x.toLowerCase().includes(q))
})
const open = ref(false)
const active = ref(-1)
const isOpen = computed(() => hasRecent.value && open.value && focused.value && !props.disabled && visibleRecent.value.length > 0)
watch(visibleRecent, (list) => {
  if (active.value >= list.length) active.value = -1
})

function openRecent(): void {
  if (hasRecent.value) open.value = true
}
function close(): void {
  open.value = false
  active.value = -1
}
function choose(i: number): void {
  const term = visibleRecent.value[i]
  if (term === undefined) return
  model.value = term
  addRecent(term)
  send(term, true)
  close()
  inputRef.value?.focus()
}

function onFocus(): void {
  focused.value = true
  openRecent()
}
function onFocusOut(e: FocusEvent): void {
  const next = e.relatedTarget as Node | null
  if (next && root.value?.contains(next)) return
  focused.value = false
  close()
}

function onKeydown(e: KeyboardEvent): void {
  if (isImeKey(e) || (isShortcut(e) && e.key !== 'Enter')) return
  const n = visibleRecent.value.length
  switch (e.key) {
    case 'ArrowDown':
    case 'ArrowUp': {
      if (!hasRecent.value || !n) return
      e.preventDefault()
      if (!isOpen.value) {
        open.value = true
        active.value = e.key === 'ArrowDown' ? 0 : n - 1
        return
      }
      const step = e.key === 'ArrowDown' ? 1 : -1
      active.value = active.value < 0 ? (step > 0 ? 0 : n - 1) : (active.value + step + n) % n
      // 清單裡看不到的捲出來
      document.getElementById(optionId(active.value))?.scrollIntoView?.({ block: 'nearest' })
      return
    }
    case 'Enter': {
      e.preventDefault()
      if (isOpen.value && active.value >= 0) return choose(active.value)
      // 照框裡看到的送：外面還沒收下（或晚一點才收下）時，model 還是舊的字
      const v = inputRef.value?.value ?? model.value ?? ''
      addRecent(v)
      send(v, true)
      close()
      return
    }
    case 'Escape': {
      if (isOpen.value) {
        e.preventDefault()
        close()
      } else if (model.value) {
        e.preventDefault()
        clear(false)
      }
      return
    }
    case 'Delete': {
      if (isOpen.value && active.value >= 0) {
        e.preventDefault()
        removeRecent(visibleRecent.value[active.value])
      }
      return
    }
    case 'Home':
    case 'End':
      // 有選中的最近搜尋時，Home / End 仍然移動輸入框游標，取消選中避免誤會
      active.value = -1
      return
  }
}

// ---- 快捷鍵 ----
useHotkey(
  () => props.hotkey,
  () => {
    inputRef.value?.focus()
    inputRef.value?.select()
  },
  { enabled: () => !!props.hotkey && !props.disabled },
)
const showClear = computed(() => props.clearable && !!model.value && !props.disabled)
const showHint = computed(() => !!props.hotkey && !model.value && !focused.value && !props.disabled)
const hintWide = computed(() => props.hotkey.trim().length > 1)
/** aria-keyshortcuts 用 'Control+K' / 'Meta+K' 這種寫法 */
const ariaShortcut = computed(() => {
  if (!props.hotkey) return undefined
  const parts = props.hotkey.split('+').map((k) => k.trim().toLowerCase())
  const mac = isMac()
  return parts
    .map((k) => (k === 'mod' ? (mac ? 'Meta' : 'Control') : k === 'ctrl' ? 'Control' : k === 'cmd' || k === 'meta' ? 'Meta' : k === 'alt' || k === 'option' ? 'Alt' : k === 'shift' ? 'Shift' : k.length === 1 ? k.toUpperCase() : formatHotkey(k, mac).join('')))
    .join('+')
})

// ---- 報讀 ----
const live = ref('')
function announce(text: string): void {
  live.value = ''
  void nextTick(() => {
    live.value = text
  })
}
watch(
  () => props.resultCount,
  (n) => {
    if (n === null || n === undefined || !(model.value ?? '').trim()) return
    announce(t.value.results(n))
  },
)

defineExpose({
  input: inputRef,
  focus: () => inputRef.value?.focus(),
  clear: () => clear(false),
  /** 手動加入最近搜尋（例如從別處觸發的搜尋） */
  addRecent,
})
</script>

<style scoped>
/* 用自己的清除鈕；隱藏瀏覽器內建的 ✕ */
.search-field::-webkit-search-cancel-button,
.search-field::-webkit-search-decoration {
  -webkit-appearance: none;
  appearance: none;
}
@media (prefers-reduced-motion: no-preference) {
  .search-spin {
    animation: search-spin 0.8s linear infinite;
  }
}
@keyframes search-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
