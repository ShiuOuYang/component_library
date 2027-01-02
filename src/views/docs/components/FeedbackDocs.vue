<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">🛎️</span>
        <h1 class="text-4xl font-bold text-content-primary">反饋元件</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptAlert（提示條）、ChptTag（標籤）、ChptBadge（徽章）、ChptToast（全域提示）、
        ChptProgress（進度條）、ChptSpinner（載入指示器）、ChptEmpty（空狀態）、
        ChptSkeleton（骨架屏）。每個元件都附「Props / Events / Slots」與注意事項。
      </p>
    </div>

    <!-- ============ ChptAlert ============ -->
    <section id="chpt-alert" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAlert 提示條</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>頁面內「區塊級」訊息回饋（成功 / 資訊 / 警告 / 錯誤），可帶標題、
        可關閉、可全寬；適合放在表單頂端、操作結果旁或需要長時間停留的訊息。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptAlert } from '@/components/library'</code>
      </p>

      <div class="space-y-3">
        <ChptAlert type="success" title="操作成功" message="資料已成功儲存，可繼續編輯。" />
        <ChptAlert type="info" title="系統通知" message="系統將於今晚 22:00 進行例行維護。" />
        <ChptAlert type="warning" title="注意" message="偵測到潛在的資料不一致，請檢查後再送出。" />
        <ChptAlert type="danger" title="錯誤" message="連線逾時，請稍後再試。" closable @close="onAlertClose" />
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="alertSample" />
      </div>

      <ApiTable of="ChptAlert" title="Props" :rows="alertProps" />
      <ApiTable of="ChptAlert" title="Events" :rows="alertEvents" />
      <ApiTable of="ChptAlert" title="Slots" :rows="alertSlots" />

      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong>以 <code>show</code> 控制顯示／隱藏（預設 true）；若需要自訂訊息排版，
        使用 <code>#default</code> 插槽取代 <code>message</code> 文字。
      </p>
    </section>

    <!-- ============ ChptMarquee ============ -->
    <section id="chpt-marquee" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMarquee 公告跑馬燈</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>產線看板、系統頂端的公告列。內容超出寬度時橫向循環捲動，放得下時就靜靜擺著。
          滑鼠移入或鍵盤聚焦到連結時暫停，右側暫停鈕可以一直停著；系統設定「減少動態效果」時不捲動，改成可換行的清單。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMarquee } from '@/components/library'</code>
        </p>

        <div class="space-y-3">
          <ChptMarquee :items="marqueeItems" @item-click="(item) => (marqueeClicked = typeof item === 'string' ? item : item.text)" />
          <ChptMarquee :items="['今日 18:00–19:00 MES 系統維護，請提前完成報工']" tone="warning" icon="build" label="系統維護公告" />
          <p class="text-sm text-content-secondary">最近點的公告：{{ marqueeClicked || '—' }}</p>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="marqueeSample" />
        </div>

        <ApiTable of="ChptMarquee" title="Props" :rows="marqueeProps" />
        <ApiTable of="ChptMarquee" title="Events" :rows="marqueeEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>公告是 <code>&lt;ul&gt;</code> 清單，螢幕閱讀器照順序讀；循環用的複本 <code>aria-hidden</code>，不會重複念。
          它不是 live region —— 會一直動的內容不該持續打斷使用者；緊急訊息請用 ChptAlert 或 useNotification。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptTag ============ -->
    <section id="chpt-tag" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTag 標籤</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>輕量的狀態／分類標記（膠囊樣式），例如審核狀態、欄位型別、可關閉的篩選條件。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTag } from '@/components/library'</code>
        </p>

        <div class="flex flex-wrap items-center gap-3">
          <ChptTag label="Primary" color="primary" />
          <ChptTag label="Success" color="success" />
          <ChptTag label="Warning" color="warning" is-outline />
          <ChptTag label="Danger" color="danger" is-outline />
          <ChptTag label="Info" color="info" />
          <ChptTag label="含圖示" color="primary" icon="verified" />
          <ChptTag label="可關閉" color="primary" closable @close="onTagClose" />
          <ChptTag label="Dark" color="dark" />
          <ChptTag label="Light" color="light" />
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="tagSample" />
        </div>

        <ApiTable of="ChptTag" title="Props" :rows="tagProps" />
        <ApiTable of="ChptTag" title="Events" :rows="tagEvents" />
        <ApiTable of="ChptTag" title="Slots" :rows="tagSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>文字可直接用 <code>label</code> 或放進 <code>#default</code>；前置圖示可經
          <code>icon</code>（Material Symbols 名稱）或 <code>#icon</code> 插槽自訂。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptTagList ============ -->
    <section id="chpt-tag-list" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTagList 標籤清單</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>表格儲存格、卡片、清單列裡的一排標籤（技能、適用機種、權限）。寬度不夠時只顯示放得下的，
          最後一個是「+N」，點開看其餘標籤；視窗縮放或標籤變動時自動重算，不會撐破版面或換成好幾行。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTagList } from '@/components/library'</code>
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-tag-list-demo>
          <ChptSlider v-model="tagListWidth" :min="120" :max="640" :step="10" label="容器寬度" show-value :formatter="(v) => `${v}px`" full-width />
          <div class="mt-4 max-w-full rounded-md border border-dashed border-stroke-default bg-surface-primary p-2" :style="{ width: `${tagListWidth}px` }">
            <ChptTagList :items="tagListSkills" label="技能" closable @close="(item) => (tagListSkills = tagListSkills.filter((s) => s !== item))" />
          </div>
          <ChptButton class="mt-3" label="重設標籤" icon="restart_alt" size="sm" is-outline @click="tagListSkills = [...TAG_LIST_SKILLS]" />
          <h3 class="mt-5 mb-2 text-sm font-semibold text-content-primary">固定最多 3 個（max），換行模式</h3>
          <ChptTagList :items="tagListModels" :max="3" overflow="wrap" label="適用機種" size="xs" />
        </div>
        <ChptCodeBlock class="mt-6" :code="tagListSample" />
        <ApiTable of="ChptTagList" title="Props / Events" :rows="tagListProps" />
        <ApiTable of="-" title="TagListItem" :rows="tagListItemRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>無障礙：</strong>外層 <code>role="group"</code> 帶名稱（label）；「+N」是按鈕，
          名稱是「+2 還有 2 個」，開啟非模態卡片列出其餘標籤，Esc 關閉並回到按鈕。只放得下一個時，那一個會截斷並在滑鼠提示顯示全文。
          容器要有寬度（區塊元素或給 width），放在依內容撐開的 inline 容器裡永遠放得下。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptBadge ============ -->
    <section id="chpt-badge" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptBadge 徽章</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>環繞子內容（按鈕／圖示／頭像）顯示未讀計數或線上狀態圓點；如通知數、購物車數量。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptBadge } from '@/components/library'</code>
        </p>

        <div class="flex items-center gap-10 flex-wrap">
          <div class="flex flex-col items-center gap-2">
            <ChptBadge :count="5">
              <button type="button" class="w-12 h-12 bg-surface-tertiary rounded-lg border border-stroke-light flex items-center justify-center text-lg">🔔</button>
            </ChptBadge>
            <span class="text-xs text-content-tertiary">計數</span>
          </div>
          <div class="flex flex-col items-center gap-2">
            <ChptBadge is-dot status="success">
              <button type="button" class="w-12 h-12 bg-surface-tertiary rounded-lg border border-stroke-light flex items-center justify-center text-lg">👤</button>
            </ChptBadge>
            <span class="text-xs text-content-tertiary">線上圓點</span>
          </div>
          <div class="flex flex-col items-center gap-2">
            <ChptBadge :count="102" :max="99">
              <button type="button" class="w-12 h-12 bg-surface-tertiary rounded-lg border border-stroke-light flex items-center justify-center text-lg">✉️</button>
            </ChptBadge>
            <span class="text-xs text-content-tertiary">上限 99+</span>
          </div>
          <div class="flex flex-col items-center gap-2">
            <ChptBadge :count="3" status="primary">
              <button type="button" class="w-12 h-12 bg-surface-tertiary rounded-lg border border-stroke-light flex items-center justify-center text-lg">🛒</button>
            </ChptBadge>
            <span class="text-xs text-content-tertiary">自訂狀態色</span>
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="badgeSample" />
        </div>

        <ApiTable of="ChptBadge" title="Props" :rows="badgeProps" />
        <ApiTable of="ChptBadge" title="Slots" :rows="badgeSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong><code>count</code> 為 0 且未設 <code>showZero</code> 時不顯示；純圓點請設
          <code>is-dot</code>。透過 <code>position</code> 可把徽章移到四個角落，<code>offset</code> 往外移；不放內容時，徽章跟旁邊的文字排在一起。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptToast ============ -->
    <section id="chpt-toast" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptToast 全域提示</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>跨頁面的輕量操作回饋（成功／失敗／警告／資訊），自動淡入並於頂端堆疊。
          <strong>容器需在 App 根層掛載一次</strong>，之後任一段程式碼都能用 <code>useToast()</code> 呼叫。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptToast, useToast } from '@/components/library'</code>
        </p>

        <div class="flex flex-wrap gap-3">
          <ChptButton color="success" size="sm" @click="toast.success('操作成功')">Success</ChptButton>
          <ChptButton color="info" size="sm" @click="toast.info('此為資訊提示')">Info</ChptButton>
          <ChptButton color="warning" size="sm" @click="toast.warning('請留意此警告')">Warning</ChptButton>
          <ChptButton color="danger" size="sm" @click="toast.error('操作失敗')">Error</ChptButton>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="toastSample" />
        </div>

        <ApiTable of="-" title="useToast 方法" :rows="toastMethods" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>ChptToast 透過 Teleport 掛到 body 頂端；同一 App 只掛一份即可，過多訊息會自動堆疊。
          圖示依賴 Material Symbols 字型，請確認字型已載入。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptNotificationBell ============ -->
    <section id="chpt-notification-bell" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptNotificationBell 通知中心</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>頁首的鈴鐺：徽章顯示未讀數，點開是通知清單（全部 / 未讀），可逐則或一次全部標示已讀。
          適合簽核待辦、設備異常、排程完成這類「之後要回來看」的訊息；當下就要處理的用全域提示或角落通知。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptNotificationBell } from '@/components/library'</code>
          —— 元件不保存已讀狀態：收到 <code>read</code> / <code>read-all</code> 時由父層更新 items（通常同時呼叫 API）。
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 space-y-3">
          <div class="flex items-center gap-3 rounded-lg border border-stroke-light bg-surface-primary px-3 py-2">
            <span class="font-semibold text-content-primary">MES</span>
            <span class="flex-1"></span>
            <ChptNotificationBell
              :items="bellItems"
              @read="onBellRead"
              @read-all="onBellRead"
              @select="(item) => (bellLast = item.title)"
            >
              <template #footer="{ close }">
                <button type="button" class="text-accent hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus rounded" @click="close(); bellLast = '查看全部'">查看全部通知</button>
              </template>
            </ChptNotificationBell>
            <span class="inline-flex size-8 items-center justify-center rounded-full bg-accent-subtle text-sm font-semibold text-accent" aria-hidden="true">王</span>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <ChptButton size="sm" is-outline @click="pushBellItem">模擬新通知</ChptButton>
            <span class="text-sm text-content-secondary">最後開啟：<span class="font-medium text-content-primary">{{ bellLast || '—' }}</span></span>
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="bellSample" />
        </div>

        <ApiTable of="ChptNotificationBell" title="Props" :rows="bellProps" />
        <ApiTable of="-" title="NotificationBellItem" :rows="bellItemRows" />
        <ApiTable of="ChptNotificationBell" title="Events" :rows="bellEvents" />
        <ApiTable of="-" title="Slots" :rows="bellSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>鈴鐺的名稱含未讀數（「通知，3 則未讀」），徽章數字對報讀器隱藏避免念兩次；面板是具名對話框，Esc 關閉並把焦點還給鈴鐺。
          未讀通知以「未讀：」開頭並加粗、有底色（不只靠顏色）。整列可點，「標示為已讀」是獨立的按鈕；標示後按鈕消失，焦點移到同一則（在「未讀」頁籤則移到下一則），
          不會掉回頁面最上方。新通知進來時禮貌報讀，載入時既有的通知不報讀。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>通知很多：</strong>累積超過 100 則時只畫看得到的附近，見<RouterLink class="text-accent underline" to="/docs/guide/best-practices#long-lists">最佳實踐：清單、選單很長時</RouterLink>。
        </p>
      </DocLazy>
    </section>

    <!-- ============ useTitleBadge ============ -->
    <section id="use-title-badge" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useTitleBadge 分頁標題未讀數</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>系統開在背景分頁時，使用者看不到右上角的通知鈴。把未讀數傳進來，分頁標題變成「(3) 工單管理｜MES」、
          網站圖示右上角畫上紅點；有緊急事件時，背景分頁的標題還可以和「⚠ 新警報」交替閃動。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>超過 <code>max</code>（預設 99）顯示「99+」；0 時拿掉前綴、還原圖示</li>
          <li>路由或 <code>ChptPageHeader</code> 的 <code>document-title</code> 改了標題時，自動接上前綴（不會變成兩層）</li>
          <li><code>attention</code> 只在「分頁在背景而且有未讀」時交替，切回分頁立刻停</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useTitleBadge } from '@/components/library'</code>
          —— 在版面（App / Layout）呼叫一次就好。
        </p>
        <TitleBadgeDemo />
        <ChptCodeBlock class="mt-6" :code="titleBadgeSample" />
        <ApiTable of="-" title="useTitleBadge(count, options)" :rows="titleBadgeApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>整個應用只呼叫一次（在版面元件），多個地方同時呼叫會互相蓋掉。
          圖示從別的網域載入時瀏覽器不讓 canvas 讀取，這時只換標題、不畫紅點。標題閃動只用在真的需要馬上處理的事（警報、呼叫），一般通知用數字就好。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptJobCenter / useBackgroundJobs ============ -->
    <section id="chpt-job-center" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptJobCenter 背景作業 / useBackgroundJobs</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>匯出十萬筆、批次匯入、產生月報這類要跑幾十秒的工作。交給背景作業後使用者可以繼續操作、換頁，
          進度與結果集中在頁首的作業中心；不用一直盯著轉圈圈，也不會因為不小心換頁就不知道做完沒有。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptJobCenter, useBackgroundJobs } from '@/components/library'</code>
          —— 任何元件都可以 <code>useBackgroundJobs().start()</code>，作業中心是整個應用程式共用的（或在根元件 <code>provideJobCenter()</code>）。
        </p>
        <JobCenterDemo />
        <ChptCodeBlock class="mt-6" :code="jobCenterSample" />
        <ApiTable of="ChptJobCenter" title="Props / Events / Slots" :rows="jobCenterProps" />
        <ApiTable of="-" title="start(options)" :rows="jobStartRows" />
        <ApiTable of="-" title="作業中心 createJobCenter({ concurrency, keepFinished })" :rows="jobCenterApiRows" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>按鈕名稱含進行中數量（「背景作業，2 個進行中」），徽章與外圈進度對報讀器隱藏；每個作業的進度條有名稱與數值，
          進度不確定時不給數值。作業完成或失敗時禮貌報讀（面板關著也會）。取消、重試、移除是有名稱的按鈕，按下後按鈕消失時焦點移到同一列或下一列。
          不確定進度的動畫在使用者要求減少動態效果時停止。
        </p>
      </DocLazy>
    </section>

    <!-- ============ useNotification ============ -->
    <section id="use-notification" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useNotification 角落通知</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>有標題、說明、可能還有動作按鈕的通知（「匯出完成 —— 下載」「SMT-02 停機 —— 查看」）。
          只有一句話的結果回饋請用上面的 Toast。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptNotificationHost, useNotification } from '@/components/library'</code>
          —— <code>&lt;ChptNotificationHost /&gt;</code> 在 App 放一次。
        </p>
        <div class="flex flex-wrap gap-3">
          <ChptButton size="sm" color="success" @click="notifyExport">匯出完成（含動作）</ChptButton>
          <ChptButton size="sm" color="warning" @click="notifyDowntime">停機警告</ChptButton>
          <ChptButton size="sm" is-outline @click="notify.info({ title: '排程已更新', message: '明日早班 SMT-01 改為 07:30 開線。' })">一般通知</ChptButton>
          <span class="text-sm text-content-secondary self-center">最後動作：<span class="font-mono">{{ lastNotifyAction || '—' }}</span></span>
        </div>
        <ChptNotificationHost />
        <div class="mt-6">
          <ChptCodeBlock :code="notifySample" />
        </div>
        <ApiTable of="-" title="notify.open(options) / success / info / warning / error" :rows="notifyOptions" />
        <ApiTable of="ChptNotificationHost" title="ChptNotificationHost Props" :rows="notificationHostProps" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>滑鼠停在通知上、或焦點在通知裡的按鈕時，倒數會暫停（WCAG 2.2.1：要有足夠時間讀完、按到按鈕）；
          有動作按鈕的通知預設不自動消失。warning / error 以 role="alert" 立即報讀。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptNetworkStatus / useOnline ============ -->
    <section id="chpt-network-status" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptNetworkStatus 連線狀態 / useOnline</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>現場平板、手持機走到收訊死角時，讓使用者一眼知道「是網路斷了」，而不是以為送出成功或系統壞掉。
          斷線時顯示橫幅，恢復時短暫提示後自動收起。要自己處理（例如斷線時把報工先存在本機、恢復後補送）就用 <code>useOnline</code>。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptNetworkStatus, useOnline } from '@/components/library'</code>
          —— ChptNetworkStatus 在 App 最外層放一次即可。
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 space-y-3">
          <div class="flex flex-wrap items-center gap-2">
            <ChptButton size="sm" is-outline @click="simulateOffline">模擬斷線</ChptButton>
            <ChptButton size="sm" is-outline @click="simulateOnline">模擬恢復</ChptButton>
            <span class="text-sm text-content-secondary">目前：<span class="font-medium text-content-primary" data-net-demo-state>{{ netOnline ? '連線中' : '離線' }}</span></span>
          </div>
          <div class="min-h-12">
            <ChptNetworkStatus strategy="static" @change="(v) => (netOnline = v)" />
          </div>
          <p class="text-xs text-content-secondary">「模擬」只送出瀏覽器的 offline / online 事件；也可以在開發者工具的 Network 面板切到 Offline 實際試。示範用 strategy="static" 放在框裡，實際使用預設貼齊視窗頂端。</p>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="netSample" />
        </div>

        <ApiTable of="ChptNetworkStatus" title="Props" :rows="netProps" />
        <ApiTable of="ChptNetworkStatus" title="Events" :rows="netEvents" />
        <ApiTable of="-" title="Slots / Expose" :rows="netSlots" />
        <ApiTable of="-" title="useOnline(options)" :rows="useOnlineOptionRows" />
        <ApiTable of="-" title="useOnline 回傳" :rows="useOnlineReturnRows" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>為什麼要 pingUrl：</strong>瀏覽器的 <code>navigator.onLine</code> 只有「完全沒網路」時可靠；連得上 Wi-Fi 卻出不去
          （防火牆、伺服器掛了）時它仍是 true。給同源的健康檢查網址（例如 <code>/api/health</code>）就會實際打一次確認，回應 2xx 才算連上，
          逾時或錯誤都算斷線；之後每 30 秒檢查一次，分頁在背景時暫停、切回前景立即檢查。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>無障礙：</strong>斷線以 assertive 插話（使用者正在做的事可能會失敗），恢復與「仍然無法連線」以 polite 報讀；
          報讀區不跟著橫幅消失。頁面載入時就是斷線也會顯示橫幅，但不在載入時插話。「重新檢查」在檢查中停用並顯示「檢查中…」。
        </p>
      </DocLazy>
    </section>

    <!-- ============ useOfflineQueue / ChptSyncQueue ============ -->
    <section id="use-offline-queue" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useOfflineQueue 離線佇列 / ChptSyncQueue</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>現場平板、掃描站走到收訊不好的地方時，報工、掃描、點檢結果送不出去也不能讓作業員重打。
          先放進佇列（存在本機），連上後依序送出；送不出去的留在清單上讓使用者看原因、重試或移除。只是想提示斷線，用上面的 <code>ChptNetworkStatus</code>。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>storageKey</code> 存在 localStorage：重新整理、關掉分頁、當機後都還在；送到一半中斷的下次會再送</li>
          <li>依序送出：前一筆暫時失敗（網路錯誤、5xx）時後面的先等，間隔倍增自動重試；用完 <code>maxAttempts</code> 才算失敗</li>
          <li>4xx（408 / 425 / 429 除外）視為永久錯誤，不重試、不擋後面的，留給使用者處理；可用 <code>isPermanentError</code> 自訂</li>
          <li>同一個 <code>key</code> 還沒送出時新的取代舊的（設備狀態只要送最新的）</li>
          <li>多個分頁開著同一頁時用 Web Locks 確保只有一個分頁在送，其他分頁的清單即時同步</li>
          <li><code>ChptSyncQueue</code> 是頁首的雲朵按鈕：徽章是未送出的筆數，點開看每一筆的狀態、倒數重試秒數與失敗原因</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useOfflineQueue, ChptSyncQueue } from '@/components/library'</code>
          —— 關掉「網路連線」報工幾筆，再打開看它們依序送出；輸入負數看永久失敗。
        </p>
        <OfflineQueueDemo />
        <ChptCodeBlock class="mt-6" :code="offlineQueueSample" />
        <ApiTable of="-" title="useOfflineQueue(options)" :rows="offlineQueueOptionRows" />
        <ApiTable of="-" title="useOfflineQueue 回傳" :rows="offlineQueueReturnRows" />
        <ApiTable of="ChptSyncQueue" title="ChptSyncQueue Props" :rows="syncQueueProps" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>每一筆都有唯一的 <code>id</code>，請當成 <code>Idempotency-Key</code> 送給後端 —— 送出後還沒收到回應就斷線、或分頁當機時會再送一次，
          後端要能認出重複的請求。payload 要能 JSON 序列化（不要放 File、Date 物件）；照片這類大檔案請先上傳拿到 id，佇列裡只放 id。
          localStorage 約 5MB，存不下時佇列只留在記憶體。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>無障礙：</strong>按鈕名稱含狀態與筆數（「離線中，3 筆待上傳」），徽章對報讀器隱藏；有新的失敗時 assertive 報讀，
          待上傳的全部送出後 polite 報讀。移除失敗項目要在同一列再確認一次（資料不會送出）。上傳中的旋轉圖示在「減少動態效果」時不轉。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptRefreshControl / usePolling ============ -->
    <section id="chpt-refresh-control" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRefreshControl 自動更新 / usePolling</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>看板、監控頁要定時抓新資料。使用者可以選更新頻率、隨時按「立即更新」、看到資料是多久以前的。
          上一次還沒回來不會再發；分頁在背景或斷線時暫停，切回來時資料已過期就馬上更新；失敗時拉長間隔重試，不會一直打壞掉的伺服器。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptRefreshControl, usePolling } from '@/components/library'</code>
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-stroke-light pb-3">
            <h3 class="text-base font-semibold text-content-primary">SMT 線即時產出</h3>
            <ChptRefreshControl v-model:interval="refreshInterval" :refresh="loadOutput" :intervals="[0, 5000, 10_000, 30_000]" persist-key="docs-refresh-interval" />
          </div>
          <dl class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4" data-refresh-demo>
            <div v-for="m in outputMetrics" :key="m.label" class="rounded-md bg-surface-primary p-3">
              <dt class="text-xs text-content-secondary">{{ m.label }}</dt>
              <dd class="mt-1 text-xl font-semibold tabular-nums text-content-primary">{{ m.value }}</dd>
            </div>
          </dl>
          <div class="mt-3 flex flex-wrap items-center gap-4 text-sm text-content-secondary">
            <ChptSwitch v-model="refreshFail" label="模擬伺服器錯誤" />
            <span>已抓取 <span class="font-medium tabular-nums text-content-primary">{{ refreshCount }}</span> 次</span>
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="refreshSample" />
        <ApiTable of="ChptRefreshControl" title="Props / Events" :rows="refreshProps" />
        <ApiTable of="-" title="Expose 與 usePolling(fn, options)" :rows="usePollingRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>無障礙：</strong>按「立即更新」後報讀「已更新」或「更新失敗」；自動更新不報讀（每 10 秒說一次會打斷使用者），
          連續失敗只在第一次報讀。更新中的圖示在使用者要求減少動態效果時不旋轉。</p>
      </DocLazy>
    </section>

    <!-- ============ useWebSocket ============ -->
    <section id="use-websocket" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useWebSocket 即時連線</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>設備狀態、警報推播、看板數字要「一有變化就更新」，不想每幾秒輪詢一次（輪詢用 usePolling）。
          斷線自動重連（1、2、4… 秒，上限可設）；心跳等不到回應就當斷線換新連線 —— 網路默默斷掉時瀏覽器常要好幾分鐘才發現，畫面會一直停在舊資料。
          斷網時暫停、恢復網路馬上連；斷線期間 <code>send</code> 的訊息先暫存，連上後補送。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useWebSocket } from '@/components/library'</code>
          —— 下面是模擬的伺服器，按「模擬斷線」或打開「伺服器停機」看重連倒數。
        </p>
        <WebSocketDemo />
        <ChptCodeBlock class="mt-6" :code="webSocketSample" />
        <ApiTable of="-" title="參數 useWebSocket(url, options)" :rows="webSocketOptions" />
        <ApiTable of="-" title="回傳值" :rows="webSocketReturns" />
        <p class="text-sm text-content-secondary mt-4"><strong>無障礙：</strong>連線狀態要讓使用者看得到（不然看到舊數字會以為是最新的）。
          狀態文字可以放在 <code>role="status"</code> 裡報讀「已斷線 / 已連線」；重連倒數每秒在變，不要放進報讀區。</p>
      </DocLazy>
    </section>

    <!-- ============ useEventSource ============ -->
    <section id="use-event-source" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useEventSource 伺服器推播</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>報表產生、批次匯入、AI 逐字輸出這類「伺服器一直推、瀏覽器不用回話」的情境（要雙向傳訊息用 useWebSocket）。
          走一般 HTTP，沿用既有的 Cookie 認證與反向代理。斷線自動退避重連，並把最後收到的事件 id 帶回伺服器，進度從斷掉的地方接著送。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useEventSource } from '@/components/library'</code>
          —— 下面是模擬的伺服器，產生到一半按「模擬斷線」，重連後進度會接著跑。
        </p>
        <EventSourceDemo />
        <ChptCodeBlock class="mt-6" :code="eventSourceSample" />
        <ApiTable of="-" title="參數 useEventSource(url, options)" :rows="eventSourceOptions" />
        <ApiTable of="-" title="回傳值" :rows="eventSourceReturns" />
        <p class="text-sm text-content-secondary mt-4"><strong>無障礙：</strong>進度條要有名稱（<code>aria-label</code>）；
          連線狀態放在 <code>role="status"</code> 報讀，進度百分比不要每次變動都報讀，完成或失敗時再報讀一次就好。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptSaveStatus / useAutosave ============ -->
    <section id="chpt-save-status" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSaveStatus 自動儲存 / useAutosave</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>草稿、設定頁、長表單、交接班紀錄這類「打完不用按儲存」的畫面。停止輸入一秒後存一次，一直打字時最久十秒也會存；
          一次只送一個請求，儲存中又改了就在存完後送最新的一版；失敗自動重試（間隔加倍），離線時先不送，恢復連線後立刻補存。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSaveStatus, useAutosave } from '@/components/library'</code>
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-autosave-demo>
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-stroke-light pb-3">
            <h3 class="text-base font-semibold text-content-primary">交接班草稿</h3>
            <ChptSaveStatus :state="draftSave" />
          </div>
          <div class="mt-3 grid gap-3">
            <ChptInput v-model="draft.title" label="標題" full-width />
            <ChptTextarea v-model="draft.note" label="交接事項" :rows="3" full-width />
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-content-secondary">
            <ChptSwitch v-model="draftFail" label="模擬儲存失敗" />
            <ChptButton :label="draftSave.online.value ? '模擬斷線' : '恢復連線'" :icon="draftSave.online.value ? 'cloud_off' : 'cloud_done'" size="sm" is-outline @click="toggleDraftOnline" />
            <ChptButton label="放棄變更" icon="undo" size="sm" is-outline :disabled="!draftSave.dirty.value" @click="discardDraft" />
            <span>已送出 <span class="font-medium tabular-nums text-content-primary">{{ draftSaveCount }}</span> 次</span>
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="autosaveSample" />
        <ApiTable of="ChptSaveStatus" title="Props / Events" :rows="saveStatusProps" />
        <ApiTable of="-" title="useAutosave(source, save, options)" :rows="autosaveOptionRows" />
        <ApiTable of="-" title="useAutosave 回傳值" :rows="autosaveReturnRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>無障礙：</strong>只報讀「儲存失敗」「離線中」，以及從失敗 / 離線恢復成「已儲存」；
          一般的儲存中、已儲存每隔幾秒就變，不報讀。失敗原因放在滑鼠提示，重試是一般按鈕可用鍵盤操作。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptProgress ============ -->
    <section id="chpt-progress" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptProgress 進度條</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>顯示 0–100 的完成度或工作進度；支援 v-model、多種語意色、粗細與百分比標籤。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptProgress } from '@/components/library'</code>
        </p>

        <div class="space-y-5 max-w-2xl">
          <div>
            <div class="flex items-center justify-between mb-1 text-sm">
              <span class="text-content-secondary">互動示範（v-model）</span>
              <ChptButton size="3xs" is-outline color="secondary" @click="progress = Math.min(100, progress + 12)">+12%</ChptButton>
            </div>
            <ChptProgress v-model="progress" status="primary" />
          </div>
          <div>
            <p class="text-sm text-content-secondary mb-1">狀態色</p>
            <ChptProgress :model-value="72" status="success" />
            <ChptProgress :model-value="45" status="info" :stroke-width="10" />
            <ChptProgress :model-value="88" status="warning" :show-label="false" />
            <ChptProgress :model-value="25" status="danger" />
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="progressSample" />
        </div>

        <ApiTable of="ChptProgress" title="Props" :rows="progressProps" />
        <ApiTable of="ChptProgress" title="Events" :rows="progressEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong><code>modelValue</code> 會自動夾在 0–100；<code>trackColor</code> 傳的是
          Tailwind class（未傳時預設 neutral-100）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSpinner ============ -->
    <section id="chpt-spinner" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSpinner 載入指示器</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>等待非同步操作完成時的輕量指示器；<code>loading</code> 為 false 時完全不渲染。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSpinner } from '@/components/library'</code>
        </p>

        <div class="flex items-center gap-8 flex-wrap">
          <ChptSpinner :loading="true" :size="20" />
          <span class="text-accent">
            <ChptSpinner :loading="true" :size="28" text="載入中..." />
          </span>
          <ChptSpinner :loading="true" :size="32" color="success" />
          <ChptSpinner :loading="true" :size="32" color="danger" />
          <ChptSpinner :loading="true" :size="40" text="資料處理中" center />
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="spinnerSample" />
        </div>

        <ApiTable of="ChptSpinner" title="Props" :rows="spinnerProps" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>沒有指定 <code>color</code> 時，圖示跟著外層的文字顏色（上面第二個在
          <code>text-accent</code> 的容器裡）；給語意名稱（<code>success</code>、<code>danger</code>…）或文字顏色的 class 就用指定的顏色。<code>center</code> 時文字會落在圖示下方。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptLoading / v-loading ============ -->
    <section id="chpt-loading" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLoading / v-loading 區塊載入遮罩</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>卡片、圖表、表單重新讀取時，蓋上半透明遮罩，舊內容留在底下不閃白。
          外層 <code>aria-busy</code>，遮罩出現時內容 <code>inert</code>（點不到、Tab 進不去）；<code>delay</code> 讓快速的請求不會閃一下遮罩。
          不想多包一層元素時用 <code>v-loading</code> 指令。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLoading, vLoading } from '@/components/library'</code>
        </p>

        <div class="mb-3 flex flex-wrap items-center gap-2">
          <ChptButton size="sm" :disabled="blockLoading" @click="reloadBlock">重新讀取（1.5 秒）</ChptButton>
          <ChptButton size="sm" is-outline @click="quickReload">快速請求（150ms，不出現遮罩）</ChptButton>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
          <ChptLoading :loading="blockLoading" :delay="200" text="讀取產線狀態" class="rounded-lg">
            <div class="rounded-lg border border-stroke-light p-4 space-y-2">
              <p class="font-semibold text-content-primary">SMT-01 產線</p>
              <p class="text-sm text-content-secondary">今日產出 {{ blockCount }} pcs · 良率 98.7%</p>
              <ChptButton size="sm" @click="blockCount += 10">手動 +10</ChptButton>
            </div>
          </ChptLoading>
          <div v-loading="{ loading: blockLoading, delay: 200 }" class="rounded-lg border border-stroke-light p-4 space-y-2">
            <p class="font-semibold text-content-primary">v-loading 指令</p>
            <p class="text-sm text-content-secondary">同樣的效果，不用多包一層元素。</p>
            <ChptButton size="sm" is-outline @click="blockCount += 1">+1</ChptButton>
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="loadingSample" />
        </div>

        <ApiTable of="ChptLoading" title="Props" :rows="loadingProps" />
        <ApiTable of="ChptLoading" title="Slots" :rows="loadingSlots" />
        <ApiTable of="-" title="v-loading 的值" :rows="vLoadingRows" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>遮罩上的 Spinner 是 <code>role="status"</code>，名稱是 <code>text</code>（沒給時是語系的「載入中」）。
          v-loading 會把元素原本的子元素設成 inert，載入中才加進去的子元素不會 —— 內容會在載入中變動時改用 ChptLoading。
          元素是 <code>position: static</code> 時指令會改成 relative。整頁載入請用 ChptSkeleton 或 ChptSpinner。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptEmpty ============ -->
    <section id="chpt-empty" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptEmpty 空狀態</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>表格／列表／搜尋結果沒有資料時的引導畫面；可自訂圖示、標題、說明與操作按鈕。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptEmpty } from '@/components/library'</code>
        </p>

        <div class="border border-dashed border-stroke-default rounded-lg">
          <ChptEmpty
            icon="search_off"
            title="找不到相關資料"
            description="請嘗試調整搜尋條件後再試一次。"
          >
            <template #action>
              <ChptButton size="sm" color="primary" @click="onEmptyAction">清除條件</ChptButton>
            </template>
          </ChptEmpty>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="emptySample" />
        </div>

        <ApiTable of="ChptEmpty" title="Props" :rows="emptyProps" />
        <ApiTable of="ChptEmpty" title="Slots" :rows="emptySlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>操作按鈕放進 <code>#action</code> 插槽即可置中顯示；標題可經 <code>#default</code>
          插槽自訂為 HTML。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSkeleton ============ -->
    <section id="chpt-skeleton" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSkeleton 骨架屏</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>初次載入時以骨架佔位避免版面跳動；<code>loading</code> 為 false 時顯示
          預設插槽的實際內容。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSkeleton } from '@/components/library'</code>
        </p>

        <div class="max-w-xl">
          <ChptSkeleton :loading="skeletonLoading" :rows="4" :row-width="[100, 85, 90, 60]">
            <div class="border border-stroke-light rounded-lg p-4">
              <p class="text-sm text-content-primary">載入完成後的實際內容會顯示在這裡。</p>
            </div>
          </ChptSkeleton>
        </div>
        <div class="mt-4">
          <ChptButton size="sm" is-outline color="secondary" @click="skeletonLoading = !skeletonLoading">
            {{ skeletonLoading ? '顯示內容' : '重新載入骨架' }}
          </ChptButton>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="skeletonSample" />
        </div>

        <ApiTable of="ChptSkeleton" title="Props" :rows="skeletonProps" />
        <ApiTable of="ChptSkeleton" title="Slots" :rows="skeletonSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong><code>rowWidth</code> 可為單一數值／百分比，或以陣列逐列指定（如
          [100, 85, 90]）；底色 class 用 <code>color</code> 覆寫。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptResult ============ -->
    <section id="chpt-result" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptResult 結果頁</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>一整塊區域就是一個結果 —— 送出成功、匯入失敗、沒有權限、找不到頁面，通常附上下一步的按鈕。
          短暫提示用 ChptToast、頁面中的一條訊息用 ChptAlert、「還沒有資料」用 ChptEmpty。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptResult } from '@/components/library'</code>
        </p>

        <div class="mb-3">
          <ChptSegmented v-model="resultStatus" :options="resultOptions" aria-label="結果狀態" size="xs" />
        </div>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary">
          <ChptResult :status="resultStatus" :sub-title="resultSubTitle" compact>
            <template #extra>
              <ChptButton label="回到列表" color="primary" size="sm" />
              <ChptButton label="重新操作" color="primary" size="sm" is-outline />
            </template>
            <ul v-if="resultStatus === 'error'" class="list-disc pl-5 space-y-1">
              <li>第 3 列：料號格式錯誤</li>
              <li>第 8 列：數量不得為負數</li>
            </ul>
          </ChptResult>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="resultSample" />
        </div>

        <ApiTable of="ChptResult" title="Props" :rows="resultProps" />
        <ApiTable of="ChptResult" title="Slots" :rows="resultSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>失敗類（error／warning／403／404／500）使用 <code>role="alert"</code>，螢幕閱讀器會立即唸出；
          success／info 使用 <code>role="status"</code>。
        </p>
      </DocLazy>
    </section>
    <!-- ============ ChptAsyncState / useAsync ============ -->
    <section id="chpt-async-state" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAsyncState 非同步狀態 / useAsync</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>任何「打 API 拿資料再顯示」的區塊。第一次載入顯示骨架、失敗顯示原因與重試、載入完沒資料顯示空狀態、
          有資料才渲染內容；重新載入時保留原本的畫面，只在頂端顯示細進度條，不會整塊閃一下。
          <code>useAsync</code> 處理競態：條件快速切換時只採用最後一次的結果，並以 AbortSignal 取消前一次請求。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptAsyncState, useAsync } from '@/components/library'</code>
        </p>

        <div class="mb-3 flex flex-wrap items-center gap-3">
          <ChptSegmented v-model="asyncMode" :options="asyncModeOptions" aria-label="模擬回應" size="xs" />
          <ChptSegmented v-model="asyncLine" :options="asyncLineOptions" aria-label="產線" size="xs" />
          <ChptButton label="重新載入" icon="refresh" size="sm" is-outline @click="asyncOrders.reload()" />
        </div>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
          <ChptAsyncState :state="asyncOrders" min-height="11rem" empty-title="這條產線目前沒有工單" empty-description="切換其他產線或稍後再試。">
            <template #default="{ data }">
              <ul class="divide-y divide-stroke-light" :aria-label="`${asyncLine} 工單`">
                <li v-for="o in data" :key="o.id" class="grid grid-cols-[auto_1fr_auto] items-center gap-4 py-2 text-sm">
                  <span class="font-mono text-content-primary">{{ o.id }}</span>
                  <span class="text-content-secondary truncate">{{ o.part }}</span>
                  <span class="text-content-secondary tabular-nums">{{ o.done }} / {{ o.qty }}</span>
                </li>
              </ul>
            </template>
          </ChptAsyncState>
        </div>
        <p class="text-xs text-content-secondary mt-2">狀態：<code>{{ asyncOrders.status.value }}</code>（快速切換產線時，只有最後一次會顯示）</p>

        <div class="mt-6">
          <ChptCodeBlock :code="asyncSample" />
        </div>

        <ApiTable of="ChptAsyncState" title="Props" :rows="asyncProps" />
        <ApiTable of="ChptAsyncState" title="Slots" :rows="asyncSlots" />
        <ApiTable of="-" title="useAsync(fn, options)" :rows="asyncOptionRows" />
        <ApiTable of="-" title="useAsync 回傳值" :rows="asyncReturnRows" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>載入與重新載入時容器帶 <code>aria-busy="true"</code>；失敗沿用 ChptResult 的 <code>role="alert"</code>。
          版面高度差很多時給 <code>min-height</code>，避免骨架 → 內容切換時頁面跳動。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptErrorBoundary ============ -->
    <section id="chpt-error-boundary" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptErrorBoundary 錯誤邊界</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>包住儀表板的每張卡片、圖表、第三方元件這類「壞了也不該拖垮整頁」的區塊。
          子元件在 render、setup、生命週期或 watcher 丟出錯誤時，只有這個區塊換成錯誤畫面，其他部分照常運作；按「重試」時子元件整個重新建立。
          API 失敗（Promise 被拒絕）請用 ChptAsyncState；錯誤邊界處理的是程式本身的例外。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptErrorBoundary } from '@/components/library'</code>
          —— 打開「模擬資料錯誤」，左邊的圖表在 render 時會丟出 TypeError。
        </p>
        <ErrorBoundaryDemo />
        <ChptCodeBlock class="mt-6" :code="errorBoundarySample" />
        <ApiTable of="ChptErrorBoundary" title="Props / Events / Slots" :rows="errorBoundaryProps" />
        <ApiTable of="ChptErrorBoundary" title="方法（ref）" :rows="errorBoundaryExpose" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>錯誤畫面沿用 ChptResult 的 <code>role="alert"</code>，出現時立即報讀；不會搶走焦點。
          重試是一般按鈕，錯誤訊息放在可展開的 <code>&lt;details&gt;</code> 裡（<code>show-details</code>），可以用鍵盤捲動閱讀。
        </p>
      </DocLazy>
    </section>
  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { ref } from 'vue'
