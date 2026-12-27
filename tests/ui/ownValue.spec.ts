import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import * as library from '@/components/library'
import { modelsOf, twin, useTwinClock } from '../shared/twin'
import { SAMPLES } from './ownValueSamples'

/**
 * 沒寫 v-model 也能用：只接 @change 的時候，按下去畫面、送出的事件要跟有綁的一樣（shared/useOwnValue.ts）。
 * 新的元件會自動要求加進 ownValueSamples.ts
 */
const LIBRARY = library as unknown as Record<string, Component>
/** 用樣本按不動的，在各自的測試裡看 */
const ELSEWHERE: Record<string, string> = {
  ChptActiveFilters: '條件都是外面給的',
  ChptAppShell: '收合鈕在各頁自己放的表頭裡',
  ChptAuthorize: '要先打開',
  ChptCameraScanner: '要有相機',
  ChptCommandPalette: '要先打開',
  ChptDarkModeToggle: '深淺色是整頁共用的',
  ChptDatePicker: '套件是用到才載入的',
  ChptDrawer: '要先打開',
  ChptExtinguisherCheck: '滅火器都是外面給的',
  ChptFloorLife: '料捲都是外面給的',
  ChptImageCropper: '要載入圖片',
  ChptImageViewer: '要先打開',
  ChptKioskMode: '要先打開',
  ChptModal: '要先打開',
  ChptPhotoCapture: '要有相機',
  ChptPopover: '要放自己的按鈕',
  ChptShortcutHelp: '要先打開',
  ChptSignaturePad: '要有 canvas',
  ChptSortableList: '項目都是外面給的',
  ChptTour: '要先打開',
  ChptUpload: '要選檔案',
  ChptVerdict: '結果是外面給的',
}
/** 按了反應比較少、或一次要畫很多的，換一組步驟 */
const PLAN: Record<string, { seed?: number; steps?: number }> = { ChptExcelEditor: { steps: 4 }, ChptSplitter: { seed: 2 } }

describe('沒寫 v-model 也能用', () => {
  beforeEach(() => useTwinClock())
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('可以綁、也可以不綁的元件都有樣本', () => {
    const names = Object.keys(LIBRARY).filter((name) => /^Chpt[A-Z]/.test(name) && typeof LIBRARY[name] === 'object' && modelsOf(LIBRARY[name]).length)
    expect(names.length).toBeGreaterThan(130)
    expect(names.filter((name) => !SAMPLES[name] && !ELSEWHERE[name])).toEqual([])
    // 已經用不到的要拿掉
    expect([...Object.keys(SAMPLES), ...Object.keys(ELSEWHERE)].filter((name) => !names.includes(name))).toEqual([])
  })

  it.each(Object.keys(SAMPLES))('%s', async (name) => {
    let most = 0
    for (const props of SAMPLES[name]) {
      const { changes, difference } = await twin(LIBRARY[name], props, PLAN[name])
      expect(difference).toBeNull()
      most = Math.max(most, changes)
    }
    // 真的有按到東西
    expect(most).toBeGreaterThan(2)
  })
})
