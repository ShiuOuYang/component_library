<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-patrol-demo>
    <p class="text-xs text-content-secondary">點檢查點代碼模擬掃描標籤，再選正常或異常（異常要寫說明）。預設要依順序巡邏；關掉「依序」後可以跳點，跳過的點會標成漏掃。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="p in points" :key="p.id" size="sm" is-outline color="secondary" icon="nfc" :data-demo-patrol="p.id" @click="pr?.scan(p.id)">{{ p.id }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" :icon="ordered ? 'toggle_on' : 'toggle_off'" data-demo-patrol-order @click="ordered = !ordered">依序：{{ ordered ? '開' : '關' }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-patrol-reset @click="hits = []">重來</ChptButton>
    </div>
    <ChptPatrolRoute ref="pr" v-model="hits" :points="points" :ordered="ordered" operator="G07" title="夜間巡邏 A 線" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：巡邏打點 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptPatrolRoute } from '@/components/library'

const points = [
  { id: 'CP-01', name: '正門警衛室', area: '廠區入口', hint: '確認鐵捲門已降下、監視器燈號正常' },
  { id: 'CP-02', name: '原料倉', area: 'B 棟 1F', hint: '倉門上鎖，消防通道淨空' },
  { id: 'CP-03', name: '配電室', area: 'B 棟 1F', hint: '無異味、無異音，門禁正常' },
  { id: 'CP-04', name: '化學品儲存區', area: '戶外', hint: '圍堤無洩漏，滅火器在定位' },
  { id: 'CP-05', name: '後門', area: '卸貨區', hint: '後門上鎖，照明正常' },
]
const ordered = ref(true)
const hits = ref([])
const pr = useTemplateRef('pr')
</script>
