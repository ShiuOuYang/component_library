<template>
  <!-- 外層是選單的定位基準：選單對齊整組按鈕，而不是只對齊箭頭 -->
  <div class="relative inline-flex items-stretch" data-chpt-split-button>
    <ChptButton
      :label="props.label"
      :icon="props.icon"
      :color="props.color"
      :size="size"
      :is-outline="props.isOutline"
      :disabled="props.disabled"
      :loading="props.loading"
      :type="props.type"
      class="rounded-r-none"
      data-split-main
      @click="emit('click', $event)"
    />
    <ChptDropdown
      class="!static"
      :items="props.items"
      :placement="props.placement"
      :size="size"
      :disabled="menuDisabled"
      @select="emit('select', $event)"
      @open="emit('open')"
      @close="emit('close')"
    >
      <template #trigger="{ open, toggle, attrs, onKeydown }">
        <ChptButton
          v-bind="attrs"
          :aria-label="props.menuLabel || t.more"
          :color="props.color"
          :size="size"
          :is-outline="props.isOutline"
          :disabled="menuDisabled"
          :class="arrowClass"
          data-split-toggle
          @click="toggle"
          @keydown="onKeydown"
        >
          <ChptIcon :size="18" color="current" class="transition-transform" :class="open ? 'rotate-180' : ''" aria-hidden="true">expand_more</ChptIcon>
        </ChptButton>
      </template>
    </ChptDropdown>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import ChptButton from './ChptButton.vue'
import ChptDropdown, { type DropdownItem } from './ChptDropdown.vue'
import ChptIcon from './ChptIcon.vue'
import { resolveSize, useConfig, useLocale } from '../shared/config'
import type { ButtonNativeType } from '../shared/types/ui.types'

/**
 * ChptSplitButton（CHPT 主題） - 分割按鈕
 *
 * 一個最常用的主動作 + 一顆箭頭展開其他相關動作，例如「儲存 ▾」（另存新檔、存成範本）、
 * 「匯出 Excel ▾」（CSV、PDF）。主動作一鍵完成，次要動作不佔版面。
 *
 *   - 兩顆都是真正的按鈕：Tab 會依序停在主動作與箭頭上
 *   - 箭頭是 menu button（aria-haspopup / aria-expanded），名稱預設「更多動作」
 *   - 選單的鍵盤操作沿用 ChptDropdown：↓ / ↑ / Enter / Space 開啟、方向鍵移動、Esc 關閉並還焦點
 *   - loading 時主動作顯示轉圈，兩顆都暫時不能按，避免重複送出
 *
 * 只要選單、沒有主動作時請用 ChptDropdown。
 */

interface ChptSplitButtonProps {
  /** 主動作文字 */
  label: string
  /** 主動作圖示（Material Symbols） */
  icon?: string
  /** 下拉選單的其他動作 */
  items: DropdownItem[]
  /** 顏色（與 ChptButton 相同） */
  color?: 'primary' | 'secondary' | 'success' | 'danger' | 'warning'
  /** 尺寸；沒給時看 ChptConfigProvider，再沒有是 md */
  size?: 'xs' | 'sm' | 'md' | 'lg'
  /** 輪廓樣式 */
  isOutline?: boolean
  /** 整個停用 */
  disabled?: boolean
  /** 主動作執行中 */
  loading?: boolean
  /** 只停用選單（主動作仍可按） */
  menuDisabled?: boolean
  /** 箭頭按鈕的名稱（預設取語系「更多動作」） */
  menuLabel?: string
  /** 選單位置 */
  placement?: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'
  /** 主動作的原生 type（放在表單裡當送出鈕時用 submit） */
  type?: ButtonNativeType
}

const props = withDefaults(defineProps<ChptSplitButtonProps>(), {
  icon: '',
  color: 'primary',
  size: undefined,
  isOutline: false,
  disabled: false,
  loading: false,
  menuDisabled: false,
  menuLabel: '',
  placement: 'bottom-end',
  type: 'button',
})

const emit = defineEmits<{
  /** 按了主動作 */
  (e: 'click', event: MouseEvent): void
  /** 選了選單中的某一項 */
  (e: 'select', item: DropdownItem): void
  (e: 'open'): void
  (e: 'close'): void
}>()

const config = useConfig()
const size = computed(() => resolveSize(props.size, config, 'md') as 'xs' | 'sm' | 'md' | 'lg')

const i18n = useLocale()
const t = computed(() => i18n.value.splitButton)

const menuDisabled = computed(() => props.disabled || props.loading || props.menuDisabled)

/** 箭頭：左邊不圓角、窄一點；實心時用半透明白線和主動作分開，輪廓樣式則讓兩條邊框重疊成一條 */
const ARROW_PAD: Record<string, string> = { xs: '!px-1', sm: '!px-1.5', md: '!px-2', lg: '!px-3' }
const arrowClass = computed(() =>
  [
    'rounded-l-none justify-center',
    ARROW_PAD[size.value] ?? ARROW_PAD.md,
    props.isOutline ? '-ml-px' : 'border-l border-l-white/40', // theme-ok：底下是實心色，兩個主題都一樣
  ].join(' '),
)
</script>
