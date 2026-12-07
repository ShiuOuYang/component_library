import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { filterDroppedFiles, hasDraggedFiles, useDropZone } from '@/components/library/shared/useDropZone'
import { formatFileSize, matchesAccept } from '@/components/library/shared/fileType'
import ChptDropOverlay from '@/components/library/ui/ChptDropOverlay.vue'

/** jsdom 沒有 DataTransfer：做一個夠用的假物件 */
function dragEvent(type: string, files: File[] = [], kinds: string[] = ['Files']): DragEvent {
  const e = new Event(type, { bubbles: true, cancelable: true }) as DragEvent
  Object.defineProperty(e, 'dataTransfer', {
    value: { types: kinds, files, items: { length: files.length || 1 }, dropEffect: 'none' },
  })
  return e
}
const file = (name: string, size = 10, type = '') => {
  const f = new File(['x'], name, { type })
  Object.defineProperty(f, 'size', { value: size })
  return f
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('fileType helpers', () => {
  it('matchesAccept：副檔名、MIME 萬用、完整 MIME；空白一律符合', () => {
    expect(matchesAccept({ name: 'a.XLSX' }, '.xlsx,.csv')).toBe(true)
    expect(matchesAccept({ name: 'a.png', type: 'image/png' }, 'image/*')).toBe(true)
    expect(matchesAccept({ name: 'a.pdf', type: 'application/pdf' }, 'application/pdf')).toBe(true)
    expect(matchesAccept({ name: 'a.exe' }, '.xlsx, image/*')).toBe(false)
    expect(matchesAccept({ name: 'a.exe' }, '')).toBe(true)
  })
  it('formatFileSize', () => {
    expect(formatFileSize(512)).toBe('512 B')
    expect(formatFileSize(1536)).toBe('1.5 KB')
    expect(formatFileSize(10 * 1024 * 1024)).toBe('10 MB')
    expect(formatFileSize(-1)).toBe('')
  })
})

describe('filterDroppedFiles / hasDraggedFiles', () => {
  it('依類型、大小、數量分開，附原因', () => {
    const { accepted, rejected } = filterDroppedFiles(
      [file('a.csv'), file('b.exe'), file('c.csv', 5000), file('d.csv'), file('e.csv')],
      { accept: '.csv', maxSize: 1000, maxFiles: 2 },
    )
    expect(accepted.map((f) => f.name)).toEqual(['a.csv', 'd.csv'])
    expect(rejected.map((r) => [r.file.name, r.reason])).toEqual([
      ['b.exe', 'type'],
      ['c.csv', 'size'],
      ['e.csv', 'count'],
    ])
  })
  it('只有拖檔案才算', () => {
    expect(hasDraggedFiles(dragEvent('dragenter'))).toBe(true)
    expect(hasDraggedFiles(dragEvent('dragenter', [], ['text/plain']))).toBe(false)
  })
})

describe('useDropZone', () => {
  it('整頁：經過子元素時不會閃爍，離開最外層才結束；放開時分出接受 / 拒絕', () => {
    const child = document.createElement('div')
    document.body.appendChild(child)
    const onDrop = vi.fn()
    const scope = effectScope()
    const dz = scope.run(() => useDropZone(undefined, { accept: '.csv', onDrop }))!
    document.body.dispatchEvent(dragEvent('dragenter', [file('a.csv')]))
    child.dispatchEvent(dragEvent('dragenter'))
    expect(dz.isOver.value).toBe(true)
    child.dispatchEvent(dragEvent('dragleave'))
    expect(dz.isOver.value).toBe(true)
    const over = dragEvent('dragover')
    child.dispatchEvent(over)
    expect(over.defaultPrevented).toBe(true)
    const drop = dragEvent('drop', [file('a.csv'), file('b.png')])
    child.dispatchEvent(drop)
    expect(drop.defaultPrevented).toBe(true)
    expect(dz.isOver.value).toBe(false)
    expect(dz.files.value.map((f) => f.name)).toEqual(['a.csv'])
    expect(dz.rejected.value[0].reason).toBe('type')
    expect(onDrop).toHaveBeenCalledTimes(1)
    scope.stop()
  })

  it('不是檔案的拖曳（排序清單、選取文字）不理會', () => {
    const scope = effectScope()
    const dz = scope.run(() => useDropZone())!
    const e = dragEvent('dragenter', [], ['text/plain'])
    document.body.dispatchEvent(e)
    expect(dz.isOver.value).toBe(false)
    expect(e.defaultPrevented).toBe(false)
    scope.stop()
  })

  it('裡面的上傳框已經接住（preventDefault）時不重複處理', () => {
    const inner = document.createElement('div')
    inner.addEventListener('drop', (e) => e.preventDefault())
    document.body.appendChild(inner)
    const onDrop = vi.fn()
    const scope = effectScope()
    scope.run(() => useDropZone(undefined, { onDrop }))
    inner.dispatchEvent(dragEvent('drop', [file('a.csv')]))
    expect(onDrop).not.toHaveBeenCalled()
    scope.stop()
  })

  it('指定元素：只有拖進那個元素才算；dragend 時結束', async () => {
    const box = document.createElement('div')
    const other = document.createElement('div')
    document.body.append(box, other)
    const target = ref<HTMLElement | null>(box)
    const scope = effectScope()
    const dz = scope.run(() => useDropZone(target))!
    other.dispatchEvent(dragEvent('dragenter'))
    expect(dz.isOver.value).toBe(false)
    box.dispatchEvent(dragEvent('dragenter'))
    expect(dz.isOver.value).toBe(true)
    window.dispatchEvent(new Event('dragend'))
    expect(dz.isOver.value).toBe(false)
    // 換 target：舊的不再理會
    target.value = other
    await nextTick()
    box.dispatchEvent(dragEvent('dragenter'))
    expect(dz.isOver.value).toBe(false)
    other.dispatchEvent(dragEvent('dragenter'))
    expect(dz.isOver.value).toBe(true)
    scope.stop()
  })

  it('disabled：不顯示、放開不接收（但仍阻止瀏覽器打開檔案）', () => {
    const onDrop = vi.fn()
    const scope = effectScope()
    const dz = scope.run(() => useDropZone(undefined, { disabled: true, onDrop }))!
    document.body.dispatchEvent(dragEvent('dragenter'))
    expect(dz.isOver.value).toBe(false)
    const drop = dragEvent('drop', [file('a.csv')])
    document.body.dispatchEvent(drop)
    expect(drop.defaultPrevented).toBe(true)
    expect(onDrop).not.toHaveBeenCalled()
    scope.stop()
  })

  it('scope 結束後移除監聽', () => {
    const onDrop = vi.fn()
    const scope = effectScope()
    scope.run(() => useDropZone(undefined, { onDrop }))
    scope.stop()
    document.body.dispatchEvent(dragEvent('drop', [file('a.csv')]))
    expect(onDrop).not.toHaveBeenCalled()
  })
})

describe('ChptDropOverlay', () => {
  it('整頁：拖進來時顯示（多個檔案顯示數量）、說明依 accept / maxSize；放開送出 drop 與 reject', async () => {
    const w = mount(ChptDropOverlay, { props: { accept: '.csv', maxSize: 1024 }, attachTo: document.body })
    const overlay = document.querySelector('[data-drop-overlay]') as HTMLElement
    expect(overlay.hidden).toBe(true)
    document.body.dispatchEvent(dragEvent('dragenter', [file('a.csv'), file('b.csv')]))
    await nextTick()
    expect(overlay.hidden).toBe(false)
    expect(overlay.textContent).toContain('放開以加入 2 個檔案')
    expect(overlay.textContent).toContain('.csv')
    expect(overlay.textContent).toContain('1.0 KB')
    document.body.dispatchEvent(dragEvent('drop', [file('a.csv'), file('big.csv', 5000), file('c.png')]))
    await nextTick()
    expect(overlay.hidden).toBe(true)
    expect((w.emitted('drop')![0][0] as File[]).map((f) => f.name)).toEqual(['a.csv'])
    const rej = w.emitted('reject')![0][0] as { file: File; reason: string; message: string }[]
    expect(rej.map((r) => r.reason)).toEqual(['size', 'type'])
    expect(rej[0].message).toContain('1.0 KB')
    w.unmount()
  })

  it('contained：只理會父元素', async () => {
    const host = mount(
      { components: { ChptDropOverlay }, template: '<div><section class="relative" data-host><ChptDropOverlay contained /></section><aside data-outside /></div>' },
      { attachTo: document.body },
    )
    await nextTick()
    const section = host.find('[data-host]').element
    const overlay = section.querySelector('[data-drop-overlay]') as HTMLElement
    host.find('[data-outside]').element.dispatchEvent(dragEvent('dragenter'))
    await nextTick()
    expect(overlay.hidden).toBe(true)
    section.dispatchEvent(dragEvent('dragenter'))
    await nextTick()
    expect(overlay.hidden).toBe(false)
    expect(overlay.textContent).toContain('放開以加入檔案')
    host.unmount()
  })
})
