/**
 * useOperator - 目前作業員（刷卡登入的人）
 *
 * 工站電腦常是共用的：誰刷識別證就以誰的名義報工、點檢、簽核。
 * 同一個 storageKey 在整個頁面共用同一份狀態（頁首徽章與工站畫面看到的是同一個人），
 * 預設存在 localStorage：重新整理不用再刷一次，其他分頁登出也會同步。
 *
 * const { operator, login, logout } = useOperator()
 * submit({ ...report, operatorId: operator.value?.id })
 */
import { type ComputedRef } from 'vue';
export interface Operator {
    /** 工號 */
    id: string;
    /** 顯示名稱 */
    name: string;
    /** 職稱、站別、權限等級 */
    role?: string;
    /** 大頭照網址 */
    avatar?: string;
    [key: string]: any;
}
export interface OperatorSession {
    operator: Operator;
    /** 登入時間（epoch 毫秒） */
    since: number;
}
export type OperatorLogoutReason = 'manual' | 'scan' | 'switch' | 'idle';
export interface UseOperatorOptions {
    /** localStorage 的 key；false 不保存、也不與其他元件共用（預設 'chpt-operator'） */
    storageKey?: string | false;
    /** 保存的登入多久後失效（毫秒，例如一班 12 小時）；0 不限（預設） */
    maxAge?: number;
}
export interface UseOperatorReturn {
    /** 目前作業員；沒人登入時為 null */
    operator: ComputedRef<Operator | null>;
    /** 登入時間（epoch 毫秒） */
    since: ComputedRef<number | null>;
    loggedIn: ComputedRef<boolean>;
    /** 以這個人登入（取代目前的人） */
    login: (operator: Operator) => void;
    /** 登出 */
    logout: () => void;
}
export declare const OPERATOR_STORAGE_KEY = "chpt-operator";
export declare function useOperator(options?: UseOperatorOptions): UseOperatorReturn;
/** 測試用：清掉共用狀態 */
export declare function resetOperatorStores(): void;
