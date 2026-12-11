<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ep-demo>
    <p class="text-xs text-content-secondary">
      示範：組裝線 A 早班（08:00 開始）。把 OK 樣品放上去看裝置有沒有通過、把 NG 樣品（紅色標記的紅兔子）放上去看有沒有擋下，照實際結果按。
    </p>
    <ChptErrorProofCheck
      v-model="records"
      :devices="devices"
      :since="shiftStart"
      title="組裝線 A · 早班開工點檢"
      operator="E1001"
      @fail="(d) => log(`${d.name} 失效：停用設備、通知設備課`)"
      @verified="(d) => log(`${d.name} 驗證通過`)"
      @ready="log('全部通過，開放生產')"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-ep-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：螺絲浮高已驗證過 OK 樣品 */
import { ref } from 'vue'
import { ChptErrorProofCheck } from '@/components/library'

const shiftStart = (() => {
  const d = new Date()
  d.setHours(d.getHours() < 8 ? -16 : 8, 0, 0, 0)
  return d.getTime()
})()
const devices = [
  { id: 'screw', name: '螺絲浮高感測', station: 'ST-03' },
  { id: 'connector', name: '連接器插到底檢知', station: 'ST-05' },
  { id: 'label', name: '漏貼標籤（光電）', station: 'ST-08', samples: ['ng'] },
]
const records = ref([{ deviceId: 'screw', sample: 'ok', correct: true, at: shiftStart + 5 * 60_000, operator: 'E1001' }])
const history = ref([])
const log = (text) => (history.value = [text, ...history.value].slice(0, 5))
</script>
