<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-hold-button-demo>
    <div class="flex flex-wrap items-center gap-3">
      <ChptHoldButton label="報廢這批" icon="delete_forever" done-label="已報廢" @confirm="log('報廢這批')" @cancel="onCancel" />
      <ChptHoldButton label="清除計數" icon="restart_alt" color="warning" :duration="1000" @confirm="log('清除計數')" @cancel="onCancel" />
      <ChptHoldButton label="解除安全鎖" icon="lock_open" color="primary" size="lg" :duration="3000" @confirm="log('解除安全鎖')" @cancel="onCancel" />
    </div>
    <div class="max-w-sm">
      <ChptHoldButton label="強制結單" icon="task_alt" color="success" block size="sm" @confirm="log('強制結單')" @cancel="onCancel" />
    </div>
    <p class="text-sm text-content-secondary" data-hold-button-demo-log>{{ last }}</p>
  </div>
</template>

<script setup>
/* 文件示範：放開太早只記錄進度，按滿才算 */
import { ref } from 'vue'
import { ChptHoldButton } from '@/components/library'

const last = ref('按住任一顆按鈕（滑鼠、手指，或用 Tab 移過去按住空白鍵）。')
function log(what) {
  last.value = `✓ ${what}（${new Date().toTimeString().slice(0, 8)}）`
}
function onCancel(p) {
  last.value = `放開太早：只按了 ${Math.round(p * 100)}%`
}
</script>
