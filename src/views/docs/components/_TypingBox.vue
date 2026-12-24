<template>
  <div class="min-w-0 space-y-3 rounded-md bg-surface-primary p-3" :data-typing-box="safe ? 'safe' : 'plain'" :data-tick="tick">
    <h3 class="text-sm font-semibold text-content-primary">{{ title }}</h3>
    <label class="block text-sm text-content-secondary">
      搜尋（邊打邊找）
      <input v-if="safe" v-value="query" type="text" :class="INPUT" @input="search" />
      <input v-else :value="query" type="text" :class="INPUT" @input="search" />
    </label>
    <p class="text-sm text-content-secondary">拿去搜尋的字：<span class="text-content-primary">{{ searched.join('、') || '—' }}</span></p>
    <label class="block text-sm text-content-secondary">
      備註（按 Enter 或離開才收）
      <input v-if="safe" v-value.lazy="note" type="text" :class="INPUT" @keydown.enter="!isImeKey($event) && submit()" @change="note = $event.target.value" />
      <input v-else :value="note" type="text" :class="INPUT" @keydown.enter="submit" @change="note = $event.target.value" />
    </label>
    <p class="text-sm text-content-secondary">收下的內容：<span class="text-content-primary">{{ note || '—' }}</span>，按 Enter 送出 <span class="tabular-nums text-content-primary">{{ sent }}</span> 次</p>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { isImeKey, vValue } from '@/components/library'

defineProps({ title: { type: String, required: true }, safe: { type: Boolean, default: false }, tick: { type: Number, required: true } })
const INPUT = 'mt-1 block w-full rounded border border-stroke-default bg-surface-primary px-2 py-1 text-content-primary'
const query = ref('')
const searched = ref([])
const note = ref('')
const sent = ref(0)
function search(event) {
  query.value = event.target.value
  searched.value = [...searched.value, query.value].slice(-6)
}
const submit = () => sent.value++
</script>
