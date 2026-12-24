<template>
  <div class="min-w-0 rounded-md bg-surface-primary p-3">
    <h3 class="mb-2 text-sm font-semibold text-content-primary">{{ title }}</h3>
    <ul v-if="rows.length" class="divide-y divide-stroke-light" :aria-label="title">
      <li v-for="row in rows" :key="row" class="flex items-center justify-between gap-3 py-2 text-sm text-content-primary">
        {{ row }}
        <ChptButton size="sm" is-outline color="secondary" icon="delete" :aria-label="`刪除 ${row}`" @click="rows = rows.filter((r) => r !== row)">刪除</ChptButton>
      </li>
    </ul>
    <ChptButton v-else size="sm" is-outline icon="restart_alt" @click="rows = [...ALL]">重新載入</ChptButton>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { ChptButton, useKeepFocus } from '@/components/library'

const props = defineProps({ title: { type: String, required: true }, keep: { type: Boolean, default: false } })
const ALL = ['冷焊', '空焊', '偏移', '短路']
const rows = ref([...ALL])
if (props.keep) useKeepFocus()
</script>
