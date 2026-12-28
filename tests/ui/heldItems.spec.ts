import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Component } from 'vue'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import ChptChemStorage from '@/components/library/ui/ChptChemStorage.vue'
import ChptConsumableIssue from '@/components/library/ui/ChptConsumableIssue.vue'
import ChptForkliftCheck from '@/components/library/ui/ChptForkliftCheck.vue'
import ChptGasBumpTest from '@/components/library/ui/ChptGasBumpTest.vue'
import ChptGowningCheck from '@/components/library/ui/ChptGowningCheck.vue'
import ChptMeterReading from '@/components/library/ui/ChptMeterReading.vue'
import ChptPartReplace from '@/components/library/ui/ChptPartReplace.vue'
import ChptPatrolRoute from '@/components/library/ui/ChptPatrolRoute.vue'
import ChptPpeIssue from '@/components/library/ui/ChptPpeIssue.vue'
import ChptProgramCheck from '@/components/library/ui/ChptProgramCheck.vue'
import ChptReelSplice from '@/components/library/ui/ChptReelSplice.vue'
import ChptScrapLog from '@/components/library/ui/ChptScrapLog.vue'
import ChptToolCheckout from '@/components/library/ui/ChptToolCheckout.vue'
import ChptWasteLog from '@/components/library/ui/ChptWasteLog.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'

/**
 * 掃到之後等確認（填數量、讀數、刷識別證…）的那一筆：等的時候資料更新了，用現在的資料算；
 * 內容一樣、那一筆不見了都照樣做得完
 */

type Row = Record<string, unknown>
type Vm = Record<string, (...args: unknown[]) => unknown>
interface Case {
  name: string
  component: Component
  props: Record<string, unknown>
  /** 會更新的是哪個 prop；拿著的是第一筆 */
  rows: string
  /** 掃到、選到 */
  pick: (vm: Vm) => unknown
  /** 別的地方改了這一筆 */
  patch: Row
  /** 確認 */
  done: (vm: Vm) => unknown
  /** 沒改過、改過各得到什麼 */
  result: (w: VueWrapper, last: unknown) => unknown
  was: unknown
  now: unknown
  /** 確認時會再查一次清單的：整筆不見了就擋下，說明原因 */
  gone?: string
}

const NOW = new Date(2026, 11, 12, 8, 0).getTime()
const emitted = (name: string, key: string) => (w: VueWrapper) => (w.emitted(name)?.at(-1)?.[0] as Row | undefined)?.[key]
const text = (selector: string) => (w: VueWrapper) => w.find(selector).text()
const gas = (span: number) => [{ id: 'O2', label: 'O2', unit: '%', span }]

