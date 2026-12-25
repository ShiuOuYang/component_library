<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-spec-demo>
    <p class="text-sm text-content-secondary">輸入量測值（或拖曳滑桿），量表與下方的判定即時更新。</p>
    <div class="grid gap-4 grid-cols-1 md:grid-cols-2">
      <div v-for="item in items" :key="item.key" class="min-w-0 space-y-2 rounded-lg border border-stroke-light bg-surface-primary p-3">
        <ChptSpecGauge
          :value="item.value === '' ? null : item.value"
          :lsl="item.lsl"
          :usl="item.usl"
          :target="item.target"
          :decimals="item.decimals"
          :unit="item.unit"
          :label="item.name"
          :data-demo-gauge="item.key"
        />
        <div class="flex items-center gap-2">
          <input
            v-model.number="item.value"
            type="number"
            :step="item.step"
            class="h-control-sm w-24 shrink-0 rounded border border-stroke-default bg-surface-primary px-2 text-content-primary"
            :aria-label="`${item.name}量測值`"
            :data-demo-input="item.key"
          />
          <input
            v-model.number="item.value"
            type="range"
            :min="item.min"
            :max="item.max"
            :step="item.step"
            class="min-w-0 flex-1 accent-[rgb(var(--t-accent-solid))]"
            :aria-label="`${item.name}量測值滑桿`"
          />
        </div>
      </div>
    </div>
    <p class="text-sm" :class="ngCount ? 'text-danger-on-subtle' : 'text-success-on-subtle'" data-demo-summary>
      {{ ngCount ? `${ngCount} 項不合格` : '全部合格' }}{{ warnCount ? `，${warnCount} 項接近界限` : '' }}
    </p>
  </div>
</template>

<script setup>
/* 文件示範：雙邊、單邊規格的量測輸入，用 specStatus 統計判定 */
import { computed, reactive } from 'vue'
import { ChptSpecGauge, isSpecNg, specStatus } from '@/components/library'

const items = reactive([
  { key: 'od', name: '外徑', lsl: 9.9, usl: 10.1, target: 10, decimals: 2, unit: 'mm', value: 10.02, min: 9.8, max: 10.2, step: 0.01 },
  { key: 'len', name: '長度', lsl: 49.5, usl: 50.5, target: 50, decimals: 1, unit: 'mm', value: 50.4, min: 49, max: 51, step: 0.1 },
  { key: 'pull', name: '拉力（單邊 ≥ 50）', lsl: 50, usl: null, target: 60, decimals: 0, unit: 'N', value: 47, min: 40, max: 75, step: 1 },
  { key: 'ra', name: '粗糙度 Ra（單邊 ≤ 1.6）', lsl: null, usl: 1.6, target: null, decimals: 2, unit: 'μm', value: null, min: 0, max: 2.2, step: 0.05 },
])

const statuses = computed(() => items.map((i) => specStatus(i.value === '' ? null : i.value, i)))
const ngCount = computed(() => statuses.value.filter(isSpecNg).length)
const warnCount = computed(() => statuses.value.filter((s) => s === 'warn').length)
</script>
