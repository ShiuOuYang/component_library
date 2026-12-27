<template>
  <div class="chpt-photo-capture flex min-w-0 flex-col gap-3 sr-only-parent" role="region" :aria-label="props.label || t.title" data-chpt-photo-capture>
    <!-- 相機畫面：黑底上的白色按鈕，兩個主題都一樣 -->
    <div
      v-if="!props.disabled && !full"
      class="relative w-full overflow-hidden rounded-lg bg-black"
      :style="{ aspectRatio: props.aspectRatio }"
      :aria-busy="state === 'starting' || undefined"
      data-photo-camera
    >
      <video v-show="state === 'live'" ref="video" class="h-full w-full object-cover" muted playsinline aria-hidden="true"></video>
      <div v-if="flash" class="chpt-photo-flash pointer-events-none absolute inset-0" aria-hidden="true"></div>

      <div v-if="state !== 'live'" class="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center text-sm text-white">
        <template v-if="state === 'starting'">
          <span class="size-6 rounded-full border-2 border-black/0 border-t-current motion-safe:animate-spin" aria-hidden="true"></span>
          <span>{{ t.starting }}</span>
        </template>
        <template v-else>
          <ChptIcon :size="32" color="current" aria-hidden="true">{{ state === 'error' ? 'no_photography' : 'photo_camera' }}</ChptIcon>
          <span v-if="state === 'error'" role="alert" data-photo-error>{{ errorText }}</span>
          <div class="flex flex-wrap items-center justify-center gap-2">
            <button
              v-if="!(state === 'error' && (errorKind === 'insecure' || errorKind === 'unsupported'))"
              type="button"
              :class="OVERLAY_BUTTON"
              data-photo-start
              @click="start"
            >
              <ChptIcon :size="18" color="current" aria-hidden="true">photo_camera</ChptIcon>{{ state === 'error' ? t.retry : t.start }}
            </button>
            <button v-if="props.fileInput" type="button" :class="OVERLAY_BUTTON" data-photo-pick @click="pickFiles">
              <ChptIcon :size="18" color="current" aria-hidden="true">photo_library</ChptIcon>{{ t.pickFile }}
            </button>
          </div>
        </template>
      </div>

      <template v-if="state === 'live'">
        <!-- 快門排第一個：用鍵盤開啟相機後焦點就在快門上，再按就拍 -->
        <div class="absolute inset-x-0 bottom-3 flex flex-row-reverse items-center justify-center gap-6">
          <span v-if="props.fileInput" class="size-11" aria-hidden="true"></span>
          <button
            type="button"
            class="chpt-photo-shutter inline-flex size-16 items-center justify-center rounded-full border-4 text-white focus:outline-none focus-visible:ring-4 focus-visible:ring-current disabled:opacity-50 aria-disabled:opacity-50"
            :aria-label="t.shutter"
            :title="t.shutter"
            v-disabled="busy"
            data-photo-shutter
            @click="capture"
          >
            <span class="chpt-photo-shutter-dot block size-11 rounded-full" aria-hidden="true"></span>
          </button>
          <button
            v-if="props.fileInput"
            type="button"
            class="inline-flex size-11 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
            :aria-label="t.pickFile"
            :title="t.pickFile"
            @click="pickFiles"
          >
            <ChptIcon :size="22" color="current" aria-hidden="true">photo_library</ChptIcon>
          </button>
        </div>
        <button
          v-if="cameras.length > 1"
          type="button"
          class="absolute right-2 top-2 inline-flex size-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
          :aria-label="t.switchCamera"
          :title="t.switchCamera"
          data-photo-switch
          @click="switchCamera"
        >
          <ChptIcon :size="22" color="current" aria-hidden="true">cameraswitch</ChptIcon>
        </button>
        <button
          type="button"
          class="absolute left-2 top-2 inline-flex size-10 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-current"
          :aria-label="t.stop"
          :title="t.stop"
          data-photo-stop
          @click="stop"
        >
          <ChptIcon :size="22" color="current" aria-hidden="true">close</ChptIcon>
        </button>
      </template>
    </div>

    <input
      v-if="props.fileInput"
      ref="fileEl"
      type="file"
      accept="image/*"
      class="hidden"
      :multiple="remaining !== 1"
      tabindex="-1"
      aria-hidden="true"
      data-photo-file
      @change="onFiles"
    />

    <div class="flex flex-wrap items-center justify-between gap-2 text-sm">
      <span class="text-content-secondary" data-photo-count>{{ countText }}</span>
      <span v-if="full" class="inline-flex items-center gap-1 text-content-secondary" data-photo-full>
        <ChptIcon :size="16" color="current" aria-hidden="true">check_circle</ChptIcon>{{ t.full(props.max) }}
      </span>
    </div>

    <p v-if="!model.length" class="text-sm text-content-tertiary" data-photo-empty>{{ t.empty }}</p>
    <ul v-else class="grid grid-cols-3 gap-2 sm:grid-cols-4" :aria-label="t.list" data-photo-list>
      <li v-for="(photo, i) in model" :key="photo.id" class="group relative overflow-hidden rounded-md border border-stroke-light bg-surface-secondary" data-photo-item>
        <button
          type="button"
          class="block aspect-square w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus"
          :aria-label="t.preview(i + 1, timeText(photo.takenAt))"
          @click="openViewer(i)"
        >
          <img :src="photo.url" :alt="t.photo(i + 1, timeText(photo.takenAt))" class="h-full w-full object-cover" />
        </button>
        <button
          v-if="!props.disabled"
          type="button"
          class="absolute right-1 top-1 inline-flex size-8 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
          :aria-label="t.remove(i + 1)"
          :title="t.remove(i + 1)"
          data-photo-remove
          @click="remove(i)"
        >
          <ChptIcon :size="18" color="current" aria-hidden="true">close</ChptIcon>
        </button>
      </li>
    </ul>

    <ChptImageViewer v-model:open="viewerOpen" v-model:index="viewerIndex" :images="viewerImages" />
    <span class="sr-only" aria-live="polite" data-photo-live>{{ message }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useTemplateRef, watch } from 'vue'
