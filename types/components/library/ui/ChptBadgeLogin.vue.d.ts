import { type Operator, type OperatorLogoutReason } from '../shared/useOperator';
/**
 * ChptBadgeLogin（CHPT 主題） - 刷卡登入
 *
 * 共用工站電腦：作業員用掃描槍刷識別證就登入，不用打帳號密碼。
 * - 不需要點輸入框：整頁監聽掃描（useScanListener），人手按鍵不受影響；`pattern` 只接受識別證格式，掃到其他條碼不理會
 * - `resolve(code)` 由父層查詢工號（可回傳 Promise），找不到回傳 null
 * - 已登入時別人刷卡：先確認要不要換人（再刷一次也算確認）；刷自己的卡登出
 * - `idleTimeout` 閒置自動登出，最後 60 秒顯示倒數
 * - 登入狀態存在 localStorage（`storageKey`），重新整理、其他分頁都看得到；`useOperator()` 在任何地方取得目前作業員
 */
export type BadgeLoginError = 'unknown' | 'invalid' | 'failed';
interface ChptBadgeLoginProps {
    /** 依刷到的號碼查詢作業員；找不到回傳 null */
    resolve: (code: string) => Operator | null | undefined | Promise<Operator | null | undefined>;
    /** 識別證號碼格式；不符合的掃描不理會、手動輸入顯示錯誤 */
    pattern?: RegExp;
    /** localStorage 的 key；false 不保存（預設 'chpt-operator'） */
    storageKey?: string | false;
    /** 保存的登入多久後失效（毫秒）；0 不限 */
    maxAge?: number;
    /** 閒置多久自動登出（毫秒）；0 不登出 */
    idleTimeout?: number;
    /** 已登入時別人刷卡，先確認再換人 */
    confirmSwitch?: boolean;
    /** 整頁監聽掃描槍；同一頁有好幾個時只讓一個監聽（例如頁首的 inline 版設 false） */
    listen?: boolean;
    /** 刷自己的卡登出 */
    scanToLogout?: boolean;
    /** 顯示手動輸入工號（卡片版） */
    manual?: boolean;
    /** 登入、登出、錯誤的提示音 */
    sound?: boolean;
    variant?: 'card' | 'inline';
    label?: string;
    disabled?: boolean;
}
declare function login(next: Operator): void;
declare function logout(reason?: OperatorLogoutReason): void;
declare function lookup(raw: string, source?: 'scan' | 'manual'): Promise<void>;
declare const __VLS_export: import("vue").DefineComponent<ChptBadgeLoginProps, {
    /** 查詢並登入（等同刷卡 / 手動輸入） */
    lookup: typeof lookup;
    login: typeof login;
    logout: typeof logout;
    operator: import("vue").ComputedRef<Operator | null>;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    error: (code: string, reason: BadgeLoginError) => any;
    switch: (next: Operator, previous: Operator) => any;
    logout: (operator: Operator, reason: OperatorLogoutReason) => any;
    login: (operator: Operator) => any;
}, string, import("vue").PublicProps, Readonly<ChptBadgeLoginProps> & Readonly<{
    onError?: ((code: string, reason: BadgeLoginError) => any) | undefined;
    onSwitch?: ((next: Operator, previous: Operator) => any) | undefined;
    onLogout?: ((operator: Operator, reason: OperatorLogoutReason) => any) | undefined;
    onLogin?: ((operator: Operator) => any) | undefined;
}>, {
    disabled: boolean;
    label: string;
    pattern: RegExp;
    idleTimeout: number;
    manual: boolean;
    variant: "card" | "inline";
    sound: boolean;
    storageKey: string | false;
    maxAge: number;
    confirmSwitch: boolean;
    listen: boolean;
    scanToLogout: boolean;
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const _default: typeof __VLS_export;
export default _default;