import { ChptAlert, ChptTag, ChptBadge, useToast, useNotification, ChptNotificationHost, ChptProgress, ChptSpinner, ChptEmpty, ChptSkeleton, ChptButton, ChptCodeBlock, ChptResult, ChptSegmented, ChptMarquee, ChptLoading, vLoading, ChptNetworkStatus } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import WebSocketDemo from './_WebSocketDemo.vue'
import ErrorBoundaryDemo from './_ErrorBoundaryDemo.vue'
import EventSourceDemo from './_EventSourceDemo.vue'
import { ChptNotificationBell } from '@/components/library'
import JobCenterDemo from './_JobCenterDemo.vue'
import TitleBadgeDemo from './_TitleBadgeDemo.vue'
import OfflineQueueDemo from './_OfflineQueueDemo.vue'
import { ChptRefreshControl, ChptSwitch } from '@/components/library'
import { computed } from 'vue'

// ---- ChptNotificationBell ----
const bellNow = Date.now()
const bellItems = ref([
  { id: 1, title: 'SMT-02 停機：吸嘴異常', body: '貼片機 2 號吸嘴真空不足，已自動停機，請設備課確認。', time: bellNow - 4 * 60_000, tone: 'danger' },
  { id: 2, title: '簽核待辦：ECN-2612-07', body: '料號 PCB-A3 變更，等待你核准。', time: bellNow - 52 * 60_000, tone: 'warning', icon: 'approval' },
  { id: 3, title: '工單 WO-2612-101 已完工', body: '產出 480 / 480，良率 99.2%。', time: bellNow - 3 * 3600_000, tone: 'success' },
  { id: 4, title: '每週保養提醒', body: '回焊爐 RF-01 週保養已排定在週三。', time: bellNow - 26 * 3600_000, read: true },
  { id: 5, title: '系統維護公告', body: '週六 22:00–23:00 進行資料庫維護。', time: bellNow - 3 * 86400_000, read: true },
])
const bellLast = ref('')
let bellSeq = 100
function onBellRead(ids) {
  bellItems.value = bellItems.value.map((i) => (ids.includes(i.id) ? { ...i, read: true } : i))
}
function pushBellItem() {
  bellSeq += 1
  bellItems.value = [{ id: bellSeq, title: `品質異常 Q-${bellSeq}`, body: 'AOI 偵測連續 3 片同位置缺件。', time: Date.now(), tone: 'danger' }, ...bellItems.value]
}
// ---- ChptJobCenter / useBackgroundJobs ----
const jobCenterSample = `<!-- 頁首 -->
<ChptJobCenter>
  <template #actions="{ job }">
    <a v-if="job.status === 'success'" :href="job.result">下載</a>
  </template>
</ChptJobCenter>

// 任何元件
const jobs = useBackgroundJobs()
function exportOrders() {
  jobs.start({
    title: '匯出 3 月工單',
    run: async ({ signal, progress }) => {
      for (let page = 1; page <= 10; page++) {
        await fetchPage(page, { signal })          // 取消時 signal 會中斷請求
        progress(page * 10, \`第 \${page} / 10 頁\`)
      }
      return await buildFileUrl()                  // 成為 job.result
    },
    onError: (e) => console.error(e),
  })
}`
const jobCenterProps = [
  { name: 'center', type: 'JobCenter', def: 'useBackgroundJobs()', desc: '要顯示的作業中心；預設是 provide 的或全域共用的' },
  { name: 'label', type: 'string', def: '「背景作業，N 個進行中」', desc: '按鈕的無障礙名稱' },
  { name: 'icon', type: 'string', def: "'cloud_sync'", desc: '按鈕圖示（Material Symbols）' },
  { name: 'width / maxHeight', type: 'string', def: "'min(22rem, …)' / '24rem'", desc: '面板寬度、清單最大高度（超過捲動）' },
  { name: 'placement', type: "'bottom-end' | 'bottom-start' | 'bottom'", def: "'bottom-end'", desc: '面板位置' },
  { name: 'open', type: 'boolean', def: '—', desc: 'v-model:open（不給時元件自己管）' },
  { name: 'announce', type: 'boolean', def: 'true', desc: '作業完成 / 失敗時報讀' },
  { name: 'update:open', type: 'Events', def: '—', desc: '面板開關' },
  { name: 'actions', type: 'Slots', def: '{ job }', desc: '每個作業下方的自訂動作（例如完成後的下載連結）' },
  { name: 'empty', type: 'Slots', def: '—', desc: '沒有作業時的內容' },
]
const jobStartRows = [
  { name: 'title', type: 'string', def: '—', desc: '作業名稱（必填）' },
  { name: 'run', type: '({ signal, progress }) => R | Promise<R>', def: '—', desc: '要執行的工作；progress(0–100 或 null, 說明?) 回報進度，取消時 signal 觸發' },
  { name: 'id', type: 'string', def: '自動產生', desc: '同 id 的作業還在跑時不會重複開始' },
  { name: 'message', type: 'string', def: "''", desc: '一開始的說明文字' },
  { name: 'cancellable / retryable', type: 'boolean', def: 'true', desc: '可以取消 / 失敗或取消後可以重試' },
  { name: 'meta', type: 'Record<string, unknown>', def: '{}', desc: '附帶資料，actions 插槽用 job.meta 拿' },
  { name: 'onSuccess / onError', type: '(result | error, job) => void', def: '—', desc: '完成 / 失敗時呼叫（取消不呼叫）' },
]
const jobCenterApiRows = [
  { name: 'jobs', type: 'BackgroundJob[]', def: '—', desc: '所有作業（新的在前）：id、title、status、progress、message、error、result、meta、時間' },
  { name: 'activeCount / overallProgress', type: 'ComputedRef<number> / ComputedRef<number | null>', def: '—', desc: '排隊 + 執行中的數量；執行中作業的平均進度' },
  { name: 'start(options)', type: 'string', def: '—', desc: '加入作業，回傳 id；超過同時執行上限（預設 2）時排隊' },
  { name: 'cancel(id) / retry(id)', type: 'void', def: '—', desc: '取消（立刻釋放名額，之後的結果忽略）/ 失敗或取消的作業重新排隊' },
  { name: 'dismiss(id) / clearFinished()', type: 'void', def: '—', desc: '移除已結束的作業；最多保留 keepFinished（預設 20）筆' },
]
const bellSample = `<ChptNotificationBell
  :items="notifications"
  @read="(ids) => api.markRead(ids)"
  @read-all="(ids) => api.markRead(ids)"
  @select="(item) => router.push(item.link)"
>
  <template #footer="{ close }">
    <RouterLink to="/inbox" @click="close">查看全部通知</RouterLink>
  </template>
</ChptNotificationBell>

// items 範例
{ id: 1, title: 'SMT-02 停機', body: '吸嘴異常', time: Date.now(), tone: 'danger', read: false }`
const bellProps = [
  { name: 'items', type: 'NotificationBellItem[]', def: '—', desc: '通知（新的在前）；已讀狀態由父層維護' },
  { name: 'label', type: 'string', def: '語系「通知，N 則未讀」', desc: '鈴鐺的無障礙名稱' },
  { name: 'max', type: 'number', def: '99', desc: '徽章上限，超過顯示「99+」' },
  { name: 'width', type: 'string', def: "'min(22rem, calc(100vw - 1rem))'", desc: '面板寬度' },
  { name: 'maxHeight', type: 'string', def: "'24rem'", desc: '清單最大高度，超過捲動' },
  { name: 'placement', type: "'bottom-end' | 'bottom-start' | 'bottom'", def: "'bottom-end'", desc: '面板位置（超出畫面時自動往內推 / 翻轉）' },
  { name: 'open', type: 'boolean', def: '—', desc: '是否開啟（v-model:open）' },
  { name: 'tab', type: "'all' | 'unread'", def: "'all'", desc: '目前頁籤（v-model:tab）' },
  { name: 'markReadOnSelect', type: 'boolean', def: 'true', desc: '點未讀通知時同時送 read' },
  { name: 'announce', type: 'boolean', def: 'true', desc: '新通知進來時報讀' },
  { name: 'now', type: 'Date | number | string', def: '—', desc: '相對時間的「現在」（伺服器時間校正、測試用）' },
]
const bellItemRows = [
  { name: 'id', type: 'string | number', def: '—', desc: '唯一鍵' },
  { name: 'title', type: 'string', def: '—', desc: '標題' },
  { name: 'body', type: 'string', def: '—', desc: '內文（最多兩行）' },
  { name: 'time', type: 'Date | number | string', def: '—', desc: '時間，顯示成相對時間（滑過看完整時間）' },
  { name: 'read', type: 'boolean', def: 'false', desc: '是否已讀' },
  { name: 'tone', type: "'info' | 'success' | 'warning' | 'danger'", def: "'info'", desc: '圖示與顏色' },
  { name: 'icon', type: 'string', def: '依 tone', desc: '自訂圖示（Material Symbols）' },
]
const bellEvents = [
  { name: 'select', params: '(item)', desc: '點了某則通知' },
  { name: 'read', params: '(ids: (string | number)[])', desc: '這些通知要標示為已讀（單則按鈕、或點未讀通知時）' },
  { name: 'read-all', params: '(ids: (string | number)[])', desc: '全部標示為已讀（ids 為目前所有未讀）' },
  { name: 'update:open / update:tab', params: '(value)', desc: '面板開關、頁籤切換' },
]
const bellSlots = [
  { name: 'item', params: '{ item }', desc: '自訂一則通知的內容（整列仍可點、仍有標示已讀按鈕）' },
  { name: 'empty', params: '{ tab }', desc: '沒有通知時的內容' },
  { name: 'footer', params: '{ close }', desc: '面板底部（例如「查看全部」連結）' },
]