const CASES: Case[] = [
  {
    name: 'ChptMeterReading：上次的讀數', component: ChptMeterReading, rows: 'meters',
    props: { meters: [{ id: 'E-01', name: '總電錶', unit: 'kWh', last: 1200 }] },
    pick: (vm) => vm.scan('E-01'), patch: { last: 1300 }, done: (vm) => vm.submit(1350),
    result: emitted('read', 'usage'), was: 150, now: 50, gone: 'unknown',
  },
  {
    name: 'ChptForkliftCheck：上次的時數', component: ChptForkliftCheck, rows: 'fleet',
    props: { items: [{ id: 'brake', label: '煞車' }], fleet: [{ id: 'FL-01', name: '1 號車', hours: 1200 }] },
    pick: (vm) => vm.scan('FL-01'), patch: { hours: 1260 }, done: (vm) => (vm.allOk(), vm.submit(1250)),
    result: (w) => [w.emitted('inspect')?.length ?? 0, w.emitted('reject')?.at(-1)?.[0]], was: [1, undefined], now: [0, 'hoursBackward'],
  },
  {
    name: 'ChptScrapLog：單價', component: ChptScrapLog, rows: 'parts',
    props: { parts: [{ id: 'PCB-100', name: '主機板', unitCost: 850 }], reasons: [{ code: 'solder', label: '焊接不良' }] },
    pick: (vm) => vm.scan('PCB-100'), patch: { unitCost: 900 }, done: (vm) => vm.submit({ qty: 2, reason: 'solder' }),
    result: emitted('scrap', 'cost'), was: 1700, now: 1800, gone: 'unknownPart',
  },
  {
    name: 'ChptPatrolRoute：提示', component: ChptPatrolRoute, rows: 'points',
    props: { points: [{ id: 'CP1', name: '大門', hint: '鐵門上鎖' }, { id: 'CP2', name: '倉庫' }] },
    pick: (vm) => vm.scan('CP1'), patch: { hint: '施工中，走側門' }, done: () => undefined,
    result: text('[data-patrol-hint]'), was: '鐵門上鎖', now: '施工中，走側門',
  },
  {
    name: 'ChptChemStorage：每瓶的容量', component: ChptChemStorage, rows: 'catalog',
    props: { catalog: [{ id: 'HCL', name: '鹽酸', classes: ['acid'], volume: 2 }], cabinets: [{ id: 'C1', name: '酸鹼櫃', capacity: 10 }] },
    pick: (vm) => vm.scan('HCL'), patch: { volume: 6 }, done: (vm) => vm.confirm({ cabinet: 'C1', qty: 2 }),
    result: (w) => [w.emitted('store')?.length ?? 0, w.emitted('reject')?.length ?? 0], was: [1, 0], now: [0, 1],
  },
  {
    name: 'ChptGasBumpTest：標準氣體的濃度', component: ChptGasBumpTest, rows: 'detectors',
    props: { detectors: [{ id: 'MX-1', name: '偵測器 1', sensors: gas(18) }] },
    pick: (vm) => vm.scan('MX-1'), patch: { sensors: gas(10) }, done: (vm) => vm.submit({ O2: 18 }, true),
    result: emitted('test', 'pass'), was: true, now: false,
  },
  {
    name: 'ChptWasteLog：改列為有害，要填聯單', component: ChptWasteLog, rows: 'categories',
    props: { categories: [{ code: 'PAPER', name: '紙類' }] },
    pick: (vm) => vm.select('PAPER'), patch: { hazardous: true }, done: () => undefined,
    result: (w) => w.find('[data-waste-manifest]').exists(), was: false, now: true,
  },
  {
    name: 'ChptPartReplace：料號的格式', component: ChptPartReplace, rows: 'positions',
    props: { positions: [{ id: 'BAT', label: '電池', pattern: 'BAT-*' }, { id: 'FAN' }] },
    pick: (vm) => (vm.scan('SN100'), vm.choose('BAT'), vm.scan('BAT-0001')), patch: { pattern: 'BT-*' }, done: (vm) => vm.scan('BAT-0002'),
    result: (w) => w.emitted('reject')?.length ?? 0, was: 0, now: 1,
  },
  {
    name: 'ChptGowningCheck：姓名', component: ChptGowningCheck, rows: 'people',
    props: { people: [{ id: 'E1', name: '阿明' }], steps: [{ id: 'cap', label: '戴髮帽' }, { id: 'suit', label: '穿無塵衣' }] },
    pick: (vm) => vm.scan('E1'), patch: { name: '王明' }, done: (vm) => vm.tap('cap'),
    result: (w) => text('[data-gw-message]')(w).slice(-24).includes('王明') || /王明/.test(text('[data-gw-message]')(w)), was: false, now: true,
  },
  {
    name: 'ChptPpeIssue：換了職務，要領的不一樣', component: ChptPpeIssue, rows: 'people',
    props: { items: [{ id: 'HELMET', name: '安全帽', lifeDays: 365 }, { id: 'PLUG', name: '耳塞', lifeDays: 7 }], roles: [{ id: 'OP', name: '操作員', items: ['HELMET'] }, { id: 'QA', name: '品管', items: ['PLUG'] }], people: [{ id: 'E1', name: '阿明', role: 'OP' }] },
    pick: (vm) => vm.scan('E1'), patch: { role: 'QA' }, done: (vm) => vm.issueAllDue(),
    result: emitted('issue', 'item'), was: 'HELMET', now: 'PLUG',
  },
  {
    name: 'ChptConsumableIssue：額度', component: ChptConsumableIssue, rows: 'items',
    props: { person: 'Amy', items: [{ code: 'BLADE', name: '刀片', quota: 2, exchange: true }] },
    pick: (vm) => vm.scan('BLADE'), patch: { quota: 5 }, done: (vm) => vm.scan('BLADE'),
    result: (w) => (w.emitted('issue')?.at(-1)?.[1] as Row | undefined)?.quota, was: 2, now: 5,
  },
  {
    name: 'ChptProgramCheck：該用的版本', component: ChptProgramCheck, rows: 'requirements',
    props: { requirements: [{ machine: 'SPI-1', program: 'BRD-100', rev: 'C' }] },
    pick: (vm) => vm.select('SPI-1'), patch: { rev: 'D' }, done: (vm) => vm.scan('BRD-100@C'),
    result: emitted('check', 'result'), was: 'pass', now: 'fail',
  },
  {
    name: 'ChptReelSplice：該用的料', component: ChptReelSplice, rows: 'points',
    props: { points: [{ id: 'S01', part: 'CAP-10U', reel: 'R-100' }] },
    pick: (vm) => vm.select('S01'), patch: { part: 'CAP-22U' }, done: (vm) => vm.scan('R-101|CAP-10U'),
    result: (w) => [w.emitted('splice')?.length ?? 0, w.emitted('reject')?.length ?? 0], was: [1, 0], now: [0, 1],
  },
  {
    name: 'ChptToolCheckout：可以借多久', component: ChptToolCheckout, rows: 'tools',
    props: { tools: [{ id: 'TW-01', name: '扭力扳手', loanMs: 1000 }], lookup: () => ({ id: 'E1', name: '阿明' }) },
    pick: (vm) => vm.scan('TW-01'), patch: { loanMs: 5000 }, done: (vm) => vm.scan('E1'),
    result: emitted('checkout', 'dueAt'), was: NOW + 1000, now: NOW + 5000,
  },
]

