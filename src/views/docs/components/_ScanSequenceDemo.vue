<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-scan-sequence-demo>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ChptSwitch v-model="ordered" label="依順序" />
      <ChptSwitch v-model="sound" label="提示音" />
    </div>
    <div class="space-y-1">
      <p class="text-sm text-content-secondary">模擬掃描槍（點一下等於掃一次）：</p>
      <div class="flex flex-wrap gap-2">
        <ChptButton v-for="code in codes" :key="code" size="xs" is-outline :data-demo-code="code" @click="seq?.scan(code)">{{ code }}</ChptButton>
      </div>
    </div>

    <div class="grid gap-4 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,16rem)]">
      <ChptScanSequence
        ref="seq"
        v-model="record"
        :items="items"
        :ordered="ordered"
        :sound="sound"
        label="工單 WO-2612-018：馬達座組裝"
        @reject="(code, reason) => log(`reject ${code}（${reason}）`)"
        @complete="log('complete')"
        @restart="log('restart')"
      />
      <div class="min-w-0 space-y-2">
        <p class="text-sm text-content-secondary">v-model（可存起來中斷後接續）</p>
        <pre class="overflow-x-auto rounded-md bg-surface-primary p-2 font-mono text-xs text-content-primary" data-demo-record>{{ JSON.stringify(record, null, 1) }}</pre>
        <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-demo-log>
          <li v-for="(line, i) in events" :key="i">{{ line }}</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：依 BOM 順序掃料件；螺絲要 4 顆不同序號，掃錯料、順序錯、重複都會擋下 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptScanSequence, ChptSwitch } from '@/components/library'

const items = [
  { key: 'base', label: '底座 MB-100', match: 'MB-100', description: '放在治具 A 位' },
  { key: 'motor', label: '馬達 MT-24V', match: /^MT-24V-\d{4}$/, description: '序號條碼 MT-24V-xxxx' },
  { key: 'screw', label: '螺絲 M4×12', match: /^SC-M4-\d{3}$/, qty: 4, description: '每顆有序號，不能重複' },
  { key: 'label', label: '產品標籤', match: (code) => code.startsWith('LBL-') },
]
const codes = ['MB-100', 'MT-24V-0381', 'SC-M4-001', 'SC-M4-002', 'SC-M4-003', 'SC-M4-004', 'LBL-2612-018', 'XX-999']

const seq = useTemplateRef('seq')
const record = ref({})
const ordered = ref(true)
const sound = ref(false)
const events = ref([])
function log(text) {
  events.value = [text, ...events.value].slice(0, 5)
}
</script>
