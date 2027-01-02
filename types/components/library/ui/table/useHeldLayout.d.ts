/**
 * useHeldLayout — 篩選面板開著時，表格的欄寬、高度、上面那一排條件先不變
 *
 * 勾了一項之後列變少，欄寬會重新分配、頁面會變短，按鈕跑掉，面板也跟著跑：接著要勾的就不在手指底下了。
 *
 * 🔧 收起來也不能馬上恢復：開著的時候按別欄的篩選鈕，按下去焦點離開、面板就先收了。
 *    這時候版面一動，放開時已經不在剛剛按的那顆按鈕上，瀏覽器不會送出 click，那一欄打不開
 */
export interface HeldLayout {
    /** 哪一欄的面板 */
    key: string;
    /** 每一欄多寬：前面的勾選、展開欄，接著是資料欄 */
    widths: number[];
    height: number;
    /** 上面那一排條件多高 */
    chips: number;
}
export declare function useHeldLayout(parts: {
    head: () => HTMLElement | null;
    box: () => HTMLElement | null;
    chips: () => HTMLElement | null;
}): {
    held: import("vue").ShallowRef<HeldLayout | null, HeldLayout | null>;
    hold: (key: string, open: boolean) => void;
    drop: () => void;
};
