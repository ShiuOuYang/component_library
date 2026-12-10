import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { mount, type VueWrapper } from '@vue/test-utils'
import ChptQualificationGate from '@/components/library/ui/ChptQualificationGate.vue'
import { clearAnnouncements } from '@/components/library/shared/useAnnouncer'
import type { QualificationResult } from '@/components/library/shared/qualification'

const DAY = 86_400_000
const now = Date.UTC(2026, 11, 10, 8)
const polite = () => document.querySelector<HTMLElement>('[data-chpt-announcer="polite"]')?.textContent ?? ''
const assertive = () => document.querySelector<HTMLElement>('[data-chpt-announcer="assertive"]')?.textContent ?? ''

const requirements = [
  { skill: 'solder', name: 'Soldering' },
  { skill: 'esd', name: 'ESD', level: 1 },
  { skill: 'aoi', name: 'AOI', required: false },
]
const amy = { id: 'E001', name: 'Amy' }
const amySkills = { solder: { level: 3, expiresAt: now + 200 * DAY }, esd: { level: 1, expiresAt: now + 400 * DAY }, aoi: 3 }

let wrapper: VueWrapper | null = null
beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  wrapper?.unmount()
  wrapper = null
  clearAnnouncements()
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function mountGate(props: Record<string, unknown> = {}) {
  wrapper = mount(ChptQualificationGate, { props: { requirements, now, sound: false, ...props }, attachTo: document.body })
  return wrapper
}
const state = () => wrapper!.get('[data-chpt-qualification-gate]').attributes('data-state')
const itemStatus = (skill: string) => wrapper!.get(`[data-qual-item="${skill}"]`).attributes('data-status')

describe('ChptQualificationGate', () => {
  it('asks for a badge when nobody is signed in', () => {
    mountGate()
    expect(state()).toBe('idle')
    expect(wrapper!.find('[data-qual-empty]').exists()).toBe(true)
    expect(wrapper!.find('[data-qual-banner]').exists()).toBe(false)
    expect(wrapper!.findAll('[data-qual-item]')).toHaveLength(3)
    expect(wrapper!.find('[data-qual-confirm]').exists()).toBe(false)
  })

  it('passes a qualified operator and emits confirm', async () => {
    mountGate({ operator: amy, skills: amySkills, station: 'SMT-3' })
    expect(state()).toBe('ok')
    expect(wrapper!.get('[data-qual-station]').text()).toContain('SMT-3')
    expect(itemStatus('solder')).toBe('ok')
    await wrapper!.get('[data-qual-confirm]').trigger('click')
    const confirm = wrapper!.emitted('confirm') as [QualificationResult][]
    expect(confirm[0][0].status).toBe('ok')
    vi.advanceTimersByTime(200)
    expect(polite()).toContain('Amy')
  })

  it('blocks on missing, low or expired skills and offers override', async () => {
    mountGate({
      operator: { id: 'E002', name: 'Ben' },
      skills: { solder: 2, esd: { level: 1, expiresAt: now - DAY } },
      allowOverride: true,
    })
    expect(state()).toBe('blocked')
    expect(itemStatus('solder')).toBe('low')
    expect(itemStatus('esd')).toBe('expired')
    expect(itemStatus('aoi')).toBe('missing')
    const msg = wrapper!.get('[data-qual-message]').text()
    expect(msg).toContain('Soldering')
    expect(msg).toContain('ESD')
    expect(msg).not.toContain('AOI')
    expect(wrapper!.get('[data-qual-confirm]').attributes('disabled')).toBeDefined()
    await wrapper!.get('[data-qual-override]').trigger('click')
    expect(wrapper!.emitted('override')).toHaveLength(1)
    expect(wrapper!.emitted('confirm')).toBeUndefined()
    vi.advanceTimersByTime(200)
    expect(assertive()).toContain('Ben')
  })

  it('warns about certificates that expire soon', () => {
    mountGate({ operator: amy, skills: { ...amySkills, solder: { level: 3, expiresAt: now + 3 * DAY } } })
    expect(state()).toBe('warn')
    expect(itemStatus('solder')).toBe('expiring')
    expect(wrapper!.get('[data-qual-item="solder"]').text()).toMatch(/3/)
    expect(wrapper!.get('[data-qual-confirm]').attributes('disabled')).toBeUndefined()
  })

  it('emits change when the operator or time changes', async () => {
    mountGate()
    expect((wrapper!.emitted('change') as [QualificationResult][]).length).toBe(1)
    await wrapper!.setProps({ operator: amy, skills: amySkills })
    const changes = wrapper!.emitted('change') as [QualificationResult][]
    expect(changes.at(-1)![0].status).toBe('ok')
    await wrapper!.setProps({ now: now + 201 * DAY })
    await nextTick()
    expect(state()).toBe('blocked')
    expect((wrapper!.emitted('change') as [QualificationResult][]).at(-1)![0].blocking[0].status).toBe('expired')
  })

  it('hides actions when disabled', () => {
    mountGate({ operator: amy, skills: amySkills, disabled: true })
    expect(wrapper!.find('[data-qual-confirm]').exists()).toBe(false)
  })
})
