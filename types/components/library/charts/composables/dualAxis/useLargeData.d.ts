import type { ChartDatum, ChartLayer } from '../../types/chart.types';
import { type BoundDatum, type LargeHitStore, type RectBatch } from './types';
import type { AxisHover, HoverHandlers } from './context';
import type { DualAxisContext } from './context';
export declare function useLargeData(ctx: DualAxisContext, deps: HoverHandlers & AxisHover): {
    beginCanvasFrame: () => void;
    isLargeLayer: (count: number) => boolean;
    projectPoints: (data: ChartDatum[], xPos: (d: ChartDatum) => number | undefined, yPos: (d: ChartDatum) => number) => {
        px: Float32Array;
        py: Float32Array;
    };
    drawPointsOnCanvas: (layer: ChartLayer, data: ChartDatum[], px: Float32Array, py: Float32Array, options: {
        color: string;
        radius: number;
        opacity: number;
    }) => void;
    createRectBatch: (n: number, colors: string[], withSeries: boolean) => RectBatch;
    drawRectsOnCanvas: (layer: ChartLayer, batch: RectBatch, count: number) => void;
    registerLargeHits: (store: LargeHitStore) => void;
    hoverLargeAt: (event: MouseEvent) => boolean;
    largeHitAt: (event: MouseEvent) => {
        kind: LargeHitStore["kind"];
        bound: BoundDatum;
    } | null;
    clearLargeHover: (emitLeave?: boolean) => void;
    onSvgMouseMove: (event: MouseEvent) => void;
    onSvgMouseLeave: () => void;
    onSvgClick: (event: MouseEvent) => void;
    disposeLargeData: () => void;
};
