import { afterEach, describe, expect, it } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptFileList, { type FileListItem } from '@/components/library/ui/ChptFileList.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

const files: FileListItem[] = [
  { key: 'a', name: '外觀不良.jpg', size: 245_760, url: 'https://files.example.com/a.jpg', uploadedBy: '王小明', uploadedAt: Date.now() - 3_600_000 },
  { key: 'b', name: '8D 報告.pdf', size: 1_258_291, url: 'https://files.example.com/b.pdf' },
  { key: 'c', name: '量測數據.xlsx', size: 18_432, url: '/api/files/c' },
  { key: 'd', name: '惡意.html', url: 'javascript:alert(1)' },
  { key: 'e', name: '側面.png', url: 'https://files.example.com/e.png', thumbnail: 'https://files.example.com/e-thumb.png' },
]

function mountIt(props: Record<string, unknown> = {}) {
  const w = mount(ChptFileList, { props: { items: files, ...props }, attachTo: document.body })
  mounted.push(w)
  return w
}
const rows = (w: VueWrapper) => w.findAll('[data-file-item]')

describe('ChptFileList', () => {
  it('依類型顯示圖示或縮圖、檔名、類型與大小', () => {
    const w = mountIt()
    expect(w.find('ul').attributes('aria-label')).toBe('附件')
    expect(rows(w).map((r) => r.attributes('data-kind'))).toEqual(['image', 'pdf', 'sheet', 'other', 'image'])
    expect(rows(w)[0].find('img').attributes('src')).toBe('https://files.example.com/a.jpg')
    expect(rows(w)[0].find('img').attributes('alt')).toBe('')
    expect(rows(w)[4].find('img').attributes('src')).toBe('https://files.example.com/e-thumb.png')
    expect(rows(w)[1].find('img').exists()).toBe(false)
    expect(rows(w)[1].find('[data-file-meta]').text()).toContain('PDF · 1.2 MB')
    expect(rows(w)[0].find('[data-file-meta]').text()).toContain('王小明')
    expect(rows(w)[0].find('time').exists()).toBe(true)
  })

  it('下載連結帶檔名；不安全的網址不變成連結', () => {
    const w = mountIt()
    const link = rows(w)[2].find('[data-file-download]')
    expect(link.attributes('href')).toBe('/api/files/c')
    expect(link.attributes('download')).toBe('量測數據.xlsx')
    expect(link.attributes('aria-label')).toBe('下載 量測數據.xlsx')
    expect(rows(w)[3].find('[data-file-download]').exists()).toBe(false)
    expect(w.html()).not.toContain('javascript:')
  })

  it('圖片預覽開 ChptImageViewer（從點的那張開始）；PDF 在新分頁開；其他沒有預覽', async () => {
    const w = mountIt()
    expect(rows(w)[2].find('[data-file-preview]').exists()).toBe(false)
    const pdf = rows(w)[1].find('[data-file-preview]')
    expect(pdf.element.tagName).toBe('A')
    expect(pdf.attributes('target')).toBe('_blank')
    expect(pdf.attributes('rel')).toContain('noopener')

    await rows(w)[4].find('[data-file-preview]').trigger('click')
    await nextTick()
    expect(w.emitted('preview')![0]).toEqual([files[4], 4])
    const dialog = document.body.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    expect(dialog!.querySelector('img')!.getAttribute('src')).toBe('https://files.example.com/e.png')
  })

  it('刪除先在同一列確認：確認鈕取得焦點，Esc / 取消回到刪除鈕', async () => {
    const w = mountIt({ removable: true })
    await rows(w)[1].find('[data-file-remove]').trigger('click')
    await nextTick()
    const confirm = rows(w)[1].find('[data-file-confirm]')
    expect(confirm.exists()).toBe(true)
    expect(confirm.text()).toContain('確定刪除「8D 報告.pdf」？')
    expect(document.activeElement).toBe(confirm.find('[data-file-confirm-yes]').element)
    await confirm.trigger('keydown', { key: 'Escape' })
    await nextTick()
    expect(rows(w)[1].find('[data-file-confirm]').exists()).toBe(false)
    expect(document.activeElement).toBe(rows(w)[1].find('[data-file-remove]').element)
    expect(w.emitted('remove')).toBeUndefined()
  })

  it('確認後送出 remove，父層移除後焦點移到接著的檔案並報讀', async () => {
    const w = mountIt({ removable: true })
    await rows(w)[1].find('[data-file-remove]').trigger('click')
    await nextTick()
    await rows(w)[1].find('[data-file-confirm-yes]').trigger('click')
    expect(w.emitted('remove')![0]).toEqual([files[1], 1])
    await w.setProps({ items: files.filter((f) => f.key !== 'b') })
    await nextTick()
    await nextTick()
    expect(rows(w)).toHaveLength(4)
    expect(document.activeElement!.getAttribute('aria-label')).toBe('刪除 量測數據.xlsx')
    expect(w.find('[data-file-live]').text()).toBe('已刪除 8D 報告.pdf')
    // 刪的是最後一個：往前一個
    await rows(w)[3].find('[data-file-remove]').trigger('click')
    await nextTick()
    await rows(w)[3].find('[data-file-confirm-yes]').trigger('click')
    await w.setProps({ items: files.filter((f) => f.key !== 'b' && f.key !== 'e') })
    await nextTick()
    await nextTick()
    expect(document.activeElement!.getAttribute('aria-label')).toBe('刪除 惡意.html')
  })

  it('confirmRemove=false 直接送出；沒有檔案顯示空狀態', async () => {
    const w = mountIt({ removable: true, confirmRemove: false })
    await rows(w)[0].find('[data-file-remove]').trigger('click')
    expect(w.emitted('remove')![0][1]).toBe(0)
    await w.setProps({ items: [], emptyText: '尚未上傳' })
    expect(w.find('[data-file-empty]').text()).toBe('尚未上傳')
    expect(w.find('ul').exists()).toBe(false)
  })

  it('grid 版面與 actions 插槽', () => {
    const w = mount(ChptFileList, {
      props: { items: files.slice(0, 2), layout: 'grid' },
      slots: { actions: ({ item }: { item: FileListItem }) => h('button', { class: 'share', type: 'button' }, `分享 ${item.name}`) },
    })
    mounted.push(w)
    expect(w.find('ul').classes()).toContain('grid')
    expect(w.findAll('.share').map((b) => b.text())).toEqual(['分享 外觀不良.jpg', '分享 8D 報告.pdf'])
    // grid 不顯示上傳者（空間不夠）
    expect(rows(w)[0].find('[data-file-meta]').text()).not.toContain('王小明')
  })

  it('英文語系', () => {
    const w = mount(ChptConfigProvider, { props: { locale: enUS }, slots: { default: () => h(ChptFileList, { items: files.slice(1, 3), removable: true }) } })
    mounted.push(w)
    expect(w.find('ul').attributes('aria-label')).toBe('Attachments')
    expect(w.find('[data-file-meta]').text()).toContain('PDF')
    expect(w.findAll('[data-file-meta]')[1].text()).toContain('Spreadsheet')
    expect(w.find('[data-file-remove]').attributes('aria-label')).toBe('Delete 8D 報告.pdf')
  })
})
