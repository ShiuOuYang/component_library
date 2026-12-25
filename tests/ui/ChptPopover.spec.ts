import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import ChptPopover from '@/components/library/ui/ChptPopover.vue'
import { fakeLayout } from '../shared/fakeLayout'

let wrapper: ReturnType<typeof mount> | null = null
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  vi.useRealTimers()
})

function mountPopover(props: Record<string, unknown> = {}, content = '<button type="button" class="inner">動作</button>') {
  const w = mount(ChptPopover, {
    props: { title: '說明', ...props },
    slots: {
      default: '<button type="button" class="trigger">開啟</button>',
      content: `<template #content="{ close }">${content}<button type="button" class="close" @click="close">關閉</button></template>`,
    },
    attachTo: document.body,
  })
  wrapper = w
  return w
}

const panel = (w: ReturnType<typeof mount>) => w.find('[role="dialog"]')

describe('ChptPopover：click', () => {
  it('點觸發鈕開關；觸發鈕自動帶 aria-haspopup / expanded / controls', async () => {
    const w = mountPopover()
    const trigger = w.find('.trigger')
    expect(trigger.attributes('aria-haspopup')).toBe('dialog')
    expect(trigger.attributes('aria-expanded')).toBe('false')
    await trigger.trigger('click')
    await nextTick()
    expect(panel(w).exists()).toBe(true)
    expect(trigger.attributes('aria-expanded')).toBe('true')
    expect(trigger.attributes('aria-controls')).toBe(panel(w).attributes('id'))
    await trigger.trigger('click')
    expect(panel(w).exists()).toBe(false)
  })

  it('卡片以標題命名；沒有標題時用 ariaLabel', async () => {
    const w = mountPopover()
    await w.find('.trigger').trigger('click')
    const titleId = panel(w).attributes('aria-labelledby')!
    expect(w.find(`#${titleId}`).text()).toBe('說明')

    const w2 = mount(ChptPopover, { props: { ariaLabel: '使用者資訊', open: true }, slots: { default: '<button type="button">x</button>' } })
    expect(w2.find('[role="dialog"]').attributes('aria-label')).toBe('使用者資訊')
    w2.unmount()
  })

  it('Escape 關閉並把焦點還給觸發鈕', async () => {
    const w = mountPopover()
    await w.find('.trigger').trigger('click')
    ;(w.find('.inner').element as HTMLElement).focus()
    await w.find('.inner').trigger('keydown', { key: 'Escape' })
    expect(panel(w).exists()).toBe(false)
    expect(document.activeElement).toBe(w.find('.trigger').element)
  })

  it('內容插槽的 close() 會關閉並歸還焦點', async () => {
    const w = mountPopover()
    await w.find('.trigger').trigger('click')
    await w.find('.close').trigger('click')
    expect(panel(w).exists()).toBe(false)
    expect(document.activeElement).toBe(w.find('.trigger').element)
  })

  it('焦點移出整個元件時關閉', async () => {
    const outside = document.createElement('button')
    document.body.appendChild(outside)
    const w = mountPopover()
    await w.find('.trigger').trigger('click')
    await w.find('.inner').trigger('focusout', { relatedTarget: outside })
    expect(panel(w).exists()).toBe(false)
    outside.remove()
  })

  it('焦點在元件內移動（觸發鈕 → 卡片）不關閉', async () => {
    const w = mountPopover()
    await w.find('.trigger').trigger('click')
    await w.find('.trigger').trigger('focusout', { relatedTarget: w.find('.inner').element })
    expect(panel(w).exists()).toBe(true)
  })

  it('點外面關閉', async () => {
    const w = mountPopover()
    await w.find('.trigger').trigger('click')
    await new Promise((r) => setTimeout(r, 0))
    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(panel(w).exists()).toBe(false)
  })

  it('disabled 時不開啟', async () => {
    const w = mountPopover({ disabled: true })
    await w.find('.trigger').trigger('click')
    expect(panel(w).exists()).toBe(false)
  })
})

