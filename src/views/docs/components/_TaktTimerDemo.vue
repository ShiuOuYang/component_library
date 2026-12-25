<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-takt-demo>
    <div class="flex flex-wrap items-end gap-x-4 gap-y-3">
      <label class="flex flex-col gap-1 text-sm text-content-secondary">
        可用時間（分鐘）
        <input v-model.number="minutes" type="number" min="1" class="h-control-sm w-28 rounded border border-stroke-default bg-surface-primary px-2 text-content-primary" data-takt-minutes />
      </label>
      <label class="flex flex-col gap-1 text-sm text-content-secondary">
        需求數量
        <input v-model.number="demand" type="number" min="1" class="h-control-sm w-28 rounded border border-stroke-default bg-surface-primary px-2 text-content-primary" data-takt-demand />
      </label>
      <p class="text-sm text-content-secondary">
        節拍 <strong class="tabular-nums text-content-primary" data-takt-calc>{{ taktText }}</strong>
      </p>
      <ChptSwitch v-model="sound" label="提示音" />
    </div>

    <div class="grid gap-4 grid-cols-1 md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
      <ChptTaktTimer
        v-model="done"
        :takt="takt"
        :target="target"
        :sound="sound"
        label="組裝站 3"
        @complete="onComplete"
        @over="onOver"
        @target="onTarget"
        @reset="log = []"
      />
      <div class="min-w-0">
        <p class="mb-1 text-sm text-content-secondary">事件紀錄（v-model：{{ done }}）</p>
        <ul class="space-y-0.5 text-sm text-content-primary" data-takt-log>
          <li v-for="(line, i) in log" :key="i">{{ line }}</li>
          <li v-if="!log.length" class="text-content-tertiary">按「開始」，做完一件按「完成一件」（焦點在按鈕上時可按空白鍵）</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：由可用時間與需求數量算出節拍，示範用時間縮短成幾秒一件 */
import { computed, ref } from 'vue'
import { ChptSwitch, ChptTaktTimer, formatTaktTime, taktTime } from '@/components/library'

const minutes = ref(1)
const demand = ref(6)
const takt = computed(() => taktTime(minutes.value * 60, demand.value))
const target = computed(() => Math.max(0, Math.floor(demand.value)))
const taktText = computed(() => (takt.value ? `${takt.value.toFixed(1)} 秒` : '—'))
const sound = ref(false)
const done = ref(0)

const log = ref([])
const push = (line) => (log.value = [line, ...log.value].slice(0, 6))
function onComplete(ms, n) {
  push(`第 ${n} 件完成，${formatTaktTime(ms)}`)
}
function onOver(n) {
  push(`第 ${n} 件超過節拍`)
}
function onTarget(n) {
  push(`達到計畫數量 ${n} 件`)
}
</script>
