<template>
  <div class="min-w-0 sr-only-parent" data-file-list :data-layout="props.layout">
    <p v-if="!props.items.length" class="rounded-md border border-dashed border-stroke-default px-3 py-4 text-center text-sm text-content-tertiary" data-file-empty>
      {{ props.emptyText || t.empty }}
    </p>
    <ul
      v-else
      ref="listEl"
      :aria-label="props.label || t.label"
      :class="props.layout === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3' : 'flex flex-col gap-1.5'"
    >
      <template v-for="{ key, gap, row: entry, index: i } in shown.items" :key="key">
        <li v-if="gap" v-bind="gap"></li>
        <li
          v-else
          class="min-w-0 rounded-lg border border-stroke-light bg-surface-primary text-content-primary"
          :class="props.layout === 'grid' ? 'flex flex-col overflow-hidden' : 'flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2'"
          data-file-item
          :data-kind="entry.kind"
          :data-window-row="shown.long ? i : undefined"
          :aria-setsize="shown.long ? entries.length : undefined"
          :aria-posinset="shown.long ? i + 1 : undefined"
        >
          <!-- 縮圖 / 類型圖示 -->
          <div
            class="flex shrink-0 items-center justify-center overflow-hidden"
            :class="[props.layout === 'grid' ? 'aspect-[4/3] w-full border-b border-stroke-light' : 'size-10 rounded-md', entry.thumb ? 'bg-surface-secondary' : KIND_TONE[entry.kind]]"
          >
            <img v-if="entry.thumb" :src="entry.thumb" alt="" loading="lazy" decoding="async" class="size-full object-cover" data-file-thumb />
            <ChptIcon v-else :size="props.layout === 'grid' ? 36 : 22" color="current" aria-hidden="true">{{ FILE_KIND_ICON[entry.kind] }}</ChptIcon>
          </div>

          <div class="min-w-0 flex-1" :class="props.layout === 'grid' ? 'px-3 pt-2' : ''">
            <!-- 清單版檔名最多兩行（窄螢幕只放得下幾個字）；卡片版一行截斷 -->
            <p class="text-sm font-medium text-content-primary" :class="props.layout === 'grid' ? 'truncate' : 'line-clamp-2 break-all'" :title="entry.item.name" data-file-name>{{ entry.item.name }}</p>
            <p class="truncate text-xs text-content-secondary" data-file-meta>
              <span>{{ t.kinds[entry.kind] }}</span>
              <template v-if="entry.size"><span aria-hidden="true"> · </span><span class="tabular-nums">{{ entry.size }}</span></template>
              <template v-if="props.layout === 'list' && entry.item.uploadedBy"><span aria-hidden="true"> · </span><span>{{ entry.item.uploadedBy }}</span></template>
              <template v-if="props.layout === 'list' && entry.item.uploadedAt != null"><span aria-hidden="true"> · </span><ChptRelativeTime :value="entry.item.uploadedAt" /></template>
            </p>
          </div>

          <!-- 確認刪除（取代操作按鈕，不另外彈出） -->
          <div
            v-if="confirming === entry.key"
            role="group"
            :aria-labelledby="`${uid}-confirm-${i}`"
            class="flex shrink-0 flex-wrap items-center justify-end gap-1.5"
            :class="props.layout === 'grid' ? 'px-3 pb-2 pt-1' : 'w-full sm:w-auto'"
            data-file-confirm
            @keydown.esc.stop.prevent="cancelRemove(entry.key)"
          >
            <span :id="`${uid}-confirm-${i}`" class="text-xs text-danger">{{ t.confirmRemove(entry.item.name) }}</span>
            <button type="button" :class="[BTN_TEXT, 'bg-danger-solid text-white hover:opacity-90']" data-file-confirm-yes @click="doRemove(entry, i)">{{ t.confirm }}</button>
            <button type="button" :class="[BTN_TEXT, 'text-content-secondary hover:bg-surface-tertiary']" @click="cancelRemove(entry.key)">{{ t.cancel }}</button>
          </div>
          <div v-else class="flex shrink-0 items-center gap-0.5" :class="props.layout === 'grid' ? 'justify-end px-2 pb-2' : ''">
            <slot name="actions" :item="entry.item" :index="i"></slot>
            <button
              v-if="props.previewable && entry.previewImage"
              type="button"
              :class="BTN_ICON"
              :aria-label="t.preview(entry.item.name)"
              data-file-preview
              @click="openPreview(entry, i)"
            >
              <ChptIcon :size="18" color="current" aria-hidden="true">visibility</ChptIcon>
            </button>
            <a
              v-else-if="props.previewable && entry.previewLink"
              :href="entry.previewLink"
              target="_blank"
              rel="noopener noreferrer"
              :class="BTN_ICON"
              :aria-label="t.preview(entry.item.name)"
              data-file-preview
              @click="emit('preview', entry.item, i)"
            >
              <ChptIcon :size="18" color="current" aria-hidden="true">visibility</ChptIcon>
            </a>
            <a
              v-if="props.downloadable && entry.href"
              :href="entry.href"
              :download="entry.item.name"
              :class="BTN_ICON"
              :aria-label="t.download(entry.item.name)"
              data-file-download
              @click="emit('download', entry.item, i)"
            >
              <ChptIcon :size="18" color="current" aria-hidden="true">download</ChptIcon>
            </a>
            <button
              v-if="props.removable"
              :ref="(el) => setRemoveButton(entry.key, el)"
              type="button"
              :class="[BTN_ICON, 'hover:text-danger']"
              :aria-label="t.remove(entry.item.name)"
              data-file-remove
              @click="askRemove(entry, i)"
            >
              <ChptIcon :size="18" color="current" aria-hidden="true">delete</ChptIcon>
            </button>
          </div>
        </li>
      </template>
    </ul>
    <span class="sr-only" aria-live="polite" data-file-live>{{ announce }}</span>

    <ChptImageViewer v-if="previewImages.length" v-model:open="viewerOpen" v-model:index="viewerIndex" :images="previewImages" />
  </div>
