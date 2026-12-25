<template>
  <ChptPopover
    :open="isOpen"
    :placement="props.placement"
    :width="props.width"
    :aria-label="t.title"
    :padded="false"
    v-bind="$attrs"
    data-job-center
    @update:open="setOpen"
  >
    <template #default="{ attrs }">
      <button
        v-bind="attrs"
        type="button"
        :aria-label="props.label || t.trigger(activeCount)"
        class="relative inline-flex size-9 items-center justify-center rounded-full text-content-secondary transition-colors hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
        data-job-trigger
      >
        <!-- 進行中：外圈顯示整體進度；進度不確定時是轉動的一段弧（減少動態效果時不轉） -->
        <svg v-if="activeCount > 0" class="pointer-events-none absolute inset-0 size-9 -rotate-90" viewBox="0 0 36 36" aria-hidden="true" data-job-ring>
          <circle cx="18" cy="18" r="16" fill="none" stroke-width="2.5" class="stroke-stroke-light" />
          <circle
            cx="18"
            cy="18"
            r="16"
            fill="none"
            stroke-width="2.5"
            stroke-linecap="round"
            class="stroke-accent-solid transition-[stroke-dashoffset] duration-500"
            :class="overall === null ? 'origin-center motion-safe:animate-spin' : ''"
            :stroke-dasharray="RING"
            :stroke-dashoffset="RING * (1 - (overall ?? 25) / 100)"
          />
        </svg>
        <ChptIcon :size="20" color="current" aria-hidden="true">{{ props.icon }}</ChptIcon>
        <span
          v-if="activeCount > 0"
          class="absolute -right-1 -top-1 inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-accent-solid px-1 text-[0.6875rem] font-semibold leading-none text-white ring-2 ring-surface-primary"
          aria-hidden="true"
          data-job-badge
        >{{ activeCount }}</span>
      </button>
    </template>

    <template #content>
      <div ref="panelBody" class="flex flex-col" data-fill data-job-panel>
        <div class="flex items-center gap-2 border-b border-stroke-light px-3 py-2">
          <p ref="heading" tabindex="-1" class="flex-1 text-sm font-semibold text-content-primary focus:outline-none">{{ t.title }}</p>
          <button
            v-if="hasFinished"
            type="button"
            class="rounded px-1.5 py-0.5 text-xs text-accent hover:bg-accent-subtle focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus touch-target-sm"
            data-job-clear
            @click="clearFinished"
          >{{ t.clearFinished }}</button>
        </div>

        <ul v-if="jobs.length" class="overflow-y-auto" :style="{ maxHeight: props.maxHeight }" data-job-list>
          <li
            v-for="(job, index) in jobs"
            :key="job.id"
            class="flex gap-3 border-b border-stroke-light px-3 py-2.5 last:border-b-0"
            :data-job-item="job.id"
            :data-status="job.status"
          >
            <span class="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full" :class="LOOK[job.status].tone" aria-hidden="true">
              <ChptIcon :size="18" color="current">{{ LOOK[job.status].icon }}</ChptIcon>
            </span>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium text-content-primary" :title="job.title">{{ job.title }}</p>
              <p class="mt-0.5 break-words text-xs" :class="job.status === 'error' ? 'text-danger' : 'text-content-secondary'" data-job-status>
                {{ statusText(job) }}
              </p>
              <div
                v-if="!isJobFinished(job)"
                role="progressbar"
                :aria-label="t.progress(job.title)"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="job.status === 'running' && job.progress !== null ? Math.round(job.progress) : undefined"
                class="relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-tertiary"
                data-job-progress
              >
                <div
                  v-if="job.status === 'running' && job.progress !== null"
                  class="h-full rounded-full bg-accent-solid transition-[width] duration-300"
                  :style="{ width: `${job.progress}%` }"
                />
                <div v-else-if="job.status === 'running'" class="absolute inset-y-0 left-0 w-1/3 rounded-full bg-accent-solid motion-safe:animate-[chpt-job-slide_1.2s_ease-in-out_infinite]" />
              </div>
              <div v-if="$slots.actions" class="mt-1.5 flex flex-wrap items-center gap-2 text-xs empty:hidden">
                <slot name="actions" :job="job"></slot>
              </div>
            </div>
            <div class="flex shrink-0 items-start gap-0.5">
              <button
                v-if="!isJobFinished(job) && job.cancellable"
                type="button"
                :aria-label="t.cancel(job.title)"
                :title="t.cancel(job.title)"
                :class="ICON_BTN"
                data-job-cancel
                @click="act(job, index, () => center.cancel(job.id))"
              >
                <ChptIcon :size="18" color="current" aria-hidden="true">stop_circle</ChptIcon>
              </button>
              <button
                v-if="(job.status === 'error' || job.status === 'cancelled') && job.retryable"
                type="button"
                :aria-label="t.retry(job.title)"
                :title="t.retry(job.title)"
                :class="ICON_BTN"
                data-job-retry
                @click="act(job, index, () => center.retry(job.id))"
              >
                <ChptIcon :size="18" color="current" aria-hidden="true">refresh</ChptIcon>
              </button>
              <button
                v-if="isJobFinished(job)"
                type="button"
                :aria-label="t.dismiss(job.title)"
                :title="t.dismiss(job.title)"
                :class="ICON_BTN"
                data-job-dismiss
                @click="act(job, index, () => center.dismiss(job.id))"
              >
                <ChptIcon :size="18" color="current" aria-hidden="true">close</ChptIcon>
              </button>
            </div>
          </li>
        </ul>
        <div v-else class="px-3 py-8 text-center text-sm text-content-secondary" data-job-empty>
          <slot name="empty">{{ t.empty }}</slot>
        </div>
      </div>
    </template>
  </ChptPopover>
  <span v-if="props.announce" class="sr-only fixed" aria-live="polite" data-job-live>{{ announcement }}</span>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptPopover from './ChptPopover.vue'
