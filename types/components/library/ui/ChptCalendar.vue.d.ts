/**
 * ChptCalendar（CHPT 主題） - 月曆
 *
 * 兩種用途：
 *   - 預設（大格子）：排程、值班表、每日產量 —— 用 #date-cell 插槽在每一天放內容
 *   - compact：小月曆，只拿來選日期（放在側欄、卡片裡）
 *
 * 值用 'YYYY-MM-DD' 字串（valueType="date" 時改用 Date），一律以本地時區計算，
 * 避免 new Date('2026-09-01') 被當成 UTC 午夜、在 UTC+8 以外的時區差一天。
 *
 * 無障礙照 WAI-ARIA grid（日期選擇器的月曆）：
 *   - 整個月曆只有一個 Tab 停駐點（目前聚焦的那天）
 *   - ← → 前後一天、↑ ↓ 前後一週、Home / End 本週頭尾、
 *     PageUp / PageDown 上 / 下個月、Shift+PageUp / PageDown 上 / 下一年、Enter / Space 選取
 *   - 今天帶 aria-current="date"，選取的帶 aria-selected；每格有完整日期給螢幕閱讀器
 *   - 年月標題是 live region：切換月份時會唸出來
 */
interface ChptCalendarProps {
    /** v-model：選取的日期 */
    modelValue?: string | Date | null;
    /** v-model:month：顯示的月份 'YYYY-MM'（不綁時由元件自己管理） */
    month?: string;
    /** 一週從星期幾開始（0 = 星期日） */
    firstDayOfWeek?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    /** 不能選的日期 */
    disabledDate?: (date: Date) => boolean;
    /** 小月曆 */
    compact?: boolean;
    /** 顯示「今天」按鈕 */
    showToday?: boolean;
    /** v-model 的型別 */
    valueType?: 'string' | 'date';
}
declare var __VLS_1: {
    year: number;
    month: number;
}, __VLS_9: {
    date: Date;
    dateString: string;
    day: number;
    isToday: boolean;
    isSelected: boolean;
    inMonth: boolean;
};
type __VLS_Slots = {} & {
    header?: (props: typeof __VLS_1) => any;
} & {
    'date-cell'?: (props: typeof __VLS_9) => any;
};
declare const __VLS_base: import("vue").DefineComponent<ChptCalendarProps, {
    /** 跳到某一天所在的月份（不改選取值） */
    goTo: (value: string | Date) => void;
}, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {} & {
    select: (date: Date, dateString: string) => any;
    "update:modelValue": (value: string | Date) => any;
    "update:month": (value: string) => any;
}, string, import("vue").PublicProps, Readonly<ChptCalendarProps> & Readonly<{
    onSelect?: ((date: Date, dateString: string) => any) | undefined;
    "onUpdate:modelValue"?: ((value: string | Date) => any) | undefined;
    "onUpdate:month"?: ((value: string) => any) | undefined;
}>, {
    month: string;
    modelValue: string | Date | null;
    compact: boolean;
    firstDayOfWeek: 0 | 1 | 2 | 3 | 4 | 5 | 6;
    disabledDate: (date: Date) => boolean;
    showToday: boolean;
    valueType: "string" | "date";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, false, {}, any>;
declare const __VLS_export: __VLS_WithSlots<typeof __VLS_base, __VLS_Slots>;
declare const _default: typeof __VLS_export;
export default _default;
type __VLS_WithSlots<T, S> = T & {
    new (): {
        $slots: S;
    };
};
