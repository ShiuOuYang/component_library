import { type ShiftInfo, type ShiftSpec } from '../shared/shift';
/**
 * ChptShiftClock（CHPT 主題） - 班別時鐘
 *
 * 看板角落、報工畫面頁首：現在是哪一班、幾點到幾點、還剩多久、生產日是哪天、下一班是誰。
 * - 跨午夜的夜班自動處理；過了午夜仍顯示前一天的生產日（dayStart、dayNaming 可調）
 * - 班別有 end 時，下班到下一班之間顯示「非上班時間」與下一班開始的倒數
 * - variant="inline" 一行版，放頁首或工具列
 * - announce：換班時報讀（例如「現在是夜班」）；@change 可用來提醒交接、重新載入本班資料
 */
interface ChptShiftClockProps {
    /** 班別：[{ name: '早班', start: '08:00', end?: '17:00', color?: '#22c55e' }] */
    shifts: ShiftSpec[];
    /** 指定時間（模擬、回放）；不給時用目前時間並每秒更新 */
    now?: Date | number | null;
    /** 生產日從幾點開始 'HH:mm'，預設最早一班的開始時間 */
    dayStart?: string;
    /** 生產日以開始那天（預設）或結束那天命名 */
    dayNaming?: 'start' | 'end';
    /** 時鐘顯示秒 */
    showSeconds?: boolean;
    /** card 卡片；inline 一行 */
    variant?: 'card' | 'inline';
    /** 名稱（例如產線），放進無障礙名稱 */
    label?: string;
    /** 換班時報讀 */
    announce?: boolean;
}
declare const __VLS_export: import("vue").DefineComponent<ChptShiftClockProps, {}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    change: (current: ShiftInfo<ShiftSpec> | null, previous: ShiftInfo<ShiftSpec> | null) => any;
}, string, import("vue").PublicProps, Readonly<ChptShiftClockProps> & Readonly<{
    onChange?: ((current: ShiftInfo<ShiftSpec> | null, previous: ShiftInfo<ShiftSpec> | null) => any) | undefined;
}>, {
    label: string;
    now: Date | number | null;
    showSeconds: boolean;
    variant: "card" | "inline";
    dayStart: string;
    announce: boolean;
    dayNaming: "start" | "end";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
