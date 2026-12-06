<template>
  <div ref="root" v-bind="$attrs" data-print-area>
    <!--
      列印時用 table 的 thead / tfoot：瀏覽器會在每一頁重複頁首頁尾。
      畫面上全部是 block，頁首頁尾預設不顯示（showOnScreen 可以顯示）。
    -->
    <table role="presentation" class="block w-full border-collapse print:table">
      <thead v-if="$slots.header" :class="props.showOnScreen ? 'block print:table-header-group' : 'hidden print:table-header-group'">
        <tr class="block print:table-row">
          <td class="block p-0 print:table-cell">
            <div class="pb-3" data-print-header>
              <slot name="header" :printed-at="printedAt" />
            </div>
          </td>
        </tr>
      </thead>
      <tbody class="block print:table-row-group">
        <tr class="block print:table-row">
          <td class="block p-0 print:table-cell">
            <slot :printing="printing" />
          </td>
        </tr>
      </tbody>
      <tfoot v-if="$slots.footer" :class="props.showOnScreen ? 'block print:table-footer-group' : 'hidden print:table-footer-group'">
        <tr class="block print:table-row">
          <td class="block p-0 print:table-cell">
            <div class="pt-3" data-print-footer>
              <slot name="footer" :printed-at="printedAt" />
            </div>
          </td>
        </tr>
      </tfoot>
    </table>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptPrintArea — 列印區塊
 *
 * 包住要印的內容，呼叫 expose 的 print() 只印這一塊（其他畫面在紙上隱藏）。
 * 頁首 / 頁尾插槽在每一頁重複，畫面上預設不顯示；插槽拿得到 printedAt（按下列印的時間）。
 * 紙張、邊界、頁碼、標題等選項同 usePrint。
 */
import { ref, useTemplateRef } from 'vue'
import { usePrint, type PrintOptions } from '../shared/usePrint'

defineOptions({ inheritAttrs: false })

interface ChptPrintAreaProps {
  /** 列印期間的文件標題（另存 PDF 的預設檔名） */
  title?: string
  /** 紙張：'A4'、'letter'、'80mm 200mm'… */
  size?: string
  orientation?: 'portrait' | 'landscape'
  /** 頁面邊界，CSS 寫法 */
  margin?: string
  /** 頁尾右下角印頁碼 */
  pageNumbers?: boolean
  /** 印出背景色 */
  printBackground?: boolean
  /** 列印期間切回淺色 */
  lightTheme?: boolean
  /** 頁首頁尾也顯示在畫面上（預覽用） */
  showOnScreen?: boolean
  /** 列印前呼叫（可以 async）；回傳 false 取消 */
  beforePrint?: () => void | boolean | Promise<void | boolean>
}

const props = withDefaults(defineProps<ChptPrintAreaProps>(), {
  title: undefined,
  size: undefined,
  orientation: undefined,
  margin: undefined,
  pageNumbers: false,
  printBackground: true,
  lightTheme: true,
  showOnScreen: false,
  beforePrint: undefined,
})

const emit = defineEmits<{
  /** 開始列印（beforePrint 通過、對話框打開前） */
  (e: 'print'): void
  /** 列印對話框關閉（不論列印或取消） */
  (e: 'after-print'): void
}>()

const root = useTemplateRef<HTMLElement>('root')
const printedAt = ref(new Date())
const { print: run, printing } = usePrint()

/** 只印這個區塊；overrides 可以臨時覆蓋 props 的選項 */
function print(overrides: PrintOptions = {}): Promise<boolean> {
  return run(root, {
    title: props.title,
    size: props.size,
    orientation: props.orientation,
    margin: props.margin,
    pageNumbers: props.pageNumbers,
    printBackground: props.printBackground,
    lightTheme: props.lightTheme,
    ...overrides,
    beforePrint: async () => {
      const ok = await (overrides.beforePrint ?? props.beforePrint)?.()
      if (ok === false) return false
      printedAt.value = new Date()
      emit('print')
    },
    afterPrint: () => {
      overrides.afterPrint?.()
      emit('after-print')
    },
  })
}

defineExpose({ print, printing })
</script>
