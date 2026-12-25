<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-voice-demo>
    <div class="flex flex-wrap items-center gap-3">
      <ChptButton
        size="sm"
        :color="enabled ? 'danger' : 'primary'"
        :icon="enabled ? 'mic_off' : 'mic'"
        data-demo-voice-toggle
        @click="toggle"
      >
        {{ enabled ? '停止聆聽' : '開始聆聽' }}
      </ChptButton>
      <ChptSwitch v-model="simulate" label="模擬語音（不用麥克風）" :disabled="enabled" />
      <span class="inline-flex items-center gap-1.5 text-sm" :class="listening ? 'text-success' : 'text-content-secondary'" data-demo-voice-state>
        <span class="size-2 rounded-full" :class="listening ? 'bg-success animate-pulse' : 'bg-content-tertiary'" aria-hidden="true" />
        {{ listening ? '聆聽中' : enabled ? '重新連線中…' : '未啟動' }}
      </span>
    </div>

    <p v-if="!simulate && !nativeSupported" class="text-sm text-danger">這個瀏覽器不支援語音辨識，請打開「模擬語音」或用下面的輸入框。</p>
    <p v-if="error" class="text-sm text-danger" data-demo-voice-error>{{ errorText }}</p>

    <div v-if="simulate" class="flex flex-wrap gap-2" data-demo-voice-phrases>
      <span class="w-full text-xs text-content-secondary">模擬說：</span>
      <ChptButton v-for="p in phrases" :key="p" size="sm" is-outline :disabled="!listening" @click="sim.say(p)">{{ p }}</ChptButton>
    </div>

    <form class="flex gap-2" @submit.prevent="typed">
      <ChptInput v-model="text" class="min-w-0 flex-1" placeholder="或直接打字，例如：完成 5 件" aria-label="指令文字" data-demo-voice-input />
      <ChptButton size="sm" is-outline type="submit">送出</ChptButton>
    </form>

    <div class="grid gap-4 grid-cols-1 sm:grid-cols-2">
      <div class="rounded-lg border border-stroke-light bg-surface-primary p-3">
        <div class="text-xs text-content-secondary">目前狀態</div>
        <div class="mt-1 flex items-baseline gap-2">
          <span class="text-2xl font-bold" :class="running ? 'text-success' : 'text-warning'" data-demo-voice-run>{{ running ? '生產中' : '暫停' }}</span>
          <span class="text-sm text-content-secondary">第 {{ unit }} 件</span>
        </div>
        <div class="mt-1 text-sm text-content-primary">完成數量 <strong class="tabular-nums" data-demo-voice-count>{{ count }}</strong></div>
        <div class="mt-2 min-h-5 truncate text-sm text-content-secondary" aria-live="off">
          <span v-if="interim" class="italic">{{ interim }}…</span>
          <span v-else-if="transcript">聽到：{{ transcript }}</span>
        </div>
      </div>
      <ol class="max-h-40 space-y-1 overflow-y-auto rounded-lg border border-stroke-light bg-surface-primary p-3 text-sm" aria-label="指令紀錄" data-demo-voice-log>
        <li v-if="!log.length" class="text-content-secondary">還沒有指令</li>
        <li v-for="item in log" :key="item.key" class="flex min-w-0 gap-2">
          <span class="shrink-0 tabular-nums text-content-tertiary">{{ item.time }}</span>
          <span class="min-w-0 truncate" :class="item.ok ? 'text-content-primary' : 'text-content-secondary'">{{ item.text }}</span>
        </li>
      </ol>
    </div>
    <p class="text-xs text-content-secondary">可以說：開始 / 開工、暫停 / 停一下、完成十二件、下一個、備註 刀具磨損</p>
  </div>
</template>

<script setup>
/* 文件示範：工站語音指令。預設用模擬語音；關掉模擬時用瀏覽器的語音辨識（要麥克風權限） */
import { computed, ref } from 'vue'
import { ChptButton, ChptInput, ChptSwitch, createSimulatedSpeechRecognition, isVoiceSupported, useVoiceCommand } from '@/components/library'

const commands = [
  { id: 'start', phrases: ['開始', '開工', '繼續'], label: '開始' },
  { id: 'pause', phrases: ['暫停', '停一下'], label: '暫停' },
  { id: 'done', phrases: ['完成', '做好'], args: 'number', label: '完成數量' },
  { id: 'next', phrases: ['下一個', '下一件'], label: '下一件' },
  { id: 'note', phrases: ['備註'], args: 'text', label: '備註' },
]
const phrases = ['開始', '完成十二件', '下一個', '停一下', '備註 刀具磨損', '今天天氣很好']

const sim = createSimulatedSpeechRecognition()
const nativeSupported = isVoiceSupported()
const simulate = ref(true)
const text = ref('')
const running = ref(false)
const count = ref(0)
const unit = ref(1)
const log = ref([])
let seq = 0

function push(textValue, ok) {
  const time = new Date().toLocaleTimeString('zh-TW', { hour12: false })
  log.value = [{ key: ++seq, time, text: textValue, ok }, ...log.value].slice(0, 20)
}

const { listening, enabled, transcript, interim, error, toggle, handle } = useVoiceCommand({
  commands,
  lang: 'zh-TW',
  recognition: () => (simulate.value ? sim : undefined),
  onCommand(m) {
    if (m.id === 'start') running.value = true
    else if (m.id === 'pause') running.value = false
    else if (m.id === 'done') count.value += m.value
    else if (m.id === 'next') unit.value++
    const detail = m.value !== undefined ? `：${m.value}` : ''
    push(`${m.command.label}${detail}（${m.transcript}）`, true)
  },
  onNoMatch(t) {
    push(`聽不懂：${t}`, false)
  },
})

const errorText = computed(
  () =>
    ({
      unsupported: '這個瀏覽器不支援語音辨識',
      denied: '沒有麥克風權限：請在網址列允許使用麥克風',
      'no-microphone': '找不到麥克風',
      network: '連不到語音辨識服務（Chrome 需要連外網路）',
      failed: '辨識失敗，請再試一次',
    })[error.value] ?? '',
)

function typed() {
  if (!text.value.trim()) return
  handle(text.value)
  text.value = ''
}
</script>
