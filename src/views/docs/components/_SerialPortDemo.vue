<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-serial-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton v-if="sim.status.value !== 'open'" size="sm" icon="scale" data-serial-sim @click="sim.connect()">連接模擬電子秤</ChptButton>
      <ChptButton v-else size="sm" is-outline icon="link_off" data-serial-sim-close @click="sim.close()">中斷模擬電子秤</ChptButton>
      <ChptButton size="sm" is-outline icon="exposure_zero" :disabled="sim.status.value !== 'open'" data-serial-tare @click="sim.write('Z\r\n')">歸零（送出 Z）</ChptButton>
      <ChptButton
        size="sm"
        is-outline
        icon="usb"
        :disabled="!real.isSupported || real.status.value === 'open'"
        data-serial-real
        @click="real.connect()"
      >連接實體序列埠（9600）</ChptButton>
      <ChptButton v-if="real.status.value === 'open'" size="sm" is-outline icon="link_off" @click="real.close()">中斷實體序列埠</ChptButton>
    </div>
    <p v-if="!real.isSupported" class="text-xs text-content-tertiary">這個瀏覽器不支援 Web Serial（需要 Chrome / Edge 的 https 頁面），只能使用模擬電子秤。</p>

    <div class="grid gap-4 grid-cols-1 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <div class="min-w-0 space-y-2 rounded-lg border border-stroke-light bg-surface-primary p-3">
        <div class="flex items-center justify-between gap-2 text-sm text-content-secondary">
          <span>重量</span>
          <ChptTag size="sm" :color="statusTag.color" data-serial-status>{{ statusTag.text }}</ChptTag>
        </div>
        <ChptSevenSegment
          :value="reading ? reading.value : null"
          :digits="6"
          :decimals="3"
          :unit="reading ? reading.unit : ''"
          label="重量"
          :tone="reading && reading.stable === false ? 'warning' : 'success'"
          panel
          :size="48"
        />
        <p class="text-sm" :class="reading && reading.stable === false ? 'text-warning-on-subtle' : 'text-content-secondary'" data-serial-stable>
          {{ reading ? (reading.stable === false ? '不穩定，請等待' : reading.stable ? '穩定' : '—') : '尚未收到資料' }}
          <template v-if="reading && reading.kind">{{ ' · ' }}{{ reading.kind === 'net' ? '淨重' : '毛重' }}</template>
        </p>
      </div>
      <div class="min-w-0">
        <p class="mb-1 text-sm text-content-secondary">收到的原始資料（最近 6 行）</p>
        <ul class="space-y-0.5 font-mono text-xs text-content-primary" data-serial-log>
          <li v-for="(line, i) in log" :key="i" class="truncate">{{ line }}</li>
          <li v-if="!log.length" class="font-sans text-sm text-content-tertiary">按「連接模擬電子秤」開始</li>
        </ul>
      </div>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：模擬電子秤（每 400ms 送一行）、parseScaleReading 解析、七段顯示器顯示重量 */
import { computed, ref } from 'vue'
import { ChptButton, ChptSevenSegment, ChptTag, createSimulatedSerial, parseScaleReading, useKeepFocus, useSerialPort } from '@/components/library'

useKeepFocus()

// 模擬：放上 1.25 kg 的東西，先晃動幾筆再穩定；收到 Z 歸零
let tick = 0
let zero = 0
const simulated = createSimulatedSerial(
  () => {
    tick++
    const settling = tick % 20 < 5
    const weight = 1.25 + (settling ? (Math.random() - 0.5) * 0.08 : (Math.random() - 0.5) * 0.002) - zero
    const sign = weight < 0 ? '-' : '+'
    return `${settling ? 'US' : 'ST'},${zero ? 'NT' : 'GS'},${sign}${Math.abs(weight).toFixed(3).padStart(8, '0')} kg`
  },
  {
    interval: 400,
    onWrite: (text) => {
      if (text.trim() === 'Z') zero = zero ? 0 : 1.25
    },
  },
)

const reading = ref(null)
const log = ref([])
function onLine(line) {
  log.value = [line, ...log.value].slice(0, 6)
  const r = parseScaleReading(line)
  if (r) reading.value = r
}

const sim = useSerialPort({ serial: simulated, onLine })
const real = useSerialPort({ baudRate: 9600, onLine })

const statusTag = computed(() => {
  const s = real.status.value === 'open' ? 'open' : sim.status.value
  const map = {
    idle: { text: '未連接', color: 'secondary' },
    connecting: { text: '連接中', color: 'info' },
    open: { text: '已連接', color: 'success' },
    closed: { text: '已中斷', color: 'warning' },
    error: { text: '錯誤', color: 'danger' },
  }
  return map[s]
})
</script>
