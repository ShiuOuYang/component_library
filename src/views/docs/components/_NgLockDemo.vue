<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ng-demo>
    <p class="text-xs text-content-secondary">
      規則：連續 3 件不良、或最近 10 件有 4 件不良就鎖機。主管授權碼 1234（王主管）；作業員 E1001 不能自己解鎖。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline color="secondary" icon="memory" data-demo-ng-device @click="device">模擬設備判定（隨機）</ChptButton>
    </div>
    <ChptNgLock
      ref="lock"
      v-model="records"
      label="AOI-02 外觀檢查"
      :consecutive="3"
      :window="10"
      :max-ng="4"
      :verify="verify"
      :reasons="reasons"
      requester="E1001"
      @lock="(s) => log(`鎖機（${s.reason === 'rate' ? '不良率' : '連續不良'}）`)"
      @blocked="() => log('鎖機中，判定被擋下')"
      @unlock="(info) => log(`${info.authorization?.approver.name ?? '系統'} 解鎖，原因：${info.authorization?.reason || '—'}`)"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-ng-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：AOI 站的判定紀錄 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptNgLock } from '@/components/library'

const records = ref([])
const reasons = ['治具鬆動，已重新固定', '來料不良，已換批', '程式參數錯誤，已修正', '其他']
const lock = useTemplateRef('lock')
let serial = 1001

/** 實際專案：呼叫後端驗證卡號 / 授權碼與權限 */
async function verify(code) {
  await new Promise((r) => setTimeout(r, 300))
  if (code === '1234' || code === 'S001') return { id: 'S001', name: '王主管', role: '品保主管' }
  return null
}
function device() {
  const code = `SN${serial++}`
  if (Math.random() < 0.45) lock.value.ng(code, '刮傷')
  else lock.value.ok(code)
}
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 5))
</script>
