<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-lm-demo>
    <p class="text-xs text-content-secondary">
      點批號模擬掃描。規則：同料號、日期相差 14 天內、合併後最多 5,000 pcs。試試凍結批、不同料號，或日期差太多的批。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">批號</span>
      <ChptButton v-for="l in Object.values(db)" :key="l.lot" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-lm-lot="l.lot" @click="lm?.scan(l.lot)">
        {{ l.lot }}<span class="ml-1 text-xs text-content-tertiary">{{ l.qty }}</span>
      </ChptButton>
    </div>
    <ChptLotMerge
      ref="lm"
      v-model="lots"
      :lookup="lookup"
      :max-span-days="14"
      :max-qty="5000"
      :merge-id="(ls) => `MG-${ls[0].lot}`"
      unit="pcs"
      title="尾數併批"
      :listen="false"
      @merge="(r) => (last = r)"
    />
    <p v-if="last" class="text-xs text-content-secondary" data-demo-lm-last>merge 事件：{{ last.lot }}，來源 {{ last.sources.map((s) => s.lot).join('、') }}</p>
  </div>
</template>

<script setup>
/* 文件示範：同料號的零星批合成一批 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptLotMerge } from '@/components/library'

const db = {
  'LT-1201': { lot: 'LT-1201', part: 'RES-10K-0402', qty: 1800, date: '2026-12-01', expiry: '2028-12-01' },
  'LT-1204': { lot: 'LT-1204', part: 'RES-10K-0402', qty: 2200, date: '2026-12-04', expiry: '2028-11-20' },
  'LT-1209': { lot: 'LT-1209', part: 'RES-10K-0402', qty: 1500, date: '2026-12-09', expiry: '2028-12-09' },
  'LT-1128': { lot: 'LT-1128', part: 'RES-10K-0402', qty: 600, date: '2026-11-10' },
  'LT-1206': { lot: 'LT-1206', part: 'RES-10K-0402', qty: 400, date: '2026-12-06', held: true },
  'LT-C330': { lot: 'LT-C330', part: 'CAP-33P-0402', qty: 900, date: '2026-12-03' },
}
const lookup = async (code) => {
  await new Promise((r) => setTimeout(r, 250))
  return db[code.toUpperCase()] ?? null
}
const lots = ref([])
const last = ref(null)
const lm = useTemplateRef('lm')
</script>
