<template>
  <div ref="rootEl" class="rounded-lg border border-stroke-light bg-surface-primary text-content-primary" data-import-wizard>
    <div class="border-b border-stroke-light px-4 py-3">
      <!-- 窄的時候只留圓點（目前步驟的名稱在下面的標題） -->
      <ChptSteps :steps="stepItems" :show-label="!narrow" />
    </div>

    <div class="space-y-4 p-4">
      <h3 ref="headingEl" tabindex="-1" class="text-base font-semibold text-content-primary focus:outline-none" data-import-step-title>{{ stepTitle }}</h3>

      <!-- ① 上傳 -->
      <template v-if="step === 'upload'">
        <label
          :for="`${uid}-file`"
          class="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors focus-within:ring-2 focus-within:ring-stroke-focus sr-only-parent"
          :class="dragging ? 'border-stroke-focus bg-accent-subtle' : 'border-stroke-default hover:bg-surface-secondary'"
          data-import-drop
          @dragenter.prevent="dragging = true"
          @dragover.prevent="dragging = true"
          @dragleave="dragging = false"
          @drop.prevent="onDrop"
        >
          <input :id="`${uid}-file`" type="file" class="sr-only" :accept="props.accept" v-disabled="reading" data-import-file @change="onPick" />
          <ChptIcon :size="36" color="current" class="text-content-tertiary" aria-hidden="true">upload_file</ChptIcon>
          <span class="text-sm text-content-primary">
            {{ t.dropHint }} <span class="font-medium text-accent underline">{{ t.choose }}</span>
          </span>
          <span class="text-xs text-content-secondary">{{ t.formats(props.maxRows) }}</span>
        </label>
        <p v-if="reading" role="status" class="text-sm text-content-secondary">{{ t.reading }}</p>
        <p v-if="fileError" role="alert" class="rounded-md bg-danger-subtle px-3 py-2 text-sm text-danger-on-subtle" data-import-error>{{ fileError }}</p>
        <div v-if="props.templateName !== ''" class="flex flex-wrap items-center gap-2">
          <ChptButton size="sm" is-outline color="secondary" icon="download" data-import-template @click="downloadTemplate">{{ t.template }}</ChptButton>
          <span class="text-xs text-content-secondary">{{ fieldList }}</span>
        </div>
      </template>

      <!-- ② 對應欄位 -->
      <template v-else-if="step === 'map'">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-content-secondary">
          <span data-import-file-summary>{{ t.map.file(fileName, table.rows.length) }}</span>
          <span v-if="sheets.length > 1" class="flex items-center gap-2">
            <label :for="`${uid}-sheet`">{{ t.map.sheet }}</label>
            <select :id="`${uid}-sheet`" v-model="sheet" :class="selectClass" data-import-sheet @change="loadSheet">
              <option v-for="s in sheets" :key="s" :value="s">{{ s }}</option>
            </select>
          </span>
        </div>

        <div class="divide-y divide-stroke-light rounded-md border border-stroke-light">
          <div class="hidden grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,1fr)] gap-3 bg-surface-secondary px-3 py-2 text-xs font-medium text-content-secondary sm:grid" aria-hidden="true">
            <span>{{ t.map.field }}</span><span>{{ t.map.column }}</span><span />
          </div>
          <div
            v-for="f in props.fields"
            :key="f.key"
            class="grid grid-cols-1 items-center gap-x-3 gap-y-1 px-3 py-2 sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_minmax(0,1fr)]"
            data-import-map-row
          >
            <label :for="`${uid}-map-${f.key}`" class="text-sm text-content-primary">
              {{ f.label }}<span v-if="f.required" class="ml-1 text-xs text-danger sr-only-parent" :title="t.map.required">*<span class="sr-only">{{ t.map.required }}</span></span>
            </label>
            <select
              :id="`${uid}-map-${f.key}`"
              :value="mapping[f.key] ?? ''"
              v-controlled
              :class="[selectClass, f.required && mapping[f.key] == null ? 'border-danger' : '']"
              :aria-invalid="f.required && mapping[f.key] == null ? 'true' : undefined"
              @change="setMapping(f.key, ($event.target as HTMLSelectElement).value)"
            >
              <option value="">{{ t.map.skip }}</option>
              <option v-for="(h, i) in table.headers" :key="i" :value="i">{{ h || `#${i + 1}` }}</option>
            </select>
            <span class="min-w-0 truncate text-xs text-content-tertiary">{{ sampleOf(f.key) }}</span>
          </div>
        </div>

        <p v-if="missingRequired.length" class="text-sm text-danger" aria-live="polite" data-import-missing>
          {{ t.map.requiredMissing(missingRequired.join(t.validation.listSeparator)) }}
        </p>
        <p v-if="ignoredColumns.length" class="text-xs text-content-secondary">{{ t.map.ignored(ignoredColumns.join(t.validation.listSeparator)) }}</p>

        <div class="flex flex-wrap justify-between gap-2 border-t border-stroke-light pt-3">
          <ChptButton size="sm" is-outline color="secondary" icon="arrow_back" @click="reset">{{ t.back }}</ChptButton>
          <ChptButton size="sm" icon="arrow_forward" icon-position="right" :disabled="missingRequired.length > 0" data-import-next @click="goto('review')">{{ t.next }}</ChptButton>
        </div>
      </template>

      <!-- ③ 檢查 -->
      <template v-else-if="step === 'review'">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <p class="text-sm text-content-primary" data-import-summary>{{ t.review.summary(results.length, validRows.length, invalidCount) }}</p>
          <ChptSegmented v-if="invalidCount" v-model="filter" :options="filterOptions" :aria-label="t.review.filter" size="sm" />
        </div>

        <div v-uncover-focus class="max-h-[28rem] overflow-auto rounded-md border border-stroke-light" tabindex="0" role="region" :aria-label="t.review.table">
          <table class="w-full border-collapse text-sm">
            <thead class="sticky top-0 z-[1] bg-surface-secondary">
              <tr>
                <th scope="col" class="whitespace-nowrap px-3 py-2 text-left text-xs font-medium text-content-secondary">{{ t.review.line }}</th>
                <th v-for="f in mappedFields" :key="f.key" scope="col" class="whitespace-nowrap px-3 py-2 text-left text-xs font-medium text-content-secondary">{{ f.label }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in shownRows" :key="r.line" class="border-t border-stroke-light" :data-import-row="r.valid ? 'valid' : 'invalid'">
                <th scope="row" class="whitespace-nowrap px-3 py-1.5 text-left align-top text-xs font-normal tabular-nums text-content-tertiary">{{ r.line }}</th>
                <td
                  v-for="f in mappedFields"
                  :key="f.key"
                  class="px-3 py-1.5 align-top"
                  :class="r.errors[f.key] ? 'bg-danger-subtle text-danger-on-subtle' : 'text-content-primary'"
                >
                  <span class="block max-w-[16rem] truncate whitespace-nowrap" :title="display(r.values[f.key]) || undefined">{{ display(r.values[f.key]) }}</span>
                  <span v-if="r.errors[f.key]" class="block min-w-[8rem] text-xs font-medium" data-import-cell-error>{{ r.errors[f.key] }}</span>
                </td>
              </tr>
              <tr v-if="!shownRows.length">
                <td :colspan="mappedFields.length + 1" class="px-3 py-6 text-center text-sm text-content-secondary">{{ t.review.noRows }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="filteredRows.length > shownRows.length" class="text-xs text-content-secondary">{{ t.review.previewLimited(shownRows.length, filteredRows.length) }}</p>

        <p v-if="!invalidCount" class="text-sm text-success-on-subtle">{{ t.review.allValid }}</p>
        <div v-else class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label v-if="props.allowSkipInvalid" class="flex items-center gap-2 text-sm text-content-primary">
            <input v-model="skipInvalid" type="checkbox" class="h-4 w-4" data-import-skip />
            {{ t.review.skipInvalid(invalidCount, validRows.length) }}
          </label>
          <ChptButton size="sm" is-outline color="secondary" icon="download" data-import-download-errors @click="downloadErrors">{{ t.review.downloadErrors }}</ChptButton>
        </div>

        <p v-if="submitError" role="alert" class="rounded-md bg-danger-subtle px-3 py-2 text-sm text-danger-on-subtle" data-import-submit-error>{{ submitError }}</p>

        <div class="flex flex-wrap justify-between gap-2 border-t border-stroke-light pt-3">
          <ChptButton size="sm" is-outline color="secondary" icon="arrow_back" :disabled="submitting" @click="goto('map')">{{ t.back }}</ChptButton>
          <ChptButton size="sm" icon="upload" :disabled="!canSubmit" :loading="submitting" data-import-submit @click="runImport">
            {{ submitting ? t.importing : t.submit(validRows.length) }}
          </ChptButton>
        </div>
      </template>

      <!-- ④ 完成 -->
      <template v-else>
        <div class="flex flex-col items-center gap-2 py-6 text-center" data-import-done>
          <ChptIcon :size="40" color="current" class="text-success" aria-hidden="true">check_circle</ChptIcon>
          <p class="text-base font-medium text-content-primary">{{ t.done.title(summary.imported) }}</p>
          <p v-if="summary.skipped" class="text-sm text-content-secondary">{{ t.done.skipped(summary.skipped) }}</p>
          <slot name="done" :summary="summary" />
          <ChptButton class="mt-2" size="sm" is-outline icon="restart_alt" data-import-again @click="reset">{{ t.done.again }}</ChptButton>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptImportWizard — 匯入精靈（CSV / Excel → 對應欄位 → 檢查 → 匯入）
 *
 * ```vue
 * <ChptImportWizard :fields="fields" :submit="(rows) => api.importOrders(rows)" @complete="reload" />
 * const fields = [
 *   { key: 'orderNo', label: '工單號', required: true, unique: true, aliases: ['Order No'] },
 *   { key: 'line', label: '產線', options: ['SMT-1', 'SMT-2'] },
 *   { key: 'qty', label: '數量', type: 'integer', required: true, validate: (v) => (v as number) > 0 || '要大於 0' },
 *   { key: 'due', label: '交期', type: 'date' },
 * ]
 * ```
 * - 上傳：拖放或選檔；CSV（UTF-8 / Big5 自動判斷，, ; Tab 自動判斷）與 Excel（第一次用到才載入 xlsx）；可下載範本
 * - 對應：依 key / label / aliases 自動對應，必填欄位沒對應不能下一步；Excel 多張工作表可切換
 * - 檢查：型別轉換（number / integer / date / boolean）、必填、options、unique、validate；錯誤標在儲存格上，
 *   可只看有問題的、下載錯誤清單、選擇略過有問題的列
 * - 匯入：有 submit 就 await 它（失敗顯示錯誤，可重試），沒有就發出 import 事件
 * - 錯誤的列號是原始檔案的列號（含標題列），和 Excel 左邊的數字對得上
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId } from 'vue'
import ChptButton from '../ui/ChptButton.vue'
import ChptIcon from '../ui/ChptIcon.vue'
import ChptSegmented from '../ui/ChptSegmented.vue'
import ChptSteps from '../ui/ChptSteps.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { downloadBlob } from '../shared/download'
import {
  autoMapColumns, decodeText, parseCsv, toCsv, toImportTable, validateImport,
  type ImportField, type ImportMapping, type ImportRowResult, type ImportTable,
} from '../shared/importWizard'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vUncoverFocus } from '../shared/uncoverFocus'
import { vControlled } from '../shared/controlled'

