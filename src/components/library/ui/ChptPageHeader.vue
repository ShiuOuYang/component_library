<template>
  <!-- sticky 時 top 是 -1px：黏住後頂端被裁掉 1px，IntersectionObserver 就知道該縮小了 -->
  <header
    ref="rootEl"
    v-uncover-focus
    class="border-b border-stroke-light bg-surface-primary text-content-primary transition-[padding,box-shadow] motion-reduce:transition-none"
    :class="[
      props.sticky ? 'sticky -top-px z-20' : '',
      compact ? 'py-2 shadow-sm' : 'py-4',
      props.padded ? 'px-4 sm:px-6' : '',
    ]"
    :data-compact="compact || undefined"
    data-page-header
  >
    <ChptBreadcrumb v-if="props.breadcrumb.length && !compact" :items="props.breadcrumb" class="mb-2" />
    <div class="flex flex-wrap items-start gap-x-4 gap-y-3">
      <div class="flex min-w-0 flex-1 items-start gap-2">
        <component
          :is="backHref ? 'a' : 'button'"
          v-if="props.back !== false"
          :type="backHref ? undefined : 'button'"
          :href="backHref || undefined"
          class="-ml-1 inline-flex shrink-0 items-center justify-center rounded-md text-content-secondary hover:bg-surface-secondary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :class="compact ? 'h-7 w-7' : 'mt-0.5 h-8 w-8'"
          :aria-label="props.backLabel ?? t.back"
          :title="props.backLabel ?? t.back"
          data-page-header-back
          @click="onBack"
        >
          <span class="material-symbols-outlined text-xl" aria-hidden="true">arrow_back</span>
        </component>
        <div class="min-w-0 flex-1">
          <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
            <component
              :is="`h${props.level}`"
              ref="titleEl"
              class="min-w-0 break-words font-semibold text-content-primary focus:outline-none"
              :class="compact ? 'line-clamp-1 text-lg' : 'line-clamp-2 text-xl sm:text-2xl'"
              :tabindex="props.focusTitle ? -1 : undefined"
              :title="compact ? props.title : undefined"
              data-page-header-title
            >
              <slot name="title">{{ props.title }}</slot>
            </component>
            <slot name="extra" :compact="compact" />
          </div>
          <p v-if="(props.subtitle || $slots.subtitle) && !compact" class="mt-1 text-sm text-content-secondary" data-page-header-subtitle>
            <slot name="subtitle">{{ props.subtitle }}</slot>
          </p>
        </div>
      </div>
      <div v-if="props.actions.length || $slots.actions" class="flex min-w-0 max-w-full items-center justify-end gap-2 max-sm:w-full" data-page-header-actions>
        <slot name="actions" :compact="compact">
          <ChptToolbar :items="props.actions" :label="props.actionsLabel ?? t.actions" size="sm" class="min-w-0 max-w-full" @action="emit('action', $event)" />
        </slot>
      </div>
    </div>
    <div v-if="$slots.default" :class="compact ? 'mt-2' : 'mt-4'">
      <slot :compact="compact" />
    </div>
  </header>
</template>

