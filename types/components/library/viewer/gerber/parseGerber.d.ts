/**
 * Gerber RS-274X 解析器
 *
 * 只做「文字 → 指令陣列」，不碰 DOM，因此可以單獨測試。
 * 這是 tracespace 解析失敗時的回退路徑，也是 Gerber 檔實際渲染的來源之一。
 */
import type { MoveCommand, ParsedGerber } from './gerber.types';
/**
 * 檔案有沒有宣告自己的座標格式（%FS… 參數塊）。
 *
 * 這是能不能交給 tracespace 的判斷依據。@tracespace/plotter 5.0.0-alpha.0
 * 的 plot() 會在多次呼叫之間殘留狀態（apertures、座標格式等），所以同一
 * 個 session 內連續畫多個圖層時，後面的圖層可能吃到前面的設定。
 *
 * 實測的污染範圍剛好止於「檔案自己有沒有宣告格式」：有宣告 %FS 的檔案，
 * 冷啟動與接在別的檔案後面畫，結果完全相同；沒宣告的檔案才會被污染，
 * 而那種檔案本來也不是合法的 Gerber（tracespace 也算不出尺寸）。
 * 因此只有自帶格式的檔案才走 tracespace，其餘交給手動解析器。
 */
export declare function declaresCoordinateFormat(text: string): boolean;
/**
 * 解析 Gerber 檔內容。
 *
 * 座標是模態的：沒寫的軸沿用上一個值，因此解析時必須逐行維護當前位置。
 * D01 需要「畫之前」的位置當起點，所以每次更新座標前先留一份 prevX/prevY。
 */
export declare function parseGerber(text: string): ParsedGerber;
/**
 * 只取出 D02 移動軌跡。
 *
 * tracespace 的 ImageTree 不保留提筆移動（那不是要畫出來的圖形），但檢視器
 * 的「D02 軌跡」功能需要它。因此走 tracespace 渲染的圖層若要顯示軌跡，
 * 就額外用手動解析器掃一次原始檔，只留下 move 指令。
 */
export declare function extractMovePaths(text: string): MoveCommand[];
