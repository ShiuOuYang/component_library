<template>
  <span ref="root" class="inline-block sr-only-parent" data-export-menu>
    <ChptPopover v-model:open="open" :placement="props.placement" :title="t.title" width="17.5rem" :disabled="props.disabled">
      <ChptButton
        type="button"
        :size="props.size"
        :icon="busy ? 'hourglass_top' : 'download'"
        is-outline
        :disabled="props.disabled"
        :aria-busy="busy || undefined"
        data-export-trigger
      >
        {{ busy ? t.exporting : props.label || t.button }}
      </ChptButton>

      <template #content>
        <form class="space-y-3" data-export-form @submit.prevent="run()">
          <fieldset v-if="formatOptions.length > 1" v-disabled="busy" class="min-w-0">
            <legend class="mb-1 text-xs font-medium text-content-tertiary">{{ t.format }}</legend>
            <div class="flex flex-wrap gap-x-4 gap-y-1">
              <label v-for="f in formatOptions" :key="f.value" class="inline-flex cursor-pointer items-center gap-1.5 text-sm text-content-primary">
                <input v-model="format" type="radio" :name="`${id}-format`" :value="f.value" class="accent-[rgb(var(--t-accent-solid))]" data-export-format />
                <ChptIcon v-if="f.icon" :size="16" color="current" class="text-content-tertiary" aria-hidden="true">{{ f.icon }}</ChptIcon>
                {{ f.label }}
              </label>
            </div>
          </fieldset>

          <fieldset v-if="scopeOptions.length > 1" v-disabled="busy" class="min-w-0">
            <legend class="mb-1 text-xs font-medium text-content-tertiary">{{ t.scope }}</legend>
            <div class="flex flex-col gap-1">
              <label
                v-for="s in scopeOptions"
                :key="s.value"
                class="inline-flex items-center gap-1.5 text-sm"
                :class="s.disabled ? 'cursor-not-allowed text-content-disabled' : 'cursor-pointer text-content-primary'"
              >
                <input v-model="scope" type="radio" :name="`${id}-scope`" :value="s.value" v-disabled="s.disabled" class="accent-[rgb(var(--t-accent-solid))]" data-export-scope />
                {{ s.label }}
              </label>
            </div>
          </fieldset>

          <div v-if="busy" class="space-y-1" data-export-progress>
            <ChptProgress v-if="percent !== null" :model-value="percent" :stroke-width="6" :aria-label="t.progress" />
            <p class="text-xs tabular-nums text-content-secondary">{{ progressText }}</p>
          </div>
          <p v-if="errorText" role="alert" class="text-xs text-danger" data-export-error>{{ errorText }}</p>

          <div class="flex justify-end gap-2">
            <ChptButton v-if="busy" type="button" size="sm" is-outline data-export-cancel @click="cancel">{{ t.cancel }}</ChptButton>
            <ChptButton v-else type="submit" size="sm" color="primary" :disabled="!canExport" data-export-submit>{{ t.submit }}</ChptButton>
          </div>
        </form>
      </template>
    </ChptPopover>
    <span class="sr-only" aria-live="polite" data-export-live>{{ live }}</span>
  </span>
</template>

<script setup lang="ts" generic="T">
/**
 * ChptExportMenu — 匯出選單
 *
 * 表格 / 清單上方的「匯出 ▾」：選格式（Excel / CSV / 自訂，例如列印）與範圍（目前頁 / 全部 / 已選取）後匯出。
 * - 全部資料可以給 `allRows`（前端已有全部資料），或 `fetchAll`（向後端分批抓，回報進度、可取消）
 * - 匯出中按鈕顯示「匯出中…」，面板裡有進度條與「取消」；完成後關閉面板並報讀「已匯出 N 筆」
 * - 檔名預設加上時間（export-20261206-1430.xlsx），`filename` 可給函式依格式 / 範圍決定
 * - 寫檔邏輯在 shared/exportData（exportCsv / exportXlsx），也可以單獨使用
 */
import { computed, nextTick, ref, useId, watch } from 'vue'
import ChptPopover from './ChptPopover.vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import ChptProgress from './ChptProgress.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { exportCsv, type ExportColumn, type ExportFetchContext, type ExportFormatOption, type ExportScope } from '../shared/exportData'
import { exportXlsx } from '../shared/exportXlsx'
import { useKeepFocus } from '../shared/useKeepFocus'

