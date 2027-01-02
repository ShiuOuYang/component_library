export type LabelExpected = string | number | RegExp | ((value: string) => boolean);
export interface LabelField {
    key: string;
    /** 顯示名稱 */
    label: string;
    /** 應有的值：字串（不分大小寫、去頭尾空白）、數字（數值相等）、正規表示式或判斷函式 */
    expected: LabelExpected;
    /** 顯示用的應有值（expected 是函式或正規表示式時建議給） */
    display?: string;
    ai?: string;
    prefix?: string;
    match?: RegExp;
    /** 沒掃到也可以通過 */
    optional?: boolean;
}
export type LabelFieldStatus = 'pending' | 'match' | 'mismatch';
export type LabelVerifyStatus = 'pending' | 'pass' | 'fail';
export interface LabelFieldResult {
    field: LabelField;
    value: string | null;
    status: LabelFieldStatus;
}
export interface LabelVerifyResult {
    status: LabelVerifyStatus;
    items: LabelFieldResult[];
    mismatched: LabelFieldResult[];
    /** 還沒掃到的必要欄位 */
    missing: LabelFieldResult[];
}
export interface LabelExtractOptions {
    /** 掃描槍用來代替 GS 的字元 */
    separator?: string;
}
/** 從一個條碼取出各欄位的值；對不上任何欄位時回傳空陣列 */
export declare function extractLabelValues(code: string, fields: LabelField[], options?: LabelExtractOptions): Array<{
    key: string;
    value: string;
}>;
/** 一個欄位的值對不對 */
export declare function compareLabelValue(expected: LabelExpected, value: string): boolean;
/** 比對所有欄位：有任何不符為 fail；必要欄位都掃到且相符為 pass；否則 pending */
export declare function verifyLabel(fields: LabelField[], values: Record<string, string>): LabelVerifyResult;