// ---- ChptResult ----
const resultStatus = ref('success')
const resultOptions = [
  { label: '成功', value: 'success' },
  { label: '失敗', value: 'error' },
  { label: '警告', value: 'warning' },
  { label: '403', value: '403' },
  { label: '404', value: '404' },
]
const resultSubTitle = computed(
  () =>
    ({
      success: '工單 WO-2026-0917 已送出審核，預計 2 小時內完成。',
      error: '有 2 列資料未通過檢查，請修正後重新上傳。',
      warning: '部分欄位使用了預設值，請確認後再送出。',
      '403': '你沒有檢視這份報表的權限，請聯絡系統管理員。',
      '404': '頁面可能已被移除，或網址有誤。',
    })[resultStatus.value]
)
const resultSample = `<ChptResult status="error" title="匯入失敗" sub-title="有 2 列資料未通過檢查">
  <template #extra>
    <ChptButton label="重新上傳" color="primary" />
  </template>
  <ul><li>第 3 列：料號格式錯誤</li></ul>
</ChptResult>`
const resultProps = [
  { name: 'status', type: "'success' | 'error' | 'warning' | 'info' | '403' | '404' | '500'", def: "'info'", desc: '決定圖示、顏色與預設標題' },
  { name: 'title', type: 'string', def: "''", desc: '標題；不給時用狀態的預設標題' },
  { name: 'subTitle', type: 'string', def: "''", desc: '說明發生了什麼、接下來可以怎麼做' },
  { name: 'compact', type: 'boolean', def: 'false', desc: '精簡版（放在卡片或對話框裡）' },
]
const resultSlots = [
  { name: 'extra', params: '—', desc: '下一步的按鈕' },
  { name: 'default', params: '—', desc: '補充內容（例如失敗原因清單），以淡底方塊呈現' },
  { name: 'icon / title / subTitle', params: '—', desc: '覆寫圖示、標題、副標題' },
]

