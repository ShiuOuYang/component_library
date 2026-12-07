<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-title-badge-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline icon="notifications_active" @click="unread++">收到一則通知</ChptButton>
      <ChptButton size="sm" is-outline icon="add" @click="unread += 50">收到 50 則</ChptButton>
      <ChptButton size="sm" is-outline icon="done_all" :disabled="!unread" @click="unread = 0">全部已讀</ChptButton>
    </div>
    <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
      <dt class="text-content-secondary">未讀</dt>
      <dd class="tabular-nums text-content-primary" data-title-badge-count>{{ unread }}</dd>
      <dt class="text-content-secondary">分頁標題</dt>
      <dd class="break-all font-mono text-content-primary" data-title-badge-title>{{ title }}</dd>
    </dl>
    <p class="text-sm text-content-secondary">
      看瀏覽器分頁：標題前面多了數字、網站圖示右上角多了紅點。有未讀時切到別的分頁，標題會和「⚠ 新警報」交替。
    </p>
  </div>
</template>

<script setup>
/* 文件示範：直接改這個文件頁的分頁標題與圖示；離開這一段（元件卸載）時還原 */
import { ref } from 'vue'
import { ChptButton, useTitleBadge } from '@/components/library'

const unread = ref(0)
const { title } = useTitleBadge(unread, { favicon: { showCount: true }, attention: '⚠ 新警報' })
</script>
