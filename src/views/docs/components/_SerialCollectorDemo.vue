<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-serial-demo>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-sm text-content-secondary">模擬掃描：</span>
      <ChptButton size="sm" is-outline icon="barcode_scanner" data-demo-scan-new @click="scanNew">新序號</ChptButton>
      <ChptButton size="sm" is-outline icon="content_copy" :disabled="!serials.length" data-demo-scan-dup @click="collector?.add(serials[0])">重複</ChptButton>
      <ChptButton size="sm" is-outline icon="error" data-demo-scan-bad @click="collector?.add('LOT-2612-A')">格式錯</ChptButton>
      <ChptButton size="sm" is-outline icon="inventory_2" data-demo-scan-used @click="collector?.add('SN26120999')">已在別箱</ChptButton>
    </div>
    <ChptSerialCollector
      ref="collector"
      v-model="serials"
      label="外箱 CTN-0418 · 每箱 6 台"
      :target="6"
      :pattern="/^SN\d{8}$/"
      :exists="checkUsed"
      filename="CTN-0418"
      :export-extra="{ 箱號: 'CTN-0418', 工單: 'WO-2612-0451' }"
      placeholder="SN 加 8 位數字"
      @complete="log('complete')"
      @reject="(code, reason) => log(`reject ${reason} ${code}`)"
    />
    <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-serial-log>
      <li v-for="(line, i) in events" :key="i">{{ line }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：用按鈕模擬掃描槍；接上真的掃描槍時整頁都收得到。SN26120999 模擬「已裝在別箱」 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptSerialCollector } from '@/components/library'

const serials = ref(['SN26120101', 'SN26120102'])
const events = ref([])
const collector = useTemplateRef('collector')
let next = 103

const log = (line) => (events.value = [line, ...events.value].slice(0, 6))
const scanNew = () => collector.value?.add(`SN26120${String(next++).padStart(3, '0')}`)

// 模擬後端查詢（300ms）
const checkUsed = (code) => new Promise((resolve) => setTimeout(() => resolve(code.endsWith('999')), 300))
</script>
