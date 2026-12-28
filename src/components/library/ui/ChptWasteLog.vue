<template>
  <div class="flex flex-col gap-3" data-chpt-waste-log :data-selected="current?.code">
    <div class="flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span class="text-base font-semibold text-content-primary">{{ title || t.title }}</span>
      <span class="text-sm text-content-secondary" data-waste-month-total>{{ t.monthTotal(monthKey, fmt(grandTotal), unit) }}</span>
    </div>

    <ul class="grid gap-2" :style="{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 10rem), 1fr))' }" :aria-label="t.categories" data-waste-categories>
      <li v-for="row in totals" :key="row.category.code">
        <button
          type="button"
          class="flex w-full flex-col gap-1 rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-60 aria-disabled:opacity-60"
          :class="current?.code === row.category.code ? 'border-accent bg-accent-subtle' : 'border-stroke-light bg-surface-primary hover:border-accent'"
          v-disabled="disabled"
          :aria-pressed="current?.code === row.category.code"
          :data-waste-category="row.category.code"
          :data-over="row.over || undefined"
          @click="select(row.category.code)"
        >
          <span class="flex items-center gap-1.5">
            <span class="min-w-0 flex-1 break-words font-medium text-content-primary">{{ row.category.name }}</span>
            <ChptIcon v-if="row.category.hazardous" :size="18" color="warning" :title="t.hazardous">warning</ChptIcon>
          </span>
          <span class="break-all font-mono text-xs text-content-tertiary">{{ row.category.code }}</span>
          <span class="text-sm tabular-nums" :class="row.over ? 'font-medium text-danger' : 'text-content-secondary'" :data-waste-total="row.category.code">
            {{ row.category.limit ? t.ofLimit(fmt(row.weight), fmt(row.category.limit), unit) : `${fmt(row.weight)} ${unit}` }}
          </span>
          <span v-if="row.ratio !== null" class="h-1.5 overflow-hidden rounded-full bg-surface-tertiary">
            <span class="block h-full rounded-full" :class="row.over ? 'bg-danger-solid' : row.ratio >= 0.8 ? 'bg-warning-solid' : 'bg-accent-solid'" :style="{ width: `${Math.min(100, row.ratio * 100)}%` }" />
          </span>
        </button>
      </li>
    </ul>

    <div class="flex flex-col gap-3 rounded-lg border p-3" :class="TONE[tone].panel" role="status" data-waste-panel :data-tone="tone">
      <p class="flex items-start gap-2 text-base font-semibold" :class="TONE[tone].text" data-waste-message>
        <ChptIcon :size="24" :color="TONE[tone].icon">{{ tone === 'danger' ? 'error' : tone === 'success' ? 'check_circle' : tone === 'warning' ? 'warning' : 'delete' }}</ChptIcon>
        <span class="min-w-0 flex-1 break-words">{{ flash ? flash.text : prompt }}</span>
      </p>
      <form v-if="current && !disabled" class="flex flex-wrap items-end gap-2" data-waste-form @submit.prevent="submit()">
        <div class="w-40">
          <ChptInputNumber v-model="weightInput" :min="0" :step="0.1" size="sm" :label="t.weight" :unit="unit" data-waste-weight />
        </div>
        <ChptButton v-if="reading !== null && reading !== undefined" size="sm" is-outline color="secondary" icon="scale" data-waste-use-reading @click="weightInput = reading">{{ t.useReading(fmt(reading), unit) }}</ChptButton>
        <div v-if="sources.length" class="w-40">
          <ChptSelect :model-value="sourceNow" :options="sources" size="sm" :label="t.source" :placeholder="t.source" data-waste-source @update:model-value="(v) => (sourceNow = String(v ?? ''))" />
        </div>
        <div v-if="current.hazardous" class="w-52">
          <ChptInput v-model="manifestInput" code size="sm" full-width :label="t.manifest" :placeholder="t.manifestHint" data-waste-manifest />
        </div>
        <div class="flex gap-2">
          <ChptButton type="submit" size="sm" color="primary" icon="check" :disabled="!weightInput" data-waste-submit>{{ t.submit }}</ChptButton>
          <ChptButton size="sm" is-outline color="secondary" icon="close" data-waste-cancel @click="cancel()">{{ t.cancel }}</ChptButton>
        </div>
      </form>
    </div>

    <section v-if="recent.length" class="rounded-lg border border-stroke-light bg-surface-primary" :aria-label="t.recent" data-waste-recent>
      <h4 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ t.recent }}</h4>
      <ul class="divide-y divide-stroke-light text-sm">
        <li v-for="e in recent" :key="e.id" class="flex flex-wrap items-center gap-x-3 gap-y-0.5 px-3 py-1.5" :data-waste-entry="e.id">
          <span class="font-mono text-xs tabular-nums text-content-tertiary">{{ stamp(e.at) }}</span>
          <span class="min-w-[6rem] flex-1 break-words text-content-primary">{{ nameOf(e.category) }}<template v-if="e.source"> · {{ e.source }}</template></span>
          <span v-if="e.manifest" class="break-all font-mono text-xs text-content-secondary">{{ e.manifest }}</span>
          <span class="whitespace-nowrap font-medium tabular-nums text-content-primary">{{ fmt(e.weight) }} {{ unit }}</span>
          <ChptButton v-if="!disabled" size="xs" is-outline color="secondary" icon="close" :aria-label="t.removeLabel(nameOf(e.category), fmt(e.weight))" :data-waste-remove="e.id" @click="remove(e.id)" />
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptWasteLog - 廢棄物登錄
 *
 * 點選或掃描分類後秤重登錄（可帶入秤的讀值）；有害廢棄物必須填清運聯單編號，
 * 擋下格式不對或重複的聯單；依月份統計每一類的重量並與每月上限比較，第一次超過上限時送出 over-limit。
 */
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptInputNumber from './ChptInputNumber.vue'
import ChptSelect from './ChptSelect.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { announce as speak } from '../shared/useAnnouncer'
import {
  checkWasteEntry,
  DEFAULT_MANIFEST_PATTERN,
  findWasteCategory,
  wasteGrandTotal,
  wasteMonth,
  wasteTotals,
  type WasteCategory,
  type WasteEntry,
  type WasteRejectKind,
  type WasteTotal,
} from '../shared/wasteLog'
import { useHeldItem } from '../shared/useHeldItem'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

