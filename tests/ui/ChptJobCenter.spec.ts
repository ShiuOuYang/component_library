import { afterEach, describe, expect, it } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import ChptJobCenter from '@/components/library/ui/ChptJobCenter.vue'
import ChptConfigProvider from '@/components/library/ui/ChptConfigProvider.vue'
import { enUS } from '@/components/library/shared/locale'
import { createJobCenter, type BackgroundJobContext, type JobCenter } from '@/components/library/shared/useBackgroundJobs'

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((w) => w.unmount())
  document.body.innerHTML = ''
})

function mountCenter(center: JobCenter, props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
  const w = mount(ChptJobCenter, { props: { center, open: true, ...props }, slots, attachTo: document.body })
  mounted.push(w)
  return w
}

function controllable() {
  let ctx!: BackgroundJobContext
  let resolve!: (v: unknown) => void
  let reject!: (e: unknown) => void
  const run = (c: BackgroundJobContext) => {
    ctx = c
    return new Promise((res, rej) => {
      resolve = res
      reject = rej
    })
  }
  return { run, ctx: () => ctx, resolve: (v?: unknown) => resolve(v), reject: (e: unknown) => reject(e) }
}

const q = (sel: string) => document.querySelector<HTMLElement>(sel)
const qa = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel))

describe('ChptJobCenter', () => {
  it('按鈕：名稱含進行中數量、徽章、外圈進度；面板列出作業狀態與進度條', async () => {
    const center = createJobCenter({ concurrency: 1 })
    const a = controllable()
    center.start({ title: '匯出工單', run: a.run })
    center.start({ title: '產生月報', run: () => new Promise(() => {}) })
    const w = mountCenter(center)
    const trigger = w.find('[data-job-trigger]')
    expect(trigger.attributes('aria-label')).toBe('背景作業，2 個進行中')
    expect(w.find('[data-job-badge]').text()).toBe('2')
    a.ctx().progress(40, '第 2 / 5 頁')
    await nextTick()
    expect(w.find('[data-job-ring]').exists()).toBe(true)
    expect(qa('[data-job-status]').map((e) => e.textContent!.trim())).toEqual(['排隊中', '處理中 40% · 第 2 / 5 頁'])
    const bars = qa('[data-job-progress]')
    expect(bars[1].getAttribute('aria-valuenow')).toBe('40')
    expect(bars[1].getAttribute('aria-label')).toBe('匯出工單的進度')
    expect(bars[0].hasAttribute('aria-valuenow')).toBe(false)
  })

  it('完成 / 失敗時報讀並顯示對應按鈕；取消、重試、移除、清除已完成', async () => {
    const center = createJobCenter({ concurrency: 2 })
    const a = controllable()
    const b = controllable()
    center.start({ title: 'A', run: a.run })
    const idB = center.start({ title: 'B', run: b.run })
    const w = mountCenter(center)
    a.resolve('ok')
    b.reject(new Error('連線逾時'))
    await flushPromises()
    expect(w.find('[data-job-live]').text()).toBe('失敗：B. 已完成：A')
    const rowB = () => q(`[data-job-item="${idB}"]`)!
    expect(rowB().dataset.status).toBe('error')
    expect(rowB().querySelector('[data-job-status]')!.textContent!.trim()).toBe('失敗 · 連線逾時')
    expect(rowB().querySelector('[data-job-retry]')).not.toBeNull()
    expect(w.find('[data-job-trigger]').attributes('aria-label')).toBe('背景作業')
    expect(w.find('[data-job-badge]').exists()).toBe(false)

    // 重試：B 回到處理中，焦點留在同一列的按鈕（取消）
    ;(rowB().querySelector('[data-job-retry]') as HTMLElement).click()
    await flushPromises()
    expect(rowB().dataset.status).toBe('running')
    expect(document.activeElement).toBe(rowB().querySelector('[data-job-cancel]'))
    ;(rowB().querySelector('[data-job-cancel]') as HTMLElement).click()
    await flushPromises()
    expect(rowB().dataset.status).toBe('cancelled')

    // 移除 A 後焦點移到下一列
    const rows = qa('[data-job-item]')
    expect(rows.map((r) => r.dataset.status)).toEqual(['cancelled', 'success'])
    ;(rows[1].querySelector('[data-job-dismiss]') as HTMLElement).click()
    await flushPromises()
    expect(qa('[data-job-item]').length).toBe(1)
    expect(document.activeElement).toBe(q('[data-job-item]')!.querySelector('button'))

    ;(q('[data-job-clear]') as HTMLElement).click()
    await flushPromises()
    expect(q('[data-job-empty]')!.textContent!.trim()).toBe('目前沒有背景作業')
    expect(document.activeElement?.textContent).toBe('背景作業')
  })

  it('actions 插槽拿得到 job；不能取消的作業沒有取消按鈕；英文語系', async () => {
    const center = createJobCenter()
    center.start({ title: 'Report', run: () => 'r.xlsx', meta: { file: 'r.xlsx' } })
    center.start({ title: 'Sync', run: () => new Promise(() => {}), cancellable: false })
    await flushPromises()
    const w = mount(
      {
        render: () =>
          h(ChptConfigProvider, { locale: enUS }, () =>
            h(ChptJobCenter, { center, open: true }, { actions: ({ job }: { job: { status: string; meta: { file?: string } } }) => (job.status === 'success' ? h('a', { href: '#', 'data-download': '' }, job.meta.file) : null) }),
          ),
      },
      { attachTo: document.body },
    )
    mounted.push(w)
    await nextTick()
    expect(w.find('[data-job-trigger]').attributes('aria-label')).toBe('Background jobs, 1 in progress')
    expect(q('[data-download]')!.textContent).toBe('r.xlsx')
    const [sync, report] = qa('[data-job-item]')
    expect(sync.querySelector('[data-job-cancel]')).toBeNull()
    expect(report.querySelector('[data-job-dismiss]')!.getAttribute('aria-label')).toBe('Remove: Report')
    expect(sync.querySelector('[data-job-status]')!.textContent!.trim()).toBe('Running 0%')
  })
})
