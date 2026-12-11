<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-label-demo>
    <div class="flex flex-wrap gap-2">
      <span class="w-full text-xs text-content-secondary">出貨單：料號 AB-100、批號 L2412、數量 100、客戶 PO 為 K 開頭加 5 位數字。模擬掃描標籤上的條碼：</span>
      <ChptButton v-for="b in barcodes" :key="b.code" size="sm" :is-outline="true" :color="b.bad ? 'danger' : 'primary'" icon="qr_code_scanner" @click="verify?.scan(b.code)">{{ b.label }}</ChptButton>
    </div>
    <ChptLabelVerify ref="verify" :fields="fields" separator="~" @pass="log('PASS，可以出貨')" @fail="(r) => log(`FAIL：${r.mismatched.map((m) => m.field.label).join('、')}`)" />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-label-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：出貨標籤比對 */
import { ref } from 'vue'
import { ChptButton, ChptLabelVerify } from '@/components/library'

const fields = [
  { key: 'part', label: '料號', expected: 'AB-100', prefix: 'P' },
  { key: 'lot', label: '批號', expected: 'L2412', prefix: '1T', ai: '10' },
  { key: 'qty', label: '數量', expected: 100, prefix: 'Q', ai: '30' },
  { key: 'po', label: '客戶 PO', expected: /\d{5}/, display: '5 位數字', prefix: 'K' },
  { key: 'exp', label: '效期', expected: '2027-06-30', ai: '17', optional: true },
]
const barcodes = [
  { label: 'P 料號', code: 'PAB-100' },
  { label: 'GS1 批號+數量+效期', code: '10L2412~30100~17270630' },
  { label: 'K 客戶 PO', code: 'K40571' },
  { label: '錯的數量 Q90', code: 'Q90', bad: true },
  { label: '別的條碼', code: 'HELLO-123', bad: true },
]
const verify = ref(null)
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 4))
</script>
