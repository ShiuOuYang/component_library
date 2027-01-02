import { type PropType, type VNode } from 'vue';
type SpaceSize = 'xs' | 'sm' | 'md' | 'lg' | number;
declare const _default: typeof __VLS_export;
export default _default;
declare const __VLS_export: import("vue").DefineComponent<import("vue").ExtractPropTypes<{
    direction: {
        type: PropType<"horizontal" | "vertical">;
        default: string;
    };
    /** 間距：xs / sm / md / lg 或 px 數字；陣列為 [水平, 垂直]（換行時的列距） */
    size: {
        type: PropType<SpaceSize | [SpaceSize, SpaceSize]>;
        default: string;
    };
    /** 對齊（交錯軸） */
    align: {
        type: PropType<"start" | "center" | "end" | "baseline" | "stretch">;
        default: undefined;
    };
    /** 主軸分布 */
    justify: {
        type: PropType<"start" | "center" | "end" | "between">;
        default: undefined;
    };
    /** 超出寬度時換行（只對水平有效） */
    wrap: {
        type: BooleanConstructor;
        default: boolean;
    };
    /** 撐滿父層寬度 */
    block: {
        type: BooleanConstructor;
        default: boolean;
    };
}>, () => VNode<import("vue").RendererNode, import("vue").RendererElement, {
    [key: string]: any;
}>, {}, {}, {}, import("vue").ComponentOptionsMixin, import("vue").ComponentOptionsMixin, {}, string, import("vue").PublicProps, Readonly<import("vue").ExtractPropTypes<{
    direction: {
        type: PropType<"horizontal" | "vertical">;
        default: string;
    };
    /** 間距：xs / sm / md / lg 或 px 數字；陣列為 [水平, 垂直]（換行時的列距） */
    size: {
        type: PropType<SpaceSize | [SpaceSize, SpaceSize]>;
        default: string;
    };
    /** 對齊（交錯軸） */
    align: {
        type: PropType<"start" | "center" | "end" | "baseline" | "stretch">;
        default: undefined;
    };
    /** 主軸分布 */
    justify: {
        type: PropType<"start" | "center" | "end" | "between">;
        default: undefined;
    };
    /** 超出寬度時換行（只對水平有效） */
    wrap: {
        type: BooleanConstructor;
        default: boolean;
    };
    /** 撐滿父層寬度 */
    block: {
        type: BooleanConstructor;
        default: boolean;
    };
}>> & Readonly<{}>, {
    size: SpaceSize | [SpaceSize, SpaceSize];
    block: boolean;
    align: "stretch" | "center" | "start" | "end" | "baseline";
    direction: "horizontal" | "vertical";
    wrap: boolean;
    justify: "between" | "center" | "start" | "end";
}, {}, {}, {}, string, import("vue").ComponentProvideOptions, true, {}, any>;
