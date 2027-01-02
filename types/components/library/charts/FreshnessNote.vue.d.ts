import { type TimeInput } from '../shared/relativeTime';
/**
 * 資料更新時間：「3 分鐘前更新」；太久沒更新時改成警示（圖示與文字，不只靠顏色）
 *
 * ChptKpiCard 與 ChptChartFrame 內部使用，沒有匯出。父層用 v-if 決定要不要放 ——
 * 掛載後才訂閱共用時鐘，沒有給時間的卡片就不會每 30 秒重算一次
 */
type __VLS_Props = {
    updatedAt: TimeInput;
    /** 超過幾分鐘算過時；不給時不判斷 */
    staleAfter?: number | null;
};
declare const __VLS_export: import("vue").DefineComponent<__VLS_Props, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<__VLS_Props> & Readonly<{}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