const props = withDefaults(
  defineProps<{
    /** 登錄紀錄（v-model） */
    modelValue: WasteEntry[]
    /** 廢棄物分類 */
    categories: WasteCategory[]
    /** 重量單位 */
    unit?: string
    /** 秤的即時讀值；有值時顯示帶入按鈕 */
    reading?: number | null
    /** 產出單位選項 */
    sources?: string[]
    /** 目前的產出單位（v-model:source） */
    source?: string
    /** 聯單編號格式 */
    manifestPattern?: RegExp
    /** 統計的月份 YYYY-MM；預設本月 */
    month?: string
    /** 登錄人 */
    operator?: string
    /** 最近紀錄顯示幾筆 */
    recentCount?: number
    title?: string
    listen?: boolean
    sound?: boolean
    disabled?: boolean
  }>(),
  {
    unit: 'kg',
    reading: null,
    sources: () => [],
    source: '',
    manifestPattern: () => DEFAULT_MANIFEST_PATTERN,
    month: '',
    operator: '',
    recentCount: 5,
    title: '',
    listen: true,
    sound: true,
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', entries: WasteEntry[]): void
  (e: 'update:source', source: string): void
  /** 登錄一筆 */
  (e: 'add', entry: WasteEntry): void
  /** 刪除一筆 */
  (e: 'remove', entry: WasteEntry): void
  /** 被擋下 */
  (e: 'reject', kind: WasteRejectKind, detail: string): void
  /** 這一筆讓該分類本月第一次超過上限 */
  (e: 'over-limit', total: WasteTotal): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.wasteLog)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })

/** 來源；沒綁 v-model:source 時自己記著 */
const sourceNow = useOwnValue<string>(() => props.source, (v) => emit('update:source', v), 'source')
const list = shallowRef<WasteEntry[]>(props.modelValue)
watch(
  () => props.modelValue,
  (v) => (list.value = v),
)
function commit(next: WasteEntry[]): void {
  list.value = next
  emit('update:modelValue', next)
}

const pad = (n: number) => String(n).padStart(2, '0')
const fmt = (n: number) => String(Math.round(n * 1000) / 1000)
const stamp = (at: number) => {
  const d = new Date(at)
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}
const nameOf = (code: string) => findWasteCategory(props.categories, code)?.name ?? code

const monthKey = computed(() => props.month || wasteMonth(Date.now()))
const totals = computed(() => wasteTotals(props.categories, list.value, monthKey.value))
const grandTotal = computed(() => wasteGrandTotal(list.value, monthKey.value))
const recent = computed(() => list.value.slice(-props.recentCount).reverse())

