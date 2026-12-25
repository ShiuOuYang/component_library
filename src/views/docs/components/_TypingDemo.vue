<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-typing-demo>
    <p class="text-sm text-content-secondary">這一塊每秒更新一次，像定時刷新的看板（已更新 <span class="tabular-nums">{{ tick }}</span> 次）。在兩邊都用注音或拼音打幾個字，選字時按 Enter 看看：</p>
    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <TypingBox title="沒有用" :tick="tick" />
      <TypingBox title="用了 v-value 與 isImeKey()" safe :tick="tick" />
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import TypingBox from './_TypingBox.vue'

const tick = ref(0)
let timer = 0
onMounted(() => (timer = setInterval(() => tick.value++, 1000)))
onBeforeUnmount(() => clearInterval(timer))
</script>
