import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { renewed } from '../shared/renew'
import { useTwinClock } from '../shared/twin'
import { EXAMPLES } from './liveSamples'

/** 跟 tests/ui/liveData.spec.ts 一樣：畫面定時重新載入、內容一樣的時候，什麼都不能變 */
const FILES = import.meta.glob('../../src/examples/*.vue', { eager: true, import: 'default' }) as Record<string, Component>
const COMPONENTS = Object.fromEntries(Object.entries(FILES).map(([path, component]) => [path.split('/').pop()!.replace('.vue', ''), component]))

describe('資料重新載入、內容一樣', () => {
  beforeEach(() => useTwinClock())
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    document.body.innerHTML = ''
  })

  it('每個範例元件都有樣本', () => {
    expect(Object.keys(COMPONENTS).filter((name) => !EXAMPLES[name])).toEqual([])
    expect(Object.keys(EXAMPLES).filter((name) => !COMPONENTS[name])).toEqual([])
  })

  it.each(Object.keys(EXAMPLES))('%s', async (name) => {
    for (const props of EXAMPLES[name]) for (const seed of [1, 2]) expect((await renewed(COMPONENTS[name], props, { seed, steps: 8 })).found).toEqual([])
  })
})
