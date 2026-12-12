<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-pb-demo>
    <p class="text-xs text-content-secondary">
      點箱號模擬掃描。每層 4 箱、疊 3 層，同訂單同目的地，總重上限 160 kg（棧板 20 kg）。試試別張訂單的箱子。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline color="secondary" icon="qr_code" data-demo-pb-next @click="next">下一箱 {{ nextId }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="qr_code" data-demo-pb-other @click="pb?.scan('CT-9001')">別張訂單 CT-9001</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="qr_code" data-demo-pb-heavy @click="pb?.scan('CT-HEAVY')">重箱 CT-HEAVY</ChptButton>
    </div>
    <ChptPalletBuild
      ref="pb"
      v-model="cartons"
      :lookup="lookup"
      :per-layer="4"
      :layers="3"
      :max-weight="160"
      :tare="20"
      :pallet-id="`PL-${String(pallet).padStart(4, '0')}`"
      :listen="false"
      @close="pallet += 1"
    />
  </div>
</template>

<script setup>
/* 文件示範：箱子掃上棧板 */
import { computed, ref, useTemplateRef } from 'vue'
import { ChptButton, ChptPalletBuild } from '@/components/library'

const lookup = async (code) => {
  await new Promise((r) => setTimeout(r, 150))
  const c = code.toUpperCase()
  if (c === 'CT-9001') return { carton: c, order: 'SO-7788', dest: '高雄倉', part: 'PSU-650W', qty: 4, weight: 11.2 }
  if (c === 'CT-HEAVY') return { carton: c, order: 'SO-5521', dest: '台北倉', part: 'PSU-650W', qty: 30, weight: 95 }
  if (/^CT-1\d{3}$/.test(c)) return { carton: c, order: 'SO-5521', dest: '台北倉', part: 'PSU-650W', qty: 4, weight: 11.2 }
  return null
}
const cartons = ref([])
const pallet = ref(1)
const seq = ref(1)
const nextId = computed(() => `CT-${1000 + seq.value}`)
const pb = useTemplateRef('pb')
async function next() {
  const id = nextId.value
  if (await pb.value?.scan(id)) seq.value += 1
}
</script>