let w: VueWrapper
/** 被擋下的原因 */
let rejected: unknown[]
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] })
  vi.setSystemTime(NOW)
})
afterEach(() => {
  w?.unmount()
  clearAnnouncements()
  vi.useRealTimers()
})

type Change = (rows: Row[]) => Row[]
/** 掃到 → 資料更新（可以好幾次）→ 確認 */
async function run(c: Case, ...changes: Change[]) {
  rejected = []
  w = mount(c.component, { props: { modelValue: [], sound: false, listen: false, operator: 'OP', onReject: (kind: unknown) => rejected.push(kind), ...c.props }, attachTo: document.body })
  const vm = w.vm as unknown as Vm
  await c.pick(vm)
  await flushPromises()
  let rows = structuredClone(c.props[c.rows]) as Row[]
  for (const change of changes) {
    rows = change(rows)
    await w.setProps({ [c.rows]: rows })
    await flushPromises()
  }
  const last = await c.done(vm)
  await flushPromises()
  const result = c.result(w, last)
  w.unmount()
  return result
}

describe.each(CASES.map((c) => [c.name, c] as const))('%s', (_, c) => {
  const patched: Change = (rows) => rows.map((row, i) => (i === 0 ? { ...row, ...c.patch } : row))
  it('等的時候改了：用現在的資料', async () => {
    expect(await run(c)).toEqual(c.was)
    expect(await run(c, patched)).toEqual(c.now)
  })
  it(`等的時候整筆不見了：${c.gone ? '擋下、說明原因' : '照最後看到的樣子做完'}`, async () => {
    const result = await run(c, patched, (rows) => rows.slice(1))
    if (c.gone) expect([result, rejected]).toEqual([undefined, [c.gone]])
    else expect(result).toEqual(c.now)
  })
  it('內容一樣、前面多了一筆：還是同一筆', async () => {
    expect(await run(c, (rows) => rows)).toEqual(c.was)
    const key = ['id', 'code', 'machine'].find((k) => k in (c.props[c.rows] as Row[])[0])!
    expect(await run(c, (rows) => [{ ...rows[0], [key]: 'ZZ-9' }, ...rows])).toEqual(c.was)
  })
})
