<template>
  <div class="w-full px-8 py-12">
    <div class="mb-10">
      <h1 class="text-4xl font-bold text-content-primary mb-3">版面與實用元件</h1>
      <p class="text-lg text-content-secondary">
        AppShell 版面骨架、Splitter、VirtualList、Affix、Carousel，以及複製、截斷文字、倒數、浮水印這類小工具。
      </p>
    </div>

    <!-- ============ ChptAppShell ============ -->
    <section id="chpt-app-shell" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAppShell 版面骨架</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>整個後台系統的外框：頁首 + 側欄 + 主內容。桌面時側欄常駐、可收合成圖示列（記住使用者的選擇）；
          窄螢幕時側欄變成從左邊滑出的抽屜（焦點困在裡面、Esc 或點遮罩關閉、點連結自動關閉）。
          按 Tab 第一下會出現「跳到主要內容」，鍵盤使用者不用每頁都把整份選單 Tab 過一遍。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          下面的示範放在固定高度的框裡（<code class="bg-surface-tertiary px-1 py-0.5 rounded">contained</code>），
          並把切換寬度設成 640px，縮小視窗就能看到抽屜；實際 App 不用 contained，預設 1024px 以下變抽屜。
        </p>
        <div class="h-[28rem] overflow-hidden rounded-lg border border-stroke-light">
          <ChptAppShell contained :breakpoint="640" persist-key="docs-app-shell" main-id="docs-app-shell-main">
            <template #header>
              <span class="font-semibold text-content-primary">MES 製造執行系統</span>
              <span class="ml-auto hidden text-sm text-content-secondary sm:inline">二廠 · 早班</span>
              <ChptButton size="sm" is-outline class="ml-auto sm:ml-0">登出</ChptButton>
            </template>
            <template #sidebar="{ collapsed, isMobile, close }">
              <ChptMenu
                v-model="shellActive"
                :items="shellMenu"
                :collapsed="collapsed"
                :width="isMobile ? '100%' : ''"
                aria-label="主選單"
                class="h-full border-0"
                @update:model-value="close()"
              />
            </template>
            <div class="p-4 sm:p-6">
              <h3 class="text-lg font-semibold text-content-primary">{{ shellTitle }}</h3>
              <p class="mt-2 text-sm text-content-secondary">主內容區自己捲動；側欄和頁首固定。左上角的按鈕在寬螢幕時收合側欄，在窄螢幕時打開選單。</p>
              <div class="mt-4 grid gap-3 grid-cols-1 sm:grid-cols-3">
                <div v-for="n in 9" :key="n" class="h-20 rounded-lg border border-stroke-light bg-surface-primary"></div>
              </div>
            </div>
          </ChptAppShell>
        </div>
        <ChptCodeBlock class="mt-6" :code="shellSample" />
        <ApiTable of="ChptAppShell" title="Props / Events" :rows="shellProps" />
        <ApiTable of="-" title="Slots" :rows="shellSlots" />
      </DocLazy>
    </section>

    <!-- ============ ChptSplitter ============ -->
    <section id="chpt-splitter" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSplitter 分割面板</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>左邊清單 / 右邊明細、上面圖表 / 下面資料表，讓使用者自己決定比例。
        分隔線可以拖（手指也可以），也可以 Tab 到之後用方向鍵調整（每次 step%，按住 Shift 為 10 倍）、Enter 收合 / 還原。
      </p>
      <div class="h-64 overflow-hidden rounded-lg border border-stroke-light">
        <ChptSplitter v-model="split" aria-label="工單清單與明細" :min="20" :max="80">
          <template #start>
            <ul class="divide-y divide-stroke-light text-sm">
              <li v-for="o in orders" :key="o" class="px-3 py-2 text-content-primary">{{ o }}</li>
            </ul>
          </template>
          <template #end>
            <div class="p-4 text-sm text-content-secondary">左側佔 <span class="font-mono text-content-primary">{{ split }}%</span>。這裡放工單明細。</div>
          </template>
        </ChptSplitter>
      </div>
      <ChptCodeBlock class="mt-6" :code="splitterSample" />
      <ApiTable of="ChptSplitter" title="Props / Events" :rows="splitterProps" />
    </section>

    <!-- ============ ChptVirtualList ============ -->
    <section id="chpt-virtuallist" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptVirtualList 虛擬捲動清單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>上萬筆的清單（序號、Log）。只畫看得到的幾十列，捲起來一樣順；
          捲到底送出 reach-bottom，可以接「載入下一頁」。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <span class="text-sm text-content-secondary">共 <span class="font-mono">{{ serials.length.toLocaleString() }}</span> 筆</span>
          <ChptButton size="sm" is-outline @click="list?.scrollToIndex(5000, 'center')">跳到第 5,001 筆</ChptButton>
        </div>
        <div class="rounded-lg border border-stroke-light">
          <ChptVirtualList ref="list" :items="serials" :item-height="36" height="18rem" key-field="sn" aria-label="序號" :loading="loadingMore" @reach-bottom="loadMore">
            <template #default="{ item, index }">
              <div class="flex h-full items-center gap-3 border-b border-stroke-light px-3 text-sm">
                <span class="w-16 text-right font-mono text-content-tertiary">{{ index + 1 }}</span>
                <span class="font-mono text-content-primary">{{ item.sn }}</span>
                <ChptTag :label="item.ok ? 'PASS' : 'NG'" :color="item.ok ? 'success' : 'danger'" size="xs" class="ml-auto" />
              </div>
            </template>
          </ChptVirtualList>
        </div>
        <ChptCodeBlock class="mt-6" :code="virtualSample" />
        <ApiTable of="ChptVirtualList" title="Props / Events" :rows="virtualProps" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>每列必須同高（itemHeight）。只有畫出來的列在 DOM 裡，所以每列帶
          aria-setsize / aria-posinset，螢幕閱讀器會唸「第 1,234 項，共 10,000 項」。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptAffix ============ -->
    <section id="chpt-affix" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAffix 捲動時固定</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>工具列、篩選列在捲下去時貼在頂端。用 CSS sticky 實作，不會讓下面的內容跳動；
          貼住時可以加陰影（affixedClass）。
        </p>
        <div tabindex="0" class="focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus h-64 overflow-y-auto rounded-lg border border-stroke-light">
          <p class="p-4 text-sm text-content-tertiary">往下捲 ↓</p>
          <ChptAffix affixed-class="shadow-md" @change="affixed = $event">
            <div class="flex items-center gap-2 border-y border-stroke-light bg-surface-primary px-4 py-2 text-sm">
              <span class="font-medium text-content-primary">篩選列</span>
              <ChptTag :label="affixed ? '已貼住' : '一般'" :color="affixed ? 'primary' : 'secondary'" size="xs" />
            </div>
          </ChptAffix>
          <p v-for="n in 20" :key="n" class="px-4 py-2 text-sm text-content-secondary">第 {{ n }} 筆資料</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="affixSample" />
        <ApiTable of="ChptAffix" title="Props / Events" :rows="affixProps" />
      </DocLazy>
    </section>

    <!-- ============ ChptCarousel ============ -->
    <section id="chpt-carousel" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCarousel 輪播</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>看板首頁的公告、產線畫面輪播。自動播放時左上角有暫停鈕，滑鼠停留、手指按著、或用鍵盤移到裡面時自動暫停。
        </p>
        <ChptCarousel :items="notices" aria-label="廠區公告" autoplay :interval="4000" height="12rem">
          <template #default="{ item }">
            <div class="flex h-full flex-col justify-center gap-2 px-16" :class="item.tone">
              <p class="text-xs font-medium uppercase tracking-wide">{{ item.tag }}</p>
              <p class="text-xl font-semibold">{{ item.title }}</p>
              <p class="text-sm opacity-90">{{ item.body }}</p>
            </div>
          </template>
        </ChptCarousel>
        <ChptCodeBlock class="mt-6" :code="carouselSample" />
        <ApiTable of="ChptCarousel" title="Props" :rows="carouselProps" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>照 WAI-ARIA carousel：自動輪播時 aria-live="off"（不會每幾秒打斷報讀），
          看不到的那幾張設為 inert（Tab 不會跑進去）。使用者設定「減少動態效果」時不自動播放。</p>
      </DocLazy>
    </section>

    <!-- ============ 小工具 ============ -->
    <section id="chpt-small-utils" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-4">小工具：CopyButton / Ellipsis / Countdown / Watermark</h2>

        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div id="chpt-copybutton" class="rounded-lg border border-stroke-light p-4 scroll-mt-24">
            <h3 class="mb-2 font-semibold text-content-primary">ChptCopyButton 複製</h3>
            <div class="flex flex-wrap items-center gap-2 text-sm">
              <span class="font-mono text-content-primary">WO-2026-0917</span>
              <ChptCopyButton text="WO-2026-0917" subject="工單號" />
              <ChptCopyButton text="SN-8837-2201" label="複製序號" />
            </div>
            <p class="mt-2 text-xs text-content-tertiary">按下後變勾勾 2 秒並報讀「已複製」；clipboard API 被擋時退回舊方法。</p>
          </div>

          <div id="chpt-ellipsis" class="rounded-lg border border-stroke-light p-4 scroll-mt-24">
            <h3 class="mb-2 font-semibold text-content-primary">ChptEllipsis 截斷文字</h3>
            <ChptEllipsis :text="longText" :lines="2" expandable block class="text-sm text-content-secondary" />
            <p class="mt-2 text-xs text-content-tertiary">只有真的被截斷時才出現「展開」與 title 提示（量測判斷，不是看字數）。</p>
          </div>

          <div id="chpt-countdown" class="rounded-lg border border-stroke-light p-4 scroll-mt-24">
            <h3 class="mb-2 font-semibold text-content-primary">ChptCountdown 倒數</h3>
            <div class="flex flex-wrap gap-8">
              <ChptCountdown :value="maintenanceAt" title="距離定期保養" format="D 天 HH:mm:ss" />
              <ChptCountdown :value="changeoverAt" title="換線倒數" format="mm:ss" :warning-threshold="60_000" />
            </div>
            <p class="mt-2 text-xs text-content-tertiary">以目標時間計算：分頁在背景或電腦休眠後回來，時間仍然正確。</p>
          </div>

          <div id="chpt-watermark" class="rounded-lg border border-stroke-light p-4 scroll-mt-24">
            <h3 class="mb-2 font-semibold text-content-primary">ChptWatermark 浮水印</h3>
            <ChptWatermark :content="['王小明 (A12345)', '2026-09-28 機密']">
              <div class="h-32 rounded bg-surface-secondary p-3 text-sm text-content-secondary">
                內部良率報表：本週綜合良率 98.26%，較上週 +0.35%。浮水印不會擋住點擊與選取文字。
              </div>
            </ChptWatermark>
          </div>
        </div>

        <ChptCodeBlock class="mt-6" :code="smallUtilsSample" />
        <ApiTable of="ChptCopyButton" title="ChptCopyButton Props / Events" :rows="copyButtonProps" />
        <ApiTable of="ChptEllipsis" title="ChptEllipsis Props / Events" :rows="ellipsisProps" />
        <ApiTable of="ChptCountdown" title="ChptCountdown Props / Events" :rows="countdownProps" />
        <ApiTable of="ChptWatermark" title="ChptWatermark Props / Events" :rows="watermarkProps" />
      </DocLazy>
    </section>

    <!-- ============ ChptStopwatch ============ -->
    <section id="chpt-stopwatch" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptStopwatch 碼表（工時量測）</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>IE / 生管在現場量作業週期時間、換線時間、設備動作時間；要的是每一段的時間與平均、變異，
          不是倒數（倒數用上面的 <code>ChptCountdown</code>）。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>「開始」後主按鈕變成「分段」：焦點留在按鈕上，用空白鍵或 Enter 連按就能打點，眼睛不用離開作業員</li>
          <li>即時算出次數、平均、標準差（樣本）、最快、最慢；有 <code>target</code>（標準時間）時超過的那幾段標紅、最快的一段標綠</li>
          <li><code>maxLaps</code> 量到指定次數自動暫停並送 <code>complete</code>；量錯的那一段可以刪掉</li>
          <li>「複製結果」是 TSV（序號、時間、累計，單位秒），貼到 Excel 一格一格；<code>v-model:laps</code> 可以把存起來的紀錄接回來繼續量</li>
          <li>時間以 <code>performance.now()</code> 計算，分頁在背景、計時器被延遲也不會量錯；每次分段與完成都會報讀</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptStopwatch, formatStopwatch, lapStats } from '@/components/library'</code>
        </p>
        <StopwatchDemo />
        <ChptCodeBlock class="mt-6" :code="stopwatchSample" />
        <ApiTable of="ChptStopwatch" title="ChptStopwatch Props / Events" :rows="stopwatchProps" />
        <p class="text-sm text-content-secondary mt-4">透過 ref 可呼叫 <code>start()</code>、<code>pause()</code>、<code>resume()</code>、<code>lap()</code>、<code>reset()</code>，
          並讀取 <code>status</code>（'idle' | 'running' | 'paused'）與 <code>elapsed</code>（累計毫秒）——例如接腳踏開關或條碼槍時由外部觸發分段。
          <code>formatStopwatch(ms, precision)</code> 與 <code>lapStats(laps, target)</code> 也可單獨使用。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptShiftClock / useShift ============ -->
    <section id="chpt-time-study" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTimeStudy 要素工時量測</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>IE 制定標準工時：把作業拆成要素，連續量測多個循環。只要量整段時間、分圈記錄用 ChptStopwatch。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>按「下一要素」（或空白鍵）記錄目前要素並換下一個；最後一個要素結束自動進入下一循環，計時不中斷</li>
          <li>明顯偏離其他循環的時間（跟其餘各筆比超過 2 個標準差且差 10% 以上）以黃色提示，點一下剔除（不列入平均），再點一次恢復</li>
          <li>正常時間 = Σ 要素平均 × 評比；標準工時 = 正常時間 × (1 + 寬放%)，並換算每小時產能</li>
          <li>依變異算出建議循環數（誤差 ±5%、信賴水準 95%），不足時以警示色顯示</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTimeStudy } from '@/components/library'</code>
        </p>
        <TimeStudyDemo />
        <ChptCodeBlock class="mt-6" :code="timeStudySample" />
        <ApiTable of="ChptTimeStudy" title="Props" :rows="timeStudyProps" />
        <ApiTable of="ChptTimeStudy" title="Events / 方法（ref）" :rows="timeStudyEvents" />
        <ApiTable of="-" title="StudyReading / 工具函式" :rows="timeStudyHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-shift-clock" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptShiftClock / useShift 班別時鐘</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>看板角落、報工畫面頁首：現在是哪一班、幾點到幾點、還剩多久、生產日是哪天、下一班是誰。
          報工、產量統計要歸到「生產日」與「班別」，夜班過了午夜不能算成隔天。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>班別只要給 <code>name</code> 與 <code>start</code>：依開始時間排序，每班延續到下一班開始；跨午夜自動處理</li>
          <li>有 <code>end</code> 時，下班到下一班之間顯示「非上班時間」與下一班開始的倒數</li>
          <li>生產日預設以最早一班的開始時間切日（08:00 / 20:00 兩班時，凌晨 3 點仍是前一天）；
            <code>dayStart</code> 改切日時間，<code>dayNaming="end"</code> 以結束那天命名（22:00 開始的大夜算隔天）</li>
          <li><code>variant="inline"</code> 一行版放頁首；<code>@change</code> 換班時觸發（提醒交接、重新載入本班資料），<code>announce</code> 換班時報讀</li>
          <li>沒有元件時用 <code>useShift()</code> 取得目前班別（每秒更新），或 <code>resolveShift(date, shifts)</code> 算任一時刻</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptShiftClock, useShift, resolveShift } from '@/components/library'</code>
        </p>
        <ShiftClockDemo />
        <ChptCodeBlock class="mt-6" :code="shiftClockSample" />
        <ApiTable of="ChptShiftClock" title="ChptShiftClock Props / Events" :rows="shiftClockProps" />
        <ApiTable of="-" title="useShift(options) / resolveShift(now, shifts, options)" :rows="shiftApi" />
        <p class="text-sm text-content-secondary mt-4">DatePicker 的「本班 / 上一班」快捷用的是同一個 <code>ShiftDef</code>（name、start），
          同一份班別設定可以兩邊共用。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptTaktTimer ============ -->
    <section id="chpt-takt-timer" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTaktTimer / taktTime 節拍計時</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>產線工站的「這一件還剩多久」：節拍時間 = 可用生產時間 ÷ 需求數量，每隔這麼久就要完成一件才趕得上出貨。
          作業員一眼看到倒數、快超過時變黃、超過變紅，班長看完成數與超前 / 落後幾件。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>takt</code> 為秒數；用 <code>taktTime(可用秒數, 需求數)</code> 算（450 分鐘做 300 件 → 90 秒）</li>
          <li>「開始」後主按鈕變成「完成一件」，焦點留在上面，空白鍵連按；腳踏開關、感測器可透過 ref 呼叫 <code>complete()</code></li>
          <li>用掉 <code>warnAt</code>（預設 80%）的節拍時變黃，超過時變紅並顯示 <code>+0:12</code>；每件超過時報讀一次、送 <code>@over</code></li>
          <li>超前 / 落後件數 = 完成數 − 已生產時間 ÷ 節拍；暫停（休息、換線）的時間不算</li>
          <li><code>v-model</code> 為完成數；<code>target</code> 計畫數量，達到時送 <code>@target</code>；<code>sound</code> 加上提示音（useBeep）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTaktTimer, taktTime } from '@/components/library'</code>
        </p>
        <TaktTimerDemo />
        <ChptCodeBlock class="mt-6" :code="taktSample" />
        <ApiTable of="ChptTaktTimer" title="ChptTaktTimer Props / Events" :rows="taktProps" />
        <ApiTable of="-" title="taktTime / taktStatus / taktPace / formatTaktTime" :rows="taktApi" />
        <p class="text-sm text-content-secondary mt-4">ref 提供 <code>start()</code>、<code>complete()</code>、<code>pause()</code>、<code>resume()</code>、<code>reset()</code>，
          以及 <code>state</code>、<code>count</code>、<code>cycles</code>（每件的週期時間 ms）。要量測多次作業時間做工時研究，用 ChptStopwatch。</p>
      </DocLazy>
    </section>

    <!-- ============ useSerialPort ============ -->
    <section id="chpt-process-timers" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptProcessTimers 製程計時</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>好幾個槽位同時計時：烤箱烘烤、膠水固化、錫膏回溫、靜置、浸泡。時間到要有人去取出，超過太久會影響品質。
          只倒數到一個固定時間點用 ChptCountdown；量測作業時間用 ChptStopwatch。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>閒置的槽位按預設時間（<code>presets</code>）開始；沒給時用各槽位自己的 <code>duration</code></li>
          <li>剩下 <code>warn-before</code> 內變成警示色；時間到大聲提示並送出 <code>due</code>，之後每 <code>alarm-interval</code> 再響一次，直到「靜音」或「取出」</li>
          <li>超時以「+分:秒」累計顯示；「取出」送出 <code>take</code> 並帶超過多久，可以記進批號履歷</li>
          <li>暫停 / 繼續不會少算時間；「停止」要按兩次，避免誤觸把計時清掉</li>
          <li>只存開始時間：平板休眠、分頁降頻、重新整理後把 <code>v-model</code> 接回來，剩餘時間仍然正確（已經到點的不會重複送 <code>due</code>）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptProcessTimers } from '@/components/library'</code>
        </p>
        <ProcessTimersDemo />
        <ChptCodeBlock class="mt-6" :code="timersSample" />
        <ApiTable of="ChptProcessTimers" title="Props" :rows="timersProps" />
        <ApiTable of="ChptProcessTimers" title="Events / 方法（ref）" :rows="timersEvents" />
        <ApiTable of="-" title="ProcessTimer / 工具函式" :rows="timersHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>瀏覽器分頁關掉就不會響。真正會出事的製程（例如烘烤超時要報廢）請由後端依同一份開始時間發通知，
          這個元件是現場看板與操作介面。</p>
      </DocLazy>
    </section>

    <section id="chpt-env-monitor" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptEnvMonitor 溫溼度監控</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>無塵室溫溼度、錫膏冷藏庫、乾燥箱、氮氣壓力這類「要一直盯著、超出範圍就要處理」的感測點，放在產線看板或品保的監控頁。
          要看長期趨勢與管制界限用 ControlChart；單一數值對規格的位置用 ChptSpecGauge。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每個感測點：大字讀值與單位、上下限（<code>min</code> / <code>max</code>）、預警範圍（<code>warnMin</code> / <code>warnMax</code>）、最近走勢（<code>history</code>）</li>
          <li>走勢圖的縱軸一定包含上下限，綠色帶是正常範圍，一眼看出離界線還多遠</li>
          <li>超出上下限：紅框、顯示「高 / 低多少」、大聲提示並送出 <code>alarm</code>，之後每 <code>alarm-interval</code> 再響一次，直到按「靜音」</li>
          <li>超過 <code>stale-after</code> 沒有新讀值視為「斷線」，和超限一樣警報：感測器掛了比讀值異常更危險，畫面不能停在最後一個正常的數字</li>
          <li>回到範圍內自動解除並送出 <code>recover</code>；下一次再超限要重新靜音</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptEnvMonitor } from '@/components/library'</code>
        </p>
        <EnvMonitorDemo />
        <ChptCodeBlock class="mt-6" :code="envSample" />
        <ApiTable of="ChptEnvMonitor" title="Props" :rows="envProps" />
        <ApiTable of="ChptEnvMonitor" title="Events / 方法（ref）" :rows="envEvents" />
        <ApiTable of="-" title="EnvSensor / 工具函式" :rows="envHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>這是看板；真正的超限通知與紀錄（例如寫進批號履歷、發簡訊給值班人員）請由收資料的後端處理，
          瀏覽器關掉就不會響。</p>
      </DocLazy>
    </section>

    <section id="chpt-ng-lock" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptNgLock 連續不良鎖機</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>檢查站、測試站、AOI 每判定一件就記一筆；連續出現不良代表設備、治具或來料可能出了問題，
          要先停下來找原因，不能一路做出整批不良。只需要主管授權單一操作（放行一件 NG）用 ChptAuthorize。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>兩種規則可以並用：連續 <code>consecutive</code> 件不良，或最近 <code>window</code> 件裡不良達 <code>max-ng</code> 件</li>
          <li>再一件不良就鎖機時變黃色提醒；鎖機後 OK / NG 按鈕消失，<code>ok()</code> / <code>ng()</code> 也會被擋下並送出 <code>blocked</code></li>
          <li>給了 <code>verify</code> 就用內建的主管授權視窗（刷卡或輸入授權碼、選原因）解鎖；沒給時送出 <code>request-unlock</code>，由外部驗證後呼叫 <code>unlock()</code></li>
          <li><code>v-model</code> 是「上次解鎖之後」的紀錄，鎖機狀態由它算出來：重新整理或換平板後把紀錄接回去，仍然是鎖住的；解鎖時清空並在 <code>unlock</code> 帶出這一輪的紀錄與授權人</li>
          <li>判定來自設備時把 <code>show-buttons</code> 關掉，收到結果呼叫 <code>ok(code)</code> / <code>ng(code, reason)</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptNgLock } from '@/components/library'</code>
        </p>
        <NgLockDemo />
        <ChptCodeBlock class="mt-6" :code="ngLockSample" />
        <ApiTable of="ChptNgLock" title="Props" :rows="ngLockProps" />
        <ApiTable of="ChptNgLock" title="Events / 方法（ref）" :rows="ngLockEvents" />
        <ApiTable of="-" title="NgRecord / 工具函式" :rows="ngLockHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>畫面上的鎖只擋這個頁面。要真的讓機台停下來，請在 <code>lock</code> 時通知後端或 PLC，
          並由後端拒絕鎖機期間送來的過站資料。</p>
      </DocLazy>
    </section>

    <section id="chpt-torque-sequence" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTorqueSequence 鎖附順序與扭力</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>組裝站一個工件要鎖好幾顆螺絲，規定順序（例如對角鎖）、每顆扭力與角度都要在規格內，
          而且要留下每一顆的實際數值。只是依序掃描條碼用 ChptScanSequence；單一數值對規格用 ChptSpecGauge。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>工件圖（<code>image</code>）上用 <code>x</code> / <code>y</code>（0–1）標出每顆螺絲；沒給座標時排成格子。目前這顆放大並閃爍</li>
          <li>電動起子或扭力扳手送來結果時呼叫 <code>submit({ torque, angle? })</code>，自動算給目前這一顆；沒有連線的工具打開 <code>manual</code> 手動輸入</li>
          <li>規格用整體的 <code>spec</code>，個別位置可以覆寫（例如 M5 比 M4 大）；邊界值本身算合格</li>
          <li>不合格送出 <code>retry</code> 並提示重鎖；同一顆鎖了 <code>max-attempts</code> 次還不合格就整件 NG（<code>fail</code>）</li>
          <li>全部合格送出 <code>pass</code>，帶著每一次的數值可以存進序號履歷；<code>auto-reset</code> 讓它自動清空換下一件</li>
          <li><code>ordered</code> 為 false 時作業員可以點選要鎖哪一顆（沒有規定順序的工件）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTorqueSequence } from '@/components/library'</code>
        </p>
        <TorqueSequenceDemo />
        <ChptCodeBlock class="mt-6" :code="torqueSample" />
        <ApiTable of="ChptTorqueSequence" title="Props" :rows="torqueProps" />
        <ApiTable of="ChptTorqueSequence" title="Events / 方法（ref）" :rows="torqueEvents" />
        <ApiTable of="-" title="TorquePoint / 工具函式" :rows="torqueHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-inspection-due" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptInspectionDue 巡檢時機</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>IPQC 巡檢、製程中抽檢、換刀後首件這類「每做 N 件或每隔 T 分鐘（先到者）要抽檢一次」的規則，
          放在站別畫面旁邊提醒作業員。要檢驗的項目與量測值用 ChptChecklist / ChptMeasurementSheet（範例）記錄；單純倒數用 ChptCountdown。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>every-qty</code> 與 <code>every-ms</code> 可以只用一條或兩條並用，先到的那一條觸發；進度到 <code>soon-ratio</code> 時變黃色「快到了」</li>
          <li>到期時提示並送出 <code>due</code>；再超過 <code>grace-qty</code> 件或 <code>grace-ms</code> 仍未檢驗就算逾期（<code>overdue</code>），紅框閃爍並每 <code>alarm-interval</code> 再響一次</li>
          <li>按「檢驗合格 / 不合格」送出 <code>inspect</code> 並以目前的產量與時間重新起算；不合格的後續處置（隔離、通知品保）由外部處理</li>
          <li><code>v-model</code> 只存上次檢驗的時間與當時的累計產量，<code>qty</code> 是產線的累計產量：重新整理後接回來仍然正確，已經逾期會馬上提示</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptInspectionDue } from '@/components/library'</code>
        </p>
        <InspectionDueDemo />
        <ChptCodeBlock class="mt-6" :code="inspectionSample" />
        <ApiTable of="ChptInspectionDue" title="Props" :rows="inspectionProps" />
        <ApiTable of="ChptInspectionDue" title="Events / 方法（ref）" :rows="inspectionEvents" />
        <ApiTable of="-" title="inspectionStatus / 工具函式" :rows="inspectionHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-batch-weighing" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptBatchWeighing 配料秤重</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>調膠、調漆、混料、食品配方這類「一個配方好幾種原料」的秤重：依序掃原料條碼確認拿對料，
          再秤到目標 ± 容差、讀值穩定後確認，換下一種。只秤一種規格（出貨重量檢查）用 ChptWeighStation；用重量算數量用 ChptCountingScale。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>原料的 <code>code</code> 是料號，掃到的條碼要以它開頭（不分大小寫）；料號規則不同時用 <code>match-material</code> 自訂</li>
          <li>容差可以給絕對值 <code>tolerance</code> 或百分比 <code>tolerance-pct</code>，兩個都給取比較嚴的；範圍條的綠色區段就是合格範圍</li>
          <li><code>mode="cumulative"</code>（預設）所有原料倒進同一個容器，自動扣掉前面已秤的重量；<code>mode="tare"</code> 每種各自秤，讀值就是這一種的重量</li>
          <li>讀值有秤的穩定旗標（<code>parseScaleReading</code> 的 <code>stable</code>）就用它；沒有時要連續 <code>stable-ms</code> 毫秒變動不超過 <code>stable-delta</code> 才能確認</li>
          <li><code>v-model</code> 是這一批已秤的紀錄，進度由它算出：重新整理後把紀錄接回去會從下一種原料繼續</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptBatchWeighing } from '@/components/library'</code>
        </p>
        <BatchWeighingDemo />
        <ChptCodeBlock class="mt-6" :code="batchWeighingSample" />
        <ApiTable of="ChptBatchWeighing" title="Props" :rows="batchWeighingProps" />
        <ApiTable of="ChptBatchWeighing" title="Events / 方法（ref）" :rows="batchWeighingEvents" />
        <ApiTable of="-" title="BatchIngredient / 工具函式" :rows="batchWeighingHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>畫面上的判定方便作業員操作；配料紀錄（原料批號、重量、時間）請在 <code>capture</code>
          或 <code>complete</code> 時送到後端保存，後端也應該用 <code>batchWeightStatus</code> 再檢查一次重量。</p>
      </DocLazy>
    </section>

    <section id="chpt-dual-verify" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDualVerify 雙人覆核</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>投料、配方或參數變更、清線、管制品發放這類「一個人做、另一個人覆核」的關鍵作業（四眼原則）。
          只需要主管對單一操作授權（放行、破例）用 ChptAuthorize；需要主管解鎖產線用 ChptNgLock。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>流程：作業員勾選 <code>items</code>、填 <code>fields</code>、刷卡簽名 → 另一個人自己勾選、重新填一次、刷卡簽名 → 兩邊一致就完成</li>
          <li><code>blind</code>（預設開）盲核：覆核人看不到作業員填的值，要自己重新讀；數字欄位可以給 <code>tolerance</code>，文字欄位忽略空白與大小寫</li>
          <li>覆核人不能是作業員本人；給了 <code>checker-roles</code> 時覆核人的 <code>role</code> 要在清單內</li>
          <li>值不一致時列出兩人的值，可以「重新覆核」（保留作業員簽名）或「重新作業」</li>
          <li>作業員已經登入（useOperator）時傳 <code>performer</code>，第一步不必再簽名；覆核結果帶兩人、時間與每個欄位的兩個值，可直接寫進稽核紀錄</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDualVerify } from '@/components/library'</code>
        </p>
        <DualVerifyDemo />
        <ChptCodeBlock class="mt-6" :code="dualVerifySample" />
        <ApiTable of="ChptDualVerify" title="Props" :rows="dualVerifyProps" />
        <ApiTable of="ChptDualVerify" title="Events / 方法（ref）" :rows="dualVerifyEvents" />
        <ApiTable of="-" title="DualVerifyField / 工具函式" :rows="dualVerifyHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>畫面上的比對是給現場即時回饋；簽名的有效性（工號、職稱、權限）要由
          <code>verify</code> 向後端確認，後端寫入紀錄時也應該再檢查兩人不同、欄位一致。</p>
      </DocLazy>
    </section>

    <section id="chpt-error-proof-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptErrorProofCheck 防呆驗證</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>每班開工前驗證防呆裝置（感測器、治具、視覺檢知）還有效：放 OK 樣品要通過、放 NG 樣品（紅兔子）要被擋下。
          全部通過才開工；任何一個判錯就是防呆失效，要停用設備、隔離這段時間的產品。作業員資格檢查用 ChptQualificationGate；一般點檢表用範例的 ChptChecklist。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每個裝置預設要測 OK 與 NG 兩種樣品；只能測其中一種的裝置給 <code>samples: ['ng']</code></li>
          <li>只看 <code>since</code>（本班開始時間，可以用 ChptShiftClock 算）之後的紀錄；同一種樣品以最後一次為準，修好後可以重測</li>
          <li>全部通過時送出 <code>ready</code>，可以拿來開放產線（例如解除 ChptKioskMode 的鎖定、通知 MES）；判錯時送出 <code>fail</code></li>
          <li><code>v-model</code> 是驗證紀錄，狀態由它算出：重新整理或換平板都一樣</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptErrorProofCheck } from '@/components/library'</code>
        </p>
        <ErrorProofDemo />
        <ChptCodeBlock class="mt-6" :code="errorProofSample" />
        <ApiTable of="ChptErrorProofCheck" title="Props" :rows="errorProofProps" />
        <ApiTable of="ChptErrorProofCheck" title="Events / 方法（ref）" :rows="errorProofEvents" />
        <ApiTable of="-" title="ErrorProofDevice / 工具函式" :rows="errorProofHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>畫面只記錄作業員看到的結果；能讓設備自己回報判定結果時（PLC 訊號），
          直接呼叫 <code>record(deviceId, sample, correct)</code> 比人工按更可靠。</p>
      </DocLazy>
    </section>

    <section id="chpt-first-article" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFirstArticle 首件放行</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>開線、換線或換班時先做一件，作業員自主檢查後送檢，品保核准才放行量產；退回時重做再送。
          量測數值用範例元件 ChptMeasurementSheet，巡檢時機用 ChptInspectionDue。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>狀態由紀錄推算：等待首件 → 首件待檢 → 已放行，或退回後重新送檢；同一份 <code>v-model</code> 可以給線邊與品保兩個畫面共用</li>
          <li><code>checks</code> 為送檢前要勾的自主檢查項目；<code>:judge="false"</code> 隱藏核准／退回（線邊畫面），<code>:submitter="false"</code> 隱藏送檢（品保畫面）</li>
          <li>有 <code>verify</code> 時核准與退回要品保刷卡（ChptAuthorize，退回時選原因並可填備註）；沒給時直接判定，判定人記為 <code>inspector</code></li>
          <li>退回次數達到 <code>escalate-after</code>（預設 2）時提示升級處理並送出 <code>escalate</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFirstArticle } from '@/components/library'</code>
        </p>
        <FirstArticleDemo />
        <ChptCodeBlock class="mt-6" :code="firstArticleSample" />
        <ApiTable of="ChptFirstArticle" title="Props" :rows="firstArticleProps" />
        <ApiTable of="ChptFirstArticle" title="Events / 方法（ref）" :rows="firstArticleEvents" />
        <ApiTable of="-" title="FirstArticleRecord / 工具函式" :rows="firstArticleHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-line-clearance" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLineClearance 清線確認</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>換線、換工單前確認上一張工單的物料、半成品、標籤都清走了，避免混料。
          清完要組長覆核簽名時接 ChptDualVerify；換線後的首件確認用 ChptFirstArticle。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>逐區確認清空；點選正在檢查的區域後，掃到的殘留會記在那一區</li>
          <li>有未移除殘留的區域不能確認；確認之後又掃到殘留，該區確認失效，要移除後重新確認</li>
          <li><code>belongs</code> 判斷掃到的條碼屬於新工單（例如新工單的料盤），不算殘留</li>
          <li>每區都確認清空且殘留都處理完時送出一次 <code>cleared</code>；狀態由 v-model 紀錄推導</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLineClearance } from '@/components/library'</code>
        </p>
        <LineClearanceDemo />
        <ChptCodeBlock class="mt-6" :code="lineClearanceSample" />
        <ApiTable of="ChptLineClearance" title="Props" :rows="lineClearanceProps" />
        <ApiTable of="ChptLineClearance" title="Events / 方法（ref）" :rows="lineClearanceEvents" />
        <ApiTable of="-" title="ClearanceEntry / 工具函式" :rows="lineClearanceHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-lockout" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLockout 上鎖掛牌</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>設備維修、清潔、排除卡料前的上鎖掛牌（LOTO）：隔離每個能源點，確認零能量才作業，避免有人誤啟動。
          現場刷卡用 ChptBadgeLogin 取得 <code>person</code>；要主管核准用 ChptAuthorize。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每位作業人員在每個能源點掛自己的鎖（<code>per-person</code>）；<code>require-lock-id</code> 時掃鎖具編號，同一把鎖不能掛兩個地方</li>
          <li>全部上鎖後按「已確認零能量」（試啟動不動作）才進入「可以作業」；之後又有人上鎖，要重新確認</li>
          <li>每人只能解自己的鎖；開始解鎖後不能再上鎖，全部解鎖時送出 <code>released</code></li>
          <li>狀態由 v-model 紀錄推導（<code>lockoutState</code>），換平板、重新整理都一樣；後端可用同一套函式檢查</li>
          <li>這是作業紀錄與提醒，不取代實體的鎖具與公司的 LOTO 程序</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLockout } from '@/components/library'</code>
        </p>
        <LockoutDemo />
        <ChptCodeBlock class="mt-6" :code="lockoutSample" />
        <ApiTable of="ChptLockout" title="Props" :rows="lockoutProps" />
        <ApiTable of="ChptLockout" title="Events / 方法（ref）" :rows="lockoutEvents" />
        <ApiTable of="-" title="EnergyPoint / 工具函式" :rows="lockoutHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-sample-retain" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSampleRetain 留樣登記</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>每批留存樣品，記錄放在哪個儲位、保存到哪一天；客訴或追溯時依批號找到樣品，過期的列為待銷毀。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>登記：掃批號、再掃儲位；保存期限 = 今天 + <code>retain-days</code>。給 <code>locations</code> 時只接受清單內的儲位</li>
          <li>同一批已有保存中的留樣會擋下；要留多份設 <code>allow-multiple</code></li>
          <li>查詢：掃批號，大字顯示儲位與剩餘天數（<code>due-soon-days</code> 內到期顯示黃色）</li>
          <li>待銷毀：列出過了保存期限的留樣；掃批號或按按鈕記錄銷毀，還沒到期的不能銷毀</li>
          <li>日期都是 YYYY-MM-DD；保存期限當天仍要保存，隔天起才能銷毀</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSampleRetain } from '@/components/library'</code>
        </p>
        <SampleRetainDemo />
        <ChptCodeBlock class="mt-6" :code="sampleRetainSample" />
        <ApiTable of="ChptSampleRetain" title="Props" :rows="sampleRetainProps" />
        <ApiTable of="ChptSampleRetain" title="Events / 方法（ref）" :rows="sampleRetainEvents" />
        <ApiTable of="-" title="RetainSample / 工具函式" :rows="sampleRetainHelpers" />
      </DocLazy>
    </section>

    <section id="use-serial-port" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useSerialPort / parseScaleReading 序列埠</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>電子秤、量規、PLC、條碼機這類 RS-232 / USB 轉序列的設備，直接在瀏覽器讀數值，不用另外裝橋接程式。
          使用 Web Serial（Chrome / Edge 的 https 頁面）；不支援的瀏覽器 <code>isSupported</code> 為 false，畫面改成手動輸入即可。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>connect()</code> 要在按鈕點擊裡呼叫（瀏覽器會跳出選擇序列埠的視窗）；使用者取消時回傳 false，不算錯誤</li>
          <li>收到的資料依 <code>delimiter</code>（預設 CR / LF / CRLF）切成行，送給 <code>onLine</code>，最後一行在 <code>lastLine</code></li>
          <li><code>remember</code> 記得授權過的序列埠，重新整理後 <code>open()</code> 不用再選；拔掉再插回時自動接回（<code>autoReconnect</code>，預設開啟）</li>
          <li><code>write('Z\r\n')</code> 送指令（歸零、要求讀值）；元件卸載時自動關閉</li>
          <li><code>parseScaleReading(line)</code> 解析常見電子秤格式（<code>ST,GS,+0012.345 kg</code>），回傳數值、單位、是否穩定、毛重 / 淨重；超載（OL）回傳 null</li>
          <li><code>createSimulatedSerial(next)</code> 產生假的序列埠，開發、展示、測試時不用接設備（下面的示範就是）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useSerialPort, parseScaleReading } from '@/components/library'</code>
        </p>
        <SerialPortDemo />
        <ChptCodeBlock class="mt-6" :code="serialSample" />
        <ApiTable of="-" title="useSerialPort 選項" :rows="serialOptions" />
        <ApiTable of="-" title="useSerialPort 回傳 / 工具函式" :rows="serialApi" />
      </DocLazy>
    </section>

    <section id="chpt-weigh-station" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptWeighStation 秤重站</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>秤重包裝、配料、出貨檢重。電子秤的讀值（上面的 <code>useSerialPort</code> + <code>parseScaleReading</code>，或任何來源）傳進 <code>reading</code>，元件負責：
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>七段顯示器大字顯示重量；「穩定 / 晃動中」：秤有送 ST / US 就用秤的判斷，沒有時看最近 <code>stable-ms</code> 內的變動是否在 <code>stable-delta</code> 以內</li>
          <li>扣重（軟體扣重，<code>v-model:tare</code>，顯示「淨重」）；歸零送出 <code>zero</code> 事件，由父層把指令寫給秤</li>
          <li><code>spec</code>（lsl / usl / target）判定過輕 / 合格 / 過重，數字跟著變色；不合格預設不能記錄（<code>allow-ng</code> 可放行）</li>
          <li>穩定時按「記錄」，或 <code>auto-capture</code> 穩定就自動記錄；記錄後要拿走物品（淨重回到 <code>min-weight</code> 以下）才會記下一筆，不會重複記</li>
          <li>紀錄在 <code>v-model</code>（淨重、毛重、扣重、判定、時間），下方顯示筆數與合計</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptWeighStation, useSerialPort, parseScaleReading } from '@/components/library'</code>
        </p>
        <WeighStationDemo />
        <ChptCodeBlock class="mt-6" :code="weighSample" />
        <ApiTable of="ChptWeighStation" title="Props" :rows="weighProps" />
        <ApiTable of="ChptWeighStation" title="Events / 方法（ref）" :rows="weighEvents" />
        <ApiTable of="-" title="WeighRecord / 工具函式" :rows="weighHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>扣重是元件自己減的（秤的顯示不變）；如果要用秤本身的扣重，把扣重指令寫給秤、<code>tare</code> 保持 0 即可，
          秤送來的淨重（NT）會直接顯示。重量的精度以秤為準，<code>decimals</code> 只影響顯示與判定時的四捨五入。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptCountingScale ============ -->
    <section id="chpt-counting-scale" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCountingScale 點數秤</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>螺絲、墊片、端子、小零件用重量算數量：發料、包裝、盤點時不用一顆一顆數。
          接法和 ChptWeighStation 一樣，把 <code>useSerialPort</code> 解析出來的讀值傳進 <code>reading</code>。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>先放 <code>sample-size</code> 個樣品按「取樣」得到單重（<code>v-model:unit-weight</code>，同一個料號可以存起來下次直接用）</li>
          <li>數量 = 淨重 ÷ 單重，大字顯示；<code>target</code> 顯示還差幾個 / 多幾個，剛好時提示並送出 <code>reach</code></li>
          <li>單重修正（<code>enhance</code>）：數量還不到樣品的 2 倍且讀值很接近整數時，用更多個數重算單重，越點越準</li>
          <li>樣品太輕（相對秤的刻度）、重量落在兩個整數中間（混料或單重不準）時警示</li>
          <li>扣重放容器；「確認數量」送出 <code>confirm</code>（數量、淨重、單重、時間）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCountingScale } from '@/components/library'</code>
          —— 先放空盒按「扣重」，再放 10 顆按「取樣」，之後隨意加減。
        </p>
        <CountingScaleDemo />
        <ChptCodeBlock class="mt-6" :code="countingSample" />
        <ApiTable of="ChptCountingScale" title="Props" :rows="countingProps" />
        <ApiTable of="ChptCountingScale" title="Events / 方法（ref）" :rows="countingEvents" />
        <ApiTable of="-" title="工具函式" :rows="countingHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>點數的準確度取決於零件重量的一致性與秤的精度：
          單重差 1% 時算 1,000 個就可能差 10 個。單重差異大的零件（鑄件、有毛邊的）不適合點數；精度要求高時用更多樣品、精度更高的秤，
          或在每次取樣後用 <code>sample</code> 事件把單重存回後端，同一批料共用。</p>
      </DocLazy>
    </section>

    <!-- ============ useClipboard ============ -->
    <section id="use-clipboard" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useClipboard 剪貼簿</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>自己的按鈕要複製東西（「複製選取的列」「複製查詢網址」「複製錯誤代碼」），或要讀使用者剛複製的內容。
          只是一段文字旁邊放個複製圖示，直接用上面的 <code>ChptCopyButton</code>（它就是用這個做的）。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>先用 Clipboard API；非 https、舊瀏覽器、或權限被擋時退回 <code>execCommand('copy')</code>，兩種都失敗才算失敗</li>
          <li>傳<strong>二維陣列</strong>就寫成 TSV（tab 分欄、換行分列，格子裡有換行 / tab / 引號會自動加引號），貼到 Excel 剛好一格一格</li>
          <li><code>html</code> 同時放一份 HTML：貼到 Word / Outlook 是表格，貼到記事本是純文字</li>
          <li><code>copied</code> / <code>failed</code> 會在 <code>resetAfter</code> 後自動變回 false（按鈕的勾勾）；連按時只算最後一次</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useClipboard, copyToClipboard } from '@/components/library'</code>
          —— 複製表格後貼到 Excel 或 Word 試試看。
        </p>
        <ClipboardDemo />
        <ChptCodeBlock class="mt-6" :code="clipboardSample" />
        <ApiTable of="-" title="useClipboard(options)" :rows="clipboardApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>瀏覽器只允許在使用者操作（點擊、按鍵）當下複製，
          先 <code>await</code> 很久的 API 再複製可能被拒；需要先取資料時，讓使用者按第二次（「資料準備好了，按這裡複製」）。
          <code>read()</code> 第一次會跳出權限詢問，Firefox 與非 https 頁面不支援（<code>canRead</code> 為 false），一般的貼上請直接處理 <code>paste</code> 事件。
          複製的結果要讓螢幕閱讀器知道：自己的按鈕請搭配 <code>announce()</code>（示範就是這樣做）。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptPrintArea / usePrint ============ -->
    <section id="chpt-print-area" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPrintArea 列印區塊 / usePrint</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>報表、出貨單、點檢表要印紙本或存 PDF，但不要把側欄、頂列、按鈕一起印出來。
          列印期間只留下這一塊，解開捲動與固定高度讓長表格完整分頁；頁首頁尾每頁重複；深色模式自動切回淺色；印完全部還原。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPrintArea, usePrint } from '@/components/library'</code>
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-3">
          <ChptButton type="button" icon="print" :disabled="printBusy" @click="printReport">列印出貨日報</ChptButton>
          <ChptSwitch v-model="printPreview" label="畫面上顯示頁首頁尾" />
          <span class="text-sm text-content-secondary" aria-live="polite" data-print-demo-status>{{ printStatus }}</span>
        </div>
        <ChptPrintArea
          ref="printArea"
          class="rounded-lg border border-stroke-light bg-surface-primary p-4"
          title="出貨日報-2026-12-06"
          size="A4"
          margin="12mm"
          page-numbers
          :show-on-screen="printPreview"
          @print="printBusy = true"
          @after-print="onAfterPrint"
        >
          <template #header="{ printedAt }">
            <div class="flex items-end justify-between border-b-2 border-content-primary pb-2">
              <div>
                <p class="text-lg font-bold text-content-primary">出貨日報</p>
                <p class="text-xs text-content-secondary">一廠 · 成品倉</p>
              </div>
              <p class="text-xs text-content-secondary">列印時間 {{ printedAt.toLocaleString('zh-TW', { hour12: false }) }}</p>
            </div>
          </template>
          <div class="overflow-x-auto rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus" tabindex="0" role="region" aria-label="出貨明細">
            <table class="w-full min-w-[32rem] text-sm sr-only-parent">
              <caption class="sr-only">2026/12/06 出貨明細</caption>
              <thead>
                <tr class="border-b border-stroke-default text-left text-content-secondary">
                  <th scope="col" class="py-2 pr-3 font-medium">出貨單</th>
                  <th scope="col" class="py-2 pr-3 font-medium">客戶</th>
                  <th scope="col" class="py-2 pr-3 text-right font-medium">數量</th>
                  <th scope="col" class="py-2 font-medium">狀態</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in shipments" :key="r.no" class="break-inside-avoid border-b border-stroke-light">
                  <td class="py-2 pr-3 font-mono text-content-primary">{{ r.no }}</td>
                  <td class="py-2 pr-3 text-content-primary">{{ r.customer }}</td>
                  <td class="py-2 pr-3 text-right tabular-nums text-content-primary">{{ r.qty.toLocaleString() }}</td>
                  <td class="py-2"><ChptTag :label="r.done ? '已出貨' : '待出貨'" :color="r.done ? 'success' : 'warning'" size="xs" /></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-3 hidden text-xs text-content-secondary print:block">本表由系統產生，簽核後生效。</p>
          <template #footer>
            <div class="flex justify-between border-t border-stroke-default pt-2 text-xs text-content-secondary">
              <span>倉管：＿＿＿＿＿</span>
              <span>主管：＿＿＿＿＿</span>
            </div>
          </template>
        </ChptPrintArea>
        <ChptCodeBlock class="mt-6" :code="printSample" />
        <ApiTable of="ChptPrintArea" title="Props / Events / Slots" :rows="printAreaProps" />
        <ApiTable of="-" title="expose 與 usePrint(options)" :rows="usePrintRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>分頁：</strong>用 Tailwind 的 <code>break-before-page</code>（從新的一頁開始）、
          <code>break-inside-avoid</code>（這一列 / 這張卡不要被切開）；<code>hidden print:block</code> 只在紙上出現、<code>print:hidden</code> 只在畫面上出現。
          使用者直接按 Ctrl+P 時，深色模式一樣會切回淺色（useDarkMode 監聽 beforeprint）。</p>
      </DocLazy>
    </section>

    <section id="chpt-label-sheet" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLabelSheet 標籤排版列印</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>料號標籤、箱貼、資產標籤、樣品標籤，用一般印表機印在整張標籤紙上（A4 3 x 8、2 x 7…），不必另外買標籤機。
          依標籤紙規格（mm）排版，畫面上等比例縮小預覽，列印時以實際尺寸輸出；每張標籤的內容由插槽決定（可放條碼、QR Code）。
          用過一部分的標籤紙，點第一頁的格子改從那一格開始印；印表機有偏移時用 <code>offset-x</code> / <code>offset-y</code> 校正。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLabelSheet, LABEL_SHEET_PRESETS } from '@/components/library'</code>
        </p>
        <LabelSheetDemo />
        <ChptCodeBlock class="mt-6" :code="labelSheetSample" />
        <ApiTable of="ChptLabelSheet" title="Props" :rows="labelSheetProps" />
        <ApiTable of="ChptLabelSheet" title="Events / Slots" :rows="labelSheetEvents" />
        <ApiTable of="ChptLabelSheet" title="方法（ref）" :rows="labelSheetMethods" />
        <ApiTable of="-" title="LabelSheetLayout（單位 mm）" :rows="labelLayoutRows" />
        <ApiTable of="-" title="內建規格與工具函式" :rows="labelHelperRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>列印對話框的「縮放」要選 100%（實際大小）、邊界選「無」，否則標籤會整體偏移或縮小。
          第一次用新的標籤紙時，先開「印出格線」印在白紙上，疊在標籤紙上對光檢查，再用偏移校正。內容的字級請用 mm（例如 <code>text-[2.6mm]</code>），預覽與紙上的比例才會一致。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptSpace ============ -->
    <section id="chpt-space" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSpace 間距</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>一排按鈕、一組標籤、表單下方的動作列。間距用同一組尺度（xs 4 / sm 8 / md 16 / lg 24px），
          取代到處手寫的 <code>flex gap-*</code>；<code>#split</code> 插槽在項目之間自動插分隔。
        </p>
        <div class="space-y-4 rounded-lg border border-stroke-light p-4">
          <ChptSpace>
            <ChptButton size="sm">儲存</ChptButton>
            <ChptButton size="sm" is-outline>取消</ChptButton>
            <ChptButton v-if="false" size="sm">不會出現（也不會多一個間距）</ChptButton>
          </ChptSpace>
          <ChptSpace size="xs">
            <template #split><span class="text-content-tertiary" aria-hidden="true">|</span></template>
            <a href="#chpt-space" class="text-sm text-accent hover:underline">編輯</a>
            <a href="#chpt-space" class="text-sm text-accent hover:underline">複製</a>
            <a href="#chpt-space" class="text-sm text-danger hover:underline">刪除</a>
          </ChptSpace>
          <ChptSpace wrap :size="['sm', 'xs']">
            <ChptTag v-for="t in spaceTags" :key="t" :label="t" size="sm" />
          </ChptSpace>
        </div>
        <ChptCodeBlock class="mt-6" :code="spaceSample" />
        <ApiTable of="ChptSpace" title="Props / Slots" :rows="spaceProps" />
      </DocLazy>
    </section>

  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { computed, ref, useTemplateRef } from 'vue'
