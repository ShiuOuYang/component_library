import { vi } from 'vitest'
import CapacityLoadChart from '@/examples/CapacityLoadChart.vue'
import ChptAlarmCenter from '@/examples/ChptAlarmCenter.vue'
import ChptBomTree from '@/examples/ChptBomTree.vue'
import ChptEquipmentWall from '@/examples/ChptEquipmentWall.vue'
import ChptFloorPlan from '@/examples/ChptFloorPlan.vue'
import ChptLotTrace from '@/examples/ChptLotTrace.vue'
import ChptShiftRoster from '@/examples/ChptShiftRoster.vue'
import ChptSkillMatrix from '@/examples/ChptSkillMatrix.vue'
import { describeRoving } from '../shared/roving'

const NOW = new Date(2026, 2, 12, 10).getTime()
const node = (id: string) => ({ id, label: `項目 ${id}`, name: `項目 ${id}` })
/** K1、K2… 的先後 */
const nth = (id: string) => Number(id.slice(1))
describeRoving({
  CapacityLoadChart: {
    component: CapacityLoadChart,
    props: (periods) => ({ periods, capacity: { SMT: 100 }, items: periods.map((period) => ({ id: period, order: 'A', workCenter: 'SMT', period, hours: 40 })) }),
    item: '[data-period]',
    next: 'ArrowRight',
    prev: 'ArrowLeft',
  },
  ChptAlarmCenter: {
    component: ChptAlarmCenter,
    props: (ids) => ({ modelValue: ids.map((id) => ({ id, title: `警報 ${id}`, severity: 'major', source: '貼片機', raisedAt: NOW - nth(id) * 1000 })), now: NOW, sound: false }),
    item: 'li',
    next: 'ArrowDown',
    prev: 'ArrowUp',
  },
  ChptBomTree: {
    component: ChptBomTree,
    props: (ids) => ({ buildQty: 1, data: { partNo: 'GW', name: '閘道器', qty: 1, children: ids.map((id) => ({ partNo: id, name: '料', qty: 1 })) } }),
    item: 'tr[data-row]',
    next: 'ArrowDown',
    prev: 'ArrowUp',
  },
  ChptEquipmentWall: {
    component: ChptEquipmentWall,
    props: (ids) => ({ items: ids.map((id) => ({ ...node(id), status: 'run' })), now: NOW }),
    item: '.equipment-card',
    next: 'ArrowRight',
    prev: 'ArrowLeft',
    // 上下左右看卡片在畫面上的位置：排成一列
    before: () => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
        return new DOMRect(100 * [...document.querySelectorAll('.equipment-card')].indexOf(this), 0, 80, 40)
      })
    },
  },
  ChptFloorPlan: {
    component: ChptFloorPlan,
    props: (ids) => ({ items: ids.map((id) => ({ ...node(id), status: 'run', x: 1 + 3 * nth(id), y: 1 })), planWidth: 30, planHeight: 10 }),
    item: 'g[role="button"]',
    next: 'ArrowRight',
    prev: 'ArrowLeft',
  },
  ChptLotTrace: {
    component: ChptLotTrace,
    props: (ids) => ({ rootId: 'R', nodes: [{ id: 'R', label: '料', kind: 'material' }, ...ids.map((id) => ({ ...node(id), kind: 'wip' }))], links: ids.map((id) => ({ from: 'R', to: id, qty: 1 })) }),
    item: 'g[role="button"]',
    first: 'ArrowRight',
    next: 'ArrowDown',
    prev: 'ArrowUp',
  },
  ChptShiftRoster: {
    component: ChptShiftRoster,
    props: (ids) => ({ modelValue: {}, people: ids.map(node), shifts: [{ code: 'D', label: '早班' }], start: '2026-03-09', days: 2 }),
    item: 'td[role="gridcell"]',
    next: 'ArrowDown',
    prev: 'ArrowUp',
  },
  ChptSkillMatrix: {
    component: ChptSkillMatrix,
    props: (ids) => ({ matrix: {}, persons: ids.map(node), skills: [{ id: 's', name: '印刷' }, { id: 't', name: '貼片' }] }),
    item: 'td[role="gridcell"]',
    next: 'ArrowDown',
    prev: 'ArrowUp',
  },
})
