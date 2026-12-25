<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4 space-y-3" data-clipboard-demo>
    <div class="overflow-x-auto rounded-md bg-surface-primary">
      <table class="w-full min-w-[360px] text-sm sr-only-parent">
        <caption class="sr-only">今日工單</caption>
        <thead>
          <tr class="border-b border-stroke-light text-left text-content-secondary">
            <th v-for="(h, i) in HEAD" :key="h" scope="col" class="px-3 py-2 font-medium" :class="i === 2 ? 'text-right' : ''">{{ h }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in ROWS" :key="r[0]" class="border-b border-stroke-light last:border-0">
            <td class="px-3 py-2 font-mono text-content-primary">{{ r[0] }}</td>
            <td class="px-3 py-2 text-content-primary">{{ r[1] }}</td>
            <td class="px-3 py-2 text-right tabular-nums text-content-primary">{{ r[2] }}</td>
            <td class="px-3 py-2 text-content-secondary">{{ r[3] }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" is-outline :icon="lastAction === 'table' && copied ? 'check' : 'table_view'" @click="copyTable">複製表格（貼到 Excel）</ChptButton>
      <ChptButton size="sm" is-outline :icon="lastAction === 'ids' && copied ? 'check' : 'content_copy'" @click="copyIds">複製單號</ChptButton>
      <ChptButton size="sm" is-outline icon="content_paste" :disabled="!canRead" @click="paste">讀取剪貼簿</ChptButton>
      <span class="text-sm" :class="failed ? 'text-danger' : 'text-content-secondary'" data-clipboard-status>{{ status }}</span>
    </div>
    <div>
      <h3 class="mb-1 text-sm font-semibold text-content-primary">剪貼簿內容{{ pasted === null ? '' : '（讀取結果）' }}</h3>
      <pre class="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-md bg-surface-primary p-3 font-mono text-xs text-content-secondary" data-clipboard-preview>{{ preview }}</pre>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：複製成功 / 失敗用 announce() 念出來（按鈕本身沒有變文字） */
import { computed, ref } from 'vue'
import { ChptButton, useAnnouncer, useClipboard } from '@/components/library'

const HEAD = ['工單', '料號', '數量', '備註']
const ROWS = [
  ['WO-2411', 'PCB-A12', 120, ''],
  ['WO-2412', 'PSU-650', 48, '急件\n先排 A 線'],
  ['WO-2413', 'FAN-92', 300, '含 "防塵" 版'],
]

const { copy, read, copied, failed, error, text, canRead, isSupported } = useClipboard()
const { announce } = useAnnouncer()
const lastAction = ref('')
const pasted = ref(null)

const escapeHtml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
function tableHtml() {
  const cell = (tag, v) => `<${tag}>${escapeHtml(v).replace(/\n/g, '<br>')}</${tag}>`
  return `<table><tr>${HEAD.map((h) => cell('th', h)).join('')}</tr>${ROWS.map((r) => `<tr>${r.map((v) => cell('td', v)).join('')}</tr>`).join('')}</table>`
}

async function copyTable() {
  lastAction.value = 'table'
  pasted.value = null
  const ok = await copy([HEAD, ...ROWS], { html: tableHtml() })
  announce(ok ? `已複製 ${ROWS.length} 列` : '複製失敗')
}
async function copyIds() {
  lastAction.value = 'ids'
  pasted.value = null
  const ok = await copy(ROWS.map((r) => r[0]).join('\n'))
  announce(ok ? `已複製 ${ROWS.length} 個單號` : '複製失敗')
}
async function paste() {
  lastAction.value = 'read'
  const value = await read()
  pasted.value = value
  announce(value === null ? '無法讀取剪貼簿' : `讀到 ${value.length} 個字`)
}

const status = computed(() => {
  if (!isSupported) return '這個瀏覽器不能複製'
  if (lastAction.value === 'read') return pasted.value === null ? `無法讀取：${error.value?.name ?? '瀏覽器拒絕'}` : ''
  if (copied.value) return '已複製'
  if (failed.value) return '複製失敗'
  return ''
})
const preview = computed(() => {
  const s = pasted.value ?? text.value
  if (!s) return '（還沒複製）'
  // 把看不見的 tab / 換行標出來
  return s.replace(/\t/g, '→').replace(/\r\n/g, '↵\n')
})
</script>
