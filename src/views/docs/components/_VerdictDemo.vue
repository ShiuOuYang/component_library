<template>
  <div class="space-y-4 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-verdict-demo>
    <div class="flex flex-wrap items-center gap-2">
      <ChptButton size="sm" icon="play_arrow" :disabled="judging" data-demo-measure @click="measure()">量測下一件</ChptButton>
      <ChptButton size="sm" is-outline color="success" data-demo-set="ok" @click="setVerdict('ok', '外徑 10.02 mm（9.90 ~ 10.10）')">OK</ChptButton>
      <ChptButton size="sm" is-outline color="danger" data-demo-set="ng" @click="setVerdict('ng', '外徑 10.14 mm 超出上限 10.10')">NG</ChptButton>
      <ChptButton size="sm" is-outline color="warning" data-demo-set="warn" @click="setVerdict('warn', '外徑 10.09 mm 接近上限')">注意</ChptButton>
      <ChptSegmented v-model="variant" size="sm" :options="variantOptions" aria-label="樣式" />
      <ChptSwitch v-model="sound" label="提示音" />
    </div>

    <ChptVerdict
      v-model="verdict"
      :reason="reason"
      :label="`SN ${serial}`"
      :variant="variant"
      :sound="sound"
      :auto-reset="3000"
      acknowledge
      size="lg"
      @change="(v) => log(`change → ${v ?? 'null'}`)"
      @reset="onReset"
      @acknowledge="log('acknowledge（NG 已確認）')"
    />

    <div class="grid gap-3 grid-cols-1 sm:grid-cols-3">
      <ChptVerdict model-value="ok" size="sm" label="小尺寸" reason="扭力 12.1 N·m" :announce="false" />
      <ChptVerdict model-value="ng" size="sm" variant="subtle" label="subtle" reason="漏測 2 點" :announce="false" :flash="false" />
      <ChptVerdict model-value="ok" text="PASS" size="sm" label="自訂文字" :announce="false" />
    </div>

    <ul class="space-y-0.5 font-mono text-xs text-content-secondary" data-verdict-log>
      <li v-for="(line, i) in events" :key="i">{{ line }}</li>
    </ul>
  </div>
</template>

<script setup>
/* 文件示範：量測一件 → 判定中 → OK / NG；OK 3 秒後自動回到待測，NG 要按確認 */
import { ref } from 'vue'
import { ChptButton, ChptSegmented, ChptSwitch, ChptVerdict } from '@/components/library'

const verdict = ref(null)
const reason = ref('')
const serial = ref(1001)
const variant = ref('solid')
const sound = ref(false)
const judging = ref(false)
const variantOptions = [
  { label: '實心', value: 'solid' },
  { label: '淡色', value: 'subtle' },
]

const events = ref([])
function log(text) {
  events.value = [text, ...events.value].slice(0, 5)
}

function onReset() {
  reason.value = ''
  log('reset（回到待測）')
}

function setVerdict(v, why) {
  verdict.value = v
  reason.value = why
}

function measure() {
  serial.value++
  judging.value = true
  verdict.value = 'pending'
  reason.value = '量測中…'
  setTimeout(() => {
    judging.value = false
    const od = 10 + (Math.random() - 0.4) * 0.3
    const ok = od >= 9.9 && od <= 10.1
    setVerdict(ok ? 'ok' : 'ng', ok ? `外徑 ${od.toFixed(2)} mm（9.90 ~ 10.10）` : `外徑 ${od.toFixed(2)} mm 超出${od > 10.1 ? '上限 10.10' : '下限 9.90'}`)
  }, 700)
}
</script>
