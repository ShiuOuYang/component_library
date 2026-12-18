<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-kz-demo>
    <p class="text-xs text-content-secondary">填問題、做法、選效益類別後送出提案。示範開啟了審核權限：待審核的提案可以評分核准（依總分給等級與獎金），核准後標記實施、結案，或不採用。</p>
    <div class="flex flex-wrap items-center gap-2">
      <ChptSwitch v-model="canReview" label="審核權限" size="sm" data-demo-kz-review />
      <ChptButton size="sm" is-outline color="secondary" icon="restart_alt" data-demo-kz-reset @click="ideas = seed()">重來</ChptButton>
    </div>
    <ChptKaizenIdea v-model="ideas" :areas="['SMT', '組裝', '包裝', '倉庫']" proposer="OP12 王小美" :can-review="canReview" reviewer="課長 林" currency="NT$" title="12 月改善提案" />
  </div>
</template>

<script setup>
/* 文件示範：改善提案 */
import { ref } from 'vue'
import { ChptButton, ChptKaizenIdea, ChptSwitch } from '@/components/library'

const D = 86_400_000
function seed() {
  const now = Date.now()
  return [
    {
      id: 'KZ-DEMO-001',
      title: '包裝站膠帶機移到右手邊',
      problem: '慣用右手的人要轉身拿膠帶，每箱多 3 秒',
      idea: '膠帶機移到工作台右側並加固定座',
      benefits: ['delivery', 'morale'],
      saving: 18000,
      area: '包裝',
      proposer: 'OP07 陳大文',
      at: now - 6 * D,
      status: 'approved',
      scores: { effect: 6, creativity: 3, spread: 4 },
      score: 13,
      grade: 'B',
      reward: 1500,
      history: [
        { status: 'submitted', at: now - 6 * D, by: 'OP07 陳大文' },
        { status: 'approved', at: now - 4 * D, by: '課長 林', note: '可推廣到其他包裝站' },
      ],
    },
    {
      id: 'KZ-DEMO-002',
      title: '回焊爐出口加集錫盤',
      problem: '錫渣掉在地上要停線清掃，也有滑倒風險',
      idea: '出口下方加可抽出的集錫盤，每班倒一次',
      benefits: ['safety', 'quality'],
      saving: 8000,
      area: 'SMT',
      proposer: 'OP21 張小琪',
      at: now - 1 * D,
      status: 'submitted',
      history: [{ status: 'submitted', at: now - 1 * D, by: 'OP21 張小琪' }],
    },
  ]
}
const ideas = ref(seed())
const canReview = ref(true)
</script>
