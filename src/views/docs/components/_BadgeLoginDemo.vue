<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-badge-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton
        v-for="p in PEOPLE"
        :key="p.badge"
        size="sm"
        is-outline
        icon="badge"
        :data-demo-scan="p.badge"
        @click="simulate(p.badge)"
      >刷 {{ p.name }}（{{ p.badge }}）</ChptButton>
      <ChptButton size="sm" is-outline icon="qr_code_scanner" data-demo-scan="E9999" @click="simulate('E9999')">刷 E9999（沒有這個人）</ChptButton>
    </div>
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
      <ChptSwitch v-model="confirm" label="換人前確認" />
      <ChptSwitch v-model="idle" label="閒置 20 秒自動登出" />
    </div>

    <div class="grid gap-4 grid-cols-1 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <ChptBadgeLogin
        :key="idle ? 'idle' : 'no-idle'"
        :resolve="resolve"
        :pattern="/^E\d{4}$/"
        storage-key="chpt-docs-operator"
        :confirm-switch="confirm"
        :idle-timeout="idle ? 20_000 : 0"
        label="組裝站 3 作業員"
        @login="(op) => push(`登入：${op.name}`)"
        @logout="(op, reason) => push(`登出：${op.name}（${REASONS[reason]}）`)"
        @switch="(next, prev) => push(`換人：${prev.name} → ${next.name}`)"
        @error="(code, reason) => push(`錯誤：${code}（${reason}）`)"
      />
      <div class="min-w-0 space-y-3">
        <div class="rounded-lg border border-stroke-light bg-surface-primary px-3 py-2">
          <p class="mb-1 text-xs text-content-tertiary">variant="inline" :listen="false"（頁首，共用同一個登入狀態）</p>
          <ChptBadgeLogin :resolve="resolve" :pattern="/^E\d{4}$/" storage-key="chpt-docs-operator" variant="inline" :listen="false" />
        </div>
        <p class="text-sm text-content-secondary" data-demo-operator>
          useOperator()：<code>{{ operator ? `${operator.id} ${operator.name}` : 'null' }}</code>
        </p>
        <div>
          <p class="mb-1 text-sm text-content-secondary">事件紀錄</p>
          <ul class="space-y-0.5 text-sm text-content-primary" data-badge-log>
            <li v-for="(line, i) in log" :key="i">{{ line }}</li>
            <li v-if="!log.length" class="text-content-tertiary">按上面的按鈕模擬掃描槍刷卡（不需要點任何輸入框）</li>
          </ul>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：模擬掃描槍刷識別證、換人確認、閒置登出 */
import { ref } from 'vue'
import { ChptBadgeLogin, ChptButton, ChptSwitch, useOperator } from '@/components/library'

const PEOPLE = [
  { badge: 'E1001', id: 'A1023', name: '王小明', role: '組裝' },
  { badge: 'E1002', id: 'A1088', name: '陳美玲', role: '品檢' },
  { badge: 'E1003', id: 'L0007', name: '林志豪', role: '組長' },
]
const REASONS = { manual: '按登出', scan: '刷自己的卡', switch: '換人', idle: '閒置' }

// 模擬查詢 API
function resolve(code) {
  return new Promise((done) => {
    setTimeout(() => {
      const p = PEOPLE.find((x) => x.badge === code)
      done(p ? { id: p.id, name: p.name, role: p.role } : null)
    }, 250)
  })
}

const confirm = ref(true)
const idle = ref(false)
const { operator } = useOperator({ storageKey: 'chpt-docs-operator' })

const log = ref([])
const push = (line) => (log.value = [line, ...log.value].slice(0, 6))

// 模擬掃描槍：很快地送出一串按鍵再按 Enter
function simulate(text) {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  const send = (key) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  const chars = [...text]
  let i = 0
  const step = () => {
    if (i < chars.length) {
      send(chars[i++])
      setTimeout(step, 8)
    } else {
      send('Enter')
    }
  }
  step()
}
</script>