export interface ChptExportMenuProps<T> {
  /** 欄位：順序、標題、自訂輸出值 */
  columns: ExportColumn<T>[]
  /** 目前頁的資料 */
  rows?: T[]
  /** 已選取的資料；給了才有「已選取」選項 */
  selected?: T[]
  /** 全部資料（前端已有）；給了才有「全部資料」選項 */
  allRows?: T[]
  /** 向後端取得全部資料；給了才有「全部資料」選項（優先於 allRows） */
  fetchAll?: (context: ExportFetchContext) => Promise<T[]>
  /** 全部資料的筆數（顯示在選項上） */
  total?: number
  /** 格式：'xlsx' | 'csv' 或自訂格式 */
  formats?: Array<'xlsx' | 'csv' | ExportFormatOption>
  /** 檔名（不含副檔名），或依格式 / 範圍回傳檔名的函式 */
  filename?: string | ((context: { format: string; scope: ExportScope }) => string)
  /** 檔名後面加上時間（-YYYYMMDD-HHmm） */
  timestamp?: boolean
  /** Excel 工作表名稱 */
  sheetName?: string
  /** 按鈕文字；預設「匯出」 */
  label?: string
  size?: 'xs' | 'sm' | 'md'
  placement?: 'bottom-start' | 'bottom-end'
  disabled?: boolean
}

defineOptions({ name: 'ChptExportMenu' })

const props = withDefaults(defineProps<ChptExportMenuProps<T>>(), {
  rows: () => [],
  selected: undefined,
  allRows: undefined,
  fetchAll: undefined,
  total: undefined,
  formats: () => ['xlsx', 'csv'],
  filename: 'export',
  timestamp: true,
  sheetName: 'Sheet1',
  label: '',
  size: 'sm',
  placement: 'bottom-end',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'exported', payload: { format: string; scope: ExportScope; count: number }): void
  (e: 'error', error: unknown): void
  (e: 'cancel'): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.exportMenu)
useKeepFocus()
const id = `chpt-export-${useId()}`

const open = ref(false)
const root = ref<HTMLElement | null>(null)

// ---- 格式 ----
const formatOptions = computed<ExportFormatOption[]>(() =>
  props.formats.map((f) => {
    if (typeof f !== 'string') return f
    return f === 'csv'
      ? { value: 'csv', label: t.value.csv, icon: 'description', run: (rows, ctx) => exportCsv(rows as never[], ctx.columns, ctx.filename) }
      : { value: 'xlsx', label: t.value.xlsx, icon: 'table_view', run: (rows, ctx) => exportXlsx(rows as never[], ctx.columns, ctx.filename, { sheetName: props.sheetName }) }
  }),
)
const format = ref('')

// ---- 範圍 ----
const hasAll = computed(() => !!props.fetchAll || !!props.allRows)
const allCount = computed(() => props.total ?? props.allRows?.length)
const scopeOptions = computed(() => {
  const list: { value: ExportScope; label: string; disabled: boolean }[] = [
    { value: 'page', label: t.value.page(props.rows.length), disabled: !props.rows.length },
  ]
  if (hasAll.value) list.push({ value: 'all', label: t.value.all(allCount.value), disabled: allCount.value === 0 })
  if (props.selected) list.push({ value: 'selected', label: t.value.selected(props.selected.length), disabled: !props.selected.length })
  return list
})
const scope = ref<ExportScope>('page')

/** 每次打開時選好預設值：有選取就匯出選取的，否則目前頁（目前頁沒資料就全部） */
function resetChoices(): void {
  if (!formatOptions.value.some((f) => f.value === format.value)) format.value = formatOptions.value[0]?.value ?? ''
  const enabled = scopeOptions.value.filter((s) => !s.disabled)
  const preferred = props.selected?.length ? 'selected' : props.rows.length ? 'page' : 'all'
  scope.value = enabled.find((s) => s.value === preferred)?.value ?? enabled[0]?.value ?? 'page'
}
watch(open, (v) => {
  if (v && !busy.value) {
    errorText.value = ''
    resetChoices()
  }
})
resetChoices()

const canExport = computed(() => !!format.value && scopeOptions.value.some((s) => s.value === scope.value && !s.disabled))