<script setup lang="ts">
/**
 * ChptPageHeader — 頁首
 *
 * 每一頁最上面的標題列：
 * ```vue
 * <ChptPageHeader
 *   title="WO-2412-0031 主機板 A"
 *   subtitle="SMT-1 · 計畫 1,200 pcs · 交期 12/18"
 *   :breadcrumb="[{ label: '工單', to: '/work-orders' }, { label: 'WO-2412-0031' }]"
 *   back
 *   :actions="[{ key: 'edit', label: '編輯', icon: 'edit' }, { key: 'release', label: '下發', primary: true }]"
 *   sticky
 *   document-title="%s｜MES"
 *   @action="onAction"
 * >
 *   <template #extra><ChptTag color="success">生產中</ChptTag></template>
 * </ChptPageHeader>
 * ```
 * - 返回鈕：back 為 true 時回上一頁，給路徑就前往；會先送出 back 事件，呼叫 event.preventDefault() 可自己處理
 * - 操作按鈕用 ChptToolbar，放不下時收進「更多」；也可以用 #actions 自己放
 * - sticky：捲動後黏在頂端並縮小（收起麵包屑與副標題）
 * - documentTitle：同步瀏覽器分頁標題（%s 換成 title），卸載時還原
 * - focusTitle：掛載時把焦點放到標題 —— 單頁應用換頁後，螢幕閱讀器才知道到了新頁面
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ChptBreadcrumb from './ChptBreadcrumb.vue'
import ChptToolbar, { type ToolbarItem } from './ChptToolbar.vue'
import { useLocale } from '../shared/config'
import { useOptionalRouter } from '../shared/useOptionalRouter'
import { vUncoverFocus } from '../shared/uncoverFocus'

defineOptions({ name: 'ChptPageHeader' })

export interface PageHeaderBreadcrumb {
  label: string
  to?: string | Record<string, unknown>
}

const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    /** 標題層級（h1 / h2 / h3） */
    level?: 1 | 2 | 3
    breadcrumb?: PageHeaderBreadcrumb[]
    /** 返回鈕：true 回上一頁；字串或路由物件就前往該處；false 不顯示 */
    back?: boolean | string | Record<string, unknown>
    backLabel?: string
    /** 右側操作（ChptToolbar 項目） */
    actions?: ToolbarItem[]
    actionsLabel?: string
    /** 捲動後黏在頂端並縮小 */
    sticky?: boolean
    /** 瀏覽器分頁標題，%s 換成 title（例如 '%s｜MES'） */
    documentTitle?: string
    /** 掛載時把焦點放到標題 */
    focusTitle?: boolean
    /** 左右內距 */
    padded?: boolean
  }>(),
  {
    subtitle: '',
    level: 1,
    breadcrumb: () => [],
    back: false,
    backLabel: undefined,
    actions: () => [],
    actionsLabel: undefined,
    sticky: false,
    documentTitle: '',
    focusTitle: false,
    padded: true,
  },
)

const emit = defineEmits<{
  /** 按返回；呼叫 event.preventDefault() 就不會自動導覽 */
  (e: 'back', event: MouseEvent): void
  /** 按了操作按鈕 */
  (e: 'action', item: ToolbarItem): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.pageHeader)
const { router } = useOptionalRouter()

/** 沒有 router 而 back 是字串：用一般連結（可以中鍵開新分頁） */
const backHref = computed(() => (!router && typeof props.back === 'string' ? props.back : ''))

function onBack(event: MouseEvent): void {
  emit('back', event)
  if (event.defaultPrevented || backHref.value) return
  if (props.back === true) {
    if (router) router.back()
    else if (typeof history !== 'undefined') history.back()
  } else if (router && props.back) {
    void router.push(props.back as string)
  }
}

// ---- 精簡模式 ----
const rootEl = ref<HTMLElement | null>(null)
const compact = ref(false)
let observer: IntersectionObserver | null = null
function observe(): void {
  observer?.disconnect()
  observer = null
  compact.value = false
  if (!props.sticky || !rootEl.value || typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(
    (entries) => {
      const e = entries[entries.length - 1]
      // 頂端被捲動區（或視窗）裁掉 = 已經黏住；只有底部被裁（頁首在畫面下方）不算。
      // 不看 isIntersecting：threshold 只有 [1] 時，Chromium 在比例不到 1 就回報 false
      compact.value = e.intersectionRatio > 0 && e.intersectionRatio < 1 && e.intersectionRect.top > e.boundingClientRect.top + 0.5
    },
    { threshold: [1] },
  )
  observer.observe(rootEl.value)
}

// ---- 分頁標題 ----
let previousTitle: string | null = null
function syncDocumentTitle(): void {
  if (!props.documentTitle || typeof document === 'undefined') return
  if (previousTitle === null) previousTitle = document.title
  document.title = props.documentTitle.includes('%s') ? props.documentTitle.replace('%s', props.title) : props.documentTitle
}
watch(() => [props.documentTitle, props.title], syncDocumentTitle)

const titleEl = ref<HTMLElement | null>(null)
onMounted(() => {
  observe()
  syncDocumentTitle()
  if (props.focusTitle) void nextTick(() => titleEl.value?.focus({ preventScroll: true }))
})
watch(() => props.sticky, () => void nextTick(observe))
onBeforeUnmount(() => {
  observer?.disconnect()
  if (previousTitle !== null && typeof document !== 'undefined') document.title = previousTitle
})

defineExpose({
  /** 把焦點放到標題（例如切換頁籤後） */
  focus: () => titleEl.value?.focus({ preventScroll: true }),
})
</script>