import { ChptAsyncState, useAsync } from '@/components/library'
// ---- ChptAsyncState / useAsync ----
const asyncMode = ref('ok')
const asyncModeOptions = [
  { label: '成功', value: 'ok' },
  { label: '沒有資料', value: 'empty' },
  { label: '失敗', value: 'fail' },
]
const asyncLine = ref('SMT-1')
const asyncLineOptions = [
  { label: 'SMT-1', value: 'SMT-1' },
  { label: 'SMT-2', value: 'SMT-2' },
  { label: 'DIP', value: 'DIP' },
]
function fakeOrders(signal, line, mode) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (mode === 'fail') return reject(new Error('伺服器沒有回應（504），請稍後再試。'))
      if (mode === 'empty') return resolve([])
      const base = { 'SMT-1': 101, 'SMT-2': 204, DIP: 310 }[line]
      resolve([0, 1, 2, 3].map((i) => ({ id: `WO-2612-${base + i}`, part: ['PCB-A3', 'PCB-B1', 'CTRL-M2', 'PWR-07'][i], qty: 480, done: [480, 312, 96, 0][i] })))
    }, 300 + Math.random() * 900)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('aborted', 'AbortError'))
    })
  })
}
const asyncOrders = useAsync((signal) => fakeOrders(signal, asyncLine.value, asyncMode.value), { watch: [asyncLine, asyncMode] })
const asyncSample = `const filters = reactive({ line: 'SMT-1' })
const orders = useAsync((signal) => api.get('/orders', { params: filters, signal }), {
  watch: () => ({ ...filters }), // 條件改變自動重抓；只採用最後一次
  debounce: 300,                 // 打字搜尋時再加
})

<ChptAsyncState :state="orders" min-height="12rem">
  <template #default="{ data }">
    <OrderList :orders="data" />
  </template>
</ChptAsyncState>

<!-- 不用 useAsync 也可以自己給 -->
<ChptAsyncState :loading="loading" :error="error" :data="rows" :retry="load">…</ChptAsyncState>`
const asyncProps = [
  { name: 'state', type: 'AsyncStateSource', def: '—', desc: 'useAsync 的回傳值；給了就不看 loading / error / data / empty' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '載入中（已有 data 時算重新載入，保留畫面）' },
  { name: 'error', type: 'unknown', def: '—', desc: '錯誤；Error 或字串會顯示為說明' },
  { name: 'data', type: 'unknown', def: '—', desc: '資料，傳給預設插槽' },
  { name: 'empty', type: 'boolean', def: '依 data 判斷', desc: 'null、空陣列、items / rows / list 為空陣列都算空' },
  { name: 'retry', type: '() => unknown', def: 'state.reload', desc: '重試；沒有就不顯示重試鈕' },
  { name: 'skeletonRows', type: 'number', def: '4', desc: '骨架列數' },
  { name: 'minHeight', type: 'string', def: "''", desc: '最小高度（CSS 值）' },
  { name: 'errorTitle', type: 'string', def: "'載入失敗'", desc: '錯誤標題' },
  { name: 'emptyTitle', type: 'string', def: "'沒有資料'", desc: '空狀態標題' },
  { name: 'emptyDescription', type: 'string', def: "''", desc: '空狀態說明' },
  { name: 'emptyIcon', type: 'string', def: "'inbox'", desc: '空狀態圖示' },
]
const asyncSlots = [
  { name: 'default', params: '{ data, refreshing }', desc: '有資料時的內容' },
  { name: 'loading', params: '—', desc: '第一次載入（預設骨架）' },
  { name: 'error', params: '{ error, retry }', desc: '失敗畫面' },
  { name: 'empty', params: '{ retry }', desc: '空狀態' },
]
const asyncOptionRows = [
  { name: 'fn', type: '(signal, ...args) => Promise<T>', def: '—', desc: '取資料；把 signal 交給 fetch / axios 以便取消' },
  { name: 'immediate', type: 'boolean', def: 'true', desc: '建立時馬上執行' },
  { name: 'watch', type: 'WatchSource | WatchSource[]', def: '—', desc: '改變時自動重新執行（深層比對）' },
  { name: 'debounce', type: 'number', def: '0', desc: 'watch 觸發後延遲毫秒數' },
  { name: 'keepPrevious', type: 'boolean', def: 'true', desc: '重新載入時保留舊資料；false 時回到骨架' },
  { name: 'initialData', type: 'T', def: '—', desc: '初始資料' },
  { name: 'isEmpty', type: '(data) => boolean', def: 'isEmptyData', desc: '自訂「空」的判斷' },
  { name: 'onSuccess / onError', type: 'function', def: '—', desc: '成功 / 失敗回呼（被取消的不算失敗）' },
]
const asyncReturnRows = [
  { name: 'data / error', type: 'Ref', def: '—', desc: '最新結果' },
  { name: 'status', type: "'idle' | 'loading' | 'success' | 'empty' | 'error'", def: '—', desc: '目前狀態' },
  { name: 'loading / initialLoading / refreshing', type: 'Ref<boolean>', def: '—', desc: '任何載入 / 還沒有資料的載入 / 已有資料的重新載入' },
  { name: 'execute(...args)', type: 'Promise<T | undefined>', def: '—', desc: '執行；被取代或失敗回傳 undefined' },
  { name: 'reload() / abort() / reset()', type: 'function', def: '—', desc: '用上次參數重跑 / 取消 / 回到初始狀態' },
]

