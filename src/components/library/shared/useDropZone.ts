import { getCurrentScope, onScopeDispose, ref, shallowRef, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { matchesAccept } from './fileType'

/**
 * useDropZone — 把檔案拖進頁面（或某個區塊）
 *
 * 匯入頁、附件、工單照片：使用者常常直接從檔案總管把檔案拖到「頁面上任何地方」，
 * 沒拖到上傳框就會變成瀏覽器打開那個檔案、離開目前頁面。
 *
 * - target 不給時是整個頁面；給元素時只有拖進那個元素才算
 * - 只理會「檔案」的拖曳（拖文字、拖清單項目排序不會觸發）
 * - dragenter / dragleave 經過子元素時會成對觸發：用計數判斷是不是真的離開
 * - 放開時依 accept / maxSize / maxFiles 分成接受與拒絕（附原因）
 * - 整頁模式時，拖到頁面上沒有接住的地方放開，也不會讓瀏覽器打開檔案
 * - 放在裡面的上傳框已經處理（drop 事件已 preventDefault）時不會重複接收
 */

export type DropRejectReason = 'type' | 'size' | 'count'

export interface DropRejectedFile {
  file: File
  reason: DropRejectReason
}

export interface UseDropZoneOptions {
  /** 同 input 的 accept：'.xlsx,.csv'、'image/*' */
  accept?: MaybeRefOrGetter<string | undefined>
  /** 單檔上限（bytes） */
  maxSize?: MaybeRefOrGetter<number | undefined>
  /** 一次最多幾個檔案；超過的拒絕（reason: 'count'）。預設不限 */
  maxFiles?: MaybeRefOrGetter<number | undefined>
  disabled?: MaybeRefOrGetter<boolean | undefined>
  /** 放開時呼叫（accepted 可能是空陣列：全部被拒） */
  onDrop?: (accepted: File[], rejected: DropRejectedFile[], event: DragEvent) => void
}

export interface UseDropZoneReturn {
  /** 正拖著檔案經過 target */
  isOver: Readonly<Ref<boolean>>
  /** 拖曳中的檔案數（瀏覽器在放開前只給數量，不給檔名） */
  dragCount: Readonly<Ref<number>>
  /** 最近一次放開時接受的檔案 */
  files: Readonly<Ref<File[]>>
  /** 最近一次放開時拒絕的檔案 */
  rejected: Readonly<Ref<DropRejectedFile[]>>
}

/** 拖曳的內容包含檔案（不是文字、連結或頁面內的拖曳） */
export function hasDraggedFiles(event: DragEvent): boolean {
  const types = event.dataTransfer?.types
  if (!types) return false
  for (let i = 0; i < types.length; i++) if (types[i] === 'Files') return true
  return false
}

/** 依條件把檔案分成接受 / 拒絕 */
export function filterDroppedFiles(
  files: readonly File[],
  rules: { accept?: string; maxSize?: number; maxFiles?: number } = {},
): { accepted: File[]; rejected: DropRejectedFile[] } {
  const accepted: File[] = []
  const rejected: DropRejectedFile[] = []
  for (const file of files) {
    if (!matchesAccept(file, rules.accept)) rejected.push({ file, reason: 'type' })
    else if (rules.maxSize !== undefined && file.size > rules.maxSize) rejected.push({ file, reason: 'size' })
    else if (rules.maxFiles !== undefined && accepted.length >= rules.maxFiles) rejected.push({ file, reason: 'count' })
    else accepted.push(file)
  }
  return { accepted, rejected }
}

/**
 * @param target 接收拖放的元素；不給或為 null 時是整個頁面
 */
export function useDropZone(
  target?: MaybeRefOrGetter<HTMLElement | null | undefined>,
  options: UseDropZoneOptions = {},
): UseDropZoneReturn {
  const isOver = ref(false)
  const dragCount = ref(0)
  const files = shallowRef<File[]>([])
  const rejected = shallowRef<DropRejectedFile[]>([])
  let depth = 0

  const disabled = (): boolean => Boolean(toValue(options.disabled))

  function leaveAll(): void {
    depth = 0
    isOver.value = false
    dragCount.value = 0
  }

  function onEnter(e: DragEvent): void {
    if (!hasDraggedFiles(e)) return
    e.preventDefault()
    depth++
    if (disabled()) return
    isOver.value = true
    dragCount.value = e.dataTransfer?.items?.length ?? 0
  }
  function onOver(e: DragEvent): void {
    if (!hasDraggedFiles(e)) return
    // 一定要 preventDefault 才能放開（不然瀏覽器會自己打開檔案）
    e.preventDefault()
    if (e.dataTransfer) e.dataTransfer.dropEffect = disabled() ? 'none' : 'copy'
  }
  function onLeave(e: DragEvent): void {
    if (!hasDraggedFiles(e)) return
    depth = Math.max(0, depth - 1)
    if (depth === 0) leaveAll()
  }
  function onDrop(e: DragEvent): void {
    if (!hasDraggedFiles(e)) return
    // 裡面的上傳框（ChptUpload…）已經接住了：不要重複處理
    if (e.defaultPrevented) {
      leaveAll()
      return
    }
    e.preventDefault()
    leaveAll()
    if (disabled()) return
    const list = Array.from(e.dataTransfer?.files ?? [])
    const result = filterDroppedFiles(list, {
      accept: toValue(options.accept),
      maxSize: toValue(options.maxSize),
      maxFiles: toValue(options.maxFiles),
    })
    files.value = result.accepted
    rejected.value = result.rejected
    options.onDrop?.(result.accepted, result.rejected, e)
  }

  /** 拖曳在別處結束（按 Esc、拖出視窗外放開）時，dragleave 不一定會來 */
  const onWindowEnd = (): void => leaveAll()
  /** 元素模式：放在元素外面時不要讓瀏覽器打開檔案（只在有檔案時攔） */
  const guardOutside = (e: DragEvent): void => {
    if (hasDraggedFiles(e)) e.preventDefault()
  }

  let current: EventTarget | null = null
  function bind(el: EventTarget | null): void {
    if (current) {
      current.removeEventListener('dragenter', onEnter as EventListener)
      current.removeEventListener('dragover', onOver as EventListener)
      current.removeEventListener('dragleave', onLeave as EventListener)
      current.removeEventListener('drop', onDrop as EventListener)
    }
    current = el
    leaveAll()
    if (el) {
      el.addEventListener('dragenter', onEnter as EventListener)
      el.addEventListener('dragover', onOver as EventListener)
      el.addEventListener('dragleave', onLeave as EventListener)
      el.addEventListener('drop', onDrop as EventListener)
    }
  }

  if (typeof window !== 'undefined') {
    watch(
      () => toValue(target) ?? null,
      (el) => bind(el ?? document),
      { immediate: true },
    )
    watch(disabled, (d) => {
      if (d) isOver.value = false
    })
    window.addEventListener('dragend', onWindowEnd)
    window.addEventListener('drop', onWindowEnd, true)
    window.addEventListener('dragover', guardOutside)
    window.addEventListener('drop', guardOutside)
  }

  if (getCurrentScope()) {
    onScopeDispose(() => {
      bind(null)
      if (typeof window !== 'undefined') {
        window.removeEventListener('dragend', onWindowEnd)
        window.removeEventListener('drop', onWindowEnd, true)
        window.removeEventListener('dragover', guardOutside)
        window.removeEventListener('drop', guardOutside)
      }
    })
  }

  return { isOver, dragCount, files, rejected }
}
