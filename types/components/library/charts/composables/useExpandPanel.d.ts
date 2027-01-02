import { type Ref } from 'vue';
export interface ExpandPanelOptions {
    /** 留在原位的外框 */
    root: Readonly<Ref<HTMLElement | null>>;
    /** 會搬出去的內容 */
    panel: Readonly<Ref<HTMLElement | null>>;
    /** 放大後先聚焦哪裡（收合鈕） */
    initialFocus: () => HTMLElement | null | undefined;
    close: () => void;
}
/**
 * 放大檢視：把內容搬到自己那一層的上面、蓋滿整個視窗
 *
 * - 用 Teleport 搬 DOM，圖表不會重新掛載：選取、縮放、捲過的範圍都留著
 * - 搬去的容器放在「自己所在的那一層」正後面，而不是 body 的最後面：
 *   在對話框裡放大會蓋過對話框；放大後再打開的對話框、提示框仍然在上面（不管它們在頁面上寫在前或後）
 * - 在全螢幕的看板裡放大時放在看板裡面（見 overlayTarget.ts），進出全螢幕時跟著換
 * - 焦點困在裡面、背景不捲動、關閉後焦點回到原處
 *
 * @param wanted 要不要放大
 */
export declare function useExpandPanel(wanted: Readonly<Ref<boolean>>, options: ExpandPanelOptions): {
    open: Ref<boolean, boolean>;
    layer: import("vue").ShallowRef<HTMLElement | null, HTMLElement | null>;
    zIndex: Ref<number, number>;
    reserved: Ref<number, number>;
};
