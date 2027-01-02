import type { ChartDatum, ChartLayer } from '../../types/chart.types';
import type { HighlightMark } from './types';
import type { DualAxisContext } from './context';
export declare function useHighlight(ctx: DualAxisContext): {
    renderHighlight: () => void;
    registerPointHighlights: (layer: ChartLayer, data: ChartDatum[], xPos: (d: ChartDatum) => number | undefined, yPos: (d: ChartDatum) => number, color: string, radius: number) => void;
    addHighlightSource: (find: (target: string) => HighlightMark[]) => void;
    resetHighlightSources: () => void;
};
