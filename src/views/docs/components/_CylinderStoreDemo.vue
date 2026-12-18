<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-cyl-demo>
    <p class="text-xs text-content-secondary">廠務課管理三個氣瓶存放區。試著把乙炔入庫到氧氣所在的 A 區、關掉某支氣瓶的「已固定」，或把空瓶退回供應商，看各區的警示如何變化。</p>
    <ChptCylinderStore v-model="cylinders" :zones="zones" :gases="gases" title="廠務氣瓶存放區" />
  </div>
</template>

<script setup>
/* 文件示範：氣瓶管理 */
import { ref } from 'vue'
import { ChptCylinderStore } from '@/components/library'

const DAY = 86_400_000
const now = Date.now()
const gases = [
  { id: 'O2', name: '氧氣', gasClass: 'oxidizer' },
  { id: 'C2H2', name: '乙炔', gasClass: 'flammable' },
  { id: 'LPG', name: '液化石油氣', gasClass: 'flammable' },
  { id: 'N2', name: '氮氣', gasClass: 'inert' },
  { id: 'AR', name: '氬氣', gasClass: 'inert' },
  { id: 'NH3', name: '氨氣', gasClass: 'toxic' },
]
const zones = [
  { id: 'ox', name: 'A 區・助燃氣體', capacity: 6 },
  { id: 'fl', name: 'B 區・可燃氣體', capacity: 4, allow: ['flammable', 'inert'] },
  { id: 'in', name: 'C 區・惰性氣體', allow: ['inert'] },
]
const c = (id, gas, gasClass, zone, status, extra = {}) => ({ id, gas, gasClass, zone, status, secured: true, capOn: status !== 'inUse', receivedAt: now - 20 * DAY, ...extra })
const cylinders = ref([
  c('OX-0101', 'O2', 'oxidizer', 'ox', 'full'),
  c('OX-0102', 'O2', 'oxidizer', 'ox', 'inUse'),
  c('OX-0087', 'O2', 'oxidizer', 'ox', 'empty', { emptyAt: now - 3 * DAY }),
  c('AC-0033', 'C2H2', 'flammable', 'fl', 'full'),
  c('AC-0029', 'C2H2', 'flammable', 'fl', 'inUse', { secured: false }),
  c('LP-0210', 'LPG', 'flammable', 'fl', 'full', { capOn: false }),
  c('N2-1180', 'N2', 'inert', 'in', 'full'),
  c('N2-1102', 'N2', 'inert', 'in', 'empty', { emptyAt: now - 45 * DAY }),
  c('AR-0410', 'AR', 'inert', 'in', 'inUse'),
])
</script>
