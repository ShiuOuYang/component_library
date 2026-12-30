<template>
  <div class="rounded-lg border border-stroke-light bg-surface-primary" :data-ev-area="area">
    <div class="flex items-center justify-between border-b border-stroke-light px-3 py-1.5 text-xs font-medium text-content-secondary">
      <span>{{ area || t.noArea }}</span>
      <span class="tabular-nums">{{ people.length }}</span>
    </div>
    <ul ref="listEl" class="flex flex-col">
      <template v-for="{ key, gap, row: p, index } in shown.items" :key="key">
        <li v-if="gap" v-bind="gap"></li>
        <li
          v-else
          class="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-stroke-light px-3 py-2 text-sm last:border-b-0"
          :data-ev-missing="p.id"
          :data-window-row="shown.long ? index : undefined"
          :aria-setsize="shown.long ? people.length : undefined"
          :aria-posinset="shown.long ? index + 1 : undefined"
        >
          <span class="min-w-[6rem] flex-1 break-words text-content-primary">{{ p.name }} <span class="text-xs text-content-secondary">{{ p.id }}</span></span>
          <template v-if="!disabled">
            <ChptButton size="xs" color="success" :data-ev-safe="p.id" @click="emit('mark', p.id, 'safe')">{{ t.markSafe }}</ChptButton>
            <ChptButton size="xs" color="secondary" :data-ev-away="p.id" @click="emit('mark', p.id, 'away')">{{ t.markAway }}</ChptButton>
          </template>
        </li>
      </template>
    </ul>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptMusterRoll 的一區：還沒到的人。
 *
 * ✅ 一區一個元件：每秒走一格的計時、別區有人到了，這一區都不用重畫
 */
import { computed, useTemplateRef } from 'vue'
import ChptButton from '../ChptButton.vue'
import { useLocale } from '../../shared/config'
import { useKeepFocus } from '../../shared/useKeepFocus'
import { useRowWindow } from '../../shared/useRowWindow'
import type { MusterMark, MusterPerson } from '../../shared/musterRoll'

const props = defineProps<{
  /** 區域名稱；空字串是沒有登記區域的 */
  area: string
  people: readonly MusterPerson[]
  disabled: boolean
}>()

const emit = defineEmits<{
  (e: 'mark', id: string, status: MusterMark['status']): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.musterRoll)
useKeepFocus()

const listEl = useTemplateRef<HTMLElement>('listEl')
const shown = useRowWindow({ rows: () => props.people, keyOf: (p) => p.id, box: () => listEl.value, estimate: () => 45 })
</script>
