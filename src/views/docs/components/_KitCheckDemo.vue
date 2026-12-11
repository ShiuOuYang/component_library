<template>
  <div class="space-y-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-kit-demo>
    <p class="text-xs text-content-secondary">
      先點主機序號，再依序點配件。試試多放一份說明書、放錯機種的變壓器，或同一個變壓器序號掃兩次。
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">主機</span>
      <ChptButton v-for="c in units" :key="c" size="sm" is-outline color="secondary" icon="laptop" :data-demo-kit-code="c" @click="kit?.scan(c)">{{ c }}</ChptButton>
    </div>
    <div class="flex flex-wrap items-center gap-2">
      <span class="text-xs font-medium text-content-secondary">配件</span>
      <ChptButton v-for="c in parts" :key="c" size="sm" is-outline color="secondary" icon="qr_code" :data-demo-kit-code="c" @click="kit?.scan(c)">{{ c }}</ChptButton>
    </div>
    <ChptKitCheck
      ref="kit"
      v-model="packed"
      :items="items"
      require-serial
      serial-pattern="NB14-*"
      :target="50"
      title="NB-14 Pro 配件"
      operator="PK-Lin"
      :listen="false"
    />
  </div>
</template>

<script setup>
/* 文件示範：每台依機種掃齊配件才封箱 */
import { ref, useTemplateRef } from 'vue'
import { ChptButton, ChptKitCheck } from '@/components/library'

const items = [
  { code: 'MAN-NB14', name: '說明書' },
  { code: 'CBL-USBC-1M', name: 'USB-C 線', qty: 2 },
  { code: 'ADP-65W', name: '65W 變壓器', pattern: 'ADP65-*' },
  { code: 'WTY-CARD', name: '保固卡' },
]
const units = ['NB14-00031', 'NB14-00032']
const parts = ['MAN-NB14', 'CBL-USBC-1M', 'ADP65-A1029', 'ADP65-A1030', 'ADP45-B0077', 'WTY-CARD']
const packed = ref([])
const kit = useTemplateRef('kit')
</script>
