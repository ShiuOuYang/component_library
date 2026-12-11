<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-hold-demo>
    <p class="text-xs text-content-secondary">
      點批號模擬掃描，或點下方清單的凍結批。解除凍結要品保授權，授權碼 5678（林品保）。旁邊的「投料站」用 isLotHeld 檢查同一份紀錄。
    </p>
    <div class="flex flex-wrap gap-2">
      <ChptButton v-for="s in samples" :key="s" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-hold-scan="s" @click="hold?.scan(s)">{{ s }}</ChptButton>
    </div>
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_16rem]">
      <ChptLotHold
        ref="hold"
        v-model="history"
        :reasons="['來料異常', '製程參數偏移', '客訴追溯', '外觀不良']"
        :release-reasons="['特採放行', '全檢後合格', '重工完成', '判報廢']"
        note
        operator="Q-Chen"
        :verify="verify"
        @hold="(e) => log(`${e.lot} 凍結：${e.reason}`)"
        @release="(e) => log(`${e.lot} 解除：${e.reason}（${e.approver} 授權）`)"
      />
      <div class="space-y-2 rounded-lg border border-stroke-light bg-surface-primary p-3 text-sm" data-demo-hold-feed>
        <div class="font-semibold text-content-primary">投料站檢查</div>
        <div v-for="s in samples" :key="s" class="flex items-center justify-between gap-2">
          <span class="font-mono">{{ s }}</span>
          <span :class="isLotHeld(history, s) ? 'font-medium text-danger' : 'text-success'">{{ isLotHeld(history, s) ? '擋下' : '可以投料' }}</span>
        </div>
      </div>
    </div>
    <ul v-if="logs.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-hold-log>
      <li v-for="(h, i) in logs" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：品保凍結站 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptLotHold, isLotHeld } from '@/components/library'

const samples = ['LOT-24A01', 'LOT-24A02', 'LOT-24B07']
const hour = 3_600_000
const history = ref([
  { lot: 'LOT-24B07', action: 'hold', at: Date.now() - 5 * hour, reason: '客訴追溯', by: 'Q-Lin' },
  { lot: 'LOT-24A02', action: 'hold', at: Date.now() - 30 * hour, reason: '外觀不良', by: 'Q-Lin' },
  { lot: 'LOT-24A02', action: 'release', at: Date.now() - 26 * hour, reason: '全檢後合格', by: 'Q-Lin', approver: '林品保' },
])
const hold = useTemplateRef('hold')
const verify = (code) => (code === '5678' ? { id: 'QA01', name: '林品保' } : null)
const logs = ref([])
const log = (text) => (logs.value = [text, ...logs.value].slice(0, 5))
</script>
