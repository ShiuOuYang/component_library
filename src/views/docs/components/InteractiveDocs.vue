<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">🖱️</span>
        <h1 class="text-4xl font-bold text-content-primary">互動元件</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        互動與回饋類元件：ChptTabs（頁籤）、ChptToast（全域提示）、ChptButton（按鈕）、
        ChptProgress（進度條）、ChptAlert（提示條）、ChptAvatar（頭像）、ChptTooltip（文字提示）。每個元件都附「Props / Events / Slots」與注意事項。
      </p>
    </div>

    <!-- ============ ChptTabs ============ -->
    <section id="chpt-tabs" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTabs 頁籤</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>同一視窗內切換多個內容區塊（非導向路由）；可帶 icon 與計數 badge。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTabs } from '@/components/library'</code>
      </p>

      <ChptTabs v-model="activeTab" :tabs="tabs" aria-label="生產概況" />

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">可關閉、可新增（多文件工作區）</h3>
      <p class="text-sm text-content-secondary mb-3">
        開啟的工單像瀏覽器分頁一樣：<code>closable</code> 顯示關閉鈕（也可以在頁籤上按 Delete），<code>addable</code> 顯示新增鈕。
        元件只發事件，由使用端增刪 <code>tabs</code>；分頁會增刪時請給每個頁籤穩定的 <code>key</code>。
        <code>keep-alive</code> 讓切換時保留已開過的分頁（例如輸入到一半的備註）。分頁多到放不下時可以水平捲動。
      </p>
      <div class="rounded-lg border border-stroke-light bg-surface-secondary p-3" data-demo="tabs-closable">
        <ChptTabs v-model="docTab" :tabs="docTabs" closable addable keep-alive aria-label="開啟中的工單" @close="closeDoc" @add="addDoc">
          <template #panel="{ tab }">
            <label class="flex flex-col gap-1 text-sm text-content-secondary">
              {{ tab.label }} 的備註（切換分頁後仍會保留）
              <textarea class="rounded-md border border-stroke-default bg-surface-primary p-2 text-content-primary" rows="2"></textarea>
            </label>
          </template>
        </ChptTabs>
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="tabsSample" />
      </div>

      <ApiTable of="ChptTabs" title="Props" :rows="tabsProps" />
      <ApiTable of="ChptTabs" title="Events" :rows="tabsEvents" />
      <ApiTable of="ChptTabs" title="Slots" :rows="tabsSlots" />

      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong>以 <code>v-model</code> 綁定目前 index；選項可設 <code>disabled</code> 禁止點擊，
        內容建議用 <code>#panel- 前綴插槽</code>（如 #panel-0）自訂；若只是導向不同路由，請改用 ChptTabNavigation。
        鍵盤照 WAI-ARIA tabs：← → 切換（略過停用的頁籤、頭尾循環）、Home / End；只有目前的頁籤在 Tab 鍵順序裡，按 Tab 直接進到面板。
      </p>
    </section>

    <!-- ============ ChptToast ============ -->
    <section id="chpt-toast" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptToast 全域提示</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>全域操作回饋（成功/失敗/警告/資訊）。<strong>容器需在 App 根層掛載一次</strong>，
          任一頁面即可用 <code>useToast()</code> 呼叫。
        </p>

        <div class="flex flex-wrap gap-3">
          <ChptButton color="success" size="sm" @click="toast.success('操作成功')">Success</ChptButton>
          <ChptButton color="info" size="sm" @click="toast.info('此為資訊提示')">Info</ChptButton>
          <ChptButton color="warning" size="sm" @click="toast.warning('請留意此警告')">Warning</ChptButton>
          <ChptButton color="danger" size="sm" @click="toast.error('操作失敗')">Error</ChptButton>
        </div>

        <p class="text-sm text-content-tertiary mt-4">掛載與使用：</p>
        <div class="mt-2">
          <ChptCodeBlock :code="toastSample" />
        </div>

        <ApiTable of="-" title="useToast 方法" :rows="toastMethods" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>ChptToast 為 Teleport 到 body 的全域容器；同一 App 只掛載一份，
          過多同時出現會自動堆疊於頂端。圖示依賴 Material Symbols 字型，請確認字型已載入。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptButton ============ -->
    <section id="chpt-button" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptButton 按鈕</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>任何可點擊的操作入口；支援語意色、實心/輪廓、尺寸、圓角、loading、badge 與前後置圖示。
        </p>
        <div class="flex flex-wrap items-center gap-3">
          <ChptButton color="primary" size="sm" @click="progress = Math.min(100, progress + 10)">主操作 +10%</ChptButton>
          <ChptButton size="sm" is-outline color="secondary">次要按鈕</ChptButton>
          <ChptButton size="sm" color="success" :loading="loading">載入中</ChptButton>
          <ChptButton size="sm" color="danger" disabled>禁用</ChptButton>
          <ChptButton size="sm" color="warning" icon="star" icon-position="left" label="含圖示" />
        </div>

        <div class="mt-4">
          <ChptCodeBlock :code="btnSample" />
        </div>

        <ApiTable of="ChptButton" title="Props" :rows="btnProps" />
        <ApiTable of="ChptButton" title="Events" :rows="btnEvents" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>同時帶 <code>loading</code> 會忽略點擊並顯示 spinner；角標 <code>badgeBgColor</code>
          接受語意鍵（primary/success/…）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSplitButton ============ -->
    <section id="chpt-split-button" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSplitButton 分割按鈕</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>一個最常用的主動作，加上幾個相關但較少用的動作。例如「儲存 ▾」（另存新檔、存成範本）、
          「匯出 Excel ▾」（CSV、PDF）。主動作一鍵完成，其他動作收在箭頭裡不佔版面。
          只有選單、沒有主動作時請用 <RouterLink to="/docs/components/overlay#chpt-dropdown" class="text-accent underline">ChptDropdown</RouterLink>。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSplitButton } from '@/components/library'</code>
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 flex flex-wrap items-center gap-4 min-h-[5rem]">
          <ChptSplitButton label="儲存" icon="save" :items="splitSaveItems" :loading="splitSaving" @click="onSplitSave" @select="onSplitSelect" />
          <ChptSplitButton label="匯出 Excel" icon="download" :items="splitExportItems" color="secondary" is-outline size="sm" @click="splitLast = '匯出 Excel'" @select="onSplitSelect" />
          <ChptSplitButton label="核准" :items="splitApproveItems" color="success" size="sm" menu-label="其他簽核動作" @click="splitLast = '核准'" @select="onSplitSelect" />
        </div>
        <p class="mt-2 text-sm text-content-secondary">最後執行：<span class="font-mono">{{ splitLast || '—' }}</span></p>

        <div class="mt-4">
          <ChptCodeBlock :code="splitSample" />
        </div>

        <ApiTable of="ChptSplitButton" title="Props" :rows="splitProps" />
        <ApiTable of="ChptSplitButton" title="Events" :rows="splitEvents" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>主動作與箭頭是兩顆獨立按鈕，Tab 會依序停在兩者上。箭頭是 menu button
          （<code>aria-haspopup="menu"</code> / <code>aria-expanded</code>），名稱預設「更多動作」，可用 <code>menuLabel</code> 改成更具體的說法。
          選單鍵盤操作與 ChptDropdown 相同：↓ / ↑ / Enter / Space 開啟、方向鍵移動、打字跳項、Esc 關閉並把焦點還給箭頭。
          <code>loading</code> 時兩顆都暫時不能按，避免重複送出。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptHoldButton ============ -->
    <section id="chpt-hold-button" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHoldButton 長按確認</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>危險或不可復原的操作（報廢、清除設備計數、解除安全鎖、強制結單），用「按住不放」代替「確定要…嗎？」對話框：
          戴手套、在觸控螢幕上比對話框好按，也不會因為誤觸就送出。需要輸入原因或顯示影響範圍時，還是用 <code>ChptPopconfirm</code> 或對話框。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>按住時由左往右填滿，放開就退回並送 <code>cancel(progress)</code>；填滿才送 <code>confirm</code></li>
          <li>滑鼠、觸控、筆都能按住；手指滑出、系統取消觸控、按鈕失去焦點時取消；觸控長按不會叫出系統選單</li>
          <li>鍵盤：按住空白鍵或 Enter（連發的按鍵不重算）；確認後要放開才能再按一次</li>
          <li>螢幕閱讀器沒辦法「按住」：輔助科技送出的點擊改成兩段式，第一次變成「再按一次確認」，5 秒內再按一次才送出</li>
          <li>按鈕說明是「按住 1.5 秒確認」；確認時報讀並在支援的裝置上短震動</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptHoldButton } from '@/components/library'</code>
        </p>
        <HoldButtonDemo />
        <ChptCodeBlock class="mt-6" :code="holdSample" />
        <ApiTable of="ChptHoldButton" title="Props / Events" :rows="holdProps" />
        <p class="text-sm text-content-secondary mt-4">透過 ref 可呼叫 <code>reset()</code> 回到初始狀態，並讀取 <code>state</code>（idle / holding / done / armed）與 <code>progress</code>（0–1）。
          <code>duration</code> 建議 1–3 秒：太短會誤觸，太長現場會不耐煩。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptTallyCounter ============ -->
    <section id="chpt-tally-counter" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTallyCounter 計數器</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>目檢、抽檢、點數：每看一個就按一下它屬於哪一類（良品、刮傷、凹痕…），隨時看得到合計與良率。
          取代紙本「正」字劃記，數完直接送出，不用再抄一次。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>大按鈕好按（戴手套、觸控螢幕）；數字鍵 1–9 依序對應分類（也可以自訂 <code>hotkey</code>），眼睛不用離開工件</li>
          <li>按錯了按「復原」或 Ctrl+Z / Backspace，按鈕上會寫退的是哪一類；<code>undoLimit</code> 限制可復原步數</li>
          <li><code>tone: 'good'</code> 的分類計入良率；<code>target</code> 顯示進度，第一次達到時送 <code>target</code> 事件並報讀</li>
          <li>歸零要再確認一次，<code>reset</code> 事件帶歸零前的次數（可以先存檔）；<code>sound</code> 時每按一下嗶一聲，不良是另一種聲音</li>
          <li><code>v-model</code> 是 <code>{ [key]: 次數 }</code>，存起來換頁回來可以接著數</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTallyCounter, tallySummary } from '@/components/library'</code>
        </p>
        <TallyCounterDemo />
        <ChptCodeBlock class="mt-6" :code="tallySample" />
        <ApiTable of="ChptTallyCounter" title="Props / Events" :rows="tallyProps" />
        <p class="text-sm text-content-secondary mt-4">透過 ref 可呼叫 <code>add(key)</code>、<code>undo()</code>、<code>reset()</code>（不經確認），並讀取 <code>counts</code> 與 <code>summary</code>
          （合計、良品、不良、良率）——例如接腳踏開關或光電感測器時由外部計數。<code>tallySummary(counts, categories)</code> 也可單獨使用。
          同一頁有多個計數器時只讓一個開 <code>hotkeys</code>。</p>
      </DocLazy>
    </section>

    <section id="chpt-reason-picker" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptReasonPicker 原因代碼選擇</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>停機原因、不良原因、報廢原因、延遲原因 —— 現場要「快、準、一致」：大按鈕點一下就好，
          存的是統一的代碼（之後才能做柏拉圖分析），不是每個人打的字都不一樣。依分類分頁籤，原因多時有搜尋（代碼、名稱、關鍵字），
          最近選過的排在「常用」；可複選、可開數字鍵 1 ~ 9 直接選。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptReasonPicker } from '@/components/library'</code>
        </p>
        <ReasonPickerDemo />
        <ChptCodeBlock class="mt-6" :code="reasonPickerSample" />
        <ApiTable of="ChptReasonPicker" title="Props" :rows="reasonPickerProps" />
        <ApiTable of="ChptReasonPicker" title="Events / 方法（ref）" :rows="reasonPickerEvents" />
        <ApiTable of="-" title="ReasonCode" :rows="reasonCodeRows" />
        <ApiTable of="-" title="工具函式" :rows="reasonHelperRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>代碼停用請設 <code>disabled</code> 而不是從清單拿掉，舊資料的代碼才查得到名稱。
          常用清單記在這台電腦（<code>storage-key</code>），不同用途（停機、不良）請用不同的 key；同一頁有多個開 <code>hotkeys</code> 的元件時，數字鍵會同時作用，只開一個。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptHelpRequest ============ -->
    <section id="chpt-help-request" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHelpRequest 呼叫支援</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>工站端的「呼叫」按鈕：設備怪怪的找維修、品質有疑問找品保、快缺料找物料、其他找班長。
          按下去之後變成呼叫卡，顯示已等多久；超過 <code>escalate-after</code> 的分鐘數變紅並送出 <code>escalate</code>（可多級，例如 5 分鐘通知主管、10 分鐘通知課長）。
          主管端回應時，後端把該筆的 <code>status</code> 改成 <code>'acknowledged'</code> 並帶上 <code>responder</code>，作業員就看到「誰正在前往」；
          到場處理完由作業員按「已處理完成」，事件帶回應時間與全程時間，可以直接存成紀錄。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptHelpRequest } from '@/components/library'</code>
        </p>
        <HelpRequestDemo />
        <ChptCodeBlock class="mt-6" :code="helpRequestSample" />
        <ApiTable of="ChptHelpRequest" title="Props" :rows="helpRequestProps" />
        <ApiTable of="ChptHelpRequest" title="Events / 方法（ref）" :rows="helpRequestEvents" />
        <ApiTable of="-" title="HelpCategory / HelpCall" :rows="helpRequestTypes" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>元件只管工站這一端的畫面與時間；呼叫要送到哪裡（看板、主管手機、廣播）、
          升級要通知誰，請在 <code>call</code> / <code>escalate</code> 事件裡打 API，並用 WebSocket 把主管端的回應更新回 <code>v-model</code>。
          同一類同時只會有一筆進行中的呼叫；掛上元件時已經超過門檻的呼叫不會補送 <code>escalate</code>（避免重新整理後重複通知）。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptLotSplit ============ -->
    <section id="chpt-lot-split" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLotSplit 拆批數量</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>一個棧板、一卷料、一張工單要拆成幾個子批：裝箱、部分移轉、分給不同產線。
          依包裝量拆（餘數放最後、放第一批或每批平均），或平均分成幾批；每批數量都可以手動改。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>合計對不上時顯示「還差」或「超過」，一鍵把差額補到（或扣掉）最後一批</li>
          <li>新增一批時帶入還沒分配的數量（有 <code>max-qty</code> 時不超過上限）</li>
          <li>子批號依 <code>id-pattern</code> 自動編（<code>{parent}-{nn}</code>、<code>{parent}{a}</code>…），刪掉中間一批會重新編號</li>
          <li>有小數的物料（kg、m）設 <code>decimals</code>，用整數計算，不會有 0.1 + 0.2 的誤差</li>
          <li><code>allow-partial</code>：只拆一部分，剩下留在母批</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLotSplit } from '@/components/library'</code>
        </p>
        <LotSplitDemo />
        <ChptCodeBlock class="mt-6" :code="lotSplitSample" />
        <ApiTable of="ChptLotSplit" title="Props" :rows="lotSplitProps" />
        <ApiTable of="ChptLotSplit" title="Events / 方法（ref）" :rows="lotSplitEvents" />
        <ApiTable of="-" title="計算工具" :rows="lotSplitHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>元件只負責數量與子批號；送出前請用 <code>check.ok</code>（或 <code>change</code> 事件的
          <code>ok</code>）擋住數量不對的情況，實際建立子批、列印標籤由後端處理。子批號是依順序算的暫時編號，正式批號若由後端產生，送出後以後端回傳為準。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptFloorLife ============ -->
    <section id="chpt-floor-life" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFloorLife 暴露時間管理</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>濕度敏感元件（MSL）料盤、錫膏、膠水、乾膜開封後只能在空氣中放一段時間，超過要烘烤或報廢。
          每盤 / 罐一張卡，取出開始計時、收回乾燥櫃暫停，累計到上限前提醒。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>顯示開封中或存放中、剩多久、累計暴露 / 上限，開封中的顯示「照現在放著何時到期」</li>
          <li>用掉 <code>warn-ratio</code>（預設 80%）變黃並送出 <code>warn</code>；到期變紅、警示音並送出 <code>expire</code>（掛上時已經過期的不補送）</li>
          <li>操作記成事件（<code>open</code> / <code>store</code> / <code>reset</code>，含時間與 <code>operator</code>），存到後端就是完整履歷</li>
          <li>到期的不能再取出（<code>block-expired</code>），烘烤歸零要按兩下確認；依急迫程度排序</li>
          <li><code>MSL_FLOOR_LIFE</code> 提供 J-STD-033 各等級的時數（MSL 3 = 168 小時）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFloorLife, MSL_FLOOR_LIFE } from '@/components/library'</code>
          —— 用「時間快轉」看快到期與到期的樣子。
        </p>
        <FloorLifeDemo />
        <ChptCodeBlock class="mt-6" :code="floorLifeSample" />
        <ApiTable of="ChptFloorLife" title="Props" :rows="floorLifeProps" />
        <ApiTable of="ChptFloorLife" title="Events / 方法（ref）" :rows="floorLifeEvents" />
        <ApiTable of="-" title="FloorLifeItem / 工具函式" :rows="floorLifeHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>時間用使用者電腦的時鐘，事件時間最好由後端蓋（或送出後以後端時間為準），
          避免平板時間不準。J-STD-033 的時數是 30°C / 60%RH 以下的條件，環境更濕熱時要縮短（直接改 <code>limit-hours</code>）；
          乾燥櫃濕度不夠低時暫停並不成立，請依廠內規範決定 <code>store</code> 是否真的暫停。MSL 6 每次使用前都要烘烤，所以永遠顯示到期。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptToolbar ============ -->
    <section id="chpt-tray-map" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTrayMap 穴位盤</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>托盤、治具、拼板、測試座這種「幾列 × 幾欄」的位置：測試分 BIN、拼板打叉（X-out）、外觀檢驗逐穴判定、治具哪幾穴壞了。
          整片晶圓的圓形分布圖不在這裡；一般的表格資料用 ChptTable。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>選畫筆（狀態）後點格子標記，同一個狀態再點一次清掉；Shift + 點擊把上一格到這一格的矩形一起標</li>
          <li>鍵盤：方向鍵移動、Enter / 空白鍵標記、數字鍵 1–9 直接選狀態、Delete 清掉、Home / End 到列頭尾</li>
          <li>位置代號 <code>A1</code>（<code>row-labels="number"</code> 時為 <code>R1C1</code>）；<code>missing</code> 為沒有穴位的位置</li>
          <li>ref 的 <code>markNext(value)</code> 依 <code>order</code>（逐列、逐欄、蛇行）放到下一個空位，給測試機或掃描用；最後一格放完送出 <code>full</code></li>
          <li>下方即時統計各狀態數量與空位；<code>show-next</code> 用虛線框標出下一個空位</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTrayMap } from '@/components/library'</code>
        </p>
        <TrayMapDemo />
        <ChptCodeBlock class="mt-6" :code="traySample" />
        <ApiTable of="ChptTrayMap" title="Props" :rows="trayProps" />
        <ApiTable of="ChptTrayMap" title="Events / 方法（ref）" :rows="trayEvents" />
        <ApiTable of="-" title="TrayStatus / 工具函式" :rows="trayHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>格子邊長預設 36px，欄數多時（例如 20 欄）在手機上會橫向捲動；
          需要一眼看完整盤時把 <code>cell-size</code> 調小（文字仍至少要看得清楚，建議不小於 24）。</p>
      </DocLazy>
    </section>

    <section id="chpt-toolbar" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptToolbar 響應式工具列</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>一排動作按鈕：表格上方的操作、看板頁首、編輯器工具列。寬度不夠時，放不下的按鈕自動收進最後的「更多」選單，
          手機上不會擠成好幾行或溢出。只有一個主動作加幾個次要動作時，用分割按鈕比較精簡。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptToolbar } from '@/components/library'</code>
        </p>

        <div class="flex flex-wrap items-center gap-3 mb-3">
          <span class="text-sm text-content-secondary">容器寬度</span>
          <ChptSegmented v-model="toolbarWidth" size="xs" aria-label="容器寬度" :options="[{ label: '100%', value: '100%' }, { label: '60%', value: '60%' }, { label: '35%', value: '35%' }]" />
        </div>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light space-y-4">
          <div class="rounded-md border border-stroke-light bg-surface-primary p-1 transition-[width] duration-300" :style="{ width: toolbarWidth }">
            <ChptToolbar :items="toolbarItems" label="工單操作" @action="(item) => (toolbarLast = item.label)" />
          </div>
          <div class="rounded-md border border-stroke-light bg-surface-primary p-1 transition-[width] duration-300" :style="{ width: toolbarWidth }">
            <ChptToolbar :items="toolbarEditorItems" label="文字格式" @action="(item) => (toolbarLast = item.label)" />
          </div>
          <p class="text-sm text-content-secondary">最後執行：<span class="font-mono">{{ toolbarLast || '—' }}</span></p>
        </div>

        <div class="mt-4">
          <ChptCodeBlock :code="toolbarSample" />
        </div>

        <ApiTable of="ChptToolbar" title="Props" :rows="toolbarProps" />
        <ApiTable of="-" title="ToolbarItem" :rows="toolbarItemRows" />
        <ApiTable of="ChptToolbar" title="Events" :rows="toolbarEvents" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>照 WAI-ARIA toolbar：整排只佔一個 Tab 停留點，← → 在按鈕間移動（略過停用、頭尾循環），Home / End 跳到頭尾，
          再次 Tab 進來時回到上次停留的按鈕。「更多」也在輪替裡，按 ↓ / Enter 開選單。只有圖示的按鈕以 <code>label</code> 當名稱並顯示提示。
          量寬度用的副本 <code>aria-hidden</code> + <code>inert</code>，不會被讀到或聚焦。工具列要放在有寬度的容器裡（會填滿容器寬度）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptBulkActionBar ============ -->
    <section id="chpt-bulk-action-bar" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptBulkActionBar 批次操作列</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>表格或清單勾選了資料後才出現的操作列：「已選 N 筆」、批次動作（匯出、指派、刪除…）、取消選取。
          動作用響應式工具列排，手機上放不下時自動收進「更多」。勾選前畫面保持乾淨，勾了之後動作就在手邊。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptBulkActionBar } from '@/components/library'</code>
        </p>

        <div class="flex flex-wrap items-center gap-3 mb-3">
          <span class="text-sm text-content-secondary">容器寬度</span>
          <ChptSegmented v-model="bulkWidth" size="xs" aria-label="批次操作示範容器寬度" :options="[{ label: '100%', value: '100%' }, { label: '60%', value: '60%' }, { label: '360px', value: '360px' }]" />
        </div>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="max-w-full transition-[width] duration-300" :style="{ width: bulkWidth }">
            <div class="max-h-96 overflow-auto rounded-md border border-stroke-light bg-surface-primary" v-scroll-region="'工單清單'">
              <ChptTable
                v-model:selected-keys="bulkKeys"
                :columns="bulkColumns"
                :data="bulkRows"
                :default-page-size="8"
                :selection-summary="false"
                pagination-label="批次操作示範分頁"
                pagination-position="bottom"
                aria-label="工單清單"
                selectable
              />
              <!-- sticky 要是捲動容器的直接子元素，外面再包一層就黏不住 -->
              <ChptBulkActionBar
                class="mx-2 mb-2"
                :count="bulkKeys.length"
                :total="bulkRows.length"
                :actions="bulkActions"
                strategy="sticky"
                @action="onBulkAction"
                @clear="bulkKeys = []"
                @select-all="bulkKeys = bulkRows.map((r) => r.id)"
              />
            </div>
          </div>
          <p class="mt-3 text-sm text-content-secondary">最後執行：<span class="font-mono">{{ bulkLast || '—' }}</span></p>
        </div>

        <div class="mt-4">
          <ChptCodeBlock :code="bulkSample" />
        </div>

        <ApiTable of="ChptBulkActionBar" title="Props" :rows="bulkProps" />
        <ApiTable of="ChptBulkActionBar" title="Events" :rows="bulkEvents" />
        <ApiTable of="-" title="Slots" :rows="bulkSlots" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>操作列是有名稱的群組（預設「批次操作」），動作照工具列的鍵盤操作（← → 移動、Home / End）。
          勾選數變動時禮貌報讀「已選 N 筆」，取消時報讀「已取消選取」；報讀區不跟著操作列消失，所以最後一句也讀得到。
          Esc 取消選取：輸入框裡打字、選單或對話框已處理掉的 Esc 不算。焦點在操作列上時列消失（例如按了 ×），
          焦點回到進來之前的位置（通常是表格的勾選框），不會掉到頁面最上方。搭配 ChptTable 時設 <code>:selection-summary="false"</code>，
          避免表格上方的摘要重複顯示與報讀；<code>select-all</code> 可以直接呼叫表格的 <code>selectAll()</code>，只勾符合搜尋、篩選的。
        </p>
      </DocLazy>
    </section>

    <!-- ============ useSelection ============ -->
    <section id="use-selection" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useSelection 範圍選取</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>自己畫的清單、卡片牆、看板要能多選時。點選、Ctrl（Mac ⌘）加選、Shift 範圍選取、全選與半選、停用的項目跳過、
          資料重新載入後只保留還存在的選取 —— 這段每個清單都要重寫一次，而且很容易寫錯。畫面自己畫，這裡只管「選了哪些」。ChptTable 已經內建，不用另外接。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useSelection } from '@/components/library'</code>
          —— 下面是檔案總管式（<code>clickBehavior: 'replace'</code>）：點一下只選這一筆，勾選框與 Ctrl 是加選，Shift 是範圍；鍵盤用 ↑ / ↓、Shift + ↑ / ↓、Space、Ctrl + A、Esc。
        </p>
        <SelectionDemo />
        <ChptCodeBlock class="mt-6" :code="selectionSample" />
        <ApiTable of="-" title="useSelection(items, options)" :rows="selectionOptions" />
        <ApiTable of="-" title="回傳值" :rows="selectionReturn" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>預設 <code>clickBehavior: 'toggle'</code>（勾選清單）：點一下切換，Shift 範圍會套用起點的狀態（起點是勾的就整段勾、取消的就整段取消；整段本來就都是那樣時，當成只點了這一項）。
          伺服器分頁要跨頁保留時加 <code>keepMissing</code>，<code>selectedKeys</code> 會包含不在本頁的鍵。畫面上記得用 <code>aria-selected</code>（listbox）或勾選框讓螢幕閱讀器知道選取狀態。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptSavedViews ============ -->
    <section id="chpt-saved-views" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSavedViews 已存檢視</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>同一張清單每天用固定幾組篩選（「SMT 異常工單」「本週待出貨」）。把目前的篩選 / 排序 / 欄位存成有名字的檢視，
          下次一鍵套用；改了條件會顯示「已修改」，可以儲存覆寫或還原。星號設為預設，進頁面時自動套用。
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4 space-y-4">
          <div class="flex flex-wrap items-center gap-3">
            <ChptSavedViews v-model="viewActive" v-model:views="viewList" :state="viewFilters" @apply="applyView" />
          </div>
          <div class="flex flex-wrap items-center gap-4 border-t border-stroke-light pt-4">
            <ChptSegmented v-model="viewFilters.line" :options="viewLineOptions" size="xs" aria-label="線別" />
            <ChptSwitch v-model="viewFilters.abnormal" label="只看異常" />
          </div>
          <ul class="divide-y divide-stroke-light rounded-md border border-stroke-light bg-surface-primary text-sm" data-saved-views-demo>
            <li v-for="o in viewOrders" :key="o.no" class="flex items-center justify-between px-3 py-2">
              <span class="font-mono text-content-primary">{{ o.no }}</span>
              <span class="text-content-secondary">{{ o.line }}</span>
              <ChptTag :label="o.abnormal ? '異常' : '正常'" :color="o.abnormal ? 'danger' : 'success'" size="xs" />
            </li>
            <li v-if="!viewOrders.length" class="px-3 py-4 text-center text-content-secondary">沒有符合的工單</li>
          </ul>
        </div>
        <ChptCodeBlock class="mt-6" :code="savedViewsSample" />
        <ApiTable of="ChptSavedViews" title="Props / Events" :rows="savedViewsProps" />
        <ApiTable of="-" title="SavedView 與 useSavedViews" :rows="savedViewsTypes" />
      </DocLazy>
    </section>

    <!-- ============ ChptExportMenu ============ -->
    <section id="chpt-export-menu" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptExportMenu 匯出選單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>清單 / 表格上方的「匯出」。選格式（Excel、CSV 或自訂，例如複製、列印）與範圍（目前頁、全部、已選取）。
          全部資料在後端時給 <code>fetchAll</code>：分批抓、顯示進度、可以取消。寫檔用 <code>exportXlsx</code> / <code>exportCsv</code>，也能單獨呼叫。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptExportMenu, exportXlsx, exportCsv } from '@/components/library'</code>
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-3">
            <p class="text-sm font-medium text-content-primary">工單清單 <span class="font-normal text-content-secondary">（共 {{ exportTotal.toLocaleString() }} 筆）</span></p>
            <ChptExportMenu
              :columns="exportColumns"
              :rows="exportPage"
              :selected="exportSelected"
              :fetch-all="exportFetchAll"
              :total="exportTotal"
              :formats="exportFormats"
              filename="工單清單"
              sheet-name="工單"
              @exported="onExported"
            />
          </div>
          <div v-scroll-region="'匯出示範：工單清單'" class="overflow-x-auto rounded-md border border-stroke-light bg-surface-primary">
            <table class="w-full min-w-[30rem] text-sm">
              <thead class="bg-surface-tertiary text-left text-xs text-content-secondary">
                <tr>
                  <th class="w-10 px-3 py-2 sr-only-parent"><span class="sr-only">選取</span></th>
                  <th v-for="c in exportColumns" :key="c.key" class="px-3 py-2 font-medium">{{ c.title }}</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-stroke-light">
                <tr v-for="r in exportPage" :key="r.no">
                  <td class="px-3 py-1.5"><input v-model="exportPicked" type="checkbox" :value="r.no" :aria-label="`選取 ${r.no}`" class="accent-[rgb(var(--t-accent-solid))]" /></td>
                  <td class="px-3 py-1.5 font-mono text-content-primary">{{ r.no }}</td>
                  <td class="px-3 py-1.5 text-content-secondary">{{ r.line }}</td>
                  <td class="px-3 py-1.5 tabular-nums text-content-secondary">{{ r.qty }}</td>
                  <td class="px-3 py-1.5 text-content-secondary">{{ exportStatusText[r.status] }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="mt-2 text-xs text-content-secondary">勾選幾列後打開「匯出」，範圍會預設為「已選取」。最後一次匯出：{{ exportLast || '（尚未匯出）' }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="exportSample" />
        <ApiTable of="ChptExportMenu" title="Props" :rows="exportProps" />
        <ApiTable of="ChptExportMenu" title="Events" :rows="exportEvents" />
        <ApiTable of="-" title="ExportColumn 與寫檔函式" :rows="exportFns" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>CSV 會加 UTF-8 BOM（Excel 開中文不亂碼），並在 <code>=</code>、<code>+</code>、<code>@</code> 開頭的文字前加 <code>'</code>，避免被試算表當成公式執行。
          Excel 寫檔套件（xlsx-js-style）在第一次匯出時才載入。匯出完成後面板關閉、焦點回到按鈕，並報讀「已匯出 N 筆」。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptKbd / useHotkey ============ -->
    <section id="chpt-kbd" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptKbd 快捷鍵 / useHotkey</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>常用動作加上鍵盤快捷鍵（存檔、搜尋、上下切換），並在按鈕提示、選單、說明面板裡顯示按鍵。
          <code>ChptKbd</code> 負責顯示，<code>useHotkey</code> 負責註冊；兩者與指令面板用同一套寫法：<code>mod</code> 在 Mac 是 ⌘、其他平台是 Ctrl。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptKbd, useHotkey, useHotkeyList } from '@/components/library'</code>
        </p>

        <h3 class="text-base font-semibold text-content-primary mb-2">顯示按鍵</h3>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light mb-6">
          <dl class="grid grid-cols-1 gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
            <div v-for="ex in kbdExamples" :key="ex.label" class="flex items-center justify-between gap-3">
              <dt class="text-content-secondary">{{ ex.label }}</dt>
              <dd><ChptKbd :hotkey="ex.hotkey" :platform="ex.platform" /></dd>
            </div>
            <div class="flex items-center justify-between gap-3">
              <dt class="text-content-secondary">插槽：單一按鍵</dt>
              <dd><ChptKbd size="md">Esc</ChptKbd></dd>
            </div>
          </dl>
        </div>

        <h3 class="text-base font-semibold text-content-primary mb-2">註冊快捷鍵</h3>
        <p class="text-sm text-content-secondary mb-2">
          點一下下面的區塊（或 Tab 進去）再試按鍵；這個示範用 <code>target</code> 限定在區塊裡，不會影響整頁。
        </p>
        <div class="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div
            ref="hkBox"
            tabindex="0"
            role="group"
            aria-label="快捷鍵示範：工單清單"
            aria-describedby="hk-status"
            class="rounded-lg border border-stroke-default bg-surface-secondary p-3 outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ul class="space-y-1 text-sm">
              <li
                v-for="(o, i) in hkOrders"
                :key="o.id"
                class="flex items-center gap-2 rounded px-2 py-1.5"
                :class="i === hkIndex ? 'bg-accent-subtle text-accent-on-subtle' : 'text-content-primary'"
              >
                <span class="font-mono text-xs">{{ o.id }}</span>
                <span class="flex-1" :class="o.done ? (i === hkIndex ? 'line-through' : 'line-through text-content-tertiary') : ''">{{ o.name }}</span>
                <ChptTag v-if="o.done" label="完成" color="success" size="xs" />
              </li>
            </ul>
            <p id="hk-status" class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ hkStatus }}</p>
          </div>
          <div v-show="hkHelp" class="rounded-lg border border-stroke-light p-3">
            <p class="mb-2 text-sm font-semibold text-content-primary">快捷鍵說明（useHotkeyList）</p>
            <ul class="space-y-1.5 text-sm">
              <li v-for="e in hkList" :key="e.id" class="flex items-center justify-between gap-3">
                <span class="text-content-secondary">{{ e.description }}</span>
                <span class="flex flex-wrap justify-end gap-1">
                  <template v-for="(k, i) in e.hotkeys" :key="k"><span v-if="i > 0" class="text-xs text-content-tertiary">或</span><ChptKbd :hotkey="k" /></template>
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div class="mt-4">
          <ChptCodeBlock :code="hotkeySample" />
        </div>

        <ApiTable of="ChptKbd" title="ChptKbd Props" :rows="kbdProps" />
        <ApiTable of="-" title="useHotkey(hotkey, handler, options?)" :rows="hotkeyOptionRows" />
        <ApiTable of="-" title="快捷鍵寫法與工具函式" :rows="hotkeySyntaxRows" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>⌘ ⇧ ⌥ ↵ ↑ 這類符號螢幕閱讀器念不出來，<code>ChptKbd</code> 會把符號設為 <code>aria-hidden</code>，
          另放一份「Command + Shift + P」給輔助科技。單鍵快捷鍵（/、j、?）在輸入框裡預設不觸發，避免打字被攔截；
          注音選字中（<code>isComposing</code>）一律不觸發。整頁的單鍵快捷鍵應提供關閉或改鍵的方式（WCAG 2.1.4）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptShortcutHelp ============ -->
    <section id="chpt-shortcut-help" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptShortcutHelp 快捷鍵說明</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>系統有快捷鍵時，讓使用者查得到。在 App 最外層放一個，按 <ChptKbd hotkey="?" /> 就列出目前畫面所有快捷鍵：
          有 <code>description</code> 的 useHotkey 會自動出現，依 <code>group</code> 分組，元件卸載時自動消失，不用另外維護一份清單。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptShortcutHelp } from '@/components/library'</code>
        </p>

        <div class="flex flex-wrap items-center gap-3 rounded-lg border border-stroke-light bg-surface-secondary p-4" data-shortcut-help-demo>
          <ChptButton size="sm" icon="keyboard" @click="shortcutOpen = true">顯示快捷鍵說明</ChptButton>
          <span class="text-sm text-content-secondary">或按 <ChptKbd hotkey="mod+/" />（這頁上面的示範已經用了 <ChptKbd hotkey="?" />，所以這裡換一組）</span>
          <ChptShortcutHelp v-model="shortcutOpen" hotkey="mod+/" :extra="shortcutExtra" :group-order="['一般', '表格']" />
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="shortcutHelpSample" />
        </div>

        <ApiTable of="ChptShortcutHelp" title="Props" :rows="shortcutHelpProps" />
        <ApiTable of="ChptShortcutHelp" title="Events" :rows="shortcutHelpEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>停用中的快捷鍵（<code>enabled</code> 為 false，例如對話框關著時）預設不列出；只在某個區塊有效的快捷鍵（<code>target</code>）也會列出，
          請在 group 寫清楚範圍（例如「工單清單」）。表格方向鍵這類不是用 useHotkey 註冊的按鍵，用 <code>extra</code> 補上。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptProgress ============ -->
    <section id="chpt-progress" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptProgress 進度條</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>顯示 0–100 的進度/完成度；可換語意色、粗細、百分比標籤。
        </p>
        <div class="space-y-4 max-w-2xl">
          <div>
            <ChptProgress v-model="progress" status="primary" />
            <ChptProgress v-model="progress2" status="success" :stroke-width="12" />
            <ChptProgress v-model="progress" status="danger" :show-label="false" />
          </div>
        </div>
        <div class="mt-4">
          <ChptCodeBlock :code="progressSample" />
        </div>
        <ApiTable of="ChptProgress" title="Props" :rows="progressProps" />
        <ApiTable of="ChptProgress" title="Events" :rows="progressEvents" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>modelValue 自動夾在 0–100；<code>trackColor</code> 傳的是 Tailwind class（預設 neutral-100）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptAlert ============ -->
    <section id="chpt-alert" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAlert 提示條</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>頁面內的區塊級訊息（成功/資訊/警告/錯誤）；可帶標題、可關閉、全寬。
        </p>
        <div class="space-y-3">
          <ChptAlert show type="success" title="完成" message="此區示範 Button / Progress / Alert 組合運用。" closable @close="onAlertClose" />
          <ChptAlert show type="info" title="提示" message="設計 token 色票讓各元件外觀一致。" />
          <ChptAlert show type="warning" title="注意" message="警示類訊息會以黃色呈現。" />
          <ChptAlert show type="danger" title="錯誤" message="錯誤訊息以紅色呈現。" />
        </div>
        <div class="mt-4">
          <ChptCodeBlock :code="alertSample" />
        </div>
        <ApiTable of="ChptAlert" title="Props" :rows="alertProps" />
        <ApiTable of="ChptAlert" title="Events" :rows="alertEvents" />
        <ApiTable of="ChptAlert" title="Slots" :rows="alertSlots" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong><code>show</code> 預設 true 控制顯示；內容可用 <code>#default</code> 自訂取代 <code>message</code>。
          info / success 以 role="status" 禮貌報讀，warning / danger 以 role="alert" 立即報讀。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptAvatar ============ -->
    <section id="chpt-avatar" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAvatar 頭像</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>使用者、負責人、簽核人。沒有照片時顯示姓名縮寫；照片載入失敗也會自動退回縮寫。
        </p>
        <div class="flex flex-wrap items-end gap-4">
          <ChptAvatar name="王小明" size="xs" />
          <ChptAvatar name="Amy Lin" size="sm" variant="primary" />
          <ChptAvatar name="陳建宏" variant="success" show-status />
          <ChptAvatar name="Kevin Wu" size="lg" shape="square" variant="warning" />
          <ChptAvatar src="/no-such-photo.jpg" name="李佩珊" size="xl" variant="info" />
        </div>
        <div class="mt-4">
          <ChptCodeBlock :code="avatarSample" />
        </div>
        <ApiTable of="ChptAvatar" title="Props" :rows="avatarProps" />
      </DocLazy>
    </section>

    <!-- ============ ChptAvatarGroup ============ -->
    <section id="chpt-avatar-group" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAvatarGroup 頭像群組</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>工單負責人、簽核人、線上成員這類「一群人」。頭像疊在一起省空間，超過 <code>max</code> 時最後一格變成「+N」，
          點開列出其餘的人；滑過頭像顯示姓名。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <span class="text-sm text-content-secondary">max</span>
          <ChptSegmented v-model="agMax" size="xs" aria-label="最多顯示" :options="[{ label: '3', value: 3 }, { label: '5', value: 5 }, { label: '不限', value: 0 }]" />
        </div>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <dl class="grid grid-cols-1 gap-4 text-sm sm:grid-cols-[8rem_minmax(0,1fr)] sm:items-center">
            <dt class="text-content-secondary">簽核人</dt>
            <dd><ChptAvatarGroup :items="agPeople" :max="agMax" label="簽核人" /></dd>
            <dt class="text-content-secondary">線上（sm / tight）</dt>
            <dd><ChptAvatarGroup :items="agPeople.slice(0, 6)" :max="agMax" label="線上成員" size="sm" spacing="tight" /></dd>
            <dt class="text-content-secondary">小組（square / none）</dt>
            <dd><ChptAvatarGroup :items="agPeople.slice(2, 6)" :max="agMax" label="小組" shape="square" spacing="none" /></dd>
          </dl>
        </div>
        <div class="mt-4">
          <ChptCodeBlock :code="avatarGroupSample" />
        </div>
        <ApiTable of="ChptAvatarGroup" title="Props" :rows="avatarGroupProps" />
        <ApiTable of="-" title="AvatarGroupItem" :rows="avatarGroupItemRows" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>外層 <code>role="group"</code> 以 <code>label</code> 命名，每個頭像以姓名命名（照片用 <code>alt</code>）。
          「+N」是按鈕，名稱「+4 還有 4 人」以畫面上的文字開頭；開啟的清單是非模態卡片，Esc 關閉並回到按鈕。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptTooltip ============ -->
    <section id="chpt-tooltip" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTooltip 文字提示</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>圖示按鈕的補充說明、截斷文字的完整內容。滑鼠停留或鍵盤聚焦都會出現；
          要放互動內容（按鈕、連結）請改用 ChptPopover。
        </p>
        <div class="flex flex-wrap items-center gap-4">
          <ChptTooltip content="重新整理資料（每 30 秒自動更新）">
            <ChptButton size="sm" is-outline aria-label="重新整理">
              <span class="material-symbols-outlined text-base" aria-hidden="true">refresh</span>
            </ChptButton>
          </ChptTooltip>
          <ChptTooltip content="下方顯示" placement="bottom" theme="light">
            <ChptButton size="sm" is-outline>bottom / light</ChptButton>
          </ChptTooltip>
          <ChptTooltip content="已停機 42 分鐘" placement="right" theme="error">
            <ChptButton size="sm" is-outline>right / error</ChptButton>
          </ChptTooltip>
        </div>
        <div class="mt-4">
          <ChptCodeBlock :code="tooltipSample" />
        </div>
        <ApiTable of="ChptTooltip" title="Props" :rows="tooltipProps" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>提示會以 aria-describedby 掛到觸發元素上（螢幕閱讀器聚焦按鈕時會唸出）；
          游標可以移到提示上不讓它消失、任何時候按 Esc 都能關閉（WCAG 1.4.13；在對話框裡先收提示，再按一次才關對話框）。層級為 z-tooltip，放在 Modal 裡也不會被蓋住。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptDowntimeLogger ============ -->
    <section id="chpt-downtime-logger" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDowntimeLogger 停機原因登錄</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>機台旁的觸控螢幕記錄停機。按「開始停機」開始計時、按「復機」結束；原因用<strong>大按鈕逐層選</strong>（大類 → 細項），
          停機中或復機後都可以選。可以<strong>補登</strong>過去的停機、修改時間與備註（檢查時間先後與重疊）。下方是本班的停機合計、各原因的比例與紀錄；
          原因設定 <code>oeeLoss</code> 後可用 <code>downtimeToOeeLosses</code> 直接換算成 OeeChart 的損失時間。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptDowntimeLogger.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSwitch v-model="dtReadonly" size="sm" label="唯讀（看板）" />
        </div>
        <ChptDowntimeLogger v-model="dtEvents" :reasons="dtReasons" :from="dtShiftStart" :readonly="dtReadonly" title="SMT-2 早班停機" :max-height="320" />
        <p class="mt-2 text-xs text-content-secondary">換算 OEE 損失（分）：{{ dtLosses }}</p>
        <ChptCodeBlock class="mt-6" :code="dtSample" />
        <ApiTable of="ChptDowntimeLogger" title="Props" :rows="dtProps" />
        <ApiTable of="-" title="DowntimeReason / DowntimeEvent" :rows="dtDataRows" />
        <ApiTable of="ChptDowntimeLogger" title="Events" :rows="dtEventsApi" />
        <ApiTable of="ChptDowntimeLogger" title="方法（ref）" :rows="dtMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>跨班的停機只算落在 <code>from</code> ~ <code>to</code> 之間的部分。沒給 <code>now</code> 時計時器每秒更新（只在停機中才計時）。
          同一時間只能有一筆進行中的停機；復機時還沒選原因，會直接開啟那一筆讓你補選。
        </p>
      </DocLazy>
    </section>

    <section id="chpt-kanban" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptKanban 看板</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>工單、異常單、改善提案這類有狀態流程的清單：每一欄是一個狀態，卡片拖到下一欄就是推進流程。手指直接滑是捲動，按住一下再拖是移動卡片；拖到邊緣會自己捲。
          卡片是一個陣列（v-model），每張卡片的 <code>column-field</code> 記錄它在哪一欄。欄的 <code>limit</code> 是在製上限，超過時標紅；
          <code>can-move</code> 自訂規則 —— 這個範例不能從「待處理」直接跳到「結案」，也不能跳過品檢。
          鍵盤：Tab 到卡片，<kbd class="rounded border border-stroke-default px-1 text-xs">空白鍵</kbd>拿起、方向鍵移動、再按空白鍵放下，Escape 取消。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptKanban } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptKanban
            v-model="issues"
            :columns="issueColumns"
            :can-move="issueCanMove"
            :is-locked="(c) => c.locked"
            :max-height="360"
            @move="onIssueMove"
            @card-click="(c) => (issueLog = `開啟 ${c.id}：${c.title}`)"
          >
            <template #card="{ card }">
              <div class="flex items-start justify-between gap-2">
                <span class="font-medium">{{ card.title }}</span>
                <ChptTag size="sm" :color="card.level === '高' ? 'danger' : card.level === '中' ? 'warning' : 'secondary'">{{ card.level }}</ChptTag>
              </div>
              <div class="mt-1.5 flex items-center justify-between text-xs text-content-tertiary">
                <span>{{ card.id }} · {{ card.machine }}</span>
                <span>{{ card.owner }}<template v-if="card.locked"> · 🔒</template></span>
              </div>
            </template>
          </ChptKanban>
          <p class="mt-2 text-xs text-content-tertiary" aria-live="polite">{{ issueLog || '拖曳卡片或點一張卡片' }}</p>
        </div>
        <div class="mt-6">
          <ChptCodeBlock :code="kanbanSample" />
        </div>
        <ApiTable of="ChptKanban" title="Props" :rows="kanbanProps" />
        <ApiTable of="ChptKanban" title="Events" :rows="kanbanEvents" />
        <ApiTable of="ChptKanban" title="Slots" :rows="kanbanSlots" />
      </DocLazy>
    </section>

    <!-- ============ ChptDefectAnnotator ============ -->
    <section id="chpt-defect-annotator" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDefectAnnotator 缺陷標註</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>目檢、IPQC、客訴分析時在產品照片或 PCB 圖上標出缺陷位置。點一下放編號標記，或切到「框」拖出範圍；
          標記可拖曳移動，選類型會套用到選取中的標記。座標存成 0–1 的比例，縮圖、全螢幕、列印都落在同一位置。手指滑過照片是捲動頁面，標記按住一下（或先點一下選取）再拖。
          鍵盤：在標註區按 <kbd class="rounded border border-stroke-default px-1 text-xs">Enter</kbd> 於中央新增，Tab 到標記後方向鍵微調（Shift 加大）、Delete 刪除。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptDefectAnnotator.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptDefectAnnotator
            v-model="defectMarks"
            :src="pcbImage"
            alt="PCB-A12 正面"
            :defect-types="defectTypes"
            :max-height="360"
          />
          <div class="mt-3 flex items-center gap-3">
            <ChptSwitch v-model="defectReadonly" label="唯讀檢視" />
          </div>
          <ChptDefectAnnotator
            v-if="defectReadonly"
            class="mt-3"
            :model-value="defectMarks"
            :src="pcbImage"
            alt="PCB-A12 正面（唯讀）"
            :defect-types="defectTypes"
            :max-height="200"
            :show-list="false"
            readonly
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="defectSample" />
        <ApiTable of="ChptDefectAnnotator" title="Props" :rows="defectProps" />
        <ApiTable of="ChptDefectAnnotator" title="Events" :rows="defectEvents" />
        <ApiTable of="ChptDefectAnnotator" title="方法（ref）" :rows="defectMethods" />
        <ApiTable of="-" title="DefectMark" :rows="defectMarkFields" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>標記的位置是相對於圖片的比例，所以要用同一張（或同比例的）圖片顯示，標記才會對得上。
          <code>defectTypes</code> 的顏色是任何 CSS 顏色，建議選在照片上分得出來的飽和色；圓點有白邊，在深色背景上也看得到。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptImageCompare ============ -->
    <section id="chpt-image-compare" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptImageCompare 影像比對</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>比對兩張同視野的影像 —— 標準樣品與待測品、修改前後、上次與這次的 AOI 影像。
          三種方式：<strong>滑桿</strong>（拖分隔線看左右）、<strong>並排</strong>、<strong>疊圖</strong>（調透明度；「差異」模式相同處變黑、不同處發亮，缺件、偏移一眼看出）。
          三種方式與並排的兩格<strong>共用同一個縮放與位置</strong>：放大看某個零件後切換方式，看到的仍是同一塊。
          雙擊放大 / 還原、Ctrl + 滾輪或兩指縮放、放大後拖曳平移（還沒放大時，手指上下滑是捲動頁面）；鍵盤 + / − / 0 縮放、方向鍵平移，分隔線可用方向鍵移動（Shift 一次 10%）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptImageCompare } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptImageCompare v-model:mode="compareMode" :before="pcbImage" :after="pcbAfterImage" before-label="標準樣品" after-label="待測 #0427" />
          <p class="mt-3 text-sm text-content-secondary">待測品的差異：右上 IC 偏移旋轉、下排第 4 顆電容缺件、中間 IC 左側錫橋 —— 切到「疊圖 → 差異」最明顯。</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="compareSample" />
        <ApiTable of="ChptImageCompare" title="Props" :rows="compareProps" />
        <ApiTable of="ChptImageCompare" title="Events" :rows="compareEvents" />
        <ApiTable of="ChptImageCompare" title="方法（ref）" :rows="compareMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>兩張影像要同視野、同解析度（相機固定、治具定位）；大小不同時 after 會拉伸到 before 的大小。
          跨網域的影像不影響顯示（只用 CSS 疊合，不讀像素）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptTimeScrubber ============ -->
    <section id="chpt-time-scrubber" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTimeScrubber 時間軸回放</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>把一段時間的資料「重播」—— 異常前後機台參數怎麼變、一個班的狀態怎麼演變。
          拖曳播放頭或點軌道跳到某個時間；按播放依倍速往前走（60× = 1 秒播 1 分鐘）。軌道上的菱形是事件（警報、換線），點了跳過去，
          也可以用「上一個 / 下一個事件」。拖兩端的把手只看一段，播放只在範圍內。手指在軌道上往上下滑是捲動頁面，往左右拖才是移動播放頭。
          傳入 <code>useChartSync()</code> 的結果，播放頭就是圖表的十字線、範圍就是圖表的 X 軸。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTimeScrubber } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptTimeScrubber
            v-model="replayAt"
            v-model:range="replayRange"
            v-model:playing="replayPlaying"
            :start="replayStart"
            :end="replayEnd"
            :events="replayEvents"
            :speeds="[60, 300, 900]"
            :speed="300"
            :sync="replaySync"
            @event-click="(e) => toast.info(e.label)"
          />
          <p class="mt-3 text-sm text-content-secondary">{{ replayReadout }}</p>
          <div v-for="c in replayCharts" :key="c.key" class="mt-2" style="height: 170px">
            <DualAxisComboChart
              v-bind="replaySync.bind()"
              auto-resize
              :layers="c.layers"
              x-scale-type="time"
              :x-axis-format="replayHHmm"
              :y-left-axis-label="c.label"
              :y-left-domain="c.domain"
              :margin="{ top: 12, right: 16, bottom: 32, left: 64 }"
              :animation-duration="0"
            />
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="replaySample" />
        <ApiTable of="ChptTimeScrubber" title="Props" :rows="replayProps" />
        <ApiTable of="-" title="TimelineEvent（events 的每一筆）" :rows="replayEventRows" />
        <ApiTable of="ChptTimeScrubber" title="Events" :rows="replayEmits" />
        <ApiTable of="ChptTimeScrubber" title="方法（ref）" :rows="replayMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptShiftRoster ============ -->
    <section id="chpt-shift-roster" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptShiftRoster 排班表</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>產線、品保、設備課的輪班表。<strong>填入</strong>：選好班別後點格子，按住拖曳填一整段、Shift + 點填到上一次點的位置；
          <strong>交換</strong>：把一格拖到同一天另一個人身上互換。用手指時先按住一下再拖，直接滑是捲動；交換也可以先點一格、再點要換的人。下方是每天每班排了幾人 / 需要幾人（不足紅字 ▲）；
          兩班之間休息不足（例如中班接隔天早班只隔 8 小時）、連續上班太多天會標 ⚠ 提醒（不阻止）。
          鍵盤：方向鍵移動、按班別快捷鍵（D / E / N / O）直接填入、Delete 清除；交換模式空白鍵拿起、上下移動、空白鍵放下。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptShiftRoster.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptShiftRoster
            v-model="roster"
            :people="rosterPeople"
            :shifts="rosterShifts"
            start="2026-11-23"
            :days="7"
            :requirements="rosterRequirement"
            label="SMT 一線 11/23 週排班"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="rosterSample" />
        <ApiTable of="ChptShiftRoster" title="Props" :rows="rosterProps" />
        <ApiTable of="-" title="RosterShift / RosterPerson" :rows="rosterDataRows" />
        <ApiTable of="ChptShiftRoster" title="Events" :rows="rosterEvents" />
        <ApiTable of="ChptShiftRoster" title="方法（ref）" :rows="rosterMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>休息時間用班別的 <code>start</code> / <code>end</code> 計算（下班時間 ≤ 上班時間表示跨夜，例如夜班 22:00 – 06:00）；
          沒給時間的班別不檢查。規則只提醒不阻止 —— 調班、支援常有例外，由排班的人決定。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptShiftHandover ============ -->
    <section id="chpt-shift-handover" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptShiftHandover 交接班紀錄</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>產線、設備課、品保的交接班。交班人登錄交接事項（安全、品質、設備、物料、其他，可標「重要」）並寫交班說明，接班人簽收。
          <strong>沒結案的事項會自動帶入之後的每一班</strong>，標出已經跨了幾班（越久越紅），直到某一班結案並寫下處理結果。
          每一班分成「上一班帶入」「本班新增」「本班結案」三區；簽收後那一班就鎖定，可以用 ← → 翻看之前的班次。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptShiftHandover.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-3">
            <ChptButton size="xs" color="secondary" is-outline icon="skip_next" @click="hoNewShift">開始下一班（示範）</ChptButton>
            <span class="text-xs text-content-secondary" aria-live="polite">{{ hoLog }}</span>
          </div>
          <ChptShiftHandover
            v-model="hoItems"
            v-model:shifts="hoShifts"
            user="王小明"
            title="SMT 二課 交接班"
            @acknowledge="(s) => (hoLog = `${s.label} 已由 ${s.ackBy} 簽收`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="hoSample" />
        <ApiTable of="ChptShiftHandover" title="Props" :rows="hoProps" />
        <ApiTable of="-" title="HandoverItem / HandoverShift 與計算函式" :rows="hoDataRows" />
        <ApiTable of="ChptShiftHandover" title="Events" :rows="hoEvents" />
        <ApiTable of="ChptShiftHandover" title="方法（ref）" :rows="hoMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptScheduler ============ -->
    <section id="chpt-scheduler" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptScheduler 週 / 日行事曆</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>設備預約、會議室、保養排程。週檢視看 7 天、日檢視可依<strong>資源</strong>（機台、會議室、人）分欄；時間重疊的事件自動並排。
          空白處拖曳建立（送出 <code>create</code>，由你決定要不要新增、要不要先開表單）、拖曳事件移動（可換天 / 換資源）、拉下緣調整長度，都會吸附到 15 分鐘；用手指時先按住一下再拖，直接滑是捲動，空白處點一下就建立。
          同一資源時間重疊標 ⚠。點週檢視的日期可跳到那天的日檢視。紅線是現在時間。
          鍵盤：Tab 到事件後方向鍵上下移動、左右換天 / 換資源、Shift + 上下調整長度、Delete 刪除；Tab 到時間格會出現一格虛線框，方向鍵選時段、Enter 新增。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptScheduler } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-3 text-sm text-content-secondary">
            <ChptSwitch v-model="schedByResource" label="日檢視依機台分欄" />
          </div>
          <ChptScheduler
            v-model:events="schedEvents"
            v-model:view="schedView"
            :resources="schedByResource ? schedResources : []"
            :day-start="6"
            :day-end="22"
            :height="460"
            @create="schedCreate"
            @change="({ event, kind }) => (schedLog = `${event.title} ${kind === 'move' ? '移到' : '改為'} ${schedTime(event.start)} – ${schedTime(event.end)}`)"
            @delete="(e) => ((schedEvents = schedEvents.filter((x) => x.id !== e.id)), (schedLog = `刪除 ${e.title}`))"
            @select="(e) => (schedLog = `選取 ${e.title}`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ schedLog || '（建立、移動、調整時顯示）' }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="schedSample" />
        <ApiTable of="ChptScheduler" title="Props" :rows="schedProps" />
        <ApiTable of="-" title="SchedEvent / SchedResource" :rows="schedDataRows" />
        <ApiTable of="ChptScheduler" title="Events" :rows="schedEmits" />
        <ApiTable of="ChptScheduler" title="方法（ref）" :rows="schedMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>時間一律用瀏覽器的本地時區；<code>start</code> / <code>end</code> 可以是毫秒、ISO 字串或 Date，元件改過的事件會回傳毫秒。
          跨午夜的事件會在兩天各畫一段。衝突只標示不阻止 —— 要不要允許重疊由使用端在 <code>change</code> 裡決定（可以把 <code>v-model:events</code> 改回原值）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSortableList ============ -->
    <section id="chpt-sortable-list" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSortableList 拖曳排序清單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>製程步驟順序、點檢項目、選單設定、工單排程。拖曳左側把手排序（觸控也可以）；<code>max-depth</code> 大於 1 時可以巢狀 ——
          拖曳時往右移成為上一項的子項、往左移回上一層；有子項的可以收合。<code>locked</code> 的項目固定不動。
          鍵盤：Tab 到把手後按空白鍵拿起、上下方向鍵移動、左右方向鍵調整層級、空白鍵放下、Esc 取消。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSortableList } from '@/components/library'</code>
        </p>
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <h3 class="text-sm font-semibold text-content-secondary mb-2">製程路線（兩層）</h3>
            <ChptSortableList v-model="sortRoute" :max-depth="2" label="製程路線" @change="sortOnChange" />
            <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ sortLog || '（拖曳或用鍵盤調整）' }}</p>
            <p class="mt-1 text-xs text-content-tertiary">順序：{{ sortOrder }}</p>
          </div>
          <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
            <h3 class="text-sm font-semibold text-content-secondary mb-2">工單排程（兩個清單互相拖曳，<code>group="orders"</code>）</h3>
            <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <p class="mb-1 text-xs text-content-secondary">待排（{{ sortBacklog.length }}）</p>
                <ChptSortableList v-model="sortBacklog" group="orders" label="待排工單" :handle="false" />
              </div>
              <div>
                <p class="mb-1 text-xs text-content-secondary">今日 SMT 一線（{{ sortToday.length }}）</p>
                <ChptSortableList v-model="sortToday" group="orders" label="今日排程" :handle="false" empty-text="拖工單到這裡排入" @add="(c) => (sortLog2 = `排入 ${c.item.label}`)" />
              </div>
            </div>
            <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ sortLog2 || '（整列都可以拖）' }}</p>
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="sortSample" />
        <ApiTable of="ChptSortableList" title="Props" :rows="sortProps" />
        <ApiTable of="-" title="SortItem（modelValue 的每一項）" :rows="sortItemRows" />
        <ApiTable of="ChptSortableList" title="Events" :rows="sortEvents" />
        <ApiTable of="ChptSortableList" title="Slots" :rows="sortSlots" />
        <ApiTable of="ChptSortableList" title="方法（ref）" :rows="sortMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>用手指時，把手放上去就能拖；<code>:handle="false"</code> 整列都能拖的，直接滑是捲動頁面，按住一下再拖才是排序。拖到邊緣會自己捲；按 Esc 可以取消正在進行的拖曳。
          <code>can-drop</code> 可以加規則，例如「檢驗站底下不能再放子步驟」。鍵盤移動時先在畫面上預覽，放下才送出 <code>update:modelValue</code>。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptCommentThread ============ -->
    <section id="chpt-comment-thread" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCommentThread 留言串</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>異常處理紀錄、審查意見、工單討論。留言與回覆（兩層）、用 <code>@</code> 提及同事（ChptMentionInput）、編輯、刪除（兩步確認，有回覆的留言改成「已刪除」佔位）；
          最上層的留言可以標記為已解決（整串收起來），也可以重新開啟；有已解決的留言時可篩選「未解決」。時間顯示「3 分鐘前」並每分鐘更新，滑過看完整時間。
          只能改自己的留言；<code>moderator</code> 可以改所有人的。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCommentThread } from '@/components/library'</code>
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-3 text-sm text-content-secondary">
          <ChptSegmented v-model="cmtUserId" :options="cmtUserOptions" aria-label="目前登入" size="xs" />
          <ChptSwitch v-model="cmtModerator" label="管理者（可改所有人的留言）" />
        </div>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptCommentThread
            v-model="cmtItems"
            :current-user="cmtUser"
            :triggers="cmtTriggers"
            :moderator="cmtModerator"
            title="異常 #A-1125-03 爐溫偏高 討論"
            @create="({ mentions }) => (cmtLog = mentions.length ? `通知：${mentions.map((m) => m.label).join('、')}` : '已送出')"
            @resolve="({ resolved }) => (cmtLog = resolved ? '已結案' : '重新開啟')"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ cmtLog || '（留言時 @ 到的人會收到通知）' }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="cmtSample" />
        <ApiTable of="ChptCommentThread" title="Props" :rows="cmtProps" />
        <ApiTable of="-" title="CommentItem（modelValue 的每一則）" :rows="cmtItemRows" />
        <ApiTable of="ChptCommentThread" title="Events" :rows="cmtEvents" />
        <ApiTable of="ChptCommentThread" title="方法（ref）" :rows="cmtMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>元件只負責畫面與操作，存檔、權限檢查、通知請在 <code>create</code> / <code>edit</code> / <code>remove</code> / <code>resolve</code> 事件裡呼叫 API；
          <code>create</code> 與 <code>edit</code> 事件會給提及清單，方便通知被 @ 的人（編輯時只給新增的提及）。
          留言內容是提及標記字串，要在別處顯示時用 <code>parseMentions</code> 拆開。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptFishbone ============ -->
    <section id="chpt-fishbone" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFishbone 魚骨圖（特性要因圖）</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>品質異常分析、8D 報告的 D4 根本原因。右邊魚頭是問題，大骨是分類（預設 5M1E：人員、機器、材料、方法、環境、量測），原因接在大骨上，最多 3 層。
          原因可以標記<strong>主要原因</strong>、<strong>已驗證</strong>、<strong>已排除</strong>。<code>editable</code> 時直接在圖上操作：點大骨旁的 + 新增原因、雙擊或 Enter 編輯、
          選取後用上方工具列標記或刪除；鍵盤 Insert 新增次要原因、Delete 刪除、P / V / X 標記。<code>v-model</code> 是結構化資料，可以存檔或輸出文字大綱。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFishbone, fishboneOutline } from '@/components/library'</code>
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSwitch v-model="fishEditable" size="sm" label="編輯模式" />
          <ChptButton size="sm" variant="secondary" icon="content_copy" @click="fishShowOutline = !fishShowOutline">{{ fishShowOutline ? '隱藏' : '顯示' }}文字大綱</ChptButton>
        </div>
        <ChptFishbone v-model="fishData" :editable="fishEditable" label="SMT 二線錫橋不良的魚骨圖" @select="(id) => (fishSelected = id)" />
        <pre v-if="fishShowOutline" class="mt-3 max-h-64 overflow-auto rounded-md border border-stroke-light bg-surface-secondary p-3 text-xs text-content-primary">{{ fishOutline }}</pre>
        <ChptCodeBlock class="mt-6" :code="fishSample" />
        <ApiTable of="ChptFishbone" title="Props" :rows="fishProps" />
        <ApiTable of="-" title="FishboneData / FishCause" :rows="fishDataRows" />
        <ApiTable of="ChptFishbone" title="Events" :rows="fishEvents" />
        <ApiTable of="ChptFishbone" title="方法（ref）" :rows="fishMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>沒給 <code>v-model</code> 時以 5M1E 空白分類開始；分類可以自己定（例如 4M、6M 或依製程站別），分類名稱可以在圖上改。
          原因很多時圖會變寬，外框可以左右捲動；用 <code>max-height</code> 限制高度。主要原因與已排除互斥。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptFmeaTable ============ -->
    <section id="chpt-fmea-table" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFmeaTable FMEA 分析表</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>製程 FMEA（PFMEA）與設計 FMEA（DFMEA）。每列一個失效模式，評<strong>嚴重度 S、發生度 O、偵測度 D</strong>（1–10），
          自動算出 <strong>RPN</strong>（S × O × D）與 AIAG-VDA 的<strong>處置優先等級 AP</strong>（H / M / L）。RPN 會讓不同組合乘出一樣的數字，
          AP 先看嚴重度、再看發生度、最後看偵測度，嚴重度高的失效不會被低分掩蓋，兩者都顯示。
          展開一列可以編輯影響、原因、管制、特殊特性（CC / SC）、改善對策（負責人、期限、完成），以及對策完成後的<strong>重新評分</strong>。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptFmeaTable.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。計算函式 <code class="bg-surface-tertiary px-1 py-0.5 rounded">fmeaSummary</code> 仍在組件庫，可由 <code class="bg-surface-tertiary px-1 py-0.5 rounded">@/components/library</code> 匯入。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSwitch v-model="fmeaEditable" size="sm" label="編輯模式" />
        </div>
        <ChptFmeaTable v-model="fmeaRows" :editable="fmeaEditable" title="SMT 二線 PFMEA" :threshold="100" today="2026-11-27" filename="smt-line2-pfmea" />
        <ChptCodeBlock class="mt-6" :code="fmeaSample" />
        <ApiTable of="ChptFmeaTable" title="Props" :rows="fmeaProps" />
        <ApiTable of="-" title="FmeaRow / FmeaAction" :rows="fmeaDataRows" />
        <ApiTable of="ChptFmeaTable" title="Events" :rows="fmeaEvents" />
        <ApiTable of="ChptFmeaTable" title="方法（ref）" :rows="fmeaMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>AP 依 AIAG-VDA FMEA 手冊（2019）的查表；嚴重度 1 一律為 L。RPN 門檻（<code>threshold</code>）只用來標紅，
          不影響 AP；只想看 AP 時設成 <code>Infinity</code>。對策期限當天不算逾期，用的是當地日期。匯出 CSV 匯出的是目前篩選與排序後的列。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptControlPlan ============ -->
    <section id="chpt-control-plan" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptControlPlan 控制計畫</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>IATF 16949 / APQP 的控制計畫。每個工序列出要管的產品與製程特性，以及規格、量測方法、樣本數、頻率、管制方法、
          不合格時的反應計畫；同一工序合併顯示，表格內直接編輯，可以新增工序、新增特性、上下移動。
          特殊特性（CC / SC）沒有反應計畫、沒有量測方法或頻率都會標紅並列出來。
          給了 <code>fmea</code> 時（這裡接的是上一節的 FMEA），列出<strong>高風險卻還沒有管制列</strong>的失效模式，按「帶入管制列」直接加進來。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptControlPlan.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSwitch v-model="cpReadonly" size="sm" label="唯讀" />
        </div>
        <ChptControlPlan v-model="cpRows" :fmea="fmeaRows" :rpn-threshold="100" phase="production" part-no="PCBA-220A 主機板" :readonly="cpReadonly" />
        <ChptCodeBlock class="mt-6" :code="cpSample" />
        <ApiTable of="ChptControlPlan" title="Props" :rows="cpProps" />
        <ApiTable of="-" title="ControlPlanRow 與計算函式" :rows="cpDataRows" />
        <ApiTable of="ChptControlPlan" title="Events" :rows="cpEvents" />
        <ApiTable of="ChptControlPlan" title="方法（ref）" :rows="cpMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptLabelDesigner ============ -->
    <section id="chpt-label-designer" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLabelDesigner 標籤設計器</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>產品標籤、外箱 / 棧板標籤、物料標籤。以 mm 為單位設計：文字、Code 128 / Code 39 條碼、QR code、線條、方框、圖片；
          拖曳移動與改大小，會貼齊格線、其他元素與標籤中線（洋紅色參考線）；手指點一下選取之後直接拖，還沒選取的按住一下再拖。內容寫成 <code v-pre>{{lotNo}}</code> 這種欄位，預覽、列印、匯出時代入資料。
          <code>v-model</code> 是版面 JSON（存到資料庫、之後再編輯），另可下載 PNG（依標籤機 DPI）、列印（一筆資料一張）、輸出 ZPL 給 Zebra 標籤機。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptLabelDesigner.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="labelRecordIdx" :options="labelRecordOptions" aria-label="資料" size="xs" />
          <ChptButton size="sm" variant="secondary" icon="print" @click="labelRef?.print(labelRecords)">列印 3 筆</ChptButton>
          <ChptButton size="sm" variant="secondary" icon="code" @click="labelShowZpl = !labelShowZpl">{{ labelShowZpl ? '隱藏' : '顯示' }} ZPL</ChptButton>
        </div>
        <ChptLabelDesigner
          ref="labelRef"
          v-model="labelDoc"
          v-model:preview="labelPreview"
          :data="labelRecords[labelRecordIdx]"
          :fields="labelFields"
          :field-labels="labelFieldLabels"
          export-name="carton-label"
          label="外箱標籤"
        />
        <pre v-if="labelShowZpl" class="mt-3 max-h-64 overflow-auto rounded-md border border-stroke-light bg-surface-secondary p-3 text-xs text-content-primary" data-zpl>{{ labelZpl }}</pre>
        <ChptCodeBlock class="mt-6" :code="labelSample" />
        <ApiTable of="ChptLabelDesigner" title="Props" :rows="labelProps" />
        <ApiTable of="-" title="LabelDoc / LabelElement" :rows="labelDataRows" />
        <ApiTable of="ChptLabelDesigner" title="Events" :rows="labelEvents" />
        <ApiTable of="ChptLabelDesigner" title="方法（ref）" :rows="labelMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>條碼的寬度由元素寬度決定，左右請自行留白（靜區至少 10 倍模組寬，約 2～3 mm）才好掃。
          ZPL 的文字使用印表機內建字型 0（中文需要印表機有安裝對應字型），圖片不輸出；需要和畫面完全一樣時用 PNG 或列印。
          列印時頁面大小等於標籤大小，請在列印對話框把邊界設為「無」。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSkillMatrix ============ -->
    <section id="chpt-skill-matrix" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSkillMatrix 技能矩陣</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>作業員 × 工站 / 技能的多能工管理。等級 0–4 用圓餅圖示（ILUO：未訓練 → 可教導他人），可獨立作業以上且證照未過期算合格。
          最下列是每個技能的合格人數，低於需求（<code>required</code>）標紅；最右欄是每人合格的技能數。證照快到期（橘色圈）與已過期（紅色虛線圈）一眼看出。
          排班（ChptShiftRoster）時可以用它確認每班的人會不會做。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptSkillMatrix.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptSkillMatrix
            v-model:matrix="smMatrix"
            :persons="smPersons"
            :skills="smSkills"
            title="SMT 二線技能矩陣"
            :max-height="460"
            @change="({ person, skill, to }) => (smLog = `${person.name} 的 ${skill.name} 改為 ${to} 級`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ smLog || '（調整等級時顯示）' }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="smSample" />
        <ApiTable of="ChptSkillMatrix" title="Props" :rows="smProps" />
        <ApiTable of="ChptSkillMatrix" title="Events" :rows="smEvents" />
        <ApiTable of="ChptSkillMatrix" title="方法（ref）" :rows="smMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptValueStreamMap ============ -->
    <section id="chpt-value-stream-map" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptValueStreamMap 價值流圖</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>精實生產分析一條產品族從供應商到客戶的物流與時間。工站方塊列出週期時間 C/T、換線時間 C/O、稼動率、不良率與人數；
          工站之間是<strong>庫存三角</strong>（數量與天數）與物流方式（推式、拉式超市、先進先出）。底部<strong>時間梯</strong>：庫存天數在上、週期時間在下，
          合計<strong>前置時間、加值時間與流程效率</strong>。由客戶的每日需求與可用時間算出<strong>節拍時間</strong>，週期時間超過節拍的工站標紅並顯示負荷，最慢的工站標為瓶頸。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptValueStreamMap.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3 text-sm text-content-secondary">
          <span>每日需求</span>
          <ChptSegmented v-model="vsmDemand" size="sm" :options="[{ label: '400 件', value: 400 }, { label: '600 件', value: 600 }, { label: '800 件', value: 800 }]" />
          <span v-if="vsmSelected">已選取：{{ vsmProcesses.find((p) => p.id === vsmSelected)?.name }}</span>
        </div>
        <ChptValueStreamMap
          v-model:selected="vsmSelected"
          title="主機板組裝線（現況）"
          supplier="PCB 供應商"
          control="MRP / 生管"
          :customer="{ name: '組裝廠', demand: vsmDemand, availableTime: 27000 }"
          :processes="vsmProcesses"
          :finished-goods="{ qty: 1800 }"
        />
        <ChptCodeBlock class="mt-6" :code="vsmSample" />
        <ApiTable of="ChptValueStreamMap" title="Props" :rows="vsmProps" />
        <ApiTable of="-" title="VsmProcess / VsmCustomer / VsmInventory" :rows="vsmDataRows" />
        <ApiTable of="ChptValueStreamMap" title="Events" :rows="vsmEvents" />
        <ApiTable of="ChptValueStreamMap" title="方法（ref）" :rows="vsmMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>前置時間與加值時間換算成同一單位時，「一天」用客戶的每日可用時間（預設 27000 秒 = 7.5 小時），不是 24 小時。
          庫存有給 <code>days</code> 時直接用，否則用數量 ÷ 每日需求。畫面比外框寬時可以左右捲動（Tab 進入後用方向鍵）。
        </p>
      </DocLazy>
    </section>
  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { lazyDemo } from './docLazy.js'
