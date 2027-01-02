import { type Ref } from 'vue';
/**
 * 固定寬度的圖（沒有開 autoResize）放在左右捲的容器裡：圖比容器寬時在圖上標 data-side-scroll，
 * 手指在圖上左右滑就交給容器捲（見 utils/sideScroll.ts）。沒有觸控螢幕時不做事
 *
 * 瀏覽器在手指碰到的那一刻就決定要不要捲，所以要先標好，不能等手指動了才看。
 *
 * @returns check：再看一次。容器的樣式改變時沒有通知，圖被碰到時順便看，下一次就是對的
 */
export declare function useSideScroll(target: Readonly<Ref<HTMLElement | null | undefined>>): {
    check: () => void;
};
