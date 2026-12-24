<template>
  <template v-if="error">
    <slot name="fallback" :error="error" :info="info" :reset="reset">
      <div ref="fallbackEl" data-error-boundary>
        <ChptResult status="error" compact :title="props.title || t.title" :sub-title="props.description || t.description">
          <template #extra>
            <div class="flex w-full min-w-0 flex-col items-center gap-3">
              <ChptButton type="button" size="sm" icon="refresh" is-outline data-error-retry @click="reset()">{{ t.retry }}</ChptButton>
              <details v-if="props.showDetails && message" class="w-full min-w-0 max-w-full text-left text-xs text-content-secondary" data-error-details>
                <summary class="cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">{{ t.details }}</summary>
                <pre class="mt-1 max-h-40 overflow-auto whitespace-pre-wrap rounded [overflow-wrap:anywhere] bg-surface-tertiary p-2 font-mono" tabindex="0">{{ message }}</pre>
              </details>
            </div>
          </template>
        </ChptResult>
      </div>
    </slot>
  </template>
  <ChptErrorBoundaryContent v-else :key="generation">
    <slot />
  </ChptErrorBoundaryContent>
</template>

<script setup lang="ts">
import { computed, nextTick, onErrorCaptured, ref, shallowRef, useTemplateRef, watch, type ComponentPublicInstance, type FunctionalComponent } from 'vue'
import ChptResult from './ChptResult.vue'
import ChptButton from './ChptButton.vue'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptErrorBoundary（CHPT 主題） - 錯誤邊界
 *
 * 子元件在 setup、render、生命週期、watcher 或事件處理丟出錯誤時，只有這個區塊換成錯誤畫面，
 * 頁面其他部分照常運作（不然一個圖表壞掉，整頁可能變成白屏或卡在半渲染的狀態）。
 *
 * - 預設畫面：「這個區塊發生錯誤」＋重試；重試時子元件整個重新建立
 * - resetKeys 改變時自動重置（例如換了查詢條件、換頁）
 * - #fallback 自訂畫面，拿到 error / info / reset
 * - 預設不再往上傳（避免外層的邊界或 app.config.errorHandler 重複處理）；要送到錯誤追蹤服務時用 error 事件，
 *   或設 propagate 讓它繼續往上
 * - 錯誤畫面是 role="alert"（ChptResult），出現時報讀
 */

interface ChptErrorBoundaryProps {
  /** 這些值改變時自動清除錯誤、重新建立子元件 */
  resetKeys?: readonly unknown[]
  /** 錯誤畫面的標題（預設「這個區塊發生錯誤」） */
  title?: string
  /** 錯誤畫面的說明 */
  description?: string
  /** 顯示可展開的錯誤訊息（開發 / 內部系統用；對外系統通常關掉） */
  showDetails?: boolean
  /** 錯誤繼續往上傳（外層邊界、app.config.errorHandler） */
  propagate?: boolean
}

const props = withDefaults(defineProps<ChptErrorBoundaryProps>(), {
  resetKeys: () => [],
  title: '',
  description: '',
  showDetails: false,
  propagate: false,
})

const emit = defineEmits<{
  /** 攔到錯誤；info 是 Vue 的錯誤來源說明（例如 'render function'、'setup function'） */
  (e: 'error', error: unknown, info: string, instance: ComponentPublicInstance | null): void
  /** 重試或 resetKeys 改變而清除錯誤 */
  (e: 'reset'): void
}>()

defineSlots<{
  default?: () => unknown
  fallback?: (props: { error: unknown; info: string; reset: () => void }) => unknown
}>()

/** 只是包一層（不產生 DOM）：key 換掉時子元件整個重新建立（重新執行 setup、重新抓資料） */
const ChptErrorBoundaryContent: FunctionalComponent = (_, { slots }) => slots.default?.()

const i18n = useLocale()
const t = computed(() => i18n.value.errorBoundary)
useKeepFocus()

const error = shallowRef<unknown>(null)
const info = ref('')
const generation = ref(0)

const message = computed(() => {
  const e = error.value
  if (e instanceof Error) return e.stack && e.stack.includes(e.message) ? e.stack : `${e.name}: ${e.message}`
  return e === null || e === undefined ? '' : String(e)
})

onErrorCaptured((err, instance, source) => {
  // 錯誤畫面自己（#fallback）出錯時不再攔，交給外層，避免無限循環
  if (error.value) return true
  error.value = err ?? new Error('Unknown error')
  info.value = source
  emit('error', err, source, instance)
  return props.propagate
})

const fallbackEl = useTemplateRef<HTMLElement>('fallbackEl')

function reset(): void {
  if (!error.value) return
  // 從預設錯誤畫面按重試、但又馬上出錯時，焦點放回新的重試鈕（不然會掉回頁面最上方）
  const hadFocus = !!fallbackEl.value && fallbackEl.value.contains(document.activeElement)
  error.value = null
  info.value = ''
  generation.value++
  emit('reset')
  if (hadFocus) {
    void nextTick(() => {
      if (error.value) fallbackEl.value?.querySelector<HTMLElement>('[data-error-retry]')?.focus()
    })
  }
}

watch(
  () => props.resetKeys,
  (now, before) => {
    if (!error.value) return
    if (now.length !== before.length || now.some((v, i) => !Object.is(v, before[i]))) reset()
  },
)

defineExpose({ reset, error })
</script>