import { ChptSplitter, ChptAffix, ChptCopyButton, ChptEllipsis, ChptCountdown, ChptWatermark, ChptButton, ChptTag, ChptCodeBlock, ChptSpace } from '@/components/library'
import { ChptPrintArea, ChptSwitch } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import ClipboardDemo from './_ClipboardDemo.vue'
import StopwatchDemo from './_StopwatchDemo.vue'
import TimeStudyDemo from './_TimeStudyDemo.vue'
import ShiftClockDemo from './_ShiftClockDemo.vue'
import TaktTimerDemo from './_TaktTimerDemo.vue'
import ProcessTimersDemo from './_ProcessTimersDemo.vue'
import EnvMonitorDemo from './_EnvMonitorDemo.vue'
import NgLockDemo from './_NgLockDemo.vue'
import TorqueSequenceDemo from './_TorqueSequenceDemo.vue'
import InspectionDueDemo from './_InspectionDueDemo.vue'
import BatchWeighingDemo from './_BatchWeighingDemo.vue'
import DualVerifyDemo from './_DualVerifyDemo.vue'
import ErrorProofDemo from './_ErrorProofDemo.vue'
import FirstArticleDemo from './_FirstArticleDemo.vue'
import LineClearanceDemo from './_LineClearanceDemo.vue'
import LockoutDemo from './_LockoutDemo.vue'
import SampleRetainDemo from './_SampleRetainDemo.vue'
import SerialPortDemo from './_SerialPortDemo.vue'
import WeighStationDemo from './_WeighStationDemo.vue'
import CountingScaleDemo from './_CountingScaleDemo.vue'
import LabelSheetDemo from './_LabelSheetDemo.vue'
import { ChptMenu } from '@/components/library'
import { lazyDemo } from './docLazy.js'