defineOptions({ name: 'ChptImportWizard' })

export interface ImportContext {
  fileName: string
  /** 檔案裡的資料筆數 */
  total: number
  /** 略過的有問題筆數 */
  skipped: number
}

export interface ImportSummary {
  fileName: string
  imported: number
  skipped: number
}

type Step = 'upload' | 'map' | 'review' | 'done'

const props = withDefaults(
  defineProps<{
    /** 要匯入的欄位 */
    fields: ImportField[]
    /** 實際匯入（打 API）；回傳 Promise 時等它完成，丟出錯誤會顯示並可重試 */
    submit?: (rows: Record<string, unknown>[], ctx: ImportContext) => unknown
    accept?: string
    /** 最多幾筆資料 */
    maxRows?: number
    /** 檔案大小上限（bytes） */
    maxSize?: number
    /** CSV 編碼；'auto'：UTF-8 失敗時用 Big5 */
    encoding?: string
    /** 檢查步驟最多顯示幾筆 */
    previewLimit?: number
    /** 有錯誤時允許只匯入正確的列 */
    allowSkipInvalid?: boolean
    /** 範本檔名（不含副檔名）；空字串不顯示「下載範本」 */
    templateName?: string
  }>(),
  {
    submit: undefined,
    accept: '.csv,.tsv,.txt,.xlsx,.xls',
    maxRows: 10000,
    maxSize: 10 * 1024 * 1024,
    encoding: 'auto',
    previewLimit: 200,
    allowSkipInvalid: true,
    templateName: undefined,
  },
)

