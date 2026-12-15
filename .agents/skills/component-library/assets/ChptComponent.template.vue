<template>
  <div class="flex flex-col gap-2">
    <span v-if="title" class="text-base font-semibold text-content-primary">{{ title }}</span>

    <button
      type="button"
      class="inline-flex items-center justify-center gap-1 rounded-md font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-not-allowed disabled:opacity-50"
      :class="[SIZE[size], TONE[tone]]"
      :disabled="disabled"
      @click="toggle"
    >
      <ChptIcon :size="16" color="current">{{ modelValue ? 'check' : 'add' }}</ChptIcon>
      <slot>{{ modelValue ? t.on : t.off }}</slot>
    </button>
  </div>
</template>

<script setup lang="ts">
/**
 * ChptXxx - 用途寫在這一行（元件清單由這行產生）
 *
 * 補充：什麼時候用、和相近元件的差別。
 */
import { computed } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'

type Size = 'sm' | 'md' | 'lg'
type Tone = 'primary' | 'danger'

const props = withDefaults(
  defineProps<{
    /** 是否啟用（v-model） */
    modelValue?: boolean
    /** 標題 */
    title?: string
    /** 尺寸 */
    size?: Size
    /** 語意色 */
    tone?: Tone
    /** 停用 */
    disabled?: boolean
  }>(),
  {
    modelValue: false,
    title: '',
    size: 'md',
    tone: 'primary',
    disabled: false,
  },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  /** 使用者切換後 */
  (e: 'change', value: boolean): void
}>()

// 介面文字：先在 shared/locale.ts 與 shared/locales/enUS.ts 加上 xxx 群組
const i18n = useLocale()
const t = computed(() => i18n.value.xxx)

// class 一律寫完整字串，Tailwind 才掃得到
const SIZE: Record<Size, string> = {
  sm: 'h-control-sm px-3 text-sm',
  md: 'h-control-md px-4 text-sm',
  lg: 'h-control-lg px-5 text-base',
}
const TONE: Record<Tone, string> = {
  primary: 'bg-accent-solid text-white hover:bg-accent-solid-hover',
  danger: 'bg-danger-subtle text-danger-on-subtle',
}

function toggle(): void {
  const next = !props.modelValue
  emit('update:modelValue', next)
  emit('change', next)
}
</script>
