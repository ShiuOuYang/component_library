import { expect, it } from 'vitest'
import { createLayerToggles } from '@/components/library/viewer/shared/layerToggles'

it('按過的留著；外面自己改了 visible 就照外面的', () => {
  const layers = createLayerToggles()
  expect(layers.shown('copper', true)).toBe(true)
  layers.choose('copper', false)
  // 重建圖層：外面給的沒變
  expect(layers.shown('copper', true)).toBe(false)
  expect(layers.shown('mask', false)).toBe(false)
  layers.choose('mask', true)
  expect(layers.shown('mask', false)).toBe(true)
  // 外面改成不顯示、又改回來
  expect(layers.shown('mask', true)).toBe(true)
  expect(layers.shown('mask', false)).toBe(false)
  layers.choose('copper', false)
  layers.reset()
  expect(layers.shown('copper', true)).toBe(true)
})
