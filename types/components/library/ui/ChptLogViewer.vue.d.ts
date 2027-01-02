import { type LogEntry, type LogLevel } from '../shared/logViewer';
/**
 * ChptLogViewer（CHPT 主題） - 設備日誌檢視器
 *
 * 用途：設備、通訊、排程的即時日誌 —— 幾萬筆也順，只畫看得到的列。
 *   - 等級篩選（顯示各等級筆數）、搜尋並標出關鍵字；寫成 /pattern/i 時是正規式（寫錯時提示並退回一般搜尋）
 *   - 跟隨最新：新紀錄進來時自動捲到底；往上捲就暫停並顯示「N 筆新紀錄」，點一下回到最新
 *   - 往上捲在看的時候，前面的丟掉了、換了等級或搜尋字，看到的那幾筆都留在原位：
 *     停在一筆錯誤上打開「資訊」，前後發生的事就出現在它的上下
 *   - 點一列看完整內容（訊息可能很長、有換行）；複製或下載目前篩選後的紀錄
 *   - 鍵盤：清單一個 Tab 停駐點，↑↓ / PageUp / PageDown / Home / End 移動，Enter 看完整內容，Esc 取消
 *   - 新的 error / fatal 以 aria-live 念出（announceLevels）
 *
 * 筆數上限由呼叫端控制（例如只保留最後 5,000 筆）：元件不會自己丟掉資料。
 * 可以一直加在後面，也可以每次給整份新的：紀錄用 id 認，沒有 id 的看時間、等級、來源與內容。
 */
interface ChptLogViewerProps {
    entries: LogEntry[];
    /** 清單高度（px） */
    height?: number;
    /** 每列高度（px） */
    rowHeight?: number;
    /** 預設顯示的等級 */
    defaultLevels?: LogLevel[];
    /** 預設跟隨最新 */
    defaultFollow?: boolean;
    /** 新紀錄是這些等級時以 aria-live 念出 */
    announceLevels?: LogLevel[];
    /** 時間顯示格式；預設 HH:mm:ss.SSS */
    timeFormat?: ((time: Date) => string) | null;
    /** 下載的檔名（不含副檔名）；預設 log-時間 */
    fileName?: string;
    /** 清單名稱（螢幕閱讀器） */
    label?: string;
}
declare function scrollToEnd(): void;
declare const __VLS_export: import("vue").DefineComponent<ChptLogViewerProps, {
    scrollToEnd: typeof scrollToEnd;
    /** 目前篩選後的紀錄 */
    visibleEntries: () => LogEntry[];
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (entry: LogEntry | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptLogViewerProps> & Readonly<{
    onSelect?: ((entry: LogEntry | null) => any) | undefined;
}>, {
    label: string;
    height: number;
    rowHeight: number;
    fileName: string;
    timeFormat: ((time: Date) => string) | null;
    defaultLevels: LogLevel[];
    defaultFollow: boolean;
    announceLevels: LogLevel[];
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
