<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-tap-guard-demo>
    <p class="text-sm text-content-secondary">在兩邊的第一個「刪除」上很快地連點兩下：</p>
    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <section v-for="box in boxes" :key="box.title" class="min-w-0 rounded-md bg-surface-primary p-3" :data-tap-box="box.safe ? 'safe' : 'plain'">
        <h3 class="text-sm font-semibold text-content-primary">{{ box.title }}</h3>
        <!-- 自己的頁面直接寫 v-tap-guard 就好，這裡是為了跟沒有的比較 -->
        <ul v-tap-guard="box.safe" class="mt-2 min-h-40 divide-y divide-stroke-light text-sm">
          <li v-for="order in box.rows" :key="order" class="flex items-center justify-between gap-2">
            <span class="font-mono text-content-primary">{{ order }}</span>
            <button type="button" class="px-3 py-2 text-danger hover:underline" :aria-label="`刪除 ${order}`" @click="remove(box, order)">刪除</button>
          </li>
        </ul>
        <p class="mt-2 text-sm text-content-secondary">刪掉了 <span class="tabular-nums text-content-primary" data-gone>{{ ORDERS.length - box.rows.length }}</span> 筆</p>
      </section>
    </div>
    <ChptButton size="sm" color="secondary" is-outline icon="refresh" @click="reset">重來</ChptButton>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import { ChptButton, useKeepFocus, vTapGuard } from '@/components/library'

useKeepFocus()

const ORDERS = ['WO-2611-001', 'WO-2611-002', 'WO-2611-003', 'WO-2611-004']
const boxes = reactive([
  { title: '沒有用', safe: false, rows: [...ORDERS] },
  { title: '用了 v-tap-guard', safe: true, rows: [...ORDERS] },
])
function remove(box, order) {
  box.rows = box.rows.filter((row) => row !== order)
}
function reset() {
  for (const box of boxes) box.rows = [...ORDERS]
}
</script>
