import type { BrushDeps } from './context';
import type { DualAxisContext } from './context';
export declare function useBrushZoom(ctx: DualAxisContext, deps: BrushDeps): {
    renderBrush: () => void;
    handleResetZoom: () => void;
};
