/**
 * photoCapture - 拍照存證（ChptPhotoCapture）用的工具：尺寸計算、壓縮、時間浮水印、檔名
 *
 * 手機相機一張動輒 4000 x 3000、5 MB 以上；存證照片縮到最長邊 1600、JPEG 0.85 大約 300 KB，
 * 上傳快、存放也省，細節仍看得清楚。
 */

export interface PhotoItem {
  /** 唯一識別 */
  id: string
  /** 壓縮後的圖片 */
  blob: Blob
  /** blob 的網址（URL.createObjectURL），用來顯示；不用時呼叫 releasePhotos 釋放 */
  url: string
  /** 檔名，例如 photo-20261210-143005-1.jpg */
  name: string
  width: number
  height: number
  /** 位元組 */
  size: number
  /** 拍攝（選取）時間 */
  takenAt: Date
  /** camera 由相機拍攝、file 由檔案選取 */
  source: 'camera' | 'file'
}

export interface CompressOptions {
  /** 最長邊（px），超過才縮小；0 不縮 */
  maxSize?: number
  /** 0 ~ 1，JPEG / WebP 的品質 */
  quality?: number
  /** 輸出格式 */
  type?: 'image/jpeg' | 'image/webp' | 'image/png'
  /** 右下角浮水印文字（時間、工單號）；空字串不加 */
  stamp?: string
}

/** 等比例縮到最長邊不超過 maxSize（不放大）；maxSize <= 0 時原尺寸 */
export function fitWithin(width: number, height: number, maxSize: number): { width: number; height: number } {
  const w = Math.max(1, Math.round(width))
  const h = Math.max(1, Math.round(height))
  if (!(maxSize > 0)) return { width: w, height: h }
  const scale = Math.min(1, maxSize / Math.max(w, h))
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) }
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** 浮水印文字：2026-12-10 14:30:05（extra 接在後面，例如工單號） */
export function photoStampText(date: Date, extra = ''): string {
  const d = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  const tail = extra.trim()
  return tail ? `${d}  ${tail}` : d
}

const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/png': 'png' }

/** 檔名：prefix-20261210-143005-1.jpg */
export function photoFileName(date: Date, index: number, type: string = 'image/jpeg', prefix = 'photo'): string {
  const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
  return `${prefix}-${stamp}-${index}.${EXT[type] ?? 'jpg'}`
}

/** 在畫布右下角畫浮水印（半透明黑底白字，字級依畫面寬度） */
export function drawStamp(ctx: CanvasRenderingContext2D, width: number, height: number, text: string): void {
  if (!text) return
  const size = Math.max(12, Math.round(Math.min(width, height) / 28))
  const padX = Math.round(size * 0.5)
  const padY = Math.round(size * 0.3)
  ctx.save()
  ctx.font = `600 ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`
  ctx.textBaseline = 'bottom'
  const textWidth = ctx.measureText(text).width
  const boxW = Math.min(width, textWidth + padX * 2)
  const boxH = size + padY * 2
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)'
  ctx.fillRect(width - boxW, height - boxH, boxW, boxH)
  ctx.fillStyle = '#ffffff'
  ctx.fillText(text, width - boxW + padX, height - padY, width - padX * 2)
  ctx.restore()
}

/** canvas.toBlob 的 Promise 版本 */
export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/jpeg', quality = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('toBlob failed'))), type, quality)
  })
}

/** 把影像來源（video 影格、ImageBitmap、img）縮放、加浮水印後輸出成圖片 */
export async function renderPhoto(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  options: CompressOptions = {},
): Promise<{ blob: Blob; width: number; height: number }> {
  const { width, height } = fitWithin(sourceWidth, sourceHeight, options.maxSize ?? 1600)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('canvas 2d unavailable')
  const type = options.type ?? 'image/jpeg'
  if (type === 'image/jpeg') {
    // JPEG 沒有透明：PNG 的透明處會變黑，先鋪白
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
  }
  ctx.drawImage(source, 0, 0, width, height)
  drawStamp(ctx, width, height, options.stamp ?? '')
  const blob = await canvasToBlob(canvas, type, options.quality ?? 0.85)
  return { blob, width, height }
}

/** 解碼圖片檔（依 EXIF 轉正）→ 縮放、加浮水印後輸出；不是圖片或解不開時丟錯 */
export async function compressImage(file: Blob, options: CompressOptions = {}): Promise<{ blob: Blob; width: number; height: number }> {
  if (typeof createImageBitmap === 'function') {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    try {
      return await renderPhoto(bitmap, bitmap.width, bitmap.height, options)
    } finally {
      bitmap.close?.()
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return await renderPhoto(img, img.naturalWidth, img.naturalHeight, options)
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** 釋放照片的 blob 網址（照片從清單移除、或整批上傳完不再顯示時） */
export function releasePhotos(items: readonly PhotoItem[]): void {
  for (const item of items) {
    if (item.url.startsWith('blob:')) URL.revokeObjectURL(item.url)
  }
}
