<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4 space-y-3" data-broadcast-demo>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-sm text-content-secondary">
        這個分頁：<code data-broadcast-tab>{{ shortId(tabId) }}</code>
        <span class="ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs" :class="leader.isLeader.value ? 'bg-success-subtle text-success-on-subtle' : 'bg-surface-tertiary text-content-secondary'" data-broadcast-leader>
          <ChptIcon :size="14" color="current" aria-hidden="true">{{ leader.isLeader.value ? 'volume_up' : 'volume_off' }}</ChptIcon>
          {{ leader.isLeader.value ? '負責播放警報聲' : released ? '已放棄負責' : '待命（由其他分頁負責）' }}
        </span>
      </p>
      <a :href="pageUrl" target="_blank" rel="noopener" class="inline-flex items-center gap-1 rounded text-sm text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
        <ChptIcon :size="16" color="current" aria-hidden="true">open_in_new</ChptIcon>在新分頁開啟這一頁
      </a>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline icon="sync" @click="send('refresh')">通知其他分頁：工單已更新</ChptButton>
      <ChptButton size="sm" is-outline icon="logout" @click="send('logout')">登出所有分頁（示範）</ChptButton>
      <ChptButton size="sm" is-outline :icon="leader.isLeader.value ? 'pan_tool' : 'how_to_reg'" @click="toggleLeader">
        {{ released ? '重新排隊負責' : '放棄負責' }}
      </ChptButton>
    </div>
    <div>
      <h3 class="mb-1 text-sm font-semibold text-content-primary">收到其他分頁的訊息</h3>
      <ul class="space-y-1 text-sm" aria-live="polite" data-broadcast-log>
        <li v-for="item in log" :key="item.key" class="text-content-secondary">
          <span class="tabular-nums">{{ item.time }}</span> · 分頁 <code>{{ item.from }}</code>：{{ item.text }}
        </li>
        <li v-if="!log.length" class="text-content-tertiary">還沒有 —— 在另一個分頁按上面的按鈕</li>
      </ul>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：真的 BroadcastChannel / Web Locks —— 開兩個分頁就能看到 */
import { effectScope, onBeforeUnmount, ref, shallowRef } from 'vue'
import { ChptButton, ChptIcon, tabId, useBroadcast, useTabLeader } from '@/components/library'

const shortId = (id) => id.slice(-6)
const pageUrl = typeof window !== 'undefined' ? window.location.href.split('#')[0] + '#use-broadcast' : '#use-broadcast'
const TEXT = { refresh: '工單已更新，重新載入清單', logout: '已登出（這個分頁也該回登入頁）' }

const log = ref([])
let seq = 0
const bc = useBroadcast('docs:demo', {
  onMessage: (msg, meta) => {
    log.value.unshift({ key: ++seq, from: shortId(meta.from), time: new Date(meta.at).toLocaleTimeString(), text: TEXT[msg.type] ?? msg.type })
    if (log.value.length > 5) log.value.pop()
  },
})
function send(type) {
  bc.post({ type })
}

// 放棄後要重新排隊：在新的 effectScope 裡建立新的 useTabLeader（離開頁面時一起釋放）
let leaderScope = effectScope()
const leader = shallowRef(leaderScope.run(() => useTabLeader('docs:alarm-sound')))
const released = ref(false)
function toggleLeader() {
  if (released.value) {
    leaderScope.stop()
    leaderScope = effectScope()
    leader.value = leaderScope.run(() => useTabLeader('docs:alarm-sound'))
    released.value = false
  } else {
    leader.value.release()
    released.value = true
  }
}
onBeforeUnmount(() => leaderScope.stop())
</script>
