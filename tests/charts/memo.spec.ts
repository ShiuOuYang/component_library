import { readdirSync, readFileSync } from 'node:fs'
import { flushPromises, mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h, shallowReactive } from 'vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS, zhTW } from '@/components/library/shared/locale'
import { allOn, cursor, forgetLook, kindOf, look, reduceMotion, spotsOf } from './hoverSpots'
import { firstDiff } from './liveData'
import { mouse } from './plotMouse'
import { CHART_SAMPLES } from './samples'

/**
 * v-memo：列出來的依賴都沒變，那一列就不重畫。漏列一個，畫面就停在舊的，也不會有錯誤訊息。
 * 同一串操作做兩遍 —— 一遍照常、一遍當作永遠要重畫 —— 每一步的畫面都要一樣
 */
const memo = vi.hoisted(() => ({ off: false }))
vi.mock('vue', async (original) => {
  const vue = await original<typeof import('vue')>()
  return { ...vue, isMemoSame: (cached: never, next: unknown[]) => !memo.off && vue.isMemoSame(cached, next) }
})

type Props = Record<string, unknown>
type Def = { type?: unknown; default?: unknown }

beforeEach(() => {
  reduceMotion()
  // 逾期、「現在」的線跟時間有關
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-03-02T12:00:00Z') })
})
afterEach(() => {
  forgetLook()
  memo.off = false
  vi.useRealTimers()
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

const DAY = 86_400_000
const at = (d: number) => Date.UTC(2026, 2, 1) + d * DAY
/** 共用資料太簡單、有些樣子不會出現的：換成內容多一點的 */
const RICH: Record<string, Props> = {
  // 關鍵路徑 a → b、逾期的 a、不在路徑上的 c
  GanttChart: {
    data: [
      { id: 'a', row: 'M1', name: '工單 A', start: at(-9), end: at(-2), progress: 40 },
      { id: 'b', row: 'M2', name: '工單 B', start: at(-1), end: at(6), progress: 0, dependsOn: ['a'] },
      { id: 'c', row: 'M3', name: '工單 C', start: at(3), end: at(5), progress: 100 },
    ],
    keyFn: (d: { id: string }) => d.id,
    today: at(1),
  },
  // 有一段是沒有定義的狀態
  StateTimeline: { data: [['M1', 'run', 0], ['M1', '？', 2], ['M2', 'down', 1]].map(([machine, state, d]) => ({ machine, state, start: at(Number(d)) })), timeDomain: [at(0), at(4)] },
}
/** 文字參數要給圖上有的名稱才看得出差別 */
const TEXTS: Record<string, Props> = {
  BumpChart: { selected: '二線' },
  GanttChart: { highlightKey: 'b' },
  HorizontalBarChart: { highlightKey: '空焊', color: 'teal', topN: 2, labelWidth: 60 },
  PunchCardChart: { color: 'teal', unit: 'kg' },
  StateTimeline: { highlightState: 'down', selectedRow: 'M2', labelWidth: 60, unknownStateColor: 'teal' },
  SunburstChart: { highlight: 'L' },
}

/** 每個參數換一個別的值：開關反過來、數字加減、陣列少一個與倒過來 */
function others(def: Def, now: unknown): unknown[] {
  if (typeof now === 'boolean') return [!now]
  if (now === undefined && [def.type].flat().includes(Boolean)) return [true]
  if (typeof now === 'number') return [now > 0 && now < 1 ? now * 0.9 : now > 2 ? now - 1 : now + 1]
  if (Array.isArray(now) && now.length > 1 && !now.every((v) => typeof v === 'number')) return [now.slice(0, -1), [...now].reverse()]
  return []
}

const KEYS = ['ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'End', 'Home', 'Enter', 'ArrowRight', 'ArrowDown', ' ', 'Escape', 'Escape']

/** 操作一遍，記下每一步的畫面 */
async function record(name: string, extra: Props): Promise<[step: string, html: string][]> {
  const { component, props: sample } = CHART_SAMPLES.find((s) => s.name === name)!
  const { props: defs, emits } = component as unknown as { props: Record<string, Def>; emits: string[] }
  const props = shallowReactive<Props>({ ...sample, ...extra })
  // v-model 的都接回來
  const models = Object.fromEntries(emits.filter((e) => e.startsWith('update:')).map((e) => [`onU${e.slice(1)}`, (v: unknown) => (props[e.slice(7)] = v)]))
  const outer = shallowReactive({ locale: zhTW })
  const wrapper = mount({ render: () => h('section', h(ChptConfigProvider, { locale: outer.locale }, { default: () => h(component as never, { ...props, ...models }) })) }, { attachTo: document.body })
  await flushPromises()
  const el = wrapper.element as Element
  const steps: [string, string][] = []
  const step = async (label: string) => {
    await flushPromises()
    steps.push([label, look(el)])
  }

  const moveTo = cursor()
  const points = async (label: string, act: (target: Element, at: [number, number]) => void = () => {}) => {
    for (const { target, at } of spotsOf(name, el)) {
      if (!target.isConnected) continue
      await moveTo(target, at)
      act(target, at)
      await step(`${label} ${kindOf(target)}`)
    }
    await moveTo(document.body, [0, 0])
    await step(`${label}，離開`)
  }
  await points('滑過')

  const press = (key: string) => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  // 用鍵盤移過來的，才會標出停在哪裡
  press('Tab')
  el.querySelector<HTMLElement>('[tabindex="0"]')?.focus()
  await step('聚焦')
  for (const key of KEYS) {
    press(key)
    await step(`按 ${key}`)
  }
  ;(document.activeElement as HTMLElement | null)?.blur()
  await step('失去焦點')
  await points('點', (target, at) => {
    mouse(target, 'mousedown', ...at)
    // 瀏覽器按下滑鼠時焦點會移過去（合成的事件不會）
    target.closest<HTMLElement>('[tabindex], button')?.focus()
    for (const type of ['mouseup', 'click']) mouse(target, type, ...at)
  })

  for (const [key, def] of Object.entries(defs)) {
    if (key in (TEXTS[name] ?? {})) {
      const now = props[key]
      props[key] = TEXTS[name][key]
      await step(`${key} 換成 ${props[key]}`)
      props[key] = now
      await step(`${key} 換回來`)
      continue
    }
    const now = key in props ? props[key] : typeof def.default === 'function' && ![def.type].flat().includes(Function) ? (def.default as () => unknown)() : def.default
    for (const value of others(def, now)) {
      props[key] = value
      await step(`${key} 換成 ${JSON.stringify(value)?.slice(0, 60)}`)
    }
    props[key] = now
    await step(`${key} 換回來`)
  }
  outer.locale = enUS
  await step('換語言')
  forgetLook()
  wrapper.unmount()
  return steps
}

const CHARTS = 'src/components/library/charts'
const MEMO = readdirSync(CHARTS).filter((file) => file.endsWith('.vue') && readFileSync(`${CHARTS}/${file}`, 'utf8').includes('v-memo='))

describe('有沒有 v-memo，畫面都一樣', () => {
  it('找得到', () => expect(MEMO.length).toBeGreaterThan(5))

  for (const [mode, extra] of [['預設', () => ({})], ['功能全開', (name: string) => ({ ...allOn(name), ...RICH[name] })]] as const) {
    it.each(MEMO.map((file) => file.replace('.vue', '')))(`%s：${mode}`, async (name) => {
      const real = await record(name, extra(name))
      memo.off = true
      const redrawn = await record(name, extra(name))
      expect(real.map(([label]) => label)).toEqual(redrawn.map(([label]) => label))
      expect(real.length).toBeGreaterThan(30)
      real.forEach(([label, html], i) => expect.soft(firstDiff(html, redrawn[i][1]), label).toBe(''))
    }, 20_000)
  }
})
