import { afterEach, describe, expect, it } from 'vitest'
import { h, ref } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptSlider, { type SliderValue } from '@/components/library/ui/ChptSlider.vue'
import { finger } from '../shared/finger'

/** 區間模式：兩個把手、不交叉、minGap、軌道點擊移動較近的把手 */

let w: VueWrapper | null = null
afterEach(() => {
  w?.unmount()
  w = null
})

function mountIt(initial: SliderValue = [20, 60], props: Record<string, unknown> = {}) {
  const model = ref<SliderValue>(initial)
  const changes: SliderValue[] = []
  w = mount(
    {
      render: () =>
        h(ChptSlider, {
          range: true,
          label: '溫度',
          showValue: true,
          modelValue: model.value,
          'onUpdate:modelValue': (v: SliderValue) => (model.value = v),
          onChange: (v: SliderValue) => changes.push(v),
          ...props,
        }),
    },
    { attachTo: document.body },
  )
  return { model, changes }
}
const low = () => w!.find('input[data-thumb="low"]')
const high = () => w!.find('input[data-thumb="high"]')
/** jsdom 的 PointerEvent 不收 clientX，用同名 MouseEvent 代替 */
async function pointerdown(clientX: number) {
  w!.find('.chpt-slider__track').element.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX }))
  await w!.vm.$nextTick()
}

