<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-help-request-demo>
    <ChptHelpRequest
      ref="help"
      v-model="calls"
      :categories="categories"
      station="組裝線 A · 工站 03"
      :escalate-after="[0.25, 0.5]"
      :confirm="confirm"
      @call="(c) => log(`call ${c.category}`)"
      @cancel="(c) => log(`cancel ${c.category}`)"
      @resolve="(c) => log(`resolve ${c.category} 回應 ${sec(c.responseMs)} / 全程 ${sec(c.totalMs)}`)"
      @escalate="(c, level) => log(`escalate ${c.category} → ${level}`)"
    />
    <div class="flex flex-wrap items-center gap-2 border-t border-stroke-light pt-3">
      <span class="text-sm text-content-secondary">主管端模擬：</span>
      <ChptButton
        v-for="c in waiting"
        :key="c.id"
        size="sm"
        is-outline
        icon="directions_run"
        data-demo-ack
        @click="help?.acknowledge(c.id, '王大明')"
      >
        回應「{{ labelOf(c.category) }}」
      </ChptButton>
      <span v-if="!waiting.length" class="text-sm text-content-tertiary">（沒有等待中的呼叫）</span>
      <ChptSwitch v-model="confirm" class="ml-auto" label="按兩下才送出" />
    </div>
    <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-help-log>
      <li v-for="(line, i) in events" :key="i">{{ line }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：升級門檻縮短成 15 秒 / 30 秒方便觀察；下方按鈕模擬主管端回應 */
import { computed, ref, useTemplateRef } from 'vue'
import { ChptButton, ChptHelpRequest, ChptSwitch } from '@/components/library'

const categories = [
  { value: 'maint', label: '維修', icon: 'build', tone: 'danger', description: '設備故障、異音、跳機' },
  { value: 'quality', label: '品質', icon: 'fact_check', tone: 'warning', description: '不良、首件、規格疑問' },
  { value: 'material', label: '物料', icon: 'inventory_2', tone: 'info', description: '缺料、補料、錯料' },
  { value: 'leader', label: '班長', icon: 'supervisor_account', tone: 'accent', description: '其他需要協助' },
]
const calls = ref([])
const confirm = ref(false)
const events = ref([])
const help = useTemplateRef('help')
const waiting = computed(() => calls.value.filter((c) => c.status === 'waiting'))
const labelOf = (v) => categories.find((c) => c.value === v)?.label ?? v
const sec = (ms) => (ms == null ? '—' : `${Math.round(ms / 1000)} 秒`)
const log = (line) => (events.value = [line, ...events.value].slice(0, 6))
</script>
