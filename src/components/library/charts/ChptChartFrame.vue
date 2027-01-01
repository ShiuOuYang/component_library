<template>
  <section
    ref="root"
    class="chpt-chart-frame flex flex-col rounded-lg border border-stroke-light bg-surface-primary text-content-primary sr-only-parent"
    :style="open ? { minHeight: `${reserved}px` } : undefined"
    :aria-labelledby="props.title ? titleId : undefined"
    :aria-label="props.title ? undefined : props.ariaLabel || undefined"
  >
    <!-- 放大時把整塊內容搬到自己那一層的上面；平常 disabled，留在原位（contents 不影響排版） -->
    <Teleport :to="layer ?? 'body'" :disabled="!open">
      <div
        ref="panel"
        v-top-layer="open"
        v-tap-guard
        :class="open ? 'fixed inset-0 flex flex-col bg-surface-primary focus:outline-none' : 'contents'"
        :style="open ? { zIndex } : undefined"
        :role="open ? 'dialog' : undefined"
        :aria-modal="open || undefined"
        :aria-labelledby="open && props.title ? titleId : undefined"
        :aria-label="open && !props.title ? props.ariaLabel || t.chartFrame.expand : undefined"
        :tabindex="open ? -1 : undefined"
        :data-expanded="open || undefined"
      >
        <header v-if="hasHeader" ref="header" class="flex flex-wrap items-start justify-end gap-x-3 gap-y-1.5 px-4 pt-3">
          <div class="min-w-0 flex-1 basis-40">
            <h3 v-if="props.title" :id="titleId" class="truncate text-sm font-semibold text-content-primary">
              <slot name="title">{{ props.title }}</slot>
            </h3>
            <p v-if="props.description" class="mt-0.5 text-xs text-content-secondary">{{ props.description }}</p>
            <!-- 「3 分鐘前」貼進報告就不對了：不匯出 -->
            <FreshnessNote
              v-if="props.updatedAt != null"
              class="mt-0.5"
              :updated-at="props.updatedAt"
              :stale-after="props.staleAfter"
              data-export-ignore
            />
          </div>

          <!-- 工具列：不出現在匯出的圖片裡 -->
          <div v-if="hasToolbar" class="flex max-w-full flex-wrap items-center justify-end gap-2" data-export-ignore>
            <slot name="actions" :expanded="open" :view="tableShown ? 'table' : 'chart'"></slot>
            <button
              v-if="canSwitch"
              type="button"
              :class="TOOL"
              :aria-label="t.chartFrame.table"
              :title="t.chartFrame.table"
              :aria-pressed="currentView === 'table'"
              v-disabled="!drawable"
              data-toggle-table
              @click="setView(currentView === 'table' ? 'chart' : 'table')"
            >
              <ChptIcon :size="16" color="current">table_rows</ChptIcon>
            </button>
            <ChptDropdown
              v-if="menuItems.length"
              :items="menuItems"
              :label="menuLabel"
              :icon="menuIcon"
              size="xs"
              placement="bottom-end"
              @select="onMenuSelect"
            />
            <button
              v-if="props.expandable"
              ref="expandButton"
              type="button"
              :class="TOOL"
              :aria-label="open ? t.chartFrame.collapse : t.chartFrame.expand"
              :title="open ? t.chartFrame.collapse : t.chartFrame.expand"
              data-toggle-expand
              @click="setExpanded(!wantExpanded)"
            >
              <ChptIcon :size="16" color="current">{{ open ? 'close_fullscreen' : 'open_in_full' }}</ChptIcon>
            </button>
          </div>
        </header>

        <!-- 外層只負責定位：資料表與載入遮罩疊在捲動區上面，內容捲下去時不會跟著跑掉 -->
        <div class="relative flex flex-col" :class="{ 'min-h-0 flex-1': open }">
          <!-- 看資料表時圖表只是隱藏（還占著高度）：切回來時選取與縮放都還在，外框高度也不會跳 -->
          <div
            ref="body"
            v-scroll-region.hint
            class="chpt-chart-frame-body px-4 pb-3 focus:outline-none"
            :class="[hasHeader ? 'pt-2' : 'pt-3', { 'min-h-0 flex-1': open, 'overflow-auto': overflows, invisible: tableShown }]"
            :style="props.height && !open ? { height: props.height } : undefined"
            :tabindex="overflows ? 0 : undefined"
            :role="overflows ? 'group' : undefined"
            :aria-label="overflows ? props.title || props.ariaLabel || t.chartFrame.chart : undefined"
            :aria-busy="props.loading || undefined"
          >
            <!-- 錯誤：取代圖表，附重試 -->
            <div v-if="errorText" class="flex h-full min-h-[8rem] flex-col items-center justify-center gap-3 text-center" role="alert">
              <slot name="error" :message="errorText" :retry="retry">
                <ChptIcon :size="32" color="danger">error</ChptIcon>
                <p class="text-sm text-content-primary">{{ errorText }}</p>
                <ChptButton size="sm" is-outline @click="retry">{{ t.chartFrame.retry }}</ChptButton>
              </slot>
            </div>

            <!-- 沒有資料：載入中時不顯示（避免「沒有資料」閃一下才出現圖） -->
            <div v-else-if="props.empty && !props.loading" class="flex h-full min-h-[8rem] items-center justify-center">
              <slot name="empty">
                <ChptEmpty :title="props.emptyText ?? t.chart.noData" />
              </slot>
            </div>

            <slot v-else :expanded="open"></slot>
          </div>
          <!-- 旁邊還有沒看到的（要緊接在圖表區後面，見 styles/charts.css） -->
          <div v-if="!tableShown" class="chart-edges pointer-events-none absolute inset-0" aria-hidden="true" data-scroll-edges data-export-ignore></div>
          <span class="focus-cover" aria-hidden="true" data-export-ignore></span>

          <ChartDataTable
            v-if="tableShown"
            ref="tableView"
            class="absolute inset-x-4 bottom-3 top-2"
            :rows="tableRows"
            :columns="tableColumns"
            :sort="sort"
            :label="t.chartFrame.tableOf(props.title || props.ariaLabel)"
            @sort="toggleSort"
          />

          <!-- 載入中：保留舊的圖在底下（半透明遮罩），重新查詢時不會整塊閃成空白 -->
          <div
            v-if="props.loading"
            class="absolute inset-0 z-10 flex items-center justify-center rounded-b-lg bg-surface-primary/60"
            data-export-ignore
          >
            <ChptSpinner loading :text="t.loading" />
          </div>
        </div>

        <footer v-if="$slots.footer" class="border-t border-stroke-light px-4 py-2 text-xs text-content-secondary">
          <slot name="footer"></slot>
        </footer>

        <span class="sr-only" aria-live="polite">{{ liveMessage }}</span>
      </div>
    </Teleport>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, useSlots, useTemplateRef, watch } from 'vue'