</template>

<script setup lang="ts">
/**
 * ChptFileList — 附件清單
 *
 * 工單、客訴、簽核單下方的附件：類型圖示或縮圖、檔名、大小、上傳者與時間，加上預覽、下載、刪除。
 * - layout="list"（預設）一列一個；layout="grid" 卡片排列（圖片附件多時）
 * - 圖片按「預覽」開 ChptImageViewer（可左右切換所有圖片）；PDF 在新分頁開啟；其他類型只能下載
 * - 刪除先在同一列確認（不另外彈出），確認後送出 remove(item, index)，由使用端真的移除
 * - 網址只接受 http(s)、站內路徑與 blob:（剛選的檔案）；javascript: 這類網址不會變成連結
 * - 每個按鈕的名稱都帶檔名（「下載 規格書.pdf」）；刪除後焦點移到清單並報讀「已刪除 …」
 */
import { computed, nextTick, ref, useId } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptImageViewer from './ChptImageViewer.vue'
import ChptRelativeTime from './ChptRelativeTime.vue'
import { useLocale } from '../shared/config'
import { formatBytes } from '../shared/commentThread'
import { FILE_KIND_ICON, fileKind, isSafeFileUrl, type FileKind } from '../shared/fileType'
import type { TimeInput } from '../shared/relativeTime'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useRowKeys } from '../shared/useRowKeys'
import { useRowWindow } from '../shared/useRowWindow'

export interface FileListItem {
  /** 識別值（預設用 name） */
  key?: string | number
  name: string
  /** 位元組 */
  size?: number
  /** MIME（副檔名判斷不出來時才用） */
  type?: string
  /** 檔案網址：下載、預覽 */
  url?: string
  /** 縮圖網址（圖片沒給時用 url） */
  thumbnail?: string
  uploadedBy?: string
  uploadedAt?: TimeInput
}

defineOptions({ name: 'ChptFileList' })

const props = withDefaults(
  defineProps<{
    items?: FileListItem[]
    layout?: 'list' | 'grid'
    /** 顯示預覽（圖片、PDF） */
    previewable?: boolean
    /** 顯示下載（有 url 時） */
    downloadable?: boolean
    /** 顯示刪除 */
    removable?: boolean
    /** 刪除前先確認 */
    confirmRemove?: boolean
    /** 清單名稱；預設「附件」 */
    label?: string
    /** 沒有檔案時的文字 */
    emptyText?: string
  }>(),
  { items: () => [], layout: 'list', previewable: true, downloadable: true, removable: false, confirmRemove: true, label: '', emptyText: '' },
)

const emit = defineEmits<{
  /** 刪除（確認後）；由使用端從 items 移除 */
  (e: 'remove', item: FileListItem, index: number): void
  (e: 'preview', item: FileListItem, index: number): void
  (e: 'download', item: FileListItem, index: number): void
}>()