describe('ChptPopover：v-model:open 與其他觸發方式', () => {
  it('受控：open prop 決定顯示，操作時送出 update:open', async () => {
    const w = mountPopover({ open: false })
    await w.find('.trigger').trigger('click')
    expect(w.emitted('update:open')?.[0]).toEqual([true])
    expect(panel(w).exists()).toBe(false) // 父層沒接回來就不變
    await w.setProps({ open: true })
    expect(panel(w).exists()).toBe(true)
  })

  it('hover：延遲開啟、離開後延遲關閉', async () => {
    vi.useFakeTimers()
    const w = mountPopover({ trigger: 'hover' })
    await w.trigger('mouseenter')
    expect(panel(w).exists()).toBe(false)
    vi.advanceTimersByTime(120)
    await nextTick()
    expect(panel(w).exists()).toBe(true)
    await w.trigger('mouseleave')
    vi.advanceTimersByTime(100)
    await w.trigger('mouseenter') // 移到卡片上：取消關閉
    vi.advanceTimersByTime(300)
    await nextTick()
    expect(panel(w).exists()).toBe(true)
    await w.trigger('mouseleave')
    vi.advanceTimersByTime(200)
    await nextTick()
    expect(panel(w).exists()).toBe(false)
  })

  it('hover 觸發也能用鍵盤聚焦打開（不然鍵盤使用者看不到）', async () => {
    const w = mountPopover({ trigger: 'hover' })
    await w.find('.trigger').trigger('focusin')
    expect(panel(w).exists()).toBe(true)
  })

  it('hover 觸發時點擊不會切換', async () => {
    const w = mountPopover({ trigger: 'hover' })
    await w.find('.trigger').trigger('click')
    expect(panel(w).exists()).toBe(false)
  })

  it('hover 觸發，用手指：點一下打開，再點一下收起（手指沒有「移開」）', async () => {
    vi.useFakeTimers()
    const w = mountPopover({ trigger: 'hover' })
    const button = w.find('.trigger')
    /** 瀏覽器點一下送的事件：按下 → 模擬的滑鼠移入 → 焦點 → click */
    const tap = async () => {
      button.element.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true }))
      await w.trigger('mouseenter')
      await button.trigger('focusin')
      await button.trigger('click')
      vi.advanceTimersByTime(300)
      await nextTick()
    }
    await tap()
    expect(panel(w).exists()).toBe(true)
    await tap()
    expect(panel(w).exists()).toBe(false)
    await tap()
    expect(panel(w).exists()).toBe(true)
  })

  it('manual：只由 v-model 控制', async () => {
    const w = mountPopover({ trigger: 'manual', open: true })
    await w.find('.trigger').trigger('click')
    expect(w.emitted('update:open')).toBeUndefined()
    expect(panel(w).exists()).toBe(true)
  })

  it('插槽拿得到 attrs 可自行綁定', () => {
    const w = mount(ChptPopover, {
      slots: { default: `<template #default="{ attrs, open }"><a href="#" v-bind="attrs" class="link">{{ open ? '收' : '開' }}</a></template>` },
    })
    expect(w.find('.link').attributes('aria-haspopup')).toBe('dialog')
    expect(w.find('.link').text()).toBe('開')
    w.unmount()
  })

  it('placement 與 width', async () => {
    const w = mountPopover({ placement: 'right', width: '20rem', open: true })
    expect(panel(w).classes()).toContain('left-full')
    expect((panel(w).element as HTMLElement).style.width).toBe('20rem')
  })
})

describe('ChptPopover：打開後整塊看得到', () => {
  let layout: ReturnType<typeof fakeLayout>
  beforeEach(() => {
    // 畫面 800×600，卡片 200×160
    layout = fakeLayout()
  })
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })
  /** 觸發元素 80×32；卡片打開後在畫面上的左、上 */
  async function openAt(left: number, top: number, placement: string) {
    const w = mountPopover({ placement })
    layout.place(w.element, { left, top, width: 80, height: 32 })
    await w.find('.trigger').trigger('click')
    await nextTick()
    const box = panel(w).element.getBoundingClientRect()
    w.unmount()
    wrapper = null
    return [box.left, box.top]
  }

  it('放得下時照 placement', async () => {
    expect(await openAt(300, 200, 'bottom')).toEqual([240, 240])
    expect(await openAt(300, 200, 'top-start')).toEqual([300, 32])
    expect(await openAt(300, 200, 'bottom-end')).toEqual([180, 240])
    expect(await openAt(300, 200, 'right')).toEqual([388, 136])
  })

  it('左右超出畫面就往回移，離邊緣 8px：置中、靠左、靠右的都一樣', async () => {
    expect(await openAt(20, 200, 'bottom')).toEqual([8, 240])
    expect(await openAt(20, 200, 'bottom-end')).toEqual([8, 240])
    expect(await openAt(700, 200, 'bottom')).toEqual([592, 240])
    expect(await openAt(700, 200, 'bottom-start')).toEqual([592, 240])
  })

  it('放不下就換到對面：下換上、上換下、右換左', async () => {
    expect(await openAt(300, 500, 'bottom')).toEqual([240, 332])
    expect(await openAt(300, 40, 'top')).toEqual([240, 80])
    expect(await openAt(600, 200, 'right')).toEqual([392, 136])
  })
})