const toast = useToast()

// ---- useOfflineQueue / ChptSyncQueue ----
const offlineQueueSample = `// stores/reportQueue.ts：整個 App 共用一個佇列
export const reportQueue = useOfflineQueue({
  storageKey: 'mes-report-queue',
  online: useOnline({ pingUrl: '/api/health' }).online,
  send: (payload, item) =>
    api.post('/reports', payload, { headers: { 'Idempotency-Key': item.id } }),
})

// 報工頁：按下去就算數，不用等網路
reportQueue.enqueue({ wo: 'WO-0917', qty: 20 }, { label: '報工 WO-0917 × 20' })

<!-- 頁首 -->
<ChptSyncQueue :queue="reportQueue" hide-when-empty />`
const offlineQueueOptionRows = [
  { name: 'send', type: '(payload, item) => Promise', def: '—', desc: '實際送出（必填）；丟錯代表失敗。item.id 請當成 Idempotency-Key' },
  { name: 'storageKey', type: 'string', def: '—', desc: '存在 localStorage 的 key；不給時只存在記憶體' },
  { name: 'online', type: 'MaybeRefOrGetter<boolean>', def: 'navigator.onLine', desc: '是否連線；可傳 useOnline().online（有健康檢查較準）' },
  { name: 'maxAttempts', type: 'number', def: '8', desc: '最多嘗試幾次（含第一次），用完變成失敗' },
  { name: 'retryDelay / maxRetryDelay', type: 'number', def: '2000 / 60000', desc: '重試間隔（每次倍增）與上限（毫秒）' },
  { name: 'isPermanentError', type: '(error) => boolean', def: 'isClientError', desc: '不必重試的錯誤；預設 status 為 4xx（408 / 425 / 429 除外）' },
  { name: 'ordered', type: 'boolean', def: 'true', desc: '依序送出：前一筆等待重試時後面的也等' },
  { name: 'autoFlush', type: 'boolean', def: 'true', desc: '加入、恢復連線時自動送出' },
  { name: 'onSent / onFailed', type: '(item, result | error) => void', def: '—', desc: '送出成功；變成失敗' },
]
const offlineQueueReturnRows = [
  { name: 'items', type: 'Ref<OfflineQueueItem[]>', def: '—', desc: 'id、payload、label、status（pending / sending / failed）、attempts、nextAttemptAt、error' },
  { name: 'pendingCount / failedCount', type: 'ComputedRef<number>', def: '—', desc: '待送出（含送出中）／失敗筆數' },
  { name: 'flushing / online', type: 'Ref<boolean>', def: '—', desc: '正在送；是否連線' },
  { name: 'enqueue(payload, { label, key })', type: '=> string', def: '—', desc: '加入佇列，回傳 id；同 key 未送出的會被取代' },
  { name: 'flush()', type: '=> Promise<void>', def: '—', desc: '立刻送出（等待重試的也提前）' },
  { name: 'retry(id?)', type: '=> Promise<void>', def: '—', desc: '失敗的改回待送出並送出；不給 id 時是全部' },
  { name: 'remove(id) / clearFailed() / clear()', type: '=> void', def: '—', desc: '移除一筆／清除失敗的／清空（送出中的那筆除外）' },
]
const syncQueueProps = [
  { name: 'queue', type: 'UseOfflineQueueReturn', def: '—', desc: 'useOfflineQueue() 的回傳值（必填）' },
  { name: 'itemLabel', type: '(item, index) => string', def: '—', desc: '每一筆的名稱；預設用 enqueue 的 label，沒有時「第 N 筆」' },
  { name: 'label', type: 'string', def: '依狀態', desc: '按鈕的無障礙名稱（預設「離線中，3 筆待上傳」）' },
  { name: 'hideWhenEmpty', type: 'boolean', def: 'false', desc: '在線且佇列是空的時隱藏按鈕' },
  { name: 'max', type: 'number', def: '99', desc: '徽章上限' },
  { name: 'width / maxHeight', type: 'string', def: "'min(22rem, …)' / '20rem'", desc: '面板寬度；清單最大高度' },
  { name: 'placement', type: "'bottom-end' | 'bottom-start' | 'bottom'", def: "'bottom-end'", desc: '面板位置' },
  { name: 'announce', type: 'boolean', def: 'true', desc: '有新的失敗、全部送出時報讀' },
]

