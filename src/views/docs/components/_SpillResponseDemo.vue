<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-spill-demo>
    <p class="text-xs text-content-secondary">化學品倉庫的洩漏應變卡。選「異丙醇」輸入 3 L 看小量處理步驟；改選「鹽酸 35%」輸入 5 L 會變成大量洩漏，需撤離通報。</p>
    <ChptSpillResponse v-model="active" v-model:history="history" :chemicals="chemicals" operator="安衛 王" title="化學品倉庫 B 區" />
  </div>
</template>

<script setup>
/* 文件示範：化學品洩漏應變 */
import { ref } from 'vue'
import { ChptSpillResponse } from '@/components/library'

const chemicals = [
  { id: 'IPA', name: '異丙醇', classes: ['flammable'] },
  { id: 'HCL', name: '鹽酸 35%', classes: ['acid', 'toxic'] },
  { id: 'NAOH', name: '氫氧化鈉溶液 30%', classes: ['base'] },
  { id: 'H2O2', name: '過氧化氫 30%', classes: ['oxidizer'] },
  { id: 'NA', name: '金屬鈉', classes: ['waterReactive'] },
  { id: 'OIL', name: '切削油', classes: ['general'] },
]
const active = ref(null)
const history = ref([])
</script>
