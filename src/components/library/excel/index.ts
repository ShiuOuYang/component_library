/**
 * library/excel — Excel 領域元件
 */
export { default as ChptExcelEditor } from './ChptExcelEditor.vue'
export { default as ChptExcelExporter } from './ChptExcelExporter.vue'
export { default as ChptExcelUploader } from './ChptExcelUploader.vue'
export { default as ChptImportWizard } from './ChptImportWizard.vue'
export type { ImportContext, ImportSummary } from './ChptImportWizard.vue'

// 匯出成 .xlsx 要 xlsx-js-style，跟 Excel 元件同一個入口（只匯出 CSV 的 exportCsv 在 core.ts）
export { default as ChptExportMenu } from '../ui/ChptExportMenu.vue'
export type { ChptExportMenuProps } from '../ui/ChptExportMenu.vue'
export { exportXlsx, exportXlsxBlob } from '../shared/exportXlsx'
export type { ExportXlsxOptions } from '../shared/exportXlsx'

// ===== 型別 =====
export type { ExcelSummary } from './editor/summary'
export type {
  ExporterColumn as ExcelExporterColumn,
  ExporterCellStyle as ExcelExporterCellStyle,
  ExporterSize as ExcelExporterSize,
  ExporterVariant as ExcelExporterVariant,
} from './ChptExcelExporter.vue'
