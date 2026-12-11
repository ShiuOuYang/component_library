<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-inspection-demo>
    <p class="text-xs text-content-secondary">示範規則：每 20 件或每 2 分鐘（先到者）抽 3 件。按「產出 +1 / +5」模擬產線計數。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline icon="add" data-demo-inspection-one @click="qty += 1">產出 +1</ChptButton>
      <ChptButton size="sm" is-outline icon="add_circle" data-demo-inspection-five @click="qty += 5">產出 +5</ChptButton>
      <span class="text-sm text-content-secondary">累計產量 <strong class="font-mono text-content-primary">{{ qty }}</strong></span>
    </div>
    <ChptInspectionDue
      v-model="anchor"
      :qty="qty"
      label="IPQC 巡檢：外觀與尺寸"
      :every-qty="20"
      :every-ms="2 * 60_000"
      :grace-qty="5"
      :grace-ms="30_000"
      :sample-size="3"
      @due="(s) => log(`到期（${s.trigger === 'qty' ? '件數' : '時間'}先到）`)"
      @overdue="() => log('逾期未檢驗')"
      @inspect="(r) => log(r === 'pass' ? '檢驗合格' : '檢驗不合格，通知品保')"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-inspection-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：上次檢驗在 70 秒前、之後做了 12 件 */
import { ref } from 'vue'
import { ChptButton, ChptInspectionDue } from '@/components/library'

const qty = ref(112)
const anchor = ref({ at: Date.now() - 70_000, qty: 100 })
const history = ref([])
const log = (text) => (history.value = [`${new Date().toLocaleTimeString('zh-TW', { hour12: false })} ${text}`, ...history.value].slice(0, 5))
</script>
