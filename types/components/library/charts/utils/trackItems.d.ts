/**
 * 資料定時更新後，原本第幾筆現在是第幾筆。
 *
 * 很多圖的選取、縮放範圍記的是「第幾筆」。看板每次抓回來的資料往前推一筆（只留最近 50 筆）
 * 或重新排過之後，同一個數字指的就是別筆了。這裡依序認：
 *
 * 1. 同一個物件（在原本的陣列上增減、重排）
 * 2. 名稱、編號或時間相同，而且不重複
 * 3. 整段往前推了幾筆：舊資料的結尾就是新資料的開頭（一直往後加、只留最近幾筆都是這種）
 * 4. 內容一樣的；有好幾個時取離原本位置最近的
 * 5. 只有名稱一樣的（同名的不只一個）；沒有名稱的看 stay
 */
export interface ItemIdentity<T> {
    /** 這一筆的名稱、編號或時間；沒有時回傳 null */
    id: (item: T) => unknown;
    /** 其他看得出是同一筆的內容；同名或沒有名稱時用來分辨 */
    mark: (item: T) => unknown;
    /** 沒有名稱、內容也找不到時留在同一個位置（依序排的數值：最後一點還在變動，位置就是它的身分） */
    stay?: boolean;
}
/** 把舊的索引換成新的；已經不在的是 null */
export type ItemMover = (indices: readonly number[]) => (number | null)[];
/** 一列資料的內容：只看直接寫在上面的值，巢狀的物件略過 */
export declare function rowMark(row: unknown): string;
export declare function trackItems<T>(before: readonly T[], after: readonly T[], identity: ItemIdentity<T>): ItemMover;
/** 記住的是那一筆本身（不是第幾筆）時：它在新的資料裡是第幾筆，不在了是 -1 */
export declare function findItem<T>(item: T, list: readonly T[], identity: ItemIdentity<T>): number;
/**
 * 連續選取的一段（依序是第幾筆）：更新後從第幾筆到第幾筆
 *
 * 中間多了新的一起算進來，一端不見了就縮到還在的。全部不在了，或重新排過、中間夾了原本沒選的，
 * 就不是同一段了，回傳 null。round：頭尾相連的圖，可以從最後一筆接到第一筆。
 */
export declare function moveSpan(move: ItemMover, members: readonly number[], before: number, after: number, round?: boolean): [number, number] | null;
/** 用名稱當每一個的 key：同名的後面加上它是第幾個 */
export declare function uniqueKeys(names: readonly unknown[]): string[];
