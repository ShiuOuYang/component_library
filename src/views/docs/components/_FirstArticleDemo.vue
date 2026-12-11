<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-first-demo>
    <p class="text-xs text-content-secondary">
      左邊是線邊（勾完自主檢查後送檢），右邊是品保（核准放行或選原因退回），兩邊共用同一份紀錄。退回兩次會提示通知製程工程師。
    </p>
    <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <ChptFirstArticle
        v-model="records"
        order-key="WO-24121103"
        title="線邊"
        :checks="checks"
        :judge="false"
        operator="OP-Chang"
        data-demo-first-line
      />
      <ChptFirstArticle v-model="records" order-key="WO-24121103" title="品保" :submitter="false" :reject-reasons="reasons" inspector="QC-Lin" :show-history="false" data-demo-first-qc />
    </div>
  </div>
</template>

<script setup>
/* 文件示範：線邊送檢、品保判定 */
import { ref } from 'vue'
import { ChptFirstArticle } from '@/components/library'

const checks = ['尺寸量測在公差內（量測表已填）', '外觀無刮傷、毛邊', '標籤內容與工單一致']
const reasons = ['尺寸超差', '外觀不良', '標籤錯誤', '漏裝零件']
const records = ref([])
</script>
