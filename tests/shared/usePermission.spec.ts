import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick, ref, withDirectives } from 'vue'
import { createPermission, matchPermission, providePermission, usePermission, type PermissionChecker } from '@/components/library/shared/usePermission'
import ChptCan from '@/components/library/ui/ChptCan.vue'
import { vCan } from '@/components/library/ui/vCan'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

/** provider 包一層，child 在裡面 */
function withProvider(source: Parameters<typeof providePermission>[0], child: () => unknown) {
  const Child = { setup: () => child }
  const w = mount(
    {
      setup() {
        providePermission(source)
        return () => h(Child)
      },
    },
    { attachTo: document.body },
  )
  mounted.push(w)
  return w
}

describe('matchPermission / createPermission', () => {
  it('完全相符、各層萬用字元、* 全部', () => {
    const g = new Set(['order:view', 'report:*'])
    expect(matchPermission(g, 'order:view')).toBe(true)
    expect(matchPermission(g, 'order:edit')).toBe(false)
    expect(matchPermission(g, 'report:export')).toBe(true)
    expect(matchPermission(g, 'report:export:pdf')).toBe(true)
    expect(matchPermission(g, 'reports:export')).toBe(false)
    expect(matchPermission(new Set(['*']), 'anything:at:all')).toBe(true)
    expect(matchPermission(new Set(['a.*']), 'a.b', '.')).toBe(true)
    expect(matchPermission(g, '')).toBe(true)
  })

  it('any / all、空需求、自訂函式、角色展開與 hasRole', () => {
    const c = createPermission({ permissions: ['order:view'], roles: ['qc'], rolePermissions: { qc: ['inspect:*'], admin: ['*'] } })
    expect(c.can(['order:edit', 'order:view'])).toBe(true)
    expect(c.can(['order:edit', 'order:view'], 'all')).toBe(false)
    expect(c.can(['order:view', 'inspect:sign'], 'all')).toBe(true)
    expect(c.can([])).toBe(true)
    expect(c.can('')).toBe(true)
    expect(c.can((x) => x.hasRole('qc') && x.can('order:view'))).toBe(true)
    expect(c.hasRole('admin')).toBe(false)
    expect(c.hasRole(['admin', 'qc'])).toBe(true)
    expect([...c.granted.value].sort()).toEqual(['inspect:*', 'order:view'])
  })

  it('權限是 ref 時即時更新；原型上的鍵不算角色', () => {
    const perms = ref<string[] | null>(null)
    const roles = ref(['toString'])
    const c = createPermission({ permissions: perms, roles, rolePermissions: { admin: ['*'] } })
    expect(c.can('order:view')).toBe(false)
    perms.value = ['order:view']
    expect(c.can('order:view')).toBe(true)
    roles.value = ['admin']
    expect(c.can('x:y')).toBe(true)
  })
})

describe('providePermission / usePermission', () => {
  it('子元件拿到同一個 checker；也可以傳入既有 checker', () => {
    const shared = createPermission({ permissions: ['a'] })
    let got: PermissionChecker | null = null
    withProvider(shared, () => {
      got ??= usePermission()
      return null
    })
    expect(got).toBe(shared)
  })

  it('沒有 provider：一律沒有權限並提醒一次', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const w = mount({ setup: () => () => h(ChptCan, { permission: 'a' }, () => h('b', 'yes')) })
    mounted.push(w)
    expect(w.text()).toBe('')
    expect(usePermission().can('a')).toBe(false)
    expect(warn.mock.calls.length).toBeLessThanOrEqual(1)
    warn.mockRestore()
  })
})

describe('ChptCan', () => {
  it('有權限才渲染；沒有時顯示 fallback；權限改變即時切換', async () => {
    const perms = ref(['order:view'])
    const w = withProvider({ permissions: perms }, () =>
      h(ChptCan, { permission: 'order:delete' }, { default: () => h('button', '刪除'), fallback: () => h('span', '沒有刪除權限') }),
    )
    expect(w.find('button').exists()).toBe(false)
    expect(w.text()).toBe('沒有刪除權限')
    perms.value = ['order:*']
    await nextTick()
    expect(w.find('button').text()).toBe('刪除')
  })

  it('all、role、not', () => {
    const w = withProvider({ permissions: ['a'], roles: ['qc'] }, () => [
      h(ChptCan, { permission: ['a', 'b'] }, () => h('i', { id: 'any' })),
      h(ChptCan, { permission: ['a', 'b'], all: true }, () => h('i', { id: 'all' })),
      h(ChptCan, { role: 'qc' }, () => h('i', { id: 'role' })),
      h(ChptCan, { role: 'admin', permission: 'a' }, () => h('i', { id: 'role-and-perm' })),
      h(ChptCan, { permission: 'b', not: true }, () => h('i', { id: 'not' })),
    ])
    expect(['any', 'all', 'role', 'role-and-perm', 'not'].filter((id) => w.find(`#${id}`).exists())).toEqual(['any', 'role', 'not'])
  })
})

describe('v-can', () => {
  it('沒權限隱藏（保留原本的 display），權限改變即時還原', async () => {
    const perms = ref<string[]>([])
    const w = withProvider({ permissions: perms }, () => withDirectives(h('div', { id: 'x', style: 'display: flex' }), [[vCan, 'order:edit']]))
    const el = w.find('#x').element as HTMLElement
    expect(el.style.display).toBe('none')
    expect(el.hasAttribute('data-can-denied')).toBe(true)
    perms.value = ['order:edit']
    await nextTick()
    expect(el.style.display).toBe('flex')
    expect(el.hasAttribute('data-can-denied')).toBe(false)
  })

  it('v-can:disable：按鈕設 disabled、其他元素設 inert；不動原本就停用的', async () => {
    const perms = ref<string[]>([])
    const w = withProvider({ permissions: perms }, () => [
      withDirectives(h('button', { id: 'b' }, 'edit'), [[vCan, 'order:edit', 'disable']]),
      withDirectives(h('button', { id: 'pre', disabled: true }, 'pre'), [[vCan, 'order:edit', 'disable']]),
      withDirectives(h('a', { id: 'a', href: '#' }, 'link'), [[vCan, 'order:edit', 'disable']]),
    ])
    const b = w.find('#b').element
    const a = w.find('#a').element
    const pre = w.find('#pre').element
    expect(b.hasAttribute('disabled')).toBe(true)
    expect(b.getAttribute('aria-disabled')).toBe('true')
    expect(a.hasAttribute('inert')).toBe(true)
    expect((b as HTMLElement).style.display).toBe('')
    perms.value = ['order:edit']
    await nextTick()
    expect(b.hasAttribute('disabled')).toBe(false)
    expect(b.hasAttribute('aria-disabled')).toBe(false)
    expect(a.hasAttribute('inert')).toBe(false)
    expect(pre.hasAttribute('disabled')).toBe(true)
  })

  it('.all 修飾字；binding 改變時重新判斷', async () => {
    const need = ref<string[]>(['a', 'b'])
    const w = withProvider({ permissions: ['a'] }, () => withDirectives(h('div', { id: 'x' }), [[vCan, need.value, undefined, { all: true }]]))
    const el = w.find('#x').element as HTMLElement
    expect(el.style.display).toBe('none')
    need.value = ['a']
    await nextTick()
    expect(el.style.display).toBe('')
  })
})
