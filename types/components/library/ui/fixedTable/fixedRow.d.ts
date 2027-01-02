import { type PropType } from 'vue';
import type { RowSlots } from '../../shared/useRowSlots';
import type { ChptFixedTableColumn, ChptFixedTableRow } from '../ChptFixedTable.vue';
/** 要畫的一欄 */
export interface ShownColumn {
    column: ChptFixedTableColumn;
    /** 固定著的，離左邊多遠（px）；沒有固定的是 0 */
    left: number;
}
/** 這一格的文字 */
export declare const cellText: (column: ChptFixedTableColumn, row: ChptFixedTableRow) => string;
/**
 * ChptFixedTable 的一列。
 *
 * ✅ 一列一個元件：打字、捲動、打開篩選時，畫過的列不用再比一次
 */
export declare const FixedRow: import("vue").DefineComponent<import("vue").ExtractPropTypes<{
    row: {
        type: PropType<ChptFixedTableRow>;
        required: true;
    };
    /** 第幾列 */
    index: {
        type: NumberConstructor;
        required: true;
    };
    columns: {
        type: PropType<readonly ShownColumn[]>;
        required: true;
    };
    cellClass: {
        type: StringConstructor;
        required: true;
    };
    /** 外面給的 `td-欄位` 插槽 */
    from: {
        type: PropType<RowSlots>;
        required: true;
    };
}>, () => import("vue").VNode<import("vue").RendererNode, import("vue").RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<import("vue").ExtractPropTypes<{
    row: {
        type: PropType<ChptFixedTableRow>;
        required: true;
    };
    /** 第幾列 */
    index: {
        type: NumberConstructor;
        required: true;
    };
    columns: {
        type: PropType<readonly ShownColumn[]>;
        required: true;
    };
    cellClass: {
        type: StringConstructor;
        required: true;
    };
    /** 外面給的 `td-欄位` 插槽 */
    from: {
        type: PropType<RowSlots>;
        required: true;
    };
}>> & Readonly<{}>, {}, {}, {}, {}, string, import("vue").ComponentProvideOptions, true, {}, any>;
