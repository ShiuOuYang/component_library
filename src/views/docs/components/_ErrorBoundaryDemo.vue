<template>
  <div class="space-y-3" data-error-boundary-demo>
    <div class="flex flex-wrap items-center gap-3">
      <ChptSwitch v-model="broken" label="模擬資料錯誤" />
      <ChptSegmented v-model="line" :options="lineOptions" aria-label="產線" size="xs" />
      <span class="text-sm text-content-secondary">換產線會自動重試（resetKeys）</span>
    </div>
    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
        <h3 class="mb-2 text-sm font-semibold text-content-primary">{{ line }} 今日產出</h3>
        <ChptErrorBoundary :reset-keys="[line]" show-details @error="onError">
          <OutputBars :line="line" :broken="broken" />
        </ChptErrorBoundary>
      </div>
      <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
        <h3 class="mb-2 text-sm font-semibold text-content-primary">不受影響的區塊</h3>
        <p class="text-sm text-content-secondary">左邊的圖表壞掉時，這裡和頁面其他部分照常運作。</p>
        <ChptButton class="mt-3" size="sm" is-outline icon="add" @click="clicks++">還能按 {{ clicks }}</ChptButton>
      </div>
    </div>
    <p class="text-xs text-content-secondary">送到錯誤追蹤的紀錄：<code>{{ lastLog || '—' }}</code></p>
  </div>
</template>

<script setup>
/* 文件示範：一個資料不對就會在 render 時丟錯的小圖表 */
import { h, ref } from 'vue'
import { ChptButton, ChptErrorBoundary, ChptSegmented, ChptSwitch } from '@/components/library'

const broken = ref(false)
const line = ref('SMT-01')
const lineOptions = ['SMT-01', 'SMT-02', 'DIP-01'].map((v) => ({ label: v, value: v }))
const clicks = ref(0)
const lastLog = ref('')

const DATA = { 'SMT-01': [42, 55, 61, 48], 'SMT-02': [38, 41, 52, 57], 'DIP-01': [21, 26, 30, 24] }

/** 資料是 null 時讀 .map 會丟 TypeError —— 很常見的「後端少給一個欄位」 */
const OutputBars = (props) => {
  const rows = props.broken ? null : DATA[props.line]
  const max = Math.max(...rows.map((v) => v))
  return h(
    'ul',
    { class: 'space-y-1.5', 'aria-label': `${props.line} 每兩小時產出` },
    rows.map((v, i) =>
      h('li', { class: 'flex items-center gap-2 text-xs' }, [
        h('span', { class: 'w-12 shrink-0 text-content-secondary tabular-nums' }, `${8 + i * 2}:00`),
        h('span', { class: 'h-3 rounded bg-accent-solid', style: { width: `${(v / max) * 70}%` } }),
        h('span', { class: 'tabular-nums text-content-primary' }, v),
      ]),
    ),
  )
}
OutputBars.props = ['line', 'broken']

function onError(error, info) {
  lastLog.value = `${error.name}: ${error.message}（${info}）`
}
</script>
