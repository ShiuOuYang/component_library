import { type ObjectDirective } from 'vue';
/**
 * v-loading - 區塊載入遮罩指令
 *
 * 不想多包一層元素時用：<div v-loading="loading">、<div v-loading="{ loading, text: '讀取中', delay: 300 }">。
 * 和 ChptLoading 相同：元素 aria-busy、半透明遮罩加 Spinner、delay 之後才顯示遮罩、遮罩出現時原本的子元素 inert。
 *
 * 元素是 position: static 時會改成 relative（遮罩要靠它定位）。
 * 遮罩出現後才加進去的子元素不會被 inert —— 內容會在載入中變動時改用 ChptLoading。
 *
 * 全域註冊：app.directive('loading', vLoading)；在 <script setup> 裡 import { vLoading } 即可直接用。
 */
export interface LoadingOptions {
    loading: boolean;
    /** 遮罩上的文字 */
    text?: string;
    /** 載入超過幾毫秒才顯示遮罩 */
    delay?: number;
}
export type LoadingBinding = boolean | LoadingOptions;
export declare const vLoading: ObjectDirective<HTMLElement, LoadingBinding>;
