/**
 * 切換按鈕的共用樣式（Tailwind class 字串）。
 *
 * 用法：一排 <button :aria-pressed="..."> 放在有外框的群組裡（`inline-flex overflow-hidden rounded-md border`），
 * 選中的那顆用 `aria-pressed` 變成強調色。和 ChptSegmented 的差別：這裡是工具列上的篩選 / 檢視切換，
 * 按鈕高度較小、跟著文字寬度，也不需要 radiogroup 的方向鍵行為。
 */
/**
 * 選到時是實心底色的那一種（藍底白字）。焦點框跟底色一樣是藍的，畫在裡面等於沒畫：裡圈再多一圈白線。
 * 搭配 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus
 */
export declare const SOLID_SELECTED = "bg-accent-solid text-content-on-solid focus-visible:shadow-[inset_0_0_0_4px_rgb(var(--t-content-on-solid))]";
/** 分段式切換按鈕（群組外框由呼叫端提供） */
export declare const SEGMENT_BUTTON = "h-7 px-2.5 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus bg-surface-primary text-content-secondary hover:bg-surface-secondary aria-pressed:bg-accent-subtle aria-pressed:text-accent-on-subtle";
