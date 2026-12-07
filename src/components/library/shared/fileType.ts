/**
 * fileType — 從檔名 / MIME 判斷檔案種類（圖示、顏色、能不能直接預覽）
 *
 * ChptFileList 用它決定圖示；也可以單獨用在上傳清單、留言附件。
 */
import { isSafeUrl } from './safeUrl'

export type FileKind = 'image' | 'pdf' | 'sheet' | 'doc' | 'slide' | 'archive' | 'video' | 'audio' | 'text' | 'cad' | 'other'

const BY_EXT: Record<string, FileKind> = {
  png: 'image', jpg: 'image', jpeg: 'image', gif: 'image', webp: 'image', bmp: 'image', svg: 'image', avif: 'image', heic: 'image', tif: 'image', tiff: 'image',
  pdf: 'pdf',
  xls: 'sheet', xlsx: 'sheet', xlsm: 'sheet', csv: 'sheet', ods: 'sheet', numbers: 'sheet',
  doc: 'doc', docx: 'doc', odt: 'doc', rtf: 'doc', pages: 'doc',
  ppt: 'slide', pptx: 'slide', odp: 'slide', key: 'slide',
  zip: 'archive', rar: 'archive', '7z': 'archive', tar: 'archive', gz: 'archive', tgz: 'archive',
  mp4: 'video', mov: 'video', avi: 'video', mkv: 'video', webm: 'video',
  mp3: 'audio', wav: 'audio', m4a: 'audio', ogg: 'audio', flac: 'audio',
  txt: 'text', log: 'text', md: 'text', json: 'text', xml: 'text', yaml: 'text', yml: 'text', ini: 'text',
  dwg: 'cad', dxf: 'cad', step: 'cad', stp: 'cad', igs: 'cad', iges: 'cad', stl: 'cad',
}

/** 副檔名（小寫、不含點）；沒有時回傳空字串 */
export function fileExtension(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? ''
  const dot = base.lastIndexOf('.')
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : ''
}

/** 檔案種類：先看副檔名，沒有再看 MIME */
export function fileKind(name: string, mime = ''): FileKind {
  const byExt = BY_EXT[fileExtension(name)]
  if (byExt) return byExt
  const m = mime.toLowerCase()
  if (m.startsWith('image/')) return 'image'
  if (m === 'application/pdf') return 'pdf'
  if (m.startsWith('video/')) return 'video'
  if (m.startsWith('audio/')) return 'audio'
  if (m.startsWith('text/')) return 'text'
  if (m.includes('spreadsheet') || m.includes('excel')) return 'sheet'
  if (m.includes('presentation') || m.includes('powerpoint')) return 'slide'
  if (m.includes('wordprocessing') || m.includes('msword')) return 'doc'
  if (m.includes('zip') || m.includes('compressed')) return 'archive'
  return 'other'
}

/** Material Symbols 圖示名稱 */
export const FILE_KIND_ICON: Record<FileKind, string> = {
  image: 'image',
  pdf: 'picture_as_pdf',
  sheet: 'table_chart',
  doc: 'description',
  slide: 'slideshow',
  archive: 'folder_zip',
  video: 'movie',
  audio: 'audio_file',
  text: 'article',
  cad: 'architecture',
  other: 'draft',
}

/**
 * 檔案網址是否可以放進 href / src：isSafeUrl 允許的之外，再接受剛選的檔案產生的 blob:；
 * 縮圖（image）另外接受 data:image/（img 不會執行內容）
 */
export function isSafeFileUrl(url: string | undefined, as: 'link' | 'image' = 'link'): url is string {
  if (!url) return false
  const u = url.trim()
  if (/^blob:/i.test(u)) return true
  if (as === 'image' && /^data:image\//i.test(u) && !/^data:image\/svg/i.test(u)) return true
  return isSafeUrl(u)
}

/**
 * 檔案是否符合 accept（同 input 的 accept：副檔名 `.xlsx`、`image/*`、完整 MIME，以逗號分隔）。
 * accept 空白時一律符合。檔案對話框的 accept 只是建議、拖放完全不受限，收到檔案時要自己再檢查一次。
 */
export function matchesAccept(file: { name: string; type?: string }, accept: string | undefined): boolean {
  if (!accept) return true
  const name = file.name.toLowerCase()
  const type = (file.type || '').toLowerCase()
  return accept
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .some((rule) => {
      if (rule.startsWith('.')) return name.endsWith(rule)
      if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1))
      return type === rule
    })
}

/** 檔案大小：`512 B`、`1.5 KB`、`23 MB`（10 以下留一位小數） */
export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return ''
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB']
  let v = bytes / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`
}
