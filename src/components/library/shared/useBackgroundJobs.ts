/**
 * useBackgroundJobs — 背景作業（匯出、批次匯入、報表產生…）
 *
 * 使用者按下「匯出 10 萬筆」之後不必盯著轉圈圈：作業交給作業中心在背景跑，
 * 使用者可以繼續操作、換頁，進度與結果集中在 ChptJobCenter 顯示。
 *
 * - 同時執行數量有上限（concurrency），其餘排隊
 * - run(ctx) 收到 AbortSignal 與 progress(值, 訊息)；取消時 signal 觸發，作業立刻標示為已取消
 *   （即使 run 沒理會 signal，之後的結果也會被忽略）
 * - 失敗 / 取消的作業可以重試（用同一個 run 重新排隊）
 * - 完成的作業保留最近 keepFinished 筆，可個別移除或「清除已完成」
 * - 作業中心是應用程式層級的：通常在根元件 createJobCenter + provideJobCenter；
 *   沒有 provide 時 useBackgroundJobs() 回傳全域共用的一個
 *
 * ```ts
 * const jobs = useBackgroundJobs()
 * jobs.start({
 *   title: '匯出 3 月工單',
 *   run: async ({ signal, progress }) => {
 *     for (let page = 1; page <= 10; page++) {
 *       await fetchPage(page, { signal })
 *       progress(page * 10, `第 ${page} / 10 頁`)
 *     }
 *     return url
 *   },
 *   onSuccess: (url) => download(url),
 * })
 * ```
 */
import { computed, hasInjectionContext, inject, provide, shallowReactive, type ComputedRef, type InjectionKey } from 'vue'

export type BackgroundJobStatus = 'queued' | 'running' | 'success' | 'error' | 'cancelled'

export interface BackgroundJobContext {
  /** 取消時觸發；把它傳給 fetch 等可以中斷的 API */
  signal: AbortSignal
  /** 回報進度：0–100（null = 不確定進度），可附一段說明 */
  progress: (value: number | null, message?: string) => void
}

export interface BackgroundJobOptions<R = unknown> {
  title: string
  run: (ctx: BackgroundJobContext) => R | Promise<R>
  /** 自訂 id；同 id 的作業還在跑時不會重複開始，直接回傳該 id */
  id?: string
  /** 一開始的說明文字 */
  message?: string
  /** 可以取消，預設 true */
  cancellable?: boolean
  /** 失敗 / 取消後可以重試，預設 true */
  retryable?: boolean
  /** 附帶資料（例如完成後要下載的檔名），ChptJobCenter 的 actions 插槽拿得到 */
  meta?: Record<string, unknown>
  onSuccess?: (result: R, job: BackgroundJob<R>) => void
  onError?: (error: unknown, job: BackgroundJob<R>) => void
}

export interface BackgroundJob<R = unknown> {
  readonly id: string
  readonly title: string
  readonly status: BackgroundJobStatus
  /** 0–100；null 表示不確定進度 */
  readonly progress: number | null
  readonly message: string
  readonly error: unknown
  readonly result: R | undefined
  readonly cancellable: boolean
  readonly retryable: boolean
  readonly meta: Record<string, unknown>
  /** 建立 / 開始 / 結束時間（epoch 毫秒） */
  readonly createdAt: number
  readonly startedAt: number | null
  readonly finishedAt: number | null
}

export interface JobCenterOptions {
  /** 同時執行幾個，預設 2 */
  concurrency?: number
  /** 保留幾筆已結束的作業（超過時移除最舊的），預設 20 */
  keepFinished?: number
}

export interface JobCenter {
  /** 所有作業，新的在前 */
  readonly jobs: readonly BackgroundJob[]
  /** 排隊中 + 執行中的數量 */
  readonly activeCount: ComputedRef<number>
  /** 執行中作業的平均進度（0–100）；都沒有確定進度時 null */
  readonly overallProgress: ComputedRef<number | null>
  start: <R>(options: BackgroundJobOptions<R>) => string
  cancel: (id: string) => void
  retry: (id: string) => void
  /** 移除一筆已結束的作業 */
  dismiss: (id: string) => void
  clearFinished: () => void
  get: (id: string) => BackgroundJob | undefined
}

interface Entry {
  job: { -readonly [K in keyof BackgroundJob]: BackgroundJob[K] }
  options: BackgroundJobOptions<unknown>
  controller: AbortController | null
  run: number
}

const FINISHED: readonly BackgroundJobStatus[] = ['success', 'error', 'cancelled']
export const isJobFinished = (job: Pick<BackgroundJob, 'status'>): boolean => FINISHED.includes(job.status)

let seq = 0

