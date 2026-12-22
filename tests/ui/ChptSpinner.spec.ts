import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import ChptSpinner from '@/components/library/ui/ChptSpinner.vue'
import type { ColorVariant } from '@/components/library'

/** 載入圖示：只在 loading 時出現；color 決定圖示的顏色（原本宣告了卻沒有作用） */

const show = (props: Record<string, unknown> = {}) => mount(ChptSpinner, { props: { loading: true, ...props } })
const icon = (props: Record<string, unknown> = {}) => show(props).find('svg').classes()

describe('ChptSpinner', () => {
  it('loading 為 false 時不渲染；有文字時文字就是無障礙名稱', async () => {
    const w = show({ text: '讀取中' })
    expect(w.find('[role="status"]').attributes('aria-label')).toBe('讀取中')
    await w.setProps({ loading: false })
    expect(w.find('svg').exists()).toBe(false)
  })

  it('沒有給 color：不加顏色 class，圖示跟著外層的文字顏色', () => {
    expect(icon()).toEqual(['animate-spin'])
  })

  it('語意名稱對應到主題的文字顏色，每一種都不同', () => {
    const names: ColorVariant[] = ['primary', 'secondary', 'success', 'warning', 'danger', 'info', 'dark', 'light']
    expect(icon({ color: 'success' })).toEqual(['animate-spin', 'text-success'])
    expect(icon({ color: 'primary' })).toContain('text-accent')
    expect(new Set(names.map((color) => icon({ color }).join(' '))).size).toBe(names.length)
  })

  it('其他字串直接當 class', () => {
    expect(icon({ color: 'text-purple-500' })).toEqual(['animate-spin', 'text-purple-500'])
  })
})
