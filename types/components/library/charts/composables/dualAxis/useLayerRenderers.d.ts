import type { LayerRendererDeps } from './context';
import type { DualAxisContext } from './context';
export declare function useLayerRenderers(ctx: DualAxisContext, deps: LayerRendererDeps): {
    renderStackedBars: () => void;
    renderLines: () => void;
    renderScatter: () => void;
    renderTriggerLines: () => void;
};
