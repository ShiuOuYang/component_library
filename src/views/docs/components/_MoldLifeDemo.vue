<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-mold-demo>
    <p class="text-xs text-content-secondary">點模具卡片的「上機」或下方代碼模擬掃描。上機後按「+1 打」或「快轉 50 打」模擬生產，接近保養會先提醒、到保養打數就擋下；保養完成後才能再上機。M-205 已經需要保養，M-311 壽命快到了。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="m in molds" :key="m.id" size="sm" is-outline color="secondary" icon="qr_code_2" :data-demo-mold="m.id" @click="ml?.scan(m.id)">{{ m.id }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="fast_forward" data-demo-mold-ff @click="ml?.count(50)">快轉 50 打</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-mold-reset @click="reset">重來</ChptButton>
    </div>
    <ChptMoldLife ref="ml" v-model="molds" v-model:mounted="mounted" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：模具壽命 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptMoldLife } from '@/components/library'

const seed = () => [
  { id: 'M-101', name: '手機殼上蓋', cavities: 4, shots: 18420, sincePm: 2860, pmInterval: 3000, life: 300000 },
  { id: 'M-205', name: '電池蓋', cavities: 2, shots: 64000, sincePm: 5000, pmInterval: 5000, life: 200000 },
  { id: 'M-311', name: '按鍵組', cavities: 8, shots: 99820, sincePm: 400, pmInterval: 2000, life: 100000 },
  { id: 'M-402', name: '充電座底殼', shots: 1200, sincePm: 1200, pmInterval: 0, life: 0 },
]
const molds = ref(seed())
const mounted = ref('')
const ml = useTemplateRef('ml')
function reset() {
  molds.value = seed()
  mounted.value = ''
}
</script>
