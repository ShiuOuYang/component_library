/** 可以用 Tab 走到的元素；排除 disabled、tabindex="-1" 與隱藏的 input */
export declare const FOCUSABLE: string;
/**
 * 元素是否對使用者可見。
 *
 * 不用 offsetWidth / offsetHeight 判斷：那是從「排版結果」反推可見性，
 * 在沒有排版引擎的環境（jsdom、SSR hydration 前、尚未 layout 的容器）
 * 所有元素都會被當成不可見，焦點陷阱於是靜默失效。
 * 改為直接檢查造成隱藏的原因，並往上檢查祖先的 display: none。
 * 附帶好處：Tab 的處理路徑不再需要讀取會觸發 reflow 的 offset* 屬性。
 */
export declare function isVisible(el: Element, container: Element): boolean;
export declare function getFocusable(container: HTMLElement): HTMLElement[];
