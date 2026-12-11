import { describe, expect, it } from 'vitest'
import { allProgramsPass, compareProgram, lastProgramCheck, parseProgramCode, programStatus, type ProgramCheckRecord, type ProgramRequirement } from '@/components/library/shared/programCheck'

const reqs: ProgramRequirement[] = [
  { machine: 'M1', program: 'PCB-A', rev: 'C' },
  { machine: 'M2', program: 'PCB-B' },
]
const rec = (machine: string, program: string, rev: string | undefined, result: 'pass' | 'fail', at: number): ProgramCheckRecord => ({
  id: `${machine}${at}`,
  machine,
  program,
  ...(rev ? { rev } : {}),
  loadedProgram: program,
  result,
  at,
})

describe('programCheck', () => {
  it('parseProgramCode', () => {
    expect(parseProgramCode('PCB-A@C')).toEqual({ program: 'PCB-A', rev: 'C' })
    expect(parseProgramCode('PCB-A|C')).toEqual({ program: 'PCB-A', rev: 'C' })
    expect(parseProgramCode(' PCB-A ')).toEqual({ program: 'PCB-A' })
    expect(parseProgramCode('@C')).toBeNull()
  })

  it('compareProgram', () => {
    expect(compareProgram(reqs[0]!, { program: 'pcb-a', rev: 'c' })).toBeNull()
    expect(compareProgram(reqs[0]!, { program: 'PCB-A', rev: 'B' })).toBe('rev')
    expect(compareProgram(reqs[0]!, { program: 'PCB-A' })).toBe('rev')
    expect(compareProgram(reqs[0]!, { program: 'PCB-X', rev: 'C' })).toBe('program')
    expect(compareProgram(reqs[1]!, { program: 'PCB-B', rev: 'Z' })).toBeNull()
  })

  it('status: unchecked, pass, fail, stale; last record wins', () => {
    expect(programStatus([], reqs[0]!)).toBe('unchecked')
    const list = [rec('M1', 'PCB-A', 'C', 'fail', 1), rec('M1', 'PCB-A', 'C', 'pass', 2)]
    expect(lastProgramCheck(list, 'm1')?.at).toBe(2)
    expect(programStatus(list, reqs[0]!)).toBe('pass')
    expect(programStatus([list[0]!], reqs[0]!)).toBe('fail')
    expect(programStatus(list, { ...reqs[0]!, rev: 'D' })).toBe('stale')
    expect(programStatus([rec('M2', 'PCB-B', undefined, 'pass', 1)], reqs[1]!)).toBe('pass')
  })

  it('allProgramsPass needs every machine passed', () => {
    const list = [rec('M1', 'PCB-A', 'C', 'pass', 1)]
    expect(allProgramsPass(list, reqs)).toBe(false)
    expect(allProgramsPass([...list, rec('M2', 'PCB-B', undefined, 'pass', 2)], reqs)).toBe(true)
    expect(allProgramsPass(list, [])).toBe(false)
  })
})
