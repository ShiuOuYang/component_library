export interface PutawayTask {
    id: string;
    /** 物品條碼（料號、批號、棧板號） */
    item: string;
    /** 該放 / 該拿的儲位 */
    location: string;
    /** 顯示名稱 */
    name?: string;
    qty?: number;
    unit?: string;
    done?: boolean;
    doneAt?: number;
    /** 實際放的儲位（改放別處時和 location 不同） */
    actualLocation?: string;
}
/** 儲位與條碼比對用：去頭尾空白、轉大寫、拿掉空白 */
export declare function normalizeCode(code: string): string;
export declare function sameCode(a: string, b: string): boolean;
/** 依物品條碼找任務（先找未完成的） */
export declare function findTaskByItem(tasks: PutawayTask[], code: string): PutawayTask | undefined;
/** 這個儲位還沒完成的任務 */
export declare function openTasksAt(tasks: PutawayTask[], location: string): PutawayTask[];
/** 完成一個任務 */
export declare function completeTask(tasks: PutawayTask[], id: string, actualLocation: string, now?: number): PutawayTask[];
/** 取消完成（放錯了重來） */
export declare function reopenTask(tasks: PutawayTask[], id: string): PutawayTask[];
/** 依儲位排序（字母數字自然排序，例如 A-02 在 A-10 前面），揀貨時照這個順序走 */
export declare function sortByLocation(tasks: PutawayTask[]): PutawayTask[];