import ChptDropdown, { type DropdownItem } from '../ui/ChptDropdown.vue'
import ChptButton from '../ui/ChptButton.vue'
import ChptEmpty from '../ui/ChptEmpty.vue'
import ChptIcon from '../ui/ChptIcon.vue'
import ChptSpinner from '../ui/ChptSpinner.vue'
import { vDisabled } from '../shared/disabled'
import { vTapGuard } from '../shared/tapGuard'
import { useLocale } from '../shared/config'
import type { TimeInput } from '../shared/relativeTime'
import { vScrollRegion } from '../shared/scrollRegion'
import { copyToClipboard, isClipboardSupported } from '../shared/useClipboard'
import ChartDataTable from './ChartDataTable.vue'
import FreshnessNote from './FreshnessNote.vue'
import { provideDrawWhole } from './composables/useDrawnRange'
import { useExpandPanel } from './composables/useExpandPanel'
import { provideFrameHeight } from './composables/useFrameHeight'
import { useKeepFocus } from './composables/useKeepFocus'
import { csvBlob, downloadBlob, exportChart } from './utils/chartExport'
import { describeColumns, matrixHtml, sortRows, tableMatrix, type ChartFrameColumn, type DataTableColumn, type DataTableSort } from './utils/dataTable'
import { maxOf } from './utils/extent'
import { vTopLayer } from '../shared/topLayer'

