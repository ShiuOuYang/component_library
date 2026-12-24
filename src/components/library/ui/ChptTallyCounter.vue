<template>
  <div role="group" :aria-label="props.label || t.region" class="chpt-tally flex min-w-0 flex-col gap-3" data-tally>
    <!-- 合計、目標、良率 -->
    <div class="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
      <div class="flex items-baseline gap-2">
        <span class="text-sm text-content-secondary">{{ t.total }}</span>
        <span class="text-3xl font-semibold tabular-nums text-content-primary" data-tally-total>{{ summary.total }}</span>
        <span v-if="props.target" class="text-lg tabular-nums text-content-secondary" data-tally-target>/ {{ props.target }}</span>
      </div>
      <div v-if="summary.yield !== null" class="flex items-baseline gap-1.5 text-sm text-content-secondary" data-tally-yield>
        {{ t.yield }}
        <span class="text-lg font-semibold tabular-nums" :class="yieldClass">{{ yieldText }}</span>
      </div>
    </div>
    <div
      v-if="props.target"
      class="h-2 overflow-hidden rounded-full bg-surface-tertiary"
      role="progressbar"
      :aria-label="t.total"
      aria-valuemin="0"
      :aria-valuemax="props.target"
      :aria-valuenow="Math.min(summary.total, props.target)"
      :aria-valuetext="`${summary.total} / ${props.target}`"
      data-tally-progress
    >
      <div class="h-full rounded-full transition-[width] duration-300" :class="reached ? 'bg-success-solid' : 'bg-accent-solid'" :style="{ width: `${progress}%` }"></div>
    </div>

    <!-- 分類按鈕 -->
    <div class="grid gap-2" :style="gridStyle">
      <button
        v-for="(c, i) in props.categories"
        :key="c.key"
        type="button"
        class="chpt-tally__btn relative flex min-w-0 select-none flex-col items-start justify-between gap-2 rounded-lg border-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-2 disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50"
        :class="[toneClass(c.tone), sizeClass]"
        v-disabled="props.disabled || c.disabled"
        :aria-label="t.button(c.label, countOf(c.key), hotkeyLabel(i))"
        :data-tally-key="c.key"
        @click="add(c.key)"
      >
        <span class="flex w-full min-w-0 items-start justify-between gap-2">
          <span class="truncate font-medium">{{ c.label }}</span>
          <ChptKbd v-if="props.hotkeys && hotkeyList[i]" :hotkey="hotkeyList[i]" aria-hidden="true" class="shrink-0 text-xs opacity-80" />
        </span>
        <span
          :key="bumps[c.key] ?? 0"
          class="font-semibold leading-none tabular-nums"
          :class="[countSize, bumps[c.key] ? 'chpt-tally__count--pop' : '']"
          data-tally-count
        >{{ countOf(c.key) }}</span>
      </button>
    </div>

    <!-- 復原、歸零 -->
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline icon="undo" :disabled="props.disabled || !history.length" data-tally-undo @click="undo">
        {{ lastLabel ? t.undoLast(lastLabel) : t.undo }}
      </ChptButton>
      <template v-if="!confirming">
        <ChptButton size="sm" is-outline icon="restart_alt" :disabled="props.disabled || summary.total === 0" data-tally-reset @click="confirming = true">
          {{ t.reset }}
        </ChptButton>
      </template>
      <span v-else class="inline-flex flex-wrap items-center gap-2" role="group" :aria-label="t.reset" data-tally-confirm>
        <span class="text-sm text-content-primary">{{ t.confirmReset(summary.total) }}</span>
        <ChptButton ref="confirmBtn" size="sm" color="danger" data-tally-reset-confirm @click="reset">{{ t.confirm }}</ChptButton>
        <ChptButton size="sm" is-outline data-tally-reset-cancel @click="confirming = false">{{ t.cancel }}</ChptButton>
      </span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptKbd from './ChptKbd.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { announce as speak } from '../shared/useAnnouncer'
