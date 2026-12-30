<template>
  <input
    ref="box"
    v-bind="AS_TYPED"
    v-live
    v-model="text"
    enterkeyhint="go"
    class="w-16 shrink-0 rounded border bg-surface-secondary px-1.5 py-1 text-center font-mono text-xs text-content-primary focus:outline-none focus:ring-1 sm:w-24"
    :class="wrong ? 'border-danger focus:ring-danger' : 'border-stroke-default focus:ring-success'"
    :title="t.goTo"
    :aria-label="t.activeCell"
    :aria-invalid="wrong || undefined"
    data-name-box
    @mousedown="onMousedown"
    @focus="onFocus"
    @blur="onBlur"
    @keydown="onKeydown"
  />
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { announce } from '../../shared/useAnnouncer'
import { AS_TYPED, isImeKey, vLive } from '../../shared/typing'
import { useLocale } from '../../shared/config'

/**
 * ChptExcelEditor 的名稱框：平常顯示作用中的是哪一格；打位址按 Enter 就跳過去，兩千列不用一直捲。
 *
 * B200、A1:C20、B:B、2:5、'Q1 Data'!A1 都可以；Esc、離開就是不跳了
 */

const props = defineProps<{
  /** 作用中的那一格 */
  at: string
  /** 跳到打的位址；沒有這一格的傳回 false */
  go: (address: string) => boolean
}>()
const emit = defineEmits<{ cancel: [] }>()

const i18n = useLocale()
const t = computed(() => i18n.value.excelEditor)

const box = ref<HTMLInputElement | null>(null)
/** 打到一半的 */
const typed = ref<string | null>(null)
/** 剛打的那個，沒有這一格 */
const wrong = ref(false)
const text = computed({
  get: () => typed.value ?? props.at,
  set: (value) => {
    typed.value = value
    wrong.value = false
  },
})

const isHere = (): boolean => document.activeElement === box.value

/** 點一下就全部選起來，接著打就換掉；已經在打的，點哪裡游標就到哪裡 */
function onMousedown(e: MouseEvent) {
  if (isHere()) return
  e.preventDefault()
  box.value?.focus()
}
function onFocus() {
  if (typed.value === null) box.value?.select()
}
/** 只是切到別的視窗查資料的，打到一半的還在 */
function onBlur() {
  if (isHere()) return
  typed.value = null
  wrong.value = false
}

function onKeydown(e: KeyboardEvent) {
  if (isImeKey(e)) return
  if (e.key === 'Escape') {
    // 沒打東西的往外傳：在對話框裡，是要關掉對話框
    if (typed.value !== null) e.preventDefault()
    emit('cancel')
  } else if (e.key === 'Enter') {
    e.preventDefault()
    if (props.go(text.value)) return
    wrong.value = true
    box.value?.select()
    announce(t.value.noCell(text.value))
  }
}

defineExpose({ focus: () => box.value?.focus() })
</script>
