<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-seal-demo>
    <p class="text-xs text-content-secondary">出貨課在月台上封時登錄櫃號與封條；到貨端切到「到貨核對」，選擇出貨單並掃描實際封條（核對時不顯示應有的號碼，避免照抄）。試著少掃一個封條或輸入不同櫃號看異常判定。</p>
    <ChptTrailerSeal v-model="records" operator="張組長" title="月台封條管理" />
  </div>
</template>

<script setup>
/* 文件示範：貨櫃封條核對 */
import { ref } from 'vue'
import { ChptTrailerSeal } from '@/components/library'

const HOUR = 3_600_000
const now = Date.now()
const records = ref([
  { id: 'SH-DEMO-001', trailer: 'TGHU1234567', seals: ['CS-881001', 'CS-881002'], sealedAt: now - 26 * HOUR, sealedBy: '張組長', destination: '台中物流中心', status: 'verified', checkedAt: now - 20 * HOUR, checkedBy: '李課長', found: ['CS-881001', 'CS-881002'], issues: [] },
  { id: 'SH-DEMO-002', trailer: 'WANU5550001', seals: ['CS-881010'], sealedAt: now - 30 * HOUR, sealedBy: '張組長', destination: '高雄港', status: 'exception', checkedAt: now - 22 * HOUR, checkedBy: '王領班', found: ['CS-881011'], issues: [{ kind: 'missing', seal: 'CS-881010' }, { kind: 'unexpected', seal: 'CS-881011' }] },
  { id: 'SH-DEMO-003', trailer: 'KLX-2817', seals: ['CS-881020', 'CS-881021'], sealedAt: now - 3 * HOUR, sealedBy: '張組長', destination: '桃園倉', status: 'sealed' },
])
</script>
