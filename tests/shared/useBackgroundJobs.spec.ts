import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { h } from 'vue'
import { createJobCenter, provideJobCenter, useBackgroundJobs, type BackgroundJobContext } from '@/components/library/shared/useBackgroundJobs'

/** 手動控制完成時機的作業 */
function deferred<T = string>() {
  let resolve!: (v: T) => void
  let reject!: (e: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  let ctx!: BackgroundJobContext
  const run = vi.fn((c: BackgroundJobContext) => {
    ctx = c
    return promise
  })
  return { run, resolve, reject, ctx: () => ctx }
}

describe('createJobCenter', () => {
  it('同時執行數量有上限，其餘排隊；完成後接著跑下一個；新的在前', async () => {
    const center = createJobCenter({ concurrency: 2 })
    const a = deferred()
    const b = deferred()
    const c = deferred()
    const onSuccess = vi.fn()
    const ida = center.start({ title: 'A', run: a.run, onSuccess })
    center.start({ title: 'B', run: b.run })
    const idc = center.start({ title: 'C', run: c.run })
    expect(center.jobs.map((j) => `${j.title}:${j.status}`)).toEqual(['C:queued', 'B:running', 'A:running'])
    expect(center.activeCount.value).toBe(3)
    expect(c.run).not.toHaveBeenCalled()

    a.ctx().progress(40, '第 2 / 5 頁')
    b.ctx().progress(null)
    expect(center.get(ida)?.progress).toBe(40)
    expect(center.get(ida)?.message).toBe('第 2 / 5 頁')
    // 只算有確定進度的
    expect(center.overallProgress.value).toBe(40)

    a.resolve('file.xlsx')
    await flushPromises()
    expect(center.get(ida)).toMatchObject({ status: 'success', progress: 100, result: 'file.xlsx' })
    expect(onSuccess).toHaveBeenCalledWith('file.xlsx', center.get(ida))
    expect(c.run).toHaveBeenCalledTimes(1)
    expect(center.get(idc)?.status).toBe('running')
    expect(center.activeCount.value).toBe(2)
  })

  it('失敗：記下錯誤訊息、呼叫 onError；重試用同一個 run 重新排隊並移到最前面', async () => {
    const center = createJobCenter()
    let calls = 0
    const onError = vi.fn()
    const id = center.start({
      title: '匯入',
      message: '準備中',
      run: async () => {
        calls++
        if (calls === 1) throw new Error('第 12 列格式錯誤')
        return 'ok'
      },
      onError,
    })
    center.start({ title: '其他', run: () => 'x' })
    await flushPromises()
    expect(center.get(id)).toMatchObject({ status: 'error', message: '第 12 列格式錯誤' })
    expect(onError).toHaveBeenCalledTimes(1)
    expect(center.jobs[0].title).toBe('其他')
    center.retry(id)
    expect(center.jobs[0].id).toBe(id)
    expect(center.get(id)?.message).toBe('準備中')
    await flushPromises()
    expect(center.get(id)).toMatchObject({ status: 'success', result: 'ok', error: undefined })
  })

  it('取消執行中的作業：signal 觸發、立刻釋放名額，run 之後的結果被忽略；取消排隊中的直接移出佇列', async () => {
    const center = createJobCenter({ concurrency: 1 })
    const a = deferred()
    const b = deferred()
    const ida = center.start({ title: 'A', run: a.run })
    const idb = center.start({ title: 'B', run: b.run })
    const signal = a.ctx().signal
    center.cancel(ida)
    expect(signal.aborted).toBe(true)
    expect(center.get(ida)?.status).toBe('cancelled')
    expect(center.get(idb)?.status).toBe('running')
    a.resolve('late')
    a.ctx().progress(90)
    await flushPromises()
    expect(center.get(ida)).toMatchObject({ status: 'cancelled', result: undefined, progress: 0 })

    const c = deferred()
    const idc = center.start({ title: 'C', run: c.run })
    center.cancel(idc)
    expect(center.get(idc)?.status).toBe('cancelled')
    b.resolve('b')
    await flushPromises()
    expect(c.run).not.toHaveBeenCalled()
    expect(center.activeCount.value).toBe(0)
  })

  it('不能取消 / 不能重試的作業；同 id 進行中不重複開始', async () => {
    const center = createJobCenter()
    const a = deferred()
    center.start({ id: 'export', title: '匯出', run: a.run, cancellable: false, retryable: false })
    expect(center.start({ id: 'export', title: '匯出', run: a.run })).toBe('export')
    expect(center.jobs.length).toBe(1)
    center.cancel('export')
    expect(center.get('export')?.status).toBe('running')
    a.reject(new Error('x'))
    await flushPromises()
    center.retry('export')
    expect(center.get('export')?.status).toBe('error')
    // 已結束：同 id 重新開始會換成新的一筆
    center.start({ id: 'export', title: '匯出 2', run: () => 1 })
    expect(center.jobs.map((j) => j.title)).toEqual(['匯出 2'])
  })

  it('移除、清除已完成、超過 keepFinished 時移除最舊的', async () => {
    const center = createJobCenter({ keepFinished: 2, concurrency: 5 })
    const running = deferred()
    center.start({ title: '進行中', run: running.run })
    for (const n of [1, 2, 3]) center.start({ title: `完成 ${n}`, run: () => n })
    await flushPromises()
    expect(center.jobs.map((j) => j.title)).toEqual(['完成 3', '完成 2', '進行中'])
    center.dismiss(center.jobs[0].id)
    center.dismiss(center.jobs[1].id) // 進行中的不能移除
    expect(center.jobs.map((j) => j.title)).toEqual(['完成 2', '進行中'])
    center.clearFinished()
    expect(center.jobs.map((j) => j.title)).toEqual(['進行中'])
  })

  it('進度限制在 0–100；同步 run 也可以', async () => {
    const center = createJobCenter()
    let ctx!: BackgroundJobContext
    const id = center.start({
      title: 'x',
      run: (c) => {
        ctx = c
        return new Promise(() => {})
      },
    })
    ctx.progress(150)
    expect(center.get(id)?.progress).toBe(100)
    ctx.progress(-5)
    expect(center.get(id)?.progress).toBe(0)
    ctx.progress(Number.NaN)
    expect(center.get(id)?.progress).toBeNull()
  })
})

describe('useBackgroundJobs', () => {
  it('有 provide 用 provide 的；沒有時是全域共用的同一個（setup 外也可以呼叫）', () => {
    const own = createJobCenter()
    let fromChild: unknown
    const Child = {
      setup() {
        fromChild = useBackgroundJobs()
        return () => null
      },
    }
    const w = mount({
      setup() {
        provideJobCenter(own)
        return () => h(Child)
      },
    })
    expect(fromChild).toBe(own)
    w.unmount()
    expect(useBackgroundJobs()).toBe(useBackgroundJobs())
    expect(useBackgroundJobs()).not.toBe(own)
  })
})