import { useLocale } from '../shared/config'
import { isJobFinished, useBackgroundJobs, type BackgroundJob, type BackgroundJobStatus, type JobCenter } from '../shared/useBackgroundJobs'

/**
 * ChptJobCenter（CHPT 主題） - 背景作業中心
 *
 * 頁首的按鈕：進行中時外圈顯示整體進度、徽章顯示數量；點開是作業清單。
 * 作業由 useBackgroundJobs().start() 建立（任何元件都可以），這裡只負責顯示與操作。
 *
 * - 每個作業顯示狀態、說明與進度條（進度不確定時是來回移動的一段）
 * - 執行中 / 排隊中可以取消；失敗 / 已取消可以重試；已結束可以移除，標頭有「清除已完成」
 * - 作業完成或失敗時禮貌報讀（面板關著也會報讀）
 * - 按鈕消失後焦點移到同一列或下一列，不會掉回頁面最上方
 * - actions 插槽可以放「下載」「查看」之類的連結（拿得到 job）
 */

interface ChptJobCenterProps {
  /** 作業中心；預設 useBackgroundJobs()（provide 的或全域共用的） */
  center?: JobCenter
  /** 按鈕的無障礙名稱（預設「背景作業，N 個進行中」） */
  label?: string
  /** 按鈕圖示（Material Symbols） */
  icon?: string
  width?: string
  /** 清單最大高度（超過捲動） */
  maxHeight?: string
  placement?: 'bottom-end' | 'bottom-start' | 'bottom'
  /** v-model:open */
  open?: boolean
  /** 作業完成 / 失敗時報讀 */
  announce?: boolean
}

defineOptions({ inheritAttrs: false })

const props = withDefaults(defineProps<ChptJobCenterProps>(), {
  center: undefined,
  label: '',
  icon: 'cloud_sync',
  width: 'min(22rem, calc(100vw - 1rem))',
  maxHeight: '24rem',
  placement: 'bottom-end',
  open: undefined,
  announce: true,
})