const labelSheetSample = `<ChptLabelSheet v-model:start-at="startAt" :items="parts" layout="a4-3x8" :copies="2" title="料號標籤">
  <template #default="{ item }">
    <div class="text-[2.6mm] font-semibold">{{ item.name }}</div>
    <ChptBarcode :value="item.pn" :module-width="1" :height="28" />
  </template>
</ChptLabelSheet>

<!-- 自訂規格（mm） -->
<ChptLabelSheet :items="assets" :layout="{ pageWidth: 210, pageHeight: 297, columns: 4, rows: 12,
  labelWidth: 45.7, labelHeight: 21.2, marginTop: 21.6, marginLeft: 9.7, gapX: 2.5, gapY: 0 }" />`
const labelSheetProps = [
  { name: 'items', type: 'unknown[]', def: '[]', desc: '要印的資料，每筆一張（乘上 copies）' },
  { name: 'layout', type: "LabelSheetLayout | 'a4-3x8' | 'a4-2x7' | 'a4-3x11' | 'a4-2x4' | 'a4-4x10' | 'letter-3x10'", def: "'a4-3x8'", desc: '標籤紙規格：內建名稱或自訂 mm 數值' },
  { name: 'v-model:startAt', type: 'number', def: '1', desc: '第一頁從第幾格開始（1 起），用過的標籤紙前面留空' },
  { name: 'copies', type: 'number', def: '1', desc: '每筆印幾份（相鄰排列）' },
  { name: 'pickStart', type: 'boolean', def: 'true', desc: '點第一頁的格子設定起始格' },
  { name: 'outline / printOutline', type: 'boolean', def: 'true / false', desc: '畫面上顯示格線 / 列印時也印格線（對位測試）' },
  { name: 'offsetX / offsetY', type: 'number', def: '0', desc: '印表機偏移校正（mm，正值往右 / 往下）' },
  { name: 'padding', type: 'number', def: '2', desc: '標籤內距（mm）' },
  { name: 'toolbar', type: 'boolean', def: 'true', desc: '上方的摘要與列印鈕' },
  { name: 'title', type: 'string', def: "''", desc: '列印時的文件標題（另存 PDF 的檔名）' },
  { name: 'label', type: 'string', def: "'標籤排版'", desc: '區塊名稱（報讀用）' },
]
const labelSheetEvents = [
  { name: 'print', type: '() => void', def: '—', desc: '開始列印（對話框打開前）' },
  { name: '#default', type: 'slot { item, index, copy }', def: '—', desc: '一張標籤的內容' },
]
const labelSheetMethods = [
  { name: 'print()', type: '() => Promise<boolean>', def: '—', desc: '以紙張實際尺寸、邊界 0 列印；false 代表沒有印' },
  { name: 'pages', type: 'LabelSheetPage[]', def: '—', desc: '排好的每一頁（每格的位置、資料、是否跳過）' },
]
const labelLayoutRows = [
  { name: 'pageWidth / pageHeight', type: 'number', def: '—', desc: '紙張寬 / 高' },
  { name: 'columns / rows', type: 'number', def: '—', desc: '每列幾張 / 幾列' },
  { name: 'labelWidth / labelHeight', type: 'number', def: '—', desc: '單張標籤寬 / 高' },
  { name: 'marginTop / marginLeft', type: 'number', def: '—', desc: '第一張標籤左上角離紙張邊緣' },
  { name: 'gapX / gapY', type: 'number', def: '—', desc: '標籤之間的橫向 / 直向間距' },
]
const labelHelperRows = [
  { name: 'LABEL_SHEET_PRESETS', type: 'Record<LabelSheetPreset, LabelSheetLayout>', def: '—', desc: '內建規格：A4 3x8、2x7、3x11、2x4、4x10，Letter 3x10' },
  { name: 'paginateLabels(items, layout, { startAt, copies })', type: 'LabelSheetPage[]', def: '—', desc: '排版計算（startAt 0 起）；可用來產生 PDF 或標籤機資料' },
  { name: 'validateLabelSheet(layout)', type: "('invalid' | 'overflowX' | 'overflowY')[]", def: '—', desc: '檢查規格是否合理、有沒有超出紙張' },
  { name: 'labelPosition(layout, slot) / labelSheetCapacity(layout)', type: '{ row, column, x, y } / number', def: '—', desc: '第幾格的位置（mm）/ 一張幾格' },
]