describe('ChptSlider 區間', () => {
  it('兩個把手各有名稱與值，外層是以標籤命名的群組', () => {
    mountIt()
    expect(low().attributes('aria-label')).toBe('溫度 最小值')
    expect(high().attributes('aria-label')).toBe('溫度 最大值')
    expect((low().element as HTMLInputElement).value).toBe('20')
    expect((high().element as HTMLInputElement).value).toBe('60')
    const group = w!.find('[role="group"]')
    const labelId = group.attributes('aria-labelledby')!
    expect(document.getElementById(labelId)?.textContent?.trim()).toBe('溫度')
    expect(w!.text()).toContain('20 – 60')
  })

  it('拖動下限更新 [下限, 上限]，放開時觸發 change', async () => {
    const { model, changes } = mountIt()
    await low().setValue('35')
    expect(model.value).toEqual([35, 60])
    expect(changes.at(-1)).toEqual([35, 60])
  })

  it('把手不會越過另一個，並把原生值拉回來', async () => {
    const { model } = mountIt()
    await low().setValue('80')
    expect(model.value).toEqual([60, 60])
    expect((low().element as HTMLInputElement).value).toBe('60')
    await high().setValue('10')
    expect(model.value).toEqual([60, 60])
  })

  it('minGap 讓兩個把手至少相差指定值', async () => {
    const { model } = mountIt([20, 60], { minGap: 10 })
    await low().setValue('58')
    expect(model.value).toEqual([50, 60])
    await high().setValue('51')
    expect(model.value).toEqual([50, 60])
  })

  it('傳入的值會排序並限制在範圍內；單一數字視為從最小值開始', () => {
    mountIt([150, -5] as unknown as SliderValue)
    expect((low().element as HTMLInputElement).value).toBe('0')
    expect((high().element as HTMLInputElement).value).toBe('100')
    w!.unmount()
    mountIt(40)
    expect((low().element as HTMLInputElement).value).toBe('0')
    expect((high().element as HTMLInputElement).value).toBe('40')
  })

  it('formatter 套用在顯示值與 aria-valuetext', () => {
    mountIt([10, 30], { formatter: (v: number) => `${v}°C` })
    expect(w!.text()).toContain('10°C – 30°C')
    expect(low().attributes('aria-valuetext')).toBe('10°C')
    expect(high().attributes('aria-valuetext')).toBe('30°C')
  })

  it('點軌道移動比較近的把手並給它焦點', async () => {
    const { model, changes } = mountIt([20, 60])
    const track = w!.find('.chpt-slider__track').element as HTMLElement
    track.getBoundingClientRect = () => ({ left: 0, right: 218, width: 218, top: 0, bottom: 6, height: 6, x: 0, y: 0, toJSON: () => ({}) })
    // 寬 218 扣掉把手 18 後 200px 對應 0–100：x = 9 + 2 * v
    await pointerdown(9 + 2 * 80)
    expect(model.value).toEqual([20, 80])
    expect(document.activeElement).toBe(high().element)
    await pointerdown(9 + 2 * 30)
    expect(model.value).toEqual([30, 80])
    expect(document.activeElement).toBe(low().element)
    expect(changes).toEqual([
      [20, 80],
      [30, 80],
    ])
  })

  it('用手指時把手是 24px（--thumb）：點軌道的位置照實際的把手大小算', async () => {
    const { model } = mountIt([20, 60])
    const track = w!.find('.chpt-slider__track').element as HTMLElement
    track.style.setProperty('--thumb', '24px')
    track.getBoundingClientRect = () => ({ left: 0, right: 224, width: 224, top: 0, bottom: 6, height: 6, x: 0, y: 0, toJSON: () => ({}) })
    await pointerdown(12 + 2 * 80)
    expect(model.value).toEqual([20, 80])
    // 填色的兩端跟著把手中心，把手大小由樣式決定
    expect(w!.find('.chpt-slider__track').html()).toContain('var(--thumb)')
  })

  it('兩個把手都在右半邊時，下限疊在上面才拉得開', () => {
    mountIt([90, 90])
    expect(Number(low().attributes('style')?.match(/z-index:\s*(\d+)/)?.[1])).toBeGreaterThan(Number(high().attributes('style')?.match(/z-index:\s*(\d+)/)?.[1]))
  })

  it('停用時兩個把手都停用，點軌道沒有作用', async () => {
    const { model } = mountIt([20, 60], { disabled: true })
    expect(low().attributes('disabled')).toBeDefined()
    expect(high().attributes('disabled')).toBeDefined()
    await pointerdown(150)
    expect(model.value).toEqual([20, 60])
  })

  it('刻度落在區間內時強調', () => {
    mountIt([20, 60], { marks: { 0: 'a', 40: 'b', 80: 'c' } })
    const spans = w!.findAll('[aria-hidden="true"] span')
    const cls = Object.fromEntries(spans.map((s) => [s.text(), s.classes()]))
    expect(cls.b).toContain('text-content-secondary')
    expect(cls.a).toContain('text-content-tertiary')
    expect(cls.c).toContain('text-content-tertiary')
  })

  it('非區間模式行為不變', async () => {
    const model = ref<SliderValue>(30)
    w = mount({ render: () => h(ChptSlider, { modelValue: model.value, 'onUpdate:modelValue': (v: SliderValue) => (model.value = v) }) })
    expect(w.findAll('input[type="range"]')).toHaveLength(1)
    await w.find('input').setValue('45')
    expect(model.value).toBe(45)
  })
})

describe('ChptSlider 區間：手指', () => {
  /** 寬 218 扣掉把手 18 後 200px 對應 0–100：90 在 x = 189 */
  const X = 9 + 2 * 90
  const track = () => {
    const el = w!.find('.chpt-slider__track').element as HTMLElement
    el.getBoundingClientRect = () => new DOMRect(0, 0, 218, 6)
    return el
  }

  it('按在軌道上滑走是捲動頁面，值不變；點一下才跳過去，只算一次', async () => {
    const { model, changes } = mountIt([20, 60])
    const f = finger(track())
    f.down(X, 3)
    f.move(X, 40)
    f.cancel(X, 40)
    expect(model.value).toEqual([20, 60])
    f.down(X, 3)
    f.up(X, 3)
    track().dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: X }))
    expect(model.value).toEqual([20, 90])
    expect(changes).toHaveLength(1)
  })

  it('滑鼠按下就跳過去；接著的 click 不會再跳一次', async () => {
    const { changes } = mountIt([20, 60])
    track().dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: X, pointerType: 'mouse' }))
    track().dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: X }))
    expect(changes).toEqual([[20, 90]])
  })
})
