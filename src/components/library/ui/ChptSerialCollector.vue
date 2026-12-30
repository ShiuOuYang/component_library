<template>
  <section
    class="chpt-serial-collector flex min-w-0 flex-col gap-3 rounded-lg border border-stroke-light bg-surface-primary p-4"
    :aria-label="props.label || t.region"
    :data-state="state"
    data-chpt-serial-collector
  >
    <!-- 標題與數量 -->
    <div class="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1">
      <p v-if="props.label" class="min-w-0 break-words font-semibold text-content-primary">{{ props.label }}</p>
      <p class="ml-auto shrink-0 text-sm tabular-nums text-content-secondary" data-serial-count>
        {{ props.target ? t.progress(list.length, props.target) : t.count(list.length) }}
      </p>
      <div
        v-if="props.target"
        class="h-2 w-full overflow-hidden rounded-full bg-surface-tertiary"
        role="progressbar"
        :aria-label="props.label || t.region"
        aria-valuemin="0"
        :aria-valuemax="props.target"
        :aria-valuenow="list.length"
        :aria-valuetext="t.progress(list.length, props.target)"
      >
        <div
          class="h-full rounded-full transition-[width] duration-300"
          :class="full ? 'bg-success-solid' : 'bg-accent-solid'"
          :style="{ width: `${Math.min(100, (list.length / props.target) * 100)}%` }"
        ></div>
      </div>
    </div>

    <!-- 狀態列 -->
    <div class="flex min-w-0 items-center gap-3 rounded-md border px-3 py-3" :class="BANNER[state]" data-serial-banner>
      <ChptIcon :size="30" :fill="1" color="current" class="shrink-0" aria-hidden="true">{{ ICON[state] }}</ChptIcon>
      <div class="min-w-0 flex-1">
        <p class="break-words text-base font-bold" data-serial-message>{{ bannerText }}</p>
        <p v-if="last && state !== 'idle'" class="break-all font-mono text-sm" data-serial-last>{{ last.code }}</p>
      </div>
      <ChptSpinner :loading="busy" :size="22" class="shrink-0" />
    </div>

    <form v-if="props.manual && !full" class="flex min-w-0 flex-wrap items-end gap-2" data-serial-form @submit.prevent="submitManual">
      <ChptInput
        ref="manualInput"
        v-model="manualCode"
        class="min-w-0 flex-1 basis-40"
        size="sm"
        :label="t.manualLabel"
        :placeholder="props.placeholder || t.manualPlaceholder"
        :disabled="props.disabled || busy"
        code
        :input-attrs="{ autocapitalize: props.uppercase ? 'characters' : 'none', 'data-serial-input': '' }"
      />
      <ChptButton type="submit" size="sm" icon="add" :disabled="props.disabled || busy || !manualCode.trim()" data-serial-submit>{{ t.add }}</ChptButton>
    </form>

    <!-- 已收集 -->
    <div v-if="list.length" class="flex min-w-0 flex-col gap-2">
      <ol
        ref="listEl"
        class="grid max-h-80 gap-1.5 overflow-y-auto"
        :style="{ gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${props.itemWidth}px), 1fr))` }"
        :aria-label="t.listLabel(list.length)"
        data-serial-list
      >
        <template v-for="{ key, gap, row, index: at } in shown.items" :key="key">
          <li v-if="gap" v-bind="gap"></li>
          <li
            v-else
            class="flex min-w-0 items-center gap-2 rounded-md border px-2 py-1.5 transition-colors"
            :class="flash === row.code ? 'border-danger bg-danger-subtle text-danger-on-subtle' : row.index === list.length - 1 && state === 'ok' ? 'border-success-subtle-border bg-success-subtle text-success-on-subtle' : 'border-stroke-light bg-surface-secondary text-content-primary'"
            :data-serial-item="row.code"
            :data-window-row="shown.long ? at : undefined"
            :aria-setsize="shown.long ? rows.length : undefined"
            :aria-posinset="shown.long ? at + 1 : undefined"
          >
            <span class="w-7 shrink-0 text-right text-xs tabular-nums text-content-tertiary">{{ row.index + 1 }}</span>
            <span class="min-w-0 flex-1 break-all font-mono text-sm">{{ row.code }}</span>
            <button
              v-if="props.removable"
              type="button"
              class="inline-flex size-7 shrink-0 items-center justify-center rounded text-content-tertiary hover:bg-surface-tertiary hover:text-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:opacity-50 aria-disabled:opacity-50"
              :aria-label="t.remove(row.code)"
              v-disabled="props.disabled"
              data-serial-remove
              @click="remove(row.index)"
            >
              <ChptIcon :size="18" color="current" aria-hidden="true">close</ChptIcon>
            </button>
          </li>
        </template>
      </ol>

      <div v-if="props.toolbar" class="flex flex-wrap items-center justify-end gap-2" data-serial-toolbar>
        <ChptButton size="sm" is-outline icon="content_copy" :disabled="!list.length" data-serial-copy @click="copyAll">
          {{ copied ? t.copied : t.copy }}
        </ChptButton>
        <ChptButton size="sm" is-outline icon="download" :disabled="!list.length" data-serial-export @click="exportCsv">{{ t.export }}</ChptButton>
        <ChptButton
          size="sm"
          :is-outline="!clearArmed"
          color="danger"
          icon="delete_sweep"
          :disabled="props.disabled || !list.length"
          data-serial-clear
          @click="pressClear"
        >
          {{ clearArmed ? t.clearConfirm : t.clear }}
        </ChptButton>
      </div>
    </div>
    <p v-else class="rounded-md border border-dashed border-stroke-default px-3 py-5 text-center text-sm text-content-tertiary" data-serial-empty>{{ t.empty }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptInput from './ChptInput.vue'
import ChptSpinner from './ChptSpinner.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep } from '../shared/useBeep'
import { useScanListener } from '../shared/useScanListener'
import { useClipboard } from '../shared/useClipboard'
import { downloadBlob } from '../shared/download'
import { announce as speak } from '../shared/useAnnouncer'
import { checkSerial, normalizeSerial, serialsToCsv, serialsToText, type SerialRejectReason } from '../shared/serials'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'
import { useRowWindow } from '../shared/useRowWindow'

/**
 * ChptSerialCollector（CHPT 主題） - 序號收集
 *
 * 裝箱、出貨、維修入庫時逐一掃描每台的序號：
 * - 整頁監聽掃描槍（`listen`），也可以手動輸入（`manual`）
 * - 檢查：格式（`pattern`）、這一批重複、自訂規則（`validate`）、後端是否已用過（`exists`，可非同步）
 * - 重複時標出原本那一筆並捲過去；錯誤時大字提示、assertive 報讀
 * - `target` 數量：達到後不再收並送出 `complete`
 * - 每筆可刪除；複製（每行一個）、匯出 CSV（Excel 不會吃掉 0 開頭）、清空（要按兩下）
 * - `v-model` 為序號陣列（依掃描順序），可存起來中斷後接續
 */

interface ChptSerialCollectorProps {
  /** 已收集的序號（依掃描順序） */
  modelValue?: string[]
  /** 目標數量；達到後不再收 */
  target?: number | null
  /** 格式（整串要符合，整理後比對） */
  pattern?: RegExp | null
  /** 自訂規則：回傳 true 通過，字串為錯誤訊息 */
  validate?: ((code: string, list: readonly string[]) => true | string) | null
  /** 後端檢查是否已用過（例如裝進別箱）；回傳 true 表示已存在 */
  exists?: ((code: string) => boolean | Promise<boolean>) | null
  /** 轉大寫 */
  uppercase?: boolean
  /** 整頁監聽掃描槍 */
  listen?: boolean
  /** 顯示手動輸入 */
  manual?: boolean
  /** 每筆可刪除 */
  removable?: boolean
  /** 顯示複製、匯出、清空 */
  toolbar?: boolean
  /** 最新的排在最前面 */
  newestFirst?: boolean
  /** 匯出檔名（不含副檔名） */
  filename?: string
  /** 匯出時每列多加的欄位（例如箱號、工單） */
  exportExtra?: Record<string, string>
  /** 提示音 */
  sound?: boolean
  /** 標題 */
  label?: string
  placeholder?: string
  /** 每筆最小寬度（px） */
  itemWidth?: number
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptSerialCollectorProps>(), {
  modelValue: () => [],
  target: null,
  pattern: null,
  validate: null,
  exists: null,
  uppercase: true,
  listen: true,
  manual: true,
  removable: true,
  toolbar: true,
  newestFirst: true,
  filename: 'serials',
  exportExtra: undefined,
  sound: true,
  label: '',
  placeholder: '',
  itemWidth: 200,
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', list: string[]): void
  /** 加入一筆 */
  (e: 'add', code: string): void
  /** 刪除一筆 */
  (e: 'remove', code: string, index: number): void
  /** 被擋下 */
  (e: 'reject', code: string, reason: SerialRejectReason, message?: string): void
  /** 達到目標數量 */
  (e: 'complete', list: string[]): void
  /** 清空 */
  (e: 'clear'): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<string[]>(() => props.modelValue, (v) => emit('update:modelValue', v))

const i18n = useLocale()
const t = computed(() => i18n.value.serialCollector)
useKeepFocus()
const beep = useBeep({ muted: () => !props.sound })
const clipboard = useClipboard()

type State = 'idle' | 'ok' | 'error' | 'full'
const BANNER: Record<State, string> = {
  idle: 'border-stroke-light bg-surface-secondary text-content-primary',
  ok: 'border-success-subtle-border bg-success-subtle text-success-on-subtle',
  error: 'border-danger-subtle-border bg-danger-subtle text-danger-on-subtle',
  full: 'border-success-subtle-border bg-success-subtle text-success-on-subtle',
}
const ICON: Record<State, string> = { idle: 'barcode_scanner', ok: 'check_circle', error: 'block', full: 'task_alt' }

const list = computed(() => model.value)
const full = computed(() => props.target != null && props.target > 0 && list.value.length >= props.target)
const rows = computed(() => {
  const r = list.value.map((code, index) => ({ code, index }))
  return props.newestFirst ? r.reverse() : r
})

const last = ref<{ code: string; ok: boolean; message: string } | null>(null)
const busy = ref(false)
const flash = ref<string | null>(null)
let flashTimer: ReturnType<typeof setTimeout> | null = null

const state = computed<State>(() => {
  if (last.value && !last.value.ok) return 'error'
  if (full.value) return 'full'
  return last.value ? 'ok' : 'idle'
})
const bannerText = computed(() => {
  if (state.value === 'error') return last.value!.message
  if (state.value === 'full') return t.value.full
  if (state.value === 'ok') return t.value.added(list.value.length)
  return t.value.prompt
})

const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({
  rows: () => rows.value,
  keyOf: (row) => row.code,
  box: () => listEl.value,
  estimate: () => 42,
  // 重複的那一筆要捲得過去
  keep: () => [rows.value.findIndex((row) => row.code === flash.value)],
})

function reasonText(reason: SerialRejectReason, code: string, message?: string): string {
  if (reason === 'invalid' && message) return message
  return t.value.reasons[reason](code)
}

function reject(code: string, reason: SerialRejectReason, message?: string): false {
  const text = reasonText(reason, code, message)
  last.value = { code, ok: false, message: text }
  emit('reject', code, reason, message)
  beep.play('ng')
  speak(text, { politeness: 'assertive' })
  return false
}

/** 加入一筆（掃描、手動、或程式呼叫）；成功回傳 true */
async function add(raw: string): Promise<boolean> {
  if (props.disabled || busy.value) return false
  const code = normalizeSerial(raw, { uppercase: props.uppercase })
  if (!code) return false
  if (full.value) return reject(code, 'full')
  const check = checkSerial(code, list.value, { pattern: props.pattern, validate: props.validate })
  if (!check.ok) {
    if (check.reason === 'duplicate') highlight(code)
    return reject(code, check.reason!, check.message)
  }
  if (props.exists) {
    busy.value = true
    let used = false
    try {
      used = await props.exists(code)
    } catch {
      used = false
    } finally {
      busy.value = false
    }
    if (used) return reject(code, 'exists')
    // 等待期間清單可能變了（另一筆先進來）
    if (list.value.includes(code)) return reject(code, 'duplicate')
    if (full.value) return reject(code, 'full')
  }
  const next = [...list.value, code]
  last.value = { code, ok: true, message: '' }
  model.value = next
  emit('add', code)
  const done = props.target != null && props.target > 0 && next.length >= props.target
  if (done) {
    beep.play('done')
    speak(t.value.completeAnnounce(next.length))
    emit('complete', next)
  } else {
    beep.play('ok')
    speak(props.target ? t.value.progress(next.length, props.target) : t.value.added(next.length))
  }
  return true
}

function highlight(code: string): void {
  flash.value = code
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => (flash.value = null), 2000)
  void nextTick(() => {
    const row = [...(listEl.value?.children ?? [])].find((el) => el.getAttribute('data-serial-item') === code)
    row?.scrollIntoView?.({ block: 'nearest' })
  })
}

/** 刪除一筆（依清單位置） */
function remove(index: number): void {
  const code = list.value[index]
  if (code === undefined) return
  const next = list.value.filter((_, i) => i !== index)
  model.value = next
  emit('remove', code, index)
  if (last.value?.code === code) last.value = null
  speak(t.value.removed(code))
}

// ---- 清空（按兩下）
const clearArmed = ref(false)
let clearTimer: ReturnType<typeof setTimeout> | null = null
function pressClear(): void {
  if (!clearArmed.value) {
    clearArmed.value = true
    if (clearTimer) clearTimeout(clearTimer)
    clearTimer = setTimeout(() => (clearArmed.value = false), 3000)
    return
  }
  clear()
}

/** 清空 */
function clear(): void {
  clearArmed.value = false
  if (clearTimer) clearTimeout(clearTimer)
  last.value = null
  model.value = []
  emit('clear')
  speak(t.value.cleared)
}

// ---- 複製 / 匯出
const copied = clipboard.copied
async function copyAll(): Promise<void> {
  if (await clipboard.copy(serialsToText(list.value))) speak(t.value.copied)
}
function exportCsv(): void {
  const csv = serialsToCsv(list.value, { header: [t.value.no, t.value.serial], extra: props.exportExtra })
  downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `${props.filename}.csv`)
}

// ---- 輸入
const manualCode = ref('')
const manualInput = useTemplateRef<InstanceType<typeof ChptInput>>('manualInput')
async function submitManual(): Promise<void> {
  const ok = await add(manualCode.value)
  if (ok) manualCode.value = ''
}

useScanListener({
  onScan: (code) => void add(code),
  enabled: () => props.listen && !props.disabled,
})

onBeforeUnmount(() => {
  if (flashTimer) clearTimeout(flashTimer)
  if (clearTimer) clearTimeout(clearTimer)
})

defineExpose({ add, remove, clear, focus: () => manualInput.value?.focus?.() })
</script>