export function createJobCenter(options: JobCenterOptions = {}): JobCenter {
  const concurrency = Math.max(1, Math.floor(options.concurrency ?? 2))
  const keepFinished = Math.max(0, Math.floor(options.keepFinished ?? 20))
  const list = shallowReactive<Entry['job'][]>([])
  const entries = new Map<string, Entry>()
  const queue: string[] = []
  let running = 0

  const activeCount = computed(() => list.filter((j) => j.status === 'queued' || j.status === 'running').length)
  const overallProgress = computed(() => {
    const known = list.filter((j) => j.status === 'running' && j.progress !== null)
    if (!known.length) return null
    return Math.round(known.reduce((s, j) => s + (j.progress as number), 0) / known.length)
  })

  function trim(): void {
    const finished = list.filter(isJobFinished)
    for (const job of finished.slice(keepFinished)) remove(job.id)
  }
  function remove(id: string): void {
    const i = list.findIndex((j) => j.id === id)
    if (i >= 0) list.splice(i, 1)
    entries.delete(id)
  }

  function pump(): void {
    while (running < concurrency && queue.length) {
      const id = queue.shift() as string
      const entry = entries.get(id)
      if (entry && entry.job.status === 'queued') void execute(entry)
    }
  }

  async function execute(entry: Entry): Promise<void> {
    const { job, options: o } = entry
    const runId = ++entry.run
    const controller = new AbortController()
    entry.controller = controller
    running++
    job.status = 'running'
    job.startedAt = Date.now()
    const current = () => entry.run === runId && job.status === 'running'
    const ctx: BackgroundJobContext = {
      signal: controller.signal,
      progress: (value, message) => {
        if (!current()) return
        job.progress = value === null || !Number.isFinite(value) ? null : Math.min(100, Math.max(0, value))
        if (message !== undefined) job.message = message
      },
    }
    try {
      const result = await o.run(ctx)
      if (!current()) return
      job.result = result
      job.progress = 100
      job.status = 'success'
      job.finishedAt = Date.now()
      o.onSuccess?.(result, job)
    } catch (e) {
      if (!current()) return
      if (controller.signal.aborted) {
        job.status = 'cancelled'
      } else {
        job.error = e
        job.message = e instanceof Error ? e.message : typeof e === 'string' ? e : job.message
        job.status = 'error'
        o.onError?.(e, job)
      }
      job.finishedAt = Date.now()
    } finally {
      if (entry.run === runId) {
        entry.controller = null
        running--
        trim()
        pump()
      }
    }
  }

  function enqueue(entry: Entry): void {
    const { job } = entry
    job.status = 'queued'
    job.progress = 0
    job.error = undefined
    job.result = undefined
    job.startedAt = null
    job.finishedAt = null
    queue.push(job.id)
    pump()
  }

  function start<R>(o: BackgroundJobOptions<R>): string {
    if (o.id) {
      const existing = entries.get(o.id)
      if (existing && !isJobFinished(existing.job)) return o.id
      if (existing) remove(o.id)
    }
    const id = o.id ?? `job-${++seq}`
    // 每個作業是 shallowReactive：改 status / progress 時畫面會更新，result 不做深層代理
    const job: Entry['job'] = shallowReactive({
      id,
      title: o.title,
      status: 'queued',
      progress: 0,
      message: o.message ?? '',
      error: undefined,
      result: undefined,
      cancellable: o.cancellable !== false,
      retryable: o.retryable !== false,
      meta: o.meta ?? {},
      createdAt: Date.now(),
      startedAt: null,
      finishedAt: null,
    })
    list.unshift(job)
    const entry: Entry = { job, options: o as BackgroundJobOptions<unknown>, controller: null, run: 0 }
    entries.set(id, entry)
    enqueue(entry)
    return id
  }

  function cancel(id: string): void {
    const entry = entries.get(id)
    if (!entry || isJobFinished(entry.job) || !entry.job.cancellable) return
    const wasRunning = entry.job.status === 'running'
    entry.job.status = 'cancelled'
    entry.job.finishedAt = Date.now()
    if (wasRunning) {
      // 立刻釋放名額：run 沒理會 signal 也不會卡住佇列
      entry.run++
      entry.controller?.abort()
      entry.controller = null
      running--
    } else {
      const i = queue.indexOf(id)
      if (i >= 0) queue.splice(i, 1)
    }
    trim()
    pump()
  }

  function retry(id: string): void {
    const entry = entries.get(id)
    if (!entry || !entry.job.retryable || (entry.job.status !== 'error' && entry.job.status !== 'cancelled')) return
    // 移到最前面
    const i = list.indexOf(entry.job)
    if (i > 0) {
      list.splice(i, 1)
      list.unshift(entry.job)
    }
    entry.job.message = entry.options.message ?? ''
    enqueue(entry)
  }

  function dismiss(id: string): void {
    const entry = entries.get(id)
    if (entry && isJobFinished(entry.job)) remove(id)
  }

  function clearFinished(): void {
    for (const job of list.filter(isJobFinished)) remove(job.id)
  }

  return {
    jobs: list,
    activeCount,
    overallProgress,
    start,
    cancel,
    retry,
    dismiss,
    clearFinished,
    get: (id) => entries.get(id)?.job,
  }
}

const KEY: InjectionKey<JobCenter> = Symbol('chpt-job-center')
let fallback: JobCenter | null = null

/** 在根元件（或某個區塊）提供作業中心；子元件的 useBackgroundJobs() 拿到這一個 */
export function provideJobCenter(center: JobCenter = createJobCenter()): JobCenter {
  provide(KEY, center)
  return center
}

/** 取得作業中心：有 provide 用 provide 的，否則用全域共用的一個 */
export function useBackgroundJobs(): JobCenter {
  const injected = hasInjectionContext() ? inject(KEY, null) : null
  if (injected) return injected
  if (!fallback) fallback = createJobCenter()
  return fallback
}
