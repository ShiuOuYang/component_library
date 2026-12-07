<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-sse-demo>
    <div class="flex flex-wrap items-center justify-between gap-3 border-b border-stroke-light pb-3">
      <h3 class="text-base font-semibold text-content-primary">月報表產生中（{{ jobId }}）</h3>
      <div class="flex flex-wrap items-center gap-x-2 gap-y-1" data-sse-status>
        <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm" :class="statusView.tone">
          <span class="h-2 w-2 shrink-0 rounded-full" :class="statusView.dot" aria-hidden="true" />
          <span role="status">{{ statusView.text }}</span>
        </span>
        <span v-if="countdown" class="text-xs tabular-nums text-content-secondary" data-sse-countdown>{{ countdown }}</span>
      </div>
    </div>

    <div class="mt-3">
      <div class="mb-1 flex items-center justify-between gap-2 text-sm">
        <span class="text-content-secondary">{{ step }}</span>
        <span class="tabular-nums font-medium text-content-primary" data-sse-percent>{{ percent }}%</span>
      </div>
      <ChptProgress :model-value="percent" :status="finished ? 'success' : 'primary'" :show-label="false" aria-label="報表產生進度" />
    </div>

    <ol class="mt-3 max-h-40 overflow-y-auto rounded-md bg-surface-primary p-3 font-mono text-xs leading-5" tabindex="0" aria-label="伺服器事件" data-sse-log>
      <li v-for="item in log" :key="item.key" :class="item.resumed ? 'text-content-primary font-semibold' : 'text-content-secondary'">
        <span class="tabular-nums">#{{ item.id }}</span> {{ item.text }}
      </li>
      <li v-if="!log.length" class="text-content-tertiary">等待伺服器事件…</li>
    </ol>

    <div class="mt-3 flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline :disabled="sse.status.value !== 'open'" @click="dropAll">模擬斷線</ChptButton>
      <ChptButton size="sm" is-outline @click="restart">重新產生</ChptButton>
      <ChptSwitch v-model="serverDown" label="伺服器停機" />
    </div>
    <p class="mt-2 text-xs text-content-tertiary">斷線後重連會帶上最後的事件 id（<code>?lastEventId=</code>），伺服器從那裡接著送，進度不會重來。</p>
  </div>
</template>

<script setup>
/* 文件示範：模擬的 Server-Sent Events 伺服器（不會真的連網路） */
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ChptButton, ChptProgress, ChptSwitch, useEventSource } from '@/components/library'

const STEPS = ['讀取工單', '彙總產量', '計算良率', '產生圖表', '輸出 Excel']
const TOTAL = 20
const serverDown = ref(false)
const live = new Set()

class DemoEventSource {
  constructor(url) {
    this.url = url
    this.readyState = 0
    this.onopen = this.onmessage = this.onerror = null
    this.listeners = {}
    live.add(this)
    const from = Number(new URL(url, 'https://x').searchParams.get('lastEventId') || 0)
    this.next = from + 1
    this.resumed = from > 0
    this.openTimer = setTimeout(() => {
      if (serverDown.value) return this.fail()
      this.readyState = 1
      this.onopen?.(new Event('open'))
      this.pushTimer = setInterval(() => this.push(), 700)
    }, 400)
  }
  addEventListener(type, fn) {
    ;(this.listeners[type] ||= new Set()).add(fn)
  }
  removeEventListener(type, fn) {
    this.listeners[type]?.delete(fn)
  }
  emit(type, data, id) {
    const ev = { type, data: JSON.stringify(data), lastEventId: String(id) }
    this.listeners[type]?.forEach((fn) => fn(ev))
  }
  push() {
    const id = this.next++
    if (id > TOTAL) {
      this.emit('done', { file: `月報_${jobId.value}.xlsx` }, id)
      return this.stop()
    }
    const pct = Math.round((id / TOTAL) * 100)
    this.emit('progress', { percent: pct, step: STEPS[Math.min(STEPS.length - 1, Math.floor(((id - 1) / TOTAL) * STEPS.length))], resumed: this.resumed }, id)
    this.resumed = false
  }
  close() {
    this.stop()
    this.readyState = 2
  }
  stop() {
    clearTimeout(this.openTimer)
    clearInterval(this.pushTimer)
    live.delete(this)
  }
  fail() {
    this.stop()
    this.readyState = 2
    this.onerror?.(new Event('error'))
  }
}

let seq = 0
let jobNo = 1201
const jobId = ref('R-1201')
const percent = ref(0)
const step = ref('等待開始')
const finished = ref(false)
const log = ref([])

const sse = useEventSource(() => `/api/reports/${jobId.value}/events`, {
  EventSource: DemoEventSource,
  json: true,
  events: ['progress', 'done'],
  lastEventIdParam: 'lastEventId',
  reconnect: { delay: 1000, maxDelay: 8000 },
  onEvent: (name, data, ev) => {
    if (name === 'progress') {
      percent.value = data.percent
      step.value = data.step
      log.value.push({ key: ++seq, id: ev.lastEventId, text: `progress ${data.percent}%${data.resumed ? '（重連後接續）' : ''}`, resumed: data.resumed })
    } else if (name === 'done') {
      finished.value = true
      step.value = `完成：${data.file}`
      log.value.push({ key: ++seq, id: ev.lastEventId, text: `done ${data.file}` })
      sse.close()
    }
    if (log.value.length > 40) log.value.splice(0, log.value.length - 40)
  },
})

function dropAll() {
  for (const s of [...live]) if (s.readyState === 1) s.fail()
}
watch(serverDown, (down) => down && dropAll())

function restart() {
  percent.value = 0
  step.value = '等待開始'
  finished.value = false
  log.value = []
  jobId.value = `R-${++jobNo}`
  sse.open()
}

const now = ref(Date.now())
const clock = setInterval(() => (now.value = Date.now()), 250)
onBeforeUnmount(() => clearInterval(clock))

const countdown = computed(() => {
  if (sse.status.value !== 'reconnecting' || !sse.nextRetryAt.value) return ''
  const left = Math.max(0, Math.ceil((sse.nextRetryAt.value - now.value) / 1000))
  return left > 0 ? `${left} 秒後第 ${sse.retries.value} 次重試` : `第 ${sse.retries.value} 次重試中`
})
const statusView = computed(() => {
  switch (sse.status.value) {
    case 'open':
      return { text: '接收中', tone: 'bg-success-subtle text-success-on-subtle', dot: 'bg-success-solid' }
    case 'connecting':
      return { text: '連線中…', tone: 'bg-info-subtle text-info-on-subtle', dot: 'bg-info-solid' }
    case 'reconnecting':
      return { text: '已斷線，自動重新連線', tone: 'bg-warning-subtle text-warning-on-subtle', dot: 'bg-warning-solid' }
    case 'paused':
      return { text: '離線，恢復網路後自動連線', tone: 'bg-surface-tertiary text-content-secondary', dot: 'bg-stroke-default' }
    default:
      return finished.value
        ? { text: '已完成', tone: 'bg-success-subtle text-success-on-subtle', dot: 'bg-success-solid' }
        : { text: '已關閉', tone: 'bg-surface-tertiary text-content-secondary', dot: 'bg-stroke-default' }
  }
})
</script>
