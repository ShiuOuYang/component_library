<template>
  <ol class="flex items-center">
    <template v-for="(step, index) in props.steps" :key="index">
      <li
        class="flex items-center shrink-0"
        :class="stepClass(step)"
        :aria-current="step.status === 'process' ? 'step' : undefined"
      >
        <!-- 節點 -->
        <div class="flex flex-col items-center sr-only-parent">
          <span
            class="flex items-center justify-center rounded-full border-2 font-semibold text-sm"
            :class="nodeClass(step)"
            :style="{ width: `${nodeSize}px`, height: `${nodeSize}px` }"
          >
            <!-- color="current"：跟著節點的白字。ChptIcon 預設 content-tertiary，原本是灰勾壓在藍底上（對比 1.09，幾乎看不見） -->
            <ChptIcon v-if="step.status === 'done'" :size="nodeSize - 4" color="current" aria-hidden="true">check</ChptIcon>
            <template v-else>{{ index + 1 }}</template>
          </span>
          <span
            v-if="props.showLabel"
            class="mt-1 text-xs whitespace-nowrap"
            :class="labelClass(step)"
          >
            {{ step.title }}
          </span>
          <!-- 狀態只靠顏色與打勾圖示表達，補一段只給輔助技術讀的文字 -->
          <span class="sr-only">{{ statusText(step) }}</span>
        </div>

        <!-- 連接線（純視覺） -->
        <div
          v-if="index < props.steps.length - 1"
          aria-hidden="true"
          class="mx-2 h-0.5 rounded-full flex-1 min-w-[24px]"
          :class="props.steps[index + 1]?.status === 'done' ? 'bg-accent-solid' : 'bg-surface-muted'"
        />
      </li>
    </template>
  </ol>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'

/**
 * ChptSteps（CHPT 主題） - 步驟條元件
 *
 * 特性：
 * - 以 steps 陣列定義步驟與狀態
 * - 支援 pending / process / done 三種狀態
 * - 完整 Props / Emits 型別定義
 */

type StepStatus = 'pending' | 'process' | 'done'

interface StepItem {
  title: string
  status?: StepStatus
}

interface ChptStepsProps {
  /** 步驟定義 */
  steps?: StepItem[]
  /** 是否顯示標題 */
  showLabel?: boolean
}

/** 元件內建文字（ChptConfigProvider 的 locale；預設繁中） */
const t = useLocale()
const props = withDefaults(defineProps<ChptStepsProps>(), {
  steps: () => [],
  showLabel: true,
})

const nodeSize = computed(() => 28)

/** 步驟 node 樣式 */
function nodeClass(step: StepItem): string {
  // 尺寸原本是動態拼出來的 `w-[28px]`：Tailwind 只掃原始碼裡完整的 class 字串，
  // 這種拼接永遠不會被產生 —— 圓圈沒有尺寸，縮成數字大小的橢圓。改用 inline style
  if (step.status === 'done') return 'bg-accent-solid border-stroke-focus text-white'
  if (step.status === 'process') return 'border-stroke-focus text-accent-on-subtle bg-accent-subtle'
  return 'border-stroke-default text-content-tertiary bg-surface-primary'
}

/** 外部容器樣式 */
/** 步驟狀態的文字說明（僅供螢幕閱讀器） */
function statusText(step: StepItem): string {
  const s = t.value.steps
  const map: Record<string, string> = {
    done: s.done,
    process: s.process,
    // StepStatus 是 'pending'，原本只寫了 'wait'：尚未開始的步驟什麼都不唸
    pending: s.pending,
    wait: s.pending,
    error: s.error,
  }
  return map[step.status ?? 'wait'] ?? ''
}

function stepClass(step: StepItem): string {
  return step.status === 'process' ? 'opacity-100' : ''
}

/** 標籤樣式 */
function labelClass(step: StepItem): string {
  if (step.status === 'done') return 'text-accent'
  if (step.status === 'process') return 'text-accent font-medium'
  return 'text-content-tertiary'
}
</script>

<style scoped>
/* 使用 Tailwind 工具類，無需額外樣式 */
</style>
