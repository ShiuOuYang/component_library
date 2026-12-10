<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-label-sheet-demo>
    <div class="flex flex-wrap items-end gap-3">
      <ChptSelect v-model="preset" :options="presetOptions" label="標籤紙" class="w-56" />
      <ChptInputNumber v-model="copies" :min="1" :max="10" label="每筆份數" class="w-40" />
      <ChptInputNumber v-model="offsetY" :min="-5" :max="5" :step="0.5" label="上下偏移 mm" class="w-40" />
      <ChptSwitch v-model="printOutline" label="印出格線（對位）" />
    </div>
    <ChptLabelSheet
      ref="sheet"
      v-model:start-at="startAt"
      :items="parts"
      :layout="preset"
      :copies="copies"
      :offset-y="offsetY"
      :print-outline="printOutline"
      title="料號標籤"
      @print="log('print')"
    >
      <template #default="{ item, copy }">
        <div class="flex h-full flex-col justify-between overflow-hidden text-[2.6mm] leading-tight">
          <div class="flex items-baseline justify-between gap-1">
            <span class="truncate font-semibold">{{ item.name }}</span>
            <span v-if="copies > 1" class="shrink-0 text-content-tertiary">{{ copy + 1 }}/{{ copies }}</span>
          </div>
          <div class="min-h-0 [&_svg]:h-auto [&_svg]:max-h-[12mm] [&_svg]:max-w-full">
            <ChptBarcode :value="item.pn" :module-width="1" :height="28" :font-size="10" :text-gap="2" />
          </div>
          <div class="flex justify-between gap-1 text-content-secondary">
            <span>{{ item.loc }}</span><span>{{ item.qty }} {{ item.unit }}</span>
          </div>
        </div>
      </template>
    </ChptLabelSheet>
    <p class="font-mono text-xs text-content-secondary" data-label-log>start-at = {{ startAt }}{{ events.length ? ` ｜ ${events.join('、')}` : '' }}</p>
  </div>
</template>

<script setup>
/* 文件示範：料號標籤印在 A4 標籤紙上；點第一頁的格子改起始格（用過的標籤紙） */
import { ref } from 'vue'
import { ChptBarcode, ChptInputNumber, ChptLabelSheet, ChptSelect, ChptSwitch } from '@/components/library'

const parts = [
  { pn: 'M3X8-SUS', name: '六角螺絲 M3x8', loc: 'A-01-03', qty: 500, unit: 'pcs' },
  { pn: 'NUT-M3', name: '螺帽 M3', loc: 'A-01-04', qty: 500, unit: 'pcs' },
  { pn: 'WSH-M3', name: '墊片 M3', loc: 'A-01-05', qty: 1000, unit: 'pcs' },
  { pn: 'PCB-MB-21', name: '主機板 Rev.C', loc: 'B-02-01', qty: 20, unit: 'pcs' },
  { pn: 'CBL-USB-1M', name: 'USB 線 1 m', loc: 'C-03-02', qty: 50, unit: 'pcs' },
  { pn: 'FAN-4010', name: '散熱風扇 40 mm', loc: 'C-03-05', qty: 30, unit: 'pcs' },
  { pn: 'LBL-BOX-L', name: '外箱標籤 L', loc: 'D-01-01', qty: 200, unit: 'pcs' },
]
const presetOptions = [
  { label: 'A4 3 x 8（70 x 37 mm）', value: 'a4-3x8' },
  { label: 'A4 2 x 7（99.1 x 38.1 mm）', value: 'a4-2x7' },
  { label: 'A4 3 x 11（70 x 25.4 mm）', value: 'a4-3x11' },
  { label: 'A4 2 x 4（105 x 74 mm）', value: 'a4-2x4' },
  { label: 'A4 4 x 10（48.5 x 25.4 mm）', value: 'a4-4x10' },
  { label: 'Letter 3 x 10（66.7 x 25.4 mm）', value: 'letter-3x10' },
]
const preset = ref('a4-3x8')
const copies = ref(1)
const offsetY = ref(0)
const printOutline = ref(false)
const startAt = ref(4)
const events = ref([])

function log(line) {
  events.value = [...events.value, line].slice(-3)
}
</script>
