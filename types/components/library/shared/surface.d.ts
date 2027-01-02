/**
 * 元素背後實際看到的底色：半透明的疊起來算成一個顏色（固定在旁邊的欄位要蓋住捲過去的內容）
 */
/**
 * 完全透明的顏色（不用畫）。只看 alpha：rgba(r, g, b, 0)、rgb(r g b / 0)。
 * ⚠️ 第一版用「最後一個數字是 0」判斷，把 rgb(234, 179, 0) 這種藍色分量為 0 的黃色也當成透明，圖例色塊不見了
 */
export declare const isTransparent: (color: string) => boolean;
/**
 * 元素背後實際看到的底色（一個不透明的顏色）：往外找到第一個不透明的，路上半透明的疊上去
 * @description 固定在左邊的欄位要蓋住捲過去的內容，又不能看起來像另外貼一塊 —— 卡片不一定是預設的底色，也可能是半透明的
 */
export declare function surfaceBehind(el: Element, fallback?: string): string;
