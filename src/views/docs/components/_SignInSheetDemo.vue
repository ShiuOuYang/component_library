<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-si-demo>
    <p class="text-xs text-content-secondary">點工號模擬刷卡。示範把開始時間設在 3 分鐘後，按「快轉 10 分鐘」之後再簽到就會算遲到；也可以點「未到」的人代簽。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in [...roster.slice(0, 4), { id: 'V-101', name: '訪客' }]" :key="p.id" size="sm" is-outline color="secondary" icon="badge" :data-demo-si="p.id" @click="si?.scan(p.id)">{{ p.id }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="fast_forward" data-demo-si-ff @click="startAt -= 600_000">快轉 10 分鐘</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-si-reset @click="reset">重來</ChptButton>
    </div>
    <ChptSignInSheet ref="si" v-model="records" :roster="roster" :start-at="startAt" :grace-minutes="5" :resolve-name="(id) => (id === 'V-101' ? '供應商訪客' : null)" title="ESD 年度複訓" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：訓練簽到 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptSignInSheet } from '@/components/library'

const roster = [
  { id: 'E1024', name: '王小明', dept: '組裝' },
  { id: 'E1031', name: '林美華', dept: '品保' },
  { id: 'E1047', name: '陳志強', dept: '組裝' },
  { id: 'E1052', name: '黃淑芬', dept: '包裝' },
  { id: 'E1066', name: '張家豪', dept: '測試' },
  { id: 'E1078', name: '李怡君', dept: '品保' },
]
const startAt = ref(Date.now() + 180_000)
const records = ref([])
const si = useTemplateRef('si')
function reset() {
  records.value = []
  startAt.value = Date.now() + 180_000
}
</script>