// ---- 執行 ----
const busy = ref(false)
const phase = ref<'loading' | 'writing'>('loading')
const loaded = ref(0)
const loadTotal = ref<number | undefined>(undefined)
const errorText = ref('')
let controller: AbortController | null = null

const percent = computed(() => {
  if (phase.value === 'writing') return 100
  return loadTotal.value ? Math.min(100, Math.round((loaded.value / loadTotal.value) * 100)) : null
})
const progressText = computed(() => (phase.value === 'writing' ? t.value.preparing : t.value.loaded(loaded.value, loadTotal.value)))

const live = ref('')
function announce(text: string): void {
  // 先清空再設定：同一句話連續出現時也會重新報讀
  live.value = ''
  void nextTick(() => {
    live.value = text
  })
}

function pad(n: number): string {
  return String(n).padStart(2, '0')
}
function buildFilename(fmt: string, sc: ExportScope): string {
  const base = typeof props.filename === 'function' ? props.filename({ format: fmt, scope: sc }) : props.filename
  if (!props.timestamp) return base
  const d = new Date()
  return `${base}-${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
}

function isAbort(e: unknown): boolean {
  return !!e && typeof e === 'object' && (e as { name?: string }).name === 'AbortError'
}

async function run(fmt: string = format.value, sc: ExportScope = scope.value): Promise<boolean> {
  if (busy.value) return false
  const option = formatOptions.value.find((f) => f.value === fmt)
  if (!option) return false
  const ctrl = new AbortController()
  controller = ctrl
  busy.value = true
  phase.value = 'loading'
  loaded.value = 0
  loadTotal.value = sc === 'all' ? props.total : undefined
  errorText.value = ''
  // 「匯出」鈕換成「取消」鈕：焦點跟過去，不要掉到 <body>
  keepFocus('[data-export-cancel]')
  try {
    let rows: T[]
    if (sc === 'selected') rows = props.selected ?? []
    else if (sc === 'all') {
      rows = props.fetchAll
        ? await props.fetchAll({
            signal: ctrl.signal,
            onProgress: (n, total) => {
              if (ctrl.signal.aborted) return
              loaded.value = n
              if (total !== undefined) loadTotal.value = total
            },
          })
        : (props.allRows ?? [])
    } else rows = props.rows
    if (ctrl.signal.aborted) return false
    if (!rows.length) {
      errorText.value = t.value.empty
      return false
    }
    loaded.value = rows.length
    phase.value = 'writing'
    await option.run(rows, { columns: props.columns as ExportColumn<never>[], filename: buildFilename(fmt, sc), scope: sc, signal: ctrl.signal })
    if (ctrl.signal.aborted) return false
    announce(t.value.done(rows.length))
    emit('exported', { format: fmt, scope: sc, count: rows.length })
    if (open.value) closeAndRefocus()
    return true
  } catch (e) {
    if (ctrl.signal.aborted || isAbort(e)) return false
    const msg = e instanceof Error && e.message ? t.value.failedWith(e.message) : t.value.failed
    errorText.value = msg
    if (!open.value) announce(msg)
    emit('error', e)
    return false
  } finally {
    if (controller === ctrl) {
      controller = null
      busy.value = false
    }
  }
}

function cancel(): void {
  if (!controller) return
  controller.abort()
  controller = null
  busy.value = false
  keepFocus('[data-export-submit]')
  announce(t.value.canceled)
  emit('cancel')
}

/** 按鈕被換掉後，焦點若掉到 <body> 就移到新的按鈕 */
function keepFocus(selector: string): void {
  const before = document.activeElement
  if (!root.value?.contains(before)) return
  void nextTick(() => {
    const now = document.activeElement
    if (now && now !== document.body && root.value?.contains(now)) return
    root.value?.querySelector<HTMLElement>(selector)?.focus()
  })
}

/** 完成後關閉面板；焦點在面板裡時還給觸發鈕，免得掉到 <body> */
function closeAndRefocus(): void {
  const el = root.value
  const active = document.activeElement
  // 按鈕在匯出過程中被換掉時，焦點可能已經掉到 <body>
  const focusInside = !!el && (el.contains(active) || !active || active === document.body)
  open.value = false
  if (focusInside) el?.querySelector<HTMLElement>('[data-export-trigger]')?.focus()
}

defineExpose({
  /** 直接匯出（不開面板），回傳是否成功 */
  run,
  cancel,
  busy,
})
</script>
