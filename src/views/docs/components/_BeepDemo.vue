<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-beep-demo>
    <p v-if="!isSupported" class="text-sm text-danger">這個瀏覽器不支援 Web Audio。</p>
    <template v-else>
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-sm text-content-secondary">全站提示音（頁首放這個）</span>
        <ChptSoundToggle show-volume label />
      </div>
      <div class="flex flex-wrap gap-2">
        <ChptButton v-for="p in presets" :key="p.key" size="sm" is-outline :icon="p.icon" :data-beep-play="p.key" @click="fire(p.key)">
          {{ p.label }}
        </ChptButton>
      </div>
      <p class="text-sm text-content-secondary" aria-live="off" data-beep-status>
        {{ status }}
      </p>
    </template>
  </div>
</template>

<script setup>
/* 文件示範：五種內建提示音與全站靜音 */
import { ref } from 'vue'
import { ChptButton, ChptSoundToggle, useBeep } from '@/components/library'

const { isSupported, play, muted } = useBeep()

const presets = [
  { key: 'ok', label: 'OK 成功', icon: 'check_circle' },
  { key: 'ng', label: 'NG 失敗', icon: 'cancel' },
  { key: 'warn', label: '警告', icon: 'warning' },
  { key: 'done', label: '完成', icon: 'task_alt' },
  { key: 'tap', label: '按鍵', icon: 'touch_app' },
]

const status = ref('按下按鈕試聽')
function fire(key) {
  const label = presets.find((p) => p.key === key)?.label ?? key
  status.value = play(key) ? `播放：${label}` : muted.value ? '已靜音，沒有出聲' : '沒有出聲（瀏覽器尚未允許）'
}
</script>
