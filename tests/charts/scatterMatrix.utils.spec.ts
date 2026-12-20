import { describe, expect, it } from 'vitest'
import {
  brushIndices,
  columnBins,
  inferMatrixFields,
  matrixColumns,
  matrixStep,
  pairCorrelation,
  strongestPair,
} from '@/components/library/charts/utils/scatterMatrix'

const DATA = [
  { id: 'a', x: 1, y: 2, z: 5 },
  { id: 'b', x: 2, y: 4, z: 3 },
  { id: 'c', x: 3, y: 6, z: 4 },
  { id: 'd', x: 4, y: 8, z: 1 },
  { id: 'e', x: 5, y: null, z: 2 },
]

describe('scatterMatrix', () => {
  it('推測數值欄位、欄位值與範圍（缺值為 null、全部相同時留邊）', () => {
    expect(inferMatrixFields(DATA).map((f) => f.key)).toEqual(['x', 'y', 'z'])
    expect(inferMatrixFields(DATA, ['z']).map((f) => f.key)).toEqual(['x', 'y'])
    expect(inferMatrixFields([])).toEqual([])
    const cols = matrixColumns(DATA, [{ key: 'x', label: '溫度', unit: '°C' }, { key: 'y' }])
    expect(cols[0]).toMatchObject({ key: 'x', label: '溫度', unit: '°C', extent: [1, 5] })
    expect(cols[1].label).toBe('y')
    expect(cols[1].values).toEqual([2, 4, 6, 8, null])
    expect(matrixColumns([{ k: 3 }, { k: 3 }], [{ key: 'k' }])[0].extent[0]).toBeCloseTo(2.7)
  })

  it('相關係數只算兩欄都有值的列（少於 3 筆為 null）；最強的一對；分箱', () => {
    const [x, y, z] = matrixColumns(DATA, [{ key: 'x' }, { key: 'y' }, { key: 'z' }])
    const xy = pairCorrelation(x, y)
    expect(xy.n).toBe(4)
    expect(xy.r).toBeCloseTo(1)
    expect(pairCorrelation(x, z).r).toBeLessThan(0)
    const few = matrixColumns(DATA.slice(0, 2), [{ key: 'x' }, { key: 'y' }])
    expect(pairCorrelation(few[0], few[1])).toEqual({ r: null, n: 2 })
    expect(strongestPair([x, y, z])).toMatchObject({ a: 'x', b: 'y' })
    const bins = columnBins(x, 4)
    expect(bins).toHaveLength(4)
    expect(bins.map((b) => b.count)).toEqual([1, 1, 1, 2])
    expect(bins[0].x0).toBe(1)
    expect(bins[3].x1).toBe(5)
  })

  it('框選範圍（反向也可）；缺值的列不算；鍵盤在格子間移動', () => {
    const cols = matrixColumns(DATA, [{ key: 'x' }, { key: 'y' }, { key: 'z' }])
    expect(brushIndices(cols, { x: 'x', y: 'y', x0: 1.5, x1: 5, y0: 0, y1: 100 })).toEqual([1, 2, 3])
    expect(brushIndices(cols, { x: 'x', y: 'z', x0: 5, x1: 3, y0: 5, y1: 1 })).toEqual([2, 3, 4])
    expect(brushIndices(cols, { x: 'x', y: 'nope', x0: 0, x1: 9, y0: 0, y1: 9 })).toEqual([])
    expect(matrixStep(3, 1, 0, 'up')).toEqual({ row: 0, col: 0 })
    expect(matrixStep(3, 0, 0, 'up')).toEqual({ row: 0, col: 0 })
    expect(matrixStep(3, 1, 2, 'right')).toEqual({ row: 1, col: 2 })
    expect(matrixStep(3, 1, 1, 'down')).toEqual({ row: 2, col: 1 })
    expect(matrixStep(3, 1, 1, 'left')).toEqual({ row: 1, col: 0 })
    expect(matrixStep(3, 1, 1, 'first')).toEqual({ row: 0, col: 0 })
    expect(matrixStep(3, 0, 0, 'last')).toEqual({ row: 2, col: 2 })
    expect(matrixStep(0, 1, 1, 'down')).toEqual({ row: 0, col: 0 })
  })
})
