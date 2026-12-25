<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-soft-keyboard-demo>
    <p class="text-sm text-content-secondary">用手機打開這一頁比較看看（電腦上兩邊一樣）。編號打 <code>smt line 2</code>，再按鍵盤右下角的 Enter：</p>
    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <section v-for="box in boxes" :key="box.title" class="min-w-0 space-y-3 rounded-md bg-surface-primary p-3" :data-keyboard-box="box.safe ? 'safe' : 'plain'">
        <h3 class="text-sm font-semibold text-content-primary">{{ box.title }}</h3>
        <label class="block text-sm text-content-secondary">
          設備編號
          <input v-if="box.safe" v-model="box.code" v-live v-bind="AS_TYPED" enterkeyhint="search" :class="INPUT" @keydown.enter="find(box, $event)" />
          <input v-else v-model="box.code" type="text" :class="INPUT" @keydown.enter="find(box, $event)" />
        </label>
        <p class="text-sm text-content-secondary">拿去查詢的編號：<span class="font-mono text-content-primary" data-found>{{ box.found || '—' }}</span></p>
        <label class="block text-sm text-content-secondary">
          冷凍庫溫度（℃，例如 -18.5）
          <input v-if="box.safe" v-model="box.temp" v-live type="text" :inputmode="keyboard" :class="INPUT" />
          <input v-else v-model="box.temp" type="text" inputmode="decimal" :class="INPUT" />
        </label>
      </section>
    </div>
  </div>
</template>

<script setup>
import { reactive } from 'vue'
import { AS_TYPED, isImeKey, useNumberKeyboard, vLive } from '@/components/library'

const INPUT = 'mt-1 block w-full rounded border border-stroke-default bg-surface-primary px-2 py-1 text-content-primary'
const boxes = reactive([
  { title: '一般的 <input>', safe: false, code: '', temp: '', found: '' },
  { title: '用了 AS_TYPED、useNumberKeyboard()', safe: true, code: '', temp: '', found: '' },
])
const keyboard = useNumberKeyboard(() => ({ negative: true, decimal: true }))
function find(box, event) {
  if (!isImeKey(event)) box.found = box.code
}
</script>
