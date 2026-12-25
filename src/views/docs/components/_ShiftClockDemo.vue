<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-shift-demo>
    <div class="flex flex-wrap items-end gap-x-4 gap-y-3">
      <label class="flex flex-col gap-1 text-sm text-content-secondary">
        班制
        <select v-model="scheme" class="h-control-sm rounded border border-stroke-default bg-surface-primary px-2 text-content-primary" data-shift-scheme>
          <option value="two">兩班（08 / 20）</option>
          <option value="three">三班（06 / 14 / 22）</option>
          <option value="gap">有下班時間（08–17、18–02）</option>
        </select>
      </label>
      <ChptSwitch v-model="live" label="目前時間" />
      <label v-if="!live" class="flex w-full min-w-0 flex-col gap-1 text-sm text-content-secondary sm:w-auto sm:flex-1 sm:max-w-xs">
        模擬時間 {{ simLabel }}
        <input v-model.number="minute" type="range" min="0" max="1439" step="10" class="w-full accent-[rgb(var(--t-accent-solid))]" aria-label="模擬時間" data-shift-sim />
      </label>
    </div>

    <div class="grid gap-4 grid-cols-1 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <ChptShiftClock :shifts="shifts" :now="now" label="SMT-1" :show-seconds="live" @change="onChange" />
      <div class="min-w-0 space-y-3">
        <div class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2">
          <p class="mb-1 text-xs text-content-tertiary">variant="inline"（頁首）</p>
          <ChptShiftClock :shifts="shifts" :now="now" variant="inline" />
        </div>
        <div>
          <p class="mb-1 text-sm text-content-secondary">@change 紀錄</p>
          <ul class="space-y-0.5 text-sm text-content-primary" data-shift-log>
            <li v-for="(line, i) in log" :key="i">{{ line }}</li>
            <li v-if="!log.length" class="text-content-tertiary">拖曳模擬時間跨過換班時間</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：三種班制、模擬時間與換班事件 */
import { computed, ref, watch } from 'vue'
import { ChptShiftClock, ChptSwitch } from '@/components/library'

const SCHEMES = {
  two: [
    { name: '早班', start: '08:00', color: '#0ea5e9' },
    { name: '夜班', start: '20:00', color: '#6366f1' },
  ],
  three: [
    { name: '早班', start: '06:00', color: '#0ea5e9' },
    { name: '中班', start: '14:00', color: '#f59e0b' },
    { name: '大夜', start: '22:00', color: '#6366f1' },
  ],
  gap: [
    { name: '早班', start: '08:00', end: '17:00', color: '#0ea5e9' },
    { name: '晚班', start: '18:00', end: '02:00', color: '#6366f1' },
  ],
}

const scheme = ref('two')
const shifts = computed(() => SCHEMES[scheme.value])
const live = ref(false)
const minute = ref(19 * 60 + 40)
const pad = (n) => String(n).padStart(2, '0')
const simLabel = computed(() => `${pad(Math.floor(minute.value / 60))}:${pad(minute.value % 60)}`)
const now = computed(() => {
  if (live.value) return null
  const d = new Date()
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, minute.value)
})

const log = ref([])
function onChange(cur, prev) {
  const d = new Date()
  const time = live.value ? `${pad(d.getHours())}:${pad(d.getMinutes())}` : simLabel.value
  const line = `${time}  ${prev ? prev.shift.name : '非上班'} → ${cur ? cur.shift.name : '非上班'}`
  log.value = [line, ...log.value].slice(0, 5)
}
// 換班制不算換班：等元件更新完再清空
watch(scheme, () => (log.value = []), { flush: 'post' })
</script>