const emit = defineEmits<{
  (e: 'import', rows: Record<string, unknown>[], ctx: ImportContext): void
  (e: 'complete', summary: ImportSummary): void
}>()

defineSlots<{
  done?: (props: { summary: ImportSummary }) => unknown
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.importWizard)
useKeepFocus()
const uid = `chpt-import-${useId()}`
const selectClass =
  'h-control-sm max-w-full rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'

const step = ref<Step>('upload')
const rootEl = ref<HTMLElement | null>(null)
const narrow = ref(false)
let ro: ResizeObserver | null = null
onMounted(() => {
  if (typeof ResizeObserver === 'undefined' || !rootEl.value) return
  ro = new ResizeObserver(([e]) => {
    narrow.value = e.contentRect.width < 440
  })
  ro.observe(rootEl.value)
})
onBeforeUnmount(() => ro?.disconnect())
const headingEl = ref<HTMLElement | null>(null)
const dragging = ref(false)
const reading = ref(false)
const fileError = ref('')
const fileName = ref('')
const sheets = ref<string[]>([])
const sheet = ref('')
const table = shallowRef<ImportTable>({ headers: [], rows: [] })
const mapping = ref<ImportMapping>({})
const filter = ref<'all' | 'errors'>('all')
const skipInvalid = ref(false)
const submitting = ref(false)
const submitError = ref('')
const summary = ref<ImportSummary>({ fileName: '', imported: 0, skipped: 0 })
let workbookSheet: ((name: string) => { matrix: unknown[][]; offset: number }) | null = null

