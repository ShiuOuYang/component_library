import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptPhotoCapture from '@/components/library/ui/ChptPhotoCapture.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { compressImage, renderPhoto, type PhotoItem } from '@/components/library/shared/photoCapture'

/**
 * jsdom 沒有相機也沒有 canvas：壓縮函式換成假的（回傳固定大小的 blob），
 * getUserMedia 回傳有 stop 的 track；URL.createObjectURL 回傳 blob:n。
 */
vi.mock('@/components/library/shared/photoCapture', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/components/library/shared/photoCapture')>()
  return {
    ...actual,
    renderPhoto: vi.fn(async () => ({ blob: new Blob(['x'.repeat(300)], { type: 'image/jpeg' }), width: 1600, height: 1200 })),
    compressImage: vi.fn(async () => ({ blob: new Blob(['y'.repeat(200)], { type: 'image/jpeg' }), width: 1200, height: 900 })),
  }
})

let wrapper: VueWrapper | null = null
let trackStop: ReturnType<typeof vi.fn>
let getUserMedia: ReturnType<typeof vi.fn>
let revoke: ReturnType<typeof vi.fn>
let urlSeq = 0

beforeEach(() => {
  trackStop = vi.fn()
  getUserMedia = vi.fn().mockImplementation(() =>
    Promise.resolve({ getTracks: () => [{ stop: trackStop }], getVideoTracks: () => [{ getSettings: () => ({ deviceId: 'cam-back' }) }] }),
  )
  vi.stubGlobal('isSecureContext', true)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia, enumerateDevices: () => Promise.resolve([{ kind: 'videoinput', deviceId: 'cam-back' }]) },
  })
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
  Object.defineProperty(HTMLVideoElement.prototype, 'videoWidth', { configurable: true, get: () => 1920 })
  Object.defineProperty(HTMLVideoElement.prototype, 'videoHeight', { configurable: true, get: () => 1440 })
  urlSeq = 0
  revoke = vi.fn()
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => `blob:${++urlSeq}`, revokeObjectURL: revoke }))
  vi.mocked(renderPhoto).mockClear()
  vi.mocked(compressImage).mockClear()
})

afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

function mountCapture(props: Record<string, unknown> = {}) {
  const photos = ref<PhotoItem[]>((props.modelValue as PhotoItem[]) ?? [])
  const active = ref(Boolean(props.active))
  const events: Array<[string, unknown]> = []
  wrapper = mount(
    {
      render: () =>
        h(ChptPhotoCapture, {
          ...props,
          modelValue: photos.value,
          active: active.value,
          'onUpdate:modelValue': (v: PhotoItem[]) => (photos.value = v),
          'onUpdate:active': (v: boolean) => (active.value = v),
          onCapture: (item: PhotoItem) => events.push(['capture', item]),
          onRemove: (item: PhotoItem) => events.push(['remove', item]),
          onError: (kind: string) => events.push(['error', kind]),
        }),
    },
    { attachTo: document.body },
  )
  const comp = () => wrapper!.findComponent(ChptPhotoCapture)
  return { w: wrapper, photos, active, events, comp }
}

async function chooseFiles(w: VueWrapper, files: File[]) {
  const input = w.find('[data-photo-file]').element as HTMLInputElement
  Object.defineProperty(input, 'files', { configurable: true, value: files })
  await w.find('[data-photo-file]').trigger('change')
  await flushPromises()
}

const image = (name: string, lastModified = new Date(2026, 11, 10, 14, 30, 5).getTime()) =>
  new File(['img'], name, { type: 'image/png', lastModified })

