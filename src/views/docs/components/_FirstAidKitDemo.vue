<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-aid-demo>
    <p class="text-xs text-content-secondary">組裝線 A 的急救箱月檢。OK 繃不夠、燙傷膏已過期、生理食鹽水快到期。按「全部補齊」看補充與換新，或用 −／＋ 記錄取用後再儲存。</p>
    <ChptFirstAidKit v-model="kit" v-model:logs="logs" operator="護理師 林" title="組裝線急救箱" />
  </div>
</template>

<script setup>
/* 文件示範：急救箱藥品效期 */
import { ref } from 'vue'
import { ChptFirstAidKit } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const kit = ref({
  id: 'KIT-A',
  location: '組裝線 A 柱位 C3',
  checkedAt: now - 32 * DAY,
  checkedBy: '護理師 林',
  items: [
    { id: 'gauze', name: '無菌紗布 4×4', required: 10, qty: 10, unit: '片', expires: now + 420 * DAY, shelfDays: 1095 },
    { id: 'band', name: 'OK 繃', required: 20, qty: 12, unit: '片' },
    { id: 'tape', name: '透氣膠帶', required: 2, qty: 2, unit: '卷' },
    { id: 'saline', name: '生理食鹽水 20 ml', required: 6, qty: 6, unit: '支', expires: now + 12 * DAY, shelfDays: 730 },
    { id: 'burn', name: '燙傷藥膏', required: 1, qty: 1, unit: '條', expires: now - 5 * DAY, shelfDays: 730 },
    { id: 'glove', name: '拋棄式手套', required: 4, qty: 4, unit: '雙' },
    { id: 'iodine', name: '優碘棉棒', required: 10, qty: 8, unit: '支', expires: now + 200 * DAY, shelfDays: 730 },
  ],
})
const logs = ref([{ id: 'FA-D-001', kit: 'KIT-A', at: now - 32 * DAY, changes: { band: -3 }, by: '護理師 林', note: '處理擦傷' }])
</script>
