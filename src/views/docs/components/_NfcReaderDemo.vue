<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-nfc-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton
        size="sm"
        :color="nfc.scanning.value ? 'secondary' : 'primary'"
        :icon="nfc.scanning.value ? 'stop_circle' : 'nfc'"
        data-demo-nfc-toggle
        @click="nfc.scanning.value ? nfc.stop() : nfc.start()"
      >
        {{ nfc.scanning.value ? '停止讀卡' : '開始讀卡' }}
      </ChptButton>
      <ChptTag :color="nfc.scanning.value ? 'success' : nfc.error.value ? 'danger' : 'secondary'" data-demo-nfc-status>
        {{ nfc.scanning.value ? '等待感應…' : nfc.error.value ? `錯誤：${nfc.error.value}` : '未啟動' }}
      </ChptTag>
      <span class="text-xs text-content-tertiary">{{ native ? '這台裝置支援 Web NFC（示範仍使用模擬讀卡機）' : '這台裝置不支援 Web NFC，使用模擬讀卡機' }}</span>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-sm text-content-secondary">模擬感應：</span>
      <ChptButton v-for="c in CARDS" :key="c.uid" size="sm" is-outline icon="contactless" :disabled="!nfc.scanning.value" :data-demo-nfc-tap="c.uid" @click="sim.tap(c.uid, c.text)">
        {{ c.name }}
      </ChptButton>
    </div>

    <div class="grid gap-4 grid-cols-1 md:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <ChptBadgeLogin ref="badge" :resolve="resolve" :listen="false" :manual="false" :storage-key="false" label="NFC 員工證登入" />
      <dl v-if="nfc.last.value" class="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm" data-demo-nfc-last>
        <dt class="text-content-tertiary">serialNumber</dt>
        <dd class="break-all font-mono">{{ nfc.last.value.serialNumber }}</dd>
        <dt class="text-content-tertiary">id</dt>
        <dd class="break-all font-mono" data-demo-nfc-id>{{ nfc.last.value.id }}</dd>
        <dt class="text-content-tertiary">十進位（反轉 4 bytes）</dt>
        <dd class="font-mono" data-demo-nfc-decimal>{{ nfcSerialToDecimal(nfc.last.value.serialNumber, { reverse: true, bytes: 4 }) }}</dd>
        <dt class="text-content-tertiary">text</dt>
        <dd class="break-all font-mono" data-demo-nfc-text>{{ nfc.last.value.text || '（沒有 NDEF 紀錄）' }}</dd>
      </dl>
      <p v-else class="text-sm text-content-tertiary">按「開始讀卡」後點上面的卡片</p>
    </div>
  </div>
</template>

<script setup>
/* 文件示範：模擬讀卡機（createSimulatedNfcReader），讀到的 NDEF 文字（工號）交給 ChptBadgeLogin.lookup() 登入 */
import { useTemplateRef } from 'vue'
import { ChptBadgeLogin, ChptButton, ChptTag, createSimulatedNfcReader, isNfcSupported, nfcSerialToDecimal, useNfcReader } from '@/components/library'

const CARDS = [
  { uid: '04:a2:3b:4c:5d:6e:80', text: 'E0042', name: '陳小華的員工證' },
  { uid: '04:11:22:33:44:55:66', text: 'E0107', name: '林大明的員工證' },
  { uid: 'd3:9f:12:7a', text: undefined, name: '沒有寫入資料的卡' },
]
const PEOPLE = { E0042: { id: 'E0042', name: '陳小華', role: '作業員' }, E0107: { id: 'E0107', name: '林大明', role: '組長' } }

const native = isNfcSupported()
const sim = createSimulatedNfcReader()
const badge = useTemplateRef('badge')
const resolve = (code) => PEOPLE[code] ?? null
const nfc = useNfcReader({
  reader: sim,
  onRead: (card) => badge.value?.lookup(card.text || card.id),
})
</script>