import HoldButtonDemo from './_HoldButtonDemo.vue'
import TallyCounterDemo from './_TallyCounterDemo.vue'
import ReasonPickerDemo from './_ReasonPickerDemo.vue'
import HelpRequestDemo from './_HelpRequestDemo.vue'
import FloorLifeDemo from './_FloorLifeDemo.vue'
import TrayMapDemo from './_TrayMapDemo.vue'
import LotSplitDemo from './_LotSplitDemo.vue'
import { computed, ref, useTemplateRef } from 'vue'
import { vScrollRegion } from '@/components/library/shared/scrollRegion'
import { ChptTabs, useToast, ChptButton, ChptSplitButton, ChptToolbar, ChptBulkActionBar, ChptTable, ChptAvatarGroup, ChptKbd, useHotkey, useHotkeyList, ChptProgress, ChptAlert, ChptAvatar, ChptTooltip, ChptCodeBlock, ChptTag, useChartSync, ChptSwitch, fishboneOutline, ChptSegmented } from '@/components/library'
import { downtimeToOeeLosses, labelToZpl } from '@/examples'
import ApiTable from './_ApiTable.vue'
import { ChptSavedViews, useSavedViews } from '@/components/library'

const helpRequestSample = `<ChptHelpRequest
  v-model="calls"
  :categories="[
    { value: 'maint', label: '維修', icon: 'build', tone: 'danger' },
    { value: 'quality', label: '品質', icon: 'fact_check', tone: 'warning' },
    { value: 'material', label: '物料', icon: 'inventory_2', tone: 'info' },
  ]"
  station="A-03"
  :escalate-after="[5, 10]"
  @call="(c) => api.post('/andon/calls', c)"
  @escalate="(c, level) => api.post(\`/andon/calls/\${c.id}/escalate\`, { level })"
  @resolve="(c) => api.post(\`/andon/calls/\${c.id}/close\`, c)"
/>

// 主管端回應（WebSocket 推送）
ws.on('andon:ack', ({ id, responder }) => {
  calls.value = calls.value.map((c) => (c.id === id ? { ...c, status: 'acknowledged', acknowledgedAt: Date.now(), responder } : c))
})`
const helpRequestProps = [
  { name: 'categories', type: 'HelpCategory[]', def: '—', desc: '可以呼叫的類別（大按鈕）' },
  { name: 'v-model', type: 'HelpCall[]', def: '[]', desc: '進行中的呼叫；結束 / 取消的會從清單移除' },
  { name: 'title', type: 'string', def: "'呼叫支援'", desc: '標題' },
  { name: 'station', type: 'string', def: "''", desc: '工站：顯示在標題旁，並帶進呼叫資料' },
  { name: 'escalateAfter', type: 'number[]', def: '[5, 10]', desc: '等待多久升級（分鐘），每個數字一級' },
  { name: 'confirm', type: 'boolean', def: 'false', desc: '要按兩下才送出（避免誤觸）' },
  { name: 'allowCancel', type: 'boolean', def: 'true', desc: '還沒回應時可以取消' },
  { name: 'allowResolve', type: 'boolean', def: 'true', desc: '顯示「已處理完成」' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '呼叫、回應、升級時發出提示音' },
  { name: 'size', type: "'md' | 'lg'", def: "'md'", desc: '大小' },
  { name: 'tileWidth', type: 'number', def: '220', desc: '按鈕最小寬度（px）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const helpRequestEvents = [
  { name: 'call', type: '(call: HelpCall)', def: '—', desc: '送出呼叫' },
  { name: 'cancel / resolve', type: '(call: HelpCallResult)', def: '—', desc: '取消 / 處理完成；多了 closedAt、responseMs（呼叫到回應）、totalMs（呼叫到結束）' },
  { name: 'escalate', type: '(call: HelpCall, level: number)', def: '—', desc: '等待超過門檻（level 從 1 開始，每級送一次）' },
  { name: 'call(category)', type: '(category: string) => HelpCall | null', def: '—', desc: '用程式送出呼叫（例如實體按鈕）' },
  { name: 'acknowledge(id, responder?)', type: '(id: string, responder?: string) => void', def: '—', desc: '標記已回應（單機或示範用；有後端時直接更新 v-model）' },
]
const helpRequestTypes = [
  { name: 'HelpCategory', type: '{ value, label, icon?, tone?, description?, disabled? }', def: '—', desc: "tone：'danger' | 'warning' | 'info' | 'accent' | 'success'" },
  { name: 'HelpCall', type: '{ id, category, status, createdAt, acknowledgedAt?, responder?, station? }', def: '—', desc: "status：'waiting' 等待中、'acknowledged' 已回應" },
]
const lotSplitSample = `<ChptLotSplit
  v-model="lots"
  :total="pallet.qty"
  :parent-lot="pallet.lot"
  unit="pcs"
  :pack-size="300"
  :max-qty="boxCapacity"
  @change="valid = $event.ok"
/>
<ChptButton :disabled="!valid" @click="api.splitLot(pallet.lot, lots.map((l) => ({ lot: l.lotId, qty: l.qty })))">確認拆批</ChptButton>

// 不用元件也可以直接算
splitByPack(1250, 300) // [300, 300, 300, 300, 50]
splitByPack(1250, 300, { mode: 'even' }) // [250, 250, 250, 250, 250]`
const lotSplitProps = [
  { name: 'v-model', type: 'LotSplitRow[]', def: '[]', desc: '子批：{ key, qty, lotId }（qty 空白時 null）' },
  { name: 'total', type: 'number', def: '—', desc: '母批總量（必填）' },
  { name: 'parentLot', type: 'string', def: "''", desc: '母批號' },
  { name: 'idPattern', type: 'string', def: "'{parent}-{nn}'", desc: '子批號格式：{parent} 母批號、{n} / {nn} / {nnn} 序號、{a} 字母（A…Z、AA）' },
  { name: 'unit', type: 'string', def: "''", desc: '單位' },
  { name: 'decimals', type: 'number', def: '0', desc: '小數位數（kg、m 等）' },
  { name: 'packSize', type: 'number | null', def: 'null', desc: '快速拆批的預設包裝量' },
  { name: 'mode', type: "'remainder-last' | 'remainder-first' | 'even'", def: "'remainder-last'", desc: '依包裝量拆時餘數放哪裡；even 批數相同但每批平均' },
  { name: 'maxQty', type: 'number | null', def: 'null', desc: '單批上限（箱子、料架容量）；超過時標示錯誤' },
  { name: 'maxLots', type: 'number', def: '99', desc: '最多幾批' },
  { name: 'allowPartial', type: 'boolean', def: 'false', desc: '合計可以小於總量（剩下留在母批）' },
  { name: 'label', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '只顯示，不能改' },
]
const lotSplitEvents = [
  { name: 'update:modelValue', type: '(rows: LotSplitRow[])', def: '—', desc: '子批改變（子批號已依順序重新編）' },
  { name: 'change', type: '(value: LotSplitChange)', def: '—', desc: '同上，多帶檢查結果：sum、remaining、invalid、overMax、ok' },
  { name: 'check', type: 'ComputedRef<LotSplitCheck>', def: '—', desc: '目前的檢查結果（ok 為 true 才送出）' },
  { name: 'byPack(size?, mode?) / byCount(n?)', type: '=> boolean', def: '—', desc: '用程式拆批；數量不對或超過批數上限時 false' },
  { name: 'addLot(qty?) / fillRemaining() / clear()', type: 'function', def: '—', desc: '新增一批；差額補到最後一批；清除' },
]
const lotSplitHelpers = [
  { name: 'splitByPack(total, pack, { mode, decimals, maxLots })', type: '=> number[]', def: '—', desc: '依包裝量拆；超過 maxLots 或數量不正確時空陣列' },
  { name: 'splitByCount(total, count, { decimals })', type: '=> number[]', def: '—', desc: '平均分成幾批（除不盡時前面幾批多一個最小單位）' },
  { name: 'childLotId(parent, index, pattern?)', type: '=> string', def: '—', desc: '子批號（index 從 1 開始）' },
  { name: 'checkLotSplit(total, qtys, { decimals, allowPartial, maxQty })', type: '=> LotSplitCheck', def: '—', desc: '{ sum, remaining, invalid, overMax, ok }' },
  { name: 'roundQty(n, decimals)', type: '=> number', def: '—', desc: '依小數位數四捨五入' },
]
const traySample = `<ChptTrayMap
  ref="tray"
  v-model="bins"
  :rows="5"
  :cols="10"
  :statuses="[
    { value: 'pass', label: 'PASS', short: 'P', tone: 'success' },
    { value: 'fail', label: 'FAIL', short: 'F', tone: 'danger' },
  ]"
  :missing="['E9', 'E10']"
  order="serpentine"
  show-next
  @full="(bins) => api.closeTray(trayId, bins)"
/>

// 測試機每測完一顆
tester.on('result', (r) => tray.value.markNext(r.pass ? 'pass' : 'fail'))`
const trayProps = [
  { name: 'v-model', type: 'Record<string, string>', def: '{}', desc: '位置代號 → 狀態值；沒有的為空' },
  { name: 'rows / cols', type: 'number', def: '—', desc: '列數、欄數（必填）' },
  { name: 'statuses', type: 'TrayStatus[] | null', def: 'null', desc: '可用的狀態；null 為良品 / 不良 / 跳過' },
  { name: 'rowLabels', type: "'alpha' | 'number'", def: "'alpha'", desc: '位置代號 A1 或 R1C1' },
  { name: 'missing', type: 'string[]', def: '[]', desc: '沒有穴位的位置' },
  { name: 'order', type: "'row' | 'column' | 'serpentine'", def: "'row'", desc: 'markNext 的順序' },
  { name: 'showNext', type: 'boolean', def: 'false', desc: '標出下一個空位' },
  { name: 'cellSize', type: 'number', def: '36', desc: '格子邊長（px）' },
  { name: 'showSummary', type: 'boolean', def: 'true', desc: '顯示統計' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀（只看）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const trayEvents = [
  { name: 'mark', type: '(position: string, value: string, previous: string)', def: '—', desc: '標記一格（value 為空字串表示清掉）；Shift + 點擊時每格各送一次' },
  { name: 'full', type: '(marks)', def: '—', desc: '最後一個空位也標了' },
  { name: 'mark(id, value?) / markNext(value?) / fill(value) / clear()', type: 'function', def: '—', desc: '用程式標記；放到下一個空位（回傳位置，滿了回傳 null）；全部標成同一個；全部清掉' },
  { name: 'brush / next / summary', type: 'Ref', def: '—', desc: '目前畫筆；下一個空位；統計' },
]
const trayHelpers = [
  { name: 'TrayStatus', type: "{ value, label, short?, tone?: 'success' | 'danger' | 'warning' | 'info' | 'primary' | 'neutral' }", def: '—', desc: 'short 為格子裡顯示的字（預設 label 第一個字）' },
  { name: 'trayPosition(row, col, rowLabels) / parseTrayPosition(id) / rowLetter(i)', type: 'function', def: '—', desc: "0 起算；'C12' ↔ { row: 2, col: 11 }" },
  { name: 'trayOrder(layout, order) / nextEmptyPosition(marks, layout, order)', type: 'function', def: '—', desc: '依順序列出位置（略過 missing）；下一個空位' },
  { name: 'summarizeTray(marks, layout) / setTrayMark(marks, id, value)', type: 'function', def: '—', desc: '{ total, marked, empty, counts }；回傳新的 marks' },
]
const floorLifeSample = `<ChptFloorLife
  v-model="reels"
  :operator="user.name"
  @action="(item, action) => api.floorLifeEvent(item.id, action)"
  @expire="(item) => notifyLeader(item)"
/>

// 掃到料盤時加入管控
reels.value.push({ id: reelId, label: partNo, msl: '3', limitHours: MSL_FLOOR_LIFE['3'], events: [] })`
const floorLifeProps = [
  { name: 'v-model', type: 'FloorLifeItem[]', def: '[]', desc: '料盤 / 罐；事件記在 events' },
  { name: 'warnRatio', type: 'number', def: '0.8', desc: '用掉多少比例算快到期' },
  { name: 'operator', type: 'string', def: "''", desc: '操作人員（記在事件的 by）' },
  { name: 'sortByUrgency', type: 'boolean', def: 'true', desc: '到期 → 快到期 → 開封中剩最少的在前；false 照原本順序' },
  { name: 'resettable', type: 'boolean', def: 'true', desc: '顯示烘烤歸零按鈕（按兩下確認）' },
  { name: 'blockExpired', type: 'boolean', def: 'true', desc: '到期的不能取出' },
  { name: 'removable', type: 'boolean', def: 'false', desc: '顯示移除按鈕（用完、退庫）' },
  { name: 'tickMs', type: 'number', def: '15000', desc: '多久更新一次畫面' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '只顯示，不能操作' },
]
const floorLifeEvents = [
  { name: 'update:modelValue', type: '(items: FloorLifeItem[])', def: '—', desc: '加了事件或移除' },
  { name: 'action', type: "(item, action: 'open' | 'store' | 'reset')", def: '—', desc: '取出、收回或烘烤（item 已含新事件）' },
  { name: 'warn / expire', type: '(item: FloorLifeItem)', def: '—', desc: '畫面開著時跨過快到期 / 到期門檻' },
  { name: 'remove', type: '(item: FloorLifeItem)', def: '—', desc: '移除' },
  { name: 'act(id, action)', type: '=> boolean', def: '—', desc: '用程式操作（例如掃描料盤後自動取出）；不能做時 false' },
  { name: 'remove(id) / refresh()', type: 'function', def: '—', desc: '移除；立刻重算時間' },
]
const floorLifeHelpers = [
  { name: 'FloorLifeItem', type: '{ id, label?, msl?, location?, limitHours, events }', def: '—', desc: 'limitHours 為 Infinity 表示不限；events：{ type, at, by? }' },
  { name: 'MSL_FLOOR_LIFE', type: 'Record<string, number>', def: '—', desc: "J-STD-033 時數：'1' 不限、'2' 1 年、'2a' 4 週、'3' 168、'4' 72、'5' 48、'5a' 24、'6' 0" },
  { name: 'floorLifeState(item, now?, warnRatio?)', type: '=> FloorLifeState', def: '—', desc: '{ open, exposedMs, remainingMs, ratio, status, expiresAt, openedAt }' },
  { name: 'exposure(events, now?)', type: '=> { exposedMs, open, openedAt }', def: '—', desc: '累計暴露時間' },
  { name: 'canFloorLifeAction / applyFloorLifeAction', type: 'function', def: '—', desc: '檢查動作能不能做；加事件（回傳新物件）' },
]
const reasonPickerSample = `<ChptReasonPicker v-model="reason" :reasons="downtimeReasons" storage-key="downtime-reasons" hotkeys />

const downtimeReasons = [
  { code: 'DT-01', label: '換模換線', category: '計畫停機', icon: 'swap_horiz', tone: 'info', keywords: ['setup'] },
  { code: 'DT-11', label: '設備故障', category: '設備', icon: 'warning', tone: 'danger' },
  { code: 'DT-21', label: '待料', category: '物料', icon: 'inventory_2', tone: 'warning', keywords: ['缺料'] },
  { code: 'DT-99', label: '其他（停用）', disabled: true },
]

<!-- 複選 -->
<ChptReasonPicker v-model="defects" :reasons="defectReasons" multiple :storage-key="false" />`
const reasonPickerProps = [
  { name: 'reasons', type: 'ReasonCode[]', def: '必填', desc: '原因清單' },
  { name: 'v-model', type: 'string | string[] | null', def: 'null', desc: '選取的代碼（multiple 時為陣列）' },
  { name: 'multiple', type: 'boolean', def: 'false', desc: '複選' },
  { name: 'deselectable', type: 'boolean', def: 'false', desc: '單選時再點一次已選的取消選取' },
  { name: 'search', type: "boolean | 'auto'", def: "'auto'", desc: '顯示搜尋框；auto 原因超過 12 個時顯示' },
  { name: 'storageKey', type: 'string | false', def: "'chpt-reason-recent'", desc: '常用清單記在 localStorage 的 key；false 只記在記憶體' },
  { name: 'recentMax', type: 'number', def: '6', desc: '常用最多幾個；0 不顯示' },
  { name: 'showCode / showCategory', type: 'boolean', def: 'true / true', desc: '按鈕上顯示代碼 /「全部」頁籤時顯示分類' },
  { name: 'hotkeys', type: 'boolean', def: 'false', desc: '數字鍵 1 ~ 9 選目前畫面的前 9 個（焦點不在輸入框時）' },
  { name: 'size', type: "'md' | 'lg'", def: "'md'", desc: '按鈕大小（lg 給戴手套 / 觸控螢幕）' },
  { name: 'tileWidth', type: 'number', def: '180', desc: '按鈕最小寬度（px），決定一列幾個' },
  { name: 'label', type: 'string', def: "'原因'", desc: '區塊名稱（報讀用）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const reasonPickerEvents = [
  { name: 'select', type: '(reason: ReasonCode)', def: '—', desc: '點選一個原因（取消選取不會送出）' },
  { name: 'resetFilter()', type: '() => void', def: '—', desc: '清除搜尋與分類' },
]
const reasonCodeRows = [
  { name: 'code / label', type: 'string', def: '—', desc: '代碼（存進資料庫的值）/ 顯示名稱' },
  { name: 'category', type: 'string', def: '—', desc: '分類（依出現順序成為頁籤）' },
  { name: 'keywords', type: 'string[]', def: '—', desc: '額外的搜尋關鍵字（別名、英文、簡稱）' },
  { name: 'icon / tone', type: "string / 'danger' | 'warning' | 'info' | 'success' | 'neutral'", def: '—', desc: '圖示 / 左側色條顏色' },
  { name: 'disabled', type: 'boolean', def: '—', desc: '停用：仍顯示但不能選' },
]
const reasonHelperRows = [
  { name: 'filterReasons(reasons, query, category)', type: 'ReasonCode[]', def: '—', desc: '依分類與關鍵字篩選（多個詞都要符合，全形半形視同）' },
  { name: 'reasonCategories(reasons)', type: 'string[]', def: '—', desc: '依出現順序列出分類' },
  { name: 'pushRecentReason(recent, code, max)', type: 'string[]', def: '—', desc: '把剛用過的放到最前面' },
  { name: 'recentReasons(reasons, recent)', type: 'ReasonCode[]', def: '—', desc: '依常用順序取出存在、未停用的原因' },
]
import { ChptShortcutHelp } from '@/components/library'
import SelectionDemo from './_SelectionDemo.vue'

// 只在下方段落用到的元件：段落渲染時才下載
// ---- ChptHoldButton ----
const holdSample = `<ChptHoldButton
  label="報廢這批"
  icon="delete_forever"
  :duration="1500"
  done-label="已報廢"
  @confirm="scrapLot(lot.id)"
/>`
const holdProps = [
  { name: 'label', type: 'string', def: "''", desc: '按鈕文字；也可用預設插槽' },
  { name: 'duration', type: 'number', def: '1500', desc: '要按住多久（毫秒）' },
  { name: 'color', type: "'danger' | 'warning' | 'primary' | 'success'", def: "'danger'", desc: '顏色' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '尺寸' },
  { name: 'icon', type: 'string', def: "''", desc: 'Material Symbols 圖示；確認後換成勾勾' },
  { name: 'doneLabel', type: 'string', def: "''", desc: '確認後短暫顯示的文字（也可用 #done 插槽）；同時是報讀內容' },
  { name: 'resetAfter', type: 'number', def: '1500', desc: '確認後的狀態維持多久（毫秒）' },
  { name: 'block', type: 'boolean', def: 'false', desc: '撐滿寬度' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用；按住途中停用會取消' },
  { name: '@confirm', type: 'event', def: '—', desc: '按滿了（或輔助科技的兩段式確認）' },
  { name: '@start / @cancel', type: 'event — / (progress: number)', def: '—', desc: '開始按住；沒按滿就放開（0–1）' },
]

// ---- ChptSplitButton ----
const splitLast = ref('')
const splitSaving = ref(false)
const splitSaveItems = [
  { key: 'save-as', label: '另存新檔', icon: 'save_as' },
  { key: 'template', label: '存成範本', icon: 'bookmark_add' },
  { key: 'draft', label: '存成草稿（未啟用）', disabled: true },
]
const splitExportItems = [
  { key: 'csv', label: 'CSV', icon: 'description' },
  { key: 'pdf', label: 'PDF', icon: 'picture_as_pdf' },
]
const splitApproveItems = [
  { key: 'approve-note', label: '核准並加註' },
  { key: 'return', label: '退回修改' },
  { key: 'reject', label: '駁回', danger: true, divided: true },
]
function onSplitSave() {
  splitSaving.value = true
  splitLast.value = '儲存中…'
  setTimeout(() => {
    splitSaving.value = false
    splitLast.value = '儲存'
  }, 800)
}
function onSplitSelect(item) {
  splitLast.value = item.label
}
const splitSample = `<ChptSplitButton
  label="儲存"
  icon="save"
  :items="[
    { key: 'save-as', label: '另存新檔', icon: 'save_as' },
    { key: 'template', label: '存成範本' },
  ]"
  :loading="saving"
  @click="save"
  @select="(item) => run(item.key)"
/>

<!-- 輪廓樣式、小尺寸；箭頭名稱改得更具體 -->
<ChptSplitButton label="核准" color="success" size="sm" menu-label="其他簽核動作" :items="approveItems" />`
const splitProps = [
  { name: 'label', type: 'string', def: '—', desc: '主動作文字（必填）' },
  { name: 'icon', type: 'string', def: "''", desc: '主動作圖示（Material Symbols）' },
  { name: 'items', type: 'DropdownItem[]', def: '—', desc: '選單動作，格式同 ChptDropdown：{ key?, label, icon?, disabled?, danger?, divided?, shortcut? }' },
  { name: 'color', type: "'primary' | 'secondary' | 'success' | 'danger' | 'warning'", def: "'primary'", desc: '顏色（兩顆一起）' },
  { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", def: 'ConfigProvider → md', desc: '尺寸（兩顆與選單項目一起）' },
  { name: 'isOutline', type: 'boolean', def: 'false', desc: '輪廓樣式' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '整個停用' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '主動作執行中：顯示轉圈，兩顆都暫時不能按' },
  { name: 'menuDisabled', type: 'boolean', def: 'false', desc: '只停用箭頭（主動作仍可按）' },
  { name: 'menuLabel', type: 'string', def: '語系「更多動作」', desc: '箭頭按鈕的無障礙名稱' },
  { name: 'placement', type: "'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'", def: "'bottom-end'", desc: '選單位置（預設與按鈕右緣對齊）' },
  { name: 'type', type: "'button' | 'submit' | 'reset'", def: "'button'", desc: '主動作的原生 type；箭頭永遠是 button' },
]
const splitEvents = [
  { name: 'click', params: '(event: MouseEvent)', desc: '按了主動作' },
  { name: 'select', params: '(item: DropdownItem)', desc: '選了選單中的某一項（停用項不會觸發）' },
  { name: 'open / close', params: '()', desc: '選單開啟／關閉' },
]

// ---- ChptTallyCounter ----
const tallySample = `<ChptTallyCounter
  v-model="counts"
  :categories="[
    { key: 'ok', label: '良品', tone: 'good' },
    { key: 'scratch', label: '刮傷', tone: 'bad' },
    { key: 'dent', label: '凹痕', tone: 'bad' },
    { key: 'recheck', label: '待複判', tone: 'warn', hotkey: 'q' },
  ]"
  :target="lot.sampleSize"
  sound
  @target="submitInspection(counts)"
/>`
const tallyProps = [
  { name: 'categories', type: 'TallyCategory[]', def: '必填', desc: "{ key, label, tone?: 'good' | 'bad' | 'warn' | 'neutral', hotkey?, disabled? }" },
  { name: 'modelValue', type: 'Record<string, number>', def: '{}', desc: '各分類次數（v-model）' },
  { name: 'target', type: 'number', def: '—', desc: '目標數量（合計）；顯示進度條' },
  { name: 'hotkeys', type: 'boolean', def: 'true', desc: '數字鍵計數、Ctrl+Z / Backspace 復原（焦點在輸入框時不作用）' },
  { name: 'sound', type: 'boolean', def: 'false', desc: '按下時的提示音（useBeep，受全站靜音控制）' },
  { name: 'columns', type: 'number', def: '自動', desc: '每列幾個按鈕；不給時依寬度自動排' },
  { name: 'size', type: "'md' | 'lg'", def: "'lg'", desc: '按鈕大小' },
  { name: 'undoLimit', type: 'number', def: '50', desc: '可以復原的步數' },
  { name: 'label', type: 'string', def: "'計數器'", desc: '群組名稱（螢幕閱讀器）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
  { name: '@count', type: 'event (key, delta, counts)', def: '—', desc: '某一類 +1（按下）或 -1（復原）' },
  { name: '@reset', type: 'event (previous)', def: '—', desc: '確認歸零，帶歸零前的次數' },
  { name: '@target', type: 'event (counts)', def: '—', desc: '合計第一次達到 target' },
]

// ---- ChptToolbar ----
const toolbarWidth = ref('100%')
const toolbarLast = ref('')
const toolbarItems = [
  { key: 'new', label: '新增工單', icon: 'add', primary: true },
  { key: 'edit', label: '編輯', icon: 'edit' },
  { key: 'copy', label: '複製', icon: 'content_copy' },
  { key: 'hold', label: '暫停', icon: 'pause_circle', disabled: true },
  { key: 'export', label: '匯出', icon: 'download', divided: true },
  { key: 'print', label: '列印', icon: 'print' },
  { key: 'delete', label: '刪除', icon: 'delete', danger: true, divided: true },
]
const toolbarEditorItems = [
  { key: 'undo', label: '復原', icon: 'undo', iconOnly: true },
  { key: 'redo', label: '重做', icon: 'redo', iconOnly: true },
  { key: 'bold', label: '粗體', icon: 'format_bold', iconOnly: true, divided: true },
  { key: 'italic', label: '斜體', icon: 'format_italic', iconOnly: true },
  { key: 'list', label: '項目清單', icon: 'format_list_bulleted', iconOnly: true },
  { key: 'table', label: '插入表格', icon: 'table', iconOnly: true, divided: true },
  { key: 'image', label: '插入圖片', icon: 'image', iconOnly: true },
  { key: 'link', label: '插入連結', icon: 'link', iconOnly: true },
]
const toolbarSample = `<ChptToolbar
  label="工單操作"
  :items="[
    { key: 'new', label: '新增工單', icon: 'add', primary: true },
    { key: 'edit', label: '編輯', icon: 'edit' },
    { key: 'export', label: '匯出', icon: 'download', divided: true },
    { key: 'delete', label: '刪除', icon: 'delete', danger: true },
  ]"
  @action="(item) => run(item.key)"
/>

<!-- 只有圖示：label 當名稱與提示 -->
<ChptToolbar label="文字格式" :items="[{ key: 'bold', label: '粗體', icon: 'format_bold', iconOnly: true }]" />`
const toolbarProps = [
  { name: 'items', type: 'ToolbarItem[]', def: '—', desc: '按鈕（見下表）；放不下時從後面開始收進「更多」' },
  { name: 'label', type: 'string', def: '語系「工具列」', desc: '工具列名稱（aria-label）' },
  { name: 'size', type: "'sm' | 'md'", def: "'sm'", desc: '按鈕高度（control token）' },
  { name: 'overflow', type: 'boolean', def: 'true', desc: '放不下時收進「更多」；false 則換行' },
  { name: 'menuSide', type: "'bottom' | 'top'", def: "'bottom'", desc: '「更多」選單往哪邊展開；工具列貼在畫面底部時用 top' },
]
const toolbarItemRows = [
  { name: 'key', type: 'string | number', def: 'label', desc: '識別值' },
  { name: 'label', type: 'string', def: '—', desc: '文字；iconOnly 時當名稱與提示' },
  { name: 'icon', type: 'string', def: '—', desc: 'Material Symbols 圖示' },
  { name: 'iconOnly', type: 'boolean', def: 'false', desc: '只顯示圖示' },
  { name: 'primary', type: 'boolean', def: 'false', desc: '主要動作（實心強調色）' },
  { name: 'danger', type: 'boolean', def: 'false', desc: '危險動作（紅色）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（鍵盤輪替會略過）' },
  { name: 'divided', type: 'boolean', def: 'false', desc: '在這一項前面畫分隔線' },
]
const toolbarEvents = [
  { name: 'action', params: '(item: ToolbarItem)', desc: '按了某個動作（工具列上或「更多」選單裡）' },
]

// ---- ChptBulkActionBar ----
const bulkWidth = ref('100%')
const bulkLast = ref('')
const bulkColumns = [
  { key: 'wo', title: '工單', width: 130 },
  { key: 'product', title: '產品', width: 140 },
  { key: 'line', title: '產線', width: 90 },
  { key: 'qty', title: '數量', sortType: 'number', width: 90 },
]
const bulkProducts = ['主機板 A3', '電源模組 P2', '散熱模組 T7', '控制板 C1']
const bulkRows = ref(
  Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    wo: `WO-2612-${String(i + 101)}`,
    product: bulkProducts[i % bulkProducts.length],
    line: `L${(i % 4) + 1}`,
    qty: 120 + ((i * 97) % 600),
  })),
)
const bulkKeys = ref([])
const bulkActions = [
  { key: 'assign', label: '指派產線', icon: 'conveyor_belt', primary: true },
  { key: 'label', label: '列印標籤', icon: 'print' },
  { key: 'export', label: '匯出', icon: 'download' },
  { key: 'hold', label: '暫停', icon: 'pause_circle' },
  { key: 'delete', label: '刪除', icon: 'delete', danger: true, divided: true },
]
function onBulkAction(item) {
  const n = bulkKeys.value.length
  if (item.key === 'delete') {
    const picked = new Set(bulkKeys.value)
    bulkRows.value = bulkRows.value.filter((r) => !picked.has(r.id))
    bulkKeys.value = []
  }
  bulkLast.value = `${item.label}（${n} 筆）`
}
const bulkSample = `<ChptTable v-model:selected-keys="keys" :columns="columns" :data="rows" selectable :selection-summary="false" />

<ChptBulkActionBar
  :count="keys.length"
  :total="rows.length"
  :actions="[
    { key: 'assign', label: '指派產線', icon: 'conveyor_belt', primary: true },
    { key: 'export', label: '匯出', icon: 'download' },
    { key: 'delete', label: '刪除', icon: 'delete', danger: true, divided: true },
  ]"
  @action="(item) => run(item.key, keys)"
  @clear="keys = []"
  @select-all="keys = rows.map((r) => r.id)"
/>
<!-- 預設 strategy="fixed"：貼在視窗底部置中；放在捲動容器裡用 sticky（要是容器的直接子元素） -->`
const bulkProps = [
  { name: 'count', type: 'number', def: '—', desc: '已勾選筆數；0 時隱藏' },
  { name: 'total', type: 'number', def: '—', desc: '全部筆數；有給且 count 小於它時顯示「全選 N 筆」' },
  { name: 'actions', type: 'ToolbarItem[]', def: '[]', desc: '批次動作（格式同響應式工具列）；放不下時收進「更多」' },
  { name: 'label', type: 'string', def: '語系「批次操作」', desc: '操作列名稱（aria-label）' },
  { name: 'strategy', type: "'fixed' | 'sticky' | 'static'", def: "'fixed'", desc: 'fixed 視窗底部置中；sticky 捲動容器底部（須為容器的直接子元素）；static 一般排列' },
  { name: 'size', type: "'sm' | 'md'", def: "'sm'", desc: '動作按鈕高度' },
  { name: 'clearOnEscape', type: 'boolean', def: 'true', desc: '按 Esc 取消選取（輸入框裡不算）' },
  { name: 'announce', type: 'boolean', def: 'true', desc: '勾選數變動時報讀；外面已有報讀時可關掉' },
]
const bulkEvents = [
  { name: 'action', params: '(item: ToolbarItem)', desc: '按了某個批次動作' },
  { name: 'clear', params: '()', desc: '取消選取（按 × 或 Esc）；父層清空勾選' },
  { name: 'select-all', params: '()', desc: '按了「全選 N 筆」' },
]
const bulkSlots = [
  { name: 'summary', params: '{ count, total }', desc: '取代「已選 N 筆」文字（例如「已選 3 張工單」）' },
  { name: 'default', params: '—', desc: '放在動作後面的自訂內容' },
]

// ---- ChptSavedViews ----
const viewLineOptions = [
  { label: '全部', value: 'all' },
  { label: 'SMT', value: 'SMT' },
  { label: 'DIP', value: 'DIP' },
  { label: '組裝', value: 'ASSY' },
]
const viewFilters = ref({ line: 'all', abnormal: false })
const { views: viewList, active: viewActive } = useSavedViews('docs-saved-views', [
  { id: 'all', name: '全部工單', state: { line: 'all', abnormal: false } },
  { id: 'smt-ng', name: 'SMT 異常', state: { line: 'SMT', abnormal: true } },
])
function applyView(state) {
  viewFilters.value = { ...viewFilters.value, ...state }
}
const viewSource = [
  { no: 'WO-2601', line: 'SMT', abnormal: false },
  { no: 'WO-2602', line: 'SMT', abnormal: true },
  { no: 'WO-2603', line: 'DIP', abnormal: false },
  { no: 'WO-2604', line: 'ASSY', abnormal: true },
  { no: 'WO-2605', line: 'SMT', abnormal: true },
  { no: 'WO-2606', line: 'DIP', abnormal: true },
]
const viewOrders = computed(() =>
  viewSource.filter((o) => (viewFilters.value.line === 'all' || o.line === viewFilters.value.line) && (!viewFilters.value.abnormal || o.abnormal)),
)
const savedViewsSample = `const filters = ref({ line: 'all', abnormal: false })
// 存在瀏覽器；要存到後端就自己管 views，接 create / update / remove 事件
const { views, active } = useSavedViews('wo-list-views', [
  { id: 'all', name: '全部工單', state: { line: 'all', abnormal: false } },
])

<ChptSavedViews
  v-model="active"
  v-model:views="views"
  :state="filters"
  @apply="(state) => (filters = { ...filters, ...state })"
/>`
const savedViewsProps = [
  { name: 'modelValue', type: 'string | null', def: 'null', desc: '目前套用的檢視 id（v-model）' },
  { name: 'views', type: 'SavedView[]', def: '[]', desc: '檢視清單（v-model:views）' },
  { name: 'state', type: 'unknown', def: '—', desc: '目前的狀態；與檢視存的不同時顯示「已修改」，另存時存這個（深拷貝）' },
  { name: 'applyOnMount', type: 'boolean', def: 'true', desc: '載入時套用檢視：有目前檢視（例如從 useSavedViews 還原）就套用它，否則套用預設檢視。篩選另外同步在網址時設 false' },
  { name: 'placement / width', type: 'string', def: "'bottom-start' / 'min(20rem, …)'", desc: '面板位置與寬度' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
  { name: 'apply', type: 'event (state, view)', def: '—', desc: '要把狀態套回畫面（選檢視、還原、載入預設）' },
  { name: 'create / update / remove', type: 'event (view)', def: '—', desc: '另存、覆寫或改名、刪除後送出（存到後端時用）' },
]
const savedViewsTypes = [
  { name: 'SavedView.id / name / state', type: 'string / string / S', def: '—', desc: '檢視的識別、名稱與存下的狀態' },
  { name: 'SavedView.isDefault', type: 'boolean', def: 'false', desc: '預設檢視（只會有一個）' },
  { name: 'SavedView.builtin', type: 'boolean', def: 'false', desc: '內建檢視：不能改名、刪除、覆寫，只能另存' },
  { name: 'useSavedViews(key, builtin?)', type: '→ { views, active }', def: '—', desc: '存在 localStorage；內建檢視以程式為準、使用者檢視與預設會記住' },
]

// ---- ChptExportMenu ----
import { ChptExportMenu } from '@/components/library'
const exportTotal = 1250
const exportLines = ['SMT-1', 'SMT-2', 'DIP', '組裝']
const exportStatusText = { run: '生產中', done: '完工', hold: '暫停' }
function exportMakeRow(i) {
  return { no: `WO-2612-${String(1001 + i)}`, line: exportLines[i % 4], qty: 120 + ((i * 37) % 480), status: ['run', 'done', 'done', 'hold'][i % 4] }
}
const exportPage = Array.from({ length: 8 }, (_, i) => exportMakeRow(i))
const exportPicked = ref([])
const exportSelected = computed(() => exportPage.filter((r) => exportPicked.value.includes(r.no)))
const exportColumns = [
  { key: 'no', title: '工單' },
  { key: 'line', title: '產線' },
  { key: 'qty', title: '數量' },
  { key: 'status', title: '狀態', value: (r) => exportStatusText[r.status] },
]
/** 模擬分批向後端抓：每批 250 筆、每批 400ms */
async function exportFetchAll({ signal, onProgress }) {
  const out = []
  for (let start = 0; start < exportTotal; start += 250) {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 400)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('aborted', 'AbortError'))
      })
    })
    for (let i = start; i < Math.min(start + 250, exportTotal); i++) out.push(exportMakeRow(i))
    onProgress(out.length, exportTotal)
  }
  return out
}
const exportFormats = [
  'xlsx',
  'csv',
  {
    value: 'copy',
    label: '複製（貼到 Excel）',
    icon: 'content_copy',
    run: (rows, { columns }) => {
      const lines = [columns.map((c) => c.title), ...rows.map((r) => columns.map((c) => (c.value ? c.value(r) : r[c.key])))]
      return navigator.clipboard?.writeText(lines.map((l) => l.join('\t')).join('\n'))
    },
  },
]
const exportLast = ref('')
function onExported({ format, scope, count }) {
  const f = { xlsx: 'Excel', csv: 'CSV', copy: '複製' }[format]
  const s = { page: '目前頁', all: '全部', selected: '已選取' }[scope]
  exportLast.value = `${f} · ${s} · ${count.toLocaleString()} 筆`
}
const exportSample = `const columns = [
  { key: 'no', title: '工單' },
  { key: 'qty', title: '數量' },
  { key: 'status', title: '狀態', value: (r) => statusText[r.status] }, // 自訂輸出
]

// 全部資料在後端：分批抓、回報進度、支援取消
async function fetchAll({ signal, onProgress }) {
  const rows = []
  for (let page = 1; ; page++) {
    const res = await api.get('/orders', { params: { ...filters, page, size: 500 }, signal })
    rows.push(...res.items)
    onProgress(rows.length, res.total)
    if (rows.length >= res.total) return rows
  }
}

<ChptExportMenu :columns="columns" :rows="pageRows" :selected="selectedRows"
  :fetch-all="fetchAll" :total="total" filename="工單清單" />`
