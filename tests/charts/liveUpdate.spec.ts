import { afterEach, describe, expect, it } from 'vitest'
import { cursor, kindOf, look, tips } from './hoverSpots'
import { cleanUp, click, current, empty, grow, NAMES, refresh, same, sameLook, show } from './liveData'

/** 看板每隔幾秒抓一次資料：正在看的不能跳掉 */

afterEach(cleanUp)

describe('抓回來的資料內容一樣：畫面不變', () => {
  it.each(NAMES)('%s', async (name) => {
    const { el, spots, outside } = await show(name)
    const go = cursor()
    for (const { target, at } of spots) {
      if (!target.isConnected) continue
      const kind = kindOf(target)
      await go(target, at)
      let before = look(el)
      await refresh(name, same)
      sameLook(el, before, `滑到 ${kind}`)
      if (!target.isConnected) continue
      await click(target, at)
      before = look(el)
      await refresh(name, same)
      sameLook(el, before, `點了 ${kind}`)
      await go(outside, [-50, -50])
    }
  })
})

/**
 * 數值本身就是「哪一筆」的圖，數值全換了就是別的資料：累積分布的橫軸是數值（停在同一個數值），
 * 可靠度成長是用故障的時間認，盒鬚圖上沒有名稱的離群點是用內容認（改寫那一組的統計）
 */
const VALUE_IS_ID = ['EcdfChart', 'ReliabilityGrowthChart', 'BoxPlotChart']
const tipTexts = (el: Element) => tips(el).map((e) => e.textContent!.replace(/\s+/g, ' ').trim())

describe('數值換了：開著的提示框寫新的數字', () => {
  it.each(NAMES.filter((n) => !VALUE_IS_ID.includes(n)))('%s', async (name) => {
    const { el, spots, outside } = await show(name)
    const go = cursor()
    let odd = true
    for (const { target, at } of spots) {
      if (!target.isConnected) continue
      await go(target, at)
      if (!tips(el).length) continue
      await refresh(name, odd ? grow : same)
      odd = !odd
      const now = tipTexts(el)
      await go(outside, [-50, -50])
      if (!target.isConnected) continue
      await go(target, at)
      expect.soft(now, kindOf(target)).toEqual(tipTexts(el))
      await go(outside, [-50, -50])
    }
  })
})

/** v-model 各通知了幾次；柏拉圖算好的累計不是選取，資料換了就會送 */
const updates = () =>
  Object.entries(current().emitted())
    .filter(([event]) => event.startsWith('update:') && event !== 'update:paretoData')
    .map(([event, calls]) => `${event} × ${calls.length}`)
    .join('\n')

describe('先清空再填回來：選取、收合都還在，也不通知外面', () => {
  it.each(NAMES)('%s', async (name) => {
    const { el, spots, outside } = await show(name)
    const go = cursor()
    for (const { target, at } of spots) {
      if (!target.isConnected) continue
      await go(target, at)
      await click(target, at)
      await go(outside, [-50, -50])
      const before = look(el)
      const sent = updates()
      await refresh(name, empty)
      await refresh(name, same)
      sameLook(el, before, `點了 ${kindOf(target)}`)
      expect.soft(updates(), `點了 ${kindOf(target)}`).toBe(sent)
    }
  })
})
