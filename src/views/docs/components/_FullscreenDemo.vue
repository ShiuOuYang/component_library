<template>
  <div class="space-y-3" data-fullscreen-demo>
    <div
      ref="board"
      class="flex flex-col gap-3 rounded-lg border border-stroke-light bg-surface-secondary"
      :class="full ? 'h-full justify-center overflow-auto p-8 sm:p-12' : 'p-4'"
      data-fullscreen-board
    >
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="font-semibold text-content-primary" :class="full ? 'text-3xl' : 'text-base'">A 線 即時產出</h3>
        <div class="flex items-center gap-2">
          <span class="tabular-nums text-content-secondary" :class="full ? 'text-xl' : 'text-sm'">{{ clock }}</span>
          <ChptButton size="sm" color="secondary" is-outline icon="support_agent" data-demo-call @click="calling = true">呼叫支援</ChptButton>
          <ChptFullscreenToggle :target="board" :keep-awake="keepAwake" @change="full = $event" />
        </div>
      </div>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div v-for="k in KPIS" :key="k.label" class="rounded-md bg-surface-primary p-3">
          <div class="text-content-secondary" :class="full ? 'text-lg' : 'text-xs'">{{ k.label }}</div>
          <div class="font-bold tabular-nums" :class="[k.tone, full ? 'text-6xl' : 'text-2xl']">{{ k.value }}</div>
        </div>
      </div>
    </div>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-content-secondary">
      <ChptSwitch v-model="keepAwake" label="全螢幕時螢幕常亮" />
      <span>常亮：{{ wakeSupported ? '這個瀏覽器支援' : '這個瀏覽器不支援（需要 https）' }}</span>
      <span v-if="!fsSupported">這個瀏覽器不能讓元素全螢幕（例如 iPhone），按鈕不會顯示</span>
    </div>

    <!-- 寫在看板外面：全螢幕時會放進看板裡 -->
    <ChptModal v-model="calling" title="呼叫支援" size="sm">
      <ChptInput v-model="note" label="哪一站、什麼狀況" placeholder="例如 SMT-02 吸嘴堵塞" full-width />
      <template #footer>
        <div class="flex justify-end gap-2">
          <ChptButton size="sm" is-outline @click="calling = false">取消</ChptButton>
          <ChptButton size="sm" data-demo-send @click="send">送出</ChptButton>
        </div>
      </template>
    </ChptModal>
  </div>
</template>

<script setup>
/* 文件示範：看板卡片右上角的全螢幕按鈕；全螢幕時放大字級，對話框與訊息照樣看得到 */
import { onBeforeUnmount, ref, useTemplateRef } from 'vue'
import { ChptButton, ChptFullscreenToggle, ChptInput, ChptModal, ChptSwitch, isFullscreenSupported, useToast, useWakeLock } from '@/components/library'

const KPIS = [
  { label: '目標', value: '1,200', tone: 'text-content-primary' },
  { label: '實際', value: '1,086', tone: 'text-accent' },
  { label: '達成率', value: '90.5%', tone: 'text-content-primary' },
]

const board = useTemplateRef('board')
const full = ref(false)
const keepAwake = ref(true)
const fsSupported = isFullscreenSupported()
const wakeSupported = useWakeLock().isSupported

const calling = ref(false)
const note = ref('')
const toast = useToast()
function send() {
  toast.success(`已通知設備課：${note.value || '沒有填說明'}`)
  calling.value = false
  note.value = ''
}

const fmt = new Intl.DateTimeFormat('zh-TW', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
const clock = ref(fmt.format(new Date()))
const timer = setInterval(() => (clock.value = fmt.format(new Date())), 1000)
onBeforeUnmount(() => clearInterval(timer))
</script>
