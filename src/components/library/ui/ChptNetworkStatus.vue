<template>
  <Transition
    enter-active-class="transition duration-200 ease-out motion-reduce:transition-none"
    :enter-from-class="props.placement === 'top' ? '-translate-y-full opacity-0' : 'translate-y-full opacity-0'"
    leave-active-class="transition duration-150 ease-in motion-reduce:transition-none"
    leave-to-class="opacity-0"
  >
    <div
      v-if="banner"
      v-bind="$attrs"
      class="flex flex-wrap items-center gap-x-3 gap-y-1 border px-4 py-2 text-sm"
      :class="[POSITION, banner === 'offline' ? 'border-warning-subtle-border bg-warning-subtle text-warning-on-subtle' : 'border-success-subtle-border bg-success-subtle text-success-on-subtle']"
      :data-network-status="banner"
    >
      <ChptIcon :size="20" color="current" class="shrink-0" aria-hidden="true">{{ banner === 'offline' ? 'wifi_off' : 'wifi' }}</ChptIcon>
      <!-- basis：窄螢幕時文字至少 12rem，放不下就讓「重新檢查」換到下一行，而不是把文字擠成一長條 -->
      <div class="min-w-0 flex-1 basis-48">
        <template v-if="banner === 'offline'">
          <slot name="offline" :checking="checking" :retry="recheck">
            <span class="font-medium">{{ props.offlineText || t.offline }}</span>
            <span class="ml-1 max-sm:block max-sm:ml-0">{{ t.offlineHint }}</span>
          </slot>
        </template>
        <span v-else class="font-medium">{{ props.restoredText || t.restored }}</span>
      </div>
      <button
        v-if="banner === 'offline' && props.retry"
        type="button"
        v-disabled="checking"
        class="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 font-medium underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus disabled:cursor-wait aria-disabled:cursor-wait disabled:no-underline aria-disabled:no-underline disabled:opacity-70 aria-disabled:opacity-70"
        data-network-retry
        @click="recheck"
      >
        <ChptIcon :size="16" color="current" :class="checking ? 'animate-spin motion-reduce:animate-none' : ''" aria-hidden="true">refresh</ChptIcon>
        {{ checking ? t.checking : t.retry }}
      </button>
    </div>
  </Transition>
  <!-- 報讀區不跟著橫幅出現 / 消失：斷線插話（assertive），恢復與重新檢查結果禮貌報讀 -->
  <span class="sr-only fixed" aria-live="assertive" data-network-live-alert>{{ alertText }}</span>
  <span class="sr-only fixed" aria-live="polite" data-network-live>{{ politeText }}</span>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { vDisabled } from '../shared/disabled'
import { useOnline } from '../shared/useOnline'
import { useLocale } from '../shared/config'
import { useKeepFocus } from '../shared/useKeepFocus'

/**
 * ChptNetworkStatus（CHPT 主題） - 連線狀態橫幅
 *
 * 斷線時在畫面頂端（或底部）出現「目前沒有網路連線」橫幅，恢復時短暫顯示「已恢復連線」後自動收起。
 * 放在 App 最外層一次即可；狀態本身用 useOnline，也可以只用 useOnline 自己做 UI。
 *
 * - 給 pingUrl 時實際打健康檢查確認（連得上 Wi-Fi 但出不去也算斷線），見 useOnline
 * - 「重新檢查」立刻再打一次，檢查中按鈕停用；仍斷線時報讀「仍然無法連線」
 * - 斷線用 assertive 插話（使用者正在操作的東西可能會失敗），恢復用 polite
 * - 頁面載入時就是斷線也會顯示，但不在載入時插話報讀
 */

defineOptions({ inheritAttrs: false })

interface ChptNetworkStatusProps {
  /** 健康檢查網址（同源、輕量；例如 /api/health） */
  pingUrl?: string
  /** 健康檢查間隔（毫秒；0 只在事件與手動檢查時打） */
  interval?: number
  /** 單次健康檢查逾時（毫秒） */
  timeout?: number
  /** 橫幅位置 */
  placement?: 'top' | 'bottom'
  /** fixed：貼齊視窗；static：照文件流排（放在版面裡自己定位） */
  strategy?: 'fixed' | 'static'
  /** 恢復連線訊息顯示多久（毫秒；0 不顯示） */
  restoredDuration?: number
  /** 顯示「重新檢查」按鈕 */
  retry?: boolean
  /** 斷線文字（預設取語系） */
  offlineText?: string
  /** 恢復文字（預設取語系） */
  restoredText?: string
}

const props = withDefaults(defineProps<ChptNetworkStatusProps>(), {
  pingUrl: undefined,
  interval: 30_000,
  timeout: 5_000,
  placement: 'top',
  strategy: 'fixed',
  restoredDuration: 3_000,
  retry: true,
  offlineText: '',
  restoredText: '',
})

const emit = defineEmits<{
  /** 連線狀態改變 */
  (e: 'change', online: boolean): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.networkStatus)
useKeepFocus(undefined, { back: true })

const { online, checking, check, stop } = useOnline({ pingUrl: props.pingUrl, interval: props.interval, timeout: props.timeout })

const POSITION = computed(() => {
  if (props.strategy === 'static') return 'rounded-md'
  return props.placement === 'top'
    ? 'fixed inset-x-0 top-0 z-40 border-x-0 border-t-0 pt-[max(0.5rem,env(safe-area-inset-top))]'
    : 'fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 pb-[max(0.5rem,env(safe-area-inset-bottom))]'
})

const showRestored = ref(false)
let restoredTimer: ReturnType<typeof setTimeout> | null = null
const banner = computed<'offline' | 'restored' | null>(() => (!online.value ? 'offline' : showRestored.value ? 'restored' : null))

const alertText = ref('')
const politeText = ref('')

watch(online, (now) => {
  emit('change', now)
  if (restoredTimer) clearTimeout(restoredTimer)
  restoredTimer = null
  if (!now) {
    showRestored.value = false
    politeText.value = ''
    alertText.value = props.offlineText || t.value.offline
    return
  }
  alertText.value = ''
  politeText.value = props.restoredText || t.value.restored
  if (props.restoredDuration > 0) {
    showRestored.value = true
    restoredTimer = setTimeout(() => {
      showRestored.value = false
    }, props.restoredDuration)
  }
})

async function recheck(): Promise<void> {
  if (checking.value) return
  politeText.value = ''
  const ok = await check()
  // 恢復時由上面的 watch 報讀；仍斷線時給個回應，不然按了沒反應
  if (!ok) politeText.value = t.value.stillOffline
}

onBeforeUnmount(() => {
  if (restoredTimer) clearTimeout(restoredTimer)
  stop()
})

defineExpose({ online, checking, check })
</script>
