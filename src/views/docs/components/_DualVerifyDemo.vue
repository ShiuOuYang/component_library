<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-dual-demo>
    <p class="text-xs text-content-secondary">
      示範人員（覆核人限定組長或品保）：按下面的按鈕模擬刷識別證，或在簽名欄輸入工號。試試看由作業員自己覆核、或兩人填的批號不同。
    </p>
    <div class="flex flex-wrap gap-2">
      <ChptButton v-for="p in people" :key="p.id" size="sm" is-outline color="secondary" icon="badge" :data-demo-badge="p.id" @click="badge(p.id)">
        {{ p.name }}（{{ p.role === 'operator' ? '作業員' : p.role === 'leader' ? '組長' : '品保' }}）
      </ChptButton>
    </div>
    <ChptDualVerify
      title="投料雙人覆核"
      action="工單 WO-2026-1211 · 第 3 槽 · 環氧樹脂 A 劑"
      :items="['槽內已清空、無前批殘料', '原料標籤與工單一致']"
      :fields="[
        { id: 'lot', label: '原料批號', type: 'text' },
        { id: 'weight', label: '投料重量', unit: 'kg', tolerance: 0.1 },
      ]"
      :checker-roles="['leader', 'qa']"
      :verify="verify"
      @performed="(p) => log(`${p.performer.name} 完成作業，等待覆核`)"
      @verified="(r) => log(`${r.checker.name} 覆核通過，寫入投料紀錄`)"
      @mismatch="(ids) => log(`不一致：${ids.join('、')}`)"
      @error="(kind, step) => log(`${step === 'checker' ? '覆核' : '作業'}簽名失敗：${kind}`)"
    />
    <ul v-if="history.length" class="space-y-0.5 text-sm text-content-secondary" data-demo-dual-log>
      <li v-for="(h, i) in history" :key="i">{{ h }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：投料的雙人覆核；verify 模擬後端查工號 */
import { ref } from 'vue'
import { ChptButton, ChptDualVerify } from '@/components/library'

const people = [
  { id: 'E100', name: '王小明', role: 'operator' },
  { id: 'E200', name: '李組長', role: 'leader' },
  { id: 'E300', name: '陳品保', role: 'qa' },
]
const verify = (code) => new Promise((resolve) => setTimeout(() => resolve(people.find((p) => p.id === code.toUpperCase()) ?? null), 300))
const history = ref([])
const log = (text) => (history.value = [text, ...history.value].slice(0, 5))
/** 模擬掃描槍：快速送出按鍵與 Enter */
function badge(code) {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  for (const key of [...code, 'Enter']) document.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
}
</script>
