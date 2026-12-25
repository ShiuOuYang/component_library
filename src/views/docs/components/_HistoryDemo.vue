<template>
  <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-history-demo>
    <div class="flex flex-wrap items-center gap-2 border-b border-stroke-light pb-3">
      <ChptButton size="sm" is-outline icon="undo" :disabled="!canUndo" :title="undoTitle" data-history-undo @click="undo">復原</ChptButton>
      <ChptButton size="sm" is-outline icon="redo" :disabled="!canRedo" :title="redoTitle" data-history-redo @click="redo">重做</ChptButton>
      <span class="text-xs text-content-secondary">
        <ChptKbd hotkey="mod+z" /> 復原、<ChptKbd hotkey="mod+shift+z" /> 重做（焦點在輸入框時是復原打的字）
      </span>
    </div>

    <div class="mt-3 grid grid-cols-1 gap-4 md:grid-cols-[1fr_14rem]">
      <div class="min-w-0">
        <h3 class="mb-2 text-sm font-semibold text-content-primary">SMT-1 線站別</h3>
        <ol class="space-y-2" aria-label="站別">
          <li v-for="(s, i) in line.stations" :key="s.id" class="flex flex-wrap items-center gap-2 rounded-md bg-surface-primary p-2 sr-only-parent" data-history-station>
            <span class="w-6 text-center text-sm tabular-nums text-content-tertiary">{{ i + 1 }}</span>
            <label :for="`hist-st-${s.id}`" class="sr-only">第 {{ i + 1 }} 站名稱</label>
            <input
              :id="`hist-st-${s.id}`"
              v-model="s.name"
              class="h-8 min-w-[8rem] flex-1 rounded-md border border-stroke-default bg-surface-primary px-2 text-sm text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
            />
            <span class="ml-auto flex gap-1">
              <ChptButton size="sm" is-outline color="secondary" icon="arrow_upward" :aria-label="`${s.name} 上移`" :disabled="i === 0" @click="move(i, -1)" />
              <ChptButton size="sm" is-outline color="secondary" icon="arrow_downward" :aria-label="`${s.name} 下移`" :disabled="i === line.stations.length - 1" @click="move(i, 1)" />
              <ChptButton size="sm" is-outline color="secondary" icon="delete" :aria-label="`刪除 ${s.name}`" @click="remove(i)" />
            </span>
          </li>
        </ol>
        <ChptButton class="mt-2" size="sm" is-outline icon="add" @click="add">新增站別</ChptButton>
      </div>

      <div class="min-w-0">
        <h3 class="mb-2 text-sm font-semibold text-content-primary">歷程（{{ position + 1 }} / {{ history.length }}）</h3>
        <ol class="max-h-64 space-y-1 overflow-y-auto text-sm" aria-label="歷程" tabindex="0">
          <li
            v-for="(e, i) in history"
            :key="e.at + '-' + i"
            class="rounded px-2 py-1"
            :class="i === position ? 'bg-accent-subtle font-medium text-accent-on-subtle' : i > position ? 'text-content-tertiary line-through' : 'text-content-secondary'"
            :aria-current="i === position ? 'step' : undefined"
          >
            {{ i === 0 ? '起點' : e.label || '編輯站名' }}
          </li>
        </ol>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { ChptButton, ChptKbd, useHistory, useKeepFocus } from '@/components/library'

useKeepFocus()

let nextId = 4
const line = ref({
  stations: [
    { id: 1, name: '錫膏印刷' },
    { id: 2, name: '高速貼片' },
    { id: 3, name: '回焊爐' },
  ],
})

const { history, position, undo, redo, canUndo, canRedo, undoLabel, redoLabel, batch } = useHistory(line, { debounce: 500, capacity: 50, hotkeys: true })

const undoTitle = computed(() => (undoLabel.value ? `復原：${undoLabel.value}` : '復原'))
const redoTitle = computed(() => (redoLabel.value ? `重做：${redoLabel.value}` : '重做'))

function add() {
  batch(() => line.value.stations.push({ id: nextId, name: `新站別 ${nextId++}` }), '新增站別')
}
function remove(i) {
  const name = line.value.stations[i].name
  batch(() => line.value.stations.splice(i, 1), `刪除「${name}」`)
}
function move(i, d) {
  const list = line.value.stations
  const name = list[i].name
  batch(() => list.splice(i + d, 0, ...list.splice(i, 1)), `移動「${name}」`)
}
</script>
