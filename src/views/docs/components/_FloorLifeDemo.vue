<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-floor-life-demo>
    <form class="flex flex-wrap items-end gap-2" @submit.prevent="addReel">
      <div class="w-44"><ChptInput v-model="newId" full-width size="sm" label="料盤號" placeholder="例如 REEL-0099" /></div>
      <div class="w-52"><ChptSelect v-model="newMsl" :options="mslOptions" size="sm" label="MSL 等級" /></div>
      <ChptButton size="sm" type="submit" icon="add" :disabled="!newId.trim()">加入管控</ChptButton>
      <span class="mx-1 hidden h-8 w-px bg-stroke-light sm:block" aria-hidden="true" />
      <ChptButton size="sm" is-outline icon="fast_forward" data-demo-floor-forward @click="forward(1)">時間快轉 1 小時</ChptButton>
      <ChptButton size="sm" is-outline icon="fast_forward" @click="forward(24)">快轉 1 天</ChptButton>
    </form>
    <ChptFloorLife ref="life" v-model="items" operator="王小明" removable @expire="log(`${$event.id} 到期`)" @warn="log(`${$event.id} 快到期`)" />
    <p v-if="message" class="text-sm text-content-secondary" data-demo-floor-log>{{ message }}</p>
  </div>
</template>

<script setup>
/* 文件示範：SMT 線邊的 MSL 料盤與錫膏。「快轉」把事件時間往前推，等同時間過去 */
import { ref } from 'vue'
import { ChptButton, ChptFloorLife, ChptInput, ChptSelect, MSL_FLOOR_LIFE } from '@/components/library'

const H = 3_600_000
const now = Date.now()
const items = ref([
  { id: 'REEL-0012', label: 'MCU 32-bit', msl: '3', location: 'SMT-1', limitHours: MSL_FLOOR_LIFE['3'], events: [{ type: 'open', at: now - 140 * H }] },
  { id: 'REEL-0031', label: 'BGA DDR4', msl: '5a', location: 'SMT-2', limitHours: MSL_FLOOR_LIFE['5a'], events: [{ type: 'open', at: now - 23 * H }] },
  { id: 'REEL-0047', label: 'QFN PMIC', msl: '4', location: '乾燥櫃 B', limitHours: MSL_FLOOR_LIFE['4'], events: [{ type: 'open', at: now - 30 * H }, { type: 'store', at: now - 10 * H }] },
  { id: 'PASTE-221', label: '錫膏 SAC305（回溫後）', location: 'SMT-1', limitHours: 12, events: [{ type: 'open', at: now - 2 * H }] },
])
const mslOptions = ['2a', '3', '4', '5', '5a'].map((v) => ({ label: `MSL ${v}（${MSL_FLOOR_LIFE[v]} 小時）`, value: v }))
const newId = ref('')
const newMsl = ref('3')
const message = ref('')
const life = ref(null)

function addReel() {
  const id = newId.value.trim().toUpperCase()
  if (!id || items.value.some((i) => i.id === id)) return
  items.value = [...items.value, { id, msl: newMsl.value, limitHours: MSL_FLOOR_LIFE[newMsl.value], events: [] }]
  newId.value = ''
}
function forward(hours) {
  items.value = items.value.map((i) => ({ ...i, events: i.events.map((e) => ({ ...e, at: e.at - hours * H })) }))
  life.value?.refresh()
}
function log(text) {
  message.value = `${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`
}
</script>
