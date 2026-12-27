<template>
  <span v-if="beep.isSupported" class="inline-flex shrink-0 items-center gap-1" data-sound-toggle>
    <button
      type="button"
      :aria-label="props.label ? undefined : t.label"
      :aria-pressed="!beep.muted.value"
      :title="stateText"
      v-disabled="props.disabled"
      class="inline-flex shrink-0 items-center justify-center gap-1 rounded transition-colors hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50"
      :class="[props.label ? 'h-control-sm px-2 text-sm' : 'h-control-sm min-w-control-sm', beep.muted.value ? 'text-content-tertiary' : 'text-content-secondary']"
      data-sound-button
      @click="toggle"
    >
      <ChptIcon :size="20" color="current">{{ beep.muted.value ? 'volume_off' : 'volume_up' }}</ChptIcon>
      <span v-if="props.label">{{ t.label }}</span>
    </button>
    <input
      v-if="props.showVolume"
      type="range"
      min="0"
      max="100"
      step="10"
      :value="percent"
      v-controlled
      :aria-label="t.volume"
      :aria-valuetext="`${percent}%`"
      v-disabled="props.disabled || beep.muted.value"
      class="chpt-sound-toggle__volume w-20 cursor-pointer pointer-coarse:h-control-sm disabled:cursor-not-allowed aria-disabled:cursor-not-allowed disabled:opacity-50 aria-disabled:opacity-50"
      data-sound-volume
      @input="onVolume"
      @change="preview"
    />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { useBeep, type BeepPreset } from '../shared/useBeep'
import { useKeepFocus } from '../shared/useKeepFocus'
import { vControlled } from '../shared/controlled'

/**
 * ChptSoundToggle（CHPT 主題） - 提示音開關
 *
 * 放在頁首或工具列：一鍵把全站的提示音（useBeep、ChptScanInput 的 sound）靜音。
 * 設定會記住；打開時會「嗶」一聲讓人確認有聲音（這一下同時解鎖瀏覽器的音效）。
 * showVolume 時旁邊多一條音量，放開時試播一聲。瀏覽器不支援 Web Audio 時不顯示。
 */

interface ChptSoundToggleProps {
  /** 顯示文字「提示音」；預設只有圖示 */
  label?: boolean
  /** 顯示音量滑桿 */
  showVolume?: boolean
  /** 打開或調整音量時試播哪一種，none 不試播；預設 ok */
  previewSound?: BeepPreset | 'none'
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptSoundToggleProps>(), {
  label: false,
  showVolume: false,
  previewSound: 'ok',
  disabled: false,
})

const emit = defineEmits<{
  /** 靜音切換（true 表示靜音） */
  (e: 'change', muted: boolean): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.soundToggle)
useKeepFocus()
const beep = useBeep()

const stateText = computed(() => (beep.muted.value ? t.value.off : t.value.on))
const percent = computed(() => Math.round(beep.volume.value * 100))

function preview(): void {
  if (props.previewSound !== 'none') beep.play(props.previewSound)
}

async function toggle(): Promise<void> {
  const muted = beep.toggleMute()
  emit('change', muted)
  if (!muted) {
    await beep.unlock()
    preview()
  }
}

function onVolume(event: Event): void {
  const value = Number((event.target as HTMLInputElement).value)
  if (Number.isFinite(value)) beep.volume.value = Math.min(1, Math.max(0, value / 100))
}

defineExpose({
  muted: beep.muted,
  volume: beep.volume,
  toggle,
})
</script>

<style scoped>
.chpt-sound-toggle__volume {
  accent-color: rgb(var(--t-accent-solid));
}
</style>
