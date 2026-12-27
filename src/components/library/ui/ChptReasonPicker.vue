<template>
  <div
    class="chpt-reason-picker flex min-w-0 flex-col gap-3"
    role="group"
    :aria-label="props.label || t.region"
    :aria-disabled="props.disabled || undefined"
    data-chpt-reason-picker
  >
    <div v-if="categories.length || showSearch" class="flex flex-wrap items-center gap-2">
      <div v-if="categories.length" class="flex min-w-0 flex-wrap gap-1.5" role="group" :aria-label="t.categories" data-reason-categories>
        <button
          v-for="cat in [null, ...categories]"
          :key="cat ?? '__all'"
          type="button"
          class="inline-flex min-h-9 items-center rounded-full border px-3 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="activeCategory === cat ? 'border-accent bg-accent-subtle font-medium text-accent-on-subtle' : 'border-stroke-default text-content-secondary hover:bg-surface-secondary'"
          :aria-pressed="activeCategory === cat"
          v-disabled="props.disabled"
          data-reason-category
          @click="activeCategory = cat"
        >
          {{ cat ?? t.all }}<span class="ml-1 text-xs opacity-70">{{ countIn(cat) }}</span>
        </button>
      </div>
      <label v-if="showSearch" class="relative ml-auto w-full min-w-0 sm:w-56">
        <span class="sr-only">{{ t.search }}</span>
        <ChptIcon :size="18" color="current" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-content-tertiary" aria-hidden="true">search</ChptIcon>
        <input
          v-live
          v-model="query"
          type="search"
          v-bind="AS_TYPED"
          :placeholder="t.searchPlaceholder"
          v-disabled="props.disabled"
          class="h-10 w-full rounded-md border border-stroke-default bg-surface-primary pl-9 pr-3 text-sm text-content-primary focus:border-stroke-focus focus:outline-none focus:ring-1 focus:ring-stroke-focus disabled:opacity-60 aria-disabled:opacity-60"
          data-reason-search
        />
      </label>
    </div>

    <div v-if="recentList.length && !query && activeCategory === null" class="flex flex-wrap items-center gap-1.5" data-reason-recent>
      <span class="mr-1 inline-flex items-center gap-1 text-xs font-medium text-content-tertiary">
        <ChptIcon :size="14" color="current" aria-hidden="true">history</ChptIcon>{{ t.recent }}
      </span>
      <button
        v-for="r in recentList"
        :key="r.code"
        type="button"
        class="inline-flex min-h-9 items-center gap-1.5 rounded-md border px-2.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        :class="isSelected(r.code) ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-light bg-surface-secondary text-content-primary hover:bg-surface-tertiary'"
        :aria-pressed="isSelected(r.code)"
        v-disabled="props.disabled"
        data-reason-recent-item
        @click="toggle(r)"
      >
        <span v-if="props.showCode" class="font-mono text-xs text-content-tertiary">{{ r.code }}</span>{{ r.label }}
      </button>
    </div>

    <p v-if="!visible.length" class="rounded-md border border-dashed border-stroke-default px-3 py-6 text-center text-sm text-content-tertiary" data-reason-empty>
      {{ query ? t.noMatch(query) : t.empty }}
    </p>
    <ul v-else ref="grid" class="grid gap-2" :style="{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${props.tileWidth}px), 1fr))` }" data-reason-grid>
      <li v-for="(r, i) in visible" :key="r.code" class="min-w-0">
        <button
          type="button"
          class="relative flex h-full w-full min-w-0 items-center gap-2.5 overflow-hidden rounded-lg border pl-4 pr-3 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50"
          :class="[
            props.size === 'lg' ? 'min-h-16 py-3 text-base' : 'min-h-12 py-2 text-sm',
            isSelected(r.code) ? 'border-accent bg-accent-subtle text-accent-on-subtle' : 'border-stroke-default bg-surface-primary text-content-primary hover:bg-surface-secondary',
          ]"
          :aria-pressed="isSelected(r.code)"
          :aria-keyshortcuts="hotkeyFor(i) ?? undefined"
          v-disabled="props.disabled || r.disabled"
          :data-reason-code="r.code"
          data-reason-tile
          @click="toggle(r)"
        >
          <span class="absolute inset-y-0 left-0 w-1.5" :class="TONE[r.tone ?? 'neutral']" aria-hidden="true"></span>
          <ChptIcon v-if="r.icon" :size="props.size === 'lg' ? 26 : 22" color="current" class="shrink-0 opacity-80" aria-hidden="true">{{ r.icon }}</ChptIcon>
          <span class="flex min-w-0 flex-1 flex-col">
            <span class="break-words font-medium leading-snug">{{ r.label }}</span>
            <span v-if="props.showCode || (activeCategory === null && r.category && props.showCategory)" class="truncate text-xs text-content-tertiary">
              <span v-if="props.showCode" class="font-mono">{{ r.code }}</span>
              <template v-if="activeCategory === null && r.category && props.showCategory">{{ props.showCode ? ' · ' : '' }}{{ r.category }}</template>
            </span>
          </span>
          <kbd v-if="hotkeyFor(i)" class="shrink-0 rounded border border-stroke-default px-1.5 font-mono text-xs text-content-tertiary" aria-hidden="true">{{ hotkeyFor(i) }}</kbd>
          <ChptIcon v-if="isSelected(r.code)" :size="20" :fill="1" color="current" class="shrink-0" aria-hidden="true">check_circle</ChptIcon>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { AS_TYPED, isShortcut, vLive } from '../shared/typing'
