<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-kiosk-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton icon="tablet" color="primary" data-demo-kiosk-enter :disabled="active" @click="kiosk?.enter()">進入平板模式</ChptButton>
      <ChptButton icon="logout" is-outline :disabled="!active" @click="kiosk?.exit()">直接離開（後台解除）</ChptButton>
      <ChptSwitch v-model="useFullscreen" label="全螢幕" :disabled="active" />
    </div>
    <p class="text-sm text-content-secondary">
      狀態：<strong class="text-content-primary" data-demo-kiosk-state>{{ active ? '平板模式中' : '一般模式' }}</strong>。
      進入後試試上一頁、右鍵、Ctrl + 滾輪、F5；離開請<strong>長按畫面右上角 2 秒</strong>，PIN 碼 <code>1234</code>。
    </p>
    <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-demo-kiosk-log>
      <li v-for="(line, i) in log" :key="i">{{ line }}</li>
    </ul>
    <ChptKioskMode
      ref="kiosk"
      v-model="active"
      pin="1234"
      :hold-ms="2000"
      :fullscreen="useFullscreen"
      @enter="push('enter')"
      @exit="push('exit')"
      @blocked="(kind) => push(`blocked: ${kind}`)"
      @error="(kind) => push(`error: ${kind}`)"
    />
  </div>
</template>

<script setup>
/* 文件示範：進入後整個文件頁進入平板模式，長按右上角輸入 1234 離開 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptKioskMode, ChptSwitch } from '@/components/library'

const active = ref(false)
const useFullscreen = ref(true)
const kiosk = useTemplateRef('kiosk')
const log = ref([])
const push = (line) => (log.value = [`${new Date().toLocaleTimeString()} ${line}`, ...log.value].slice(0, 6))
</script>