// ---- ChptNetworkStatus / useOnline ----
const netOnline = ref(typeof navigator === 'undefined' ? true : navigator.onLine)
const simulateOffline = () => window.dispatchEvent(new Event('offline'))
const simulateOnline = () => window.dispatchEvent(new Event('online'))
const netSample = `<!-- App.vue：放一次；給同源的健康檢查網址 -->
<ChptNetworkStatus ping-url="/api/health" />

// 自己處理：斷線先存本機，恢復後補送
const { online } = useOnline({ pingUrl: '/api/health' })
watch(online, (ok) => ok && flushPendingReports())`
const netProps = [
  { name: 'pingUrl', type: 'string', def: '—', desc: '健康檢查網址（同源、輕量）；不給只看 navigator.onLine 與 online / offline 事件' },
  { name: 'interval', type: 'number', def: '30000', desc: '健康檢查間隔（毫秒；0 只在事件與手動檢查時打）' },
  { name: 'timeout', type: 'number', def: '5000', desc: '單次健康檢查逾時（毫秒）' },
  { name: 'placement', type: "'top' | 'bottom'", def: "'top'", desc: '橫幅位置（fixed 時）' },
  { name: 'strategy', type: "'fixed' | 'static'", def: "'fixed'", desc: 'fixed 貼齊視窗（含 safe-area）；static 照文件流排' },
  { name: 'restoredDuration', type: 'number', def: '3000', desc: '「已恢復連線」顯示多久（毫秒；0 不顯示，仍會報讀）' },
  { name: 'retry', type: 'boolean', def: 'true', desc: '顯示「重新檢查」按鈕' },
  { name: 'offlineText', type: 'string', def: '語系「目前沒有網路連線」', desc: '斷線文字' },
  { name: 'restoredText', type: 'string', def: '語系「已恢復連線」', desc: '恢復文字' },
]
const netEvents = [
  { name: 'change', params: '(online: boolean)', desc: '連線狀態改變' },
]
const netSlots = [
  { name: '#offline', type: '{ checking, retry }', def: '—', desc: '取代斷線時的說明文字' },
  { name: 'online / checking', type: 'Ref<boolean>', def: '—', desc: '（expose）目前狀態、是否檢查中' },
  { name: 'check()', type: '() => Promise<boolean>', def: '—', desc: '（expose）立刻檢查一次' },
]
const useOnlineOptionRows = [
  { name: 'pingUrl', type: 'string', def: '—', desc: '健康檢查網址；回應 2xx 才算連上' },
  { name: 'interval', type: 'number', def: '30000', desc: '檢查間隔；分頁在背景時暫停' },
  { name: 'timeout', type: 'number', def: '5000', desc: '單次檢查逾時，逾時算斷線' },
  { name: 'method', type: "'HEAD' | 'GET'", def: "'HEAD'", desc: '健康檢查的 HTTP 方法' },
]
const useOnlineReturnRows = [
  { name: 'online', type: 'Readonly<Ref<boolean>>', def: '—', desc: '是否連得上' },
  { name: 'checking', type: 'Readonly<Ref<boolean>>', def: '—', desc: '正在做健康檢查' },
  { name: 'since', type: 'Readonly<Ref<number>>', def: '—', desc: '最後一次狀態改變的時間' },
  { name: 'check()', type: '() => Promise<boolean>', def: '—', desc: '立刻檢查；同時多次時只採用最新一次的結果' },
  { name: 'stop()', type: '() => void', def: '—', desc: '停止監聽與輪詢；在元件或 effect scope 裡會自動 stop' },
]

// ---- ChptRefreshControl / usePolling ----
const refreshInterval = ref(10_000)
const refreshFail = ref(false)
const refreshCount = ref(0)
const outputState = ref({ output: 1240, target: 1500, yield: 98.6, downtime: 12 })
const outputMetrics = computed(() => [
  { label: '今日產出', value: outputState.value.output.toLocaleString() },
  { label: '目標', value: outputState.value.target.toLocaleString() },
  { label: '良率', value: `${outputState.value.yield.toFixed(1)}%` },
  { label: '停機（分）', value: outputState.value.downtime },
])
async function loadOutput(signal) {
  refreshCount.value++
  await new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, 600)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(new DOMException('aborted', 'AbortError'))
    })
  })
  if (refreshFail.value) throw new Error('503 Service Unavailable')
  const s = outputState.value
  outputState.value = { ...s, output: s.output + 5 + Math.round(Math.random() * 20), yield: Math.min(99.9, Math.max(96, s.yield + (Math.random() - 0.5) * 0.4)) }
}
const refreshSample = `<ChptRefreshControl
  v-model:interval="interval"
  :refresh="(signal) => api.lineOutput('SMT', { signal })"
  persist-key="dashboard-refresh"
  @success="(data) => (output = data)"
/>

// 不用元件：自己顯示狀態
const { refresh, loading, lastUpdated, error, pausedBy } = usePolling(
  (signal) => fetch('/api/andon', { signal }).then((r) => r.json()).then((d) => (andon.value = d)),
  { interval: 15_000 },
)`
const refreshProps = [
  { name: 'refresh', type: '(signal) => unknown', def: '必填', desc: '抓資料的函式（可以 async）；拿到 AbortSignal 傳給 fetch，卸載時會取消。丟錯算失敗' },
  { name: 'interval', type: 'number', def: '30000', desc: '自動更新間隔（毫秒，v-model:interval）；0 = 關閉' },
  { name: 'intervals', type: 'number[]', def: '[0, 10s, 30s, 1m, 5m]', desc: '選單裡的間隔；只有一個時不顯示選單' },
  { name: 'persistKey', type: 'string', def: "''", desc: '把使用者選的間隔記在 localStorage' },
  { name: 'immediate', type: 'boolean', def: 'true', desc: '一開始先抓一次' },
  { name: 'pauseWhenHidden / pauseWhenOffline', type: 'boolean', def: 'true', desc: '分頁在背景 / 斷線時暫停；恢復時資料已過期就馬上更新' },
  { name: 'maxBackoff', type: 'number', def: '300000', desc: '失敗後間隔翻倍的上限（毫秒）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用並停止自動更新' },
  { name: 'update:interval', type: 'event (ms)', def: '—', desc: '使用者換了間隔' },
  { name: 'success / error', type: 'event (result / error)', def: '—', desc: '每次成功（帶 refresh 的回傳值）/ 失敗（被取消的不算）' },
]
const usePollingRows = [
  { name: 'expose', type: 'refresh() / pause() / resume() / loading / lastUpdated / error', def: '—', desc: '元件 ref 可以從外部控制，例如儲存後立刻更新' },
  { name: 'usePolling(fn, options)', type: 'UsePollingReturn', def: '—', desc: 'options 同上：interval（可為 ref / getter）、immediate、pauseWhenHidden、pauseWhenOffline、maxBackoff、onSuccess、onError' },
  { name: 'refresh()', type: 'Promise<boolean>', def: '—', desc: '立刻抓一次；正在抓就回傳同一個 Promise（不重疊）' },
  { name: 'loading / lastUpdated / error / failures', type: 'Readonly<Ref>', def: '—', desc: '進行中、最後成功時間（毫秒）、最後的錯誤、連續失敗次數' },
  { name: 'nextAt / pausedBy', type: "Ref<number | null> / Ref<'hidden'|'offline'|'manual'|null>", def: '—', desc: '下一次自動更新的時間、暫停原因' },
  { name: 'pause() / resume() / stop()', type: '() => void', def: '—', desc: '手動暫停 / 繼續；stop 停止一切（卸載時自動呼叫）' },
]

// ---- ChptSaveStatus / useAutosave ----
import { reactive } from 'vue'
import { ChptSaveStatus, useAutosave, ChptInput, ChptTextarea } from '@/components/library'
const draft = reactive({ title: 'B 班交接', note: 'SMT-3 回焊爐溫度偏高，已通知設備課。' })
const draftFail = ref(false)
const draftSaveCount = ref(0)
const draftSave = useAutosave(
  () => draft,
  async () => {
    draftSaveCount.value++
    await new Promise((resolve) => setTimeout(resolve, 700))
    if (draftFail.value) throw new Error('伺服器忙碌（503）')
  },
  { debounce: 800, retries: 1, retryDelay: 1500, guardUnload: false },
)
function toggleDraftOnline() {
  window.dispatchEvent(new Event(draftSave.online.value ? 'offline' : 'online'))
}
const draftOriginal = { ...draft }
function discardDraft() {
  Object.assign(draft, draftOriginal)
  draftSave.reset()
}
/* eslint-disable no-useless-escape -- 範例字串裡的結束標籤必須跳脫，否則 SFC 解析器會把 script 區塊提前收尾 */
const autosaveSample = `<script setup>
const form = reactive({ title: '', note: '' })
const autosave = useAutosave(
  () => form,
  (value, { signal }) => api.saveDraft(id, value, { signal }),
  { debounce: 1000, maxWait: 10000 },
)
// 剛從伺服器載入：把載入的內容當成「已儲存」
onLoaded((data) => { Object.assign(form, data); autosave.reset() })
// 送出表單前先把最後的變更存掉
async function submit() { if (await autosave.flush()) router.push('/done') }
<\/script>

<ChptSaveStatus :state="autosave" />
<!-- 不用 useAutosave 時 -->
<ChptSaveStatus status="error" :error="err" @retry="save" />`
/* eslint-enable no-useless-escape */
const saveStatusProps = [
  { name: 'state', type: 'SaveStatusSource', def: '—', desc: 'useAutosave 的回傳值；給了就不看 status / savedAt / error' },
  { name: 'status', type: "'idle' | 'pending' | 'saving' | 'saved' | 'error' | 'offline'", def: "'idle'", desc: '不用 state 時直接給狀態' },
  { name: 'savedAt', type: 'Date | number | string', def: '—', desc: '最後儲存時間，已儲存時以相對時間顯示' },
  { name: 'error', type: 'unknown', def: '—', desc: '錯誤；Error 的 message 顯示在滑鼠提示' },
  { name: 'showIdle', type: 'boolean', def: 'false', desc: '沒有變更也還沒存過時也顯示「已儲存」' },
  { name: 'retryable', type: 'boolean', def: 'true', desc: '失敗時顯示「重試」' },
  { name: 'size', type: "'sm' | 'md'", def: "'md'", desc: '文字大小' },
  { name: 'retry', type: 'event', def: '—', desc: '按下重試（有 state 時也會呼叫 state.retry）' },
]
const autosaveOptionRows = [
  { name: 'source', type: 'Ref | () => T', def: '—', desc: '要儲存的內容；深層追蹤，改回原值不算變更' },
  { name: 'save', type: '(value, { signal }) => unknown', def: '—', desc: '儲存；value 是送出當下的副本，丟出錯誤算失敗' },
  { name: 'debounce', type: 'number', def: '1000', desc: '停止變更後多久儲存（毫秒）' },
  { name: 'maxWait', type: 'number', def: '10000', desc: '連續變更時最久多久一定儲存一次；0 不限制' },
  { name: 'retries / retryDelay', type: 'number', def: '3 / 2000', desc: '失敗自動重試次數與第一次的間隔（之後加倍）' },
  { name: 'enabled', type: 'MaybeRefOrGetter<boolean>', def: 'true', desc: '關閉時只記錄變更不儲存（例如唯讀模式）' },
  { name: 'guardUnload', type: 'boolean', def: 'true', desc: '有沒存的變更時，關閉或重新整理頁面要提醒' },
  { name: 'flushOnDispose', type: 'boolean', def: 'true', desc: '元件卸載時把沒存的變更送出去' },
  { name: 'serialize', type: '(value) => string', def: 'JSON.stringify', desc: '判斷有沒有變更用的序列化' },
  { name: 'onSaved / onError', type: 'function', def: '—', desc: '每次成功 / 失敗（取消的不算失敗）' },
]
const autosaveReturnRows = [
  { name: 'status', type: 'ComputedRef<AutosaveStatus>', def: '—', desc: 'idle / pending / saving / saved / error / offline' },
  { name: 'dirty / saving / online', type: 'Ref<boolean>', def: '—', desc: '有沒存的變更 / 儲存中 / 目前連線狀態' },
  { name: 'lastSavedAt / error', type: 'Ref', def: '—', desc: '最後一次存成功的時間（毫秒）/ 最後的錯誤' },
  { name: 'flush()', type: 'Promise<boolean>', def: '—', desc: '立刻儲存；沒有變更回傳 true' },
  { name: 'retry()', type: 'Promise<boolean>', def: '—', desc: '失敗後手動重試（重新計算自動重試次數）' },
  { name: 'reset()', type: '() => void', def: '—', desc: '把目前內容當成已儲存（剛載入或放棄變更）' },
]

// ---- useNotification ----
const notify = useNotification()
const lastNotifyAction = ref('')
function notifyExport() {
  notify.success({
    title: '匯出完成',
    message: '9 月良率報表（xlsx，2.3 MB）',
    actions: [
      { label: '下載', onClick: () => (lastNotifyAction.value = '下載報表') },
      { label: '寄給我', onClick: () => (lastNotifyAction.value = '寄送報表') },
    ],
  })
}
function notifyDowntime() {
  notify.warning({
    title: 'SMT-02 停機',
    message: '錫膏印刷機異常，已停線 5 分鐘。',
    actions: [{ label: '查看', onClick: () => (lastNotifyAction.value = '查看停機') }],
  })
}
const notifySample = `// App.vue：放一次
<ChptNotificationHost placement="top-right" />

const notify = useNotification()
notify.warning({
  title: 'SMT-02 停機',
  message: '錫膏印刷機異常，已停線 5 分鐘。',
  actions: [{ label: '查看', onClick: () => router.push('/lines/smt-02') }],
})
const { close } = notify.info({ title: '上傳中…', duration: 0 })`
const notificationHostProps = [
  { name: 'placement', type: "'top-right' | 'top-left' | 'bottom-right' | 'bottom-left'", def: "'top-right'", desc: '通知出現的角落' },
  { name: 'max', type: 'number', def: '5', desc: '同時最多顯示幾則；超過時最舊的先收掉' },
  { name: 'ariaLabel', type: 'string', def: "'通知'", desc: '通知區域的無障礙名稱' },
]

