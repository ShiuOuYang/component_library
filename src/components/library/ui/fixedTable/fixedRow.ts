import { defineComponent, h, renderSlot, toDisplayString, type PropType } from 'vue'
import type { RowSlots } from '../../shared/useRowSlots'
import type { ChptFixedTableColumn, ChptFixedTableRow } from '../ChptFixedTable.vue'

/** 要畫的一欄 */
export interface ShownColumn {
  column: ChptFixedTableColumn
  /** 固定著的，離左邊多遠（px）；沒有固定的是 0 */
  left: number
}

/** 這一格的文字 */
export const cellText = (column: ChptFixedTableColumn, row: ChptFixedTableRow): string =>
  toDisplayString(column.format ? column.format(row[column.dataIndex]) : row[column.dataIndex])

/**
 * ChptFixedTable 的一列。
 *
 * ✅ 一列一個元件：打字、捲動、打開篩選時，畫過的列不用再比一次
 */
export const FixedRow = defineComponent({
  name: 'FixedRow',
  props: {
    row: { type: Object as PropType<ChptFixedTableRow>, required: true },
    /** 第幾列 */
    index: { type: Number, required: true },
    columns: { type: Array as PropType<readonly ShownColumn[]>, required: true },
    cellClass: { type: String, required: true },
    /** 外面給的 `td-欄位` 插槽 */
    from: { type: Object as PropType<RowSlots>, required: true },
  },
  setup(props) {
    const plain = (column: ChptFixedTableColumn) =>
      h('div', { class: 'text-center text-content-primary whitespace-nowrap leading-tight py-0.5' }, cellText(column, props.row))
    function cell({ column, left }: ShownColumn) {
      const { slots } = props.from
      const name = `td-${column.dataIndex}`
      const content = slots[name] ? renderSlot(slots, name, { column, row: props.row, rowIndex: props.index }, () => [plain(column)]) : plain(column)
      return h(
        'td',
        {
          key: column.dataIndex,
          class: ['p-0', column.defaultFixed ? 'sticky left-0 bg-surface-primary z-10' : '', props.cellClass],
          style: { width: `${column.width}px`, left: `${left}px` },
        },
        [content]
      )
    }
    return () => h('tr', { class: 'hover:bg-surface-secondary' }, props.columns.map(cell))
  },
})
