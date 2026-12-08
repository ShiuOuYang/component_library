<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-tally-demo>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ChptSwitch v-model="sound" label="提示音" />
      <ChptSwitch v-model="hotkeys" label="數字鍵快捷鍵" />
      <span class="text-sm text-content-secondary">目標 50 件；點按鈕或按 1–5，Backspace 復原</span>
    </div>
    <ChptTallyCounter
      v-model="counts"
      :categories="categories"
      :target="50"
      :sound="sound"
      :hotkeys="hotkeys"
      label="外觀目檢"
      @target="done = true"
      @reset="onReset"
    />
    <p v-if="done" class="text-sm text-success-on-subtle" data-tally-demo-done>已達 50 件，可以送出這一批的檢驗結果。</p>
    <p v-if="saved" class="text-sm text-content-secondary" data-tally-demo-saved>歸零前的紀錄：{{ saved }}</p>
  </div>
</template>

<script setup>
/* 文件示範：外觀目檢，良品與四種不良 */
import { ref } from 'vue'
import { ChptSwitch, ChptTallyCounter } from '@/components/library'

const categories = [
  { key: 'ok', label: '良品', tone: 'good' },
  { key: 'scratch', label: '刮傷', tone: 'bad' },
  { key: 'dent', label: '凹痕', tone: 'bad' },
  { key: 'stain', label: '髒汙', tone: 'bad' },
  { key: 'recheck', label: '待複判', tone: 'warn' },
]

const counts = ref({ ok: 38, scratch: 2, dent: 1 })
const sound = ref(false)
const hotkeys = ref(true)
const done = ref(false)
const saved = ref('')
function onReset(previous) {
  done.value = false
  saved.value = categories
    .filter((c) => previous[c.key])
    .map((c) => `${c.label} ${previous[c.key]}`)
    .join('、')
}
</script>