import { useLocale } from '../shared/config'
import { useStorage } from '../shared/useStorage'
import { announce as speak } from '../shared/useAnnouncer'
import { isEditableTarget } from '../shared/scanDetector'
import { filterReasons, pushRecentReason, reasonCategories, recentReasons, type ReasonCode, type ReasonTone } from '../shared/reasonCodes'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useSteadyPlace } from '../shared/useSteadyPlace'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptReasonPicker（CHPT 主題） - 原因代碼選擇
 *
 * 停機原因、不良原因、報廢原因、延遲原因：大按鈕點一下就好，代碼統一（之後才能做柏拉圖分析）。
 * - 依 `category` 分頁籤；原因多時顯示搜尋（代碼、名稱、關鍵字，全形半形都可以）
 * - 常用：最近選過的排在最上面（`storage-key` 記在這台電腦，不同用途用不同 key）
 * - `multiple` 可以複選（一件不良品有好幾個原因）
 * - `hotkeys` 數字鍵 1 ~ 9 直接選目前畫面的前 9 個（焦點不在輸入框時）
 * - 色條（`tone`）與圖示幫助辨識，選取狀態也有勾選圖示，不只靠顏色
 */

interface ChptReasonPickerProps {
  /** 原因清單 */
  reasons: ReasonCode[]
  /** 選取的代碼（multiple 時為陣列） */
  modelValue?: string | string[] | null
  /** 複選 */
  multiple?: boolean
  /** 顯示搜尋框；'auto' 原因超過 12 個時顯示 */
  search?: boolean | 'auto'
  /** 常用清單記在 localStorage 的 key；false 不記 */
  storageKey?: string | false
  /** 常用最多幾個；0 不顯示 */
  recentMax?: number
  /** 顯示代碼 */
  showCode?: boolean
  /** 「全部」頁籤時，按鈕上顯示分類 */
  showCategory?: boolean
  /** 數字鍵 1 ~ 9 選取 */
  hotkeys?: boolean
  /** 按鈕大小 */
  size?: 'md' | 'lg'
  /** 按鈕最小寬度（px），決定一列幾個 */
  tileWidth?: number
  /** 再點一次已選的（單選）取消選取 */
  deselectable?: boolean
  /** 區塊名稱（報讀用） */
  label?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptReasonPickerProps>(), {
  modelValue: null,
  multiple: false,
  search: 'auto',
  storageKey: 'chpt-reason-recent',
  recentMax: 6,
  showCode: true,
  showCategory: true,
  hotkeys: false,
  size: 'md',
  tileWidth: 180,
  deselectable: false,
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | string[] | null): void
  /** 點選一個原因（取消選取不會送出） */
  (e: 'select', reason: ReasonCode): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<string | string[] | null>(() => props.modelValue, (v) => emit('update:modelValue', v))

const TONE: Record<ReasonTone, string> = {
  danger: 'bg-danger-solid',
  warning: 'bg-warning-solid',
  info: 'bg-info-solid',
  success: 'bg-success-solid',
  neutral: 'bg-stroke-default',
}

const i18n = useLocale()
const t = computed(() => i18n.value.reasonPicker)
useKeepFocus()

const query = ref('')
const activeCategory = ref<string | null>(null)
const memory = ref<string[]>([])
const stored = props.storageKey ? useStorage<string[]>(props.storageKey, []) : null
const recentCodes = computed(() => (stored ? stored.state.value : memory.value))

const categories = computed(() => reasonCategories(props.reasons))
const showSearch = computed(() => (props.search === 'auto' ? props.reasons.length > 12 : props.search))
const visible = computed(() => filterReasons(props.reasons, query.value, activeCategory.value))
const recentList = computed(() => (props.recentMax > 0 ? recentReasons(props.reasons, recentCodes.value).slice(0, props.recentMax) : []))
// 選了之後上方多一列「最近使用」：下面的原因不要跟著移位，複選時才點得到下一個
const grid = useTemplateRef<HTMLElement>('grid')
useSteadyPlace(() => grid.value, recentList)
const selected = computed<string[]>(() => {
  const v = model.value
  if (Array.isArray(v)) return v
  return v ? [v] : []
})

watch(categories, (list) => {
  if (activeCategory.value !== null && !list.includes(activeCategory.value)) activeCategory.value = null
})

function countIn(cat: string | null): number {
  return cat === null ? props.reasons.length : props.reasons.filter((r) => r.category === cat).length
}

function isSelected(code: string): boolean {
  return selected.value.includes(code)
}

function hotkeyFor(index: number): string | null {
  return props.hotkeys && index < 9 ? String(index + 1) : null
}

function remember(code: string): void {
  const next = pushRecentReason(recentCodes.value, code, Math.max(props.recentMax, 1) * 2)
  if (stored) stored.state.value = next
  else memory.value = next
}

function toggle(reason: ReasonCode): void {
  if (props.disabled || reason.disabled) return
  const on = isSelected(reason.code)
  if (props.multiple) {
    const next = on ? selected.value.filter((c) => c !== reason.code) : [...selected.value, reason.code]
    model.value = next
    speak(on ? t.value.deselected(reason.label) : t.value.selected(reason.label))
  } else if (on) {
    if (!props.deselectable) return
    model.value = null
    speak(t.value.deselected(reason.label))
    return
  } else {
    model.value = reason.code
    speak(t.value.selected(reason.label))
  }
  if (!on) {
    remember(reason.code)
    emit('select', reason)
  }
}

function onKeydown(event: KeyboardEvent): void {
  if (!props.hotkeys || props.disabled || isShortcut(event)) return
  if (!/^[1-9]$/.test(event.key) || isEditableTarget(event.target)) return
  const reason = visible.value[Number(event.key) - 1]
  if (!reason) return
  event.preventDefault()
  toggle(reason)
}

onMounted(() => document.addEventListener('keydown', onKeydown))
onBeforeUnmount(() => document.removeEventListener('keydown', onKeydown))

/** 清除搜尋與分類 */
function resetFilter(): void {
  query.value = ''
  activeCategory.value = null
}

defineExpose({ resetFilter })
</script>
