<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-keep-focus-demo>
    <p class="text-sm text-content-secondary">按 Tab 走到「刪除」，用 Enter 連續刪掉幾列：</p>
    <div class="grid gap-3 grid-cols-1 sm:grid-cols-2">
      <KeepFocusList title="沒有用" />
      <KeepFocusList title="用了 useKeepFocus()" keep />
    </div>
    <p class="text-sm text-content-secondary">焦點現在在：<strong class="text-content-primary" data-keep-focus-now>{{ where }}</strong></p>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import KeepFocusList from './_KeepFocusList.vue'

const where = ref('還沒有按 Tab')
let timer = 0
function look() {
  const el = document.activeElement
  where.value = !el || el === document.body ? '沒有地方（下一次 Tab 不知道從哪裡開始）' : el.getAttribute('aria-label') || el.textContent.trim().slice(0, 20)
}
// 被拿掉的元素不一定會送 blur：按鍵之後再看一次
function later() {
  clearTimeout(timer)
  timer = setTimeout(look, 50)
}
const EVENTS = ['focusin', 'keyup']
onMounted(() => EVENTS.forEach((type) => document.addEventListener(type, later)))
onBeforeUnmount(() => {
  clearTimeout(timer)
  EVENTS.forEach((type) => document.removeEventListener(type, later))
})
</script>
