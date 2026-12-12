<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-li-demo>
    <p class="text-xs text-content-secondary">選一個情境帶入條件，或直接改數字看 LI 即時變化。把水平距離拉近、把起點墊高到腰部，LI 會明顯下降。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in presets" :key="p.name" size="sm" is-outline color="secondary" icon="inventory_2" :data-demo-li="p.key" @click="use(p)">{{ p.name }}</ChptButton>
    </div>
    <ChptLiftingIndex ref="li" v-model="list" :task="presets[0].task" assessor="EHS 吳" title="包裝線人因評估" />
  </div>
</template>

<script setup>
/* 文件示範：NIOSH 抬舉指數 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptLiftingIndex } from '@/components/library'

const presets = [
  {
    key: 'carton',
    name: '紙箱從地面上棧板',
    task: { load: 12, origin: { h: 45, v: 15, a: 0 }, dest: { h: 40, v: 90, a: 45 }, freq: 3, duration: 'moderate', coupling: 'fair', destControl: false },
  },
  {
    key: 'raised',
    name: '改用升降台後',
    task: { load: 12, origin: { h: 30, v: 70, a: 0 }, dest: { h: 30, v: 90, a: 0 }, freq: 3, duration: 'moderate', coupling: 'good', destControl: false },
  },
  {
    key: 'mold',
    name: '搬模具上機台',
    task: { load: 25, origin: { h: 50, v: 40, a: 30 }, dest: { h: 55, v: 120, a: 0 }, freq: 0.2, duration: 'short', coupling: 'poor', destControl: true },
  },
]
const list = ref([])
const li = useTemplateRef('li')
function use(p) {
  li.value?.setTask(p.task)
}
</script>
