<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-offline-queue-demo>
    <!-- 模擬頁首 -->
    <div class="flex items-center gap-2 rounded-md bg-surface-primary px-3 py-1.5 shadow-sm">
      <span class="flex-1 text-sm font-semibold text-content-primary">報工站 · SMT-1</span>
      <ChptSyncQueue :queue="queue" :item-label="(it) => `報工 ${it.payload.wo} × ${it.payload.qty}`" />
    </div>

    <div class="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm">
      <ChptSwitch v-model="online" label="網路連線" />
      <ChptSwitch v-model="flaky" label="伺服器不穩（一半失敗）" />
    </div>

    <form class="flex flex-wrap items-end gap-2" @submit.prevent="report">
      <label class="flex flex-col gap-1 text-sm text-content-secondary">
        工單
        <select v-model="wo" class="h-control-sm rounded-md border border-stroke-default bg-surface-primary px-2 text-content-primary">
          <option v-for="w in WOS" :key="w" :value="w">{{ w }}</option>
        </select>
      </label>
      <label class="flex flex-col gap-1 text-sm text-content-secondary">
        數量（負數會被後端拒絕）
        <input v-model.number="qty" type="number" class="h-control-sm w-28 rounded-md border border-stroke-default bg-surface-primary px-2 text-content-primary" />
      </label>
      <ChptButton size="sm" type="submit" icon="send">報工</ChptButton>
    </form>

    <div>
      <h3 class="mb-1 text-sm font-semibold text-content-primary">伺服器已收到</h3>
      <ol v-if="received.length" class="space-y-0.5 text-sm text-content-secondary" data-offline-queue-received>
        <li v-for="r in received" :key="r.id" class="font-mono">{{ r.time }} {{ r.wo }} × {{ r.qty }}</li>
      </ol>
      <p v-else class="text-sm text-content-tertiary">還沒有</p>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：send 是假的 API（400ms 後回應），用開關模擬斷線與伺服器錯誤；佇列存在 localStorage，重新整理也還在 */
import { ref } from 'vue'
import { ChptButton, ChptSwitch, ChptSyncQueue, useOfflineQueue } from '@/components/library'

const WOS = ['WO-0917', 'WO-0918', 'WO-0921']
const online = ref(true)
const flaky = ref(false)
const wo = ref(WOS[0])
const qty = ref(20)
const received = ref([])

function fakeApi(payload, item) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (!online.value) return reject(new TypeError('Failed to fetch'))
      if (payload.qty < 0) return reject(Object.assign(new Error('數量不可為負'), { status: 422 }))
      if (flaky.value && Math.random() < 0.5) return reject(Object.assign(new Error('503 Service Unavailable'), { status: 503 }))
      // 後端用 item.id 當 Idempotency-Key 去重
      if (!received.value.some((r) => r.id === item.id)) {
        received.value.unshift({ id: item.id, wo: payload.wo, qty: payload.qty, time: new Date().toTimeString().slice(0, 8) })
        received.value = received.value.slice(0, 6)
      }
      resolve()
    }, 400)
  })
}

const queue = useOfflineQueue({
  send: fakeApi,
  storageKey: 'chpt-docs-offline-queue',
  online,
  retryDelay: 3000,
  maxRetryDelay: 15_000,
  maxAttempts: 5,
})

function report() {
  queue.enqueue({ wo: wo.value, qty: qty.value })
}
</script>
