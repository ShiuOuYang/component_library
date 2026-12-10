<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-qual-demo>
    <div class="flex flex-wrap gap-2">
      <span class="w-full text-xs text-content-secondary">模擬刷卡：</span>
      <ChptButton v-for="p in people" :key="p.id" size="sm" :is-outline="operator?.id !== p.id" icon="badge" @click="operator = p">{{ p.name }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="logout" :disabled="!operator" @click="operator = null">登出</ChptButton>
    </div>
    <ChptQualificationGate
      :operator="operator"
      :skills="operator ? skills[operator.id] : {}"
      :requirements="requirements"
      station="SMT-3 回焊爐"
      allow-override
      @confirm="() => log(`${operator.name} 開始作業`)"
      @override="(r) => log(`呼叫主管放行 ${operator.name}（${r.blocking.length} 項不符）`)"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-qual-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：三個人刷卡上 SMT-3 */
import { ref } from 'vue'
import { ChptButton, ChptQualificationGate } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const people = [
  { id: 'E1024', name: '王小明' },
  { id: 'E1187', name: '林雅婷' },
  { id: 'E1302', name: '陳志豪' },
]
const requirements = [
  { skill: 'reflow', name: '回焊爐操作', level: 3 },
  { skill: 'esd', name: 'ESD 防護證照', level: 1 },
  { skill: 'ipc610', name: 'IPC-A-610 目檢', level: 2 },
  { skill: 'aoi', name: 'AOI 判讀', level: 2, required: false },
]
const skills = {
  E1024: { reflow: { level: 4 }, esd: { level: 1, expiresAt: now + 300 * DAY }, ipc610: { level: 3, expiresAt: now + 500 * DAY }, aoi: 3 },
  E1187: { reflow: { level: 3 }, esd: { level: 1, expiresAt: now + 12 * DAY }, ipc610: { level: 2, expiresAt: now + 200 * DAY } },
  E1302: { reflow: { level: 2 }, esd: { level: 1, expiresAt: now - 3 * DAY }, ipc610: { level: 3, expiresAt: now + 90 * DAY }, aoi: 1 },
}
const operator = ref(null)
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 4))
</script>
