import { type Ref } from 'vue';
import type { SavedView } from '../ui/ChptSavedViews.vue';
export interface UseSavedViewsReturn<S = unknown> {
    views: Ref<SavedView<S>[]>;
    active: Ref<string | null>;
}
export declare function useSavedViews<S = unknown>(key: string, builtin?: SavedView<S>[]): UseSavedViewsReturn<S>;
export default useSavedViews;