/**
 * ChptChartFrame（CHPT 主題） - 圖表外框
 *
 * 任何一張圖（組件庫的圖表、或自己畫的 SVG / Canvas）放進來，就有一致的：
 *   - 標題、說明、右上角的動作區
 *   - 載入中（半透明遮罩，舊的圖留在底下）、沒有資料、錯誤（附重試）
 *   - 匯出：PNG 圖片、SVG 向量圖（看得到的圖例、標題都在裡面，可直接貼進簡報）、CSV 資料；或直接複製到剪貼簿
 *   - 放大檢視：蓋滿整個視窗，圖表不重新掛載（選取、縮放都留著）
 *   - 資料表：切換成表格看確切數字，點標題排序
 *   - 資料更新時間，太久沒更新時提醒
 *
 * 圖表要跟著外框的寬度：圖表開 autoResize（或寬度給 100%），外框用 height 決定圖的高度，
 * 圖例、摘要那幾列扣掉後都給圖；真的放不下時在外框裡捲動。放大檢視時撐滿整個視窗。
 */

export type ChartFrameExportFormat = 'png' | 'svg' | 'csv'
export type ChartFrameView = 'chart' | 'table'

export interface ChptChartFrameProps {
  title?: string
  /** 標題下方的說明（資料範圍、單位…） */
  description?: string
  /** 圖表區的高度（CSS 值），圖表會配合；放不下時在外框裡捲動。不給時由內容決定 */
  height?: string
  loading?: boolean
  /** 沒有資料：顯示空狀態取代圖表 */
  empty?: boolean
  emptyText?: string
  /** 錯誤：true 顯示預設訊息，字串則顯示該訊息；附重試鈕（retry 事件） */
  error?: boolean | string
  /**
   * 匯出選單：true 為 PNG + SVG（有 csvData 時加 CSV）；也可以指定格式，例如 ['png', 'csv']。
   * 載入中、錯誤、沒有資料時圖片匯出會停用
   */
  exportable?: boolean | ChartFrameExportFormat[]
  /** 下載檔名（不含副檔名）；不給時用 title，再沒有就是 chart */
  filename?: string
  /** 圖的資料列：CSV 匯出、複製資料與資料表檢視都用它；給了才會出現 */
  csvData?: Record<string, unknown>[]
  /** 欄位與標題（format 只影響資料表裡的寫法）；不給時用第一列的所有欄位 */
  csvColumns?: ChartFrameColumn[]
  /** PNG 倍率（預設 2，投影也清楚） */
  exportScale?: number
  /** 匯出圖片的底色；不給時取外框的底色（深色模式就是深底），'transparent' 為透明 */
  exportBackground?: string
  /** false 時只送 export 事件、不自動下載（例如要上傳到伺服器） */
  autoDownload?: boolean
  /** 選單多出「複製圖片」「複製資料」（資料要有 csvData）；瀏覽器不支援時不顯示 */
  copyable?: boolean
  /** 可以切換成資料表看確切數字（要有 csvData） */
  viewSwitchable?: boolean
  /** 目前看圖表或資料表（v-model:view） */
  view?: ChartFrameView
  /** 可以放大到整個視窗 */
  expandable?: boolean
  /** 是否放大（v-model:expanded） */
  expanded?: boolean
  /** 資料更新時間，顯示「3 分鐘前更新」 */
  updatedAt?: TimeInput | null
  /** 超過幾分鐘沒更新就提醒資料可能過時 */
  staleAfter?: number | null
  /** 沒有 title 時整個區塊的名稱 */
  ariaLabel?: string
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptChartFrameProps>(), {
  title: '',
  description: '',
  height: undefined,
  loading: false,
  empty: false,
  emptyText: undefined,
  error: false,
  exportable: false,
  filename: undefined,
  csvData: undefined,
  csvColumns: undefined,
  exportScale: 2,
  exportBackground: undefined,
  autoDownload: true,
  copyable: false,
  viewSwitchable: false,
  view: 'chart',
  expandable: false,
  expanded: false,
  updatedAt: null,
  staleAfter: null,
  ariaLabel: '',
})