const notifyOptions = [
  { name: 'title / message', type: 'string', def: '—', desc: '標題（必填）與說明' },
  { name: 'type', type: "'info' | 'success' | 'warning' | 'danger'", def: "'info'", desc: '用 success / warning / error 捷徑時自動帶入' },
  { name: 'duration', type: 'number', def: '4500（有 actions 時 0）', desc: '自動關閉的毫秒數；0 = 不自動關閉' },
  { name: 'actions', type: '{ label, onClick, keepOpen? }[]', def: '[]', desc: '動作按鈕；第一個是主要按鈕' },
  { name: 'closable / onClose', type: 'boolean / () => void', def: 'true', desc: '× 按鈕／關閉時呼叫' },
  { name: 'Host props', type: "placement / max / ariaLabel", def: "'top-right' / 5 / '通知'", desc: '位置、同時最多幾則' },
]

function onAlertClose() {
  toast.info('Alert 已關閉')
}
function onTagClose() {
  toast.warning('標籤已關閉')
}
function onEmptyAction() {
  toast.success('已清除搜尋條件')
}

const progress = ref(24)
const skeletonLoading = ref(true)

// ---- 程式碼範例（字串，避免模板解析） ----
const alertSample = `<ChptAlert
  type="success"
  title="操作成功"
  message="資料已成功儲存。"
  closable
  @close="handleClose"
/>`

const tagSample = `<ChptTag label="狀態" color="success" />
<ChptTag label="含圖示" icon="verified" />
<ChptTag label="可關閉" closable @close="handleClose" />`

const badgeSample = `<ChptBadge :count="5">
  <button type="button">通知</button>
</ChptBadge>

<ChptBadge is-dot status="success">
  <ChptAvatar name="王小明" />
</ChptBadge>`

const toastSample = `<!-- App.vue：掛載一次 -->
<ChptToast />

<!-- 任一頁面 -->
import { useToast } from '@/components/library'
const toast = useToast()
toast.success('操作成功')
toast.error('操作失敗')`

const progressSample = `<ChptProgress v-model="p" status="success" :stroke-width="10" :show-label="true" />`

const spinnerSample = `<ChptSpinner :loading="isLoading" :size="28" text="載入中..." />

<!-- 指定顏色：語意名稱或文字顏色的 class -->
<ChptSpinner :loading="isLoading" color="success" />`

const emptySample = `<ChptEmpty
  icon="search_off"
  title="找不到相關資料"
  description="請調整搜尋條件"
>
  <template #action>
    <ChptButton size="sm">清除條件</ChptButton>
  </template>
</ChptEmpty>`

const skeletonSample = `<ChptSkeleton :loading="isLoading" :rows="3" :row-width="[100, 85, 90]">
  <!-- 載入完成後的實際內容 -->
  <YourContent />
</ChptSkeleton>`

// ---- API 資料（與元件 props/emits 對齊） ----
const alertProps = [
  { name: 'show', type: 'boolean', def: 'true', desc: '是否顯示（v-if 於內部）' },
  { name: 'type', type: "'success'|'info'|'warning'|'danger'", def: "'info'", desc: '語意類型' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'message', type: 'string', def: "''", desc: '主要訊息' },
  { name: 'showIcon', type: 'boolean', def: 'true', desc: '左側圖示' },
  { name: 'closable', type: 'boolean', def: 'false', desc: '可關閉（✕）' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '是否全寬' },
]
const alertEvents = [{ name: 'close', params: '(event: MouseEvent)', desc: '點擊關閉時觸發' }]
const alertSlots = [{ name: 'default', params: '—', desc: '自訂訊息內容（取代 message）' }]

// ---- ChptMarquee ----
const marqueeClicked = ref('')
const marqueeItems = [
  { id: 1, text: 'SMT-02 今天 14:00–15:00 停線保養', level: 'warning' },
  { id: 2, text: '新版回焊爐作業指導書已上線', href: '#chpt-marquee' },
  { id: 3, text: 'IQC 抽驗發現 C-1206 批次異常，暫停使用', level: 'danger' },
  { id: 4, text: '本週良率目標 99.2%，目前 99.4%', level: 'info' },
]
const marqueeSample = `<ChptMarquee :items="notices" @item-click="open" />

// 字串或 { text, level?: 'info' | 'warning' | 'danger', href? }
const notices = [
  { id: 1, text: 'SMT-02 今天 14:00–15:00 停線保養', level: 'warning' },
  { id: 2, text: '新版作業指導書已上線', href: '/wi/reflow' },
  '本週良率目標 99.2%',
]

<!-- 整條換色調、換圖示 -->
<ChptMarquee :items="['今日 18:00 MES 系統維護']" tone="warning" icon="build" label="系統維護公告" />`
const marqueeProps = [
  { name: 'items', type: '(string | MarqueeItem)[]', def: '[]', desc: "公告：字串或 { id?, text, level?: 'info' | 'warning' | 'danger', href? }" },
  { name: 'speed', type: 'number', def: '60', desc: '捲動速度（px / 秒）' },
  { name: 'label', type: 'string', def: "''", desc: '區塊名稱（預設取語系「公告」）' },
  { name: 'icon', type: 'string', def: "'campaign'", desc: '左側圖示（Material Symbols）' },
  { name: 'tone', type: "'neutral' | 'info' | 'warning' | 'danger'", def: "'neutral'", desc: '整條的色調' },
]
const marqueeEvents = [{ name: 'item-click', params: '(item, index)', desc: '點了公告連結' }]

const tagProps = [
  { name: 'label', type: 'string', def: "''", desc: '標籤文字' },
  { name: 'color', type: "'primary'|'secondary'|'success'|'warning'|'danger'|'info'|'dark'|'light'", def: "'primary'", desc: '顏色語意' },
  { name: 'isOutline', type: 'boolean', def: 'false', desc: '輪廓（邊框）樣式' },
  { name: 'size', type: "'xs'|'sm'|'md'|'lg'|'xl'", def: "'sm'", desc: '尺寸' },
  { name: 'icon', type: 'string', def: "''", desc: '前置 Material Symbols 圖示名' },
  { name: 'closable', type: 'boolean', def: 'false', desc: '可關閉（✕）' },
]
const tagEvents = [{ name: 'close', params: '(event: MouseEvent)', desc: '點擊關閉時觸發' }]
const tagSlots = [
  { name: 'default', params: '—', desc: '標籤內容（取代 label）' },
  { name: 'icon', params: '—', desc: '自訂前置圖示' },
]

const badgeProps = [
  { name: 'count', type: 'number', def: 'undefined', desc: '顯示數量（undefined 不顯示）' },
  { name: 'isDot', type: 'boolean', def: 'false', desc: '純圓點樣式' },
  { name: 'max', type: 'number', def: '99', desc: '上限，超過顯示 max+' },
  { name: 'showZero', type: 'boolean', def: 'false', desc: 'count=0 時仍顯示' },
  { name: 'status', type: "'primary'|'success'|'warning'|'danger'|'info'|'dark'", def: "'danger'", desc: '狀態色' },
  { name: 'position', type: "'top-right'|'top-left'|'bottom-right'|'bottom-left'", def: "'top-right'", desc: '疊在內容的哪個角落' },
  { name: 'offset', type: 'number', def: '0', desc: '往外移多少（px）' },
  { name: 'color', type: 'string', def: "''", desc: '自訂背景 class（優先於 status）' },
]
const badgeSlots = [{ name: 'default', params: '—', desc: '被包覆的內容（按鈕／圖示／頭像）' }]

const toastMethods = [
  { name: 'success(msg)', params: 'string', desc: '綠色成功提示' },
  { name: 'info(msg)', params: 'string', desc: '資訊提示' },
  { name: 'warning(msg)', params: 'string', desc: '警示提示' },
  { name: 'error(msg)', params: 'string', desc: '錯誤提示' },
]

const progressProps = [
  { name: 'modelValue', type: 'number', def: '0', desc: '進度 0–100（v-model）' },
  { name: 'status', type: "'primary'|'success'|'warning'|'danger'|'info'", def: "'primary'", desc: '狀態色' },
  { name: 'strokeWidth', type: 'number', def: '8', desc: '進度條高度(px)' },
  { name: 'trackColor', type: 'string', def: "''（neutral-100）", desc: '軌道底色 class' },
  { name: 'showLabel', type: 'boolean', def: 'true', desc: '右側百分比標籤' },
]
const progressEvents = [{ name: 'update:modelValue', params: '(value: number)', desc: '數值變更（v-model）' }]

const spinnerProps = [
  { name: 'loading', type: 'boolean', def: 'false', desc: '是否載入中（false 不渲染）' },
  { name: 'size', type: 'number|string', def: '24', desc: '圖示尺寸(px)' },
  { name: 'text', type: 'string', def: "''", desc: '可選說明文字' },
  { name: 'color', type: 'ColorVariant | string', def: "''", desc: "圖示顏色：語意名稱（'primary'、'success'、'danger'…）或文字顏色的 class；不給時跟著外層的文字顏色" },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '是否全寬' },
  { name: 'center', type: 'boolean', def: 'false', desc: '文字置於圖示下方' },
]

// ---- ChptLoading / v-loading ----
const blockLoading = ref(false)
const blockCount = ref(1280)
function reloadBlock() {
  blockLoading.value = true
  setTimeout(() => {
    blockCount.value += 37
    blockLoading.value = false
  }, 1500)
}
function quickReload() {
  blockLoading.value = true
  setTimeout(() => (blockLoading.value = false), 150)
}
const loadingSample = `<!-- 元件：包住要遮的區塊 -->
<ChptLoading :loading="loading" :delay="200" text="讀取產線狀態">
  <LineCard :line="line" />
</ChptLoading>

<!-- 指令：不多包一層元素 -->
<div v-loading="loading" class="card">…</div>
<div v-loading="{ loading, text: '讀取中', delay: 200 }" class="card">…</div>

// <script setup> 裡 import 就能用；全域註冊：app.directive('loading', vLoading)
import { ChptLoading, vLoading } from '@/components/library'`
const loadingProps = [
  { name: 'loading', type: 'boolean', def: 'false', desc: '是否載入中（外層 aria-busy）' },
  { name: 'text', type: 'string', def: "''", desc: '遮罩上的文字，也是 Spinner 的名稱（沒給時取語系「載入中」）' },
  { name: 'delay', type: 'number', def: '0', desc: '載入超過幾毫秒才顯示遮罩（aria-busy 仍立即設定）' },
  { name: 'blockInteraction', type: 'boolean', def: 'true', desc: '遮罩出現時內容 inert（點不到、Tab 進不去）' },
  { name: 'size', type: 'number', def: '32', desc: 'Spinner 大小（px）' },
]
const loadingSlots = [
  { name: 'default', params: '—', desc: '要遮的內容' },
  { name: 'indicator', params: '—', desc: '取代預設的 Spinner（例如顯示進度）' },
]
const vLoadingRows = [
  { name: 'boolean', desc: '是否載入中' },
  { name: '{ loading, text?, delay? }', desc: '同 ChptLoading 的 loading / text / delay' },
]

const emptyProps = [
  { name: 'icon', type: 'string', def: "'inbox'", desc: 'Material Symbols 圖示名' },
  { name: 'title', type: 'string', def: "'暫無資料'", desc: '標題' },
  { name: 'description', type: 'string', def: "''", desc: '說明文字' },
  { name: 'iconSize', type: 'number|string', def: '48', desc: '圖示尺寸(px)' },
  { name: 'iconColor', type: 'string', def: "'content-disabled'", desc: '圖示顏色：主題色名（如 accent、danger）' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '是否全寬' },
]
const emptySlots = [
  { name: 'default', params: '—', desc: '標題內容（取代 title）' },
  { name: 'action', params: '—', desc: '操作按鈕群組' },
]

const skeletonProps = [
  { name: 'loading', type: 'boolean', def: 'false', desc: '是否載入中（true 顯示骨架）' },
  { name: 'rows', type: 'number', def: '3', desc: '骨架列數' },
  { name: 'rowWidth', type: 'number|string|Array', def: '100', desc: '寬度（%），陣列可逐列指定' },
  { name: 'rowHeight', type: 'number|string', def: '16', desc: '行高(px)' },
  { name: 'color', type: 'string', def: "'bg-surface-tertiary'", desc: '骨架底色 class' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '是否全寬' },
]
const skeletonSlots = [{ name: 'default', params: '—', desc: '載入完成後顯示的實際內容' }]