import { useHotkey } from '../shared/useHotkey'
import { useBeep } from '../shared/useBeep'
import { tallyHotkeys, tallySummary, type TallyCategory, type TallyCounts, type TallyTone } from '../shared/tally'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptTallyCounter（CHPT 主題） - 計數器
 *
 * 目檢、抽檢、點數：每看一個就按一下它屬於哪一類（良品、刮傷、凹痕…），隨時看得到合計與良率。
 * - 大按鈕好按（戴手套、觸控螢幕）；數字鍵 1–9 對應分類，眼睛不用離開工件
 * - 按錯了用「復原」或 Ctrl+Z / Backspace 退回上一筆（會顯示退的是哪一類）
 * - tone: 'good' 的分類計入良率；target 顯示進度，達到時送 target 事件並報讀
 * - 歸零要再確認一次；sound 時按一下嗶一聲（不良是另一種聲音，受全站靜音控制）
 * - v-model 是 { [key]: 次數 }，可以存起來、換頁回來接著數
 */

interface ChptTallyCounterProps {
  /** 分類：{ key, label, tone?, hotkey?, disabled? } */
  categories: TallyCategory[]
  /** 各分類次數（v-model） */
  modelValue?: TallyCounts
  /** 目標數量（合計） */
  target?: number
  /** 數字鍵快捷鍵（同一頁有多個計數器時只開一個） */
  hotkeys?: boolean
  /** 按下時的提示音 */
  sound?: boolean
  /** 每列幾個按鈕；不給時依寬度自動排 */
  columns?: number
  size?: 'md' | 'lg'
  /** 可以復原的步數 */
  undoLimit?: number
  label?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptTallyCounterProps>(), {
  modelValue: () => ({}),
  target: undefined,
  hotkeys: true,
  sound: false,
  columns: undefined,
  size: 'lg',
  undoLimit: 50,
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', counts: TallyCounts): void
  /** 某一類 +1 或 -1（復原） */
  (e: 'count', key: string, delta: 1 | -1, counts: TallyCounts): void
  /** 歸零，帶歸零前的次數（可以存檔） */
  (e: 'reset', previous: TallyCounts): void
  /** 合計第一次達到 target */
  (e: 'target', counts: TallyCounts): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.tallyCounter)
useKeepFocus()

const counts = shallowRef<TallyCounts>({ ...props.modelValue })
watch(
  () => props.modelValue,
  (v) => {
    counts.value = { ...v }
  },
)
const history = ref<string[]>([])
const bumps = ref<Record<string, number>>({})
const confirming = ref(false)

const countOf = (key: string): number => {
  const v = counts.value[key]
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}
const labelOf = (key: string): string => props.categories.find((c) => c.key === key)?.label ?? key
const summary = computed(() => tallySummary(counts.value, props.categories))
const hotkeyList = computed(() => tallyHotkeys(props.categories))
const hotkeyLabel = (i: number): string => (props.hotkeys ? hotkeyList.value[i] || '' : '')

const progress = computed(() => (props.target ? Math.min(100, (summary.value.total / props.target) * 100) : 0))
const reached = computed(() => !!props.target && summary.value.total >= props.target)
const yieldText = computed(() => (summary.value.yield === null ? '' : `${(summary.value.yield * 100).toFixed(1)}%`))
const yieldClass = computed(() => {
  const y = summary.value.yield ?? 1
  return y >= 0.98 ? 'text-success-on-subtle' : y >= 0.9 ? 'text-warning-on-subtle' : 'text-danger-on-subtle'
})
const lastLabel = computed(() => {
  const key = history.value[history.value.length - 1]
  return key ? labelOf(key) : ''
})

const gridStyle = computed(() =>
  props.columns
    ? { gridTemplateColumns: `repeat(${props.columns}, minmax(0, 1fr))` }
    : { gridTemplateColumns: `repeat(auto-fill, minmax(${props.size === 'lg' ? '7rem' : '6rem'}, 1fr))` },
)
const sizeClass = computed(() => (props.size === 'lg' ? 'min-h-28 p-3' : 'min-h-20 p-2.5 text-sm'))
const countSize = computed(() => (props.size === 'lg' ? 'text-4xl' : 'text-2xl'))
const TONE: Record<TallyTone, string> = {
  good: 'border-success-subtle-border bg-success-subtle text-success-on-subtle hover:bg-success-subtle-hover',
  bad: 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle hover:bg-danger-subtle-hover',
  warn: 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle hover:bg-warning-subtle-hover',
  neutral: 'border-accent-subtle-border bg-accent-subtle text-accent-on-subtle hover:bg-accent-subtle-hover',
}
const toneClass = (tone: TallyTone | undefined): string => TONE[tone ?? 'neutral']

const beep = useBeep({ muted: () => !props.sound })

function commit(next: TallyCounts, key: string, delta: 1 | -1): void {
  const wasReached = reached.value
  counts.value = next
  emit('update:modelValue', next)
  emit('count', key, delta, next)
  if (props.target && !wasReached && reached.value) {
    emit('target', next)
    beep.play('done')
    speak(t.value.targetReached(props.target), { politeness: 'polite' })
  }
}

function add(key: string): void {
  const cat = props.categories.find((c) => c.key === key)
  if (props.disabled || !cat || cat.disabled) return
  confirming.value = false
  const next = { ...counts.value, [key]: countOf(key) + 1 }
  history.value = [...history.value, key].slice(-Math.max(1, props.undoLimit))
  bumps.value = { ...bumps.value, [key]: (bumps.value[key] ?? 0) + 1 }
  const before = reached.value
  commit(next, key, 1)
  if (before || !reached.value) {
    beep.play(cat.tone === 'bad' || cat.tone === 'warn' ? 'warn' : 'tap')
    speak(t.value.counted(cat.label, next[key], summary.value.total), { politeness: 'polite' })
  }
}

function undo(): void {
  if (props.disabled) return
  const key = history.value[history.value.length - 1]
  if (!key) return
  history.value = history.value.slice(0, -1)
  const next = { ...counts.value, [key]: Math.max(0, countOf(key) - 1) }
  commit(next, key, -1)
  speak(t.value.undone(labelOf(key), next[key]), { politeness: 'polite' })
}

function reset(): void {
  const previous = { ...counts.value }
  const next: TallyCounts = {}
  for (const c of props.categories) next[c.key] = 0
  counts.value = next
  history.value = []
  confirming.value = false
  emit('update:modelValue', next)
  emit('reset', previous)
  speak(t.value.resetDone, { politeness: 'polite' })
}

// 確認歸零時焦點移到「確定歸零」
const confirmBtn = useTemplateRef<{ $el: HTMLElement }>('confirmBtn')
watch(confirming, async (v) => {
  if (!v) return
  await nextTick()
  confirmBtn.value?.$el?.focus?.()
})

useHotkey(
  () => (props.hotkeys ? hotkeyList.value.filter(Boolean) : []),
  (_e, hotkey) => {
    const i = hotkeyList.value.indexOf(hotkey)
    if (i >= 0) add(props.categories[i].key)
  },
  { enabled: () => props.hotkeys && !props.disabled, inInputs: false, description: t.value.hotkeyCount },
)
useHotkey(['mod+z', 'backspace'], undo, {
  enabled: () => props.hotkeys && !props.disabled && history.value.length > 0,
  inInputs: false,
  description: t.value.hotkeyUndo,
})

defineExpose({
  add,
  undo,
  reset,
  counts,
  summary,
})
</script>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .chpt-tally__count--pop {
    animation: chpt-tally-pop 0.18s ease-out;
  }
}
@keyframes chpt-tally-pop {
  from {
    transform: scale(1.18);
  }
}
.chpt-tally__btn {
  touch-action: manipulation;
}
</style>
