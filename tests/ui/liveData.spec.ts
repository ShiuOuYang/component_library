import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { renewed } from '../shared/renew'
import { useTwinClock } from '../shared/twin'
import { LIVE } from './liveSamples'
import { SAMPLES } from './ownValueSamples'

/**
 * 畫面定時重新載入，內容一樣、只是重新產生的時候：打到一半的字、展開的、選到的、焦點都要在，也不能重做元素、多送事件
 * （docs/DESIGN_SYSTEM.md「資料更新時」）。清單、表格這些會自己換內容的，換了內容以後的樣子在各自的測試裡看。
 */
const FILES = import.meta.glob(['../../src/components/library/{ui,excel,viewer}/*.vue', '../../src/components/library/charts/Chpt*.vue'], { eager: true, import: 'default' }) as Record<string, Component>
const COMPONENTS = Object.fromEntries(Object.entries(FILES).map(([path, component]) => [path.split('/').pop()!.replace('.vue', ''), component]))
/** 吃陣列、但是放在這裡看不出什麼的 */
const ELSEWHERE: Record<string, string> = {
  ChptAuthorize: '要先打開',
  ChptCameraScanner: '要有相機',
  ChptCan: '只看有沒有權限',
  ChptContextMenu: '按右鍵才打開',
  ChptDatePicker: '套件是用到才載入的',
  ChptErrorBoundary: '要先出錯',
  ChptExcelExporter: '下載檔案',
  ChptExportMenu: '下載檔案',
  ChptFormItem: '要放在表單裡',
  ChptFormList: '每一列都是插槽給的',
  ChptHighlight: '只是文字',
  ChptImageCropper: '要載入圖片',
  ChptImportWizard: '要選檔案',
  ChptPhotoCapture: '要有相機',
  ChptScanInput: '陣列是按鍵設定',
  ChptSchemaForm: '直接改外面的 model',
  ChptSkeleton: '陣列是寬度',
  ChptSpace: '陣列是間距',
  GerberViewer: '要有 canvas',
}
/** 一次要畫很多的，少按幾步 */
const STEPS: Record<string, number> = { ChptExcelEditor: 3 }
const hasList = (component: Component): boolean =>
  Object.values((component as { props?: Record<string, { type?: unknown } | null> }).props ?? {}).some((prop) => [prop?.type].flat().includes(Array))

describe('資料重新載入、內容一樣', () => {
  beforeEach(() => useTwinClock())
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('吃清單的元件都有樣本', () => {
    const names = Object.keys(COMPONENTS).filter((name) => hasList(COMPONENTS[name]))
    expect(names.length).toBeGreaterThan(130)
    expect(names.filter((name) => !SAMPLES[name] && !LIVE[name] && !ELSEWHERE[name])).toEqual([])
    // 已經用不到的要拿掉
    expect(Object.keys(ELSEWHERE).filter((name) => !names.includes(name) || SAMPLES[name] || LIVE[name])).toEqual([])
    expect(Object.keys(LIVE).filter((name) => !COMPONENTS[name] || SAMPLES[name])).toEqual([])
  })

  it.each(Object.keys({ ...SAMPLES, ...LIVE }))('%s', async (name) => {
    for (const props of SAMPLES[name] ?? LIVE[name]) for (const seed of LIVE[name] ? [1, 2] : [1]) expect((await renewed(COMPONENTS[name], props, { seed, steps: STEPS[name] ?? 8 })).found).toEqual([])
  })
})