import ChptIcon from './ChptIcon.vue'
import ChptImageViewer from './ChptImageViewer.vue'
import { vDisabled } from '../shared/disabled'
import { useLocale } from '../shared/config'
import { cameraAvailability, classifyCameraError, type CameraErrorKind } from '../shared/cameraScan'
import { compressImage, photoFileName, photoStampText, releasePhotos, renderPhoto, type PhotoItem } from '../shared/photoCapture'
import { useKeepFocus } from '../shared/useKeepFocus'
import { useOwnValue } from '../shared/useOwnValue'

/**
 * ChptPhotoCapture（CHPT 主題） - 拍照存證
 *
 * 巡檢異常、不良品、出貨裝箱、設備故障「拍幾張照片附在單據上」。
 * - 相機預覽 + 快門；平板 / 手機預設用後鏡頭，有多顆鏡頭時可切換
 * - 拍下的照片先縮小、壓縮（預設最長邊 1600、JPEG 0.85，約 300 KB），`stamp` 在右下角印上拍攝時間（可加工單號）
 * - 也可以從相簿 / 檔案選（`file-input`）；沒有相機或權限被拒時仍可選檔
 * - `max` 張數上限，到上限自動關閉相機；縮圖點開放大，可刪除
 * - `v-model` 為 PhotoItem[]（blob、url、檔名、尺寸、時間），上傳時用 blob
 * - 分頁切到背景、元件卸載時關閉相機（手機的相機燈不會一直亮著）
 */

export type PhotoCaptureError = CameraErrorKind | 'decode'

interface ChptPhotoCaptureProps {
  /** 照片 */
  modelValue?: PhotoItem[]
  /** 張數上限；0 不限 */
  max?: number
  /** 開啟相機（v-model:active） */
  active?: boolean
  /** 優先用哪一顆鏡頭：environment 後鏡頭、user 前鏡頭 */
  facingMode?: 'environment' | 'user'
  /** 最長邊（px），超過才縮小；0 不縮 */
  maxSize?: number
  /** 0 ~ 1，壓縮品質 */
  quality?: number
  /** 輸出格式 */
  type?: 'image/jpeg' | 'image/webp' | 'image/png'
  /** 右下角印上拍攝時間 */
  stamp?: boolean
  /** 接在時間後面的文字（工單號、站別） */
  stampText?: string
  /** 檔名開頭 */
  namePrefix?: string
  /** 可以從相簿 / 檔案選擇 */
  fileInput?: boolean
  /** 相機畫面比例（CSS aspect-ratio） */
  aspectRatio?: string
  /** 區塊名稱（報讀用） */
  label?: string
  disabled?: boolean
}

const props = withDefaults(defineProps<ChptPhotoCaptureProps>(), {
  modelValue: () => [],
  max: 6,
  active: false,
  facingMode: 'environment',
  maxSize: 1600,
  quality: 0.85,
  type: 'image/jpeg',
  stamp: true,
  stampText: '',
  namePrefix: 'photo',
  fileInput: true,
  aspectRatio: '4 / 3',
  label: '',
  disabled: false,
})