const ORDER: Step[] = ['upload', 'map', 'review', 'done']
const stepItems = computed(() => {
  const at = ORDER.indexOf(step.value)
  return ORDER.map((s, i) => ({ title: t.value.steps[s], status: (i < at || step.value === 'done' ? 'done' : i === at ? 'process' : 'pending') as 'done' | 'process' | 'pending' }))
})
const stepTitle = computed(() => t.value.steps[step.value])
const fieldList = computed(() => props.fields.map((f) => f.label).join(t.value.validation.listSeparator))

async function goto(s: Step): Promise<void> {
  step.value = s
  await nextTick()
  headingEl.value?.focus()
}

// ---------- 讀檔 ----------
function readBytes(file: File): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer))
    reader.onerror = () => reject(reader.error)
    reader.readAsArrayBuffer(file)
  })
}

const isZip = (b: Uint8Array) => b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04
const isOle = (b: Uint8Array) => [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1].every((v, i) => b[i] === v)

function onPick(e: Event): void {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) void loadFile(file)
}

function onDrop(e: DragEvent): void {
  dragging.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file) void loadFile(file)
}

/** 載入檔案（拖放 / 選檔都走這裡；也可以從外部呼叫） */
async function loadFile(file: File): Promise<boolean> {
  fileError.value = ''
  if (file.size > props.maxSize) {
    fileError.value = t.value.errors.tooLarge(Math.round((props.maxSize / 1024 / 1024) * 10) / 10)
    return false
  }
  reading.value = true
  try {
    const bytes = await readBytes(file)
    const ext = (file.name.split('.').pop() ?? '').toLowerCase()
    workbookSheet = null
    if (isZip(bytes) || isOle(bytes)) {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(bytes, { type: 'array', cellDates: true })
      workbookSheet = (name) => {
        const ws = wb.Sheets[name]
        if (!ws || !ws['!ref']) return { matrix: [], offset: 0 }
        const offset = XLSX.utils.decode_range(ws['!ref']).s.r
        return { matrix: XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, raw: true, defval: '', blankrows: true }), offset }
      }
      sheets.value = wb.SheetNames.slice()
      sheet.value = sheets.value[0] ?? ''
      if (!sheet.value) throw new Error(t.value.errors.empty)
    } else if (['csv', 'tsv', 'txt'].includes(ext) || file.type.startsWith('text/')) {
      sheets.value = []
      sheet.value = ''
      table.value = toImportTable(parseCsv(decodeText(bytes, props.encoding), ext === 'tsv' ? '\t' : undefined))
    } else {
      fileError.value = t.value.errors.unsupported
      return false
    }
    fileName.value = file.name
    if (workbookSheet) applySheet()
    if (!checkTable()) return false
    await goto('map')
    return true
  } catch (err) {
    fileError.value = err instanceof Error && err.message === t.value.errors.empty ? err.message : t.value.errors.readFailed
    return false
  } finally {
    reading.value = false
  }
}

function applySheet(): void {
  if (!workbookSheet) return
  const { matrix, offset } = workbookSheet(sheet.value)
  table.value = toImportTable(matrix, offset)
  mapping.value = autoMapColumns(table.value.headers, props.fields)
}

