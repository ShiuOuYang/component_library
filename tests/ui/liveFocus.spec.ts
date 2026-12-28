import ChptFishbone from '@/components/library/ui/ChptFishbone.vue'
import ChptOrgChart from '@/components/library/ui/ChptOrgChart.vue'
import ChptSortableList from '@/components/library/ui/ChptSortableList.vue'
import ChptSwimlane from '@/components/library/ui/ChptSwimlane.vue'
import { describeRoving } from '../shared/roving'

/** 清單、選單、頁籤見 liveCursor.spec.ts，圖表見 tests/charts/liveFocus.spec.ts，範例見 tests/examples/liveFocus.spec.ts */
const node = (id: string) => ({ id, label: `項目 ${id}` })
describeRoving({
  ChptOrgChart: { component: ChptOrgChart, props: (ids) => ({ data: ids.map(node) }), item: '[data-node]', next: 'ArrowRight', prev: 'ArrowLeft' },
  ChptFishbone: {
    component: ChptFishbone,
    props: (ids) => ({ modelValue: { problem: '不良', categories: [{ id: 'c', label: '人', causes: ids.map((id) => ({ id, text: `原因 ${id}` })) }] } }),
    item: '[data-category], [data-cause]',
    next: 'ArrowDown',
    prev: 'ArrowUp',
  },
  ChptSwimlane: {
    component: ChptSwimlane,
    props: (ids) => ({ lanes: [{ id: 'l', label: '線' }], nodes: ids.map((id) => ({ ...node(id), lane: 'l' })), edges: ids.slice(1).map((id, i) => ({ from: ids[i], to: id })) }),
    item: '[data-node]',
    next: 'ArrowRight',
    prev: 'ArrowLeft',
  },
  ChptSortableList: { component: ChptSortableList, props: (ids) => ({ modelValue: ids.map(node) }), item: '[data-grip]', next: 'ArrowDown', prev: 'ArrowUp' },
})
