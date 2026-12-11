<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-batch-demo>
    <p class="text-xs text-content-secondary">
      示範配方：三種原料倒進同一個容器（累加模式）。先按「掃描正確原料」或輸入料號（RM-100…），再用滑桿模擬電子秤讀值。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline icon="qr_code_scanner" :disabled="!current" data-demo-batch-scan @click="scanRight">掃描正確原料</ChptButton>
      <ChptButton size="sm" is-outline color="danger" icon="qr_code_2" :disabled="!current" data-demo-batch-wrong @click="scanWrong">掃錯原料</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="target" :disabled="!current" data-demo-batch-target @click="toTarget">放到目標重量</ChptButton>
    </div>
    <label class="flex flex-wrap items-center gap-3 text-sm text-content-secondary">
      秤上總重
      <input v-model.number="gross" type="range" min="0" :max="max" step="0.5" class="min-w-0 flex-1 accent-current" data-demo-batch-slider />
      <span class="font-mono text-content-primary">{{ gross.toFixed(1) }} g</span>
    </label>
    <ChptBatchWeighing
      ref="batch"
      v-model="lines"
      :ingredients="recipe"
      :reading="{ value: gross, unit: 'g', stable: true, kind: null, raw: '' }"
      :listen="false"
      @capture="(line, ing) => log(`${ing.name} ${line.net.toFixed(1)} g（批號 ${line.lot}）`)"
      @wrong-material="(code, ing) => log(`掃錯：${code}，應為 ${ing.name}`)"
      @complete="() => log('整批完成，上傳配料紀錄')"
      @reset="gross = 0"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-batch-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：環氧樹脂配方（累加秤重） */
import { computed, ref } from 'vue'
import { ChptBatchWeighing, ChptButton, batchProgress, batchTotal } from '@/components/library'

const recipe = [
  { id: 'resin', name: '環氧樹脂 A 劑', code: 'RM-100', target: 500, tolerance: 5 },
  { id: 'hardener', name: '硬化劑 B 劑', code: 'RM-200', target: 150, tolerancePct: 1 },
  { id: 'filler', name: '矽粉填料', code: 'RM-300', target: 80, tolerance: 2 },
]
const max = 800
const lines = ref([])
const gross = ref(0)
const batch = ref(null)
const current = computed(() => batchProgress(recipe, lines.value).current)
const history = ref([])
const log = (text) => (history.value = [text, ...history.value].slice(0, 5))
let lot = 2026120
function scanRight() {
  batch.value?.scan(`${current.value.code}-L${lot++}`)
}
function scanWrong() {
  const other = recipe.find((r) => r.id !== current.value.id)
  batch.value?.scan(`${other.code}-L${lot++}`)
}
function toTarget() {
  gross.value = batchTotal(lines.value) + current.value.target
}
</script>
