<template>
  <div class="space-y-5 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-seven-demo>
    <!-- 看板範例 -->
    <div class="grid gap-4 grid-cols-1 sm:grid-cols-3">
      <div class="min-w-0 rounded-lg border border-stroke-light bg-surface-primary p-3">
        <p class="mb-2 text-sm text-content-secondary">爐溫（上限 250）</p>
        <ChptSevenSegment
          :value="temp"
          :digits="4"
          :decimals="1"
          unit="°C"
          label="爐溫"
          :tone="temp > 250 ? 'danger' : 'success'"
          :blink="temp > 250"
          panel
          :size="44"
          data-demo-temp
        />
      </div>
      <div class="min-w-0 rounded-lg border border-stroke-light bg-surface-primary p-3">
        <p class="mb-2 text-sm text-content-secondary">時鐘（colon-blink）</p>
        <ChptSevenSegment :value="clock" colon-blink label="時間" :size="44" tone="accent" />
      </div>
      <div class="min-w-0 rounded-lg border border-stroke-light bg-surface-primary p-3">
        <p class="mb-2 text-sm text-content-secondary">計數（pad="zero"）</p>
        <div class="flex flex-wrap items-center gap-2">
          <ChptSevenSegment :value="count" :digits="4" pad="zero" label="產出" unit="pcs" :size="44" data-demo-count />
          <ChptButton size="xs" is-outline @click="count++">+1</ChptButton>
        </div>
      </div>
    </div>

    <!-- 試玩 -->
    <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-primary p-3">
      <div class="flex flex-wrap items-end gap-x-4 gap-y-3">
        <label class="flex flex-col gap-1 text-sm text-content-secondary">
          值
          <input v-model="text" class="h-control-sm w-32 rounded border border-stroke-default bg-surface-primary px-2 text-content-primary" data-demo-input />
        </label>
        <div class="flex flex-wrap gap-1.5">
          <ChptButton v-for="s in SAMPLES" :key="s" size="xs" is-outline @click="text = s">{{ s }}</ChptButton>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div class="max-w-full overflow-x-auto">
          <ChptSegmented v-model="tone" :options="TONES" size="sm" aria-label="顏色" />
        </div>
        <ChptSwitch v-model="dim" label="dim" />
        <ChptSwitch v-model="italic" label="italic" />
        <ChptSwitch v-model="panel" label="panel" />
      </div>
      <div class="overflow-hidden">
        <ChptSevenSegment :value="text" :tone="tone" :dim="dim" :italic="italic" :panel="panel" :size="64" label="試玩" data-demo-play />
      </div>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：爐溫、時鐘、計數，以及可調整樣式的試玩區 */
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ChptButton, ChptSegmented, ChptSevenSegment, ChptSwitch } from '@/components/library'

const temp = ref(238.4)
const now = ref(new Date())
let timer
onMounted(() => {
  // 模擬爐溫：在 230–260 之間飄動
  timer = setInterval(() => {
    const next = temp.value + (Math.random() - 0.45) * 4
    temp.value = Math.round(Math.min(262, Math.max(228, next)) * 10) / 10
    now.value = new Date()
  }, 1000)
})
onBeforeUnmount(() => clearInterval(timer))

const pad = (n) => String(n).padStart(2, '0')
const clock = computed(() => `${pad(now.value.getHours())}:${pad(now.value.getMinutes())}`)
const count = ref(127)

const SAMPLES = ['3.14', '-0.5', 'E-01', 'OFF', 'HELP', '12:34', 'Pass']
const TONES = [
  { label: '預設', value: 'neutral' },
  { label: '強調', value: 'accent' },
  { label: '成功', value: 'success' },
  { label: '警告', value: 'warning' },
  { label: '危險', value: 'danger' },
]
const text = ref('3.14')
const tone = ref('neutral')
const dim = ref(true)
const italic = ref(true)
const panel = ref(false)
</script>
