<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-authorize-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" color="danger" icon="lock_open" data-demo-release @click="release">放行 NG 品（request）</ChptButton>
      <ChptButton size="sm" is-outline icon="tune" data-demo-param @click="paramOpen = true">修改鎖定參數（v-model）</ChptButton>
      <span class="text-sm text-content-secondary">目前作業員：E1001 陳小明</span>
    </div>
    <p class="text-xs text-content-tertiary">
      主管：S001 王主管（授權碼 1234）、S002 李組長（授權碼 5678）；E1001 是發起人，不能自己授權。連續錯 3 次鎖定 30 秒。
    </p>
    <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-authorize-log>
      <li v-for="(line, i) in events" :key="i" class="break-words">{{ line }}</li>
    </ul>

    <ChptAuthorize
      ref="ngAuth"
      :verify="verify"
      :reasons="ngReasons"
      note
      requester="E1001"
      @error="(k) => log(`error ${k}`)"
    >
      <div class="rounded-md border border-danger-subtle-border bg-danger-subtle px-3 py-2 text-sm text-danger-on-subtle">
        外徑 10.14 mm 超出上限 10.10（SN 1001）
      </div>
      <div class="flex flex-wrap gap-2">
        <ChptButton v-for="b in badges" :key="b" size="xs" is-outline icon="badge" :data-demo-scan="b" @click="simulate(b)">模擬刷 {{ b }}</ChptButton>
      </div>
    </ChptAuthorize>

    <ChptAuthorize
      v-model="paramOpen"
      :verify="verify"
      action="射出壓力 85 → 92 bar（機台 IM-03）"
      title="修改鎖定參數"
      requester="E1001"
      @authorized="(r) => log(`authorized 參數修改 by ${r.approver.name}（${r.method}）`)"
      @cancel="log('cancel 參數修改')"
    />
  </div>
</template>

<script setup>
/* 文件示範：放行 NG 品用 request() 取得 Promise；修改參數用 v-model 與事件 */
import { ref, useTemplateRef } from 'vue'
import { ChptAuthorize, ChptButton } from '@/components/library'

const people = {
  S001: { id: 'S001', name: '王主管', role: '品保主管' },
  S002: { id: 'S002', name: '李組長', role: '生產組長' },
  E1001: { id: 'E1001', name: '陳小明', role: '作業員' },
}
const pins = { 1234: 'S001', 5678: 'S002' }
const badges = ['S001', 'E1001', 'X999']
const ngReasons = ['客戶特採', '量具誤差，已複測合格', '樣品 / 試產', '其他']
const paramOpen = ref(false)
const events = ref([])
const ngAuth = useTemplateRef('ngAuth')

function log(line) {
  events.value = [line, ...events.value].slice(0, 6)
}

/** 實際專案：呼叫後端驗證卡號 / 授權碼與權限 */
async function verify(code) {
  await new Promise((r) => setTimeout(r, 300))
  return people[code] ?? people[pins[code]] ?? null
}

async function release() {
  const result = await ngAuth.value.request({ action: '放行 NG 品 SN 1001', title: '放行 NG 品' })
  if (!result) return log('cancel 放行')
  const time = result.at.toTimeString().slice(0, 8)
  log(`authorized 放行 by ${result.approver.name}（${result.method}）原因：${result.reason}${result.note ? `，${result.note}` : ''} @ ${time}`)
}

/** 模擬掃描槍：快速送出按鍵再按 Enter */
function simulate(text) {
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