describe('ChptPhotoCapture', () => {
  it('starts empty with the camera off and both start / pick buttons', () => {
    const { w } = mountCapture()
    expect(w.find('[data-chpt-photo-capture]').attributes('aria-label')).toBe('拍照')
    expect(w.find('[data-photo-empty]').text()).toBe('還沒有照片')
    expect(w.find('[data-photo-count]').text()).toBe('0 / 6 張')
    expect(w.find('[data-photo-start]').text()).toContain('開啟相機')
    expect(w.find('[data-photo-pick]').exists()).toBe(true)
    expect(getUserMedia).not.toHaveBeenCalled()
  })

  it('adds chosen files compressed with the time stamp, names them and announces', async () => {
    const { w, photos, events } = mountCapture({ stampText: 'NCR-7', namePrefix: 'ncr' })
    await chooseFiles(w, [image('a.png'), image('b.png')])
    expect(compressImage).toHaveBeenCalledTimes(2)
    expect(vi.mocked(compressImage).mock.calls[0][1]).toEqual({ maxSize: 1600, quality: 0.85, type: 'image/jpeg', stamp: '2026-12-10 14:30:05  NCR-7' })
    expect(photos.value.map((p) => [p.name, p.source, p.width, p.size, p.url])).toEqual([
      ['ncr-20261210-143005-1.jpg', 'file', 1200, 200, 'blob:1'],
      ['ncr-20261210-143005-2.jpg', 'file', 1200, 200, 'blob:2'],
    ])
    expect(events.filter((e) => e[0] === 'capture')).toHaveLength(2)
    expect(w.findAll('[data-photo-item]')).toHaveLength(2)
    expect(w.find('[data-photo-item] img').attributes('alt')).toBe('照片 1，2026-12-10 14:30:05')
    expect(w.find('[data-photo-count]').text()).toBe('2 / 6 張')
    await flushPromises()
    expect(w.find('[data-photo-live]').text()).toBe('已拍第 2 張，共可拍 6 張')
  })

  it('stops at max, hides the camera area and shows the limit', async () => {
    const { w, photos } = mountCapture({ max: 2, stamp: false })
    await chooseFiles(w, [image('a.png'), image('b.png'), image('c.png')])
    expect(photos.value).toHaveLength(2)
    expect(vi.mocked(compressImage).mock.calls[0][1]).toMatchObject({ stamp: '' })
    expect(w.find('[data-photo-camera]').exists()).toBe(false)
    expect(w.find('[data-photo-full]').text()).toContain('已達 2 張上限')
  })

  it('rejects non-image files with a decode error', async () => {
    const { w, photos, events } = mountCapture()
    await chooseFiles(w, [new File(['%PDF'], 'spec.pdf', { type: 'application/pdf' })])
    expect(photos.value).toHaveLength(0)
    expect(events).toEqual([['error', 'decode']])
    await flushPromises()
    expect(w.find('[data-photo-live]').text()).toBe('無法讀取這個圖片檔')
  })

  it('removes a photo, releases its own url and announces', async () => {
    const { w, photos, events } = mountCapture()
    await chooseFiles(w, [image('a.png'), image('b.png')])
    const first = photos.value[0]
    await w.findAll('[data-photo-remove]')[0].trigger('click')
    expect(photos.value.map((p) => p.url)).toEqual(['blob:2'])
    expect(revoke).toHaveBeenCalledWith('blob:1')
    expect(events.at(-1)).toEqual(['remove', first])
    expect(w.findAll('[data-photo-remove]')[0].attributes('aria-label')).toBe('刪除第 1 張')
    await flushPromises()
    expect(w.find('[data-photo-live]').text()).toBe('已刪除第 1 張')
  })

  it('opens the camera, takes photos with the shutter and closes at max', async () => {
    const { w, photos, active, events } = mountCapture({ max: 2 })
    await w.find('[data-photo-start]').trigger('click')
    await flushPromises()
    expect(active.value).toBe(true)
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
    })
    expect(w.find('[data-photo-shutter]').attributes('aria-label')).toBe('拍照')
    await w.find('[data-photo-shutter]').trigger('click')
    await flushPromises()
    expect(renderPhoto).toHaveBeenCalledTimes(1)
    expect(vi.mocked(renderPhoto).mock.calls[0].slice(1, 3)).toEqual([1920, 1440])
    expect(photos.value[0].source).toBe('camera')
    await w.find('[data-photo-shutter]').trigger('click')
    await flushPromises()
    expect(photos.value).toHaveLength(2)
    expect(events.filter((e) => e[0] === 'capture')).toHaveLength(2)
    expect(trackStop).toHaveBeenCalled()
    expect(active.value).toBe(false)
    expect(w.find('[data-photo-camera]').exists()).toBe(false)
  })

  it('shows camera errors with retry, and no retry when insecure', async () => {
    getUserMedia.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'NotAllowedError' }))
    const { w, events, comp } = mountCapture({ active: true })
    await flushPromises()
    expect(events).toEqual([['error', 'denied']])
    expect(w.find('[data-photo-error]').text()).toContain('沒有相機權限')
    expect(w.find('[data-photo-start]').text()).toContain('重試')
    expect(w.find('[data-photo-pick]').exists()).toBe(true)

    vi.stubGlobal('isSecureContext', false)
    await (comp().vm as unknown as { start: () => Promise<void> }).start()
    await flushPromises()
    expect(events.at(-1)).toEqual(['error', 'insecure'])
    expect(w.find('[data-photo-start]').exists()).toBe(false)
  })

  it('follows the locale and hides editing when disabled', async () => {
    wrapper = mount(
      { render: () => h(ChptConfigProvider, { locale: enUS }, () => h(ChptPhotoCapture, { max: 0 })) },
      { attachTo: document.body },
    )
    expect(wrapper.find('[data-photo-count]').text()).toBe('0 photos')
    expect(wrapper.find('[data-photo-empty]').text()).toBe('No photos yet')
    expect(wrapper.find('[data-photo-pick]').text()).toContain('Choose from library')
    wrapper.unmount()

    const photo: PhotoItem = {
      id: 'p1', blob: new Blob(['a']), url: 'blob:x', name: 'p.jpg', width: 10, height: 10, size: 1, takenAt: new Date(2026, 0, 2, 3, 4, 5), source: 'file',
    }
    const { w } = mountCapture({ disabled: true, modelValue: [photo] })
    expect(w.find('[data-photo-camera]').exists()).toBe(false)
    expect(w.find('[data-photo-remove]').exists()).toBe(false)
    expect(w.findAll('[data-photo-item]')).toHaveLength(1)
  })
})
