<template>
  <Teleport :to="teleportTo" :disabled="props.contained">
    <div
      ref="anchor"
      class="pointer-events-none"
      :class="props.contained ? 'absolute inset-0 z-10' : 'fixed inset-0 z-modal'"
      :hidden="!isOver"
      v-top-layer="isOver && !props.contained"
      data-drop-overlay
    >
      <div class="flex h-full w-full items-center justify-center bg-surface-primary/80 text-content-primary p-4 backdrop-blur-sm">
        <div
          class="flex max-w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed border-accent bg-surface-primary px-8 py-6 text-center shadow-lg"
          :class="props.contained ? '' : 'sm:px-16 sm:py-12'"
        >
          <slot :count="dragCount">
            <ChptIcon :size="props.contained ? 32 : 48" color="current" class="text-accent">upload_file</ChptIcon>
            <p class="font-semibold text-content-primary" :class="props.contained ? 'text-base' : 'text-lg'">{{ titleText }}</p>
            <p v-if="hintText" class="text-sm text-content-secondary">{{ hintText }}</p>
          </slot>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import ChptIcon from './ChptIcon.vue'
import { useLocale } from '../shared/config'
import { formatFileSize } from '../shared/fileType'
import { useDropZone, type DropRejectedFile } from '../shared/useDropZone'
import { useOverlayTarget } from '../shared/overlayTarget'
import { vTopLayer } from '../shared/topLayer'

/**
 * ChptDropOverlay（CHPT 主題） - 拖放檔案覆蓋層
 *
 * 放在匯入頁、附件頁：使用者把檔案拖進「頁面任何地方」就出現覆蓋層「放開以加入檔案」，
 * 放開時依 accept / maxSize / maxFiles 檢查，送出 drop（接受的）與 reject（被拒的，附原因與訊息）。
 *
 * - 預設整頁；contained 時只蓋住父元素（父元素要 position: relative）
 * - 只理會檔案的拖曳；頁面裡的上傳框（ChptUpload）已經接住的不會重複收到
 * - 拖放只有滑鼠能用：頁面上仍要有「選擇檔案」按鈕給鍵盤與觸控使用者
 */

export interface DropOverlayRejected extends DropRejectedFile {
  /** 給人看的原因（「檔案太大，上限 10 MB」） */
  message: string
}

interface ChptDropOverlayProps {
  /** 同 input 的 accept：'.xlsx,.csv'、'image/*' */
  accept?: string
  /** 單檔上限（bytes） */
  maxSize?: number
  /** 一次最多幾個檔案 */
  maxFiles?: number
  disabled?: boolean
  /** 只蓋住父元素（父元素要 position: relative）；預設整頁 */
  contained?: boolean
  /** 覆蓋層標題；預設「放開以加入檔案」 */
  title?: string
  /** 覆蓋層說明；預設依 accept / maxSize 產生 */
  hint?: string
}

const props = withDefaults(defineProps<ChptDropOverlayProps>(), {
  accept: '',
  maxSize: undefined,
  maxFiles: undefined,
  disabled: false,
  contained: false,
  title: '',
  hint: undefined,
})

const emit = defineEmits<{
  /** 放開時接受的檔案（至少一個） */
  (e: 'drop', files: File[]): void
  /** 放開時被拒的檔案 */
  (e: 'reject', rejected: DropOverlayRejected[]): void
}>()

const i18n = useLocale()
const teleportTo = useOverlayTarget()
const anchor = useTemplateRef<HTMLElement>('anchor')
/** contained：父元素；整頁：null（document） */
const target = ref<HTMLElement | null>(null)
onMounted(() => {
  if (props.contained) target.value = anchor.value?.parentElement ?? null
})

function rejectMessage(r: DropRejectedFile): string {
  const u = i18n.value.upload
  if (r.reason === 'type') return u.invalidType(props.accept)
  if (r.reason === 'size') return u.tooLarge(formatFileSize(props.maxSize ?? 0))
  return u.tooMany(props.maxFiles ?? 0)
}

const { isOver, dragCount } = useDropZone(
  () => (props.contained ? target.value : null),
  {
    accept: () => props.accept || undefined,
    maxSize: () => props.maxSize,
    maxFiles: () => props.maxFiles,
    // contained 還沒找到父元素前先不要接（避免掛到整頁）
    disabled: () => props.disabled || (props.contained && !target.value),
    onDrop: (accepted, rejected) => {
      if (accepted.length) emit('drop', accepted)
      if (rejected.length) emit('reject', rejected.map((r) => ({ ...r, message: rejectMessage(r) })))
    },
  },
)

const titleText = computed(() => props.title || (dragCount.value > 1 ? i18n.value.dropOverlay.titleCount(dragCount.value) : i18n.value.dropOverlay.title))
const hintText = computed(() => {
  if (props.hint !== undefined) return props.hint
  const u = i18n.value.upload
  const parts: string[] = []
  if (props.accept) parts.push(u.accept(props.accept.split(',').map((s) => s.trim()).join(u.listSeparator)))
  if (props.maxSize) parts.push(u.maxSize(formatFileSize(props.maxSize)))
  if (props.maxFiles) parts.push(u.maxCount(props.maxFiles))
  return parts.join(u.hintSeparator)
})

defineExpose({ isOver })
</script>
