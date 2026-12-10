<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-carton-demo>
    <div class="flex flex-wrap gap-2">
      <span class="w-full text-xs text-content-secondary">模擬掃描（也可以直接用掃描槍）：</span>
      <ChptButton size="sm" is-outline icon="qr_code_scanner" data-demo-carton-next @click="scanNext">掃下一台</ChptButton>
      <ChptButton size="sm" is-outline @click="scanMany(6)">連掃 6 台</ChptButton>
      <ChptButton size="sm" is-outline color="danger" :disabled="!last" @click="pack?.add(last)">重掃上一台</ChptButton>
      <ChptButton size="sm" is-outline color="danger" @click="pack?.add('BAD-01')">掃到別的條碼</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" @click="reset">重來</ChptButton>
    </div>
    <ChptCartonPack
      ref="pack"
      v-model="cartons"
      :capacity="6"
      :total="20"
      order-no="SO-2412-077"
      id-pattern="{parent}-C{nn}"
      :pattern="/SN\d{6}/"
      unit-label="台"
      @close="(c) => log(`列印箱標籤 ${c.id}（${c.units.length} 台）`)"
      @print="(c) => log(`補印 ${c.id}`)"
      @complete="log('整張出貨單裝完')"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-carton-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：出貨單 20 台、每箱 6 台 */
import { ref } from 'vue'
import { ChptButton, ChptCartonPack } from '@/components/library'

const pack = ref(null)
const cartons = ref([])
const history = ref([])
const last = ref('')
let seq = 240100

const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 5))
function scanNext() {
  last.value = `SN${++seq}`
  pack.value?.add(last.value)
}
function scanMany(n) {
  for (let i = 0; i < n; i++) scanNext()
}
function reset() {
  cartons.value = []
  history.value = []
  last.value = ''
  seq = 240100
}
</script>
