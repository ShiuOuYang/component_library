import { describe, expect, it } from 'vitest'
import { carrierContents, carrierOfSerial, checkBind, summarizeCarriers, unbindWhere, type CarrierBinding } from '@/components/library/shared/carrierBind'

const b = (id: string, carrier: string, serial: string, at: number, unboundAt?: number): CarrierBinding => ({ id, carrier, serial, at, ...(unboundAt !== undefined ? { unboundAt } : {}) })
const list = [b('2', 'TR-1', 'S2', 20), b('1', 'TR-1', 'S1', 10), b('3', 'TR-2', 'S3', 30), b('0', 'TR-2', 'S0', 5, 6)]

describe('carrierBind', () => {
  it('carrierContents lists active bindings, oldest first', () => {
    expect(carrierContents(list, 'tr-1').map((x) => x.serial)).toEqual(['S1', 'S2'])
    expect(carrierContents(list, 'TR-2').map((x) => x.serial)).toEqual(['S3'])
    expect(carrierContents(list, 'TR-9')).toEqual([])
  })

  it('carrierOfSerial ignores unbound records', () => {
    expect(carrierOfSerial(list, ' s3 ')?.carrier).toBe('TR-2')
    expect(carrierOfSerial(list, 'S0')).toBeNull()
  })

  it('checkBind: duplicate, elsewhere, full, ok', () => {
    expect(checkBind(list, 'TR-1', 'S1', 0)).toBe('duplicate')
    expect(checkBind(list, 'TR-1', 'S3', 0)).toBe('elsewhere')
    expect(checkBind(list, 'TR-1', 'S9', 2)).toBe('full')
    expect(checkBind(list, 'TR-1', 'S9', 3)).toBeNull()
    expect(checkBind(list, 'TR-1', 'S9', 0)).toBeNull()
    expect(checkBind(list, 'TR-2', 'S0', 1)).toBe('full')
  })

  it('unbindWhere marks matching active bindings only', () => {
    const { next, removed } = unbindWhere(list, (x) => x.carrier === 'TR-2', 99)
    expect(removed.map((x) => x.id)).toEqual(['3'])
    expect(next.find((x) => x.id === '3')!.unboundAt).toBe(99)
    expect(next.find((x) => x.id === '0')!.unboundAt).toBe(6)
    expect(next.find((x) => x.id === '1')).toBe(list[1])
  })

  it('summarizeCarriers counts carriers in use and bound serials', () => {
    expect(summarizeCarriers(list)).toEqual({ carriers: 2, serials: 3 })
    expect(summarizeCarriers([])).toEqual({ carriers: 0, serials: 0 })
  })
})
