/**
 * 檢視器（Gerber、PCB）的圖層開關：使用者按過的，資料更新重建圖層時留著
 *
 * 用圖層名稱認。外面自己改了那一層的 visible 就照外面的；換了一塊板子（reset）全部重來。
 */
export interface LayerToggles {
    /** 重建圖層時：這一層要不要顯示；given 是外面給的 */
    shown: (key: string, given: boolean) => boolean;
    /** 使用者按了 */
    choose: (key: string, visible: boolean) => void;
    reset: () => void;
}
export declare function createLayerToggles(): LayerToggles;