const i18n = useLocale()
const t = computed(() => i18n.value.fileList)
useKeepFocus()
const uid = useId()

interface Entry {
  key: number
  item: FileListItem
  kind: FileKind
  size: string
  thumb: string | undefined
  href: string | undefined
  previewImage: string | undefined
  previewLink: string | undefined
}

const keys = useRowKeys(() => props.items, (item) => item.key ?? item.name)
const entries = computed<Entry[]>(() =>
  props.items.map((item, i) => {
    const kind = fileKind(item.name, item.type)
    const href = isSafeFileUrl(item.url) ? item.url : undefined
    const thumbSrc = item.thumbnail ?? (kind === 'image' ? item.url : undefined)
    const thumb = isSafeFileUrl(thumbSrc, 'image') ? thumbSrc : undefined
    return {
      key: keys.value[i],
      item,
      kind,
      size: typeof item.size === 'number' ? formatBytes(item.size) : '',
      thumb,
      href,
      previewImage: kind === 'image' ? (href ?? thumb) : undefined,
      previewLink: kind === 'pdf' ? href : undefined,
    }
  }),
)

// ---- 預覽圖片 ----
const viewerOpen = ref(false)
const viewerIndex = ref(0)
const imageEntries = computed(() => entries.value.filter((e) => e.previewImage))
const previewImages = computed(() => imageEntries.value.map((e) => ({ src: e.previewImage!, alt: e.item.name })))
function openPreview(entry: Entry, index: number): void {
  viewerIndex.value = Math.max(0, imageEntries.value.indexOf(entry))
  viewerOpen.value = true
  emit('preview', entry.item, index)
}

// ---- 刪除 ----
const confirming = ref<number | null>(null)
const removeButtons = new Map<number, HTMLElement>()
function setRemoveButton(key: number, el: unknown): void {
  if (el instanceof HTMLElement) removeButtons.set(key, el)
  else removeButtons.delete(key)
}
const listEl = ref<HTMLElement | null>(null)
/** 剛刪掉的是第幾個：焦點要移到它旁邊的 */
const removedAt = ref(-1)
const shown = useRowWindow({
  rows: () => entries.value,
  keyOf: (entry) => entry.key,
  box: () => listEl.value,
  estimate: () => (props.layout === 'grid' ? 210 : 58),
  keep: () => [entries.value.findIndex((entry) => entry.key === confirming.value), removedAt.value, removedAt.value - 1],
})
const announce = ref('')

function askRemove(entry: Entry, index: number): void {
  if (!props.confirmRemove) {
    doRemove(entry, index)
    return
  }
  confirming.value = entry.key
  void nextTick(() => listEl.value?.querySelector<HTMLElement>('[data-file-confirm-yes]')?.focus())
}
function cancelRemove(key: number): void {
  confirming.value = null
  void nextTick(() => removeButtons.get(key)?.focus())
}
function doRemove(entry: Entry, index: number): void {
  confirming.value = null
  removedAt.value = index
  emit('remove', entry.item, index)
  const name = entry.item.name
  announce.value = ''
  void nextTick(() => {
    announce.value = t.value.removed(name)
    removedAt.value = -1
    // 使用端移除了那一列，焦點會不見：移到接著的那個檔案，刪的是最後一個就往前一個
    const active = document.activeElement
    if (active && active !== document.body && active.isConnected) return
    const next = entries.value[index] ?? entries.value[index - 1]
    if (next) removeButtons.get(next.key)?.focus()
  })
}

const BTN_ICON =
  'inline-flex size-8 items-center justify-center rounded-md text-content-secondary hover:bg-surface-tertiary hover:text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'
const BTN_TEXT = 'inline-flex h-7 items-center rounded-md px-2 text-xs font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus'

const KIND_TONE: Record<FileKind, string> = {
  image: 'bg-info-subtle text-info-on-subtle',
  pdf: 'bg-danger-subtle text-danger-on-subtle',
  sheet: 'bg-success-subtle text-success-on-subtle',
  doc: 'bg-accent-subtle text-accent-on-subtle',
  slide: 'bg-warning-subtle text-warning-on-subtle',
  archive: 'bg-surface-tertiary text-content-secondary',
  video: 'bg-surface-tertiary text-content-secondary',
  audio: 'bg-surface-tertiary text-content-secondary',
  text: 'bg-surface-tertiary text-content-secondary',
  cad: 'bg-surface-tertiary text-content-secondary',
  other: 'bg-surface-tertiary text-content-secondary',
}
</script>