const emit = defineEmits<{
  (e: 'update:modelValue', items: PhotoItem[]): void
  (e: 'update:active', active: boolean): void
  /** 拍下或選取了一張照片（已壓縮） */
  (e: 'capture', item: PhotoItem): void
  /** 從清單刪除一張（元件會釋放它的 blob 網址） */
  (e: 'remove', item: PhotoItem): void
  /** 相機開不起來或圖片解不開 */
  (e: 'error', kind: PhotoCaptureError): void
}>()
/** 目前的值；沒綁 v-model 時自己記著 */
const cameraOn = useOwnValue<boolean>(() => props.active, (v) => emit('update:active', v), 'active')
/** 目前的值；沒綁 v-model 時自己記著 */
const model = useOwnValue<PhotoItem[]>(() => props.modelValue, (v) => emit('update:modelValue', v))

const locale = useLocale()
useKeepFocus()
const t = computed(() => locale.value.photoCapture)

const OVERLAY_BUTTON =
  'inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-black/50 px-4 font-medium text-white ring-1 ring-current hover:bg-black/70 focus:outline-none focus-visible:ring-2'

const video = useTemplateRef<HTMLVideoElement>('video')
const fileEl = useTemplateRef<HTMLInputElement>('fileEl')
const state = ref<'idle' | 'starting' | 'live' | 'error'>('idle')
const errorKind = ref<PhotoCaptureError>('unknown')
const cameras = ref<MediaDeviceInfo[]>([])
const busy = ref(false)
const flash = ref(false)
const message = ref('')
const viewerOpen = ref(false)
const viewerIndex = ref(0)

let stream: MediaStream | null = null
let deviceId: string | null = null
let session = 0
let seq = 0
/** 這個元件產生、還在清單裡的網址；卸載時不釋放（照片交給父層了），刪除時釋放 */
const owned = new Set<string>()

const full = computed(() => props.max > 0 && model.value.length >= props.max)
const remaining = computed(() => (props.max > 0 ? Math.max(0, props.max - model.value.length) : Infinity))
const countText = computed(() => t.value.count(model.value.length, props.max))
const errorText = computed(() =>
  errorKind.value === 'decode' ? t.value.decodeFailed : locale.value.cameraScanner.errors[errorKind.value],
)
const viewerImages = computed(() => model.value.map((p, i) => ({ src: p.url, alt: t.value.photo(i + 1, timeText(p.takenAt)) })))

function timeText(date: Date): string {
  return photoStampText(date)
}

function say(text: string): void {
  message.value = ''
  void nextTick(() => (message.value = text))
}

function fail(kind: PhotoCaptureError): void {
  if (kind !== 'decode') {
    stopStream()
    state.value = 'error'
  }
  errorKind.value = kind
  if (kind === 'decode') say(t.value.decodeFailed)
  emit('error', kind)
}

async function startCamera(): Promise<void> {
  if (props.disabled || full.value) return
  const mine = ++session
  const availability = cameraAvailability()
  if (availability !== 'ok') return fail(availability)
  state.value = 'starting'
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: deviceId
        ? { deviceId: { exact: deviceId }, width: { ideal: 1920 }, height: { ideal: 1440 } }
        : { facingMode: { ideal: props.facingMode }, width: { ideal: 1920 }, height: { ideal: 1440 } },
    })
    if (mine !== session) {
      s.getTracks().forEach((tr) => tr.stop())
      return
    }
    stream = s
    deviceId = s.getVideoTracks()[0]?.getSettings?.().deviceId ?? deviceId
    state.value = 'live'
    await nextTick()
    const el = video.value
    if (el) {
      el.srcObject = s
      await el.play().catch(() => undefined)
    }
    const devices = (await navigator.mediaDevices.enumerateDevices?.()) ?? []
    cameras.value = devices.filter((d) => d.kind === 'videoinput')
  } catch (error) {
    if (mine === session) fail(classifyCameraError(error))
  }
}

function stopStream(): void {
  stream?.getTracks().forEach((tr) => tr.stop())
  stream = null
  if (video.value) video.value.srcObject = null
}

function stopCamera(): void {
  session++
  stopStream()
  if (state.value !== 'error') state.value = 'idle'
}

const running = () => state.value === 'live' || state.value === 'starting'

/** 開啟相機（同步 v-model:active） */
async function start(): Promise<void> {
  if (!cameraOn.value) cameraOn.value = true
  await startCamera()
}

/** 關閉相機 */
function stop(): void {
  stopCamera()
  state.value = 'idle'
  if (cameraOn.value) cameraOn.value = false
}

