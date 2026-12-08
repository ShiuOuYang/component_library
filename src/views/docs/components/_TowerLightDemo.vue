<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-tower-light-demo>
    <div class="flex flex-wrap items-start gap-6">
      <div class="rounded-md bg-surface-primary p-4">
        <ChptTowerLight :state="state" :buzzer="buzzer" :meanings="MEANINGS" legend="all" size="lg" label="SMT-1" />
      </div>
      <div class="min-w-[min(100%,18rem)] flex-1 space-y-3">
        <div class="max-w-full overflow-x-auto">
          <ChptSegmented v-model="preset" :options="PRESET_OPTIONS" size="sm" aria-label="設備狀態" />
        </div>
        <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
          <ChptSwitch v-model="buzzer" label="蜂鳴器" />
        </div>
        <p class="text-sm text-content-secondary" data-tower-light-demo-label>{{ ariaLabel }}</p>
      </div>
    </div>

    <div>
      <h3 class="mb-2 text-sm font-semibold text-content-primary">設備牆（horizontal、sm）—— 不同時間變成閃爍的也同步閃</h3>
      <ul class="grid grid-cols-[repeat(auto-fill,minmax(9rem,1fr))] gap-2">
        <li v-for="m in machines" :key="m.id" class="flex items-center justify-between gap-2 rounded-md bg-surface-primary px-3 py-2 text-sm">
          <span class="font-mono text-content-primary">{{ m.id }}</span>
          <ChptTowerLight :state="towerLightPreset(m.status)" orientation="horizontal" size="sm" :label="m.id" />
        </li>
      </ul>
      <ChptButton class="mt-2" size="sm" is-outline icon="shuffle" @click="shuffle">隨機改變狀態</ChptButton>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：上面是單一塔燈＋圖例，下面是設備牆 */
import { computed, ref } from 'vue'
import { ChptButton, ChptSegmented, ChptSwitch, ChptTowerLight, towerLightPreset } from '@/components/library'

const MEANINGS = { red: '異常停機', yellow: '待料 / 換線', green: '生產中' }
const PRESET_OPTIONS = [
  { label: '生產', value: 'run' },
  { label: '待機', value: 'idle' },
  { label: '換線', value: 'setup' },
  { label: '異常', value: 'alarm' },
  { label: '停機', value: 'stop' },
  { label: '關機', value: 'off' },
]
const preset = ref('alarm')
const buzzer = ref(false)
const state = computed(() => towerLightPreset(preset.value))
const ariaLabel = computed(() => {
  const parts = Object.entries(state.value).map(([c, m]) => `${{ red: '紅燈', yellow: '黃燈', green: '綠燈' }[c]}${{ on: '亮', blink: '閃爍', fast: '快閃' }[m]}`)
  return `報讀：SMT-1：${[...parts, ...(buzzer.value ? ['蜂鳴器響'] : [])].join('、') || '燈號全部熄滅'}`
})

const STATUSES = ['run', 'run', 'run', 'idle', 'setup', 'alarm', 'stop']
const machines = ref(
  ['SMT-1', 'SMT-2', 'SMT-3', 'AOI-1', 'DIP-1', 'DIP-2', 'TEST-1', 'PACK-1'].map((id, i) => ({ id, status: STATUSES[i % STATUSES.length] })),
)
function shuffle() {
  const i = Math.floor(Math.random() * machines.value.length)
  machines.value[i].status = STATUSES[Math.floor(Math.random() * STATUSES.length)]
}
</script>