function checkTable(): boolean {
  if (!table.value.headers.length || !table.value.rows.length) {
    fileError.value = t.value.errors.empty
    return false
  }
  if (table.value.rows.length > props.maxRows) {
    fileError.value = t.value.errors.tooManyRows(props.maxRows)
    return false
  }
  if (!workbookSheet) mapping.value = autoMapColumns(table.value.headers, props.fields)
  return true
}

/** 換工作表 */
function loadSheet(): void {
  applySheet()
}

// ---------- 對應 ----------
function setMapping(key: string, value: string): void {
  mapping.value = { ...mapping.value, [key]: value === '' ? null : Number(value) }
}

function sampleOf(key: string): string {
  const col = mapping.value[key]
  if (col == null) return ''
  const v = table.value.rows.find((r) => (r.cells[col] ?? '').trim() !== '')?.cells[col]
  return v ? t.value.map.sample(v.trim()) : ''
}

const missingRequired = computed(() => props.fields.filter((f) => f.required && mapping.value[f.key] == null).map((f) => f.label))
const ignoredColumns = computed(() => {
  const used = new Set(Object.values(mapping.value).filter((v): v is number => v != null))
  return table.value.headers.filter((h, i) => h && !used.has(i))
})

// ---------- 檢查 ----------
const results = computed<ImportRowResult[]>(() =>
  step.value === 'review' || step.value === 'done' ? validateImport(table.value, mapping.value, props.fields, t.value.validation) : [],
)
const validRows = computed(() => results.value.filter((r) => r.valid))
const invalidCount = computed(() => results.value.length - validRows.value.length)
const mappedFields = computed(() => props.fields.filter((f) => mapping.value[f.key] != null))
const filterOptions = computed(() => [
  { label: t.value.review.all, value: 'all' },
  { label: t.value.review.onlyErrors, value: 'errors' },
])
const filteredRows = computed(() => (filter.value === 'errors' ? results.value.filter((r) => !r.valid) : results.value))
const shownRows = computed(() => filteredRows.value.slice(0, props.previewLimit))
const canSubmit = computed(() => !submitting.value && validRows.value.length > 0 && (invalidCount.value === 0 || skipInvalid.value))

function display(v: unknown): string {
  if (v == null) return ''
  if (typeof v === 'boolean') return v ? t.value.validation.booleanTrue : t.value.validation.booleanFalse
  return String(v)
}

function downloadErrors(): void {
  const h = t.value.review.errorHeaders
  const lines: unknown[][] = [[h.line, h.field, h.value, h.message]]
  for (const r of results.value) {
    if (r.valid) continue
    const cells = table.value.rows.find((x) => x.line === r.line)?.cells ?? []
    for (const f of props.fields) {
      const msg = r.errors[f.key]
      if (!msg) continue
      const col = mapping.value[f.key]
      lines.push([r.line, f.label, col == null ? '' : (cells[col] ?? ''), msg])
    }
  }
  downloadBlob(new Blob([toCsv(lines)], { type: 'text/csv;charset=utf-8' }), `${t.value.review.errorFile}.csv`)
}

function downloadTemplate(): void {
  const rows: unknown[][] = [props.fields.map((f) => f.label)]
  if (props.fields.some((f) => f.example)) rows.push(props.fields.map((f) => f.example ?? ''))
  downloadBlob(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }), `${props.templateName ?? t.value.templateFile}.csv`)
}

// ---------- 匯入 ----------
async function runImport(): Promise<void> {
  if (!canSubmit.value) return
  const rows = validRows.value.map((r) => r.values)
  const ctx: ImportContext = { fileName: fileName.value, total: results.value.length, skipped: invalidCount.value }
  submitError.value = ''
  if (props.submit) {
    submitting.value = true
    try {
      await props.submit(rows, ctx)
    } catch (err) {
      submitError.value = err instanceof Error && err.message ? err.message : t.value.importFailed
      return
    } finally {
      submitting.value = false
    }
  } else {
    emit('import', rows, ctx)
  }
  summary.value = { fileName: ctx.fileName, imported: rows.length, skipped: ctx.skipped }
  emit('complete', summary.value)
  await goto('done')
}

/** 回到第一步 */
function reset(): void {
  table.value = { headers: [], rows: [] }
  mapping.value = {}
  sheets.value = []
  sheet.value = ''
  fileName.value = ''
  fileError.value = ''
  submitError.value = ''
  filter.value = 'all'
  skipInvalid.value = false
  workbookSheet = null
  void goto('upload')
}

defineExpose({ loadFile, reset })
</script>