// 只在下方段落用到的元件：段落渲染時才下載
const ChptAppShell = lazyDemo(() => import('@/components/library/ui/ChptAppShell.vue'))
const ChptVirtualList = lazyDemo(() => import('@/components/library/ui/ChptVirtualList.vue'))
const ChptCarousel = lazyDemo(() => import('@/components/library/ui/ChptCarousel.vue'))

// ---- AppShell ----
const shellMenu = [
  { key: 'dash', label: '總覽', icon: 'dashboard' },
  { key: 'wo', label: '工單', icon: 'assignment', badge: 12 },
  {
    key: 'quality', label: '品質', icon: 'verified',
    children: [
      { key: 'spc', label: 'SPC 管制圖' },
      { key: 'ncr', label: '不合格品' },
    ],
  },
  { key: 'equip', label: '設備', icon: 'precision_manufacturing' },
  { key: 'settings', label: '設定', icon: 'settings' },
]
const shellActive = ref('dash')
const shellTitle = computed(() => {
  const all = shellMenu.flatMap((m) => [m, ...(m.children || [])])
  return all.find((m) => m.key === shellActive.value)?.label ?? ''
})
const shellSample = `<ChptAppShell persist-key="mes-shell">
  <template #header>
    <img src="/logo.svg" alt="MES" class="h-6" />
    <UserMenu class="ml-auto" />
  </template>
  <!-- 窄螢幕時同一個插槽放進抽屜：isMobile 為 true、collapsed 一律 false -->
  <template #sidebar="{ collapsed }">
    <ChptMenu :items="menu" :collapsed="collapsed" aria-label="主選單" />
  </template>
  <RouterView />
</ChptAppShell>`
const shellProps = [
  { name: 'collapsed', type: 'boolean', def: '—', desc: '側欄收合（v-model:collapsed）；不綁時元件自己管' },
  { name: 'persistKey', type: 'string', def: "''", desc: '把收合狀態記在 localStorage 的鍵；不給不記' },
  { name: 'breakpoint', type: 'number', def: '1024', desc: '元件寬度（px）小於這個值時側欄變抽屜；量的是元件本身，不是視窗' },
  { name: 'sidebarWidth / collapsedWidth', type: 'string', def: "'15rem' / '4rem'", desc: '側欄展開 / 收合寬度（與 ChptMenu 一致）' },
  { name: 'headerHeight', type: 'string', def: "'3.5rem'", desc: '頁首高度' },
  { name: 'sidebarLabel', type: 'string', def: "'主選單'", desc: '抽屜對話框的名稱' },
  { name: 'contained', type: 'boolean', def: 'false', desc: '放在固定大小的容器裡：主內容自己捲動、抽屜只蓋住元件；主內容改用一般 div（頁面已有 <main>）' },
  { name: 'closeOnNavigate', type: 'boolean', def: 'true', desc: '點抽屜裡的連結（a[href]）後自動關閉' },
  { name: 'mainId', type: 'string', def: '自動', desc: '主內容的 id（「跳到主要內容」的目標）' },
  { name: 'update:collapsed', type: 'event (collapsed)', def: '—', desc: '桌面收合 / 展開' },
  { name: 'drawer', type: 'event (open)', def: '—', desc: '窄螢幕抽屜開 / 關' },
]
const shellSlots = [
  { name: '#header', type: '{ collapsed, isMobile, toggle }', def: '—', desc: '頁首內容（收合鈕右邊）：Logo、使用者選單、通知' },
  { name: '#sidebar', type: '{ collapsed, isMobile, close }', def: '—', desc: '側欄；沒給就沒有側欄與收合鈕。按鈕型選單項目可在選取後呼叫 close() 關抽屜' },
  { name: '#default', type: '—', def: '—', desc: '主內容（<main>；contained 時為 div）' },
  { name: '#footer', type: '—', def: '—', desc: '頁尾' },
  { name: 'expose', type: 'toggle / openDrawer / closeDrawer / isMobile / collapsed', def: '—', desc: '從外部控制' },
]

// ---- ChptPrintArea / usePrint ----
const printArea = useTemplateRef('printArea')
const printPreview = ref(false)
const printBusy = ref(false)
const printStatus = ref('')
const shipments = Array.from({ length: 36 }, (_, i) => ({
  no: `SO-2026-${String(1201 + i).padStart(4, '0')}`,
  customer: ['宏達電子', '聯穎科技', '晶創半導體', '昇陽光電'][i % 4],
  qty: 120 + ((i * 337) % 2400),
  done: i % 5 !== 3,
}))
async function printReport() {
  printStatus.value = ''
  await printArea.value?.print()
}
function onAfterPrint() {
  printBusy.value = false
  printStatus.value = '列印對話框已關閉'
}
const printSample = `<ChptButton icon="print" @click="area.print()">列印</ChptButton>

<ChptPrintArea ref="area" title="出貨日報-2026-12-06" size="A4" margin="12mm" page-numbers>
  <template #header="{ printedAt }">出貨日報 · {{ printedAt.toLocaleString() }}</template>
  <table>…</table>
  <template #footer>倉管：＿＿＿＿  主管：＿＿＿＿</template>
</ChptPrintArea>

// 不用元件：印任何元素 / 選擇器
const { print, printing } = usePrint({ orientation: 'landscape' })
print(chartCard, { title: '週報', beforePrint: () => loadAll() })`
const printAreaProps = [
  { name: 'title', type: 'string', def: '—', desc: '列印期間的文件標題，也是「另存為 PDF」的預設檔名' },
  { name: 'size / orientation', type: "string / 'portrait'|'landscape'", def: '—', desc: "紙張（'A4'、'letter'、'80mm 200mm'）與方向；不給由使用者在對話框選" },
  { name: 'margin', type: 'string', def: '—', desc: "頁面邊界，CSS 寫法（'12mm'、'10mm 12mm'）" },
  { name: 'pageNumbers', type: 'boolean', def: 'false', desc: '右下角印「第 n 頁，共 m 頁」（Chrome 131+、Safari 18.2+；其他瀏覽器忽略）' },
  { name: 'printBackground', type: 'boolean', def: 'true', desc: '印出背景色（標籤底色、狀態色塊）' },
  { name: 'lightTheme', type: 'boolean', def: 'true', desc: '列印期間切回淺色，不改使用者的偏好' },
  { name: 'showOnScreen', type: 'boolean', def: 'false', desc: '頁首頁尾也顯示在畫面上（預覽用）' },
  { name: 'beforePrint', type: '() => void | boolean | Promise', def: '—', desc: '列印前呼叫（例如載入全部資料）；回傳 false 取消' },
  { name: 'print / after-print', type: 'event', def: '—', desc: '開始列印（對話框打開前）/ 對話框關閉（列印或取消都會觸發，瀏覽器分不出來）' },
  { name: '#header / #footer', type: '{ printedAt }', def: '—', desc: '每一頁重複的頁首頁尾（用 table 的 thead / tfoot）' },
  { name: '#default', type: '{ printing }', def: '—', desc: '要印的內容' },
]
const usePrintRows = [
  { name: 'ChptPrintArea expose', type: 'print(overrides?) / printing', def: '—', desc: 'print 回傳 Promise<boolean>：false 代表沒有印（取消或正在列印）' },
  { name: 'print(target?, options?)', type: 'Element | ref | 元件 | 選擇器', def: '整頁', desc: '只印目標；不給印整頁但仍套用 @page 與淺色。找不到目標回傳 false' },
  { name: 'printing', type: 'Readonly<Ref<boolean>>', def: '—', desc: 'beforePrint 到對話框關閉之間為 true；這段期間再呼叫 print 會被忽略' },
  { name: 'options', type: 'PrintOptions', def: '—', desc: '同 ChptPrintArea 的 props，另有 afterPrint；usePrint(defaults) 給預設，print 時可覆蓋' },
  { name: 'holdLightForPrint()', type: '() => release', def: '—', desc: '自己控制列印流程時，暫時切回淺色；呼叫回傳的函式還原' },
]