const exportProps = [
  { name: 'columns', type: 'ExportColumn[]', def: '—', desc: '欄位：順序、標題、自訂輸出值（必填）' },
  { name: 'rows', type: 'T[]', def: '[]', desc: '目前頁的資料' },
  { name: 'selected', type: 'T[]', def: '—', desc: '已選取的資料；給了才有「已選取」，有選取時預設匯出它' },
  { name: 'fetchAll', type: '({ signal, onProgress }) => Promise<T[]>', def: '—', desc: '向後端取得全部資料（顯示進度、可取消）；給了才有「全部資料」' },
  { name: 'allRows', type: 'T[]', def: '—', desc: '前端已有的全部資料（沒有 fetchAll 時使用）' },
  { name: 'total', type: 'number', def: '—', desc: '全部筆數：顯示在選項上，也是進度條的分母' },
  { name: 'formats', type: "Array<'xlsx' | 'csv' | ExportFormatOption>", def: "['xlsx', 'csv']", desc: '格式；自訂格式 { value, label, icon?, run(rows, context) }' },
  { name: 'filename', type: 'string | ({ format, scope }) => string', def: "'export'", desc: '檔名（不含副檔名）' },
  { name: 'timestamp', type: 'boolean', def: 'true', desc: '檔名後面加上 -YYYYMMDD-HHmm' },
  { name: 'sheetName', type: 'string', def: "'Sheet1'", desc: 'Excel 工作表名稱（不合法字元自動移除、最多 31 字）' },
  { name: 'label', type: 'string', def: "'匯出'", desc: '按鈕文字' },
  { name: 'size', type: "'xs' | 'sm' | 'md'", def: "'sm'", desc: '按鈕尺寸' },
  { name: 'placement', type: "'bottom-start' | 'bottom-end'", def: "'bottom-end'", desc: '面板位置' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const exportEvents = [
  { name: 'exported', params: '({ format, scope, count })', desc: '匯出完成' },
  { name: 'error', params: '(error)', desc: '失敗（取消不算）；面板內也會顯示原因' },
  { name: 'cancel', params: '()', desc: '使用者按了取消' },
]
const exportFns = [
  { name: 'ExportColumn', type: '{ key, title?, value?(row), width? }', def: '—', desc: 'width 是 Excel 欄寬（字元數），不給時依內容估算（中文算兩格）' },
  { name: 'exportXlsx(rows, columns, filename, { sheetName })', type: 'Promise<void>', def: '—', desc: '下載 Excel；標題列粗體' },
  { name: 'exportCsv(rows, columns, filename)', type: 'void', def: '—', desc: '下載 CSV（含 BOM、擋公式開頭）' },
  { name: 'exportXlsxBlob / exportCsvBlob / toExportMatrix', type: '—', def: '—', desc: '只產生內容不下載（上傳、寄信、測試用）' },
  { name: 'ref.run(format, scope)', type: 'Promise<boolean>', def: '—', desc: '不開面板直接匯出（例如快捷鍵）' },
]

// ---- ChptKbd / useHotkey ----
// ---- ChptShortcutHelp ----
const shortcutOpen = ref(false)
const shortcutExtra = [
  { hotkeys: ['up', 'down'], description: '上下移動一列', group: '表格' },
  { hotkeys: ['enter'], description: '開啟這一列', group: '表格' },
  { hotkeys: ['mod+f'], description: '瀏覽器搜尋頁面文字', group: '一般' },
]
const shortcutHelpSample = `<!-- App.vue：放一次就好 -->
<ChptShortcutHelp :extra="[{ hotkeys: ['up', 'down'], description: '上下移動一列', group: '表格' }]" />

// 各頁面註冊快捷鍵時給 description，就會出現在說明裡
useHotkey('mod+s', save, { description: '儲存工單', group: '編輯' })
useHotkey(['/', 'mod+k'], focusSearch, { description: '搜尋', group: '一般' })
useHotkey('n', createOrder, { description: '新增工單', group: '工單清單', enabled: () => !dialogOpen.value })`
const shortcutHelpProps = [
  { name: 'modelValue', type: 'boolean', def: '—', desc: '是否開啟（v-model）；不綁也可以，按 hotkey 自己開關' },
  { name: 'hotkey', type: 'string', def: "'?'", desc: '開關說明的快捷鍵（輸入框裡不觸發）；空字串關閉' },
  { name: 'title', type: 'string', def: "'鍵盤快捷鍵'", desc: '標題' },
  { name: 'extra', type: '{ hotkeys, description, group? }[]', def: '[]', desc: '補充不是用 useHotkey 註冊的按鍵' },
  { name: 'showDisabled', type: 'boolean', def: 'false', desc: '也列出停用中的快捷鍵' },
  { name: 'groupOrder', type: 'string[]', def: '[]', desc: '分組順序；沒列到的依出現順序排在後面' },
  { name: 'searchThreshold', type: 'number', def: '10', desc: '超過幾筆時顯示搜尋框（開啟時自動聚焦）' },
]
const shortcutHelpEvents = [{ name: 'update:modelValue', params: '(open: boolean)', desc: '開啟 / 關閉' }]

const kbdExamples = [
  { label: '搜尋（依目前平台）', hotkey: 'mod+k', platform: 'auto' },
  { label: '指令（Mac）', hotkey: 'mod+shift+p', platform: 'mac' },
  { label: '指令（Windows / Linux）', hotkey: 'mod+shift+p', platform: 'other' },
  { label: '上移一列', hotkey: 'alt+up', platform: 'auto' },
  { label: '送出', hotkey: 'mod+enter', platform: 'mac' },
  { label: '說明', hotkey: '?', platform: 'auto' },
]
const hkBox = useTemplateRef('hkBox')
const hkOrders = ref([
  { id: 'WO-0917', name: 'PCB-A12 回焊', done: false },
  { id: 'WO-0918', name: 'PCB-B03 錫膏印刷', done: false },
  { id: 'WO-0919', name: 'DIP-2 波焊', done: true },
  { id: 'WO-0920', name: 'AOI 複檢', done: false },
])
const hkIndex = ref(0)
const hkHelp = ref(true)
const hkStatus = ref('目前選取 WO-0917')
const hkSelect = (i) => {
  hkIndex.value = (i + hkOrders.value.length) % hkOrders.value.length
  hkStatus.value = `目前選取 ${hkOrders.value[hkIndex.value].id}`
}
const hkOpts = { target: hkBox, group: '示範' }
useHotkey(['j', 'down'], () => hkSelect(hkIndex.value + 1), { ...hkOpts, description: '下一筆', repeat: true })
useHotkey(['k', 'up'], () => hkSelect(hkIndex.value - 1), { ...hkOpts, description: '上一筆', repeat: true })
useHotkey('mod+enter', () => {
  const o = hkOrders.value[hkIndex.value]
  o.done = !o.done
  hkStatus.value = `${o.id} ${o.done ? '標記完成' : '取消完成'}`
}, { ...hkOpts, description: '標記完成 / 取消' })
useHotkey('?', () => (hkHelp.value = !hkHelp.value), { ...hkOpts, description: '顯示 / 隱藏說明' })
const hkAll = useHotkeyList()
const hkList = computed(() => hkAll.value.filter((e) => e.group === '示範'))
const hotkeySample = `<!-- 顯示：Mac ⌘S，其他平台 Ctrl+S -->
<ChptButton>儲存 <ChptKbd hotkey="mod+s" /></ChptButton>

// ---- script setup ----
import { ChptKbd, useHotkey, useHotkeyList } from '@/components/library'

// 整頁：Ctrl / ⌘ + S 在輸入框裡也會觸發，並攔下瀏覽器的「另存網頁」
useHotkey('mod+s', () => save(), { description: '儲存' })

// 單鍵：焦點在輸入框時不觸發，打字不會被攔截
useHotkey(['/', 'mod+k'], () => searchInput.value?.focus(), { description: '搜尋' })

// 只在某個區塊裡、或對話框開著時才有效
useHotkey('delete', removeSelected, { target: listRef, enabled: () => selected.value.length > 0 })

// 說明面板：列出所有有 description 的快捷鍵
const hotkeys = useHotkeyList()   // [{ hotkeys: ['mod+s'], description: '儲存', group, enabled }]`
const kbdProps = [
  { name: 'hotkey', type: 'string', def: "''", desc: "快捷鍵（'mod+k'、'ctrl+shift+p'、'esc'）；沒給時顯示插槽內容" },
  { name: 'platform', type: "'auto' | 'mac' | 'other'", def: "'auto'", desc: '顯示哪個平台的寫法；說明文件要固定顯示時指定' },
  { name: 'size', type: "'sm' | 'md'", def: "'sm'", desc: '尺寸' },
]
const hotkeyOptionRows = [
  { name: 'hotkey', type: 'string | string[]（可為 ref / getter）', def: '—', desc: '一個或多個快捷鍵，任一符合即觸發' },
  { name: 'handler', type: '(event, hotkey) => void', def: '—', desc: 'hotkey 是命中的那一個' },
  { name: 'enabled', type: 'MaybeRefOrGetter<boolean>', def: 'true', desc: '是否啟用' },
  { name: 'target', type: 'MaybeRefOrGetter<EventTarget | null>', def: 'window', desc: '監聽對象；給元素時焦點在元素裡才觸發' },
  { name: 'inInputs', type: 'boolean', def: '依快捷鍵', desc: '焦點在輸入框時是否觸發；預設有 Ctrl / ⌘ / Alt 才觸發' },
  { name: 'preventDefault / stopPropagation', type: 'boolean', def: 'true / false', desc: '觸發時是否攔下預設行為 / 停止冒泡' },
  { name: 'event', type: "'keydown' | 'keyup'", def: "'keydown'", desc: '監聽的事件' },
  { name: 'repeat', type: 'boolean', def: 'false', desc: '長按時重複觸發' },
  { name: 'description / group', type: 'string', def: '—', desc: '有 description 才登記到 useHotkeyList()' },
  { name: '回傳', type: '{ stop }', def: '—', desc: '手動移除；元件卸載時會自動移除' },
]
const hotkeySyntaxRows = [
  { name: '修飾鍵', type: 'mod / ctrl / cmd（meta）/ alt（option）/ shift', def: '—', desc: 'mod：Mac ⌘、其他平台 Ctrl' },
  { name: '按鍵別名', type: 'esc / enter / up / down / left / right / space / del / plus / pgup / pgdn', def: '—', desc: "'+' 本身寫 plus 或 'mod++'" },
  { name: '符號', type: "'?' / '!' / '/'", def: '—', desc: '要按 Shift 才打得出的符號不必寫 shift' },
  { name: '非英文鍵盤', type: '—', def: '—', desc: '按鍵不是英文字母時（俄文鍵盤、Mac ⌥ 組合）改用實體按鍵位置比對' },
  { name: 'useHotkeyList()', type: 'ComputedRef<HotkeyEntry[]>', def: '—', desc: '{ id, hotkeys, description, group, enabled }' },
  { name: 'isEditableTarget(el)', type: 'boolean', def: '—', desc: '是否為可輸入文字的元素（input / textarea / select / contenteditable）。Excel 編輯器選好、還沒開始打的那一格不算' },
  { name: 'matchHotkey / formatHotkey / parseHotkey', type: '—', def: '—', desc: '比對鍵盤事件、轉成顯示用的按鍵、解析字串' },
]

const ChptKanban = lazyDemo(() => import('@/components/library/ui/ChptKanban.vue'))
const ChptImageCompare = lazyDemo(() => import('@/components/library/ui/ChptImageCompare.vue'))
const ChptTimeScrubber = lazyDemo(() => import('@/components/library/ui/ChptTimeScrubber.vue'))
const DualAxisComboChart = lazyDemo(() => import('@/components/library/charts/DualAxisComboChart.vue'))
const ChptFishbone = lazyDemo(() => import('@/components/library/ui/ChptFishbone.vue'))
const ChptScheduler = lazyDemo(() => import('@/components/library/ui/ChptScheduler.vue'))
const ChptSortableList = lazyDemo(() => import('@/components/library/ui/ChptSortableList.vue'))
const ChptCommentThread = lazyDemo(() => import('@/components/library/ui/ChptCommentThread.vue'))
const ChptDowntimeLogger = lazyDemo(() => import('@/examples/ChptDowntimeLogger.vue'))
const ChptDefectAnnotator = lazyDemo(() => import('@/examples/ChptDefectAnnotator.vue'))
const ChptShiftRoster = lazyDemo(() => import('@/examples/ChptShiftRoster.vue'))
const ChptShiftHandover = lazyDemo(() => import('@/examples/ChptShiftHandover.vue'))
const ChptSkillMatrix = lazyDemo(() => import('@/examples/ChptSkillMatrix.vue'))
const ChptValueStreamMap = lazyDemo(() => import('@/examples/ChptValueStreamMap.vue'))
const ChptFmeaTable = lazyDemo(() => import('@/examples/ChptFmeaTable.vue'))
const ChptControlPlan = lazyDemo(() => import('@/examples/ChptControlPlan.vue'))
const ChptLabelDesigner = lazyDemo(() => import('@/examples/ChptLabelDesigner.vue'))

// ---- ShiftRoster ----
const rosterShifts = [
  { code: 'D', label: '早班', start: '06:00', end: '14:00' },
  { code: 'E', label: '中班', start: '14:00', end: '22:00' },
  { code: 'N', label: '夜班', start: '22:00', end: '06:00' },
  { code: 'O', label: '休', off: true },
]
const rosterPeople = [
  { id: 'p1', name: '王小明', group: '領班' },
  { id: 'p2', name: '陳怡君', group: '操作員' },
  { id: 'p3', name: '林志豪', group: '操作員' },
  { id: 'p4', name: '張雅婷', group: '操作員' },
  { id: 'p5', name: '李承恩', group: '操作員' },
  { id: 'p6', name: '黃柏翰', group: '技術員' },
  { id: 'p7', name: '吳佩珊', group: '技術員' },
]
const rosterDays = ['2026-11-23', '2026-11-24', '2026-11-25', '2026-11-26', '2026-11-27', '2026-11-28', '2026-11-29']
const rows = {
  p1: 'DDDDDOO',
  p2: 'DDDDOOD',
  p3: 'EEEEEOO',
  p4: 'EEDOOEE', // 中班接隔天早班：只休息 8 小時（提醒）
  p5: 'NNNNNOO',
  p6: 'NNOONND',
  p7: 'DDDDDDD', // 連續上班 7 天：第 7 天超過上限 6 天（提醒）
}
const roster = ref(Object.fromEntries(Object.entries(rows).map(([id, codes]) => [id, Object.fromEntries([...codes].map((c, i) => [rosterDays[i], c]))])))
// 平日早班 3 人、中班 / 夜班 2 人；週末各 1 人
const rosterRequirement = (date, code) => {
  const weekend = [0, 6].includes(new Date(`${date}T00:00:00`).getDay())
  return weekend ? 1 : code === 'D' ? 3 : 2
}
const rosterSample = `<ChptShiftRoster
  v-model="roster"
  :people="[{ id: 'p1', name: '王小明', group: '領班' }, …]"
  :shifts="[
    { code: 'D', label: '早班', start: '06:00', end: '14:00' },
    { code: 'E', label: '中班', start: '14:00', end: '22:00' },
    { code: 'N', label: '夜班', start: '22:00', end: '06:00' },   // 跨夜
    { code: 'O', label: '休', off: true },
  ]"
  start="2026-11-23" :days="7"
  :requirements="{ D: 3, E: 2, N: 2 }"
  :rules="{ minRestHours: 11, maxConsecutive: 6 }"
/>

// roster：{ p1: { '2026-11-23': 'D', '2026-11-24': 'D', … }, … }`
const rosterProps = [
  { name: 'people', type: 'RosterPerson[]', def: '—', desc: '人員（列）' },
  { name: 'shifts', type: 'RosterShift[]', def: '—', desc: '班別：代碼、名稱、顏色、上下班時間、是否休假、快捷鍵' },
  { name: 'modelValue', type: 'Roster', def: '{}', desc: '{ [人員 id]: { \'YYYY-MM-DD\': 班別代碼 } }（v-model）' },
  { name: 'start / days', type: 'string | Date / number', def: '— / 7', desc: '第一天與天數' },
  { name: 'requirements', type: 'Record<code, number> | (date, code) => number', def: '—', desc: '每天每班需要幾人（不足時紅字 ▲）' },
  { name: 'rules', type: '{ minRestHours?, maxConsecutive? }', def: '{ 11, 6 }', desc: '規則提醒；0 為不檢查' },
  { name: 'showStats / showWarnings', type: 'boolean', def: 'true', desc: '右側統計欄／下方列出規則提醒' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀（只能瀏覽）' },
  { name: 'label', type: 'string', def: '語系', desc: '表格名稱（螢幕閱讀器）' },
]
const rosterDataRows = [
  { name: 'RosterShift', type: '{ code, label, color?, start?, end?, off?, key? }', def: '—', desc: 'start / end 為 HH:mm，end ≤ start 表示跨夜；key 為鍵盤快捷鍵（預設代碼第一個字）' },
  { name: 'RosterPerson', type: '{ id, name, group? }', def: '—', desc: 'group 顯示在名字下面' },
]
const rosterEvents = [
  { name: 'update:modelValue', params: '(roster: Roster)', desc: '班表改變' },
  { name: 'change', params: '(cells: { personId, date, code }[])', desc: '一次操作改到的格子（填一段、交換兩格都只送一次）' },
]
const rosterMethods = [
  { name: 'shortages()', type: '() => { date, code, have, need }[]', desc: '目前人力不足的格子' },
  { name: 'warnings()', type: '() => RosterWarning[]', desc: '目前的規則提醒（休息不足、連續上班）' },
]

// ---- ChptShiftHandover ----
const hoShifts = ref([
  { id: 's1', label: '11/29 夜班', outgoing: '李大同', ackBy: '陳志豪', ackAt: Date.now() - 20 * 3600_000, note: '產出 4,820 片，達成率 96%。' },
  { id: 's2', label: '11/30 早班', outgoing: '陳志豪', ackBy: '林佳蓉', ackAt: Date.now() - 12 * 3600_000, note: '換線兩次，SMT-2 下午停機 35 分鐘。' },
  { id: 's3', label: '11/30 中班', outgoing: '林佳蓉', note: '' },
])
const hoItems = ref([
  { id: 'h1', category: 'equipment', title: 'SMT-2 吸嘴 #7 偶發拋料', detail: '已換吸嘴，待觀察一班', shiftId: 's1', createdBy: '李大同', priority: 'normal' },
  { id: 'h2', category: 'safety', title: '回焊爐出口護欄螺絲鬆脫', shiftId: 's1', createdBy: '李大同', priority: 'high' },
  { id: 'h3', category: 'material', title: '0402 電容 C102 剩 2 盤', detail: '已通知倉庫，預計明早到料', shiftId: 's2', createdBy: '陳志豪', priority: 'normal' },
  { id: 'h4', category: 'quality', title: 'AOI 誤判率偏高（QFN 腳）', detail: '程式待工程調整', shiftId: 's2', createdBy: '陳志豪', priority: 'normal', closedShiftId: 's3', closedBy: '林佳蓉', resolution: '工程已更新 AOI 程式 v2.3' },
  { id: 'h5', category: 'other', title: '月底盤點時間確認', shiftId: 's2', createdBy: '陳志豪', closedShiftId: 's2', closedBy: '陳志豪', resolution: '12/1 08:00' },
])
const hoLog = ref('')
function hoNewShift() {
  const n = hoShifts.value.length + 1
  hoShifts.value = [...hoShifts.value, { id: `s${n}`, label: `示範第 ${n} 班`, outgoing: '王小明', note: '' }]
  hoLog.value = `已開始「示範第 ${n} 班」：未結事項自動帶入`
}
const hoSample = `<ChptShiftHandover
  v-model="items"            // 所有交接事項（跨班次）
  v-model:shifts="shifts"    // 依時間排列，最後一班是目前這一班
  :user="currentUser"
  @add="(item) => api.saveItem(item)"
  @close="(item) => api.saveItem(item)"
  @acknowledge="(shift) => api.ackShift(shift)"
/>

// items：[{ id, category: 'equipment', title: 'SMT-2 吸嘴偶發拋料', shiftId: 's1', priority: 'high',
//          closedShiftId?: 's3', resolution?: '已換吸嘴' }]
// shifts：[{ id: 's1', label: '11/29 夜班', outgoing: '李大同', ackBy: '陳志豪', ackAt, note }]`
const hoProps = [
  { name: 'v-model', type: 'HandoverItem[]', def: '[]', desc: '所有交接事項；未結的會自動帶入之後的班次' },
  { name: 'shifts', type: 'HandoverShift[]', def: '—', desc: '班次（依時間排列，最後一班是目前這一班）；v-model:shifts 寫回簽收與交班說明' },
  { name: 'v-model:shiftId', type: 'string | null', def: '目前這一班', desc: '正在看的班次' },
  { name: 'user', type: 'string', def: "''", desc: '目前的使用者（登錄、結案時記錄）' },
  { name: 'now', type: 'number | string | Date', def: 'undefined', desc: '簽收時間；不給時用系統時間' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
]
const hoDataRows = [
  { name: 'HandoverItem', type: "{ id, category: 'safety' | 'quality' | 'equipment' | 'material' | 'other', title, detail?, priority?: 'high' | 'normal', shiftId, createdBy?, closedShiftId?, closedBy?, resolution? }", def: '—', desc: 'shiftId 是建立的班次；closedShiftId 是結案的班次' },
  { name: 'HandoverShift', type: '{ id, label, outgoing?, ackBy?, ackAt?, note? }', def: '—', desc: '有 ackBy 就是已簽收（鎖定）' },
  { name: 'handoverView(items, shifts, shiftId)', type: '→ HandoverView', def: '—', desc: '某一班的帶入 / 新增 / 結案、交給下一班的未結數與重要事項' },
  { name: 'handoverAge(item, shifts, asOfShiftId)', type: '→ number', def: '—', desc: '事項跨了幾個班次' },
]
const hoEvents = [
  { name: 'update:modelValue', params: '(items)', desc: '新增、結案、重新開啟' },
  { name: 'update:shifts', params: '(shifts)', desc: '交班說明、簽收' },
  { name: 'update:shiftId', params: '(id)', desc: '切換班次' },
  { name: 'add', params: '(item)', desc: '新增事項' },
  { name: 'close', params: '(item)', desc: '結案' },
  { name: 'acknowledge', params: '(shift)', desc: '接班人簽收' },
]
const hoMethods = [
  { name: 'add()', type: '() => HandoverItem | null', desc: '用目前表單的內容新增事項' },
  { name: 'view()', type: '() => HandoverView | null', desc: '目前這一班的檢視' },
]

// ---- ChptScheduler ----
const schedMonday = (() => {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  return d.getTime()
})()
const schedAt = (day, h, m = 0) => schedMonday + day * 86_400_000 + (h * 60 + m) * 60_000
const schedResources = [
  { id: 'smt1', name: 'SMT 一線', color: 'rgb(var(--t-chart-1))' },
  { id: 'smt2', name: 'SMT 二線', color: 'rgb(var(--t-chart-2))' },
  { id: 'aoi', name: 'AOI', color: 'rgb(var(--t-chart-3))' },
  { id: 'reflow', name: '迴焊爐', color: 'rgb(var(--t-chart-4))' },
]
const schedEvents = ref([
  { id: 'e1', title: '鋼板更換', start: schedAt(0, 8), end: schedAt(0, 9, 30), resource: 'smt1' },
  { id: 'e2', title: '新機種試產', start: schedAt(0, 9), end: schedAt(0, 12), resource: 'smt2' },
  { id: 'e3', title: 'AOI 程式調整', start: schedAt(0, 10), end: schedAt(0, 11), resource: 'aoi' },
  { id: 'e4', title: '爐溫量測', start: schedAt(1, 7, 30), end: schedAt(1, 8, 30), resource: 'reflow' },
  { id: 'e5', title: '吸嘴保養', start: schedAt(1, 13), end: schedAt(1, 15), resource: 'smt1' },
  { id: 'e6', title: '客戶稽核', start: schedAt(1, 14), end: schedAt(1, 16), resource: 'smt1' },
  { id: 'e7', title: '月保養（鎖定）', start: schedAt(2, 6), end: schedAt(2, 10), resource: 'reflow', locked: true },
  { id: 'e8', title: '換線 A→B', start: schedAt(3, 12), end: schedAt(3, 13), resource: 'smt2' },
  { id: 'e9', title: '夜班試跑', start: schedAt(4, 20), end: schedAt(5, 2), resource: 'smt1' },
])
const schedView = ref('week')
const schedByResource = ref(true)
const schedLog = ref('')
let schedSeq = 10
const schedTime = (t) => {
  const d = new Date(t)
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
function schedCreate({ start, end, resource }) {
  const id = `e${schedSeq++}`
  schedEvents.value = [...schedEvents.value, { id, title: `新預約 ${id}`, start, end, resource: resource ?? 'smt1' }]
  schedLog.value = `建立 ${schedTime(start)} – ${schedTime(end)}`
}
const schedSample = `<ChptScheduler
  v-model:events="events"
  v-model:view="view"
  :resources="machines"
  :day-start="6"
  :day-end="22"
  @create="({ start, end, resource }) => openBookingForm({ start, end, resource })"
  @change="({ event, previous, kind }) => save(event)"
  @delete="(e) => remove(e.id)"
/>

// events：{ id, title, start, end, resource?, color?, locked? }[]
// resources：{ id, name, color? }[]（日檢視依資源分欄）`
const schedProps = [
  { name: 'events', type: 'SchedEvent[]', def: '[]', desc: '事件（v-model:events；移動 / 調整後回傳新陣列）。拖到一半換成新的資料也可以：放下時照現在的算，拿著的那一個不見了就取消' },
  { name: 'view', type: "'week' | 'day'", def: "'week'", desc: '週 / 日檢視（v-model:view）' },
  { name: 'date', type: 'number | string | Date | null', def: 'null（今天）', desc: '顯示哪一天（週檢視為它所在的週；v-model:date）' },
  { name: 'resources', type: 'SchedResource[]', def: '[]', desc: '日檢視依資源分欄；週檢視用資源顏色' },
  { name: 'dayStart / dayEnd', type: 'number', def: '0 / 24', desc: '可見時段（時）' },
  { name: 'snapMinutes', type: 'number', def: '15', desc: '拖曳與鍵盤的吸附間隔（分鐘）' },
  { name: 'defaultDuration', type: 'number', def: '60', desc: '點一下空白處建立的預設長度（分鐘）' },
  { name: 'hourHeight', type: 'number', def: '48', desc: '一小時的高度（px）' },
  { name: 'height', type: 'number | string', def: '520', desc: '時間格最大高度（超過可捲動）' },
  { name: 'minColumnWidth', type: 'number', def: '96', desc: '每欄最小寬度（px；太窄時左右捲動，時間刻度固定在左側）' },
  { name: 'weekStartsOn', type: '0 | 1', def: '1', desc: '一週從星期日（0）或星期一（1）開始' },
  { name: 'initialHour', type: 'number', def: '8', desc: '一開始捲到幾點' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '「現在」（紅線與「今天」）；不給時用現在並每分鐘更新' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀：不能建立、移動、調整、刪除' },
]
const schedDataRows = [
  { name: 'SchedEvent', type: '{ id, title, start, end, resource?, color?, locked? }', def: '—', desc: 'start / end 可為毫秒、ISO 字串或 Date；locked 不能拖曳 / 調整 / 刪除' },
  { name: 'SchedResource', type: '{ id, name, color? }', def: '—', desc: '事件沒指定 color 時用資源顏色' },
]
const schedEmits = [
  { name: 'update:events', params: '(events: SchedEvent[])', desc: '移動或調整後的新陣列' },
  { name: 'update:view / update:date', params: "('week' | 'day') / (day: number)", desc: '切換檢視、上一段 / 下一段 / 今天' },
  { name: 'create', params: '({ start, end, resource? })', desc: '空白處拖曳或點擊；元件不會自己新增' },
  { name: 'change', params: "({ event, previous, kind: 'move' | 'resize' })", desc: '移動或調整一個事件' },
  { name: 'select', params: '(event: SchedEvent)', desc: '點選事件' },
  { name: 'delete', params: '(event: SchedEvent)', desc: '在事件上按 Delete / Backspace；由使用端刪除' },
]
const schedMethods = [
  { name: 'scrollToHour(h)', type: '(h: number) => void', desc: '捲到某個小時' },
  { name: 'goTo(date)', type: '(date: number) => void', desc: '跳到某天（所在的週）' },
  { name: 'conflicts', type: 'string[]', desc: '同一資源時間重疊的事件 id' },
]

// ---- ChptSortableList ----
const sortRoute = ref([
  { id: 'feed', label: '投料 / 備料', description: '固定第一步', locked: true },
  { id: 'print', label: '錫膏印刷', children: [{ id: 'spi', label: 'SPI 錫膏檢查', leaf: true }] },
  {
    id: 'mount',
    label: '貼片',
    children: [
      { id: 'hs', label: '高速機（小零件）', leaf: true },
      { id: 'gp', label: '泛用機（IC、連接器）', leaf: true },
    ],
  },
  { id: 'reflow', label: '迴焊', description: '十溫區、氮氣' },
  { id: 'aoi', label: '爐後 AOI' },
  { id: 'ict', label: 'ICT' },
  { id: 'pack', label: '包裝' },
])
const sortLog = ref('')
function sortOnChange({ item, to }) {
  sortLog.value = `${item.label} 移到${to.parentId ? '子步驟' : '主流程'}第 ${to.index + 1} 項`
}
const sortOrder = computed(() => {
  const out = []
  const walk = (list, prefix) => list.forEach((x, i) => (out.push(`${prefix}${i + 1}. ${x.label}`), walk(x.children ?? [], `${prefix}${i + 1}.`)))
  walk(sortRoute.value, '')
  return out.join('、')
})
const sortBacklog = ref([
  { id: 'wo-1031', label: 'WO-1031 主機板 A', description: '500 片．交期 11/27' },
  { id: 'wo-1032', label: 'WO-1032 電源板', description: '1,200 片．交期 11/28' },
  { id: 'wo-1035', label: 'WO-1035 LED 驅動板', description: '800 片．交期 11/29' },
  { id: 'wo-1036', label: 'WO-1036 主機板 B', description: '300 片．交期 12/01' },
])
const sortToday = ref([{ id: 'wo-1029', label: 'WO-1029 控制板', description: '進行中', locked: true }])
const sortLog2 = ref('')
const sortSample = `<ChptSortableList v-model="route" :max-depth="2" label="製程路線" @change="save" />

// 兩個清單互相拖曳：同一個 group
<ChptSortableList v-model="backlog" group="orders" :handle="false" />
<ChptSortableList v-model="today" group="orders" :handle="false" @add="({ item }) => schedule(item)" />

// 項目：{ id, label, description?, children?, locked?, leaf? }
// 自訂內容
<ChptSortableList v-model="steps">
  <template #item="{ item, depth }">{{ item.label }} <ChptTag>{{ item.station }}</ChptTag></template>
</ChptSortableList>`
const sortProps = [
  { name: 'modelValue', type: 'SortItem[]', def: '[]', desc: '項目（v-model）；巢狀時用 children。拖到一半換成新的資料也可以：放下時照現在的算，拿著的那一項不見了、鎖住了就取消' },
  { name: 'maxDepth', type: 'number', def: '1', desc: '最多幾層（1 = 平面清單）' },
  { name: 'indent', type: 'number', def: '24', desc: '每層縮排（px），也是拖曳時左右換層的距離' },
  { name: 'handle', type: 'boolean', def: 'true', desc: '只能用把手拖；false 時整列都可以拖（手指要先按住一下）' },
  { name: 'group', type: 'string', def: "''", desc: '同名的清單之間可以互相拖曳' },
  { name: 'put', type: 'boolean', def: 'true', desc: '接受從同 group 的其他清單拖進來' },
  { name: 'canDrop', type: '(item, parent) => boolean', def: 'null', desc: '自訂規則：能不能放到 parent 底下（null 為最上層）' },
  { name: 'label', type: 'string', def: '語系', desc: '清單名稱（螢幕閱讀器）' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有項目時的文字' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用拖曳' },
]
const sortItemRows = [
  { name: 'id / label', type: 'string', def: '—', desc: '唯一 id 與顯示文字' },
  { name: 'description', type: 'string', def: '—', desc: '次要說明' },
  { name: 'children', type: 'SortItem[]', def: '—', desc: '子項（maxDepth > 1）' },
  { name: 'locked', type: 'boolean', def: 'false', desc: '固定不動（不能拖，鍵盤也不能拿起）' },
  { name: 'leaf', type: 'boolean', def: 'false', desc: '不能有子項' },
]
const sortEvents = [
  { name: 'update:modelValue', params: '(items: SortItem[])', desc: '放下後的新陣列' },
  { name: 'change', params: '({ item, from, to })', desc: '在清單內移動；from / to 為 { parentId, index }' },
  { name: 'add', params: '({ item, from, to })', desc: '從同 group 的其他清單拖進來' },
  { name: 'remove', params: '({ item, from, to })', desc: '拖到同 group 的其他清單' },
]
const sortSlots = [{ name: 'item', params: '{ item, depth, dragging, grabbed }', desc: '自訂每一項的內容（預設為 label 與 description）' }]
const sortMethods = [
  { name: 'toggle(id)', type: '(id: string) => void', desc: '收合 / 展開' },
  { name: 'expandAll() / collapseAll()', type: '() => void', desc: '全部展開 / 收合' },
  { name: 'isDescendant(ancestorId, id)', type: '(a: string, b: string) => boolean', desc: 'b 是否在 a 底下（含自己）' },
]

// ---- ChptCommentThread ----
const cmtPeople = [
  { id: 'u01', name: '王小明', description: 'SMT 一線．領班' },
  { id: 'u02', name: '陳怡君', description: '品保．IPQC' },
  { id: 'u03', name: '林志豪', description: '設備課' },
  { id: 'u04', name: '黃淑芬', description: '生管' },
]
const cmtUserId = ref('u01')
const cmtUserOptions = cmtPeople.slice(0, 2).map((p) => ({ label: `以 ${p.name} 登入`, value: p.id }))
const cmtUser = computed(() => {
  const p = cmtPeople.find((x) => x.id === cmtUserId.value)
  return { id: p.id, name: p.name }
})
const cmtModerator = ref(false)
const cmtTriggers = [{ char: '@', label: '人員', options: cmtPeople.map((p) => ({ id: p.id, label: p.name, description: p.description })) }]
const cmtAgo = (min) => Date.now() - min * 60_000
const cmtAuthor = (id) => ({ id, name: cmtPeople.find((p) => p.id === id).name })
const cmtItems = ref([
  {
    id: 'c1',
    author: cmtAuthor('u02'),
    body: '迴焊爐 A 第 7 區從 13:20 開始偏高，目前 236 °C（設定 230）。@[林志豪](u03) 麻煩確認加熱器與熱電偶。',
    createdAt: cmtAgo(180),
    attachments: [
      { name: '爐溫曲線_1125.png', size: 248_000 },
      { name: '異常單 A-1125-03.pdf', size: 1_320_000 },
    ],
    replies: [
      { id: 'c1r1', author: cmtAuthor('u03'), body: '第 7 區熱電偶接頭鬆動，已重新鎖緊，溫度回到 231 °C。', createdAt: cmtAgo(95) },
      { id: 'c1r2', author: cmtAuthor('u01'), body: '這段時間的產品要不要隔離？@[陳怡君](u02)', createdAt: cmtAgo(40), editedAt: cmtAgo(38) },
    ],
  },
  {
    id: 'c2',
    author: cmtAuthor('u04'),
    body: '受影響工單 WO-1031、WO-1032，已先暫停出貨。',
    createdAt: cmtAgo(60 * 26),
    resolved: true,
    resolvedBy: cmtAuthor('u02'),
    replies: [{ id: 'c2r1', author: cmtAuthor('u02'), body: '抽驗 32 片外觀與 X-ray 都正常，可以放行。', createdAt: cmtAgo(60 * 25) }],
  },
  { id: 'c3', author: cmtAuthor('u01'), body: '交接：夜班請每小時記錄一次第 7 區溫度。', createdAt: cmtAgo(2) },
])
const cmtLog = ref('')
const cmtSample = `<ChptCommentThread
  v-model="comments"
  :current-user="{ id: me.id, name: me.name }"
  :triggers="[{ char: '@', options: people, label: '人員' }]"
  title="異常 #A-1125-03 討論"
  @create="({ comment, parentId, mentions }) => api.post(comment, parentId).then(() => notify(mentions))"
  @edit="({ comment, addedMentions }) => api.update(comment).then(() => notify(addedMentions))"
  @remove="({ comment }) => api.remove(comment.id)"
  @resolve="({ comment, resolved }) => api.resolve(comment.id, resolved)"
/>

// comments：{ id, author: { id, name, avatar? }, body, createdAt, editedAt?, resolved?, resolvedBy?, replies?, attachments? }[]`
const cmtProps = [
  { name: 'modelValue', type: 'CommentItem[]', def: '[]', desc: '留言（v-model）；回覆放在 replies' },
  { name: 'currentUser', type: '{ id, name, avatar? } | null', def: 'null', desc: '目前登入的人；沒給時只能看' },
  { name: 'triggers', type: 'MentionTrigger[]', def: "[{ char: '@' }]", desc: '提及的來源（同 ChptMentionInput）' },
  { name: 'moderator', type: 'boolean', def: 'false', desc: '可以編輯 / 刪除別人的留言' },
  { name: 'order', type: "'oldest' | 'newest'", def: "'oldest'", desc: '最上層的排序（回覆一律由舊到新）' },
  { name: 'maxLength', type: 'number | null', def: '1000', desc: '每則字數上限' },
  { name: 'title / placeholder / emptyText', type: 'string', def: '語系', desc: '標題（預設「N 則留言」）／輸入提示／沒有留言時的文字' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '相對時間的「現在」；不給時用現在並每分鐘更新' },
  { name: 'idFactory', type: '() => string', def: '自動產生', desc: '新留言的 id' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀' },
]
const cmtItemRows = [
  { name: 'id / author / body', type: 'string / { id, name, avatar? } / string', def: '—', desc: 'body 為提及標記字串' },
  { name: 'createdAt / editedAt', type: 'number | string | Date', def: '—', desc: '建立／最後編輯時間' },
  { name: 'resolved / resolvedBy', type: 'boolean / CommentAuthor', def: 'false', desc: '最上層留言的已解決狀態與標記的人' },
  { name: 'replies', type: 'CommentItem[]', def: '[]', desc: '回覆（只有一層）' },
  { name: 'attachments', type: '{ name, url?, size? }[]', def: '[]', desc: '附件（有 url 時可以點開）' },
  { name: 'deleted', type: 'boolean', def: 'false', desc: '已刪除但還有回覆時的佔位（元件自己設定）' },
]
const cmtEvents = [
  { name: 'update:modelValue', params: '(items: CommentItem[])', desc: '任何改動後的新陣列' },
  { name: 'create', params: '({ comment, parentId, mentions })', desc: '新增留言或回覆；mentions 為內容裡的提及' },
  { name: 'edit', params: '({ comment, before, addedMentions })', desc: '編輯；addedMentions 為新加的提及' },
  { name: 'remove', params: '({ comment, parentId })', desc: '刪除' },
  { name: 'resolve', params: '({ comment, resolved })', desc: '標記為已解決／重新開啟' },
]
const cmtMethods = [
  { name: 'count', type: 'number', desc: '留言總數（含回覆）' },
  { name: 'reply(id)', type: '(id: string) => void', desc: '開始回覆某一則（例如從通知連過來）' },
]

// ---- ChptFishbone ----
const fishEditable = ref(true)
const fishShowOutline = ref(false)
const fishSelected = ref(null)
const fishData = ref({
  problem: 'SMT 二線 QFP 錫橋不良率 1.8%（目標 < 0.3%）',
  categories: [
    { id: 'man', label: '人員', causes: [
      { id: 'm1', text: '新進作業員未依 SOP 擦拭鋼板', verified: true },
      { id: 'm2', text: '換線時未確認刮刀壓力', children: [{ id: 'm2a', text: '換線檢查表沒有這一項' }] },
    ] },
    { id: 'machine', label: '機器', causes: [
      { id: 'k1', text: '印刷機刮刀磨損', primary: true, verified: true, note: '量測刃口 0.3 mm 缺口', children: [
        { id: 'k1a', text: '刮刀更換週期過長', children: [{ id: 'k1a1', text: 'PM 計畫沿用舊機型' }] },
      ] },
      { id: 'k2', text: '迴焊爐第 5 區溫度偏高', ruledOut: true, note: 'Profile 量測正常' },
    ] },
    { id: 'material', label: '材料', causes: [
      { id: 't1', text: '錫膏回溫時間不足', verified: true },
      { id: 't2', text: 'PCB 防焊開窗過大' },
    ] },
    { id: 'method', label: '方法', causes: [
      { id: 'h1', text: '鋼板開孔比 1:1，未內縮', primary: true },
      { id: 'h2', text: '擦拭頻率每 10 片一次' },
    ] },
    { id: 'environment', label: '環境', causes: [{ id: 'e1', text: '夏季濕度 65%RH 偏高' }] },
    { id: 'measurement', label: '量測', causes: [{ id: 'q1', text: 'SPI 體積上限設太寬', children: [{ id: 'q1a', text: '沿用前一版程式' }] }] },
  ],
})
const fishOutline = computed(() => fishboneOutline(fishData.value))
const fishSample = `<ChptFishbone v-model="analysis" editable />

// analysis：
{
  problem: 'SMT 二線 QFP 錫橋不良率 1.8%',
  categories: [
    { id: 'machine', label: '機器', causes: [
      { id: 'k1', text: '印刷機刮刀磨損', primary: true, verified: true, note: '刃口 0.3 mm 缺口',
        children: [{ id: 'k1a', text: '刮刀更換週期過長' }] },
    ] },
    …
  ],
}

// 輸出文字大綱（貼到 8D 報告）
fishboneOutline(analysis)`
const fishProps = [
  { name: 'modelValue', type: 'FishboneData', def: '5M1E 空白分類', desc: '問題、分類與原因（v-model）' },
  { name: 'editable', type: 'boolean', def: 'false', desc: '可以在圖上新增、編輯、標記、刪除' },
  { name: 'maxHeight', type: 'number', def: '0', desc: '外框最大高度（0 = 不限制）' },
  { name: 'rowHeight / branchWidth', type: 'number', def: '24 / 170', desc: '每列原因的高度／第一層原因線的長度' },
  { name: 'label', type: 'string', def: "''", desc: '魚骨圖名稱（螢幕閱讀器）' },
]
const fishDataRows = [
  { name: 'FishboneData', type: '{ problem, categories: FishCategory[] }', def: '—', desc: 'FishCategory：{ id, label, causes: FishCause[] }' },
  { name: 'FishCause', type: '{ id, text, verified?, primary?, ruledOut?, note?, children? }', def: '—', desc: '最多 3 層；note 會出現在滑過提示與大綱裡' },
]
const fishEvents = [
  { name: 'update:modelValue', params: '(value: FishboneData)', desc: '新增、編輯、標記、刪除' },
  { name: 'select', params: '(id: string | null)', desc: '選取分類或原因' },
]
const fishMethods = [
  { name: 'value() / outline()', type: '() => FishboneData / string', desc: '目前的資料／文字大綱' },
  { name: 'addCause(parentId, text)', type: '(parentId, text) => string | null', desc: '新增原因（parentId 為分類或原因 id），回傳新 id' },
  { name: 'updateCause(id, patch) / removeCause(id)', type: '(id, patch?) => void', desc: '修改或標記／刪除原因' },
  { name: 'select(id)', type: '(id: string | null) => void', desc: '選取' },
]

// ---- ChptFmeaTable ----
const fmeaEditable = ref(true)
const fmeaRows = ref([
  {
    id: 'p1', item: '錫膏印刷', failureMode: '錫膏量不足', effect: '空焊、功能失效', special: 'SC', severity: 8,
    cause: '鋼板開孔堵塞', prevention: '每 5 片自動擦拭鋼板', occurrence: 6, detectionControl: 'SPI 全檢', detection: 3,
    actions: [{ id: 'a1', text: '擦拭改為每 3 片並加真空', owner: '林工程師', due: '2026-12-05', done: false }],
  },
  {
    id: 'p2', item: '錫膏印刷', failureMode: '印刷偏移', effect: '錫橋短路', severity: 7,
    cause: '基板定位銷磨損', prevention: '定位銷每月點檢', occurrence: 4, detectionControl: 'SPI 全檢', detection: 3,
    actions: [{ id: 'a2', text: '定位銷改為每週點檢', owner: '陳組長', due: '2026-11-20', done: false }],
  },
  {
    id: 'p3', item: '零件置件', failureMode: '極性反向', effect: '產品燒毀', special: 'CC', severity: 10,
    cause: '料捲方向放錯', prevention: '上料掃描防錯', occurrence: 3, detectionControl: 'AOI 極性檢查', detection: 4,
    actions: [{ id: 'a3', text: 'AOI 加入極性點辨識', owner: '王工程師', due: '2026-11-15', done: true }],
    revised: { severity: 10, occurrence: 2, detection: 2 },
  },
  {
    id: 'p4', item: '迴焊', failureMode: '冷焊', effect: '焊點強度不足', severity: 6,
    cause: '爐溫曲線偏低', prevention: '每日量測爐溫', occurrence: 3, detectionControl: '目視抽檢', detection: 7,
  },
  {
    id: 'p5', item: '清潔', failureMode: '助焊劑殘留', effect: '外觀不良', severity: 3,
    cause: '清洗時間不足', prevention: '作業標準書', occurrence: 4, detectionControl: '目視全檢', detection: 5,
  },
])
const fmeaSample = `<ChptFmeaTable v-model="rows" editable :threshold="100" filename="pfmea" />

// rows：FmeaRow[]
const rows = ref([
  {
    id: 'p1', item: '錫膏印刷', failureMode: '錫膏量不足', effect: '空焊',
    severity: 8, cause: '鋼板開孔堵塞', occurrence: 6, detectionControl: 'SPI 全檢', detection: 3,
    actions: [{ id: 'a1', text: '擦拭改為每 3 片', owner: '林', due: '2026-12-05', done: false }],
    revised: null, // 對策完成後重新評分：{ severity, occurrence, detection }
  },
])

// 也可以直接算：fmeaRpn(row)、fmeaActionPriority(row)、fmeaSummary(rows, { threshold: 100 })`
const fmeaProps = [
  { name: 'modelValue', type: 'FmeaRow[]', def: '[]', desc: 'FMEA 項目（v-model）' },
  { name: 'editable', type: 'boolean', def: 'false', desc: '評分下拉、展開後編輯文字與對策、新增 / 刪除項目' },
  { name: 'title', type: 'string', def: "''", desc: '標題（也是表格區域的名稱）' },
  { name: 'threshold', type: 'number', def: '100', desc: 'RPN 達此值時標紅；Infinity 表示不用 RPN 門檻' },
  { name: 'today', type: 'number | string | Date', def: '現在', desc: '判斷對策逾期的「今天」' },
  { name: 'defaultSort', type: "'none' | 'ap' | 'rpn' | 'severity'", def: "'none'", desc: '初始排序' },
  { name: 'maxHeight', type: 'number', def: '—', desc: '表格最大高度（px），超過時捲動、表頭固定' },
  { name: 'filename', type: 'string', def: "'fmea'", desc: '匯出 CSV 的檔名（不含副檔名）' },
]
const fmeaDataRows = [
  { name: 'FmeaRow', type: '{ id, item, failureMode, effect?, cause?, prevention?, detectionControl?, severity, occurrence, detection, special?, actions?, revised? }', def: '—', desc: "special：'CC' 關鍵 / 'SC' 重要；revised：改善後的 { severity, occurrence, detection }" },
  { name: 'FmeaAction', type: '{ id, text, owner?, due?, done? }', def: '—', desc: 'due 可以是 YYYY-MM-DD、epoch ms 或 Date' },
]
const fmeaEvents = [
  { name: 'update:modelValue', params: '(rows: FmeaRow[])', desc: '評分、文字、對策、重新評分、新增或刪除項目' },
]
const fmeaMethods = [
  { name: 'addRow(partial?)', type: '(partial?: Partial<FmeaRow>) => Promise<FmeaRow>', desc: '新增一列並展開、聚焦（會清掉篩選）' },
  { name: 'exportCsv(filename?)', type: '(filename?: string) => void', desc: '匯出目前篩選與排序後的列' },
  { name: 'expandAll() / collapseAll()', type: '() => void', desc: '展開 / 收合全部詳細內容' },
]

// ---- ChptControlPlan ----
const cpReadonly = ref(false)
const cpRows = ref([
  { id: 'c1', process: '10 錫膏印刷', characteristic: '錫膏厚度', kind: 'product', special: 'SC', spec: '120 ± 20 µm', method: 'SPI 3D 量測', sampleSize: '全數', frequency: '每片', control: 'SPI 自動判定 + X̄-R', reaction: '停線、擦拭鋼板、重新印刷並通知工程', fmeaId: 'p1' },
  { id: 'c2', process: '10 錫膏印刷', characteristic: '刮刀壓力', kind: 'process', spec: '6 ± 0.5 kg', method: '設備參數', sampleSize: '1', frequency: '每班開線', control: '開線點檢表', reaction: '調整至規格內' },
  { id: 'c3', process: '20 零件置件', characteristic: '零件極性', kind: 'product', special: 'CC', spec: '依 BOM 極性標示', method: 'AOI', sampleSize: '全數', frequency: '每片', control: '上料掃描防錯 + AOI', reaction: '', fmeaId: 'p3' },
  { id: 'c4', process: '30 迴焊', characteristic: '爐溫曲線', kind: 'process', spec: '峰值 245 ± 5 °C', method: '爐溫測試板', sampleSize: '1', frequency: '', control: '爐溫曲線記錄' },
])
const cpSample = `<ChptControlPlan
  v-model="rows"        // [{ id, process: '10 錫膏印刷', characteristic, kind, special, spec, method, sampleSize, frequency, control, reaction, fmeaId? }]
  :fmea="pfmeaRows"     // ChptFmeaTable 的資料：檢查高風險項目是否都有管制
  :rpn-threshold="100"
  phase="production"
/>`
const cpProps = [
  { name: 'modelValue', type: 'ControlPlanRow[]', def: '[]', desc: '控制計畫（v-model）' },
  { name: 'fmea', type: 'FmeaRow[] | null', def: 'null', desc: 'FMEA 資料；給了就檢查高風險項目的涵蓋並可帶入' },
  { name: 'rpnThreshold', type: 'number', def: '100', desc: 'RPN 達到這個值算高風險（AP = H 或標了特殊特性也算）' },
  { name: 'phase', type: "'prototype' | 'prelaunch' | 'production' | null", def: 'null', desc: '階段：原型、試產、量產' },
  { name: 'partNo', type: 'string', def: '—', desc: '料號 / 產品' },
  { name: 'issueLimit', type: 'number', def: '8', desc: '問題清單最多顯示幾筆' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const cpDataRows = [
  { name: 'ControlPlanRow', type: '{ id, process, characteristic, kind?, special?, spec?, method?, sampleSize?, frequency?, control?, reaction?, fmeaId? }', def: '—', desc: '同一 process 的列合併顯示；fmeaId 對應 FMEA 列' },
  { name: 'validateControlPlan(rows)', type: '→ ControlPlanIssue[]', def: '—', desc: '沒有特性、產品特性沒有規格、沒有量測方法或頻率、特殊特性沒有反應計畫' },
  { name: 'fmeaCoverage(rows, fmea, rpnThreshold?)', type: '→ { uncovered, highRisk, covered }', def: '—', desc: '高風險 FMEA 列的涵蓋情形' },
  { name: 'controlRowFromFmea(fmeaRow, id)', type: '→ ControlPlanRow', def: '—', desc: '由 FMEA 列帶出一列管制' },
]
const cpEvents = [{ name: 'update:modelValue', params: '(rows)', desc: '編輯、新增、刪除、移動、帶入' }]
const cpMethods = [
  { name: 'issues()', type: '() => ControlPlanIssue[]', desc: '問題清單' },
  { name: 'coverage()', type: '() => FmeaCoverage', desc: 'FMEA 涵蓋' },
]

// ---- ChptLabelDesigner ----
const labelRef = ref(null)
const labelPreview = ref(false)
const labelShowZpl = ref(false)
const labelFields = ['partNo', 'partName', 'lotNo', 'qty', 'date', 'customer']
const labelFieldLabels = { partNo: '料號', partName: '品名', lotNo: '批號', qty: '數量', date: '日期', customer: '客戶' }
const labelRecords = [
  { partNo: 'PCB-A1024-R3', partName: '主機板 Rev.3', lotNo: 'L2611-0042', qty: 200, date: '2026-11-26', customer: 'ACME' },
  { partNo: 'PCB-A1024-R3', partName: '主機板 Rev.3', lotNo: 'L2611-0043', qty: 180, date: '2026-11-26', customer: 'ACME' },
  { partNo: 'PWR-5V-2A', partName: '電源板', lotNo: 'L2611-0101', qty: 500, date: '2026-11-27', customer: 'Globex' },
]
const labelRecordIdx = ref(0)
const labelRecordOptions = labelRecords.map((r, i) => ({ label: r.lotNo, value: i }))
const labelDoc = ref({
  width: 100,
  height: 60,
  dpi: 203,
  elements: [
    { id: 'frame', type: 'rect', x: 1, y: 1, w: 98, h: 58, thickness: 0.4, radius: 1.5, locked: true },
    { id: 'cust', type: 'text', x: 4, y: 3, w: 60, h: 7, text: '{{customer}}', fontSize: 16, bold: true },
    { id: 'date', type: 'text', x: 64, y: 3, w: 32, h: 7, text: '{{date}}', fontSize: 9, align: 'right' },
    { id: 'hr', type: 'line', x: 3, y: 11, w: 94, h: 0.5, thickness: 0.3 },
    { id: 'pn-l', type: 'text', x: 4, y: 13, w: 14, h: 5, text: 'P/N', fontSize: 8 },
    { id: 'pn', type: 'text', x: 18, y: 13, w: 52, h: 5, text: '{{partNo}}', fontSize: 11, bold: true },
    { id: 'name', type: 'text', x: 18, y: 18.5, w: 52, h: 5, text: '{{partName}}', fontSize: 9 },
    { id: 'pn-bc', type: 'barcode', x: 4, y: 24, w: 62, h: 12, value: '{{partNo}}', format: 'code128', showText: false },
    { id: 'lot-l', type: 'text', x: 4, y: 38, w: 14, h: 5, text: 'LOT', fontSize: 8 },
    { id: 'lot', type: 'text', x: 18, y: 38, w: 30, h: 5, text: '{{lotNo}}', fontSize: 11, bold: true },
    { id: 'qty', type: 'text', x: 48, y: 38, w: 20, h: 5, text: 'Q\'TY {{qty}}', fontSize: 10, align: 'right' },
    { id: 'lot-bc', type: 'barcode', x: 4, y: 44, w: 62, h: 12, value: '{{lotNo}}', format: 'code128', showText: true },
    { id: 'qr', type: 'qrcode', x: 72, y: 16, w: 24, h: 24, value: '{{partNo}};{{lotNo}};{{qty}}', level: 'M' },
    { id: 'note', type: 'text', x: 70, y: 44, w: 28, h: 10, text: 'MADE IN\nTAIWAN', fontSize: 8, align: 'center' },
  ],
})
const labelZpl = computed(() => labelToZpl(labelDoc.value, labelRecords[labelRecordIdx.value]))
const labelSample = `<ChptLabelDesigner
  v-model="layout"                 // 版面 JSON：{ width, height, dpi, elements: [...] }
  :data="{ lotNo: 'L2611-0042', partNo: 'PCB-A1024-R3', qty: 200 }"
  :fields="['partNo', 'lotNo', 'qty', 'date']"
  :field-labels="{ partNo: '料號', lotNo: '批號', qty: '數量', date: '日期' }"
/>

// 列印多筆、輸出給標籤機
labelRef.value.print(records)               // 每筆一張
labelRef.value.toZpl(record)                // ZPL II 字串，送到 Zebra（9100 埠或驅動程式）
const png = await labelRef.value.exportPng(record, 300)   // 300 dpi`
const labelProps = [
  { name: 'modelValue', type: 'LabelDoc', def: '60 × 40 mm 空白', desc: '版面（v-model）' },
  { name: 'data', type: 'Record<string, unknown> | null', def: 'null', desc: '欄位資料：設計時顯示、預覽 / 列印 / 匯出時代入；沒有的欄位設計時顯示原樣' },
  { name: 'fields / fieldLabels', type: 'string[] / Record<string, string>', def: '[] / {}', desc: '「插入欄位」選單的欄位與名稱' },
  { name: 'preview', type: 'boolean', def: 'false', desc: '預覽模式（v-model:preview）：代入資料、隱藏格線與選取框' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀（只能看、預覽與輸出）' },
  { name: 'grid / showGrid / snap', type: 'number / boolean / boolean', def: '1 / true / true', desc: '格線間距（mm）／顯示格線／貼齊其他元素與標籤' },
  { name: 'showPanel / allowImages', type: 'boolean', def: 'true / true', desc: '顯示屬性面板／可以放圖片' },
  { name: 'height', type: 'number', def: '420', desc: '畫布高度（px）' },
  { name: 'exportName / label', type: 'string', def: "'label' / ''", desc: '下載檔名／設計器名稱（螢幕閱讀器）' },
]
const labelDataRows = [
  { name: 'LabelDoc', type: '{ width, height, dpi?, elements }', def: '—', desc: '寬高為 mm；dpi 給 PNG 與 ZPL 用（203 / 300 / 600）' },
  { name: 'LabelElement', type: '{ id, type, x, y, w, h, rotation?, locked?, … }', def: '—', desc: "type：'text'（text, fontSize pt, bold, align）、'barcode'（value, format, showText）、'qrcode'（value, level）、'line' / 'rect'（thickness, radius, fill）、'image'（src）" },
]
const labelEvents = [
  { name: 'update:modelValue', params: '(doc: LabelDoc)', desc: '版面改變（拖曳結束時送一次）' },
  { name: 'update:preview', params: '(preview: boolean)', desc: '切換預覽' },
  { name: 'select', params: '(ids: string[])', desc: '選取的元素' },
]
const labelMethods = [
  { name: 'toSvg(data?) / printHtml(records?)', type: '(…) => string', desc: 'SVG 字串（寬高以 mm）／列印用的 HTML（每筆一頁）' },
  { name: 'exportPng(data?, dpi?)', type: '(…) => Promise<Blob | null>', desc: '依 DPI 輸出 PNG' },
  { name: 'print(records?)', type: '(records?) => void', desc: '列印（每筆資料一張）' },
  { name: 'toZpl(data?)', type: '(data?) => string', desc: 'ZPL II（Zebra 標籤機）' },
  { name: 'undo() / redo() / select(ids) / addElement(type)', type: '…', desc: '復原／重做／選取／新增元素' },
]

// ---- ChptValueStreamMap ----
const vsmDemand = ref(600)
const vsmSelected = ref(null)
const vsmProcesses = [
  { id: 'smt', name: 'SMT 置件', cycleTime: 38, changeover: 45, uptime: 85, operators: 2, scrap: 0.8, inventoryBefore: { qty: 4200 } },
  { id: 'reflow', name: '回焊', cycleTime: 30, changeover: 20, uptime: 95, operators: 1, inventoryBefore: { qty: 120 }, flowIn: 'fifo' },
  { id: 'dip', name: '手插件', cycleTime: 52, changeover: 10, uptime: 98, operators: 4, scrap: 1.5, inventoryBefore: { qty: 900 } },
  { id: 'test', name: '功能測試', cycleTime: 41, changeover: 5, uptime: 90, operators: 2, scrap: 2.0, inventoryBefore: { qty: 300 }, flowIn: 'pull' },
  { id: 'pack', name: '包裝', cycleTime: 25, operators: 1, inventoryBefore: { qty: 600 } },
]
const vsmSample = `<ChptValueStreamMap
  v-model:selected="selected"
  supplier="PCB 供應商"
  control="MRP / 生管"
  :customer="{ name: '組裝廠', demand: 600, availableTime: 27000 }"
  :processes="processes"
  :finished-goods="{ qty: 1800 }"
/>

const processes = [
  { id: 'smt', name: 'SMT 置件', cycleTime: 38, changeover: 45, uptime: 85, operators: 2, inventoryBefore: { qty: 4200 } },
  { id: 'reflow', name: '回焊', cycleTime: 30, inventoryBefore: { qty: 120 }, flowIn: 'fifo' },
  { id: 'test', name: '功能測試', cycleTime: 41, inventoryBefore: { days: 0.5 }, flowIn: 'pull' },
]

// 只要數字：vsmMetrics(processes, customer, finishedGoods)
// → { takt, leadTimeDays, valueAddedSeconds, pce, bottleneck, overTakt, steps }`
const vsmProps = [
  { name: 'processes', type: 'VsmProcess[]', def: '—', desc: '工站（依流程順序），每站可帶前面的庫存與物流方式' },
  { name: 'customer', type: 'VsmCustomer', def: '—', desc: '客戶：每日需求與可用時間（算節拍）' },
  { name: 'supplier', type: 'string', def: "''", desc: '供應商名稱' },
  { name: 'control', type: 'string', def: "''", desc: '生產管理方塊的文字；不給時不顯示' },
  { name: 'finishedGoods', type: 'VsmInventory | null', def: 'null', desc: '成品庫存' },
  { name: 'title', type: 'string', def: "''", desc: '標題（也是捲動區域的名稱）' },
  { name: 'selected', type: 'string | null', def: '—', desc: '選取的工站 id（v-model:selected；不給時元件自己記）' },
]
const vsmDataRows = [
  { name: 'VsmProcess', type: '{ id, name, cycleTime, changeover?, uptime?, operators?, scrap?, inventoryBefore?, flowIn? }', def: '—', desc: "cycleTime 秒、changeover 分鐘、uptime / scrap 百分比；flowIn：'push' | 'pull' | 'fifo'" },
  { name: 'VsmCustomer', type: '{ name, demand, availableTime? }', def: '—', desc: 'demand：件 / 天；availableTime：每日可用秒數（預設 27000）' },
  { name: 'VsmInventory', type: '{ qty?, days? }', def: '—', desc: '有 days 時直接用，否則以 qty ÷ 每日需求換算' },
]
const vsmEvents = [
  { name: 'update:selected', params: '(id: string | null)', desc: '點工站選取；再點一次取消' },
  { name: 'select', params: '(process: VsmProcess | null)', desc: '同上，帶完整工站資料' },
]
const vsmMethods = [
  { name: 'metrics()', type: '() => VsmMetrics', desc: '節拍、前置時間、加值時間、流程效率、瓶頸與超過節拍的工站' },
]

// ---- ChptSkillMatrix ----
const smSkills = [
  { id: 'print', name: '錫膏印刷', group: 'SMT', required: 3 },
  { id: 'mount', name: '貼片機操作', group: 'SMT', required: 4 },
  { id: 'reflow', name: '回焊爐', group: 'SMT', required: 2 },
  { id: 'aoi', name: 'AOI 判讀', group: 'SMT', required: 3 },
  { id: 'dip', name: '手插件', group: '後段', required: 3 },
  { id: 'solder', name: '手焊', group: '後段', required: 2 },
  { id: 'ict', name: 'ICT 測試', group: '測試', required: 2 },
  { id: 'fct', name: '功能測試', group: '測試', required: 2 },
  { id: 'pack', name: '包裝', group: '後段' },
]
const smPersons = [
  ['A01', '陳小明', '早班'], ['A02', '林美華', '早班'], ['A03', '王大偉', '早班'], ['A04', '張雅婷', '早班'], ['A05', '李志強', '早班'],
  ['B01', '黃淑芬', '中班'], ['B02', '吳建宏', '中班'], ['B03', '劉怡君', '中班'], ['B04', '蔡宗翰', '中班'],
  ['C01', '楊佩珊', '夜班'], ['C02', '許家豪', '夜班'], ['C03', '鄭雅雯', '夜班'],
].map(([id, name, team]) => ({ id, name, team }))
const smDay = 86_400_000
let smSeed = 5
const smRand = () => ((smSeed = (smSeed * 1103515245 + 12345) % 2147483648) / 2147483648)
const smMatrix = ref(
  Object.fromEntries(
    smPersons.map((p) => [
      p.id,
      Object.fromEntries(
        smSkills
          .map((s) => {
            const level = Math.min(4, Math.floor(smRand() * 5.4))
            if (!level) return null
            const r = smRand()
            const expiresAt = r < 0.08 ? Date.now() - 10 * smDay : r < 0.18 ? Date.now() + 12 * smDay : r < 0.6 ? Date.now() + 200 * smDay : null
            return [s.id, expiresAt ? { level, expiresAt } : { level }]
          })
          .filter(Boolean)
      ),
    ])
  )
)
const smLog = ref('')
const smSample = `<ChptSkillMatrix
  v-model:matrix="matrix"
  :persons="[{ id: 'A01', name: '陳小明', team: '早班' }, …]"
  :skills="[{ id: 'mount', name: '貼片機操作', group: 'SMT', required: 4 }, …]"
  :qualify-level="3"
  :warn-days="30"
  @change="({ person, skill, to }) => api.saveSkill(person.id, skill.id, to)"
/>

// matrix：人員 id → 技能 id → { level: 0–4, expiresAt? }
{ A01: { mount: { level: 4, expiresAt: '2027-03-31' }, aoi: { level: 2 } } }`
const smProps = [
  { name: 'persons', type: '{ id, name, team? }[]', def: '—', desc: '人員；team 可篩選（班別 / 組別）' },
  { name: 'skills', type: '{ id, name, group?, required? }[]', def: '—', desc: '技能；group 分區表頭；required 至少要幾個合格的人（低於時標紅）' },
  { name: 'v-model:matrix', type: 'Record<personId, Record<skillId, { level, expiresAt? }>>', def: '{}', desc: '等級 0–4（未訓練 / 訓練中 / 指導下作業 / 可獨立作業 / 可教導他人）與證照期限' },
  { name: 'qualifyLevel', type: 'number', def: '3', desc: '等級 ≥ 這個值且證照未過期才算合格' },
  { name: 'warnDays', type: 'number', def: '30', desc: '證照幾天內到期要提醒' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計算效期用的現在時間' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看' },
  { name: 'maxHeight', type: 'number | null', def: 'null', desc: '表格最大高度；超過時捲動，表頭與合格人數列固定' },
]
const smEvents = [
  { name: 'update:matrix', params: '(matrix)', desc: '調整等級後的矩陣' },
  { name: 'change', params: '({ person, skill, from, to })', desc: '某人某技能的等級改變（存檔用）' },
]
const smMethods = [
  { name: 'summary', type: 'SkillMatrixSummary', desc: '人力足夠的技能數、多能工人數、即將到期 / 已過期證照數' },
  { name: 'coverage', type: 'SkillCoverage[]', desc: '每個技能的合格人數與缺額' },
]
// ---- DefectAnnotator ----
/** 範例用的 PCB 示意圖（SVG） */
const pcbSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
<rect width="640" height="400" rx="16" fill="#14532d"/><rect x="8" y="8" width="624" height="384" rx="12" fill="#166534"/>
<g fill="#facc15"><circle cx="30" cy="30" r="9"/><circle cx="610" cy="30" r="9"/><circle cx="30" cy="370" r="9"/><circle cx="610" cy="370" r="9"/></g>
<g stroke="#ca8a04" stroke-width="3" fill="none" opacity=".8"><path d="M120 120H260V200H420"/><path d="M120 280H300V240H500"/><path d="M500 120V320"/></g>
<rect x="250" y="150" width="140" height="100" rx="6" fill="#111827"/>
<g fill="#d1d5db">${Array.from({ length: 10 }, (_, i) => `<rect x="${258 + i * 13}" y="140" width="6" height="10"/><rect x="${258 + i * 13}" y="250" width="6" height="10"/>`).join('')}</g>
<rect x="80" y="90" width="70" height="50" rx="4" fill="#1f2937"/><rect x="460" y="70" width="90" height="40" rx="4" fill="#1f2937"/>
<g fill="#78350f">${Array.from({ length: 6 }, (_, i) => `<rect x="${90 + i * 32}" y="310" width="18" height="36" rx="3"/>`).join('')}</g>
<g fill="#e5e7eb">${Array.from({ length: 6 }, (_, i) => `<rect x="${90 + i * 32}" y="306" width="18" height="6"/><rect x="${90 + i * 32}" y="342" width="18" height="6"/>`).join('')}</g>
<text x="460" y="370" font-family="monospace" font-size="16" fill="#f0fdf4">PCB-A12 R3</text></svg>`
const pcbImage = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pcbSvg)}`

// ---- ImageCompare：待測品 = 標準樣品加上幾個缺陷 ----
const pcbAfterSvg = pcbSvg
  .replace('<rect x="460" y="70" width="90" height="40" rx="4" fill="#1f2937"/>', '<rect x="468" y="78" width="90" height="40" rx="4" fill="#1f2937" transform="rotate(6 513 98)"/>')
  .replace('</svg>', '<rect x="184" y="304" width="22" height="48" fill="#166534"/><path d="M226 182h28v14h-28z" fill="#d1d5db"/></svg>')
const pcbAfterImage = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pcbAfterSvg)}`
const compareMode = ref('slider')
const compareSample = `<ChptImageCompare
  v-model:mode="mode"
  :before="goldenUrl"
  :after="sampleUrl"
  before-label="標準樣品"
  after-label="待測 #0427"
/>
<!-- mode：'slider'（滑桿）| 'side'（並排）| 'overlay'（疊圖，可切「差異」） -->`
const compareProps = [
  { name: 'before / after', type: 'string', def: '—', desc: '基準影像（左邊 / 底層）與比對影像（右邊 / 上層）的網址' },
  { name: 'beforeLabel / afterLabel', type: 'string', def: '語系', desc: '影像名稱（角落標籤、替代文字）' },
  { name: 'v-model:mode', type: "'slider' | 'side' | 'overlay'", def: "'slider'", desc: '比對方式' },
  { name: 'v-model:position', type: 'number', def: '50', desc: '滑桿分隔線位置（0–100）' },
  { name: 'v-model:opacity', type: 'number', def: '50', desc: '疊圖時上層的不透明度（0–100）' },
  { name: 'v-model:difference', type: 'boolean', def: 'false', desc: '疊圖時用差異混合（相同處變黑）' },
  { name: 'height', type: 'number', def: '420', desc: '最大高度（px）；影像較扁時框會矮一點' },
  { name: 'maxZoom', type: 'number', def: '8', desc: '最大放大倍數（相對於整張）' },
  { name: 'showToolbar', type: 'boolean', def: 'true', desc: '顯示上方工具列（方式、透明度、縮放）' },
  { name: 'label', type: 'string', def: '語系', desc: '比對區的名稱（螢幕閱讀器）' },
]
const compareEvents = [
  { name: 'update:mode', params: '(mode: CompareMode)', desc: '切換比對方式' },
  { name: 'update:position', params: '(position: number)', desc: '移動分隔線' },
  { name: 'update:opacity', params: '(opacity: number)', desc: '調整透明度' },
  { name: 'update:difference', params: '(on: boolean)', desc: '切換差異混合' },
]
const compareMethods = [
  { name: 'fit()', type: '() => void', desc: '回到整張' },
  { name: 'zoomTo(r)', type: '(r: number) => void', desc: '縮放到相對於整張的 r 倍（以畫面中心）' },
]
const defectTypes = [
  { value: 'short', label: '短路', color: '#ef4444' },
  { value: 'open', label: '空焊', color: '#f59e0b' },
  { value: 'scratch', label: '刮傷', color: '#3b82f6' },
  { value: 'missing', label: '缺件', color: '#a855f7' },
]
const defectMarks = ref([
  { id: 'd1', x: 0.47, y: 0.37, type: 'short', note: 'U3 第 4、5 腳錫橋' },
  { id: 'd2', x: 0.13, y: 0.75, w: 0.21, h: 0.14, type: 'scratch' },
  { id: 'd3', x: 0.79, y: 0.24, type: 'open' },
])
const defectReadonly = ref(false)
const defectSample = `<ChptDefectAnnotator
  v-model="marks"
  :src="photoUrl"
  alt="PCB-A12 正面"
  :defect-types="[
    { value: 'short', label: '短路', color: '#ef4444' },
    { value: 'open', label: '空焊', color: '#f59e0b' },
  ]"
/>

// marks：[{ id: 'd1', x: 0.47, y: 0.37, type: 'short', note: 'U3 錫橋' },
//         { id: 'd2', x: 0.13, y: 0.75, w: 0.21, h: 0.14, type: 'open' }]`
const defectProps = [
  { name: 'modelValue', type: 'DefectMark[]', def: '[]', desc: '標記清單（v-model）' },
  { name: 'src / alt', type: 'string', def: '— / \'\'', desc: '圖片網址／替代文字（也會放進標註區的名稱）' },
  { name: 'defectTypes', type: 'DefectType[]', def: '一種「缺陷」', desc: '缺陷類型 { value, label, color }；工具列顯示各類型的數量' },
  { name: 'maxHeight', type: 'number', def: '480', desc: '圖片最大高度（px），寬度依比例' },
  { name: 'showList', type: 'boolean', def: 'true', desc: '顯示標記清單（編號、類型、備註、刪除）' },
  { name: 'defaultTool', type: "'point' | 'rect'", def: "'point'", desc: '預設標記方式：點一下或拖曳出框' },
  { name: 'readonly / disabled', type: 'boolean', def: 'false', desc: '唯讀（可點選看清單，不能修改）／禁用' },
]
const defectEvents = [
  { name: 'update:modelValue', params: '(marks: DefectMark[])', desc: '新增、移動、改類型、改備註、刪除時' },
  { name: 'add / remove', params: '(mark: DefectMark)', desc: '新增／刪除一個標記' },
  { name: 'select', params: '(id: string | null)', desc: '選取改變' },
]
const defectMethods = [{ name: 'select(id)', type: '(id: string | null) => void', desc: '選取並聚焦某個標記；null 取消選取' }]
const defectMarkFields = [
  { name: 'id', type: 'string', def: '—', desc: '新增時自動產生 d1、d2…' },
  { name: 'x / y', type: 'number（0–1）', def: '—', desc: '點的位置，或框的左上角（相對於圖片寬高的比例）' },
  { name: 'w / h', type: 'number（0–1）', def: '—', desc: '框的寬高；點沒有' },
  { name: 'type / note', type: 'string', def: '—', desc: '缺陷類型（defectTypes 的 value）／備註' },
]

// ---- ChptDowntimeLogger ----
const dtReadonly = ref(false)
const dtNow = Date.now()
const dtShiftStart = dtNow - 4 * 3600_000
const dtReasons = [
  { id: 'equip', label: '設備', icon: 'precision_manufacturing', oeeLoss: 'breakdown', children: [
    { id: 'nozzle', label: '吸嘴堵塞' }, { id: 'feeder', label: '飛達異常' }, { id: 'conveyor', label: '輸送帶卡板' }, { id: 'vision', label: '視覺辨識失敗' },
  ] },
  { id: 'material', label: '物料', icon: 'inventory_2', oeeLoss: 'minorStops', children: [
    { id: 'shortage', label: '缺料' }, { id: 'wrong', label: '料號錯誤' }, { id: 'solder', label: '錫膏更換' },
  ] },
  { id: 'changeover', label: '換線', icon: 'swap_horiz', oeeLoss: 'setup', children: [
    { id: 'model', label: '換機種' }, { id: 'program', label: '程式調整' }, { id: 'firstPiece', label: '首件確認' },
  ] },
  { id: 'quality', label: '品質', icon: 'fact_check', oeeLoss: 'productionRejects', children: [{ id: 'hold', label: '品質停線' }] },
  { id: 'people', label: '人員', icon: 'groups', oeeLoss: 'minorStops', children: [{ id: 'meeting', label: '會議 / 訓練' }, { id: 'absent', label: '人力不足' }] },
]
const dtEvents = ref([
  { id: 'd1', start: dtNow - 220 * 60_000, end: dtNow - 205 * 60_000, reasonId: 'model', note: 'A1024 → B2048' },
  { id: 'd2', start: dtNow - 160 * 60_000, end: dtNow - 152 * 60_000, reasonId: 'nozzle' },
  { id: 'd3', start: dtNow - 95 * 60_000, end: dtNow - 91 * 60_000, reasonId: 'shortage', note: '0402 電阻' },
  { id: 'd4', start: dtNow - 40 * 60_000, end: dtNow - 33 * 60_000, reasonId: null },
])
const dtLosses = computed(() => {
  const l = downtimeToOeeLosses(dtEvents.value, dtReasons, { from: dtShiftStart })
  return Object.entries(l).map(([k, v]) => `${k} ${v.toFixed(1)}`).join('、') || '（無）'
})
const dtSample = `<ChptDowntimeLogger
  v-model="events"
  :reasons="reasons"
  :from="shiftStart"          // 只統計本班
  title="SMT-2 早班停機"
  @start="(e) => api.down(e)"
  @stop="(e) => api.up(e)"
/>

const reasons = [
  { id: 'equip', label: '設備', icon: 'precision_manufacturing', oeeLoss: 'breakdown',
    children: [{ id: 'nozzle', label: '吸嘴堵塞' }, { id: 'feeder', label: '飛達異常' }] },
  { id: 'changeover', label: '換線', icon: 'swap_horiz', oeeLoss: 'setup',
    children: [{ id: 'model', label: '換機種' }] },
]
// events：[{ id, start, end: null（停機中）, reasonId, note }]

// 給 OeeChart：downtimeToOeeLosses(events, reasons, { from: shiftStart }) → { breakdown: 8, setup: 15 }（分鐘）`
const dtProps = [
  { name: 'modelValue', type: 'DowntimeEvent[]', def: '[]', desc: '停機事件（v-model）' },
  { name: 'reasons', type: 'DowntimeReason[]', def: '—', desc: '原因樹（大類 → 細項）' },
  { name: 'from / to', type: 'number | string | Date | null', def: 'null', desc: '統計與列表的時段（例如本班）' },
  { name: 'now', type: 'number | string | Date', def: '系統時間（每秒更新）', desc: '現在時間（測試或回放用）' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀：只顯示狀態與統計（看板）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'maxHeight', type: 'number', def: '—', desc: '停機紀錄的最大高度（px）' },
]
const dtDataRows = [
  { name: 'DowntimeReason', type: '{ id, label, icon?, oeeLoss?, children? }', def: '—', desc: 'oeeLoss：breakdown / setup / minorStops / …；子項沒設定時沿用上層' },
  { name: 'DowntimeEvent', type: '{ id, start, end?, reasonId?, note? }', def: '—', desc: 'end 為 null 表示停機中；reasonId 為葉節點 id' },
]
const dtEventsApi = [
  { name: 'update:modelValue', params: '(events: DowntimeEvent[])', desc: '開始、復機、選原因、修改、補登、刪除' },
  { name: 'start', params: '(event: DowntimeEvent)', desc: '開始停機' },
  { name: 'stop', params: '(event: DowntimeEvent)', desc: '復機' },
]
const dtMethods = [
  { name: 'start() / stop()', type: '() => DowntimeEvent | null', desc: '開始停機 / 復機' },
  { name: 'backfill()', type: '() => DowntimeEvent', desc: '補登一筆並開啟編輯' },
  { name: 'summary()', type: '() => DowntimeSummary', desc: '目前時段的統計' },
]

// ---- Kanban ----
const issueColumns = [
  { id: 'todo', title: '待處理', color: 'rgb(var(--t-chart-8))' },
  { id: 'doing', title: '處理中', color: 'rgb(var(--t-chart-1))', limit: 3 },
  { id: 'qa', title: '品檢確認', color: 'rgb(var(--t-chart-4))' },
  { id: 'done', title: '結案', color: 'rgb(var(--t-success-solid))' },
]
const FLOW = ['todo', 'doing', 'qa', 'done']
/** 往前只能一次走一步（不能跳過品檢）；往回退可以 */
const issueCanMove = (_card, from, to) => FLOW.indexOf(to) <= FLOW.indexOf(from) + 1
const issues = ref([
  { id: 'AB-1021', title: 'SMT-3 吸嘴堵塞', machine: 'SMT-3', owner: '王小明', level: '高', status: 'todo' },
  { id: 'AB-1022', title: 'AOI 誤判率偏高', machine: 'AOI-1', owner: '陳大文', level: '中', status: 'todo' },
  { id: 'AB-1019', title: '回焊爐 A-03 溫度偏高', machine: 'RF-A03', owner: '林美華', level: '高', status: 'doing' },
  { id: 'AB-1017', title: '錫膏印刷偏移', machine: 'SP-2', owner: '王小明', level: '中', status: 'doing' },
  { id: 'AB-1015', title: '治具磨損', machine: 'ICT-1', owner: '張志強', level: '低', status: 'qa' },
  { id: 'AB-1009', title: '鋼板張力不足', machine: 'SP-1', owner: '林美華', level: '低', status: 'done', locked: true },
])
const issueLog = ref('')
function onIssueMove({ card, from, to }) {
  const title = (id) => issueColumns.find((c) => c.id === id).title
  issueLog.value = `${card.id}：${title(from)} → ${title(to)}`
}
const kanbanSample = `<ChptKanban v-model="issues" :columns="columns" :can-move="canMove" @move="save">
  <template #card="{ card }">
    <strong>{{ card.title }}</strong>
    <small>{{ card.id }} · {{ card.owner }}</small>
  </template>
</ChptKanban>

const columns = [
  { id: 'todo', title: '待處理' },
  { id: 'doing', title: '處理中', limit: 3 }, // 在製上限
  { id: 'qa', title: '品檢確認' },
  { id: 'done', title: '結案' },
]
// 卡片的 status 欄位記錄它在哪一欄（column-field 預設 'status'、key-field 預設 'id'）
const issues = ref([{ id: 'AB-1021', title: 'SMT-3 吸嘴堵塞', status: 'todo' }, ...])
// 往前只能一次走一步
const canMove = (card, from, to) => FLOW.indexOf(to) <= FLOW.indexOf(from) + 1`
const kanbanProps = [
  { name: 'modelValue', type: 'T[]', def: '—', desc: '卡片（v-model）；同一欄的順序就是陣列順序。拖到一半換成新的資料也可以：放下時照現在的算，拿著的那一張不見了、鎖住了就取消' },
  { name: 'columns', type: 'KanbanColumn[]', def: '—', desc: '{ id, title, limit?（在製上限）, color? }' },
  { name: 'keyField / columnField / titleField', type: 'string', def: "'id' / 'status' / 'title'", desc: '卡片的唯一鍵、所在欄、預設內容用的標題欄位' },
  { name: 'canMove', type: '(card, from, to) => boolean', def: '—', desc: '自訂移動規則；不允許的欄拖過去時顯示禁止、鍵盤移動時跳過' },
  { name: 'enforceLimit', type: 'boolean', def: 'false', desc: '不能放進已達在製上限的欄（沒開時可以放，但欄會標紅）' },
  { name: 'isLocked', type: '(card) => boolean', def: '—', desc: '不能拖曳的卡片' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '整個看板不能拖曳' },
  { name: 'columnWidth / maxHeight', type: 'number', def: '272 / —', desc: '欄寬；卡片區的最大高度（px，超過時捲動）' },
  { name: 'emptyText / ariaLabel', type: 'string', def: '語系', desc: '空欄的文字；區域名稱' },
]
const kanbanEvents = [
  { name: 'update:modelValue', params: '(cards: T[])', desc: '移動後的新陣列（被移的卡片是新物件，所在欄已更新）' },
  { name: 'move', params: '({ card, from, to, index })', desc: '移動了一張卡片（適合在這裡存到後端）' },
  { name: 'card-click', params: '(card: T)', desc: '點擊卡片（沒有拖曳）或在卡片上按 Enter' },
]
const kanbanSlots = [
  { name: 'card', params: '{ card, column }', desc: '卡片內容' },
  { name: 'column-header', params: '{ column, cards }', desc: '欄標題' },
  { name: 'column-footer', params: '{ column, cards }', desc: '欄底部（例如「新增卡片」按鈕）' },
  { name: 'empty', params: '{ column }', desc: '空欄的內容' },
]

const activeTab = ref(0)
const tabs = [
  { label: '儀表板', icon: 'dashboard' },
  { label: '趨勢', icon: 'trending_up', badge: 3 },
  { label: '設定', icon: 'settings' },
]

const toast = useToast()
// ---- ChptTimeScrubber：回放一個班的爐溫與不良率 ----
const replayStart = (() => {
  const d = new Date()
  d.setHours(8, 0, 0, 0)
  return d.getTime()
})()
const replayEnd = replayStart + 8 * 3_600_000
const replaySeries = (() => {
  let seed = 3
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  return Array.from({ length: 8 * 60 + 1 }, (_, i) => {
    const t = new Date(replayStart + i * 60_000)
    const spike = Math.exp(-(((i - 150) / 12) ** 2))
    return { t, key: String(i), temp: 245 + Math.sin(i / 40) * 2 + spike * 16 + (rand() - 0.5) * 1.5, defect: 0.5 + spike * 2.8 + rand() * 0.3 }
  })
})()
const replayLine = (field, name, color) => ({ type: 'line', name, data: replaySeries, xValue: (d) => d.t, yValue: (d) => d[field], keyFn: (d) => d.key, color, showDots: false, legend: { show: false } })
const replayCharts = [
  { key: 'temp', label: '爐溫 (°C)', domain: [238, 266], layers: [replayLine('temp', '爐溫', 'rgb(var(--t-chart-1))')] },
  { key: 'defect', label: '不良率 (%)', domain: null, layers: [replayLine('defect', '不良率', 'rgb(var(--t-chart-4))')] },
]
const replayHHmm = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
const replayEvents = [
  { time: replayStart + 132 * 60_000, label: '爐溫偏高（第 6 區）', severity: 'major' },
  { time: replayStart + 148 * 60_000, label: '爐溫超限，自動降速', severity: 'critical' },
  { time: replayStart + 175 * 60_000, label: 'AOI 不良率超標', severity: 'critical' },
  { time: replayStart + 300 * 60_000, label: '換線 PCB-A12 → B07', severity: 'info' },
  { time: replayStart + 410 * 60_000, label: '吸嘴更換', severity: 'minor' },
]
const replayAt = ref(replayStart + 120 * 60_000)
const replayRange = ref(null)
const replayPlaying = ref(false)
const replaySync = useChartSync({ zoom: true, crosshair: true })
const replayReadout = computed(() => {
  const i = Math.max(0, Math.min(replaySeries.length - 1, Math.round((replayAt.value - replayStart) / 60_000)))
  const d = replaySeries[i]
  return `${replayHHmm(d.t)} · 爐溫 ${d.temp.toFixed(1)} °C · 不良率 ${d.defect.toFixed(2)} %`
})
const replaySample = `const sync = useChartSync({ zoom: true, crosshair: true })

<ChptTimeScrubber
  v-model="at" v-model:range="range" v-model:playing="playing"
  :start="shiftStart" :end="shiftEnd"
  :events="[{ time: '2026-11-23T10:28', label: '爐溫超限', severity: 'critical' }, …]"
  :sync="sync"
/>
<DualAxisComboChart v-bind="sync.bind()" :layers="tempLayers" x-scale-type="time" />
<DualAxisComboChart v-bind="sync.bind()" :layers="defectLayers" x-scale-type="time" />`
const replayProps = [
  { name: 'start / end', type: 'string | number | Date', def: '—', desc: '整段時間' },
  { name: 'v-model', type: 'number（毫秒）', def: 'start', desc: '播放頭的時間' },
  { name: 'v-model:range', type: '[number, number] | null', def: 'null', desc: '只看這一段；播放只在範圍內；拉回全部時為 null' },
  { name: 'v-model:playing', type: 'boolean', def: 'false', desc: '播放中' },
  { name: 'v-model:speed', type: 'number', def: '60', desc: '倍速（1 = 真實時間；60 = 1 秒播 1 分鐘）' },
  { name: 'speeds', type: 'number[]', def: '[1, 10, 60, 600, 3600]', desc: '倍速選項' },
  { name: 'events', type: 'TimelineEvent[]', def: '[]', desc: '事件標記（警報、換線、停機）' },
  { name: 'loop', type: 'boolean', def: 'false', desc: '播到結尾時從頭開始' },
  { name: 'step', type: 'number | null', def: 'null', desc: '鍵盤步進（毫秒）；不給時依總長度（約 1/100，取好讀的單位）' },
  { name: 'rangeSelectable', type: 'boolean', def: 'true', desc: '顯示範圍把手' },
  { name: 'sync', type: 'ChartSync | null', def: 'null', desc: 'useChartSync() 的結果：播放頭 → 十字線、範圍 → X 軸' },
  { name: 'timeFormat', type: '(ms) => string', def: 'null', desc: '時間格式（目前時間、刻度、事件）' },
  { name: 'label', type: 'string', def: '語系', desc: '區塊名稱（螢幕閱讀器）' },
]
const replayEventRows = [
  { name: 'time', type: 'string | number | Date', def: '—', desc: '發生時間' },
  { name: 'label', type: 'string', def: '—', desc: '說明（提示、螢幕閱讀器）' },
  { name: 'severity', type: "'critical' | 'major' | 'minor' | 'info'", def: "'info'", desc: '決定顏色（同 ChptAlarmCenter）' },
  { name: 'color / id', type: 'string / string | number', def: '—', desc: '自訂顏色、識別碼' },
]
const replayEmits = [
  { name: 'update:modelValue', params: '(ms: number)', desc: '播放頭移動（拖曳、播放、跳事件）' },
  { name: 'update:range', params: '(range: [number, number] | null)', desc: '範圍改變' },
  { name: 'update:playing', params: '(playing: boolean)', desc: '開始 / 停止播放（播到結尾會自動停止）' },
  { name: 'update:speed', params: '(speed: number)', desc: '切換倍速' },
  { name: 'event-click', params: '(event: TimelineEvent)', desc: '點一個事件標記' },
]
const replayMethods = [
  { name: 'play() / pause()', type: '() => void', desc: '播放 / 暫停' },
  { name: 'seek(ms)', type: '(ms: number) => void', desc: '跳到某個時間（限制在範圍內）' },
]
const progress = ref(30)
const progress2 = ref(72)

// ---- 程式碼範例（字串，避免模板解析） ----
const tabsSample = `<ChptTabs v-model="activeTab" :tabs="tabs">
  <template #panel-0>頁籤一面板</template>
</ChptTabs>

const tabs = [{ label: '儀表板', icon: 'dashboard' }]`

const toastSample = `<!-- App.vue：掛載一次 -->
<ChptToast />

<!-- 任一頁面 -->
import { useToast } from '@/components/library'
const toast = useToast()
toast.success('操作成功')`

const btnSample = `<ChptButton color="primary" :loading="loading" @click="submit">送出</ChptButton>
<ChptButton color="primary" is-outline label="取消" />`

const progressSample = `<ChptProgress v-model="p" status="success" />`

const alertSample = `<ChptAlert type="success" title="完成" message="..." closable @close="..." />`
const loading = ref(false)

function onAlertClose() {
  toast.info('Alert 已關閉')
}

// ---- API 資料（與元件 props/emits 對齊） ----
// ---- ChptTabs：可關閉、可新增 ----
let docSeq = 2604
const docTabs = ref([
  { key: 'WO-2601', label: 'WO-2601' },
  { key: 'WO-2602', label: 'WO-2602' },
  { key: 'WO-2603', label: 'WO-2603', closable: false, icon: 'push_pin' },
])
const docTab = ref(0)
function closeDoc(index) {
  docTabs.value = docTabs.value.filter((_, i) => i !== index)
  // 關掉目前這頁或左邊的頁：往左移一格
  if (index <= docTab.value) docTab.value = Math.max(0, docTab.value - 1)
}
function addDoc() {
  const key = `WO-${docSeq++}`
  docTabs.value = [...docTabs.value, { key, label: key }]
  docTab.value = docTabs.value.length - 1
}

const tabsProps = [
  { name: 'tabs', type: 'ChptTabItem[]', def: '[]', desc: '頁籤定義：{ label, icon?, content?, badge?, disabled?, closable?, key? }' },
  { name: 'closable', type: 'boolean', def: 'false', desc: '頁籤可關閉（單一頁籤可用 tab.closable 覆蓋）；也可在頁籤上按 Delete' },
  { name: 'addable', type: 'boolean', def: 'false', desc: '顯示新增鈕（發 add 事件）' },
  { name: 'keepAlive', type: 'boolean', def: 'false', desc: '看過的分頁保留在 DOM（輸入內容、捲動位置不會因切換消失）' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: 'tablist 的無障礙名稱' },
  { name: 'modelValue', type: 'number', def: '0', desc: '目前 index（v-model）' },
  { name: 'centered', type: 'boolean', def: 'false', desc: '頁籤列水平置中' },
  { name: 'disabledTab', type: '(tab) => boolean', def: '—', desc: '動態判斷某個頁籤是否停用；與 tab.disabled 任一為 true 即停用' },
]
const tabsEvents = [
  { name: 'update:modelValue', params: '(value: number)', desc: 'index 變更' },
  { name: 'change', params: '(index: number)', desc: '切換完成' },
  { name: 'close', params: '(index, tab)', desc: '按下關閉；由使用端從 tabs 移除並決定切到哪一頁' },
  { name: 'add', params: '()', desc: '按下新增' },
]
const tabsSlots = [
  { name: 'panel-<index>', params: '{ tab }', desc: '第 index 個面板內容' },
  { name: 'panel', params: '{ tab, index }', desc: '未指定 panel-N 時的內容；兩者都沒給時顯示 tab.content' },
]

const toastMethods = [
  { name: 'success(msg)', params: 'string', desc: '綠色成功提示' },
  { name: 'info(msg)', params: 'string', desc: '資訊提示' },
  { name: 'warning(msg)', params: 'string', desc: '警示提示' },
  { name: 'error(msg)', params: 'string', desc: '錯誤提示' },
]

const btnProps = [
  { name: 'label', type: 'string', def: "''", desc: '按鈕文字' },
  { name: 'color', type: "'primary'|'secondary'|'success'|'danger'|'warning'", def: "'primary'", desc: '語意色' },
  { name: 'isOutline', type: 'boolean', def: 'false', desc: '輪廓樣式' },
  { name: 'size', type: "'3xs'…'lg'", def: "'md'", desc: '尺寸' },
  { name: 'rounded', type: "'sm'|'md'|'lg'|'full'", def: "'md'", desc: '圓角' },
  { name: 'icon', type: 'string', def: "''", desc: 'Material Symbols 圖示名' },
  { name: 'iconPosition', type: "'left'|'right'", def: "'left'", desc: '圖示位置' },
  { name: 'iconColor', type: 'string', def: "''", desc: '圖示色 class' },
  { name: 'type', type: "'button'|'submit'|'reset'", def: "'button'", desc: '原生 type' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '禁用' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '載入中（忽略點擊）' },
  { name: 'hasBadge / badgeText', type: 'boolean/…', def: 'false/0', desc: '角標與文字' },
  { name: 'badgeBgColor / badgeTextColor', type: 'string', def: "'danger' / 'white'", desc: '角標的背景色與文字色' },
  { name: 'class', type: 'string', def: '—', desc: '附加在按鈕上的 class' },
]
const btnEvents = [{ name: 'click', params: '(event: MouseEvent)', desc: '點擊（禁用/載入中不觸發）' }]

const progressProps = [
  { name: 'modelValue', type: 'number', def: '0', desc: '進度 0–100（v-model）' },
  { name: 'status', type: "'primary'|'success'|'warning'|'danger'|'info'", def: "'primary'", desc: '狀態色' },
  { name: 'strokeWidth', type: 'number', def: '8', desc: '進度條高度(px)' },
  { name: 'trackColor', type: 'string', def: "''（neutral-100）", desc: '軌道底色 class' },
  { name: 'showLabel', type: 'boolean', def: 'true', desc: '右側百分比標籤' },
  { name: 'ariaLabel', type: 'string', def: "'進度'", desc: '進度條的無障礙名稱' },
]
const progressEvents = [{ name: 'update:modelValue', params: '(value: number)', desc: '數值變更' }]

const alertProps = [
  { name: 'show', type: 'boolean', def: 'true', desc: '是否顯示' },
  { name: 'type', type: "'success'|'info'|'warning'|'danger'", def: "'info'", desc: '語意類型' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'message', type: 'string', def: "''", desc: '主要訊息' },
  { name: 'showIcon', type: 'boolean', def: 'true', desc: '左側圖示' },
  { name: 'closable', type: 'boolean', def: 'false', desc: '可關閉（✕）' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '是否全寬' },
]
const alertEvents = [{ name: 'close', params: '(event: MouseEvent)', desc: '點關閉時' }]
const alertSlots = [{ name: 'default', params: '—', desc: '自訂訊息內容（取代 message）' }]

// ===== ChptAvatar / ChptTooltip =====
const avatarSample = `<ChptAvatar name="王小明" />
<ChptAvatar :src="user.photo" :name="user.name" size="lg" show-status />`
const avatarProps = [
  { name: 'src / alt', type: 'string', def: "''", desc: '照片與替代文字（載入失敗時退回縮寫）' },
  { name: 'name', type: 'string', def: "''", desc: '姓名：產生縮寫，也是文字頭像的可及名稱' },
  { name: 'size', type: "'xs'|'sm'|'md'|'lg'|'xl'", def: "'md'", desc: '尺寸' },
  { name: 'shape', type: "'circle'|'square'", def: "'circle'", desc: '形狀' },
  { name: 'variant', type: "'primary'|'success'|'warning'|'danger'|'info'|'neutral'…", def: "'neutral'", desc: '文字頭像底色' },
  { name: 'showStatus / statusColor', type: 'boolean / string', def: "false / 'bg-success-solid'", desc: '右下角狀態點' },
]
const agMax = ref(5)
const agPeople = [
  { name: '王小明', variant: 'primary' },
  { name: '陳美玲', variant: 'success' },
  { name: 'Amy Lin', variant: 'info' },
  { name: '林志豪', variant: 'warning' },
  { name: '張雅婷' },
  { name: 'Kevin Wu', variant: 'primary' },
  { name: '黃淑芬', variant: 'danger' },
  { name: '吳俊傑', variant: 'success' },
]
const avatarGroupSample = `<ChptAvatarGroup :items="approvers" :max="5" label="簽核人" />

// approvers：[{ name: '王小明', src: '/photos/u01.jpg' }, { name: '陳美玲', variant: 'success' }, …]`
const avatarGroupProps = [
  { name: 'items', type: 'AvatarGroupItem[]', def: '[]', desc: '成員（見下表）' },
  { name: 'max', type: 'number', def: '5', desc: '最多顯示幾格（含「+N」）；0 為全部顯示' },
  { name: 'label', type: 'string', def: '語系「成員」', desc: '群組名稱（role="group" 的 aria-label）' },
  { name: 'size', type: "'xs'|'sm'|'md'|'lg'|'xl'", def: "'md'", desc: '頭像尺寸' },
  { name: 'shape', type: "'circle'|'square'", def: "'circle'", desc: '形狀' },
  { name: 'spacing', type: "'tight'|'normal'|'none'", def: "'normal'", desc: '重疊程度；none 不重疊' },
]
const avatarGroupItemRows = [
  { name: 'name', type: 'string', def: '—', desc: '姓名：縮寫、名稱與滑過提示' },
  { name: 'src / alt', type: 'string', def: '—', desc: '照片與替代文字' },
  { name: 'variant', type: "'primary'|'success'|…", def: "'neutral'", desc: '文字頭像底色' },
  { name: 'key', type: 'string | number', def: 'name', desc: '識別值' },
]
const tooltipSample = `<ChptTooltip content="重新整理資料" placement="top">
  <ChptButton aria-label="重新整理">…</ChptButton>
</ChptTooltip>`
const tooltipProps = [
  { name: 'content', type: 'string', def: "''", desc: '提示文字（或用 #content 插槽）' },
  { name: 'placement', type: "'top'|'bottom'|'left'|'right'", def: "'top'", desc: '位置（超出視窗時會夾回畫面內）' },
  { name: 'theme', type: "'dark'|'light'|'info'|'warning'|'error'", def: "'dark'", desc: '配色' },
  { name: 'showArrow / maxWidth / disabled', type: 'boolean / string / boolean', def: "true / 'max-w-xs' / false", desc: '箭頭、最大寬度 class、停用' },
]

// ---- useSelection ----
const selectionSample = `const sel = useSelection(() => lots.value, {
  key: 'id',
  isSelectable: (lot) => !lot.hold,  // 品質保留的不能選
})

<li v-for="lot in lots" role="option" :aria-selected="sel.isSelected(lot)"
    @click="sel.toggle(lot, $event)" @keydown="sel.handleKey($event, lot)">

<!-- 全選：半選狀態用 someSelected -->
<input type="checkbox" :checked="sel.allSelected.value" :indeterminate="sel.someSelected.value" @change="sel.toggleAll()" />

<ChptBulkActionBar :count="sel.count.value" @clear="sel.clear()" ... />
await api.ship(sel.selectedKeys.value)`
const selectionOptions = [
  { name: 'items', type: 'MaybeRefOrGetter<T[]>', def: '—', desc: '目前的項目（ref、getter 或陣列）；原地 push / splice 也會偵測' },
  { name: 'key', type: 'keyof T | (item) => string | number', def: '項目本身', desc: '唯一鍵' },
  { name: 'multiple', type: 'boolean', def: 'true', desc: 'false 時只能選一個' },
  { name: 'clickBehavior', type: "'toggle' | 'replace'", def: "'toggle'", desc: 'toggle：點一下切換（勾選清單）；replace：點一下只選這一個，Ctrl / ⌘ 才加選（檔案總管）' },
  { name: 'initial', type: '(string | number)[]', def: '[]', desc: '一開始選取的鍵' },
  { name: 'isSelectable', type: '(item) => boolean', def: '—', desc: '不能選的項目（範圍、全選都會跳過）' },
  { name: 'max', type: 'number', def: 'Infinity', desc: '最多選幾個' },
  { name: 'keepMissing', type: 'boolean', def: 'false', desc: '資料變了仍保留已不存在的選取（伺服器分頁跨頁選取）' },
  { name: 'onChange', type: '(keys) => void', def: '—', desc: '選取改變' },
]
const selectionReturn = [
  { name: 'selectedKeys / selectedItems', type: 'ComputedRef', def: '—', desc: '依清單順序的鍵 / 項目（selectedItems 只含目前清單裡的）' },
  { name: 'count / allSelected / someSelected', type: 'ComputedRef', def: '—', desc: '數量、全選、半選（全選框的 indeterminate）' },
  { name: 'isSelected(itemOrKey)', type: 'boolean', def: '—', desc: '是否選取' },
  { name: 'toggle(item, event?)', type: 'void', def: '—', desc: '點選；傳入 MouseEvent / KeyboardEvent 依 Shift、Ctrl、⌘ 處理加選與範圍' },
  { name: 'select / deselect(items)', type: 'void', def: '—', desc: '加入 / 移除（單一或陣列）' },
  { name: 'setSelected(keys) / selectAll() / clear() / toggleAll()', type: 'void', def: '—', desc: '直接設定、全選、清除、全選 ↔ 全部取消' },
  { name: 'handleKey(event, item?)', type: 'boolean', def: '—', desc: 'Space 切換（Shift + Space 範圍）、Ctrl / ⌘ + A 全選、Esc 清除；有處理時回傳 true 並 preventDefault' },
  { name: 'selected', type: 'ShallowRef<ReadonlySet>', def: '—', desc: '選取的鍵（唯讀，用上面的函式改）' },
]
</script>
