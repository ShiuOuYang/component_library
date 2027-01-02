/**
 * labelSheet - 整張標籤紙的排版計算（ChptLabelSheet 使用，也可單獨用來產生 PDF / 標籤機資料）
 *
 * 單位一律是 mm。一張紙 = columns x rows 格，依列（由左到右、由上到下）編號 0 起。
 * 用過一部分的標籤紙可以從第 N 格開始印（startAt），前面的格子留空。
 */
export interface LabelSheetLayout {
    /** 紙張寬 / 高（mm） */
    pageWidth: number;
    pageHeight: number;
    /** 每列幾張、幾列 */
    columns: number;
    rows: number;
    /** 單張標籤寬 / 高（mm） */
    labelWidth: number;
    labelHeight: number;
    /** 第一張標籤左上角離紙張邊緣（mm） */
    marginTop: number;
    marginLeft: number;
    /** 標籤之間的間距（mm） */
    gapX: number;
    gapY: number;
}
export type LabelSheetPreset = 'a4-3x8' | 'a4-2x7' | 'a4-4x10' | 'a4-2x4' | 'a4-3x11' | 'letter-3x10';
/** 常見的標籤紙規格（尺寸以 mm 標示，買紙時對照包裝上的格數與標籤尺寸） */
export declare const LABEL_SHEET_PRESETS: Record<LabelSheetPreset, LabelSheetLayout>;
export type LabelSheetProblem = 'invalid' | 'overflowX' | 'overflowY';
export interface LabelCell<T> {
    /** 這一格要印的資料；留空的格子為 null */
    item: T | null;
    /** 第幾份（copies > 1 時，0 起） */
    copy: number;
    /** 資料在 items 裡的位置；留空為 -1 */
    index: number;
    /** 這張紙上的第幾格（0 起） */
    slot: number;
    row: number;
    column: number;
    /** 左上角位置（mm） */
    x: number;
    y: number;
    /** startAt 之前跳過的格子（已經用掉的標籤） */
    skipped: boolean;
}
export interface LabelSheetPage<T> {
    /** 第幾頁（0 起） */
    page: number;
    cells: LabelCell<T>[];
}
export interface PaginateOptions {
    /** 第一頁從第幾格開始（0 起；前面的格子已經用掉） */
    startAt?: number;
    /** 每筆資料印幾份（相鄰排列） */
    copies?: number;
}
/** 取得版面：預設名稱或自訂物件 */
export declare function resolveLabelLayout(layout: LabelSheetLayout | LabelSheetPreset | string): LabelSheetLayout;
/** 一張紙幾格 */
export declare function labelSheetCapacity(layout: LabelSheetLayout): number;
/** 版面有沒有問題：數值不合理、橫向 / 直向超出紙張（容許 0.5 mm 誤差） */
export declare function validateLabelSheet(layout: LabelSheetLayout): LabelSheetProblem[];
/** 第 slot 格的位置（mm） */
export declare function labelPosition(layout: LabelSheetLayout, slot: number): {
    row: number;
    column: number;
    x: number;
    y: number;
};
/**
 * 把資料排到一張張標籤紙上：每頁都列出所有格子（沒用到的 item 為 null），方便預覽畫出空白格。
 * 沒有資料時仍回傳一頁（顯示空白紙與跳過的格子）。
 */
export declare function paginateLabels<T>(items: readonly T[], layout: LabelSheetLayout, options?: PaginateOptions): LabelSheetPage<T>[];