const emit = defineEmits<{
  /** 匯出完成（autoDownload 時也會送，可用來記錄或上傳） */
  (e: 'export', payload: { format: ChartFrameExportFormat; blob: Blob; filename: string }): void
  (e: 'export-error', payload: { format: ChartFrameExportFormat; error: unknown }): void
  /** 複製圖片或資料；ok 為 false 表示瀏覽器擋下來了 */
  (e: 'copy', payload: { type: 'image' | 'data'; ok: boolean }): void
  (e: 'update:view', view: ChartFrameView): void
  (e: 'update:expanded', expanded: boolean): void
  /** 錯誤狀態下按了重試 */
  (e: 'retry'): void
}>()
useKeepFocus()

const TOOL =
  'inline-flex h-control-xs min-w-control-xs items-center justify-center rounded-md border border-stroke-default bg-surface-primary text-content-secondary shadow-sm transition-colors hover:bg-surface-secondary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:text-content-disabled aria-disabled:text-content-disabled disabled:hover:bg-surface-primary aria-disabled:hover:bg-surface-primary aria-pressed:border-accent aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle'

const slots = useSlots()
const root = useTemplateRef<HTMLElement>('root')
const panel = useTemplateRef<HTMLElement>('panel')
const body = useTemplateRef<HTMLElement>('body')
const header = useTemplateRef<HTMLElement>('header')
const tableView = useTemplateRef<InstanceType<typeof ChartDataTable>>('tableView')
const expandButton = useTemplateRef<HTMLButtonElement>('expandButton')
const titleId = `${useId()}-title`
const exporting = ref(false)
const liveMessage = ref('')

const hasToolbar = computed(() => !!slots.actions || canSwitch.value || props.expandable || menuItems.value.length > 0)
const hasHeader = computed(() => !!props.title || !!props.description || props.updatedAt != null || hasToolbar.value)
const errorText = computed(() => (props.error === true ? t.value.chartFrame.error : props.error || ''))
/** 圖表區裡是圖（不是錯誤或空狀態） */
const drawable = computed(() => !errorText.value && !(props.empty && !props.loading))

// ===== 放大檢視 =====
const wantExpanded = ref(props.expanded)
watch(() => props.expanded, (v) => (wantExpanded.value = v))

function setExpanded(value: boolean): void {
  if (value === wantExpanded.value) return
  wantExpanded.value = value
  emit('update:expanded', value)
}

const { open, layer, zIndex, reserved } = useExpandPanel(wantExpanded, {
  root,
  panel,
  initialFocus: () => expandButton.value,
  close: () => setExpanded(false),
})
/** 圖表再怎麼縮也放不下：開捲動，不要溢出去蓋到下面的內容 */
const overflows = provideFrameHeight(body, open, () => open.value || !!props.height)

// ===== 資料表 =====
const currentView = ref<ChartFrameView>(props.view)
watch(() => props.view, (v) => (currentView.value = v))

function setView(value: ChartFrameView): void {
  if (value === currentView.value) return
  currentView.value = value
  emit('update:view', value)
}

const canSwitch = computed(() => props.viewSwitchable && !!props.csvData)
const tableShown = computed(() => canSwitch.value && currentView.value === 'table' && drawable.value)

const sort = shallowRef<DataTableSort | null>(null)
/** CSV 與複製也照資料表目前的排序：看到什麼就帶走什麼 */
const tableRows = computed(() => {
  const rows = props.csvData ?? []
  return sort.value ? sortRows(rows, sort.value, t.value.code) : rows
})
const tableColumns = computed(() => (tableShown.value ? describeColumns(props.csvData ?? [], props.csvColumns, t.value.code) : []))

/** 數字先由大到小、文字先照順序；再點一次反過來，第三次回到原本的順序 */
function toggleSort({ key, numeric }: DataTableColumn): void {
  const first = numeric ? 'desc' : 'asc'
  const now = sort.value
  if (now?.key !== key) sort.value = { key, dir: first }
  else sort.value = now.dir === first ? { key, dir: first === 'asc' ? 'desc' : 'asc' } : null
}

// ===== 匯出與複製 =====
const formats = computed<ChartFrameExportFormat[]>(() => {
  if (!props.exportable) return []
  const wanted = props.exportable === true ? (['png', 'svg', 'csv'] as ChartFrameExportFormat[]) : props.exportable
  return wanted.filter((f) => f !== 'csv' || !!props.csvData)
})

/** 圖片匯出要有東西可畫 */
const imageDisabled = computed(() => props.loading || !!errorText.value || props.empty)

