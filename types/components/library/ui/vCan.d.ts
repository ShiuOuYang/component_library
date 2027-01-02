import { type ObjectDirective } from 'vue';
import { type PermissionRequirement } from '../shared/usePermission';
/**
 * v-can - 依權限隱藏或停用元素
 *
 * ```vue
 * <ChptButton v-can="'order:delete'">刪除</ChptButton>                 <!-- 沒權限：隱藏 -->
 * <ChptButton v-can:disable="'order:edit'">編輯</ChptButton>           <!-- 沒權限：停用 -->
 * <div v-can.all="['order:edit', 'order:approve']">…</div>            <!-- 全部都要有 -->
 * ```
 * - 權限來自上層的 providePermission（和 usePermission / ChptCan 同一份），權限改變時即時更新
 * - 隱藏：display: none（不是移除元素，元素狀態會保留）；要完全不渲染改用 ChptCan 或 v-if="can(...)"
 * - 停用：button / input / select / textarea / fieldset 設 disabled；其他元素設 aria-disabled 和 inert
 * - 沒權限的元素會帶 data-can-denied，方便寫樣式或測試
 *
 * 全域註冊：app.directive('can', vCan)；在 <script setup> 裡 import { vCan } 即可直接用。
 */
export type CanBinding = PermissionRequirement;
export declare const vCan: ObjectDirective<HTMLElement, CanBinding>;
