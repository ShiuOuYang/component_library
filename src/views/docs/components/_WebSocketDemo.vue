<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-ws-demo>
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-stroke-light pb-3">
      <h3 class="text-base font-semibold text-content-primary">設備即時狀態</h3>
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1" data-ws-status>
        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm" :class="statusView.tone">
          <span class="h-2 w-2 shrink-0 rounded-full" :class="statusView.dot" aria-hidden="true" />
          <!-- 只報讀狀態本身；倒數每秒在變，不放進 live region -->
          <span role="status">{{ statusView.text }}</span>
        </span>
        <span v-if="countdown" class="text-xs tabular-nums text-content-secondary" data-ws-countdown>{{ countdown }}</span>
      </div>
    </div>

    <ul class="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3" aria-label="設備">
      <li v-for="m in machineList" :key="m.machine" class="rounded-md bg-surface-primary p-3" :data-ws-machine="m.machine">
        <div class="flex items-center justify-between gap-2">
          <span class="font-medium text-content-primary">{{ m.machine }}</span>
          <span class="rounded px-1.5 py-0.5 text-xs" :class="STATE[m.state].tone">{{ STATE[m.state].text }}</span>
        </div>
        <dl class="mt-2 grid grid-cols-2 gap-1 text-sm">
          <dt class="text-content-secondary">產出</dt>
          <dd class="text-right tabular-nums text-content-primary">{{ m.output.toLocaleString() }}</dd>
          <dt class="text-content-secondary">爐溫</dt>
          <dd class="text-right tabular-nums text-content-primary">{{ m.temp }} °C</dd>
        </dl>
      </li>
    </ul>

    <div class="mt-3 flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline :disabled="ws.status.value !== 'open'" @click="dropAll">模擬斷線</ChptButton>
      <ChptButton size="sm" is-outline @click="ws.reconnect()">立即重新連線</ChptButton>
      <ChptButton size="sm" is-outline @click="ws.status.value === 'closed' ? ws.open() : ws.close()">
        {{ ws.status.value === 'closed' ? '連線' : '關閉連線' }}
      </ChptButton>
      <ChptSwitch v-model="serverDown" label="伺服器停機" />
    </div>
    <p class="mt-2 text-xs text-content-tertiary">已收到 {{ received }} 則訊息；心跳每 5 秒 ping 一次</p>
  </div>
</template>

<script setup>
/* 文件示範：模擬的 WebSocket 伺服器（不會真的連網路） */
import { computed, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { ChptButton, ChptSwitch, useWebSocket } from '@/components/library'

const serverDown = ref(false)
const live = new Set()
let tick = 0

class DemoSocket {
  constructor(url) {
    this.url = url
    this.readyState = 0
    this.onopen = this.onmessage = this.onerror = this.onclose = null
    live.add(this)
    this.openTimer = setTimeout(() => {
      if (serverDown.value) return this.fail()
      this.readyState = 1
      this.onopen?.(new Event('open'))
      this.pushTimer = setInterval(() => this.push(), 1500)
      this.push()
    }, 500)
  }
  push() {
    tick++
    const machine = ['SMT-01', 'SMT-02', 'DIP-01'][tick % 3]
    const states = ['run', 'run', 'run', 'idle', 'run', 'alarm']
    this.onmessage?.({ data: JSON.stringify({ machine, state: states[(tick * 7) % states.length], add: 3 + (tick % 5), temp: 238 + ((tick * 3) % 12) }) })
  }
  send(data) {
    if (this.readyState !== 1) throw new Error('not open')
    if (data === 'ping') setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: 'pong' }), 150)
  }
  close() {
    this.stop()
    this.readyState = 3
  }
  stop() {
    clearTimeout(this.openTimer)
    clearInterval(this.pushTimer)
    live.delete(this)
  }
  fail() {
    this.stop()
    this.readyState = 3
    this.onerror?.(new Event('error'))
    this.onclose?.({ code: 1006 })
  }
}

const machines = reactive({
  'SMT-01': { machine: 'SMT-01', state: 'run', output: 1280, temp: 242 },
  'SMT-02': { machine: 'SMT-02', state: 'idle', output: 964, temp: 239 },
  'DIP-01': { machine: 'DIP-01', state: 'run', output: 512, temp: 245 },
})
const machineList = computed(() => Object.values(machines))
const received = ref(0)

const ws = useWebSocket('wss://mes.example.com/machines', {
  WebSocket: DemoSocket,
  json: true,
  heartbeat: { interval: 5000, pongTimeout: 2000 },
  reconnect: { delay: 1000, maxDelay: 8000 },
  onMessage: (msg) => {
    received.value++
    const m = machines[msg.machine]
    if (!m) return
    m.state = msg.state
    m.output += msg.add
    m.temp = msg.temp
  },
})

function dropAll() {
  for (const s of [...live]) if (s.readyState === 1) s.fail()
}
// 伺服器停機時，現有連線也斷掉
watch(serverDown, (down) => down && dropAll())

// 重連倒數
const now = ref(Date.now())
const clock = setInterval(() => (now.value = Date.now()), 250)
onBeforeUnmount(() => clearInterval(clock))

const STATE = {
  run: { text: '生產中', tone: 'bg-success-subtle text-success-on-subtle' },
  idle: { text: '待機', tone: 'bg-surface-tertiary text-content-secondary' },
  alarm: { text: '警報', tone: 'bg-danger-subtle text-danger-on-subtle' },
}
const countdown = computed(() => {
  if (ws.status.value !== 'reconnecting' || !ws.nextRetryAt.value) return ''
  const left = Math.max(0, Math.ceil((ws.nextRetryAt.value - now.value) / 1000))
  return left > 0 ? `${left} 秒後第 ${ws.retries.value} 次重試` : `第 ${ws.retries.value} 次重試中`
})
const statusView = computed(() => {
  switch (ws.status.value) {
    case 'open':
      return { text: '已連線', tone: 'bg-success-subtle text-success-on-subtle', dot: 'bg-success-solid' }
    case 'connecting':
      return { text: '連線中…', tone: 'bg-info-subtle text-info-on-subtle', dot: 'bg-info-solid' }
    case 'reconnecting':
      return { text: '已斷線，自動重新連線', tone: 'bg-warning-subtle text-warning-on-subtle', dot: 'bg-warning-solid' }
    case 'paused':
      return { text: ws.pausedBy.value === 'offline' ? '離線，恢復網路後自動連線' : '分頁在背景，已暫停', tone: 'bg-surface-tertiary text-content-secondary', dot: 'bg-stroke-default' }
    default:
      return { text: '已關閉', tone: 'bg-surface-tertiary text-content-secondary', dot: 'bg-stroke-default' }
  }
})
</script>
