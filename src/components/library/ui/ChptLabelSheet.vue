<template>
  <div ref="root" class="chpt-label-sheet flex min-w-0 flex-col gap-3" role="region" :aria-label="props.label || t.region" data-chpt-label-sheet>
    <div v-if="props.toolbar" class="flex flex-wrap items-center justify-between gap-2 text-sm" data-label-toolbar>
      <div class="flex min-w-0 flex-col gap-0.5">
        <span class="font-medium text-content-primary" data-label-summary>{{ summary }}</span>
        <span v-if="props.pickStart" class="text-xs text-content-tertiary">{{ t.pickHint }}</span>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <ChptButton v-if="startIndex > 0" size="sm" is-outline icon="first_page" data-label-reset @click="setStart(0)">{{ t.resetStart }}</ChptButton>
        <ChptButton size="sm" icon="print" :disabled="printing || problems.includes('invalid')" data-label-print @click="print">{{ t.print }}</ChptButton>
      </div>
    </div>

    <p
      v-if="problems.length"
      role="alert"
      class="flex items-start gap-1.5 rounded-md border border-warning-subtle-border bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle"
      data-label-problem
    >
      <ChptIcon :size="18" color="current" class="mt-0.5 shrink-0" aria-hidden="true">warning</ChptIcon>
      <span>{{ problems.map((p) => t.problems[p]).join(' ') }}</span>
    </p>

    <div ref="sheets" class="chpt-label-sheets flex flex-col items-center gap-4" data-label-sheets>
      <div
        v-for="page in pages"
        :key="page.page"
        class="chpt-label-frame relative shrink-0 overflow-hidden rounded-sm shadow-md ring-1 ring-stroke-light"
        :style="{ width: `${pagePx.width * scale}px`, height: `${pagePx.height * scale}px` }"
        role="group"
        :aria-label="t.page(page.page + 1, pages.length)"
        data-label-page
      >
        <div
          class="chpt-label-page absolute left-0 top-0 bg-surface-primary text-content-primary"
          :style="{ width: `${layout.pageWidth}mm`, height: `${layout.pageHeight}mm`, '--chpt-label-page-h': `${layout.pageHeight}mm`, transform: `scale(${scale})` }"
        >
          <div
            v-for="cell in page.cells"
            :key="cell.slot"
            class="chpt-label-cell absolute overflow-hidden"
            :class="[
              props.outline ? 'chpt-label-cell--outline' : '',
              props.printOutline ? 'chpt-label-cell--print-outline' : '',
              cell.skipped ? 'chpt-label-cell--skipped' : '',
            ]"
            :style="{
              left: `${cell.x + props.offsetX}mm`,
              top: `${cell.y + props.offsetY}mm`,
              width: `${layout.labelWidth}mm`,
              height: `${layout.labelHeight}mm`,
              padding: `${props.padding}mm`,
            }"
            :data-label-slot="cell.slot"
            :data-label-skipped="cell.skipped ? '' : undefined"
            :data-label-filled="cell.item !== null ? '' : undefined"
          >
            <span v-if="cell.skipped" class="flex h-full items-center justify-center text-xs text-content-tertiary print:hidden">{{ t.used }}</span>
            <slot v-else-if="cell.item !== null" :item="cell.item" :index="cell.index" :copy="cell.copy" />
            <button
              v-if="props.pickStart && page.page === 0"
              type="button"
              class="absolute inset-0 cursor-pointer rounded-sm opacity-0 hover:bg-accent-subtle hover:opacity-60 focus:outline-none focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus print:hidden"
              :aria-label="t.startHere(cell.slot + 1)"
              :aria-pressed="cell.slot === startIndex"
              data-label-pick
              @click="setStart(cell.slot)"
            ></button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { usePrint } from '../shared/usePrint'
import { announce as speak } from '../shared/useAnnouncer'
import {
  labelSheetCapacity,
  paginateLabels,
  resolveLabelLayout,
  validateLabelSheet,
  type LabelSheetLayout,
  type LabelSheetPreset,
} from '../shared/labelSheet'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptLabelSheet（CHPT 主題） - 標籤排版列印
 *
 * 料號標籤、箱貼、資產標籤、樣品標籤用一般印表機印在整張標籤紙上（A4 3 x 8、2 x 7…）。
 * - 依標籤紙規格（mm）排版，畫面上等比例縮小預覽，列印時以實際尺寸輸出（@page 為紙張大小、邊界 0）
 * - 每張標籤的內容由預設插槽決定（可放 ChptBarcode / ChptQRCode），`copies` 每筆印幾份
 * - 用過一部分的標籤紙：點選第一頁的格子改從那一格開始印（`v-model:start-at`）
 * - 印表機有偏移時用 `offset-x` / `offset-y`（mm）校正；`print-outline` 印出格線方便對位
 * - 版面超出紙張時顯示警告
 */