const TONE = {
  danger: { panel: 'border-danger bg-danger-subtle', text: 'text-danger-on-subtle', icon: 'danger' },
  success: { panel: 'border-success bg-success-subtle', text: 'text-success-on-subtle', icon: 'success' },
  warning: { panel: 'border-warning bg-warning-subtle', text: 'text-warning-on-subtle', icon: 'warning' },
  info: { panel: 'border-info bg-info-subtle', text: 'text-info-on-subtle', icon: 'info' },
  neutral: { panel: 'border-stroke-light bg-surface-secondary', text: 'text-content-secondary', icon: 'content-tertiary' },
} as const

const current = useHeldItem(() => props.categories, (c) => c.code)
const weightInput = ref<number | null>(null)
const manifestInput = ref('')

const flash = shallowRef<{ tone: 'danger' | 'success' | 'warning'; text: string } | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null
function show(text: string, tone: 'danger' | 'success' | 'warning'): void {
  flash.value = { text, tone }
  speak(text, tone === 'success' ? undefined : { politeness: 'assertive' })
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 5000)
}
const tone = computed<keyof typeof TONE>(() => {
  if (flash.value) return flash.value.tone
  return current.value ? 'info' : 'neutral'
})
const prompt = computed(() => {
  const c = current.value
  if (!c) return t.value.pick
  return c.hazardous ? t.value.enterHazardous(c.name) : t.value.enterWeight(c.name)
})

function reject(kind: WasteRejectKind, detail: string): null {
  beep.play('ng')
  const text =
    kind === 'noCategory' ? t.value.unknown(detail)
    : kind === 'noWeight' ? t.value.noWeight
    : kind === 'needManifest' ? t.value.needManifest
    : kind === 'badManifest' ? t.value.badManifest(detail)
    : t.value.duplicateManifest(detail)
  show(text, 'danger')
  emit('reject', kind, detail)
  return null
}

/** 選分類 */
function select(code: string): WasteCategory | null {
  if (props.disabled) return null
  const c = findWasteCategory(props.categories, code)
  if (!c) return reject('noCategory', code)
  if (current.value?.code !== c.code) {
    weightInput.value = null
    manifestInput.value = ''
  }
  current.value = c
  flash.value = null
  speak(prompt.value)
  return c
}

/** 掃描：分類代碼選分類；選了有害廢棄物時其他條碼當作聯單編號 */
function scan(raw: string): void {
  const code = raw.trim()
  if (!code || props.disabled) return
  if (findWasteCategory(props.categories, code)) {
    select(code)
    beep.play('ok')
    return
  }
  if (current.value?.hazardous) {
    manifestInput.value = code
    beep.play('ok')
    return
  }
  reject('noCategory', code)
}

let seq = 0
/** 登錄目前輸入的這一筆 */
function submit(): WasteEntry | null {
  if (props.disabled) return null
  const c = current.value
  const manifest = manifestInput.value.trim()
  const kind = checkWasteEntry(c, weightInput.value, manifest, list.value, props.manifestPattern)
  if (kind) return reject(kind, kind === 'noCategory' ? '' : manifest)
  const cat = c as WasteCategory
  const before = totals.value.find((r) => r.category.code === cat.code)
  const at = Date.now()
  seq += 1
  const entry: WasteEntry = {
    id: `W${at}-${seq}`,
    category: cat.code,
    weight: weightInput.value as number,
    ...(cat.hazardous ? { manifest } : {}),
    ...(sourceNow.value ? { source: sourceNow.value } : {}),
    at,
    ...(props.operator ? { by: props.operator } : {}),
  }
  commit([...list.value, entry])
  emit('add', entry)
  current.value = null
  weightInput.value = null
  manifestInput.value = ''
  const after = totals.value.find((r) => r.category.code === cat.code)
  if (after && after.over && wasteMonth(at) === monthKey.value && !before?.over) {
    beep.play('ng')
    show(t.value.overLimit(cat.name, fmt(after.weight), fmt(cat.limit ?? 0), props.unit), 'warning')
    emit('over-limit', after)
  } else {
    beep.play('ok')
    show(t.value.added(cat.name, fmt(entry.weight), props.unit), 'success')
  }
  return entry
}

/** 取消目前的輸入 */
function cancel(): void {
  current.value = null
  weightInput.value = null
  manifestInput.value = ''
  flash.value = null
}

/** 刪除一筆 */
function remove(id: string): WasteEntry | null {
  if (props.disabled) return null
  const entry = list.value.find((e) => e.id === id)
  if (!entry) return null
  commit(list.value.filter((e) => e !== entry))
  emit('remove', entry)
  show(t.value.removed(nameOf(entry.category), fmt(entry.weight), props.unit), 'success')
  return entry
}

useScanListener({
  onScan: (code) => scan(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
})

defineExpose({ select, scan, submit, cancel, remove, totals })
</script>
