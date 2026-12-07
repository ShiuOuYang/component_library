<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-permission-demo>
    <div class="flex flex-wrap items-center gap-2 border-b border-stroke-light pb-3">
      <span class="text-sm text-content-secondary">目前身分</span>
      <ChptSegmented v-model="role" :options="roleOptions" aria-label="目前身分" size="sm" />
    </div>

    <div class="mt-3 flex flex-wrap items-center gap-2">
      <h3 class="mr-auto text-sm font-semibold text-content-primary">工單清單</h3>
      <!-- 沒權限：隱藏 -->
      <ChptButton v-can="'order:create'" size="sm" icon="add" data-perm-create>新增工單</ChptButton>
      <!-- 沒權限：停用 -->
      <ChptButton v-can:disable="'order:edit'" size="sm" is-outline icon="edit" data-perm-edit>編輯</ChptButton>
      <!-- 沒權限：不渲染，改顯示提示 -->
      <ChptCan permission="order:delete">
        <ChptButton size="sm" is-outline color="danger" icon="delete" data-perm-delete>刪除</ChptButton>
        <template #fallback>
          <span class="text-xs text-content-tertiary" data-perm-delete-fallback>刪除需要主管權限</span>
        </template>
      </ChptCan>
      <ChptCan :permission="['report:export', 'order:export']">
        <ChptButton size="sm" is-outline color="secondary" icon="download" data-perm-export>匯出</ChptButton>
      </ChptCan>
    </div>

    <ChptCan role="admin">
      <p class="mt-3 rounded-md bg-info-subtle px-3 py-2 text-sm text-info-on-subtle" data-perm-admin>系統管理員：可以看到所有功能。</p>
    </ChptCan>

    <p class="mt-3 text-xs text-content-secondary" data-perm-granted>
      擁有的權限：<code v-for="p in [...checker.granted.value]" :key="p" class="mr-1 rounded bg-surface-tertiary px-1">{{ p }}</code>
    </p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { ChptButton, ChptCan, ChptSegmented, providePermission, vCan } from '@/components/library'

const roleOptions = [
  { label: '作業員', value: 'operator' },
  { label: '品管', value: 'qc' },
  { label: '主管', value: 'leader' },
  { label: '管理員', value: 'admin' },
]
const role = ref('operator')

// 實務上 permissions / roles 來自登入後的使用者資料
const checker = providePermission({
  roles: () => [role.value],
  rolePermissions: {
    operator: ['order:view'],
    qc: ['order:view', 'order:edit', 'report:export'],
    leader: ['order:*', 'report:*'],
    admin: ['*'],
  },
})
</script>
