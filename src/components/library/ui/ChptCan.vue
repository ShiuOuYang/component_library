<template>
  <slot v-if="allowed" />
  <slot v-else name="fallback" />
</template>

<script setup lang="ts">
/**
 * ChptCan — 依權限決定要不要渲染
 *
 * ```vue
 * <ChptCan permission="order:delete">
 *   <ChptButton color="danger">刪除</ChptButton>
 * </ChptCan>
 *
 * <ChptCan :permission="['report:export', 'report:*']">
 *   <ChptExportMenu … />
 *   <template #fallback><span>需要匯出權限，請洽系統管理員</span></template>
 * </ChptCan>
 * ```
 * - 權限來自上層的 providePermission（同 usePermission）；權限改變時即時切換
 * - 沒權限時完全不渲染預設插槽（元件不會建立、不會打 API）；有 fallback 插槽就顯示它
 * - all：多個權限全部都要有（預設有其中一個即可）
 * - role：改用角色判斷（和 permission 一起給時兩者都要符合）
 * - not：反過來，沒有權限時才顯示（例如「申請權限」按鈕）
 */
import { computed } from 'vue'
import { usePermission, type PermissionRequirement } from '../shared/usePermission'

defineOptions({ name: 'ChptCan' })

const props = withDefaults(
  defineProps<{
    /** 需要的權限：一個、多個，或自訂判斷函式 */
    permission?: PermissionRequirement
    /** 多個權限時全部都要有 */
    all?: boolean
    /** 需要的角色（陣列：有其中一個） */
    role?: string | string[]
    /** 反過來：不符合時才顯示 */
    not?: boolean
  }>(),
  { permission: undefined, all: false, role: undefined, not: false },
)

defineSlots<{
  default?: () => unknown
  fallback?: () => unknown
}>()

const checker = usePermission()

const allowed = computed(() => {
  const okPermission = props.permission == null || checker.can(props.permission, props.all ? 'all' : 'any')
  const okRole = props.role == null || checker.hasRole(props.role)
  const ok = okPermission && okRole
  return props.not ? !ok : ok
})
</script>
