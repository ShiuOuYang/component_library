<template>
  <kbd class="inline-flex items-center gap-0.5 whitespace-nowrap align-baseline font-sans sr-only-parent" data-kbd>
    <template v-if="keys.length">
      <span class="inline-flex items-center gap-0.5" :aria-hidden="spoken ? 'true' : undefined"><template v-for="(k, i) in keys" :key="i"><span v-if="separated && i > 0" class="px-px text-content-tertiary">+</span><kbd :class="keyClass">{{ k }}</kbd></template></span>
      <span v-if="spoken" class="sr-only">{{ spoken }}</span>
    </template>
    <kbd v-else :class="keyClass"><slot /></kbd>
  </kbd>
</template>

<script setup lang="ts">
/**
 * ChptKbd — 鍵盤按鍵 / 快捷鍵
 *
 * - hotkey 與 useHotkey、ChptCommandPalette 同一套寫法：'mod+k' 在 Mac 顯示 ⌘K、其他平台顯示 Ctrl + K
 * - 沒給 hotkey 時顯示插槽內容（單一按鍵，例如 <ChptKbd>Esc</ChptKbd>）
 * - ⌘ ⇧ ⌥ ↵ ↑ 這類符號螢幕閱讀器念不出來：畫面上的符號 aria-hidden，另放一份文字（Command + K）
 * - 外層 <kbd> 包每個按鍵的 <kbd>，是 HTML 規範表示組合鍵的寫法
 */
import { computed } from 'vue'
import { formatHotkey, isMac } from '../shared/commandSearch'
import { useLocale } from '../shared/config'

defineOptions({ name: 'ChptKbd' })

const props = withDefaults(
  defineProps<{
    /** 快捷鍵：'mod+k'、'ctrl+shift+p'、'esc'、'shift+?' */
    hotkey?: string
    /** 平台：auto 依瀏覽器判斷；文件或說明頁要固定顯示時用 mac / other */
    platform?: 'auto' | 'mac' | 'other'
    /** 尺寸 */
    size?: 'sm' | 'md'
  }>(),
  { hotkey: '', platform: 'auto', size: 'sm' },
)

const i18n = useLocale()
const t = computed(() => i18n.value.kbd)

const mac = computed(() => (props.platform === 'auto' ? isMac() : props.platform === 'mac'))
const keys = computed(() => (props.hotkey.trim() ? formatHotkey(props.hotkey, mac.value) : []))
/** Mac 慣例是 ⌘K 連在一起；其他平台寫 Ctrl + K */
const separated = computed(() => !mac.value)

const SPOKEN: Record<string, keyof typeof t.value> = {
  '⌘': 'command',
  '⌃': 'control',
  '⌥': 'option',
  '⇧': 'shift',
  '↵': 'enter',
  '↑': 'up',
  '↓': 'down',
  '←': 'left',
  '→': 'right',
}
/** 有符號時才需要另一份念得出來的文字 */
const spoken = computed(() => {
  if (!keys.value.some((k) => k in SPOKEN)) return ''
  return keys.value.map((k) => (k in SPOKEN ? t.value[SPOKEN[k]] : k)).join(' + ')
})

const keyClass = computed(() => [
  'inline-flex min-w-[1.6em] items-center justify-center rounded border border-b-2 border-stroke-default bg-surface-secondary font-sans font-medium leading-none text-content-secondary',
  props.size === 'md' ? 'px-2 py-1 text-xs' : 'px-1.5 py-0.5 text-[11px]',
])
</script>
