import { type Ref } from 'vue';
export interface UseTouchHoverOptions {
    /** 收起提示（沒有提示時不要送出事件） */
    clear: () => void;
    /** 手指左右滑到新的位置；給的話圖面要設 touch-action: pan-y（class 用 touch-pan-y） */
    follow?: (event: PointerEvent) => void;
    /** 會開提示框的元素（CSS 選擇器）。給的話，游標移到圖上的空白處、手指點空白處也會收起來 */
    marks?: string;
    /**
     * 會換新的資料。用游標位置算指到哪裡的圖（收 mousemove）要給：滑鼠停著、資料換了，照現在的畫面再算一次。
     * 每個圖形各自收 mouseenter 的不用，瀏覽器會自己補送
     */
    data?: () => unknown;
    /** 更新後圖形要動多久（毫秒）才到新的位置。照畫面上的圖形找指到哪一個的要給，動完再算一次 */
    settle?: () => number;
}
/** 手指或觸控筆；沒有停在圖上方的狀態，離開螢幕就算離開元素 */
export declare const isTouch: (event: PointerEvent) => boolean;
/**
 * 提示框什麼時候收起來，以及觸控螢幕上怎麼看：點一下打開、左右滑著看每一點、點圖以外的地方收起來
 *
 * 手指點一下之後，瀏覽器會補送 mousemove 與 click，所以用滑鼠事件寫的提示框點一下就會出現；少的是
 *  - 收起來：iOS 只有點到另一個可以按的東西時才送 mouseleave，點空白處提示框會一直留著
 *  - 左右滑：手指按著移動時沒有滑鼠事件，要從 pointermove 來。把回傳的 onPointermove 掛在收 mousemove 的同一個元素上
 *
 * 標記只有 mouseenter、整張圖才有 mouseleave 的圖要給 marks：不然游標移到空白處，上一個標記的提示框會一直留著
 *
 * 圖比外面左右捲的容器寬時，左右滑是捲容器，不跟（見 useSideScroll）
 *
 * 看板定時更新時，滑鼠停在圖上沒動：給 data 的話，更新後說明的是游標底下現在的那一個；
 * 鍵盤、手指打開的還是同一項，由各圖自己跟
 */
export declare function useTouchHover(target: Ref<HTMLElement | null | undefined>, options: UseTouchHoverOptions): {
    onPointermove: (event: PointerEvent) => void;
};
