<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-so-demo>
    <p class="text-xs text-content-secondary">選區域，依類別填觀察到的安全與不安全行為次數。有不安全行為時一定要寫說明；下方會彙總各類別的安全行為比例，並標出最需要加強的類別。</p>
    <ChptSafetyObservation v-model="records" :areas="areas" observer="工安 吳" title="本週行為觀察" />
  </div>
</template>

<script setup>
/* 文件示範：安全行為觀察 */
import { ref } from 'vue'
import { ChptSafetyObservation } from '@/components/library'

const areas = ['沖壓區', '組裝線', '倉庫', '化學品倉', '維修工場']
const now = Date.now()
const c = (ppe, position, tools, procedure, housekeeping) => ({ ppe, position, tools, procedure, housekeeping })
const s = (safe, atRisk) => ({ safe, atRisk })
const records = ref([
  { id: 'SO-DEMO-001', at: now - 2 * 86_400_000, area: '倉庫', task: '堆高機取貨', counts: c(s(3, 0), s(2, 2), s(4, 0), s(3, 1), s(1, 1)), feedback: true, note: '彎腰搬箱、通道有棧板' },
  { id: 'SO-DEMO-002', at: now - 86_400_000, area: '沖壓區', task: '換模', counts: c(s(5, 1), s(3, 0), s(4, 1), s(2, 0), s(2, 0)), feedback: false, note: '未戴護目鏡；用手扶模具' },
])
</script>
