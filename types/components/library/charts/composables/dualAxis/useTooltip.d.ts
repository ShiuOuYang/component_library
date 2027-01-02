import type { ChartDatum, ChartLayer, TooltipItem, TooltipPayload, TooltipPosition } from '../../types/chart.types';
import type { DualAxisContext } from './context';
export declare function useTooltip(ctx: DualAxisContext): {
    tooltipData: import("vue").ShallowRef<TooltipPayload<ChartDatum> | null, TooltipPayload<ChartDatum> | null>;
    tooltipVisible: import("vue").Ref<boolean, boolean>;
    showTooltip: (payload: TooltipPayload, silent?: boolean) => void;
    handleLayerHover: (event: MouseEvent, data: ChartDatum, layer: ChartLayer, seriesKey?: string, key?: string, items?: () => TooltipItem[]) => void;
    handleLayerLeave: () => void;
    buildTooltipPosition: (event: MouseEvent) => TooltipPosition;
};