// ---- ChptTagList ----
import { ChptTagList, ChptSlider } from '@/components/library'
const TAG_LIST_SKILLS = [
  { label: 'SMT 上料', color: 'primary' },
  { label: '回焊爐設定', color: 'primary' },
  { label: 'AOI 判讀', color: 'info' },
  { label: 'ICT 測試', color: 'info' },
  { label: '目檢', color: 'success' },
  { label: 'X-Ray', color: 'success' },
  { label: '重工', color: 'warning' },
  { label: '包裝', color: 'secondary' },
]
const tagListSkills = ref([...TAG_LIST_SKILLS])
const tagListWidth = ref(360)
const tagListModels = ['NB-14', 'NB-16', 'TB-10', 'AIO-24', 'SRV-2U']
const tagListSample = `<!-- 表格儲存格：單行，放不下收成 +N -->
<ChptTagList :items="row.skills" label="技能" />

<!-- 物件可指定顏色；closable 時處理 close -->
<ChptTagList :items="[{ label: 'AOI', color: 'info' }, '目檢']" closable @close="(item, i) => remove(i)" />

<!-- 固定最多 3 個、換行 -->
<ChptTagList :items="models" :max="3" overflow="wrap" />`
const tagListProps = [
  { name: 'items', type: '(string | TagListItem)[]', def: '[]', desc: '標籤' },
  { name: 'overflow', type: "'collapse' | 'wrap'", def: "'collapse'", desc: 'collapse：單行、依寬度收成 +N；wrap：換行全部顯示' },
  { name: 'max', type: 'number', def: '0', desc: '最多顯示幾個（不含 +N）；0 為不限制' },
  { name: 'label', type: 'string', def: "'標籤'", desc: '群組名稱（例如「技能」）' },
  { name: 'color / isOutline / size', type: 'ChptTag 同名', def: "'primary' / false / 'sm'", desc: '標籤預設外觀，個別標籤可用 TagListItem 覆寫' },
  { name: 'closable', type: 'boolean', def: 'false', desc: '每個標籤顯示關閉鈕（收起來的也有）' },
  { name: 'close', type: 'event (item, index)', def: '—', desc: '按下關閉鈕；index 是在 items 裡的位置' },
]
const tagListItemRows = [
  { name: 'label', type: 'string', def: '—', desc: '文字' },
  { name: 'key', type: 'string | number', def: 'label', desc: '識別值' },
  { name: 'color', type: 'ColorVariant', def: '跟著 color', desc: '顏色' },
  { name: 'outline', type: 'boolean', def: '跟著 isOutline', desc: '輪廓樣式' },
  { name: 'icon', type: 'string', def: '—', desc: '前置圖示' },
]
// ---- useWebSocket ----
const webSocketSample = `const line = ref('SMT')
const machines = reactive({})

const ws = useWebSocket(() => \`wss://mes.example.com/lines/\${line.value}\`, {
  json: true,                                   // 收到的文字自動 JSON.parse
  heartbeat: { interval: 20_000, pongTimeout: 5_000 },
  reconnect: { delay: 1_000, maxDelay: 30_000 },
  onMessage: (msg) => { machines[msg.machine] = msg },
})
// line 改變時自動換連線；元件卸載時自動關閉

ws.send({ type: 'ack', alarmId: 'A-1024' })     // 物件自動 stringify；斷線時先暫存
// ws.status：connecting / open / reconnecting / paused / closed`
const webSocketOptions = [
  { name: 'url', type: 'MaybeRefOrGetter<string | URL | null>', def: '—', desc: '連線網址；改變時換連線，null 表示不連' },
  { name: 'immediate', type: 'boolean', def: 'true', desc: '建立時馬上連線（false 時等 open()）' },
  { name: 'protocols', type: 'string | string[]', def: '—', desc: '子協定' },
  { name: 'reconnect', type: 'boolean | { retries, delay, maxDelay }', def: '{ ∞, 1000, 30000 }', desc: '斷線自動重連；延遲每次加倍到上限，連上後歸零；false 不重連' },
  { name: 'heartbeat', type: 'boolean | { message, interval, pongTimeout, pong }', def: 'false', desc: "心跳：每 interval 送 message（預設 'ping'），pongTimeout 內沒收到任何訊息就換新連線；收到 pong 不算一般訊息" },
  { name: 'json', type: 'boolean', def: 'false', desc: '收到的文字自動 JSON.parse（失敗時給原字串）' },
  { name: 'pauseWhenOffline', type: 'boolean', def: 'true', desc: '斷網時暫停、恢復網路馬上連（不累計重試次數）' },
  { name: 'closeWhenHidden', type: 'number', def: '0', desc: '分頁在背景超過幾毫秒就斷線，回前景再連；0 = 不斷' },
  { name: 'buffer', type: 'boolean', def: 'true', desc: '斷線期間 send 的訊息暫存，連上後依序送出（最多 100 筆）' },
  { name: 'WebSocket', type: 'class', def: '瀏覽器的 WebSocket', desc: '自訂實作（測試、模擬資料、包了認證的連線）' },
  { name: 'onOpen / onMessage / onClose / onError', type: 'function', def: '—', desc: '事件；onMessage(data, event) 的 data 已依 json 解析' },
]
const webSocketReturns = [
  { name: 'status', type: "Ref<'connecting' | 'open' | 'reconnecting' | 'paused' | 'closed'>", def: '—', desc: '連線狀態' },
  { name: 'data', type: 'Ref<T | null>', def: '—', desc: '最後一則訊息' },
  { name: 'error', type: 'Ref<Event | null>', def: '—', desc: '最後一次錯誤事件；連上後清空' },
  { name: 'retries / nextRetryAt', type: 'Ref<number> / Ref<number | null>', def: '—', desc: '這一輪重連次數、下一次重連時間（顯示倒數用）' },
  { name: 'pausedBy', type: "Ref<'offline' | 'hidden' | null>", def: '—', desc: '暫停原因' },
  { name: 'ws', type: 'Ref<WebSocket | null>', def: '—', desc: '目前的 WebSocket' },
  { name: 'send(data)', type: '(data) => boolean', def: '—', desc: '送出；物件會 JSON.stringify。已送出回傳 true，暫存回傳 false' },
  { name: 'open() / close(code?, reason?) / reconnect()', type: '() => void', def: '—', desc: '連線、關閉（不再重連）、立刻重新連線' },
]
// ---- useEventSource ----
const eventSourceSample = `const jobId = ref('R-1201')
const percent = ref(0)

const sse = useEventSource(() => \`/api/reports/\${jobId.value}/events\`, {
  json: true,
  events: ['progress', 'done'],          // 伺服器送的 event: progress / event: done
  lastEventIdParam: 'lastEventId',       // 重連時 ?lastEventId=最後的 id，伺服器從那裡接著送
  onEvent: (name, data) => {
    if (name === 'progress') percent.value = data.percent
    if (name === 'done') sse.close()     // 完成就關掉，不然伺服器結束連線時會重連
  },
})

// 也可以之後再聽：回傳取消函式
const off = sse.on('warning', (data) => toast.warning(data.message))
// sse.status：connecting / open / reconnecting / paused / closed`
const eventSourceOptions = [
  { name: 'url', type: 'MaybeRefOrGetter<string | URL | null>', def: '—', desc: '連線網址；改變時換連線並清掉事件 id，null 表示不連' },
  { name: 'immediate', type: 'boolean', def: 'true', desc: '建立時馬上連線（false 時等 open()）' },
  { name: 'withCredentials', type: 'boolean', def: 'false', desc: '跨網域時帶 Cookie' },
  { name: 'events', type: 'string[]', def: '[]', desc: '要聽的具名事件；沒有名字的 message 一定會聽' },
  { name: 'json', type: 'boolean', def: 'false', desc: 'data 自動 JSON.parse（失敗時給原字串）' },
  { name: 'reconnect', type: 'boolean | { retries, delay, maxDelay }', def: '{ ∞, 1000, 30000 }', desc: '錯誤時自動重連；延遲每次加倍到上限，連上後歸零；false 不重連' },
  { name: 'lastEventIdParam', type: 'string', def: '—', desc: '重連時把最後收到的事件 id 放在這個網址參數' },
  { name: 'pauseWhenOffline', type: 'boolean', def: 'true', desc: '斷網時暫停、恢復網路馬上連（不累計重試次數）' },
  { name: 'closeWhenHidden', type: 'number', def: '0', desc: '分頁在背景超過幾毫秒就斷線，回前景再連；0 = 不斷' },
  { name: 'EventSource', type: 'class', def: '瀏覽器的 EventSource', desc: '自訂實作（測試、模擬資料、可帶認證標頭的實作）' },
  { name: 'onOpen / onMessage / onEvent / onError', type: 'function', def: '—', desc: 'onMessage(data, event) 只收沒有名字的 message；onEvent(name, data, event) 收全部' },
]
const eventSourceReturns = [
  { name: 'status', type: "Ref<'connecting' | 'open' | 'reconnecting' | 'paused' | 'closed'>", def: '—', desc: '連線狀態' },
  { name: 'data / event / lastEventId', type: 'Ref<T | null> / Ref<string | null> / Ref<string>', def: '—', desc: '最後一筆資料、它的事件名稱與 id' },
  { name: 'error', type: 'Ref<Event | null>', def: '—', desc: '最後一次錯誤事件；連上後清空' },
  { name: 'retries / nextRetryAt', type: 'Ref<number> / Ref<number | null>', def: '—', desc: '這一輪重連次數、下一次重連時間（顯示倒數用）' },
  { name: 'pausedBy', type: "Ref<'offline' | 'hidden' | null>", def: '—', desc: '暫停原因' },
  { name: 'on(name, handler)', type: '() => void', def: '—', desc: '聽具名事件（連著時馬上掛上），回傳取消函式' },
  { name: 'open() / close() / reconnect()', type: '() => void', def: '—', desc: '連線、關閉（不再重連）、立刻重新連線' },
]
// ---- ChptErrorBoundary ----
const errorBoundarySample = `<ChptErrorBoundary :reset-keys="[line]" @error="(e, info) => reportError(e, info)">
  <OutputChart :line="line" />
</ChptErrorBoundary>

<!-- 自訂錯誤畫面 -->
<ChptErrorBoundary>
  <ThirdPartyWidget />
  <template #fallback="{ error, reset }">
    <p>小工具載入失敗：{{ error.message }}</p>
    <button @click="reset">重試</button>
  </template>
</ChptErrorBoundary>`
const errorBoundaryProps = [
  { name: 'resetKeys', type: 'unknown[]', def: '[]', desc: '其中任一個值改變時自動清除錯誤、重新建立子元件（例如換了查詢條件）' },
  { name: 'title / description', type: 'string', def: '「這個區塊發生錯誤」…', desc: '預設錯誤畫面的標題與說明' },
  { name: 'showDetails', type: 'boolean', def: 'false', desc: '顯示可展開的錯誤訊息（內部系統、開發時用）' },
  { name: 'propagate', type: 'boolean', def: 'false', desc: '錯誤繼續往上傳給外層邊界與 app.config.errorHandler' },
  { name: 'error', type: 'Events', def: '(error, info, instance)', desc: '攔到錯誤，送錯誤追蹤用；info 是來源，開發時是「render function」「mounted hook」這類文字，正式版是 Vue 的錯誤代碼網址' },
  { name: 'reset', type: 'Events', def: '—', desc: '重試或 resetKeys 改變而清除錯誤' },
  { name: 'default', type: 'Slots', def: '—', desc: '要保護的內容（沒有錯誤時不加任何外層 DOM）' },
  { name: 'fallback', type: 'Slots', def: '{ error, info, reset }', desc: '自訂錯誤畫面' },
]
const errorBoundaryExpose = [
  { name: 'reset', type: '() => void', def: '—', desc: '清除錯誤並重新建立子元件' },
  { name: 'error', type: 'Ref<unknown>', def: '—', desc: '目前的錯誤（沒有時 null）' },
]

// ---- useTitleBadge ----
const titleBadgeSample = `// App.vue / 版面元件
import { useTitleBadge } from '@/components/library'

const bell = useNotificationStore()
useTitleBadge(() => bell.unread, {
  favicon: true,                                         // 網站圖示畫紅點（{ showCount: true } 帶數字）
  attention: () => (bell.hasAlarm ? '⚠ 設備警報' : ''),   // 背景分頁時標題交替
})`
const titleBadgeApi = [
  { name: 'count', type: 'number | Ref | () => number', def: '—', desc: '未讀數；0 時不顯示' },
  { name: 'max', type: 'number', def: '99', desc: '超過時顯示「99+」' },
  { name: 'prefix', type: '(label, count) => string', def: '(label) ', desc: '標題前綴的寫法' },
  { name: 'favicon', type: 'boolean | { color, showCount }', def: 'false', desc: "網站圖示右上角畫紅點；color 預設 '#dc2626'，showCount 在點上顯示數字（大於 9 顯示 9+）" },
  { name: 'attention / attentionInterval', type: 'string | Ref | getter / number', def: "— / 1500", desc: '分頁在背景且有未讀時，標題和這段文字交替（ms）' },
  { name: 'baseTitle / title', type: 'Ref<string>', def: '—', desc: '不含前綴的標題；目前套用的標題' },
  { name: 'stop()', type: '() => void', def: '—', desc: '停止並還原標題與圖示（元件卸載時會自動呼叫）' },
  { name: 'badgeLabel(count, max)', type: '函式', def: '—', desc: '數字 → 顯示文字（0 → 空字串、120 → 99+）' },
]
</script>