interface ChptLabelSheetProps {
  /** 要印的資料（每筆一張，copies 決定份數） */
  items?: unknown[]
  /** 標籤紙規格：預設名稱或自訂 mm 數值 */
  layout?: LabelSheetLayout | LabelSheetPreset
  /** 第一頁從第幾格開始（1 起；v-model:start-at） */
  startAt?: number
  /** 每筆印幾份 */
  copies?: number
  /** 點選第一頁的格子設定起始格 */
  pickStart?: boolean
  /** 畫面上顯示每張標籤的外框 */
  outline?: boolean
  /** 列印時也印出外框（對位測試用） */
  printOutline?: boolean
  /** 印表機偏移校正（mm，正值往右 / 往下） */
  offsetX?: number
  offsetY?: number
  /** 標籤內距（mm） */
  padding?: number
  /** 顯示上方的摘要與列印鈕 */
  toolbar?: boolean
  /** 列印時的文件標題（另存 PDF 的檔名） */
  title?: string
  /** 區塊名稱（報讀用） */
  label?: string
}

const props = withDefaults(defineProps<ChptLabelSheetProps>(), {
  items: () => [],
  layout: 'a4-3x8',
  startAt: 1,
  copies: 1,
  pickStart: true,
  outline: true,
  printOutline: false,
  offsetX: 0,
  offsetY: 0,
  padding: 2,
  toolbar: true,
  title: '',
  label: '',
})

const emit = defineEmits<{
  (e: 'update:startAt', value: number): void
  /** 開始列印（列印對話框打開前） */
  (e: 'print'): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const startNow = useOwnValue<number>(() => props.startAt, (v) => emit('update:startAt', v), 'startAt')

defineSlots<{
  /** 一張標籤的內容 */
  default(props: { item: unknown; index: number; copy: number }): unknown
}>()

const locale = useLocale()
useKeepFocus()
const t = computed(() => locale.value.labelSheet)

const root = useTemplateRef<HTMLElement>('root')
const sheets = useTemplateRef<HTMLElement>('sheets')
const width = ref(0)

const MM = 96 / 25.4

const layout = computed(() => resolveLabelLayout(props.layout))
const problems = computed(() => validateLabelSheet(layout.value))
const capacity = computed(() => labelSheetCapacity(layout.value))
const startIndex = computed(() => Math.min(Math.max(0, capacity.value - 1), Math.max(0, Math.floor(startNow.value) - 1)))
const pages = computed(() =>
  problems.value.includes('invalid') ? [] : paginateLabels(props.items, layout.value, { startAt: startIndex.value, copies: props.copies }),
)
const labelCount = computed(() => props.items.length * Math.max(1, Math.floor(props.copies)))
const pagePx = computed(() => ({ width: layout.value.pageWidth * MM, height: layout.value.pageHeight * MM }))
const scale = computed(() => (width.value > 0 ? Math.min(1, width.value / pagePx.value.width) : 1))
const summary = computed(() => t.value.summary(labelCount.value, pages.value.length, capacity.value, startIndex.value + 1))

function setStart(slot: number): void {
  const value = slot + 1
  if (value !== startNow.value) startNow.value = value
  speak(t.value.startHere(value))
}

const { print: runPrint, printing } = usePrint()

/** 列印（以紙張實際尺寸、邊界 0） */
async function print(): Promise<boolean> {
  if (problems.value.includes('invalid')) return false
  emit('print')
  return runPrint(sheets, {
    title: props.title || undefined,
    size: `${layout.value.pageWidth}mm ${layout.value.pageHeight}mm`,
    margin: '0',
    printBackground: true,
  })
}

let observer: ResizeObserver | null = null
onMounted(() => {
  const el = root.value
  if (!el) return
  width.value = el.clientWidth
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(() => (width.value = el.clientWidth))
    observer.observe(el)
  }
})
onBeforeUnmount(() => observer?.disconnect())

defineExpose({ print, pages })
</script>

<style scoped>
.chpt-label-page {
  transform-origin: top left;
}

.chpt-label-cell {
  box-sizing: border-box;
}

.chpt-label-cell--outline {
  outline: 1px dashed rgb(var(--t-stroke-default));
  outline-offset: -1px;
}

.chpt-label-cell--skipped {
  background: repeating-linear-gradient(135deg, rgb(var(--t-surface-tertiary)) 0 6px, transparent 6px 12px);
}

@media print {
  .chpt-label-sheets {
    display: block !important;
  }

  .chpt-label-frame {
    width: auto !important;
    height: auto !important;
    overflow: visible !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    break-after: page;
  }

  .chpt-label-frame:last-child {
    break-after: auto;
  }

  /* 高度剛好等於紙張時，換算誤差會溢出一點、多出一張空白頁：少 0.5 mm 並裁掉溢出 */
  .chpt-label-page {
    position: relative !important;
    transform: none !important;
    background: none !important;
    height: calc(var(--chpt-label-page-h) - 0.5mm) !important;
    overflow: hidden !important;
  }

  .chpt-label-cell--outline {
    outline: none;
  }

  .chpt-label-cell--skipped {
    background: none;
  }

  .chpt-label-cell--print-outline {
    outline: 0.2mm solid rgb(0 0 0 / 0.5);
    outline-offset: -0.1mm;
  }
}
</style>
