import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { normalizeScan, useScanListener, type UseScanListenerOptions } from '@/components/library/shared/useScanListener'

let clock = 0
const scopes: ReturnType<typeof effectScope>[] = []
beforeEach(() => {
  clock = 1000
  vi.useFakeTimers()
  vi.spyOn(performance, 'now').mockImplementation(() => clock)
})
afterEach(() => {
  scopes.splice(0).forEach((s) => s.stop())
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

function listen(opts: Partial<UseScanListenerOptions> = {}) {
  const onScan = vi.fn()
  const scope = effectScope()
  scopes.push(scope)
  const ret = scope.run(() => useScanListener({ onScan, ...opts }))!
  return { onScan, ...ret }
}
function key(k: string, target: EventTarget = document.body, extra: KeyboardEventInit = {}) {
  const ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...extra })
  target.dispatchEvent(ev)
  return ev
}
/** 以固定間隔打字，最後送 terminator */
function type(text: string, gap: number, terminator: string | null = 'Enter', target: EventTarget = document.body) {
  for (const ch of text) {
    key(ch, target)
    clock += gap
  }
  return terminator ? key(terminator, target) : null
}

describe('normalizeScan', () => {
  it('strips prefix / suffix and checks the pattern', () => {
    expect(normalizeScan(']C1WO-1', { prefix: ']C1' })).toBe('WO-1')
    expect(normalizeScan('WO-1', { prefix: ']C1' })).toBe('WO-1')
    expect(normalizeScan('WO-1', { prefix: ']C1', requirePrefix: true })).toBeNull()
    expect(normalizeScan('WO-1#', { suffix: '#' })).toBe('WO-1')
    expect(normalizeScan('WO-12', { pattern: /^WO-\d+$/ })).toBe('WO-12')
    expect(normalizeScan('LOT-12', { pattern: /^WO-\d+$/ })).toBeNull()
    expect(normalizeScan(']C1', { prefix: ']C1' })).toBeNull()
  })
  it('is safe with global regexes', () => {
    const g = /^A/g
    expect(normalizeScan('AB', { pattern: g })).toBe('AB')
    expect(normalizeScan('AB', { pattern: g })).toBe('AB')
  })
})

describe('useScanListener', () => {
  it('receives fast keystrokes ending in Enter and blocks that Enter', () => {
    const { onScan, last } = listen()
    const enter = type('WO-2611-0042', 8)
    expect(onScan).toHaveBeenCalledWith('WO-2611-0042', expect.objectContaining({ raw: 'WO-2611-0042' }))
    expect(last.value?.code).toBe('WO-2611-0042')
    expect(enter!.defaultPrevented).toBe(true)
  })

  it('ignores human typing and lets Enter through', () => {
    const { onScan } = listen()
    const enter = type('abcdef', 150)
    expect(onScan).not.toHaveBeenCalled()
    expect(enter!.defaultPrevented).toBe(false)
  })

  it('ignores keys typed into editable fields unless includeEditable', () => {
    const input = document.createElement('input')
    document.body.appendChild(input)
    const a = listen()
    type('ABC123', 5, 'Enter', input)
    expect(a.onScan).not.toHaveBeenCalled()

    const b = listen({ includeEditable: true })
    const enter = type('ABC123', 5, 'Enter', input)
    expect(b.onScan).toHaveBeenCalledWith('ABC123', expect.anything())
    // 在輸入框裡只觀察，不攔 Enter
    expect(enter!.defaultPrevented).toBe(false)
  })

  it('settles after endTimeout for scanners without a terminator', async () => {
    const { onScan } = listen({ endTimeout: 100 })
    type('SN998877', 6, null)
    expect(onScan).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(100)
    expect(onScan).toHaveBeenCalledWith('SN998877', expect.anything())
  })

  it('applies prefix, requirePrefix, suffix, pattern and minLength', () => {
    const a = listen({ prefix: '#', requirePrefix: true, minLength: 4 })
    type('WO-1', 5)
    expect(a.onScan).not.toHaveBeenCalled()
    type('#WO-1', 5)
    expect(a.onScan).toHaveBeenCalledWith('WO-1', expect.objectContaining({ raw: '#WO-1' }))
    type('#A', 5)
    expect(a.onScan).toHaveBeenCalledTimes(1)
    a.stop()

    const b = listen({ pattern: /^LOT-/, suffix: '*' })
    type('LOT-77*', 5)
    type('WO-77*', 5)
    expect(b.onScan.mock.calls.map((c) => c[0])).toEqual(['LOT-77'])
  })

  it('uses Tab as a terminator by default and respects custom submitKeys', () => {
    const a = listen()
    const tab = type('ABC123', 5, 'Tab')
    expect(a.onScan).toHaveBeenCalledTimes(1)
    expect(tab!.defaultPrevented).toBe(true)
    a.stop()
    const b = listen({ submitKeys: ['Enter'] })
    type('ABC123', 5, 'Tab')
    expect(b.onScan).not.toHaveBeenCalled()
  })

  it('ignores modifier combos, IME composition and the ignore() hook', () => {
    const { onScan } = listen({ ignore: (e) => e.key === 'Z' })
    for (const ch of 'AB') {
      key(ch)
      clock += 5
    }
    key('c', document.body, { ctrlKey: true })
    key('Q', document.body, { isComposing: true })
    key('Z')
    key('C')
    clock += 5
    key('Enter')
    expect(onScan).toHaveBeenCalledWith('ABC', expect.anything())
  })

  it('can be toggled with enabled and stopped', async () => {
    const enabled = ref(false)
    const { onScan, stop } = listen({ enabled })
    type('ABC123', 5)
    expect(onScan).not.toHaveBeenCalled()
    enabled.value = true
    await nextTick()
    type('ABC123', 5)
    expect(onScan).toHaveBeenCalledTimes(1)
    stop()
    type('ABC123', 5)
    expect(onScan).toHaveBeenCalledTimes(1)
  })

  it('listens on a custom target only', () => {
    const box = document.createElement('div')
    document.body.appendChild(box)
    const { onScan } = listen({ target: box })
    type('ABC123', 5)
    expect(onScan).not.toHaveBeenCalled()
    type('ABC123', 5, 'Enter', box)
    expect(onScan).toHaveBeenCalledTimes(1)
  })

  it('a long pause starts a new buffer', () => {
    const { onScan } = listen()
    key('X')
    clock += 2000
    type('ABC123', 5)
    expect(onScan).toHaveBeenCalledWith('ABC123', expect.anything())
  })
})
