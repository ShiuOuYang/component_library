<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-uncover-focus-demo>
    <p class="text-sm text-content-secondary">兩邊各捲到最下面，點最後一列的「明細」，再按著 Shift 一直按 Tab 往上走，看焦點框有沒有被表頭蓋住：</p>
    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <section v-for="box in BOXES" :key="box.title" class="min-w-0 rounded-md bg-surface-primary p-3" :data-uncover-box="box.on ? 'on' : 'off'">
        <h3 class="text-sm font-semibold text-content-primary">{{ box.title }}</h3>
        <!-- 自己的頁面直接寫 v-uncover-focus 就好，這裡是為了跟沒有的比較 -->
        <div v-uncover-focus="box.on" class="mt-2 h-56 overflow-y-auto rounded border border-stroke-light">
          <table class="w-full text-left text-sm">
            <thead class="sticky top-0 z-10 bg-surface-tertiary text-content-primary">
              <tr>
                <th scope="col" class="px-3 py-3 font-medium">工單</th>
                <th scope="col" class="px-3 py-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stroke-light">
              <tr v-for="order in ORDERS" :key="order">
                <td class="px-3 py-1.5 font-mono text-content-primary">{{ order }}</td>
                <td class="px-3 py-1.5"><ChptButton size="xs" color="secondary" is-outline :aria-label="`明細 ${order}`">明細</ChptButton></td>
              </tr>
            </tbody>
            <tfoot class="sticky bottom-0 z-10 bg-surface-tertiary text-content-primary">
              <tr>
                <td class="px-3 py-3" colspan="2">共 {{ ORDERS.length }} 筆</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ChptButton, vUncoverFocus } from '@/components/library'

const ORDERS = Array.from({ length: 14 }, (_, i) => `WO-2612-${String(i + 1).padStart(3, '0')}`)
const BOXES = [
  { title: '沒有用', on: false },
  { title: '用了 v-uncover-focus', on: true },
]
</script>