const canCopyImage = typeof ClipboardItem !== 'undefined' && typeof navigator !== 'undefined' && !!navigator.clipboard?.write
const canCopyData = isClipboardSupported()

// 匯出期間停用的是選項，不是按鈕：焦點就在按鈕上，停用會讓鍵盤使用者回到整頁最上面
const menuItems = computed<DropdownItem[]>(() => {
  const l = t.value.chartFrame
  const items: DropdownItem[] = formats.value.map((format) => ({
    key: format,
    label: l[format],
    icon: format === 'csv' ? 'table_view' : format === 'svg' ? 'polyline' : 'image',
    disabled: exporting.value || (format === 'csv' ? !props.csvData?.length : imageDisabled.value),
  }))
  if (!props.copyable) return items
  const copies: DropdownItem[] = []
  if (canCopyImage) copies.push({ key: 'copy-image', label: l.copyImage, icon: 'photo_library', disabled: exporting.value || imageDisabled.value })
  if (canCopyData && props.csvData) copies.push({ key: 'copy-data', label: l.copyData, icon: 'content_copy', disabled: exporting.value || !props.csvData.length })
  if (copies.length) copies[0].divided = true
  return [...items, ...copies]
})

/** 剛複製的結果；選單收起來了，寫在按鈕上兩秒 */
const copyResult = ref<'copied' | 'failed' | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(copyTimer))

const menuLabel = computed(() => {
  if (exporting.value) return t.value.chartFrame.exporting
  if (copyResult.value) return t.value.copy[copyResult.value]
  return formats.value.length ? t.value.chartFrame.export : t.value.copy.copy
})
const menuIcon = computed(() =>
  copyResult.value === 'copied' ? 'check' : copyResult.value === 'failed' ? 'error' : formats.value.length ? 'download' : 'content_copy'
)