const emit = defineEmits<{
  (e: 'update:open', open: boolean): void
}>()

defineSlots<{
  /** 每個作業下方的自訂動作（例如完成後的下載連結） */
  actions?: (props: { job: BackgroundJob }) => unknown
  empty?: () => unknown
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.jobCenter)

const fallbackCenter = useBackgroundJobs()
const center = computed(() => props.center ?? fallbackCenter)
const jobs = computed(() => center.value.jobs)
const activeCount = computed(() => center.value.activeCount.value)
const overall = computed(() => center.value.overallProgress.value)
const hasFinished = computed(() => jobs.value.some(isJobFinished))

const RING = 2 * Math.PI * 16
const ICON_BTN =
  'inline-flex size-7 items-center justify-center rounded-full text-content-secondary hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const LOOK: Record<BackgroundJobStatus, { icon: string; tone: string }> = {
  queued: { icon: 'schedule', tone: 'bg-surface-tertiary text-content-secondary' },
  running: { icon: 'sync', tone: 'bg-info-subtle text-info-on-subtle' },
  success: { icon: 'check_circle', tone: 'bg-success-subtle text-success-on-subtle' },
  error: { icon: 'error', tone: 'bg-danger-subtle text-danger-on-subtle' },
  cancelled: { icon: 'block', tone: 'bg-surface-tertiary text-content-secondary' },
}

function statusText(job: BackgroundJob): string {
  const label = t.value.status[job.status]
  const head = job.status === 'running' && job.progress !== null ? t.value.percent(label, Math.round(job.progress)) : label
  return job.message ? `${head} · ${job.message}` : head
}

// ---- 開關（可受控） ----
const innerOpen = ref(false)
const isOpen = computed(() => props.open ?? innerOpen.value)
function setOpen(v: boolean): void {
  innerOpen.value = v
  emit('update:open', v)
}

// ---- 操作後的焦點 ----
const panelBody = useTemplateRef<HTMLElement>('panelBody')
const heading = useTemplateRef<HTMLElement>('heading')

async function refocus(id: string, index: number): Promise<void> {
  await nextTick()
  const body = panelBody.value
  if (!body) return
  const rows = Array.from(body.querySelectorAll<HTMLElement>('[data-job-item]'))
  const same = rows.find((r) => r.dataset.jobItem === id)
  const target = same?.querySelector<HTMLElement>('button') ? same : rows[Math.min(index, rows.length - 1)]
  const btn = target?.querySelector<HTMLElement>('button') ?? body.querySelector<HTMLElement>('[data-job-clear]')
  ;(btn ?? heading.value)?.focus()
}

function act(job: BackgroundJob, index: number, fn: () => void): void {
  fn()
  void refocus(job.id, index)
}

function clearFinished(): void {
  center.value.clearFinished()
  void refocus('', 0)
}

// ---- 完成 / 失敗報讀 ----
const announcement = ref('')
const last = new Map<string, BackgroundJobStatus>()
watch(
  () => jobs.value.map((j) => [j.id, j.status, j.title] as const),
  (now) => {
    const lines: string[] = []
    const ids = new Set(now.map(([id]) => id))
    for (const id of [...last.keys()]) if (!ids.has(id)) last.delete(id)
    for (const [id, status, title] of now) {
      const before = last.get(id)
      if (before !== undefined && before !== status) {
        if (status === 'success') lines.push(t.value.done(title))
        else if (status === 'error') lines.push(t.value.failed(title))
      }
      last.set(id, status)
    }
    if (lines.length) announcement.value = lines.join('. ')
  },
  { immediate: true },
)

defineExpose({ open: () => setOpen(true), close: () => setOpen(false) })
</script>

<style>
@keyframes chpt-job-slide {
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(300%);
  }
}
</style>
