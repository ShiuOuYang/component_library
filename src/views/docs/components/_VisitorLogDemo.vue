<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-visitor-demo>
    <p class="text-xs text-content-secondary">示範已有兩位訪客在廠，其中一位已停留超過 2 小時（max-stay 設 120 分）。點訪客證號模擬刷證：在廠的就離廠，沒用過的就填進證號欄位。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-for="b in ['V-01', 'V-02', 'V-03']" :key="b" size="sm" is-outline color="secondary" icon="badge" :data-demo-visitor="b" @click="vl?.scan(b)">{{ b }}</ChptButton>
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-visitor-reset @click="visits = seed()">重來</ChptButton>
    </div>
    <ChptVisitorLog ref="vl" v-model="visits" :briefing="briefing" :max-stay="120" :listen="false" />
  </div>
</template>

<script setup>
/* 文件示範：訪客登記 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptVisitorLog } from '@/components/library'

const briefing = ['全程配戴訪客證，由受訪人陪同', '生產區禁止拍照與攝影', '依地面標線行走，注意堆高機']
const seed = () => {
  const now = Date.now()
  return [
    { id: 's1', name: '陳大文', company: '大成電子', host: '林經理', badge: 'V-01', purpose: '品質會議', briefed: true, inAt: now - 145 * 60_000 },
    { id: 's2', name: '黃雅婷', company: '全通物流', host: '倉管 王組長', badge: 'V-02', briefed: true, inAt: now - 25 * 60_000 },
  ]
}
const visits = ref(seed())
const vl = useTemplateRef('vl')
</script>
