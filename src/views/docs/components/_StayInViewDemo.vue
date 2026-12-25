<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-stay-in-view-demo>
    <p class="text-sm text-content-secondary">兩張卡片都有圓角，超出去的會被切掉。各按一次「更多」，再捲動頁面，看選單有沒有跟著按鈕：</p>
    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <section v-for="box in BOXES" :key="box.key" class="min-w-0 overflow-hidden rounded-xl border border-stroke-light bg-surface-primary" :data-stay-box="box.key">
        <h3 class="border-b border-stroke-light px-3 py-2 text-sm font-semibold text-content-primary">{{ box.title }}</h3>
        <div class="flex items-center justify-between gap-2 px-3 py-2" @keydown.esc="open = ''">
          <span class="font-mono text-sm text-content-primary">WO-2612-001</span>
          <div class="relative">
            <ChptButton size="sm" color="secondary" is-outline :aria-expanded="open === box.key" @click="open = open === box.key ? '' : box.key">更多</ChptButton>
            <!-- 兩份只差在有沒有 v-stay-in-view -->
            <ul v-if="open === box.key && box.key === 'off'" :class="PANEL">
              <li v-for="action in ACTIONS" :key="action"><button type="button" :class="ITEM" @click="open = ''">{{ action }}</button></li>
            </ul>
            <ul v-if="open === box.key && box.key === 'on'" v-stay-in-view :class="PANEL">
              <li v-for="action in ACTIONS" :key="action"><button type="button" :class="ITEM" @click="open = ''">{{ action }}</button></li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { ChptButton, vStayInView } from '@/components/library'

const ACTIONS = ['檢視明細', '列印標籤', '複製工單', '暫停生產', '取消工單']
const BOXES = [
  { key: 'off', title: '沒有用' },
  { key: 'on', title: '用了 v-stay-in-view' },
]
const PANEL = 'absolute right-0 top-full z-dropdown mt-1 w-36 rounded-md border border-stroke-light bg-surface-primary py-1 shadow-lg'
const ITEM = 'block w-full px-3 py-1.5 text-left text-sm text-content-primary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus'
/** 哪一張卡片的選單打開著 */
const open = ref('')
</script>
