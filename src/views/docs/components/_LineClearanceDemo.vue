<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-lc-demo>
    <p class="text-xs text-content-secondary">
      點選區域後點條碼模擬掃到的東西。舊工單的料盤、標籤是殘留，要標記移除後才能確認該區；NEW 開頭的屬於新工單，不算殘留。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">掃到</span>
      <ChptButton v-for="c in codes" :key="c" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-lc-code="c" @click="lc?.scan(c)">{{ c }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-lc-reset @click="entries = []">重設</ChptButton>
    </div>
    <ChptLineClearance ref="lc" v-model="entries" :areas="areas" :belongs="(c) => c.startsWith('NEW-')" title="WO-1203 → WO-1204" operator="LD-Chen" :listen="false" />
    <p v-if="clearedAt" class="text-xs text-content-secondary" data-demo-lc-cleared>cleared 事件：{{ clearedAt }}（接著可以用 ChptDualVerify 請組長覆核）</p>
  </div>
</template>

<script setup>
/* 文件示範：換線前逐區清線，掃到殘留要移除 */
import { ref, useTemplateRef, watch } from 'vue'
import { ChptButton, ChptLineClearance } from '@/components/library'

const areas = [
  { id: 'feeder', name: '飛達與料架', hint: '料盤、散料' },
  { id: 'bench', name: '工作台', hint: '半成品、治具' },
  { id: 'label', name: '標籤機', hint: '已印未貼的標籤' },
  { id: 'ng', name: '不良品盒', hint: '待判品、報廢品' },
]
const codes = ['REEL-1203-07', 'LBL-1203-0091', 'NEW-REEL-1204-01']
const entries = ref([])
const lc = useTemplateRef('lc')
const clearedAt = ref('')
watch(
  () => lc.value?.summary.done,
  (done) => {
    clearedAt.value = done ? new Date().toTimeString().slice(0, 8) : ''
  },
)
</script>
