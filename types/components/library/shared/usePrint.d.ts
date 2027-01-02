/**
 * usePrint — 只印畫面上的某一塊
 *
 * window.print() 印的是整頁：側欄、頂列、按鈕、Toast 都會一起印出來。
 * usePrint 在列印期間把「目標區塊到 <body> 這條路徑以外的兄弟元素」用 @media print 藏起來，
 * 解開路徑上的捲動 / 固定高度，讓長表格可以完整分頁，印完再全部還原。
 *
 * - 深色模式：列印期間自動切回淺色（瀏覽器預設不印背景，深色會變成白紙淺字）
 * - 紙張：size / orientation / margin 寫進 @page；pageNumbers 在頁尾加「第 n 頁，共 m 頁」
 * - title：列印期間換掉 document.title（存成 PDF 時的預設檔名）
 * - beforePrint：可以先載入資料、展開收合區塊；回傳 false 取消列印
 *
 * 用法：
 * ```ts
 * const report = ref<HTMLElement>()
 * const { print, printing } = usePrint({ size: 'A4', orientation: 'landscape' })
 * print(report, { title: `日報-${date}` })
 * ```
 * 分頁控制用 Tailwind：`break-before-page`、`break-inside-avoid`；只在紙上出現用 `hidden print:block`。
 */
import { type ComponentPublicInstance, type MaybeRefOrGetter, type Ref } from 'vue';
export type PrintTarget = Element | ComponentPublicInstance | string | null | undefined;
export interface PrintOptions {
    /** 列印期間的文件標題；也是「另存為 PDF」的預設檔名 */
    title?: string;
    /** 紙張大小：'A4'、'A5'、'letter'、'80mm 200mm'（標籤 / 收據）…；不給由使用者在對話框選 */
    size?: string;
    /** 方向；不給由使用者在對話框選 */
    orientation?: 'portrait' | 'landscape';
    /** 頁面邊界，CSS 寫法：'12mm'、'10mm 12mm' */
    margin?: string;
    /** 頁尾右下角印頁碼（Chrome 131+、Safari 18.2+ 支援；不支援的瀏覽器忽略） */
    pageNumbers?: boolean;
    /** 印出背景色（狀態色塊、標籤底色），預設 true */
    printBackground?: boolean;
    /** 列印期間切回淺色主題，預設 true */
    lightTheme?: boolean;
    /** 列印前呼叫（可以 async）；回傳 false 取消 */
    beforePrint?: () => void | boolean | Promise<void | boolean>;
    /** 列印對話框關閉後呼叫（不論列印或取消，瀏覽器分不出來） */
    afterPrint?: () => void;
}
export interface UsePrintReturn {
    /** 列印目標區塊；不給 / null 印整頁。回傳 false 代表沒有印（正在列印中、beforePrint 取消、找不到目標） */
    print: (target?: MaybeRefOrGetter<PrintTarget>, options?: PrintOptions) => Promise<boolean>;
    /** 列印流程進行中（beforePrint 到對話框關閉） */
    printing: Readonly<Ref<boolean>>;
}
/** 依語系組出 @page 頁碼的 content：「第 " counter(page) " 頁…」 */
export declare function pageNumberContent(format: (page: string, total: string) => string): string;
/** 依選項產生 @page 規則 */
export declare function pageCss(options: PrintOptions, pageNumberFormat?: (page: string, total: string) => string, area?: boolean): string;
export declare function usePrint(defaults?: PrintOptions): UsePrintReturn;
export default usePrint;
