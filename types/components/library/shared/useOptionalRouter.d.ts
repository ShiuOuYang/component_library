import { type ComputedRef } from 'vue';
import type { RouteLocationNormalizedLoaded, Router } from 'vue-router';
/**
 * useOptionalRouter — 讓元件在「沒有安裝 vue-router」的環境下也能運作
 *
 * 組件庫裡的導覽類元件（TabNavigation / PageSwitcher）原本直接呼叫
 * useRouter() / useRoute()。那等於強制使用端一定要有 router 實例，
 * 而且在沒有 router 的情境（Storybook、單元測試、純表單頁）會拿到
 * undefined 後直接爆掉。
 *
 * - 有 router → 照常使用
 * - 沒有 router → router / route 為 null，元件改走 props + emit 的受控模式
 *
 * 從 app.use(router) 掛在應用程式上的 $router 拿，不從 vue-router 引入任何東西（型別除外）：
 * 🔧 原本用它匯出的注入鍵，專案沒有安裝 vue-router 時，連打包都過不了，「可選」並不成立。
 */
export declare function useOptionalRouter(): {
    router: Router | null;
    route: RouteLocationNormalizedLoaded | null;
    hasRouter: ComputedRef<boolean>;
    currentPath: ComputedRef<string>;
};
export default useOptionalRouter;
