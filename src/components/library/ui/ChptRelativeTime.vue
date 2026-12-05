<template>
  <time v-if="valid" :datetime="iso" :title="props.showTitle ? absolute : undefined" data-relative-time>{{ text }}</time>
  <span v-else data-relative-time>{{ props.fallback }}</span>
</template>

<script setup lang="ts">
/**
 * ChptRelativeTime — 相對時間
 *
 * 「3 分鐘前」「2 小時後」「昨天」，放在留言、通知、日誌、最後更新時間旁邊。
 * - 會自己更新：所有 ChptRelativeTime 共用一個 30 秒的時鐘（useNow），分頁在背景時暫停
 * - 輸出 <time datetime="ISO">，滑過（title）顯示完整日期時間
 * - 超過 maxRelative（預設 7 天）改顯示日期；文字由 Intl 依 ChptConfigProvider 語系產生
 * - 不加 aria-live：每 30 秒換字不該打斷螢幕閱讀器
 */
import { computed } from 'vue'
import { useLocale } from '../shared/config'
import { DEFAULT_MAX_RELATIVE, formatAbsoluteTime, formatRelativeTime, toTime, useNow, type TimeInput } from '../shared/relativeTime'

defineOptions({ name: 'ChptRelativeTime' })

const props = withDefaults(
  defineProps<{
    /** 時間：Date、毫秒或 ISO 字串 */
    value?: TimeInput | null
    /** 固定的「現在」（測試、伺服器時間校正用）；不給時自動更新 */
    now?: TimeInput | null
    /** 相差超過這麼多毫秒改顯示日期；0 為一律相對時間 */
    maxRelative?: number
    /** auto：「昨天」；always：「1 天前」 */
    numeric?: 'auto' | 'always'
    /** 改顯示日期時的格式（Intl.DateTimeFormat 選項） */
    dateFormat?: Intl.DateTimeFormatOptions
    /** 滑過時顯示完整日期時間 */
    showTitle?: boolean
    /** 時間無效時顯示的文字 */
    fallback?: string
  }>(),
  { value: null, now: null, maxRelative: DEFAULT_MAX_RELATIVE, numeric: 'auto', dateFormat: undefined, showTitle: true, fallback: '—' },
)

const i18n = useLocale()
const clock = useNow()

const ms = computed(() => toTime(props.value))
const valid = computed(() => Number.isFinite(ms.value))
const nowMs = computed(() => (props.now == null ? clock.value : toTime(props.now)))
const iso = computed(() => (valid.value ? new Date(ms.value).toISOString() : ''))
const text = computed(() =>
  formatRelativeTime(ms.value, {
    now: nowMs.value,
    locale: i18n.value.code,
    numeric: props.numeric,
    maxRelative: props.maxRelative,
    justNow: i18n.value.relativeTime.justNow,
    dateFormat: props.dateFormat,
  }),
)
const absolute = computed(() => formatAbsoluteTime(ms.value, i18n.value.code))
</script>
