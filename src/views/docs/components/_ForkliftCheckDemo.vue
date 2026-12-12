<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-fk-demo>
    <p class="text-xs text-content-secondary">點車號模擬掃描，輸入小時表後逐項點檢。煞車、喇叭、貨叉鏈條是關鍵項目，不合格會停用這台車；3 號車已停用，按「放行」模擬維修完成。2 號車快到保養時數（試試輸入 2000）。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="f in fleet" :key="f.id" size="sm" is-outline color="secondary" icon="qr_code_scanner" :data-demo-fk="f.id" @click="fc?.scan(f.id)">{{ f.id }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-fk-reset @click="reset()">重來</ChptButton>
    </div>
    <ChptForkliftCheck ref="fc" v-model="log" v-model:fleet="fleet" :items="items" operator="D05" title="早班班前點檢" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：堆高機班前點檢 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptForkliftCheck } from '@/components/library'

const items = [
  { id: 'brake', label: '煞車／手煞車', critical: true, hint: '踩到底不會沉，手煞車拉起車不滑動' },
  { id: 'horn', label: '喇叭與倒車警示', critical: true },
  { id: 'chain', label: '貨叉與鏈條', critical: true, hint: '貨叉無裂痕，鏈條無鬆脫、斷節' },
  { id: 'tyre', label: '輪胎', hint: '無破損、異物' },
  { id: 'light', label: '頭燈、方向燈' },
  { id: 'battery', label: '電瓶電量與接頭', hint: '電量 30% 以上，接頭無腐蝕' },
]
const initialFleet = () => [
  { id: 'FL-01', name: '1 號車', model: '電動 2.5 噸', hours: 1520.4, serviceAt: 2000 },
  { id: 'FL-02', name: '2 號車', model: '電動 1.5 噸', hours: 1988, serviceAt: 2000 },
  { id: 'FL-03', name: '3 號車', model: '柴油 3 噸', hours: 6420, lockedOut: true, lockReason: '點檢不合格：煞車／手煞車' },
]
const fleet = ref(initialFleet())
const log = ref([])
const fc = useTemplateRef('fc')
function reset() {
  fc.value?.cancel()
  fleet.value = initialFleet()
  log.value = []
}
</script>
