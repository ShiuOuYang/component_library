/**
 * 鍵值對的工具（ChptKeyValueEditor 用，也可單獨使用）
 *
 * - parseKeyValueText：把貼上的多行文字拆成鍵值對，每行一組，`key=value`、`key: value`、`key<Tab>value` 都可以
 *   （從 Excel 複製兩欄、從 .env / .ini / HTTP 標頭貼上）
 * - toKeyValueObject / fromKeyValueObject：陣列與物件互轉（送 API 時常常要物件）
 */
export interface KeyValueItem {
    key: string;
    value: string;
}
/** 每行一組；空白行略過；沒有分隔符號的行只有 key */
export declare function parseKeyValueText(text: string): KeyValueItem[];
/** 陣列 → 物件；空的 key 略過，重複的 key 以後面的為準 */
export declare function toKeyValueObject(items: readonly KeyValueItem[] | null | undefined): Record<string, string>;
/** 物件 → 陣列；非字串的值轉成字串（null / undefined 變空字串） */
export declare function fromKeyValueObject(obj: Readonly<Record<string, any>> | null | undefined): KeyValueItem[];
/** 重複的 key（去頭尾空白、不分大小寫時可設 ignoreCase）→ 這些列的索引 */
export declare function duplicateKeyIndexes(items: readonly KeyValueItem[], ignoreCase?: boolean): Set<number>;
