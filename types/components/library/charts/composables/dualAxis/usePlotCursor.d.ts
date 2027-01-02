/**
 * 同一個 X 上各系列的值：內建提示框、鍵盤游標、axis 模式的滑鼠共用
 *
 * 滑鼠指到哪一筆由 useTooltip 記錄（tooltipData）；鍵盤與 axis 模式指的是「某個 X」，
 * 記在這裡的 cursor。兩者最後都整理成同一種內容（hovered），提示框、標記與導引線都從它算出來。
 * @internal
 */
import { type Ref } from 'vue';
import type { ChartDatum, ChartLayer, TooltipItem, TooltipPayload } from '../../types/chart.types';
import { type FacetXKey } from '../faceChart/facetCursor';
import type { DualAxisContext, HoverHandlers } from './context';
/** 資料在圖上的位置（相對繪圖區） */
type Mark = {
    kind: 'point';
    x: number;
    y: number;
} | {
    kind: 'rect';
    x: number;
    y: number;
    w: number;
    h: number;
};
export type CursorMark = Mark & {
    id: string;
    color: string;
    active: boolean;
};
export interface PlotCursorDeps extends HoverHandlers {
    tooltipData: Ref<TooltipPayload | null>;
    tooltipVisible: Ref<boolean>;
    /** 顯示提示框並送出事件；silent 時不送 layer-hover（還是同一筆，只有位置變了） */
    showTooltip: (payload: TooltipPayload, silent?: boolean) => void;
    setCrosshair: (value: number | string | Date | null) => void;
    isLargeLayer: (count: number) => boolean;
    /** 用的是內建提示框（沒有自訂插槽，也沒有自己監聽 tooltip-show） */
    usesBuiltIn: () => boolean;
    /** 給螢幕報讀器的文字 */
    announce: (text: string) => void;
    /** 平移到看得到這個 X */
    revealX: (x: FacetXKey) => void;
}
export declare function usePlotCursor(ctx: DualAxisContext, deps: PlotCursorDeps): {
    tooltipView: import("vue").ComputedRef<{
        x: string;
        rows: {
            label: string;
            color: string;
            text: string;
            active: boolean;
        }[];
        total: null;
        more: number;
    } | {
        x: string;
        rows: TooltipItem<ChartDatum>[];
        total: string | null;
        more: number;
    } | null>;
    cursorView: import("vue").ComputedRef<{
        marks: CursorMark[];
        line: null;
        band: null;
    } | {
        marks: CursorMark[];
        line: null;
        band: {
            x: number;
            w: number;
        };
    } | {
        marks: CursorMark[];
        line: number;
        band: null;
    } | null>;
    handleLayerHover: (event: MouseEvent, data: ChartDatum, layer: ChartLayer, seriesKey?: string, key?: string, items?: () => TooltipItem[]) => void;
    handleLayerLeave: () => void;
    hoverAxisAt: (event: MouseEvent) => boolean;
    clickAxis: () => boolean;
    moveByKey: (key: string) => boolean;
    zoomCenter: () => FacetXKey | null;
    announceView: () => void;
    dismiss: () => boolean;
    leaveKeys: () => void;
    handOver: () => void;
    takeOver: () => void;
};
export {};
