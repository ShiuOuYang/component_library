import { type ComputedRef, type MaybeRefOrGetter } from 'vue';
import { type ShiftInfo, type ShiftOptions, type ShiftSpec, type ShiftState } from './shift';
/**
 * useShift — 目前班別（會隨時間更新）
 *
 * 看板、報工畫面、交接班提醒：現在是哪一班、還剩多久、生產日是哪天。
 * - 每 interval（預設 1 秒）更新一次；給 now 時以 now 為準、不自己跑（模擬、回放、測試）
 * - onChange：換班（含下班、上班）時呼叫一次，可用來提醒交接、重新載入本班資料
 */
export interface UseShiftOptions<S extends ShiftSpec = ShiftSpec> extends Omit<ShiftOptions, 'dayStart'> {
    shifts: MaybeRefOrGetter<readonly S[]>;
    /** 指定時間；給了就不自己更新 */
    now?: MaybeRefOrGetter<Date | number | null | undefined>;
    /** 更新間隔 ms，預設 1000 */
    interval?: number;
    /** 生產日從幾點開始 'HH:mm'，預設最早一班的開始時間 */
    dayStart?: MaybeRefOrGetter<string | undefined>;
    /** 換班時呼叫（current 為 null 表示下班） */
    onChange?: (current: ShiftInfo<S> | null, previous: ShiftInfo<S> | null) => void;
}
export interface UseShiftReturn<S extends ShiftSpec = ShiftSpec> {
    /** 現在時間 */
    now: ComputedRef<Date>;
    state: ComputedRef<ShiftState<S>>;
    /** 目前的班；非上班時間為 null */
    current: ComputedRef<ShiftInfo<S> | null>;
    next: ComputedRef<ShiftState<S>['next']>;
    /** 生產日 'YYYY-MM-DD'（非上班時間算下一班的） */
    productionDate: ComputedRef<string>;
    /** 停止自動更新 */
    stop: () => void;
}
export declare function useShift<S extends ShiftSpec = ShiftSpec>(options: UseShiftOptions<S>): UseShiftReturn<S>;