async function switchCamera(): Promise<void> {
  if (cameras.value.length < 2) return
  const i = cameras.value.findIndex((c) => c.deviceId === deviceId)
  deviceId = cameras.value[(i + 1) % cameras.value.length].deviceId
  stopStream()
  await startCamera()
}

function stampFor(date: Date): string {
  return props.stamp ? photoStampText(date, props.stampText) : ''
}

function add(result: { blob: Blob; width: number; height: number }, source: PhotoItem['source'], takenAt: Date, list: PhotoItem[]): PhotoItem {
  seq += 1
  const url = URL.createObjectURL(result.blob)
  owned.add(url)
  const item: PhotoItem = {
    id: `photo-${takenAt.getTime()}-${seq}`,
    blob: result.blob,
    url,
    name: photoFileName(takenAt, list.length + 1, props.type, props.namePrefix),
    width: result.width,
    height: result.height,
    size: result.blob.size,
    takenAt,
    source,
  }
  list.push(item)
  return item
}

function afterAdd(list: PhotoItem[], added: PhotoItem[]): void {
  if (!added.length) return
  model.value = list
  for (const item of added) emit('capture', item)
  say(t.value.captured(list.length, props.max))
  if (props.max > 0 && list.length >= props.max && running()) stop()
}

/** 拍一張（相機開著時）；回傳新照片，沒拍到時為 null */
async function capture(): Promise<PhotoItem | null> {
  const el = video.value
  if (state.value !== 'live' || !el || !el.videoWidth || busy.value || full.value || props.disabled) return null
  busy.value = true
  flash.value = true
  setTimeout(() => (flash.value = false), 120)
  try {
    const takenAt = new Date()
    const result = await renderPhoto(el, el.videoWidth, el.videoHeight, {
      maxSize: props.maxSize,
      quality: props.quality,
      type: props.type,
      stamp: stampFor(takenAt),
    })
    const list = [...model.value]
    const item = add(result, 'camera', takenAt, list)
    afterAdd(list, [item])
    return item
  } catch {
    fail('decode')
    return null
  } finally {
    busy.value = false
  }
}

function pickFiles(): void {
  if (props.disabled || full.value) return
  fileEl.value?.click()
}

async function addFiles(files: File[]): Promise<PhotoItem[]> {
  const list = [...model.value]
  const added: PhotoItem[] = []
  for (const file of files) {
    if (props.max > 0 && list.length >= props.max) break
    if (file.type && !file.type.startsWith('image/')) {
      fail('decode')
      continue
    }
    try {
      const takenAt = new Date(file.lastModified || Date.now())
      const result = await compressImage(file, { maxSize: props.maxSize, quality: props.quality, type: props.type, stamp: stampFor(takenAt) })
      added.push(add(result, 'file', takenAt, list))
    } catch {
      fail('decode')
    }
  }
  afterAdd(list, added)
  return added
}

async function onFiles(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  if (files.length) await addFiles(files)
}

function remove(index: number): void {
  const item = model.value[index]
  if (!item) return
  const list = model.value.filter((_, i) => i !== index)
  if (owned.delete(item.url)) releasePhotos([item])
  model.value = list
  emit('remove', item)
  say(t.value.removed(index + 1))
}

/** 清空所有照片（並釋放元件產生的網址） */
function clear(): void {
  const mine = model.value.filter((p) => owned.delete(p.url))
  releasePhotos(mine)
  model.value = []
}

function openViewer(index: number): void {
  viewerIndex.value = index
  viewerOpen.value = true
}

function onVisibility(): void {
  if (!cameraOn.value) return
  if (document.hidden && running()) stopCamera()
  else if (!document.hidden && state.value === 'idle') void startCamera()
}

watch(
  () => cameraOn.value,
  (on) => {
    if (on && !running()) void startCamera()
    else if (!on && running()) stopCamera()
  },
)

watch(
  () => props.disabled,
  (off) => {
    if (off && running()) stop()
  },
)

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibility)
  if (cameraOn.value) void startCamera()
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibility)
  stopCamera()
})

defineExpose({ start, stop, capture, addFiles, clear })
</script>

<style scoped>
.chpt-photo-flash {
  background: rgb(255 255 255 / 0.7); /* theme-ok 快門閃光，相機畫面上兩個主題都一樣 */
}

.chpt-photo-shutter {
  border-color: currentColor;
}

.chpt-photo-shutter-dot {
  background: currentColor;
}

.chpt-photo-shutter:active .chpt-photo-shutter-dot {
  transform: scale(0.9);
}
</style>
