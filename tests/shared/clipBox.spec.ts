import { afterEach, describe, expect, it, vi } from 'vitest'
import { clipsFrom, cross, innerBox, isHeld } from '@/components/library/shared/clipBox'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})
const $ = (id: string) => document.getElementById(id)!
const names = (els: HTMLElement[]) => els.map((el) => el.id).join(' ')
const show = (html: string) => (document.body.innerHTML = html)
/** jsdom 的 offsetParent 一律是 null */
const within = (id: string, parent: string) => Object.defineProperty($(id), 'offsetParent', { value: $(parent), configurable: true })

describe('innerBox、cross', () => {
  it('內容區：扣掉框線與捲軸；外面縮放過時照畫面上的大小', () => {
    const el = document.createElement('div')
    Object.defineProperties(el, { offsetWidth: { value: 200, configurable: true }, clientLeft: { value: 2 }, clientTop: { value: 4 }, clientWidth: { value: 180 }, clientHeight: { value: 80 } })
    el.getBoundingClientRect = () => new DOMRect(10, 20, 100, 50)
    expect(innerBox(el)).toEqual({ left: 11, top: 22, right: 101, bottom: 62 })
    // 沒有寬度（還沒排版）時不縮放
    Object.defineProperty(el, 'offsetWidth', { value: 0 })
    expect(innerBox(el)).toEqual({ left: 12, top: 24, right: 192, bottom: 104 })
  })

  it('兩塊重疊的部分', () => {
    expect(cross({ left: 0, top: 0, right: 100, bottom: 100 }, { left: 40, top: -10, right: 200, bottom: 60 })).toEqual({ left: 40, top: 0, right: 100, bottom: 60 })
  })
})

describe('clipsFrom：哪些外層會切掉它', () => {
  it('每一層會捲動、會裁切的，由內往外；不算 body', () => {
    show(`<div id="card" style="overflow-x: hidden; overflow-y: hidden"><div id="plain"><div id="list" style="overflow-y: auto"><span id="at" style="position: relative"></span></div></div></div>`)
    document.body.style.overflowY = 'auto'
    expect(names(clipsFrom($('at')))).toBe('list card')
    document.body.style.overflowY = ''
    expect(clipsFrom(null)).toEqual([])
  })

  it('外層是 absolute 時，中間那幾層切不到它', () => {
    show(`<div id="card" style="position: relative; overflow-y: hidden"><div id="strip" style="overflow-x: auto"><div id="float" style="position: absolute"><span id="at"></span></div></div></div>`)
    within('float', 'card')
    expect(names(clipsFrom($('at')))).toBe('card')
  })

  it('對話框（fixed）外面的框切不到它；外面有 transform 之類的關住它時又切得到', () => {
    show(`<div id="page" style="overflow-y: auto"><div id="dialog" style="position: fixed; overflow-y: auto"><span id="at"></span></div></div>`)
    expect(names(clipsFrom($('at')))).toBe('dialog')
    $('page').style.transform = 'scale(1)'
    expect(names(clipsFrom($('at')))).toBe('dialog page')
  })

  it('面板自己是 fixed：只有關得住它的外層才切得到', () => {
    show('<div id="page" style="overflow-y: auto"><div id="holder" style="filter: blur(1px)"><div id="card" style="overflow-y: hidden"><span id="at"></span></div></div></div>')
    // 卡片在關住它的那一層裡面，切不到；再往外的切得到
    expect(names(clipsFrom($('at'), true))).toBe('page')
    $('holder').style.filter = 'none'
    expect(names(clipsFrom($('at'), true))).toBe('')
  })

  it('瀏覽器畫在最上層的（面板、全螢幕）：外面的框切不到它', () => {
    show(`<div id="page" style="overflow-y: auto"><div id="panel" data-top-layer style="overflow-y: auto"><span id="at"></span></div></div>`)
    expect(names(clipsFrom($('at')))).toBe('panel')
    $('panel').removeAttribute('data-top-layer')
    expect(names(clipsFrom($('at')))).toBe('panel page')
    Object.defineProperty(document, 'fullscreenElement', { value: $('panel'), configurable: true })
    expect(names(clipsFrom($('at')))).toBe('panel')
    delete (document as unknown as Record<string, unknown>).fullscreenElement
  })
})

describe('isHeld：position: fixed 會被外面關住', () => {
  it('transform、will-change、contain、container-type 都算；沒有的話就是整個視窗', () => {
    show(`<div id="outer"><div id="inner"><span id="at"></span></div></div>`)
    expect(isHeld($('at'))).toBe(false)
    const plain = window.getComputedStyle.bind(window)
    for (const style of [{ transform: 'matrix(1, 0, 0, 1, 0, 0)' }, { willChange: 'transform' }, { contain: 'paint' }, { containerType: 'inline-size' }, { translate: '10px' }]) {
      vi.spyOn(window, 'getComputedStyle').mockImplementation((el) => (el.id === 'outer' ? ({ ...style } as unknown as CSSStyleDeclaration) : plain(el)))
      expect(isHeld($('at')), JSON.stringify(style)).toBe(true)
    }
    vi.spyOn(window, 'getComputedStyle').mockImplementation(() => ({ transform: 'none', willChange: 'auto', contain: 'none', containerType: 'normal' }) as unknown as CSSStyleDeclaration)
    expect(isHeld($('at'))).toBe(false)
  })
})