// ---- Splitter ----
const split = ref(35)
const orders = Array.from({ length: 12 }, (_, i) => `WO-2026-${String(900 + i).padStart(4, '0')}`)
const splitterSample = `<ChptSplitter v-model="size" aria-label="工單清單與明細" :min="20" :max="80">
  <template #start><OrderList /></template>
  <template #end><OrderDetail /></template>
</ChptSplitter>`
const splitterProps = [
  { name: 'modelValue', type: 'number', def: '50', desc: '第一個面板的百分比（v-model）' },
  { name: 'direction', type: "'horizontal' | 'vertical'", def: "'horizontal'", desc: '左右 / 上下' },
  { name: 'min / max / step', type: 'number', def: '10 / 90 / 2', desc: '範圍與鍵盤每次調整量' },
  { name: 'ariaLabel', type: 'string', def: "'調整面板大小'", desc: '分隔線的名稱（說明它分開什麼）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
  { name: 'resize-end', type: 'event (value)', def: '—', desc: '拖曳放開、鍵盤調整、收合後送出，附調整後的大小（適合存偏好）' },
]

// ---- VirtualList ----
const list = useTemplateRef('list')
function makeSerials(from, n) {
  return Array.from({ length: n }, (_, i) => ({ sn: `SN-${String(from + i).padStart(6, '0')}`, ok: (from + i) % 37 !== 0 }))
}
const serials = ref(makeSerials(0, 10_000))
const loadingMore = ref(false)
function loadMore() {
  loadingMore.value = true
  setTimeout(() => {
    serials.value = [...serials.value, ...makeSerials(serials.value.length, 1000)]
    loadingMore.value = false
  }, 600)
}
const virtualSample = `<ChptVirtualList :items="rows" :item-height="36" height="18rem" key-field="sn" @reach-bottom="loadMore">
  <template #default="{ item, index }">…</template>
</ChptVirtualList>

listRef.value.scrollToIndex(5000, 'center')`
const virtualProps = [
  { name: 'items / itemHeight', type: 'T[] / number', def: '—', desc: '資料與每列高度（px，必須固定）' },
  { name: 'height', type: 'string', def: "'24rem'", desc: '清單高度' },
  { name: 'overscan', type: 'number', def: '6', desc: '可視範圍外多畫幾列' },
  { name: 'keyField', type: 'string', def: '索引', desc: '每列的 key 是哪個欄位。列裡有輸入框、按鈕的一定要給：用索引時，前面多一筆，焦點、打到一半的字就跑到別列上' },
  { name: 'threshold / loading', type: 'number / boolean', def: '120 / false', desc: '距底多少 px 送出 reach-bottom／載入中' },
  { name: 'reach-bottom', type: 'event', def: '—', desc: '到底送一次；新資料進來後可再觸發' },
  { name: 'scrollToIndex(i, align?)', type: 'ref 方法', def: '—', desc: "align: 'start' | 'center' | 'end'" },
  { name: 'emptyText', type: 'string', def: "'沒有資料'", desc: '沒有資料時顯示的文字' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '清單的無障礙名稱' },
  { name: 'scroll', type: 'event (scrollTop)', def: '—', desc: '捲動時送出目前的 scrollTop' },
]

// ---- Affix ----
const affixed = ref(false)
const affixSample = `<ChptAffix :offset-top="64" affixed-class="shadow-md" @change="v => stuck = v">
  <ChptFilterBar v-model="query" :filters="filters" />
</ChptAffix>`
const affixProps = [
  { name: 'offsetTop', type: 'number', def: '0', desc: '距離捲動容器頂端（px）' },
  { name: 'affixedClass', type: 'string', def: "''", desc: '貼住時額外加上的 class' },
  { name: 'zIndex', type: 'string', def: "'z-20'", desc: '疊層' },
  { name: 'change / #default', type: 'event (affixed) / slot { affixed }', def: '—', desc: '貼住狀態' },
]

// ---- Carousel ----
const notices = [
  { tag: '安全宣導', title: '本週無工安事故 · 連續 128 天', body: '進入產線請配戴靜電手環與護目鏡。', tone: 'bg-accent-subtle text-accent-on-subtle' },
  { tag: '產線公告', title: 'SMT-02 將於 9/30 08:00 停機保養', body: '預計 4 小時，相關工單已調整至 SMT-03。', tone: 'bg-warning-subtle text-warning-on-subtle' },
  { tag: '品質', title: '9 月綜合良率 98.26%', body: '較 8 月提升 0.35%，感謝各線同仁。', tone: 'bg-success-subtle text-success-on-subtle' },
]
const carouselSample = `<ChptCarousel :items="notices" aria-label="廠區公告" autoplay :interval="4000">
  <template #default="{ item }">…</template>
</ChptCarousel>`
const carouselProps = [
  { name: 'items / ariaLabel', type: 'unknown[] / string', def: '—', desc: '每張的資料／輪播的名稱（必填）' },
  { name: 'modelValue', type: 'number', def: '0', desc: '目前第幾張（v-model）' },
  { name: 'autoplay / interval', type: 'boolean / number', def: 'false / 5000', desc: '自動播放與間隔' },
  { name: 'loop / arrows / indicators', type: 'boolean', def: 'true', desc: '循環／左右箭頭／指示點' },
  { name: 'height', type: 'string', def: "'16rem'", desc: '高度' },
  { name: '@change', type: 'event (current, previous)', def: '—', desc: '切換到另一張時' },
]

// ---- 小工具 ----
const longText = 'SMT-02 回焊爐第 3 溫區溫度異常偏低（量測 228°C，規格 235±5°C），已暫停投料並通知設備課檢修；影響工單 WO-2026-0917、0918，已改由 SMT-03 生產，預計 14:00 恢復。'
const maintenanceAt = new Date(Date.now() + 2 * 86_400_000 + 3 * 3_600_000 + 25 * 60_000)
const changeoverAt = new Date(Date.now() + 3 * 60_000)
const smallUtilsSample = `<ChptCopyButton text="WO-2026-0917" subject="工單號" />
<ChptEllipsis :text="description" :lines="2" expandable />
<ChptCountdown :value="nextMaintenance" title="距離定期保養" format="D 天 HH:mm:ss" @finish="notify" />
<ChptWatermark :content="[user.name, today]"><Report /></ChptWatermark>`
const copyButtonProps = [
  { name: 'text', type: 'string', def: '—', desc: '要複製的文字（必填）' },
  { name: 'label', type: 'string', def: "''", desc: '按鈕文字；不給時只有圖示' },
  { name: 'subject', type: 'string', def: "''", desc: '只有圖示時螢幕閱讀器唸的對象（例如「工單號」）；不給時唸出內容本身' },
  { name: 'tooltip / copiedText', type: 'string', def: "'複製' / '已複製'", desc: '提示文字與複製成功後的文字' },
  { name: 'resetAfter', type: 'number', def: '2000', desc: '「已複製」狀態維持多久（ms）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
  { name: '@copy / @error', type: 'event (text) / (error)', def: '—', desc: '複製成功／失敗（例如瀏覽器拒絕剪貼簿權限）' },
]
const ellipsisProps = [
  { name: 'text', type: 'string', def: "''", desc: '文字；也可用預設插槽' },
  { name: 'lines', type: 'number', def: '1', desc: '最多顯示幾行' },
  { name: 'expandable / expandText / collapseText', type: 'boolean / string', def: "false / '展開' / '收起'", desc: '被截斷時顯示「展開」按鈕' },
  { name: 'tooltip', type: 'boolean', def: 'true', desc: '被截斷時滑鼠停留顯示全文' },
  { name: 'block', type: 'boolean', def: 'false', desc: '撐滿父元素寬度' },
  { name: '@toggle', type: 'event (expanded)', def: '—', desc: '展開／收起' },
]
const countdownProps = [
  { name: 'value', type: 'Date | number | string', def: '—', desc: '目標時間（必填）：Date、毫秒時間戳或可被 Date 解析的字串' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'format', type: 'string', def: "'HH:mm:ss'", desc: '顯示格式（D、HH、mm、ss、SSS）' },
  { name: 'warningThreshold', type: 'number', def: '0', desc: '剩餘毫秒少於此值時顯示警示色' },
  { name: 'finishedText', type: 'string', def: "'時間到'", desc: '倒數結束後顯示的文字' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '尺寸' },
  { name: 'interval', type: 'number', def: '1000', desc: '更新間隔（ms）；格式含毫秒時自動縮短' },
  { name: '@finish / @change', type: 'event — / (remaining)', def: '—', desc: '倒數結束／每次更新（剩餘毫秒）；role=timer' },
  { name: '#default', type: 'slot { parts, remaining, text }', def: '—', desc: '自訂顯示' },
]
const watermarkProps = [
  { name: 'content', type: 'string | string[]', def: '—', desc: '浮水印文字（必填）；陣列時每個元素一行' },
  { name: 'rotate / fontSize', type: 'number', def: '-22 / 14', desc: '旋轉角度與字級' },
  { name: 'color', type: 'string', def: "'rgba(128, 128, 128, 0.18)'", desc: '文字顏色；預設半透明中性灰，兩個主題都適用' },
  { name: 'gap', type: '[number, number]', def: '[120, 90]', desc: '每一格之間的間距（px）' },
  { name: 'zIndex', type: 'number', def: '10', desc: '浮水印層的 z-index' },
  { name: '#default', type: 'slot', def: '—', desc: '要加浮水印的內容；SVG 背景鋪滿、不擋點擊，是嚇阻用，不是防護' },
]

// ===== ChptSpace =====
const spaceTags = ['SMT', 'DIP', '組裝', '測試', '包裝', '出貨', '品保', '倉儲', '工程', '生管']
const spaceSample = `<ChptSpace>
  <ChptButton>儲存</ChptButton>
  <ChptButton is-outline>取消</ChptButton>
</ChptSpace>

<ChptSpace size="xs">
  <template #split>|</template>
  <a>編輯</a><a>複製</a><a>刪除</a>
</ChptSpace>`
const spaceProps = [
  { name: 'size', type: "'xs'|'sm'|'md'|'lg'|number|[水平, 垂直]", def: "'sm'", desc: '間距；陣列時第二個值是換行時的列距' },
  { name: 'direction', type: "'horizontal'|'vertical'", def: "'horizontal'", desc: '方向' },
  { name: 'align / justify', type: 'start|center|end|baseline|stretch / start|center|end|between', def: '水平置中 / —', desc: '對齊與分布' },
  { name: 'wrap / block', type: 'boolean', def: 'false', desc: '換行；撐滿父層寬度' },
  { name: '#split', type: 'slot', def: '—', desc: '項目之間的分隔（v-if 關掉的項目不算）' },
]

// ---- ChptStopwatch ----
const stopwatchSample = `<ChptStopwatch
  v-model:laps="cycleTimes"
  :target="4000"
  :max-laps="10"
  @complete="saveStudy"
/>

// 自己算統計
const s = lapStats(cycleTimes.value, 4000) // { count, total, mean, stdDev, min, max, overTarget }
formatStopwatch(s.mean, 2) // '0:03.94'`
const stopwatchProps = [
  { name: 'laps', type: 'number[]', def: '[]', desc: '每段時間（毫秒），v-model:laps；可帶入先前的紀錄繼續量' },
  { name: 'target', type: 'number', def: '—', desc: '標準時間（毫秒）；超過的分段標紅並統計次數' },
  { name: 'maxLaps', type: 'number', def: '—', desc: '量到幾段自動暫停並送 complete' },
  { name: 'precision', type: 'number', def: '1', desc: '秒的小數位數（0–3）' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '時間文字大小' },
  { name: 'label', type: 'string', def: "'碼表'", desc: '群組名稱（螢幕閱讀器）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（也不顯示刪除按鈕）' },
  { name: '@lap', type: 'event (ms, n)', def: '—', desc: '記錄一段：時間與第幾段（從 1 起算）' },
  { name: '@start / @pause / @reset', type: 'event — / (elapsed) / —', def: '—', desc: '開始、暫停（累計毫秒）、重設' },
  { name: '@complete', type: 'event (laps)', def: '—', desc: '達到 maxLaps' },
]

// ---- ChptShiftClock / useShift ----
const shiftClockSample = `const shifts = [
  { name: '早班', start: '08:00', color: '#0ea5e9' },
  { name: '夜班', start: '20:00', color: '#6366f1' },
]

<ChptShiftClock :shifts="shifts" label="SMT-1" announce @change="reloadShiftData" />
<ChptShiftClock :shifts="shifts" variant="inline" />

// 報工時取生產日與班別
const { current, productionDate } = useShift({ shifts })
submit({ ...report, shift: current.value?.shift.name, date: productionDate.value })`
const shiftClockProps = [
  { name: 'shifts', type: 'ShiftSpec[]', def: '必填', desc: '班別 { name, start, end?, color? }；時間為 HH:mm，end 早於 start 視為隔天' },
  { name: 'now', type: 'Date | number | null', def: 'null', desc: '指定時間（模擬、回放）；不給時用目前時間並每秒更新' },
  { name: 'dayStart', type: 'string', def: '最早一班開始', desc: '生產日從幾點開始（HH:mm）' },
  { name: 'dayNaming', type: "'start' | 'end'", def: "'start'", desc: '生產日以開始那天或結束那天命名' },
  { name: 'showSeconds', type: 'boolean', def: 'false', desc: '時鐘顯示秒' },
  { name: 'variant', type: "'card' | 'inline'", def: "'card'", desc: '卡片或一行版' },
  { name: 'label', type: 'string', def: "''", desc: '名稱（例如產線），放進無障礙名稱' },
  { name: 'announce', type: 'boolean', def: 'false', desc: '換班時報讀「現在是夜班」' },
  { name: '@change', type: 'event (current, previous)', def: '—', desc: '換班；current 為 null 表示進入非上班時間' },
]
const shiftApi = [
  { name: 'shifts', type: 'ShiftSpec[] | Ref | getter', def: '—', desc: '班別' },
  { name: 'now / interval', type: 'Date | number | Ref / number', def: '— / 1000', desc: '指定時間（給了就不自己更新）；更新間隔 ms' },
  { name: 'dayStart / dayNaming', type: "string / 'start' | 'end'", def: '—', desc: '生產日切日時間與命名方式' },
  { name: 'onChange', type: '(current, previous) => void', def: '—', desc: '換班時呼叫一次' },
  { name: 'current', type: 'ComputedRef<ShiftInfo | null>', def: '—', desc: '{ shift, index, start, end, productionDate, elapsed, remaining, progress }；非上班時間為 null' },
  { name: 'next / productionDate / now', type: 'ComputedRef', def: '—', desc: '下一班 { shift, start, end, productionDate }；生產日 YYYY-MM-DD；現在時間' },
  { name: 'resolveShift(now, shifts, options)', type: '函式', def: '—', desc: '任一時刻的 { current, next, previous, untilNext }' },
  { name: 'productionDate(now, shifts, options)', type: '函式', def: '—', desc: '某個時刻的生產日（非上班時間算下一班的）' },
  { name: 'parseShiftTime / formatShiftDuration', type: '函式', def: '—', desc: "'HH:mm' → 分鐘；毫秒 → 'H:MM'" },
]

// ---- ChptEnvMonitor ----
const envSample = `<ChptEnvMonitor
  :sensors="sensors"
  :stale-after="5 * 60_000"
  sort-by-severity
  @alarm="(s, level) => api.raiseAlarm(s.id, level)"
  @recover="(s) => api.clearAlarm(s.id)"
/>

// 用 WebSocket 收讀值，pushEnvReading 會更新 value / updatedAt 並保留最近 60 筆走勢
const sensors = ref(await api.sensors(area.id)) // [{ id, label, unit, value, updatedAt, min, max, warnMin?, warnMax? }]
ws.onmessage = ({ data }) => {
  const r = JSON.parse(data) // { id, value, at }
  sensors.value = sensors.value.map((s) => (s.id === r.id ? pushEnvReading(s, r.value, r.at) : s))
}`
const envProps = [
  { name: 'sensors', type: 'EnvSensor[]', def: '—', desc: '感測點（必填）' },
  { name: 'staleAfter', type: 'number', def: '300000', desc: '多久沒更新視為斷線（毫秒）；0 不判斷' },
  { name: 'alarmInterval', type: 'number', def: '30000', desc: '警報中每隔多久再響（毫秒）；0 不重複' },
  { name: 'sortBySeverity', type: 'boolean', def: 'false', desc: '超限、斷線、預警排在前面' },
  { name: 'showTrend', type: 'boolean', def: 'true', desc: '顯示走勢（history 至少 2 筆）' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
]
const envEvents = [
  { name: 'alarm', type: "(sensor, level: 'alarm' | 'stale')", def: '—', desc: '進入超限或斷線（每次進入送一次）' },
  { name: 'warn', type: '(sensor)', def: '—', desc: '進入預警範圍' },
  { name: 'recover', type: '(sensor, from: EnvLevel)', def: '—', desc: '從超限或斷線恢復' },
  { name: 'acknowledge', type: '(sensor)', def: '—', desc: '按下靜音' },
  { name: 'acknowledge(id) / acknowledgeAll() / levels', type: 'function / Map', def: '—', desc: '用程式靜音；levels 為每個感測點目前的狀態' },
]
const envHelpers = [
  { name: 'EnvSensor', type: '{ id, label, value, unit?, updatedAt?, min?, max?, warnMin?, warnMax?, history?, decimals?, group? }', def: '—', desc: 'value 為 null 表示還沒有資料' },
  { name: 'envLevel(sensor, now, staleAfter) / valueLevel(sensor, value)', type: '=> EnvLevel', def: '—', desc: "'ok' | 'warn' | 'alarm' | 'stale' | 'nodata'；邊界值本身算在範圍內" },
  { name: 'envDeviation(sensor) / summarizeEnv(sensors, now, staleAfter)', type: 'function', def: '—', desc: '超出多少（高於上限為正、低於下限為負）；各狀態的數量' },
  { name: 'pushEnvReading(sensor, value, at, keep = 60)', type: '=> EnvSensor', def: '—', desc: '加一筆讀值並保留最近 keep 筆走勢' },
]
// ---- ChptNgLock ----
const ngLockSample = `<ChptNgLock
  v-model="run"
  :label="station.name"
  :consecutive="3"
  :window="20"
  :max-ng="4"
  :verify="(code) => api.verifySupervisor(code)"
  :reasons="['治具鬆動', '來料不良', '程式參數錯誤']"
  :requester="operator.id"
  :show-buttons="false"
  ref="lock"
  @lock="(state, records) => api.stopStation(station.id, state.reason, records)"
  @unlock="(info) => api.resumeStation(station.id, info.authorization)"
/>

// 判定來自設備：收到結果就記一筆；紀錄存在後端，重新整理後仍然鎖住
const run = ref(await api.currentRun(station.id))
device.onResult(({ sn, pass, defect }) => (pass ? lock.value.ok(sn) : lock.value.ng(sn, defect)))`
const ngLockProps = [
  { name: 'v-model', type: 'NgRecord[]', def: '—', desc: '上次解鎖之後的判定紀錄（必填）；解鎖時清空' },
  { name: 'consecutive', type: 'number', def: '3', desc: '連續幾件不良鎖機；0 不用這條' },
  { name: 'window', type: 'number', def: '0', desc: '看最近幾件；0 不用這條' },
  { name: 'maxNg', type: 'number', def: '0', desc: '最近 window 件裡不良達幾件鎖機' },
  { name: 'label', type: 'string', def: "''", desc: '站別或機台名稱' },
  { name: 'verify', type: '(credential, context) => Operator | null | Promise', def: '—', desc: '主管驗證；給了就用內建授權視窗解鎖' },
  { name: 'reasons', type: 'Array<string | AuthorizeReason>', def: '[]', desc: '解鎖原因選項' },
  { name: 'requester', type: 'string', def: "''", desc: '目前作業員工號（不能自己解鎖）' },
  { name: 'showButtons', type: 'boolean', def: 'true', desc: '顯示 OK / NG 按鈕' },
  { name: 'recentCount', type: 'number', def: '20', desc: '顯示最近幾件的結果' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const ngLockEvents = [
  { name: 'record', type: '(record: NgRecord)', def: '—', desc: '記了一筆' },
  { name: 'lock', type: '(state: NgLockState, records)', def: '—', desc: "鎖機；state.reason 為 'consecutive' 或 'rate'" },
  { name: 'blocked', type: '(record)', def: '—', desc: '鎖機中還想記錄（沒有記進去）' },
  { name: 'request-unlock', type: '(state)', def: '—', desc: '沒給 verify 時按下解鎖' },
  { name: 'unlock', type: '({ state, records, authorization })', def: '—', desc: '解鎖；authorization 為授權結果（unlock() 直接解鎖時為 null）' },
  { name: 'ok(code?) / ng(code?, reason?) / unlock() / requestUnlock() / state', type: 'function / NgLockState', def: '—', desc: '用程式記錄、解鎖；鎖機中 ok / ng 回傳 false' },
]
const ngLockHelpers = [
  { name: 'NgRecord', type: '{ ok, at, code?, reason? }', def: '—', desc: '一件的判定結果' },
  { name: 'evaluateNgLock(records, { consecutive?, window?, maxNg? })', type: '=> NgLockState', def: '—', desc: '{ locked, reason, streak, windowNg, windowSize, remaining }；後端可以用同一套規則' },
  { name: 'ngStreak(records) / windowStats(records, size) / runYield(records)', type: 'function', def: '—', desc: '結尾連續不良數；最近 size 件的不良數；本輪良率' },
]
// ---- ChptTorqueSequence ----
const torqueSample = `<ChptTorqueSequence
  ref="seq"
  v-model="attempts"
  :image="product.photo"
  :points="product.screws"
  :spec="{ min: 1.8, max: 2.2, angleMin: 20, angleMax: 120 }"
  :max-attempts="3"
  :auto-reset="2000"
  @pass="(list) => api.saveTorque(serial.value, list)"
  @fail="(point, list) => api.markNg(serial.value, { point: point.id, attempts: list })"
/>

// 電動起子的控制器每鎖完一顆送一筆結果
const product = await api.product(model) // screws: [{ id, label, x, y, min?, max? }]
tool.onResult(({ torque, angle }) => seq.value.submit({ torque, angle }))`
const torqueProps = [
  { name: 'v-model', type: 'TorqueAttempt[]', def: '—', desc: '這一件的每一次結果（必填）；換下一件時清空' },
  { name: 'points', type: 'TorquePoint[]', def: '—', desc: '鎖附位置，依順序（必填）' },
  { name: 'spec', type: '{ min, max, angleMin?, angleMax? }', def: '—', desc: '整體規格（必填）；位置可以覆寫' },
  { name: 'ordered', type: 'boolean', def: 'true', desc: '必須照順序；false 時可以點選位置' },
  { name: 'maxAttempts', type: 'number', def: '3', desc: '每顆最多鎖幾次（含第一次）；0 不限' },
  { name: 'image', type: 'string', def: "''", desc: '工件圖' },
  { name: 'aspect', type: 'string', def: "'4 / 3'", desc: '圖的長寬比（CSS aspect-ratio）' },
  { name: 'unit', type: 'string', def: "'N·m'", desc: '扭力單位' },
  { name: 'manual', type: 'boolean', def: 'false', desc: '顯示手動輸入' },
  { name: 'autoReset', type: 'number', def: '0', desc: '全部合格後多久自動清空（毫秒）；0 不自動' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const torqueEvents = [
  { name: 'attempt', type: '(attempt, point)', def: '—', desc: '每一筆結果' },
  { name: 'retry', type: '(point, attempt)', def: '—', desc: '不合格，還可以重鎖' },
  { name: 'pass', type: '(attempts)', def: '—', desc: '全部合格' },
  { name: 'fail', type: '(point, attempts)', def: '—', desc: '某一顆重鎖超過次數，整件 NG' },
  { name: 'reset', type: '()', def: '—', desc: '清空（換下一件）' },
  { name: 'submit({ torque, angle? }) / select(id) / reset() / progress', type: 'function / TorqueProgress', def: '—', desc: 'submit 回傳判定結果，沒有可鎖的位置時回傳 null' },
]
const torqueHelpers = [
  { name: 'TorquePoint', type: '{ id, label?, x?, y?, min?, max?, angleMin?, angleMax? }', def: '—', desc: '座標為 0–1 的相對位置' },
  { name: 'checkTorque(reading, spec)', type: "=> 'ok' | 'low' | 'high' | 'angle-low' | 'angle-high'", def: '—', desc: '判定一筆結果' },
  { name: 'torqueProgress(points, attempts, maxAttempts)', type: '=> TorqueProgress', def: '—', desc: "{ states, current, done, result: 'running' | 'pass' | 'fail', attempts }" },
  { name: 'pointSpec(point, spec) / gridLayout(count)', type: 'function', def: '—', desc: '位置實際用的規格；沒有座標時的格子位置' },
]
// ---- ChptInspectionDue ----
const inspectionSample = `<ChptInspectionDue
  v-model="lastInspection"
  :qty="counter.total"
  label="IPQC 巡檢"
  :every-qty="50"
  :every-ms="2 * 3600_000"
  :grace-ms="10 * 60_000"
  :sample-size="5"
  @overdue="(status) => api.notifyQa(line.id, status)"
  @inspect="(result) => router.push({ name: 'ipqc-form', query: { line: line.id, result } })"
/>

// 上次檢驗存在後端：{ at, qty }
const lastInspection = ref(await api.lastInspection(line.id))
watch(lastInspection, (v) => api.saveInspection(line.id, v))`
const inspectionProps = [
  { name: 'v-model', type: '{ at, qty }', def: '—', desc: '上次檢驗的時間（epoch 毫秒）與當時的累計產量（必填）' },
  { name: 'qty', type: 'number', def: '—', desc: '目前的累計產量（必填）' },
  { name: 'everyQty', type: 'number', def: '0', desc: '每做幾件檢驗一次；0 不用這條' },
  { name: 'everyMs', type: 'number', def: '0', desc: '每隔幾毫秒檢驗一次；0 不用這條' },
  { name: 'graceQty', type: 'number', def: '0', desc: '到期後再超過幾件算逾期' },
  { name: 'graceMs', type: 'number', def: '0', desc: '到期後再超過多久（毫秒）算逾期' },
  { name: 'soonRatio', type: 'number', def: '0.8', desc: '進度超過這個比例顯示「快到了」' },
  { name: 'label', type: 'string', def: "''", desc: '名稱' },
  { name: 'sampleSize', type: 'number', def: '0', desc: '每次抽幾件（顯示在提示裡）' },
  { name: 'alarmInterval', type: 'number', def: '60000', desc: '逾期時每隔多久再響（毫秒）；0 不重複' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（隱藏按鈕）' },
]
const inspectionEvents = [
  { name: 'due', type: '(status: InspectionStatus)', def: '—', desc: '到期（每一輪一次）；status.trigger 為先到的那一條' },
  { name: 'overdue', type: '(status)', def: '—', desc: '逾期（每一輪一次）' },
  { name: 'inspect', type: "(result: 'pass' | 'fail', status)", def: '—', desc: '記錄檢驗結果；status 為記錄前的狀態' },
  { name: 'inspect(result) / status', type: 'function / InspectionStatus', def: '—', desc: '用程式記錄（例如檢驗表單送出後）' },
]
const inspectionHelpers = [
  { name: 'inspectionStatus(rule, anchor, qty, now, soonRatio?)', type: '=> InspectionStatus', def: '—', desc: "{ state: 'ok' | 'soon' | 'due' | 'overdue', sinceQty, sinceMs, qtyLeft, msLeft, trigger, ratio }" },
  { name: 'markInspected(qty, now)', type: '=> { at, qty }', def: '—', desc: '新的基準點' },
]
// ---- ChptBatchWeighing ----
const batchWeighingSample = `<ChptBatchWeighing
  v-model="lines"
  :ingredients="recipe.items"
  :reading="scale.reading"
  mode="cumulative"
  unit="g"
  :decimals="1"
  @capture="(line, ing) => api.saveLine(batch.id, ing.id, line)"
  @wrong-material="(code, ing) => api.logError(batch.id, code, ing.id)"
  @complete="(lines) => api.finishBatch(batch.id, lines)"
/>

// 電子秤透過 useSerialPort 讀進來，每一行用 parseScaleReading 解析
const scale = useSerialPort({ baudRate: 9600, onLine: (line) => (reading.value = parseScaleReading(line)) })
// 配方：{ id, name, code: 'RM-100', target: 500, tolerance: 5 } 或 tolerancePct: 1
const lines = ref(await api.batchLines(batch.id))`
const batchWeighingProps = [
  { name: 'v-model', type: 'BatchLine[]', def: '—', desc: '這一批已秤的原料（必填）；按「下一批」時清空' },
  { name: 'ingredients', type: 'BatchIngredient[]', def: '—', desc: '配方原料，依順序秤（必填）' },
  { name: 'reading', type: 'ScaleReading | number | null', def: 'null', desc: '電子秤讀值；null 為沒有讀值' },
  { name: 'mode', type: "'cumulative' | 'tare'", def: "'cumulative'", desc: '累加（同一容器，自動扣前面已秤的）或每種各自扣重' },
  { name: 'requireLot', type: 'boolean', def: 'true', desc: '秤之前要先掃原料條碼' },
  { name: 'matchMaterial', type: '(code, ingredient) => boolean', def: '—', desc: '自訂料號比對；預設條碼以 code 開頭' },
  { name: 'unit', type: 'string', def: "'g'", desc: '重量單位' },
  { name: 'decimals', type: 'number', def: '1', desc: '小數位數（記錄的重量也會四捨五入）' },
  { name: 'stableMs', type: 'number', def: '800', desc: '秤沒有穩定旗標時，要穩定多久（毫秒）' },
  { name: 'stableDelta', type: 'number', def: '0', desc: '秤沒有穩定旗標時，容許的變動' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入原料條碼' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const batchWeighingEvents = [
  { name: 'scan', type: '(code, ingredient)', def: '—', desc: '掃到正確的原料' },
  { name: 'wrong-material', type: '(code, expected)', def: '—', desc: '掃到的不是目前這一種原料' },
  { name: 'capture', type: '(line: BatchLine, ingredient)', def: '—', desc: '確認一種原料的重量' },
  { name: 'complete', type: '(lines: BatchLine[])', def: '—', desc: '全部原料秤完' },
  { name: 'reset', type: '()', def: '—', desc: '按「下一批」清空' },
  { name: 'scan(code) / capture(force?) / reset() / progress / net / status / stable', type: 'function / value', def: '—', desc: '用程式掃描、確認（force 不檢查穩定，重量仍須合格）、清空；目前進度與讀值狀態' },
]
const batchWeighingHelpers = [
  { name: 'BatchIngredient', type: '{ id, name, code?, target, tolerance?, tolerancePct? }', def: '—', desc: '配方的一種原料' },
  { name: 'BatchLine', type: '{ ingredientId, lot?, net, at }', def: '—', desc: '一種原料的秤重紀錄' },
  { name: 'batchWeightStatus(net, ingredient)', type: "=> 'empty' | 'under' | 'ok' | 'over'", def: '—', desc: '判定重量；低於目標 1% 視為還沒放料，上下限都算合格' },
  { name: 'ingredientLimits / batchProgress / currentNet / batchTotal / matchesMaterial', type: 'function', def: '—', desc: '上下限；目前進度；從總重算淨重；已秤總重；預設料號比對' },
]
// ---- ChptDualVerify ----
const dualVerifySample = `<ChptDualVerify
  title="投料雙人覆核"
  :action="\`工單 \${wo.no} · 第 \${tank} 槽\`"
  :items="['槽內已清空', '原料標籤與工單一致']"
  :fields="[
    { id: 'lot', label: '原料批號', type: 'text' },
    { id: 'weight', label: '投料重量', unit: 'kg', tolerance: 0.1 },
  ]"
  :checker-roles="['leader', 'qa']"
  :performer="session.operator"
  :verify="(code, ctx) => api.lookupBadge(code, ctx.step)"
  @verified="(r) => api.saveCharge(wo.id, r)"
  @mismatch="(ids, values) => api.logMismatch(wo.id, ids, values)"
/>`
const dualVerifyProps = [
  { name: 'verify', type: '(credential, { step, action, method }) => Operator | null | Promise', def: '—', desc: '驗證工號或識別證（必填）；step 為 performer 或 checker' },
  { name: 'title', type: 'string', def: "'雙人覆核'", desc: '標題' },
  { name: 'action', type: 'string', def: "''", desc: '要覆核的作業（顯示並寫進結果）' },
  { name: 'items', type: 'Array<string | { id, label }>', def: '[]', desc: '兩人都要勾選的檢查項目' },
  { name: 'fields', type: 'DualVerifyField[]', def: '[]', desc: '兩人都要填、而且要一致的欄位' },
  { name: 'blind', type: 'boolean', def: 'true', desc: '盲核：覆核時看不到作業員填的值' },
  { name: 'checkerRoles', type: 'string[]', def: '[]', desc: '覆核人的職稱限定（Operator.role）；空陣列不限' },
  { name: 'performer', type: 'Operator | null', def: 'null', desc: '作業員已登入時帶入，第一步不必簽名' },
  { name: 'pattern', type: 'RegExp', def: '—', desc: '識別證格式；不符合的掃描不理會' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const dualVerifyEvents = [
  { name: 'performed', type: '({ action, performer, at, values })', def: '—', desc: '作業員簽名完成，等待覆核' },
  { name: 'verified', type: '(result: DualVerifyResult)', def: '—', desc: '覆核通過；含兩人、兩個時間、勾選項目與每個欄位的兩個值' },
  { name: 'mismatch', type: '(fieldIds, values)', def: '—', desc: '兩人填的值不一致' },
  { name: 'error', type: "(kind: 'denied' | 'self' | 'role' | 'failed', step)", def: '—', desc: '簽名失敗：號碼錯誤、覆核自己、職稱不符、verify 丟錯' },
  { name: 'reset', type: '()', def: '—', desc: '重新作業或下一筆' },
  { name: 'submit(method?) / recheck() / reset() / step / result', type: 'function / value', def: '—', desc: '用程式簽名目前這一步、不一致後重新覆核、清空；目前步驟與結果' },
]
const dualVerifyHelpers = [
  { name: 'DualVerifyField', type: "{ id, label, type?: 'number' | 'text', unit?, tolerance? }", def: '—', desc: '要比對的欄位；數字欄位相差不超過 tolerance 算一致' },
  { name: 'compareEntries(fields, a, b) / sameEntry(field, a, b)', type: '=> string[] / boolean', def: '—', desc: '不一致的欄位 id；單一欄位是否一致（後端可以用同一套規則）' },
  { name: 'missingEntries / checkerAllowed / normalizeEntry', type: 'function', def: '—', desc: '沒填或格式錯的欄位；覆核人是否可以覆核（ok / self / role）；文字正規化' },
]
// ---- ChptErrorProofCheck ----
const errorProofSample = `<ChptErrorProofCheck
  v-model="records"
  :devices="line.errorProofDevices"
  :since="shift.startedAt"
  :title="\`\${line.name} · \${shift.name}開工點檢\`"
  :operator="operator.id"
  @fail="(device, record) => api.reportFailure(line.id, device.id, record)"
  @ready="() => api.releaseLine(line.id)"
/>

// 裝置：{ id, name, station?, samples?: ['ok', 'ng'] }
const records = ref(await api.errorProofRecords(line.id, shift.startedAt))`
const errorProofProps = [
  { name: 'v-model', type: 'ErrorProofRecord[]', def: '—', desc: '驗證紀錄（必填）；可以只放本班的' },
  { name: 'devices', type: 'ErrorProofDevice[]', def: '—', desc: '要驗證的防呆裝置（必填）' },
  { name: 'since', type: 'number', def: '今天 0 點', desc: '本班開始時間（epoch 毫秒）；之前的紀錄不算' },
  { name: 'title', type: 'string', def: "''", desc: '標題，例如線別與班別' },
  { name: 'operator', type: 'string', def: "''", desc: '目前作業員（記在紀錄裡）' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只看結果）' },
]
const errorProofEvents = [
  { name: 'record', type: '(record, state)', def: '—', desc: '記了一筆樣品測試' },
  { name: 'fail', type: '(device, record)', def: '—', desc: '樣品判錯：防呆失效' },
  { name: 'verified', type: '(device)', def: '—', desc: '一個裝置驗證通過' },
  { name: 'ready', type: '()', def: '—', desc: '全部裝置驗證通過' },
  { name: 'record() / states / summary', type: '(deviceId, sample, correct) => record / value', def: '—', desc: '用程式記錄（設備回報結果）；每個裝置的狀態；總計' },
]
const errorProofHelpers = [
  { name: 'ErrorProofRecord', type: "{ deviceId, sample: 'ok' | 'ng', correct, at, operator? }", def: '—', desc: 'correct：OK 樣品通過、NG 樣品被擋下為 true' },
  { name: 'errorProofState(device, records, since)', type: '=> { status, last }', def: '—', desc: "status 為 'pending' | 'partial' | 'verified' | 'failed'；last 為每種樣品最後一次紀錄" },
  { name: 'summarizeErrorProof / deviceSamples / startOfDay', type: 'function', def: '—', desc: '{ total, verified, failed, pending, ready }；裝置要測的樣品；今天 0 點' },
]
// ---- ChptFirstArticle ----
const firstArticleSample = `<!-- 線邊 -->
<ChptFirstArticle
  v-model="records"
  :order-key="order.id"
  :checks="['尺寸量測在公差內', '外觀無刮傷、毛邊', '標籤內容與工單一致']"
  :judge="false"
  :operator="operator.name"
  @submit="(r) => api.saveFirstArticle(r)"
/>

<!-- 品保 -->
<ChptFirstArticle
  v-model="records"
  :order-key="order.id"
  :submitter="false"
  :reject-reasons="['尺寸超差', '外觀不良', '標籤錯誤']"
  :verify="(badge) => api.verifyInspector(badge)"
  @approve="(r) => { api.saveFirstArticle(r); line.release(order.id) }"
  @reject="(r) => api.saveFirstArticle(r)"
  @escalate="(key) => notify.engineer(\`\${key} 首件退回多次\`)"
/>`
const firstArticleProps = [
  { name: 'v-model', type: 'FirstArticleRecord[]', def: '—', desc: '首件紀錄（必填）' },
  { name: 'orderKey', type: 'string', def: '—', desc: '放行對象（必填），例如工單號或「線別-班別」' },
  { name: 'checks', type: 'string[]', def: '[]', desc: '送檢前要勾的自主檢查項目' },
  { name: 'rejectReasons', type: 'string[]', def: '[]', desc: '退回原因' },
  { name: 'verify', type: '(credential, context) => Operator | null | Promise', def: '—', desc: '品保刷卡驗證；有給時核准與退回走 ChptAuthorize' },
  { name: 'submitter', type: 'boolean', def: 'true', desc: '顯示自主檢查與送檢（線邊端）' },
  { name: 'judge', type: 'boolean', def: 'true', desc: '顯示核准／退回按鈕（品保端）' },
  { name: 'inspector', type: 'string', def: "''", desc: '沒有 verify 時的判定人' },
  { name: 'escalateAfter', type: 'number', def: '2', desc: '退回幾次後提示升級處理；0 不提示' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'operator', type: 'string', def: "''", desc: '作業員（送檢人）' },
  { name: 'showHistory', type: 'boolean', def: 'true', desc: '顯示紀錄' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const firstArticleEvents = [
  { name: 'submit', type: '(record)', def: '—', desc: '送檢' },
  { name: 'approve', type: '(record)', def: '—', desc: '核准放行' },
  { name: 'reject', type: '(record)', def: '—', desc: '退回（含 reason、note）' },
  { name: 'escalate', type: '(orderKey, rejects)', def: '—', desc: '退回次數達到 escalate-after' },
  { name: 'submit() / approve() / reject() / state', type: 'submit(note?) / approve(by?) / reject(reason, by?, note?) / value', def: '—', desc: '用程式送檢、核准、退回；目前狀態' },
]
const firstArticleHelpers = [
  { name: 'FirstArticleRecord', type: "{ id, key, kind: 'submit' | 'approve' | 'reject', at, attempt, by?, reason?, note? }", def: '—', desc: '一筆紀錄' },
  { name: 'firstArticleState / firstArticleHistory / canFirstArticle', type: 'function', def: '—', desc: "{ status: 'waiting' | 'submitted' | 'approved' | 'rejected', attempts, rejects, last, waitMs }；某對象的紀錄；能不能送檢／判定" },
]
// ---- ChptLineClearance ----
const lineClearanceSample = `<ChptLineClearance
  v-model="clearance"
  :areas="line.clearanceAreas"
  :belongs="(code) => nextOrder.materials.has(code)"
  :title="\`\${current.id} → \${nextOrder.id}\`"
  :operator="operator.id"
  @found="(f) => api.logLeftover(f)"
  @cleared="needSignOff = true"
/>

<!-- 清完請組長覆核 -->
<ChptDualVerify v-if="needSignOff" ... />`
const lineClearanceProps = [
  { name: 'v-model', type: 'ClearanceEntry[]', def: '—', desc: '清線紀錄（必填）' },
  { name: 'areas', type: 'ClearanceArea[]', def: '—', desc: '要檢查的區域（必填）' },
  { name: 'belongs', type: '(code) => boolean', def: '—', desc: '掃到的條碼屬於新工單時回傳 true（不算殘留）' },
  { name: 'title', type: 'string', def: "''", desc: '標題，例如換線的兩張工單' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄的人' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const lineClearanceEvents = [
  { name: 'confirm', type: '(entry: ClearanceConfirm)', def: '—', desc: '確認一區清空' },
  { name: 'found', type: '(entry: ClearanceFinding)', def: '—', desc: '找到殘留' },
  { name: 'removed', type: '(entry: ClearanceFinding)', def: '—', desc: '殘留已移除' },
  { name: 'cleared', type: '()', def: '—', desc: '全部區域確認清空且殘留處理完' },
  { name: 'scan() / confirm() / remove() / selectArea()', type: 'scan(code) / confirm(areaId) / remove(findingId) / selectArea(id | null)', def: '—', desc: '用程式登記殘留、確認區域、標記移除、選擇區域' },
  { name: 'summary / states', type: 'ClearanceSummary / ClearanceAreaState[]', def: '—', desc: '整體統計；每區狀態' },
]
const lineClearanceHelpers = [
  { name: 'ClearanceArea', type: '{ id, name, hint? }', def: '—', desc: '檢查區域' },
  { name: 'ClearanceEntry', type: "{ type: 'confirm', area, at, by? } | { type: 'found', code, area, at, by?, removedAt? }", def: '—', desc: '確認紀錄或殘留紀錄（都有 id）' },
  { name: 'clearanceAreas / summarizeClearance / canConfirmArea / openFindings', type: 'function', def: '—', desc: "每區 { status: 'pending' | 'leftover' | 'clear', open, confirm }；{ areas, clearAreas, openFindings, findings, done }；能否確認；未移除的殘留" },
]
// ---- ChptLockout ----
const lockoutSample = `<ChptBadgeLogin ... @login="(op) => (person = op.name)" @logout="person = ''" />
<ChptLockout
  v-model="loto"
  :points="machine.energyPoints"
  :person="person"
  require-lock-id
  :title="machine.name"
  @safe="api.setMachineState(machine.id, 'locked-out')"
  @released="api.setMachineState(machine.id, 'available')"
  @update:model-value="(entries) => api.saveLoto(machine.id, entries)"
/>`
const lockoutProps = [
  { name: 'v-model', type: 'LockoutEntry[]', def: '—', desc: '上鎖紀錄（必填）' },
  { name: 'points', type: 'EnergyPoint[]', def: '—', desc: '能源點（必填）' },
  { name: 'person', type: 'string', def: "''", desc: '目前操作的人；空的時候只能看' },
  { name: 'perPerson', type: 'boolean', def: 'true', desc: '每個人都要鎖住每個能源點；false 時每個點至少一把鎖' },
  { name: 'requireLockId', type: 'boolean', def: 'false', desc: '上鎖時要掃鎖具編號（否則以人名當編號）' },
  { name: 'title', type: 'string', def: "''", desc: '標題，例如設備名稱' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '等待鎖具編號時監聽掃描槍' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const lockoutEvents = [
  { name: 'lock / unlock', type: '(entry: LockoutLock)', def: '—', desc: '上鎖、解鎖' },
  { name: 'verify', type: '(entry: LockoutVerify)', def: '—', desc: '確認零能量' },
  { name: 'safe', type: '()', def: '—', desc: '進入可以作業' },
  { name: 'released', type: '()', def: '—', desc: '全部解鎖，可以復機' },
  { name: 'reject', type: "('point' | 'already' | 'lockInUse' | 'notLocked' | 'notOwner' | 'notReady', point)", def: '—', desc: '被擋下' },
  { name: 'lock() / unlock() / verify() / state', type: 'lock(pointId, lockId?) / unlock(pointId) / verify() / LockoutState', def: '—', desc: '以目前的人操作；目前狀態' },
]
const lockoutHelpers = [
  { name: 'EnergyPoint', type: "{ id, name, type?: 'electrical' | 'pneumatic' | 'hydraulic' | 'mechanical' | 'thermal' | 'chemical' | 'other', hint? }", def: '—', desc: '能源點' },
  { name: 'LockoutEntry', type: "{ type: 'lock' | 'unlock', point, person, lock, at } | { type: 'verify', person, at }", def: '—', desc: '上鎖、解鎖或零能量確認紀錄（都有 id）' },
  { name: 'lockoutState', type: '(points, entries, perPerson?) => LockoutState', def: '—', desc: "{ phase: 'idle' | 'locking' | 'locked' | 'safe' | 'unlocking', active, persons, byPoint, missing, verify }" },
  { name: 'activeLocks / currentSession / checkLock / checkUnlock', type: 'function', def: '—', desc: '目前掛著的鎖；這一輪的紀錄；上鎖、解鎖前的檢查' },
]
// ---- ChptSampleRetain ----
const sampleRetainSample = `<ChptSampleRetain
  v-model="samples"
  :retain-days="730"
  :locations="['RS-A1', 'RS-A2', 'RS-B1']"
  :operator="user.name"
  @register="(s) => api.addSample(s)"
  @dispose="(s) => api.disposeSample(s)"
/>

// 夜間排程用同一套函式產生待銷毀清單
const due = dueForDisposal(samples, toDateString(new Date()))`
const sampleRetainProps = [
  { name: 'v-model', type: 'RetainSample[]', def: '—', desc: '留樣紀錄（必填）' },
  { name: 'retainDays', type: 'number', def: '365', desc: '保存天數' },
  { name: 'locations', type: 'string[] | null', def: 'null', desc: '限定儲位；null 時任何儲位條碼都接受' },
  { name: 'allowMultiple', type: 'boolean', def: 'false', desc: '同一批可以留多份' },
  { name: 'dueSoonDays', type: 'number', def: '30', desc: '幾天內到期算快到期' },
  { name: 'today', type: 'string', def: "''", desc: '今天（YYYY-MM-DD）；沒給用裝置日期' },
  { name: 'operator', type: 'string', def: "''", desc: '登記人、銷毀人' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'recentMax', type: 'number', def: '5', desc: '最近登記顯示幾筆' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const sampleRetainEvents = [
  { name: 'register', type: '(sample: RetainSample)', def: '—', desc: '登記一份留樣' },
  { name: 'dispose', type: '(sample: RetainSample)', def: '—', desc: '銷毀一份留樣（含 disposedAt）' },
  { name: 'lookup', type: '(lot: string, samples: RetainSample[])', def: '—', desc: '查詢批號' },
  { name: 'reject', type: "('duplicate' | 'location' | 'notFound' | 'notDue', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / register() / dispose() / disposeAll() / cancel() / setMode()', type: 'scan(code) / register(lot, location) / dispose(id) / disposeAll() / cancel() / setMode(mode)', def: '—', desc: '用程式掃描、登記、銷毀、取消待掃儲位、切換模式' },
]
const sampleRetainHelpers = [
  { name: 'RetainSample', type: '{ id, lot, part?, location, retainedAt, until, qty?, by?, disposedAt?, disposedBy? }', def: '—', desc: '一份留樣' },
  { name: 'retainStatus', type: "(sample, today, dueSoonDays?) => 'kept' | 'dueSoon' | 'due' | 'disposed'", def: '—', desc: '留樣狀態' },
  { name: 'findRetained / dueForDisposal / summarizeRetain / checkRetain', type: 'function', def: '—', desc: '依批號找；待銷毀清單；統計；登記前檢查' },
  { name: 'addDays / daysLeft / toDateString', type: 'function', def: '—', desc: '日期工具' },
]
// ---- ChptTimeStudy ----
const timeStudySample = `<ChptTimeStudy
  v-model="readings"
  :elements="[
    { id: 'pick', name: '取上蓋' },
    { id: 'screw', name: '鎖螺絲', rating: 95 },
  ]"
  :allowance="12"
  :target-cycles="10"
  @complete="(result) => api.saveStandardTime(stationId, result.standard)"
/>`
const timeStudyProps = [
  { name: 'v-model', type: 'StudyReading[]', def: '—', desc: '量測紀錄（必填）' },
  { name: 'elements', type: 'StudyElement[]', def: '—', desc: '作業要素（必填，依順序；rating 為評比 %）' },
  { name: 'allowance', type: 'number', def: '10', desc: '寬放（%）' },
  { name: 'targetCycles', type: 'number', def: '10', desc: '目標循環數' },
  { name: 'hotkey', type: 'boolean', def: 'true', desc: '空白鍵開始／下一要素（焦點不在輸入框或按鈕時）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const timeStudyEvents = [
  { name: 'reading', type: '(reading: StudyReading)', def: '—', desc: '記錄一個要素的時間' },
  { name: 'exclude', type: '(reading: StudyReading)', def: '—', desc: '剔除或恢復一筆' },
  { name: 'complete', type: '(result: StudyResult)', def: '—', desc: '達到目標循環數' },
  { name: 'start() / next() / stop() / reset() / toggleExclude() / result', type: 'start() / next() / stop() / reset() / toggleExclude(cycle, element) / StudyResult', def: '—', desc: '用程式開始、下一要素、停止、清除、剔除；目前結果' },
]
const timeStudyHelpers = [
  { name: 'StudyReading', type: '{ cycle, element, ms, excluded? }', def: '—', desc: '一筆量測' },
  { name: 'StudyResult', type: '{ elements, normal, standard, cycles }', def: '—', desc: '結果（毫秒）' },
  { name: 'standardTime / elementStats / suggestOutliers / cyclesNeeded / completedCycles / timeStudyStats', type: 'function', def: '—', desc: '標準工時；要素統計；建議剔除；建議循環數；完成循環數；基本統計' },
]
// ---- ChptTaktTimer ----
const timersSample = `<ChptProcessTimers
  v-model="slots"
  :presets="[
    { label: '烘烤 4 小時', duration: 4 * 3600_000 },
    { label: '固化 30 分', duration: 30 * 60_000 },
  ]"
  @start="(slot) => api.saveSlot(slot)"
  @due="(slot) => api.notify(slot)"
  @take="(slot, overdue) => api.logBake(slot.note, { overdue })"
/>

// 槽位存在後端，重新整理後接回來繼續計時
const slots = ref(await api.slots(line.id)) // [{ id, label, duration?, startedAt?, target?, note? }]`
const timersProps = [
  { name: 'v-model', type: 'ProcessTimer[]', def: '—', desc: '槽位（必填）' },
  { name: 'presets', type: '{ label, duration }[]', def: '[]', desc: '開始時可選的時間（毫秒）；沒給用槽位的 duration' },
  { name: 'warnBefore', type: 'number', def: '60000', desc: '剩下多少毫秒時變警示色' },
  { name: 'alarmInterval', type: 'number', def: '15000', desc: '到點後每隔多久再響（毫秒）；0 不重複' },
  { name: 'allowPause', type: 'boolean', def: 'true', desc: '可以暫停' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（隱藏按鈕）' },
]
const timersEvents = [
  { name: 'start / pause / resume', type: '(timer: ProcessTimer)', def: '—', desc: '開始、暫停、繼續' },
  { name: 'stop', type: '(timer, elapsed: number)', def: '—', desc: '到點前停止（按兩次）；elapsed 為已計毫秒' },
  { name: 'due', type: '(timer: ProcessTimer)', def: '—', desc: '時間到（每次計時只送一次）' },
  { name: 'acknowledge', type: '(timer: ProcessTimer)', def: '—', desc: '到點後靜音' },
  { name: 'take', type: '(timer, overdue: number)', def: '—', desc: '到點後取出；overdue 為超過的毫秒' },
  { name: 'start(id, { duration?, note? }) / pause(id) / resume(id) / stop(id) / acknowledge(id) / take(id)', type: 'function', def: '—', desc: '用程式操作（例如掃描批號後開始；stop 不用確認）' },
]
const timersHelpers = [
  { name: 'ProcessTimer', type: '{ id, label, duration?, target?, startedAt?, pausedAt?, pausedTotal?, acknowledged?, note? }', def: '—', desc: 'startedAt 為 null 表示閒置' },
  { name: 'timerState(t, now) / timerRemaining(t, now) / timerElapsed(t, now)', type: 'function', def: '—', desc: "'idle' | 'running' | 'paused' | 'done'；剩餘（逾時為負）；已計時間" },
  { name: 'startTimer / pauseTimer / resumeTimer / resetTimer / acknowledgeTimer', type: '(t, …) => ProcessTimer', def: '—', desc: '回傳新的物件（後端也能用同一套算法）' },
  { name: 'formatTimerClock(ms)', type: '=> string', def: '—', desc: "'05:09'、'1:05:09'" },
]
const taktSample = `import { ChptTaktTimer, taktTime } from '@/components/library'

// 一班可用 450 分鐘（扣掉休息）、今天要做 300 件 → 每 90 秒一件
const takt = taktTime(450 * 60, 300)
const done = ref(0)

<ChptTaktTimer v-model="done" :takt="takt" :target="300" sound
  @complete="(ms, n) => report({ seq: n, cycleMs: ms })"
  @over="(n) => notifyLeader(n)" />`
const taktProps = [
  { name: 'takt', type: 'number', def: '必填', desc: '節拍時間（秒）' },
  { name: 'target', type: 'number', def: '—', desc: '計畫數量；顯示「完成數 / 計畫數」，達到時送 target' },
  { name: 'modelValue', type: 'number', def: '0', desc: '完成數（v-model）；給了會從這個數接著數' },
  { name: 'warnAt', type: 'number', def: '0.8', desc: '用掉節拍的這個比例時變黃' },
  { name: 'sound', type: 'boolean', def: 'false', desc: '超過節拍、完成一件與達到計畫數時的提示音' },
  { name: 'size', type: "'md' | 'lg'", def: "'lg'", desc: '倒數字的大小' },
  { name: 'label', type: 'string', def: "''", desc: '無障礙名稱（例如工站名稱）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用按鈕' },
  { name: '@complete', type: 'event (cycleMs, count)', def: '—', desc: '完成一件：這一件的時間與累計件數' },
  { name: '@over', type: 'event (count)', def: '—', desc: '這一件超過節拍（每件一次）；count 為正在做的第幾件' },
  { name: '@target', type: 'event (count)', def: '—', desc: '達到計畫數量' },
  { name: '@start / @pause / @reset', type: 'event', def: '—', desc: '開始、暫停、重設' },
  { name: '@update:modelValue', type: 'event (count)', def: '—', desc: '完成數改變' },
]
const taktApi = [
  { name: 'taktTime(availableSeconds, demand)', type: 'number', def: '—', desc: '節拍時間（秒）；參數不合理時為 0' },
  { name: 'taktStatus(elapsedMs, taktMs, warnAt)', type: "'ok' | 'warn' | 'over'", def: '—', desc: '這一件做到目前的狀態' },
  { name: 'taktPace(done, activeMs, taktMs)', type: '{ expected, delta }', def: '—', desc: '應完成件數與差距（正數為超前）' },
  { name: 'formatTaktTime(ms, { signed, ceil })', type: 'string', def: '—', desc: "'m:ss'；signed 時負數顯示 '+m:ss'（超過）" },
]

// ---- useSerialPort ----
const weighSample = `<ChptWeighStation
  v-model="records"
  v-model:tare="tare"
  :reading="reading"
  unit="kg"
  :spec="{ lsl: 0.49, usl: 0.51, target: 0.5 }"
  :min-weight="0.02"
  auto-capture
  @zero="scale.write('Z\\r\\n')"
  @capture="(r) => api.post('/pack/weights', r)"
/>

const reading = ref(null)
const scale = useSerialPort({ baudRate: 9600, remember: true, onLine: (line) => (reading.value = parseScaleReading(line)) })`
const weighProps = [
  { name: 'reading', type: 'ScaleReading | number | null', def: 'null', desc: '電子秤讀值（parseScaleReading 的結果或數字）；null 表示沒有讀值' },
  { name: 'v-model', type: 'WeighRecord[]', def: '[]', desc: '已記錄的重量' },
  { name: 'v-model:tare', type: 'number', def: '0', desc: '扣重（軟體扣重）' },
  { name: 'unit', type: 'string', def: "''", desc: '單位；不給用讀值帶的單位' },
  { name: 'decimals / digits', type: 'number', def: '3 / 7', desc: '小數位數 / 顯示位數' },
  { name: 'spec', type: '{ lsl?, usl?, target? } | null', def: 'null', desc: '規格：過輕 / 合格 / 過重（以淨重判定）' },
  { name: 'minWeight', type: 'number', def: '0', desc: '淨重大於這個值才算有放東西' },
  { name: 'autoCapture', type: 'boolean', def: 'false', desc: '穩定就自動記錄（拿走物品後才記下一筆）' },
  { name: 'stableMs / stableDelta', type: 'number', def: '800 / 最小位數 × 2', desc: '秤沒有送穩定旗標時：要穩定多久、容許多少變動' },
  { name: 'allowNg', type: 'boolean', def: 'false', desc: '不合格也可以記錄' },
  { name: 'removable', type: 'boolean', def: 'true', desc: '紀錄可刪除' },
  { name: 'maxRecords', type: 'number', def: '20', desc: '顯示最近幾筆' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'size', type: "'md' | 'lg'", def: "'md'", desc: '大小' },
  { name: 'label', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const weighEvents = [
  { name: 'capture', type: '(record: WeighRecord)', def: '—', desc: '記錄一筆' },
  { name: 'reject', type: "(net: number, status: 'low' | 'high')", def: '—', desc: '想記錄但不合格（allow-ng 為 false）' },
  { name: 'zero', type: '()', def: '—', desc: '按下歸零：請把歸零指令寫給秤' },
  { name: 'capture()', type: '() => WeighRecord | null', def: '—', desc: '用程式記錄（腳踏開關等）；不穩定、沒放東西或不合格時回傳 null' },
  { name: 'tareNow() / clearTare()', type: '() => void', def: '—', desc: '扣重 / 清除扣重' },
  { name: 'stable / net', type: 'ComputedRef', def: '—', desc: '目前是否穩定 / 淨重' },
]
const weighHelpers = [
  { name: 'WeighRecord', type: '{ id, net, gross, tare, unit, status, at, source }', def: '—', desc: "status 為 'ok' | 'low' | 'high' | 'none'；source 為 'auto' | 'manual'" },
  { name: 'isStableSeries(samples, { windowMs, delta, now })', type: 'boolean', def: '—', desc: '最近 windowMs 的讀值變動是否在 delta 以內' },
  { name: 'pushWeightSample(samples, sample, keepMs)', type: 'WeightSample[]', def: '—', desc: '加入讀值並丟掉太舊的' },
  { name: 'netWeight(gross, tare, decimals) / roundWeight(value, decimals)', type: 'number', def: '—', desc: '淨重 / 依小數位數四捨五入（避免浮點誤差）' },
]

const countingSample = `<ChptCountingScale
  v-model:unit-weight="part.unitWeight"
  v-model:tare="tare"
  :reading="weight"
  :target="order.qty"
  piece-unit="pcs"
  @sample="(uw) => api.savePieceWeight(part.no, uw)"
  @confirm="(r) => api.issue(order.no, part.no, r.count)"
/>

const weight = ref(null)
useSerialPort({ baudRate: 9600, onLine: (line) => (weight.value = parseScaleReading(line)) })`
const countingProps = [
  { name: 'reading', type: 'ScaleReading | number | null', def: 'null', desc: '秤的讀值；有 ST/US 時用秤的穩定判斷，否則看讀值變動' },
  { name: 'v-model:unitWeight', type: 'number | null', def: 'null', desc: '單重（與重量同單位）；取樣或單重修正時更新' },
  { name: 'v-model:tare', type: 'number', def: '0', desc: '扣重（容器）' },
  { name: 'v-model:sampleSize', type: 'number', def: '10', desc: '樣品數' },
  { name: 'sampleSizes', type: 'number[]', def: '[5, 10, 20, 50]', desc: '樣品數選項' },
  { name: 'unit / pieceUnit', type: 'string', def: "'' / 'pcs'", desc: '重量單位（預設用讀值的）；數量單位' },
  { name: 'decimals', type: 'number', def: '3', desc: '重量小數位數' },
  { name: 'resolution', type: 'number | null', def: '10^-decimals', desc: '秤的最小刻度；樣品淨重不到 100 個刻度時警示' },
  { name: 'target', type: 'number | null', def: 'null', desc: '目標數量' },
  { name: 'enhance', type: 'boolean', def: 'true', desc: '單重修正' },
  { name: 'offsetWarn', type: 'number', def: '0.3', desc: '重量離整數個數超過多少時警示（0–0.5）' },
  { name: 'stableMs / stableDelta', type: 'number', def: '800 / 2 個刻度', desc: '秤沒送穩定旗標時，多久內變動不超過多少算穩定' },
  { name: 'confirmable', type: 'boolean', def: 'true', desc: '顯示確認數量按鈕' },
  { name: 'digits', type: 'number', def: '6', desc: '數字位數' },
  { name: 'label', type: 'string', def: "''", desc: '標題（料號、品名）' },
  { name: 'size', type: "'md' | 'lg'", def: "'md'", desc: '大小' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '只顯示' },
]
const countingEvents = [
  { name: 'update:unitWeight / update:tare / update:sampleSize', type: '—', def: '—', desc: 'v-model' },
  { name: 'sample', type: '(unitWeight: number, pieces: number)', def: '—', desc: '取樣完成' },
  { name: 'reach', type: '(count: number)', def: '—', desc: '穩定時剛好達到目標數量（離開後再回來會再送）' },
  { name: 'confirm', type: '(record: CountingRecord)', def: '—', desc: '{ count, net, unitWeight, at }' },
  { name: 'takeSample(pieces?) / tareNow() / clearUnitWeight() / confirm()', type: 'function', def: '—', desc: '用程式操作（例如腳踏開關）' },
  { name: 'count / stable', type: 'ComputedRef', def: '—', desc: '目前數量 { count, raw, offset }；是否穩定' },
]
const countingHelpers = [
  { name: 'countPieces(net, unitWeight)', type: '=> { count, raw, offset } | null', def: '—', desc: 'offset 為離最近整數多遠（0–0.5）' },
  { name: 'unitWeightFromSample(net, pieces)', type: '=> number | null', def: '—', desc: '單重' },
  { name: 'sampleQuality(sampleNet, resolution)', type: "=> 'good' | 'fair' | 'poor'", def: '—', desc: '樣品淨重是刻度的 ≥1000 / ≥100 / 更少倍' },
  { name: 'enhanceUnitWeight(net, unitWeight, basis, { maxFactor, maxOffset })', type: '=> { unitWeight, basis } | null', def: '—', desc: '單重修正' },
]

const serialSample = `import { ref } from 'vue'
import { useSerialPort, parseScaleReading } from '@/components/library'

const weight = ref(null)
const scale = useSerialPort({
  baudRate: 9600,
  remember: true,       // 重新整理後 open() 直接接回
  onLine(line) {
    const r = parseScaleReading(line)   // 'ST,GS,+0012.345 kg'
    if (r && r.stable) weight.value = r.value
  },
})

// 按鈕：<ChptButton @click="scale.connect()">連接電子秤</ChptButton>
// 歸零：scale.write('Z\\r\\n')`
const serialOptions = [
  { name: 'baudRate', type: 'number', def: '9600', desc: '傳輸速率，依設備設定；dataBits / stopBits / parity / flowControl 也可以傳' },
  { name: 'delimiter', type: 'string | RegExp', def: '/\\r\\n|\\r|\\n/', desc: '切行的分隔' },
  { name: 'onLine', type: '(line: string) => void', def: '—', desc: '收到完整一行時呼叫' },
  { name: 'onData', type: '(chunk: Uint8Array) => void', def: '—', desc: '收到原始位元組就呼叫（二進位、不切行的協定）' },
  { name: 'filters', type: 'SerialPortFilter[]', def: '—', desc: '選擇視窗只列出這些 USB 廠商 / 產品 ID' },
  { name: 'remember', type: 'boolean', def: 'false', desc: '掛載時自動開啟先前授權過的序列埠（符合 filters 的第一個）' },
  { name: 'autoReconnect', type: 'boolean', def: 'true', desc: '同一個序列埠重新插上時自動開啟（呼叫過 close() 就不會）' },
  { name: 'encoding', type: 'string', def: "'utf-8'", desc: 'TextDecoder / 寫入時的編碼' },
  { name: 'serial', type: 'SerialLike', def: 'navigator.serial', desc: '替換序列埠來源（createSimulatedSerial、測試）' },
]
const serialApi = [
  { name: 'isSupported', type: 'boolean', def: '—', desc: '瀏覽器是否支援 Web Serial' },
  { name: 'status', type: "Ref<'idle' | 'connecting' | 'open' | 'closed' | 'error'>", def: '—', desc: '連線狀態' },
  { name: 'error / lastLine / port', type: 'Ref', def: '—', desc: '最後的錯誤、最後一行、目前的序列埠' },
  { name: 'connect()', type: 'Promise<boolean>', def: '—', desc: '請使用者選擇並開啟；取消時為 false' },
  { name: 'open(port) / close()', type: 'Promise', def: '—', desc: '開啟指定的（已授權的）序列埠 / 關閉' },
  { name: 'write(data)', type: 'Promise<void>', def: '—', desc: '送出字串或位元組' },
  { name: 'parseScaleReading(line)', type: 'ScaleReading | null', def: '—', desc: '{ value, unit, stable, kind, raw }；超載或沒有數字時為 null' },
  { name: 'splitSerialLines(buffer, delimiter)', type: '[string[], string]', def: '—', desc: '切出完整的行與剩下的片段' },
  { name: 'createSimulatedSerial(next, { interval, onWrite })', type: 'SerialLike', def: '—', desc: '模擬設備：每 interval 毫秒送出 next() 的一行' },
]

// ---- useClipboard ----
const clipboardSample = `import { useClipboard, announce } from '@/components/library'

const { copy, copied } = useClipboard({ resetAfter: 2000 })

async function copySelected() {
  const rows = selected.value.map((r) => [r.wo, r.part, r.qty])
  // 二維陣列 → TSV，貼到 Excel 一格一格；html 讓 Word / Outlook 貼成表格
  const ok = await copy([['工單', '料號', '數量'], ...rows], { html: toHtmlTable(rows) })
  announce(ok ? \`已複製 \${rows.length} 列\` : '複製失敗')
}

// 不需要狀態時：失敗會丟出錯誤
await copyToClipboard(location.href)`
const clipboardApi = [
  { name: 'resetAfter', type: 'number | Ref | () => number', def: '2000', desc: 'copied / failed 維持多久（ms）；0 = 不自動變回 false' },
  { name: 'copy(content, { html })', type: '(string | 二維陣列, options?) => Promise<boolean>', def: '—', desc: '複製；陣列寫成 TSV。html 同時寫入 HTML 格式。成功回傳 true' },
  { name: 'read()', type: '() => Promise<string | null>', def: '—', desc: '讀剪貼簿文字；不支援或被拒回傳 null（原因在 error）' },
  { name: 'copied / failed', type: 'Ref<boolean>', def: 'false', desc: '剛複製成功 / 失敗，resetAfter 後變回 false' },
  { name: 'text / error', type: 'Ref<string> / Ref<unknown>', def: "'' / null", desc: '最近一次複製成功的文字；最近一次的錯誤（成功時清成 null）' },
  { name: 'isSupported / canRead', type: 'boolean', def: '—', desc: '能不能複製（Clipboard API 或 execCommand）；能不能讀' },
  { name: 'reset()', type: '() => void', def: '—', desc: '立刻把 copied / failed 變回 false' },
  { name: 'copyToClipboard / readClipboard', type: '函式', def: '—', desc: '不需要狀態時直接用；失敗會丟出錯誤。clipboardText(content) 只做轉換（表格 → TSV）' },
]
</script>
