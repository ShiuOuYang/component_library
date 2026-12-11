import { describe, expect, it } from 'vitest'
import { completeTask, findTaskByItem, normalizeCode, openTasksAt, reopenTask, sameCode, sortByLocation } from '@/components/library/shared/putaway'

const tasks = [
  { id: '1', item: 'P-100', location: 'A-10' },
  { id: '2', item: 'P-200', location: 'A-02' },
  { id: '3', item: 'P-300', location: 'a-02' },
]

describe('putaway', () => {
  it('normalizes and compares codes', () => {
    expect(normalizeCode(' a 01 ')).toBe('A01')
    expect(sameCode('a-02', 'A-02 ')).toBe(true)
  })

  it('finds tasks and completes / reopens them', () => {
    expect(findTaskByItem(tasks, 'p-200')?.id).toBe('2')
    expect(openTasksAt(tasks, 'A-02').map((x) => x.id)).toEqual(['2', '3'])
    const done = completeTask(tasks, '2', 'A-02', 1000)
    expect(done[1]).toMatchObject({ done: true, doneAt: 1000, actualLocation: 'A-02' })
    expect(tasks[1]).not.toHaveProperty('done')
    expect(openTasksAt(done, 'A-02').map((x) => x.id)).toEqual(['3'])
    expect(reopenTask(done, '2')[1]).toEqual({ id: '2', item: 'P-200', location: 'A-02' })
  })

  it('prefers open tasks with the same item and sorts by location naturally', () => {
    const dup = [{ id: 'a', item: 'X', location: 'B-1', done: true }, { id: 'b', item: 'X', location: 'B-2' }]
    expect(findTaskByItem(dup, 'x')?.id).toBe('b')
    expect(sortByLocation(tasks).map((x) => x.location)).toEqual(['A-02', 'a-02', 'A-10'])
  })
})
