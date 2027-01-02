import type { DualAxisContext } from './context';
export declare function useFrameRenderers(ctx: DualAxisContext): {
    renderGrid: () => void;
    renderAxes: () => void;
    renderTitle: () => void;
    renderLegend: () => void;
};
