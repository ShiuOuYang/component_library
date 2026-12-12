<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-permit-demo>
    <p class="text-xs text-content-secondary">選種類、地點，勾完安全措施、填氣體讀值（動火：O2 19.5–23.5%、LEL ≤ 10%）後開立。清單裡已放兩張：一張快到期、一張逾時，逾時的會跳提醒。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline color="secondary" icon="local_fire_department" data-demo-permit-fill @click="fill">帶入動火範例</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-permit-reset @click="permits = seed()">重來</ChptButton>
    </div>
    <ChptWorkPermit ref="wp" v-model="permits" :templates="templates" :locations="locations" applicant="E07 陳安全" title="廠務作業許可" />
  </div>
</template>

<script setup>
/* 文件示範：作業許可 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptWorkPermit } from '@/components/library'

const templates = [
  {
    id: 'hot',
    name: '動火',
    checks: [
      { id: 'ext', label: '滅火器就位' },
      { id: 'clear', label: '清除可燃物', hint: '半徑 10 m' },
      { id: 'cover', label: '下方開口已覆蓋' },
    ],
    gases: [
      { id: 'O2', label: 'O2', unit: '%', min: 19.5, max: 23.5 },
      { id: 'LEL', label: 'LEL', unit: '%', max: 10 },
    ],
    validHours: 8,
    needWatcher: true,
  },
  {
    id: 'confined',
    name: '侷限空間',
    checks: [
      { id: 'vent', label: '強制通風' },
      { id: 'isolate', label: '管線隔離上鎖' },
      { id: 'rescue', label: '救援設備就位' },
    ],
    gases: [
      { id: 'O2', label: 'O2', unit: '%', min: 19.5, max: 23.5 },
      { id: 'LEL', label: 'LEL', unit: '%', max: 10 },
      { id: 'H2S', label: 'H2S', unit: 'ppm', max: 10 },
      { id: 'CO', label: 'CO', unit: 'ppm', max: 35 },
    ],
    validHours: 4,
    needWatcher: true,
  },
  {
    id: 'height',
    name: '高處',
    checks: [
      { id: 'belt', label: '全身式安全帶' },
      { id: 'anchor', label: '確認錨點' },
    ],
    validHours: 8,
  },
]
const locations = ['鍋爐房', 'A 棟 2F 走道', '廢水池', '屋頂冷卻塔']
const H = 3_600_000
function seed() {
  const now = Date.now()
  return [
    { id: 'PTW-DEMO-01', type: 'height', location: '屋頂冷卻塔', work: '更換風扇馬達', checks: ['belt', 'anchor'], gas: {}, applicant: 'E07 陳安全', issuedAt: now - 7.7 * H, expiresAt: now + 0.3 * H, status: 'active' },
    { id: 'PTW-DEMO-02', type: 'confined', location: '廢水池', work: '清理沉澱槽', checks: ['vent', 'isolate', 'rescue'], gas: { O2: 20.6, LEL: 0, H2S: 2, CO: 5 }, watcher: '林志工', applicant: 'E07 陳安全', issuedAt: now - 4.2 * H, expiresAt: now - 0.2 * H, status: 'active' },
  ]
}
const permits = ref(seed())
const wp = useTemplateRef('wp')
function fill() {
  wp.value?.issue({ type: 'hot', location: '鍋爐房', work: '焊接蒸汽管', checks: ['ext', 'clear', 'cover'], gas: { O2: 20.9, LEL: 0 }, watcher: '王小明' })
}
</script>
