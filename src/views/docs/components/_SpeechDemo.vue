<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-speech-demo>
    <p v-if="!isSupported" class="text-sm text-danger">這個瀏覽器不支援語音播報。</p>
    <template v-else>
      <div class="flex flex-wrap items-center gap-2">
        <ChptButton size="sm" is-outline icon="campaign" @click="call('A 線 3 號站，呼叫品管', 2)">A 線呼叫品管（唸兩次）</ChptButton>
        <ChptButton size="sm" is-outline icon="inventory_2" @click="call('B 線，物料不足，請補料')">B 線缺料</ChptButton>
        <ChptButton size="sm" is-outline icon="local_fire_department" @click="urgent">緊急插隊</ChptButton>
        <ChptButton size="sm" is-outline icon="stop" :disabled="!speaking && !queue.length" @click="cancel">停止</ChptButton>
      </div>
      <div class="flex flex-wrap items-end gap-3">
        <label class="flex min-w-0 flex-1 flex-col gap-1 text-sm text-content-secondary sm:max-w-xs">
          語音
          <select v-model="voiceName" class="h-control-sm rounded border border-stroke-default bg-surface-primary px-2 text-content-primary" data-speech-voice>
            <option value="">自動（依 zh-TW 挑選）</option>
            <option v-for="v in zhVoices" :key="v.voiceURI" :value="v.name">{{ v.name }}（{{ v.lang }}）</option>
          </select>
        </label>
        <label class="flex flex-col gap-1 text-sm text-content-secondary">
          語速 {{ rate.toFixed(1) }}
          <input v-model.number="rate" type="range" min="0.6" max="1.6" step="0.1" class="w-36 accent-[rgb(var(--t-accent))]" />
        </label>
        <ChptSwitch v-model="muted" label="靜音" />
      </div>
      <dl class="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm" aria-live="off">
        <dt class="text-content-secondary">正在唸</dt>
        <dd class="text-content-primary" data-speech-current>{{ current ?? '—' }}</dd>
        <dt class="text-content-secondary">排隊中</dt>
        <dd class="text-content-primary" data-speech-queue>{{ queue.length ? queue.join(' / ') : '—' }}</dd>
        <template v-if="error">
          <dt class="text-content-secondary">錯誤</dt>
          <dd class="text-danger">{{ error === 'not-allowed' ? '瀏覽器還不允許發聲：先點一下頁面再試' : error }}</dd>
        </template>
      </dl>
    </template>
  </div>
</template>

<script setup>
/* 文件示範：安東呼叫。聲音是瀏覽器內建語音，各作業系統聽起來不同 */
import { computed, ref } from 'vue'
import { ChptButton, ChptSwitch, useSpeech } from '@/components/library'

const voiceName = ref('')
const rate = ref(1)
const muted = ref(false)
const { isSupported, speak, cancel, speaking, current, queue, voices, error } = useSpeech({
  lang: 'zh-TW',
  voice: voiceName,
  rate,
  muted,
  dedupeMs: 3000,
})
const zhVoices = computed(() => voices.value.filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('zh')))

function call(text, repeat = 1) {
  void speak(text, { repeat })
}
function urgent() {
  void speak('緊急，C 區火警警報，請立即疏散', { interrupt: true, rate: 1.1 })
}
</script>