function baseName(): string {
  const raw = props.filename || props.title || 'chart'
  // 作業系統不允許的字元換掉
  return raw.replace(/[\\/:*?"<>|\n\r]+/g, '_').trim() || 'chart'
}

/** 暫時改樣式；回傳還原的函式 */
function restyle(el: HTMLElement, style: Partial<CSSStyleDeclaration>): () => void {
  const before = el.getAttribute('style')
  Object.assign(el.style, style)
  return () => (before === null ? el.removeAttribute('style') : el.setAttribute('style', before))
}

const scrollsX = (el: HTMLElement) => el.scrollWidth > el.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(el).overflowX)

/** 正在產生幾張圖片。很寬的圖平常只畫看得到的那一段，這時要整張都畫 */
const capturing = ref(0)
provideDrawWhole(computed(() => capturing.value > 0))

/**
 * 圖片一律畫整張圖表：正在看資料表時先把圖表顯示出來，要捲動才看得到的部分也攤開
 * （外框自己的捲動，和圖表裡面左右捲動的長條、明細表）
 * @description 等 nextTick、量完、複製完 DOM 到還原，都在瀏覽器畫下一格之前做完，畫面不會閃
 */
async function captureImage(format: 'png' | 'svg'): Promise<Blob> {
  capturing.value++
  const undo: (() => void)[] = [() => capturing.value--]
  try {
    await nextTick()
    const el = open.value ? panel.value : root.value
    const area = body.value
    if (!el || !area) throw new Error('ChptChartFrame is not mounted')
    unfold(el, area, undo)
    // 在第一個 await 之前就複製完 DOM，不用等它畫完就能還原
    return exportChart(el, format, { scale: props.exportScale, background: props.exportBackground })
  } finally {
    undo.reverse().forEach((restore) => restore())
  }
}

/** 把看不到的部分都攤開；undo 收集還原的方法，倒著做回來 */
function unfold(el: HTMLElement, area: HTMLElement, undo: (() => void)[]): void {
  // 工具列與更新時間不畫進圖片，也不占位置：說明文字才不會照旁邊有工具列時的寬度換行、留一塊空白。
  // 用絕對定位而不是 display:none：按下匯出的那顆按鈕才不會失去焦點
  header.value?.querySelectorAll<HTMLElement>('[data-export-ignore]').forEach((node) => undo.push(restyle(node, { position: 'absolute' })))
  if (tableView.value) {
    undo.push(restyle(tableView.value.$el as HTMLElement, { display: 'none' }))
    undo.push(restyle(area, { visibility: 'visible' }))
  }

  const scrollers = [area, ...Array.from(area.querySelectorAll<HTMLElement>('*')).filter((n) => n instanceof HTMLElement && scrollsX(n))]
  const positions = scrollers.map((n) => [n, n.scrollLeft, n.scrollTop] as const)
  // 攤開後捲動位置會歸零；樣式還原後才捲得回去，所以放第一個（最後才做）
  undo.unshift(() => positions.forEach(([n, left, top]) => (left || top) && n.scrollTo({ left, top, behavior: 'instant' })))
  // 加寬到不用捲：捲動區在分欄裡時只分到一部分寬度，多試幾次
  for (let i = 0, width = el.offsetWidth; i < 4; i++) {
    const hidden = maxOf(scrollers.filter(scrollsX).map((n) => n.scrollWidth - n.clientWidth), 0)
    if (!hidden) break
    width += hidden
    undo.push(restyle(el, { right: 'auto', bottom: 'auto', maxWidth: 'none', flex: 'none', width: `${width}px` }))
  }
  // 變寬後文字的換行可能變少，高度最後才量
  if (area.scrollHeight > area.clientHeight + 1) {
    undo.push(restyle(area, { overflow: 'visible', flex: 'none', height: `${area.scrollHeight}px` }))
    undo.push(restyle(el, { bottom: 'auto' }))
  }
  // 🔧 都攤開了，「旁邊還有」的陰影（styles/charts.css 畫在背景上）就不要出現在圖片裡
  scrollers.filter((n) => n.classList.contains('chart-scroller') && !scrollsX(n)).forEach((n) => undo.push(restyle(n, { backgroundImage: 'none' })))
}

/** 產生匯出檔（不下載） */
async function exportAs(format: ChartFrameExportFormat): Promise<Blob> {
  return format === 'csv' ? csvBlob(tableRows.value, props.csvColumns) : captureImage(format)
}

/** 匯出並（autoDownload 時）下載；回傳 Blob，失敗時丟出錯誤 */
async function download(format: ChartFrameExportFormat): Promise<Blob> {
  exporting.value = true
  liveMessage.value = ''
  try {
    const blob = await exportAs(format)
    const filename = `${baseName()}.${format}`
    if (props.autoDownload) downloadBlob(blob, filename)
    emit('export', { format, blob, filename })
    return blob
  } catch (error) {
    liveMessage.value = t.value.chartFrame.exportFailed
    emit('export-error', { format, error })
    throw error
  } finally {
    exporting.value = false
  }
}

/** 複製圖片或資料到剪貼簿；成功回傳 true */
async function copy(type: 'image' | 'data'): Promise<boolean> {
  exporting.value = true
  liveMessage.value = ''
  let ok = true
  try {
    if (type === 'data') {
      const matrix = tableMatrix(tableRows.value, props.csvColumns)
      await copyToClipboard(matrix, { html: matrixHtml(matrix) })
    } else {
      // 圖還沒畫好就要先呼叫 write：Safari 只認點擊當下的呼叫，等圖畫完才寫會被擋
      const blob = captureImage('png')
      blob.catch(() => {}) // 失敗由 write 回報；這裡只是不要變成未處理的錯誤
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
    }
  } catch {
    ok = false
  }
  exporting.value = false
  copyResult.value = ok ? 'copied' : 'failed'
  liveMessage.value = t.value.copy[copyResult.value]
  clearTimeout(copyTimer)
  copyTimer = setTimeout(() => (copyResult.value = null), 2000)
  emit('copy', { type, ok })
  return ok
}

function onMenuSelect(item: DropdownItem): void {
  if (item.key === 'copy-image') void copy('image')
  else if (item.key === 'copy-data') void copy('data')
  // 錯誤已透過 export-error 與 aria-live 告知；這裡不再往外丟
  else download(item.key as ChartFrameExportFormat).catch(() => {})
}

function retry(): void {
  emit('retry')
}

defineExpose({
  /** 產生匯出檔（不下載） */
  exportAs,
  /** 匯出並下載（autoDownload 為 false 時只送 export 事件） */
  download,
  /** 複製圖片或資料 */
  copy,
  setView,
  setExpanded,
})
</script>
