import { TWIN_NOW as NOW, type Props } from '../shared/twin'

/** 範例元件各給一份夠按的資料；名字是檔名 */
const HOUR = 3_600_000
const DAY = 24 * HOUR
const ago = (hours: number) => NOW - hours * HOUR
const MACHINES = [
  { id: 'm1', name: '印刷機', group: '一線', status: 'run', since: ago(3), metrics: [{ label: '產出', value: 1260 }], x: 1, y: 1, w: 3, h: 2 },
  { id: 'm2', name: '貼片機', group: '一線', status: 'down', since: ago(1), alarm: '真空異常', x: 5, y: 1, w: 3, h: 2 },
]
const FMEA = [{ id: 'p1', item: '錫膏印刷', failureMode: '錫膏量不足', effect: '空焊', severity: 8, cause: '鋼板堵塞', occurrence: 6, detection: 3, actions: [{ id: 'a1', text: '每 3 片擦拭', owner: '林', due: '2026-03-20', done: false }] }]

export const EXAMPLES: Record<string, Props[]> = {
  CapacityLoadChart: [{ periods: ['W1', 'W2'], items: [{ id: 'a', order: 'O1', workCenter: 'SMT', period: 'W1', hours: 40 }, { id: 'b', order: 'O2', workCenter: 'TEST', period: 'W2', hours: 80 }], workCenters: ['SMT', 'TEST'], capacity: { SMT: 60, TEST: 60 } }],
  Chpt8DReport: [{ modelValue: { number: '8D-1', title: '開機無畫面', steps: { d0: { done: true, owner: '陳', text: '啟動' }, d1: { members: [{ id: 'm1', name: '陳', role: '品保', leader: true }] }, d4: { whys: { occurrence: ['錫膏量不足'], escape: [] } } } } }],
  ChptAlarmCenter: [{ modelValue: [{ id: 'a1', title: '真空異常', severity: 'critical', source: '貼片機', raisedAt: ago(1), detail: '低於 -60 kPa' }, { id: 'a2', title: '溫度偏高', severity: 'major', source: '回焊爐', raisedAt: ago(0.5) }], operator: '王', sound: false, now: NOW }],
  ChptAndonBoard: [{ modelValue: [{ id: 'c1', station: 's2', type: 'maintenance', raisedAt: ago(0.1), by: '林' }], stations: [{ id: 's1', name: '印刷', group: '一線' }, { id: 's2', name: '貼片', group: '一線' }], operator: '陳', sound: false }],
  ChptApprovalFlow: [{ modelValue: { submittedAt: ago(30), submitter: '張', steps: [{ id: 's1', name: '主管', approvers: [{ id: 'u1', name: '李', status: 'approved', actedAt: ago(20) }] }, { id: 's2', name: '會簽', mode: 'all', approvers: [{ id: 'u2', name: '陳' }, { id: 'u3', name: '吳' }] }] }, operator: 'u2', delegates: [{ id: 'u4', name: '高' }] }],
  ChptAqlSampling: [{ modelValue: { lotSize: 1000, level: 'II', inspected: 0, defects: {} }, classes: [{ key: 'critical', aql: 0.065 }, { key: 'major', aql: 1 }], history: [true] }],
  ChptBomTree: [{ buildQty: 10, data: { partNo: 'GW', name: '閘道器', qty: 1, children: [{ partNo: 'MB', name: '主板', qty: 1, children: [{ partNo: 'IC', name: 'MCU', qty: 1 }] }, { partNo: 'PSU', name: '電源', qty: 1 }] }, stock: { MB: 5, PSU: 20, IC: 3 } }],
  ChptCalibrationBoard: [{ gauges: [{ id: 'C-1', name: '卡尺', type: '卡尺', interval: 180, results: [{ date: '2025-06-20', asFound: 'pass' }] }, { id: 'C-2', name: '分厘卡', type: '分厘卡', interval: 365, results: [{ date: '2026-02-20', asFound: 'fail', asLeft: 'pass' }] }], usage: [{ gaugeId: 'C-2', lot: 'L-1', date: '2026-01-14' }], today: '2026-03-12' }],
  ChptChecklist: [{ modelValue: {}, items: [{ id: 'a1', section: '安全', label: '安全門連鎖' }, { id: 'a2', section: '安全', label: '刮刀無缺口' }, { id: 'm1', section: '量測', label: '壓力', type: 'number', min: 5, max: 6 }] }],
  ChptControlPlan: [{ modelValue: [{ id: 'c1', process: '印刷', characteristic: '厚度', kind: 'product', spec: '120 ± 20', method: 'SPI', sampleSize: '全數', frequency: '每片', control: 'X̄-R', reaction: '停線' }], fmea: FMEA }],
  ChptDefectAnnotator: [{ modelValue: [{ id: 'd1', x: 0.47, y: 0.37, type: 'short', note: '錫橋' }, { id: 'd2', x: 0.13, y: 0.75, w: 0.2, h: 0.1, type: 'open' }], src: 'a.svg', defectTypes: [{ value: 'short', label: '短路' }, { value: 'open', label: '空焊' }] }],
  ChptDowntimeLogger: [{ modelValue: [{ id: 'd1', start: ago(3), end: ago(2.5), reasonId: 'nozzle' }, { id: 'd2', start: ago(1), end: ago(0.9) }], reasons: [{ id: 'equip', label: '設備', children: [{ id: 'nozzle', label: '吸嘴' }, { id: 'feeder', label: '飛達' }] }] }],
  ChptEcnCutIn: [{ buckets: [{ id: 'b1', location: '料倉', kind: 'stock', qty: 5200, action: 'useUp' }], periods: ['W50', 'W51', 'W52'], demand: [1800, 2000, 2200], oldPart: 'A', newPart: 'B', unitCost: 12, reworkCost: 3 }],
  ChptEquipmentWall: [{ items: MACHINES }],
  ChptFeederMap: [{ slots: [{ id: 'F-01', partNo: 'RC-10K', perBoard: 4 }, { id: 'F-02', partNo: 'RC-1K', perBoard: 2 }], loads: { 'F-01': { reelId: 'R-1', partNo: 'RC-10K', qty: 90, loadedAt: ago(2) } }, log: [], sound: false, now: NOW }],
  ChptFloorPlan: [{ items: MACHINES, planWidth: 20, planHeight: 10, zones: [{ id: 'z1', label: '一線', x: 0, y: 0, w: 10, h: 5 }] }],
  ChptFmeaTable: [{ modelValue: FMEA, editable: true, today: '2026-03-12' }],
  ChptHeijunkaBox: [{ products: [{ id: 'A', name: '標準', demand: 4 }, { id: 'B', name: '加大', demand: 2 }], slots: ['08:00', '08:30', '09:00'], capacity: 3 }],
  ChptHourlyBoard: [{ slots: [{ id: '08', start: '08:00', end: '09:00', plan: 120, actual: 118 }, { id: '09', start: '09:00', end: '10:00', plan: 120, actual: 96 }], reasons: [{ code: 'C01', label: '換線' }], now: NOW }],
  ChptLabelDesigner: [{ modelValue: { width: 100, height: 60, dpi: 203, elements: [{ id: 'cust', type: 'text', x: 4, y: 3, w: 60, h: 7, text: '{{customer}}', fontSize: 16 }] }, data: { customer: 'ACME' } }],
  ChptLotTrace: [{ nodes: [{ id: 'R', label: '原料', kind: 'material' }, { id: 'W', label: '半成品', kind: 'wip' }, { id: 'F', label: '成品', kind: 'product' }], links: [{ from: 'R', to: 'W', qty: 480 }, { from: 'W', to: 'F', qty: 470 }], rootId: 'W' }],
  ChptMeasurementSheet: [{ modelValue: { len: [120.03, 119.98] }, characteristics: [{ id: 'len', label: '總長', nominal: 120, tolUpper: 0.1, tolLower: -0.1 }, { id: 'hole', label: '孔徑', nominal: 6.5, tolUpper: 0.05, tolLower: 0 }], samples: 3 }],
  ChptMrpGrid: [{ gross: [150, 80, 60], scheduled: [0, 100, 0], periods: ['W1', 'W2', 'W3'], onHand: 180, safetyStock: 50, leadTime: 1 }],
  ChptNcrDisposition: [{ modelValue: [{ id: 'n1', type: 'rework', qty: 70 }], ncr: { no: 'NCR-1', part: 'HSG', ngQty: 120, unitCost: 380 } }],
  ChptPickList: [{ modelValue: [{ id: 'l1', partNo: 'C-104', required: 400, picked: 200, location: 'A-10' }, { id: 'l2', partNo: 'R-1K', required: 300, location: 'A-2' }] }],
  ChptPmSchedule: [{ modelValue: [{ id: 'r1', planId: 'p1', date: NOW - 9 * DAY, by: '王', result: 'ok' }], plans: [{ id: 'p1', equipment: '印刷機', title: '清洗', everyDays: 7 }, { id: 'p2', equipment: '印刷機', title: '刮刀檢查', everyDays: 30 }] }],
  ChptRecipeEditor: [{ modelValue: { z1: 150, n2: true }, params: [{ key: 'z1', label: '第 1 溫區', group: '溫區', unit: '°C', min: 100, max: 200 }, { key: 'n2', label: '氮氣', group: '氣體', type: 'boolean' }], golden: { z1: 145, n2: true }, user: '王' }],
  ChptRouteCard: [{ ops: [{ id: 'smt', seq: 10, name: '貼片', good: 496, scrap: 4, startedAt: ago(5) }, { id: 'aoi', seq: 20, name: '檢查' }], orderQty: 500, operator: '王' }],
  ChptSerialRange: [{ allocations: [{ id: 'r1', prefix: 'MB', start: 1, end: 500, width: 5, workOrder: 'WO-1' }], used: ['MB00001'] }],
  ChptShiftHandover: [{ modelValue: [{ id: 'h1', category: 'equipment', title: '偶發拋料', shiftId: 's1', createdBy: '李' }], shifts: [{ id: 's1', label: '夜班', outgoing: '李', ackBy: '陳' }, { id: 's2', label: '早班', outgoing: '陳' }], user: '王' }],
  ChptShiftRoster: [{ modelValue: { p1: { '2026-03-09': 'D', '2026-03-10': 'O' }, p2: { '2026-03-09': 'N' } }, people: [{ id: 'p1', name: '王' }, { id: 'p2', name: '陳' }], shifts: [{ code: 'D', label: '早班' }, { code: 'N', label: '夜班' }, { code: 'O', label: '休', off: true }], start: '2026-03-09', days: 3 }],
  ChptSkillMatrix: [{ matrix: { p1: { print: { level: 3 }, aoi: { level: 1 } }, p2: { print: { level: 2 } } }, persons: [{ id: 'p1', name: '王' }, { id: 'p2', name: '陳' }], skills: [{ id: 'print', label: '印刷' }, { id: 'aoi', label: '檢查' }], editable: true }],
  ChptStorageMap: [{ stocks: [{ id: 'S0', bin: 'A-1', item: 'PCB', qty: 721 }, { id: 'S1', bin: 'A-2', item: 'CAP', qty: 98 }], bins: [{ id: 'A-1', zone: 'A 區', rack: 'A', level: 1, position: 1, capacity: 1000 }, { id: 'A-2', zone: 'A 區', rack: 'A', level: 1, position: 2, capacity: 1000 }] }],
  ChptSupplierScorecard: [{ weights: { quality: 40, delivery: 30, cost: 20, service: 10 }, suppliers: [{ id: 's1', name: '宏達', category: '機構', periods: [{ period: '7月', ppm: 420, onTime: 0.97, cost: 85, service: 90 }] }, { id: 's2', name: '永豐', category: '電子', periods: [{ period: '7月', ppm: 120, onTime: 0.99, cost: 78, service: 95 }] }] }],
  ChptToolLife: [{ tools: [{ id: 't1', name: '端銑刀', used: 1820, life: 2000, ratePerHour: 120 }, { id: 't2', name: '鑽頭', used: 3100, life: 3000 }], operator: '林' }],
  ChptValueStreamMap: [{ customer: { name: '組裝廠', demand: 600, availableTime: 27000 }, processes: [{ id: 'smt', name: '置件', cycleTime: 38, changeover: 45, uptime: 85, operators: 2 }, { id: 'rf', name: '回焊', cycleTime: 30, inventoryBefore: { qty: 120 } }] }],
  ChptWorkInstruction: [{ record: {}, current: 0, steps: [{ id: 'w1', title: '停機', body: '按下停止', image: 'a.svg', marks: [{ x: 0.5, y: 0.4, label: '按鈕' }], cautions: ['不可伸手'], check: { kind: 'confirm', label: '已停機' } }, { id: 'w2', title: '更換', body: '更換吸嘴', check: { kind: 'confirm', label: '已更換' } }] }],
  EnergyLoadChart: [{ data: Array.from({ length: 24 }, (_, hour) => ({ t: new Date(2026, 2, 12, hour), kw: hour > 7 && hour < 17 ? 800 : 300 })), intervalMinutes: 60, contractKw: 700 }],
  SmedChart: [{ elements: [{ id: 'a', name: '找模具', duration: 12, type: 'internal' }, { id: 'b', name: '拆舊模', duration: 10, type: 'internal', fixed: true }, { id: 'c', name: '送回', duration: 6, type: 'external', phase: 'after' }] }],
}
