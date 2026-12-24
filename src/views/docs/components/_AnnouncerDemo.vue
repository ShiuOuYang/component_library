<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4 space-y-3" data-announcer-demo>
    <ul class="divide-y divide-stroke-light rounded-md bg-surface-primary" aria-label="待完成工單">
      <li v-for="wo in orders" :key="wo.id" class="flex items-center justify-between gap-3 px-3 py-2 text-sm">
        <span class="min-w-0"><span class="font-mono text-content-primary">{{ wo.id }}</span> <span class="text-content-secondary">{{ wo.part }}</span></span>
        <ChptButton class="shrink-0" size="sm" is-outline icon="check" :aria-label="`完成 ${wo.id}`" @click="complete(wo)">完成</ChptButton>
      </li>
      <li v-if="!orders.length" class="px-3 py-2 text-sm text-content-secondary">都完成了</li>
    </ul>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline icon="error" @click="fail">模擬儲存失敗（assertive）</ChptButton>
      <ChptButton size="sm" is-outline icon="restart_alt" :disabled="orders.length === ALL.length" @click="reset">重設</ChptButton>
    </div>
    <div>
      <h3 class="mb-1 text-sm font-semibold text-content-primary">螢幕閱讀器會念的內容</h3>
      <ol class="space-y-1 text-sm text-content-secondary" data-announcer-log>
        <li v-for="item in log" :key="item.key">
          <span class="mr-1 rounded px-1.5 py-0.5 text-xs" :class="item.assertive ? 'bg-danger-subtle text-danger-on-subtle' : 'bg-surface-tertiary text-content-secondary'">{{ item.assertive ? 'assertive' : 'polite' }}</span>{{ item.text }}
        </li>
        <li v-if="!log.length" class="text-content-tertiary">按「完成」試試看</li>
      </ol>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：下方紀錄只是給看得到的人看的；真正的報讀區是 announce() 建立的隱藏區塊 */
import { ref } from 'vue'
import { ChptButton, useAnnouncer, useKeepFocus } from '@/components/library'

useKeepFocus()

const ALL = [
  { id: 'WO-2411', part: 'PCB-A12 主機板' },
  { id: 'WO-2412', part: 'PSU-650 電源' },
  { id: 'WO-2413', part: 'FAN-92 風扇' },
]
const orders = ref([...ALL])
const log = ref([])
let seq = 0
const { announce } = useAnnouncer()

function say(text, assertive = false) {
  announce(text, assertive ? { politeness: 'assertive' } : undefined)
  log.value.unshift({ key: ++seq, text, assertive })
  if (log.value.length > 4) log.value.pop()
}
function complete(wo) {
  orders.value = orders.value.filter((o) => o !== wo)
  say(orders.value.length ? `${wo.id} 已完成，還剩 ${orders.value.length} 張` : `${wo.id} 已完成，全部工單都完成了`)
}
function fail() {
  say('儲存失敗：網路中斷，請稍後再試', true)
}
function reset() {
  orders.value = [...ALL]
  say('已重設，共 3 張待完成工單')
}
</script>
