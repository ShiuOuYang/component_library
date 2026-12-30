<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">📷</span>
        <h1 class="text-4xl font-bold text-content-primary">ChptScanInput 條碼掃描輸入</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        產線掃描站用：掃描槍掃一下就送出、清空、繼續掃下一個，不用碰滑鼠。分辨掃描槍與手打、擋重複、驗證格式、
        偵測中文輸入法，並以文字（螢幕閱讀器會念）、嗶聲、震動回饋。
      </p>
      <p class="mt-2 text-sm text-content-secondary">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptScanInput } from '@/components/library'</code>
      </p>
    </div>

    <section id="station" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">掃描站</h2>
      <p class="text-sm text-content-secondary mb-4">
        掃描槍就是一個「打字很快、最後按 Enter」的鍵盤，所以用按鍵速度分辨：平均每個字 40ms 以內（<code>scan-speed</code>）是掃描槍。
        手邊沒有掃描槍時，按「模擬掃描」會用掃描槍的速度把條碼打進輸入框；自己用鍵盤打再按 Enter，紀錄會標成「手動」。
      </p>
      <div class="mb-4 flex flex-wrap items-center gap-4 text-sm">
        <ChptSwitch v-model="allowManual" label="接受手動輸入" />
        <ChptSwitch v-model="sound" label="嗶聲" />
        <label class="flex items-center gap-2 text-content-secondary">
          重複條碼
          <ChptSegmented v-model="duplicate" :options="duplicateOptions" size="xs" aria-label="重複條碼的處理" />
        </label>
      </div>
      <div class="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_16rem]">
        <ChptScanInput
          ref="station"
          label="序號"
          pattern="SN-\d{6}"
          transform="upper"
          :allow-manual="allowManual"
          :duplicate="duplicate"
          :sound="sound"
          show-history
          :max-history="8"
          @scan="onScan"
          @reject="onReject"
        />
        <div class="flex flex-col gap-2">
          <p class="text-xs text-content-secondary">模擬掃描（格式 SN-000000）：</p>
          <ChptButton v-for="code in sampleCodes" :key="code" size="sm" is-outline @click="simulate(code)">
            <span class="font-mono">{{ code }}</span>
          </ChptButton>
          <p class="mt-2 text-xs text-content-tertiary">已接受 {{ okCount }} 筆、拒絕 {{ rejectCount }} 筆</p>
        </div>
      </div>
      <ChptCodeBlock class="mt-6" :code="stationCode" />
    </section>

    <section id="global" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">全頁接收</h2>
        <p class="text-sm text-content-secondary mb-4">
          <code>capture-global</code>：焦點不在任何輸入框時（操作員點了別的地方、或根本沒點輸入框就掃），掃描槍的輸入也收得到。
          只攔「掃描槍速度」的按鍵 —— 人在頁面上按鍵、或焦點在其他輸入框時都不受影響。
          <code>keep-focus</code> 則是點到空白處時自動聚焦回來。
        </p>
        <div class="flex flex-wrap items-start gap-4">
          <div class="w-80">
            <ChptScanInput label="棧板條碼" capture-global :autofocus="false" duplicate="allow" @scan="lastGlobal = $event.value" />
          </div>
          <div class="flex flex-col gap-2 pt-6">
            <ChptButton size="sm" is-outline @click="simulateGlobal('PLT-20261119-07')">模擬：焦點不在輸入框時掃描</ChptButton>
            <p class="text-xs text-content-secondary" aria-live="polite">最後收到：<span class="font-mono">{{ lastGlobal || '—' }}</span></p>
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="globalCode" />
      </DocLazy>
    </section>

    <section id="use-scan-listener" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useScanListener 沒有輸入框的頁面</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>看板、領料站、出貨檢查這類頁面沒有放輸入框，作業員拿起槍就掃，頁面要直接切到那張工單、那個棧板。
          需要欄位、驗證與掃描紀錄時用上面的 <code>ChptScanInput</code>（它的 <code>capture-global</code> 就是用這個做的）。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依按鍵速度判斷：人在頁面上按鍵、或焦點在其他輸入框時都不受影響；判定為掃描時結尾的 Enter / Tab 會被攔下</li>
          <li>不送 Enter 的掃描槍：給 <code>endTimeout</code>（例如 80），停頓這麼久就結算</li>
          <li><code>prefix</code> / <code>suffix</code> 去掉掃描槍設定的前後綴；<code>requirePrefix</code> 只接受有前綴的（最可靠的辨識方式）</li>
          <li><code>pattern</code> 過濾格式，<code>enabled</code> 可以隨時開關（例如對話框開著時暫停）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useScanListener } from '@/components/library'</code>
        </p>
        <ScanListenerDemo />
        <ChptCodeBlock class="mt-6" :code="scanListenerSample" />
        <ApiTable of="-" title="useScanListener(options)" :rows="scanListenerRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>掃描槍的第一個字送到時還不知道是掃描，所以頁面上的單鍵快捷鍵（例如按 W 開工單）
          可能被條碼的第一個字觸發；有單鍵快捷鍵的頁面請把掃描槍設定成加前綴，並用 <code>requirePrefix</code>。收到掃描後請用 <code>announce()</code> 或畫面變化讓使用者知道。</p>
      </DocLazy>
    </section>

    <section id="parse-gs1" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">parseGs1 GS1 條碼解析</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>外箱、藥品、醫材、棧板標籤上的 GS1-128 / GS1 DataMatrix 條碼一次帶好幾個欄位（GTIN、批號、效期、序號、數量），
          掃到之後要拆開才能比對工單、檢查效期。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>兩種格式都吃：掃描槍送的原始字串（開頭的 <code>]C1</code>、<code>]d2</code> 自動去掉，可變長度欄位以 GS 分隔），以及人看的 <code>(01)…(10)…</code></li>
          <li>鍵盤模式的掃描槍通常送不出 GS，請在掃描槍設定成別的字元（例如 <code>~</code>），再用 <code>separator</code> 指定</li>
          <li>GTIN、SSCC、GLN 檢查檢查碼；效期等日期轉成 <code>YYYY-MM-DD</code>（日為 00 是月底）；<code>310n</code> 重量轉成數字與單位</li>
          <li>結果有常用欄位捷徑：<code>gtin</code>、<code>lot</code>、<code>serial</code>、<code>expiry</code>、<code>productionDate</code>、<code>quantity</code>、<code>sscc</code>；
            錯誤以代碼回報（<code>check-digit</code>、<code>invalid-date</code>、<code>too-long</code>…），畫面文字由使用端決定</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { parseGs1, isValidGtin, formatGs1 } from '@/components/library'</code>
        </p>
        <Gs1Demo />
        <ChptCodeBlock class="mt-6" :code="gs1Sample" />
        <ApiTable of="-" title="parseGs1(text, options) 與相關函式" :rows="gs1Rows" />
        <p class="text-sm text-content-secondary mt-4">只內建常用的 AI（約 50 個：識別、日期、批號序號、數量、重量尺寸、物流地點、內部用 90–99）；
          遇到其他 AI 會回報 <code>unknown-ai</code> 並停在那裡，已解析的欄位仍會回傳。</p>
      </DocLazy>
    </section>

    <section id="chpt-label-verify" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLabelVerify 標籤比對</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>出貨、入庫、包裝完成時確認標籤印對了：掃描標籤上的條碼，逐欄和這張單應有的料號、批號、數量、效期比對，
          全部相符大字 PASS，任何一欄不符 FAIL 並列出哪裡不對。依固定清單逐一掃料件用 ChptScanSequence。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>一張標籤可以有好幾個條碼，掃到哪個填哪幾欄；GS1 條碼一次可以填好幾欄</li>
          <li>每欄從哪裡取值：<code>ai</code>（GS1 應用識別碼）、<code>prefix</code>（資料識別碼，例如 <code>P</code> 料號、<code>1T</code> 批號、<code>Q</code> 數量）或 <code>match</code>（正規表示式）</li>
          <li><code>expected</code> 可以是字串（不分大小寫）、數字（<code>0100</code> 等於 100）、正規表示式（整串要符合）或判斷函式；<code>optional</code> 的欄位沒掃到也算通過</li>
          <li>對不上任何欄位的條碼會提示；<code>auto-reset</code> 讓 PASS 後自動換下一張，下一張提早掃也會自動清空</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLabelVerify } from '@/components/library'</code>
        </p>
        <LabelVerifyDemo />
        <ChptCodeBlock class="mt-6" :code="labelVerifySample" />
        <ApiTable of="ChptLabelVerify" title="Props" :rows="labelVerifyProps" />
        <ApiTable of="ChptLabelVerify" title="Events / 方法（ref）" :rows="labelVerifyEvents" />
        <ApiTable of="-" title="LabelField / 工具函式" :rows="labelVerifyHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>前綴比正規表示式先比對，而且較長的前綴先比：
          有 <code>P</code> 料號欄位時，以 P 開頭的其他條碼（例如 <code>PO12345</code>）會被當成料號，請讓前綴不要互相包含，或改用 <code>match</code>。</p>
      </DocLazy>
    </section>

    <section id="chpt-rework-limit" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptReworkLimit 重工次數管控</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>重工站掃描序號，確認這一片還能不能再修。同一片反覆重工（焊點反覆加熱、板材分層）可靠度會出問題，
          所以每個序號有重工上限，超過就只能報廢或由主管放行。單一操作要主管授權用 ChptAuthorize。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>掃描（或手動輸入）序號後顯示已重工幾次、每次的時間、原因與站別；最後一次可以重工時黃色提醒</li>
          <li>還可以重工：選原因（<code>reasons</code>）後「記錄重工」，紀錄帶站別與作業員，送出 <code>rework</code></li>
          <li>達到 <code>max</code>：擋下並大聲提示（<code>exceeded</code>），只能「判報廢」（<code>scrap</code>）；給了 <code>verify</code> 才有「主管放行」，放行會記下主管名稱</li>
          <li><code>v-model</code> 是重工紀錄；序號很多時可以只放目前查到的那一片（在 <code>scan</code> 時向後端查詢後補進去）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptReworkLimit } from '@/components/library'</code>
        </p>
        <ReworkLimitDemo />
        <ChptCodeBlock class="mt-6" :code="reworkSample" />
        <ApiTable of="ChptReworkLimit" title="Props" :rows="reworkProps" />
        <ApiTable of="ChptReworkLimit" title="Events / 方法（ref）" :rows="reworkEvents" />
        <ApiTable of="-" title="ReworkEntry / 工具函式" :rows="reworkHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-label-reprint" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLabelReprint 補印管控</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>序號、箱號、出貨標籤要補印時：每次補印都要有原因、留紀錄，破損或印錯的舊標籤要掃回作廢，
          次數多了要主管授權，到上限就不能再印，避免同一個序號有好幾張標籤在外面流通。只是排版列印用 ChptLabelSheet；貼完核對內容用 ChptLabelVerify。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>給了 <code>lookup</code> 就先查這個序號有沒有印過（查不到送出 <code>unknown</code>，不能補印），查到的 <code>title</code>、<code>detail</code> 會顯示出來</li>
          <li><code>free</code> 次以內免授權；之後要主管授權（內建 ChptAuthorize）；到 <code>max</code> 次送出 <code>blocked</code>，不能再補印</li>
          <li>原因的 <code>returnLabel</code> 要先掃回舊標籤（同一個序號）；<code>authorize</code> 一律要授權。沒給 <code>reasons</code> 時用內建的破損、印錯（要掃回）、遺失（要授權）、脫落</li>
          <li><code>reprint</code> 帶出這一張是第幾張（<code>copy</code>，原始標籤為 1），列印時在標籤上印「補印 #2」，掃到時就知道是哪一張</li>
          <li><code>v-model</code> 是補印紀錄，次數由它算出；可以只放目前查到的序號（從後端查回來）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLabelReprint } from '@/components/library'</code>
        </p>
        <LabelReprintDemo />
        <ChptCodeBlock class="mt-6" :code="labelReprintSample" />
        <ApiTable of="ChptLabelReprint" title="Props" :rows="labelReprintProps" />
        <ApiTable of="ChptLabelReprint" title="Events / 方法（ref）" :rows="labelReprintEvents" />
        <ApiTable of="-" title="ReprintEntry / 工具函式" :rows="labelReprintHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>畫面上的次數限制方便現場操作；真正送印前，後端要用 <code>checkReprint</code>
          同一套規則再檢查一次，並把舊標籤標記作廢（之後掃到舊的 copy 要擋下）。</p>
      </DocLazy>
    </section>

    <section id="chpt-lot-hold" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLotHold 批次凍結</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>品質異常、客訴追溯時把批號凍結，凍結中的批不能投料、出貨；判定後選結果解除（通常要品保或主管授權）。
          投料時檢查先進先出用 ChptFifoCheck（它的 <code>hold</code> 欄位可以直接用 <code>isLotHeld</code> 算）；不良品的處置流程用範例的 ChptNcrDisposition。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>掃批號：沒凍結的選 <code>reasons</code> 凍結；凍結中的顯示凍結時間、原因、操作人，選 <code>release-reasons</code> 解除</li>
          <li>給了 <code>verify</code> 解除要授權（內建 ChptAuthorize，操作人不能自己授權），紀錄會記下授權人</li>
          <li>紀錄只增不改，每次凍結、解除各一筆，狀態看最後一筆；下方列出目前凍結中的批，點一下就載入</li>
          <li>其他站（投料、出貨、上架）用 <code>isLotHeld(history, lot)</code> 檢查同一份紀錄，後端也可以用同一套函式</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLotHold } from '@/components/library'</code>
        </p>
        <LotHoldDemo />
        <ChptCodeBlock class="mt-6" :code="lotHoldSample" />
        <ApiTable of="ChptLotHold" title="Props" :rows="lotHoldProps" />
        <ApiTable of="ChptLotHold" title="Events / 方法（ref）" :rows="lotHoldEvents" />
        <ApiTable of="-" title="LotHoldEntry / 工具函式" :rows="lotHoldHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>凍結要真的有效，必須由後端在投料、出貨的 API 擋下凍結中的批；
          畫面上的狀態只是讓現場即時看到。</p>
      </DocLazy>
    </section>

    <section id="chpt-kanban-replenish" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptKanbanReplenish 看板補料</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>線邊料箱空了，掃箱上的看板卡叫料；物料員送到時掃同一張卡結案。超過補料時限還沒送到就標示逾期。
          呼叫技術員、品保支援用 ChptHelpRequest；照揀料單揀貨用 ChptPutaway。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>mode="request"</code>（預設）掃卡發出需求；同一張卡已在等待中不會重複叫料（送出 <code>duplicate</code>，顯示已等多久）</li>
          <li><code>mode="deliver"</code> 掃卡結案；這張卡沒有需求時提示錯誤。線邊也想直接按送達時加 <code>allow-deliver</code></li>
          <li>清單列出等待中的需求與已等時間，超過 <code>lead-time</code>（預設 30 分鐘）變紅並送出一次 <code>late</code>；上方顯示平均補料時間</li>
          <li>線邊與倉庫的畫面共用同一份 <code>v-model</code>（由後端同步），兩邊看到的狀態就一致</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptKanbanReplenish } from '@/components/library'</code>
        </p>
        <KanbanReplenishDemo />
        <ChptCodeBlock class="mt-6" :code="kanbanReplenishSample" />
        <ApiTable of="ChptKanbanReplenish" title="Props" :rows="kanbanReplenishProps" />
        <ApiTable of="ChptKanbanReplenish" title="Events / 方法（ref）" :rows="kanbanReplenishEvents" />
        <ApiTable of="-" title="KanbanCard / 工具函式" :rows="kanbanReplenishHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-tool-checkout" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptToolCheckout 工具借還</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>工具室或線邊工具櫃，刷借用人識別證、掃工具借出；歸還時掃工具、選歸還狀況。清單列出借出中與逾期未還的工具。
          工具的使用壽命請看範例元件 ChptToolLife；上崗前的資格檢查用 ChptQualificationGate。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>借：刷識別證後可以連續掃多件工具；也可以先掃工具再刷卡。條碼不是工具時就當作識別證（有 <code>lookup</code> 時查人員，查無此人送出 <code>unknown</code>）</li>
          <li>還：直接掃借出中的工具，選「良好」或「損壞」；損壞會用警示提示並記在紀錄的 <code>condition</code></li>
          <li>每件工具同時只能借給一個人；借用期限用工具的 <code>loanMs</code>，沒給時用 <code>loan-ms</code>（預設 8 小時），超過就變紅並送出一次 <code>overdue</code></li>
          <li><code>max-per-person</code> 限制每人同時借幾件，超過送出 <code>blocked</code>；借用人刷卡後 <code>reset-after</code> 沒動作自動結束</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptToolCheckout } from '@/components/library'</code>
        </p>
        <ToolCheckoutDemo />
        <ChptCodeBlock class="mt-6" :code="toolCheckoutSample" />
        <ApiTable of="ChptToolCheckout" title="Props" :rows="toolCheckoutProps" />
        <ApiTable of="ChptToolCheckout" title="Events / 方法（ref）" :rows="toolCheckoutEvents" />
        <ApiTable of="-" title="ToolItem / 工具函式" :rows="toolCheckoutHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-part-replace" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPartReplace 維修換件</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>維修站換零件時留下追溯紀錄：掃產品序號、選位置、掃拆下的舊零件與換上的新零件。
          只記重工次數用 ChptReworkLimit；組裝時收集零件序號用 ChptSerialCollector。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>新零件要符合位置的 <code>pattern</code>（<code>*</code> 為萬用字元，不分大小寫），不能和拆下的相同，也不能是用過的序號（裝過或拆下過）</li>
          <li>這個位置換過時，舊零件要和紀錄上裝的一致；<code>:strict-old="false"</code> 改成只提醒</li>
          <li>有給 <code>reasons</code> 時，掃完新零件要選維修原因才記錄；只有一個位置時跳過選位置</li>
          <li>完成後可以「同一台換其他位置」或掃下一台的序號；下方列出這台產品的換件紀錄</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPartReplace } from '@/components/library'</code>
        </p>
        <PartReplaceDemo />
        <ChptCodeBlock class="mt-6" :code="partReplaceSample" />
        <ApiTable of="ChptPartReplace" title="Props" :rows="partReplaceProps" />
        <ApiTable of="ChptPartReplace" title="Events / 方法（ref）" :rows="partReplaceEvents" />
        <ApiTable of="-" title="PartPosition / 工具函式" :rows="partReplaceHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-reel-splice" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptReelSplice 接料確認</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>上料點（SMT 站位、料斗、線軸架）快用完要接新料時，確認新料的料號正確並留下接料紀錄。
          整台機的上料核對看範例元件 ChptFeederMap；先進先出用 ChptFifoCheck。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>點選或掃上料點代號，再掃新料標籤；沒選上料點時，若只有一個上料點用這個料號就自動對應，多個時請先選</li>
          <li>新料的料號要和上料點一致、不能是目前裝著或用過的料捲、不能過期（<code>parse</code> 回傳 <code>expiresAt</code> 時檢查）</li>
          <li>預設標籤格式 <code>料捲|料號|批號|數量</code>（也接受 ; 或逗號）；其他格式用 <code>parse</code> 自訂，回傳 null 為讀不到</li>
          <li>紀錄記下接料前後的料捲（<code>fromReel</code> → <code>toReel</code>），可以追溯每一捲料用在哪個站位</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptReelSplice } from '@/components/library'</code>
        </p>
        <ReelSpliceDemo />
        <ChptCodeBlock class="mt-6" :code="reelSpliceSample" />
        <ApiTable of="ChptReelSplice" title="Props" :rows="reelSpliceProps" />
        <ApiTable of="ChptReelSplice" title="Events / 方法（ref）" :rows="reelSpliceEvents" />
        <ApiTable of="-" title="FeedPoint / 工具函式" :rows="reelSpliceHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-carrier-bind" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCarrierBind 載具綁定</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>產品放上治具、托盤或周轉箱時，把序號綁到載具上；後段站別掃載具就知道上面有哪些產品，下線時解綁、載具回收再用。
          有固定穴位的托盤用 ChptTrayMap；出貨裝箱用 ChptCartonPack。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>mode="bind"</code>：掃載具 → 連續掃序號綁上去，到容量時送出 <code>full</code>；再掃另一個載具就換過去</li>
          <li><code>mode="unbind"</code>：掃載具後確認整個解綁，或直接掃序號只解綁那一件</li>
          <li>一個序號同時只能綁在一個載具；已綁在別處時擋下，<code>allow-move</code> 時直接移過來（先送出舊載具的 <code>unbind</code>）</li>
          <li>載具條碼由 <code>carriers</code> 清單或 <code>carrier-pattern</code>（例如 <code>TOTE-*</code>）判斷；都沒給時，沒有目前載具時掃到的就當作載具</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCarrierBind } from '@/components/library'</code>
        </p>
        <CarrierBindDemo />
        <ChptCodeBlock class="mt-6" :code="carrierBindSample" />
        <ApiTable of="ChptCarrierBind" title="Props" :rows="carrierBindProps" />
        <ApiTable of="ChptCarrierBind" title="Events / 方法（ref）" :rows="carrierBindEvents" />
        <ApiTable of="-" title="Carrier / 工具函式" :rows="carrierBindHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-material-return" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMaterialReturn 退料</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>工單結束或換線時，把線邊剩下的料退回倉庫：掃料捲標籤、輸入剩餘數量、選退料原因。
          秤重算數量用 ChptCountingScale 再把結果帶進來；拆批分包用 ChptLotSplit。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>剩餘數量必須大於 0 且不超過發料數量；畫面同時顯示用掉的數量（紀錄的 <code>usedQty</code>）</li>
          <li>原因設定 <code>quarantine</code> 時退到隔離區（預設的「不良」「錯料」），<code>needsNote</code> 時要填備註</li>
          <li>同一捲料不能重複退料；有 <code>lookup</code> 時依條碼查發料資料，沒給時解析標籤 <code>料捲|料號|批號|數量</code></li>
          <li>清單列出今天的退料；<code>return</code> 事件可以用來列印退料標籤或更新庫存</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMaterialReturn } from '@/components/library'</code>
        </p>
        <MaterialReturnDemo />
        <ChptCodeBlock class="mt-6" :code="materialReturnSample" />
        <ApiTable of="ChptMaterialReturn" title="Props" :rows="materialReturnProps" />
        <ApiTable of="ChptMaterialReturn" title="Events / 方法（ref）" :rows="materialReturnEvents" />
        <ApiTable of="-" title="MaterialItem / 工具函式" :rows="materialReturnHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-program-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptProgramCheck 程式版本確認</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>開工或換線前，確認每台機台載入的程式與版本和工單要求的一致，避免用錯程式整批報廢。
          比對整份參數內容用 ChptDiffViewer；防呆治具的驗證用 ChptErrorProofCheck。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>掃機台條碼（或點選）→ 掃機台畫面或程式單上的程式條碼；程式名稱或版本不符時擋下並列出要求與實際載入的內容</li>
          <li><code>requirements</code> 沒給 <code>rev</code> 時只比對程式名稱；預設條碼格式 <code>程式@版本</code>，其他格式用 <code>parse</code></li>
          <li>每台的狀態由紀錄推算（未確認、通過、不符）；換工單讓要求改變時，舊的確認變成「需重新確認」</li>
          <li>全部機台都通過時送出一次 <code>ready</code>，可以用來解鎖開工按鈕</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptProgramCheck } from '@/components/library'</code>
        </p>
        <ProgramCheckDemo />
        <ChptCodeBlock class="mt-6" :code="programCheckSample" />
        <ApiTable of="ChptProgramCheck" title="Props" :rows="programCheckProps" />
        <ApiTable of="ChptProgramCheck" title="Events / 方法（ref）" :rows="programCheckEvents" />
        <ApiTable of="-" title="ProgramRequirement / 工具函式" :rows="programCheckHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-shipment-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptShipmentCheck 出貨點交</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>出貨前依出貨單逐項點交：掃每一箱的標籤，依料號累加數量，全部剛好到齊才放行出貨。
          裝箱時收集序號用 ChptCartonPack；依順序逐一掃描用 ChptScanSequence。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每一項顯示已點交數量、箱數與狀態（未點交、點交中、到齊、超量）；上方顯示總數與進度</li>
          <li>料號不在出貨單上、同一箱掃兩次、會超過出貨數量都會擋下；<code>allow-over</code> 時允許超量並標示</li>
          <li>掃錯可以在已點交清單移除；全部剛好到齊時送出一次 <code>complete</code></li>
          <li>預設箱標籤格式 <code>箱號|料號|數量</code>，其他格式用 <code>parse</code>（例如搭配 parseGs1 讀 SSCC 與數量）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptShipmentCheck } from '@/components/library'</code>
        </p>
        <ShipmentCheckDemo />
        <ChptCodeBlock class="mt-6" :code="shipmentCheckSample" />
        <ApiTable of="ChptShipmentCheck" title="Props" :rows="shipmentCheckProps" />
        <ApiTable of="ChptShipmentCheck" title="Events / 方法（ref）" :rows="shipmentCheckEvents" />
        <ApiTable of="-" title="ShipmentLine / 工具函式" :rows="shipmentCheckHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-route-interlock" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRouteInterlock 過站檢查</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>每個工站掃序號時先檢查途程：前面的站都做完且是良品才能在這一站作業，避免跳站、不良品流到下一站。
          看整張工單各站的投入與良率用範例 ChptRouteCard；連續不良要鎖機用 ChptNgLock。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>擋下四種情況：工站不在途程、跳站（列出沒做的站）、前面某站最後一次是不良、這一站已經過了</li>
          <li>不良品修理後可以在原站重測；選配站（<code>optional</code>）沒做不算跳站；<code>allow-repeat</code> 允許重複過站</li>
          <li><code>result-mode="ask"</code> 通過後選良品或不良；<code>"pass"</code> 掃描通過直接記良品（只負責檢查的站）</li>
          <li>上方顯示本站良品、不良與一次良率（<code>since</code> 之後）；途程列出序號在每一站的狀態</li>
          <li>前端檢查是給作業員即時回饋，後端收到過站資料時要用 <code>checkRoute</code> 再檢查一次</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptRouteInterlock } from '@/components/library'</code>
        </p>
        <RouteInterlockDemo />
        <ChptCodeBlock class="mt-6" :code="routeInterlockSample" />
        <ApiTable of="ChptRouteInterlock" title="Props" :rows="routeInterlockProps" />
        <ApiTable of="ChptRouteInterlock" title="Events / 方法（ref）" :rows="routeInterlockEvents" />
        <ApiTable of="-" title="RouteStation / 工具函式" :rows="routeInterlockHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-kit-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptKitCheck 配件齊套確認</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>封箱前確認每一台的配件都放齊了（說明書、線材、變壓器、保固卡），避免客訴少配件。
          把多台主機裝進外箱用 ChptCartonPack；出貨依出貨單點交外箱用 ChptShipmentCheck。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依機種的配件清單逐一掃描，每項顯示 已掃 / 需要；全部到齊送出 <code>complete</code> 並換下一台</li>
          <li>擋下清單外的配件、超過數量；有序號的配件用 <code>pattern</code>（例如 <code>ADP65-*</code>），同一個序號不能掃兩次</li>
          <li><code>require-serial</code> 每台先掃主機序號（可用 <code>serial-pattern</code> 限制機種），已齊套過的序號會擋下</li>
          <li>v-model 是已齊套的台，每台記下主機序號與掃到的配件條碼，可追溯</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptKitCheck } from '@/components/library'</code>
        </p>
        <KitCheckDemo />
        <ChptCodeBlock class="mt-6" :code="kitCheckSample" />
        <ApiTable of="ChptKitCheck" title="Props" :rows="kitCheckProps" />
        <ApiTable of="ChptKitCheck" title="Events / 方法（ref）" :rows="kitCheckEvents" />
        <ApiTable of="-" title="KitItem / 工具函式" :rows="kitCheckHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-lot-merge" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLotMerge 併批</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>把同料號的零星批合成一批，例如尾數合箱、散料合盤，並保留來源批追溯。
          反過來把一批拆成幾批用 ChptLotSplit；凍結的批由 ChptLotHold 管理。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每掃一批由 <code>lookup</code> 查批號資料（可以是 async），檢查料號相同、沒有凍結</li>
          <li><code>max-span-days</code> 限制日期差距、<code>max-qty</code> 限制合併後總量（容器容量）、<code>max-lots</code> 限制批數</li>
          <li>預覽合併結果：日期與有效期限取來源批中最早的，先進先出與過期管控才不會出錯</li>
          <li>確認後送出 <code>merge</code>（含來源批與數量），新批號由 <code>merge-id</code> 產生</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLotMerge } from '@/components/library'</code>
        </p>
        <LotMergeDemo />
        <ChptCodeBlock class="mt-6" :code="lotMergeSample" />
        <ApiTable of="ChptLotMerge" title="Props" :rows="lotMergeProps" />
        <ApiTable of="ChptLotMerge" title="Events / 方法（ref）" :rows="lotMergeEvents" />
        <ApiTable of="-" title="MergeLot / 工具函式" :rows="lotMergeHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-pallet-build" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPalletBuild 棧板堆疊</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>出貨前把封好的箱子掃上棧板。產品裝箱用 ChptCartonPack；出貨時對照出貨單點交用 ChptShipmentCheck。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>per-layer</code> × <code>layers</code> 決定一板幾箱，畫出每層的堆疊情形；一層放滿送出 <code>layer</code></li>
          <li>以第一箱為準：<code>same-order</code>、<code>same-dest</code> 擋下別張訂單或別的目的地，<code>mixed-parts</code> 為 false 時不能混料號</li>
          <li><code>max-weight</code> 含棧板重（<code>tare</code>），接近上限時重量轉為警示色</li>
          <li>滿板時提示封板；<code>allow-partial</code> 可以未滿封板（尾板）。封板送出 <code>close</code> 後清空，換下一板</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPalletBuild } from '@/components/library'</code>
        </p>
        <PalletBuildDemo />
        <ChptCodeBlock class="mt-6" :code="palletBuildSample" />
        <ApiTable of="ChptPalletBuild" title="Props" :rows="palletBuildProps" />
        <ApiTable of="ChptPalletBuild" title="Events / 方法（ref）" :rows="palletBuildEvents" />
        <ApiTable of="-" title="PalletCarton / 工具函式" :rows="palletBuildHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-consumable-issue" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptConsumableIssue 耗材領用</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>手套、刀片、烙鐵頭、擦拭布等耗材依人員限量領用。要歸還的工具用 ChptToolCheckout；刷卡取得領用人用 ChptBadgeLogin。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>沒有 <code>person</code> 時不能領；掃耗材條碼或點卡片，每次領 1 個單位</li>
          <li><code>quota</code> 是每人每期間的上限，期間從 <code>period-start</code> 開始（預設當天 0 點，可傳班別開始時間）</li>
          <li><code>exchange</code> 的耗材要以舊換新：再掃一次舊品條碼，或按「已繳回舊品」才發放</li>
          <li>可撤銷這位領用人最後一筆；領用紀錄由 v-model 保存，後端可用 <code>checkIssue</code> 再檢查一次</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptConsumableIssue } from '@/components/library'</code>
        </p>
        <ConsumableIssueDemo />
        <ChptCodeBlock class="mt-6" :code="consumableIssueSample" />
        <ApiTable of="ChptConsumableIssue" title="Props" :rows="consumableIssueProps" />
        <ApiTable of="ChptConsumableIssue" title="Events / 方法（ref）" :rows="consumableIssueEvents" />
        <ApiTable of="-" title="Consumable / 工具函式" :rows="consumableIssueHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-rma-receive" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRmaReceive 客退品收貨</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>依 RMA 單收客戶退回的產品，記錄保固狀態與故障現象，交給後續的維修或分析。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>有序號的品項逐台比對；沒有序號的依料號點數量（<code>qty</code>），收滿就擋下</li>
          <li>依出貨日（<code>shippedAt</code>）加保固天數判斷保固內或已過保，出貨日不明顯示保固未知</li>
          <li>給 <code>symptoms</code> 時每件都要選故障現象（使用 ChptReasonPicker，常用的排前面）</li>
          <li>不在 RMA 單上的品項（客戶寄錯）要按「仍要收下」才記錄為非預期品；<code>allow-unexpected</code> 為 false 時直接擋下</li>
          <li>RMA 單上的品項全部收齊時送出 <code>complete</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptRmaReceive } from '@/components/library'</code>
        </p>
        <RmaReceiveDemo />
        <ChptCodeBlock class="mt-6" :code="rmaReceiveSample" />
        <ApiTable of="ChptRmaReceive" title="Props" :rows="rmaReceiveProps" />
        <ApiTable of="ChptRmaReceive" title="Events / 方法（ref）" :rows="rmaReceiveEvents" />
        <ApiTable of="-" title="RmaOrder / 工具函式" :rows="rmaReceiveHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-container-ledger" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptContainerLedger 周轉箱收發</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>周轉箱、塑膠棧板、料架等可回收容器跟著貨送到客戶或供應商，之後要收回；記錄每一筆發出、收回，隨時知道誰手上還有幾個。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>選往來對象（<code>v-model:partner</code>）與發出／收回，掃容器條碼數量 +1，也可以按 +／− 調整</li>
          <li>確認後每種容器記一筆（可填單號），下方表格列出每個往來對象的在外結餘</li>
          <li>收回超過對方手上的結餘時擋下；<code>allow-over-return</code> 時允許（例如期初沒有登記），結餘會變成負數並以紅字顯示</li>
          <li>紀錄由 v-model 保存，後端可用 <code>containerBalances</code> 做對帳或押金計算</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptContainerLedger } from '@/components/library'</code>
        </p>
        <ContainerLedgerDemo />
        <ChptCodeBlock class="mt-6" :code="containerLedgerSample" />
        <ApiTable of="ChptContainerLedger" title="Props" :rows="containerLedgerProps" />
        <ApiTable of="ChptContainerLedger" title="Events / 方法（ref）" :rows="containerLedgerEvents" />
        <ApiTable of="-" title="ContainerMove / 工具函式" :rows="containerLedgerHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-sign-in-sheet" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSignInSheet 訓練簽到</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>教育訓練、早會、安全宣導依應到名單刷卡簽到，留下出席紀錄。上崗前檢查證照用 ChptQualificationGate。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>刷卡或輸入工號簽到；超過 <code>start-at</code> 加 <code>grace-minutes</code> 才到的標為遲到</li>
          <li>不在名單上的人列為名單外（<code>resolve-name</code> 可以查姓名）；<code>allow-walk-in</code> 為 false 時擋下</li>
          <li>未到的人列成按鈕，主持人可以點一下代簽（標示「代簽」）；簽錯可以取消</li>
          <li>出席率只算名單內的人，即時更新</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSignInSheet } from '@/components/library'</code>
        </p>
        <SignInSheetDemo />
        <ChptCodeBlock class="mt-6" :code="signInSheetSample" />
        <ApiTable of="ChptSignInSheet" title="Props" :rows="signInSheetProps" />
        <ApiTable of="ChptSignInSheet" title="Events / 方法（ref）" :rows="signInSheetEvents" />
        <ApiTable of="-" title="SignInRecord / 工具函式" :rows="signInSheetHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-asn-receive" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAsnReceive 進料收貨</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>供應商送貨到廠，依出貨通知（ASN）逐箱掃標籤點收，收完列出短收、多收、破損差異。點數盤點用 ChptStockCount，上架用 ChptPutaway。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>標籤有數量就直接收；只有料號時輸入這一箱的數量（預帶剩餘數量）與破損數</li>
          <li>擋下不在 ASN 上的料號，以及超過 <code>tolerance.over</code> 多收容許的數量</li>
          <li>每一行顯示待收、還差、收齊、多收；短收在 <code>tolerance.under</code> 以內也算收齊</li>
          <li>全部收齊時送出 <code>complete</code>；按完成收貨送出 <code>finish</code> 與差異清單（可以帶短收結案）；可撤銷上一箱</li>
          <li>標籤格式預設「料號|數量|批號」，可用 <code>parse</code> 換成自己的解析</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptAsnReceive } from '@/components/library'</code>
        </p>
        <AsnReceiveDemo />
        <ChptCodeBlock class="mt-6" :code="asnReceiveSample" />
        <ApiTable of="ChptAsnReceive" title="Props" :rows="asnReceiveProps" />
        <ApiTable of="ChptAsnReceive" title="Events / 方法（ref）" :rows="asnReceiveEvents" />
        <ApiTable of="-" title="Asn / 工具函式" :rows="asnReceiveHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-waste-log" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptWasteLog 廢棄物登錄</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>現場把廢棄物分類秤重登錄，有害廢棄物附清運聯單，月底統計各類重量。單純秤重站用 ChptWeighStation。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>點選或掃描分類代碼開始登錄；有 <code>reading</code> 時可以一鍵帶入秤的讀值</li>
          <li>有害廢棄物（<code>hazardous</code>）必須填聯單編號；選了有害分類時掃到的其他條碼會填進聯單欄位</li>
          <li>擋下格式不對（<code>manifest-pattern</code>）或已經登錄過的聯單</li>
          <li>每一類顯示本月重量與上限進度；某一類第一次超過上限時送出 <code>over-limit</code></li>
          <li>最近登錄可以逐筆刪除；產出單位用 <code>v-model:source</code> 記住</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptWasteLog } from '@/components/library'</code>
        </p>
        <WasteLogDemo />
        <ChptCodeBlock class="mt-6" :code="wasteLogSample" />
        <ApiTable of="ChptWasteLog" title="Props" :rows="wasteLogProps" />
        <ApiTable of="ChptWasteLog" title="Events / 方法（ref）" :rows="wasteLogEvents" />
        <ApiTable of="-" title="WasteEntry / 工具函式" :rows="wasteLogHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-dock-queue" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDockQueue 月台排隊</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>收貨 / 出貨月台管理：貨車到廠報到排隊，月台空出時叫號，記錄等候與裝卸時間。進料點收用 ChptAsnReceive，出貨點交用 ChptShipmentCheck。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>報到時選收貨或出貨，可以附單號；同一台車還在廠內時不能重複報到</li>
          <li>月台用 <code>kinds</code> 限定車種、<code>closed</code> 暫停；「叫下一台」叫排最久、車種相符的車</li>
          <li>叫號後按到位開始作業，完成後離開；叫號沒來可以退回隊伍（保留原報到時間），排隊中的車可以取消</li>
          <li>掃描車牌一次完成目前這一步：報到 → 到位 → 離開</li>
          <li>等候超過 <code>long-wait</code> 分鐘的車標成紅色；上方顯示平均等候與平均作業時間</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDockQueue } from '@/components/library'</code>
        </p>
        <DockQueueDemo />
        <ChptCodeBlock class="mt-6" :code="dockQueueSample" />
        <ApiTable of="ChptDockQueue" title="Props" :rows="dockQueueProps" />
        <ApiTable of="ChptDockQueue" title="Events / 方法（ref）" :rows="dockQueueEvents" />
        <ApiTable of="-" title="DockVisit / 工具函式" :rows="dockQueueHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-visitor-log" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptVisitorLog 訪客登記</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>警衛室或櫃台登記入廠訪客、發放訪客證，離廠時收回，隨時知道誰還在廠內。員工訓練簽到用 ChptSignInSheet；貨車報到用 ChptDockQueue。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>填姓名、公司、受訪人、訪客證號（可掃描帶入）與事由後入廠登記</li>
          <li><code>require-briefing</code> 時要勾選已閱讀安全須知才能入廠；<code>briefing</code> 列出須知內容</li>
          <li>擋下還在使用中的訪客證號；離廠時刷訪客證或按「離廠」</li>
          <li>在廠名單顯示入廠時間與停留分鐘，超過 <code>max-stay</code> 的標紅並計入逾時人數</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptVisitorLog } from '@/components/library'</code>
        </p>
        <VisitorLogDemo />
        <ChptCodeBlock class="mt-6" :code="visitorLogSample" />
        <ApiTable of="ChptVisitorLog" title="Props" :rows="visitorLogProps" />
        <ApiTable of="ChptVisitorLog" title="Events / 方法（ref）" :rows="visitorLogEvents" />
        <ApiTable of="-" title="VisitorVisit / 工具函式" :rows="visitorLogHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-mold-life" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMoldLife 模具壽命</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>射出、沖壓等以打數計算壽命的模具：累計打數、到保養打數要保養、到壽命上限停用。一般工具借還用 ChptToolCheckout；設備保養排程用 ChptPmSchedule 範例。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>掃模具代碼上機（換模時原本的模具自動下機），目前上機的模具用 <code>v-model:mounted</code> 保存</li>
          <li>按「+1 打」或輸入打數累計；接上設備計數器時直接呼叫 <code>count(n)</code></li>
          <li>到 <code>warn</code> 比例時先提醒；到保養打數送出 <code>pm-due</code>，完成保養（保養打數歸零）前不能再上機</li>
          <li>到壽命上限送出 <code>end-of-life</code>，之後不能上機也不能保養；<code>pmInterval</code>、<code>life</code> 為 0 時不管控</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMoldLife } from '@/components/library'</code>
        </p>
        <MoldLifeDemo />
        <ChptCodeBlock class="mt-6" :code="moldLifeSample" />
        <ApiTable of="ChptMoldLife" title="Props" :rows="moldLifeProps" />
        <ApiTable of="ChptMoldLife" title="Events / 方法（ref）" :rows="moldLifeEvents" />
        <ApiTable of="-" title="Mold / 工具函式" :rows="moldLifeHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-patrol-route" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPatrolRoute 巡邏打點</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>警衛夜巡、設備巡檢等「依路線到各點掃描」的工作，留下到點時間與異常紀錄。定時巡檢提醒用 ChptInspectionDue。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依 <code>points</code> 的順序巡邏；<code>ordered</code> 時擋下跳點，關掉時跳過的點標為漏掃</li>
          <li>掃到檢查點後顯示這一點要看什麼（<code>hint</code>），選正常或異常；異常必須寫說明</li>
          <li>路線上每一點顯示到點時間、異常說明；全部掃完送出 <code>complete</code></li>
          <li>按結束巡邏送出 <code>finish</code>：漏掃的點、異常清單與花費分鐘；可以撤銷上一點</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPatrolRoute } from '@/components/library'</code>
        </p>
        <PatrolRouteDemo />
        <ChptCodeBlock class="mt-6" :code="patrolRouteSample" />
        <ApiTable of="ChptPatrolRoute" title="Props" :rows="patrolRouteProps" />
        <ApiTable of="ChptPatrolRoute" title="Events / 方法（ref）" :rows="patrolRouteEvents" />
        <ApiTable of="-" title="PatrolHit / 工具函式" :rows="patrolRouteHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-meter-reading" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMeterReading 抄表</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>每月或每班抄水、電、氣、壓縮空氣等錶頭，現場掃錶頭標籤後直接輸入讀數，算出用量回報能源管理。即時電力曲線用 EnergyLoadChart。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>用量 = (這次讀數 − 上次讀數) × <code>multiplier</code>；錶頭到 <code>rollover</code> 會歸零重來，照樣算出正確用量</li>
          <li>讀數比上次小（又沒有設 <code>rollover</code>）會擋下；用量超過 <code>maxUsage</code> 要寫原因，並送出 <code>high-usage</code></li>
          <li>輸入讀數時即時顯示用量；清單列出每個錶這次的讀數、用量與歸零／偏高標記，下方是各單位合計</li>
          <li>同一輪每個錶只抄一次，全部抄完送出 <code>complete</code>；可以撤銷上一筆</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMeterReading } from '@/components/library'</code>
        </p>
        <MeterReadingDemo />
        <ChptCodeBlock class="mt-6" :code="meterReadingSample" />
        <ApiTable of="ChptMeterReading" title="Props" :rows="meterReadingProps" />
        <ApiTable of="ChptMeterReading" title="Events / 方法（ref）" :rows="meterReadingEvents" />
        <ApiTable of="-" title="Meter / 工具函式" :rows="meterReadingHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-forklift-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptForkliftCheck 堆高機點檢</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>堆高機、拖板車等廠內車輛的班前點檢：掃車號、抄小時表、逐項點檢，關鍵項目不合格就停用。一般設備的上鎖掛牌用 ChptLockout。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每個 <code>items</code> 項目都要選合格或不合格，可一鍵全部合格；有不合格要寫說明</li>
          <li><code>critical</code> 項目不合格就停用（<code>v-model:fleet</code> 的 <code>lockedOut</code>），送出 <code>lockout</code>；停用中的車掃描時會擋下，維修後按放行</li>
          <li>一般項目不合格仍可使用，清單標示待修；小時表不能比上次小，到 <code>serviceAt</code> 送出 <code>service-due</code></li>
          <li>清單顯示每台車今天的點檢結果、時間與點檢人</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptForkliftCheck } from '@/components/library'</code>
        </p>
        <ForkliftCheckDemo />
        <ChptCodeBlock class="mt-6" :code="forkliftCheckSample" />
        <ApiTable of="ChptForkliftCheck" title="Props" :rows="forkliftCheckProps" />
        <ApiTable of="ChptForkliftCheck" title="Events / 方法（ref）" :rows="forkliftCheckEvents" />
        <ApiTable of="-" title="ForkliftInspection / 工具函式" :rows="forkliftCheckHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-near-miss" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptNearMiss 虛驚事件回報</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>現場人員回報「差點出事」的虛驚事件，並追蹤改善到結案。需要即時呼叫支援用 ChptHelpRequest。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>填地點、類別、嚴重度、經過與當下處置後送出（<code>allowAnonymous</code> 時可匿名）；經過至少 <code>minLength</code> 個字</li>
          <li>依嚴重度給改善期限（<code>dueDays</code>，預設輕微 14、中等 7、嚴重 3 天），編號為 NM-年月日-流水號</li>
          <li>清單追蹤 待改善 → 已改善（填改善對策）→ 結案；<code>canClose</code> 決定能不能結案，逾期的標紅</li>
          <li>標題列顯示待改善、逾期與嚴重未結的件數</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptNearMiss } from '@/components/library'</code>
        </p>
        <NearMissDemo />
        <ChptCodeBlock class="mt-6" :code="nearMissSample" />
        <ApiTable of="ChptNearMiss" title="Props" :rows="nearMissProps" />
        <ApiTable of="ChptNearMiss" title="Events / 方法（ref）" :rows="nearMissEvents" />
        <ApiTable of="-" title="NearMissReport / 工具函式" :rows="nearMissHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-dim-weight" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDimWeight 材積重量測</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>出貨前量箱子的長寬高與實重，算出運費依據的計費重並抓出超規件。單純秤重用 ChptWeighStation，裝箱用 ChptCartonPack。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>材積重 = 長 × 寬 × 高 ÷ 承運商的 <code>divisor</code>；計費重取實重與材積重較大者，再依 <code>roundTo</code> 進位</li>
          <li>可一鍵帶入量測器（<code>measured</code>）與磅秤（<code>reading</code>）讀數；輸入時即時預覽，標示依材積或依實重</li>
          <li>超過 <code>maxLength</code>、<code>maxGirth</code>（長 + 2 × (寬 + 高)）或 <code>maxWeight</code> 標示超規並送出 <code>oversize</code></li>
          <li>多個承運商時可切換（<code>v-model:carrier</code>）；清單列出最近幾箱與合計計費重，可撤銷上一箱</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDimWeight } from '@/components/library'</code>
        </p>
        <DimWeightDemo />
        <ChptCodeBlock class="mt-6" :code="dimWeightSample" />
        <ApiTable of="ChptDimWeight" title="Props" :rows="dimWeightProps" />
        <ApiTable of="ChptDimWeight" title="Events / 方法（ref）" :rows="dimWeightEvents" />
        <ApiTable of="-" title="DimCarrier / 工具函式" :rows="dimWeightHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-scrap-log" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptScrapLog 報廢登錄</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>現場報廢料件時登錄數量、原因與金額，大額報廢要主管核准。依重量登錄廢棄物用 ChptWasteLog，序號件的重工上限用 ChptReworkLimit。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>掃料號後填數量、選原因（<code>reasons</code>），可選站別（<code>stations</code>、<code>v-model:station</code>）與寫備註</li>
          <li>依 <code>parts</code> 的單位成本即時算出報廢金額；達 <code>approvalThreshold</code> 要輸入主管工號，<code>approvers</code> 有給時要在名單內</li>
          <li>報廢單號為 SC-年月日-流水號；下方依金額排出原因柏拉圖，列出最近的報廢單</li>
          <li>可撤銷上一筆；<code>currency</code> 設定金額前綴</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptScrapLog } from '@/components/library'</code>
        </p>
        <ScrapLogDemo />
        <ChptCodeBlock class="mt-6" :code="scrapLogSample" />
        <ApiTable of="ChptScrapLog" title="Props" :rows="scrapLogProps" />
        <ApiTable of="ChptScrapLog" title="Events / 方法（ref）" :rows="scrapLogEvents" />
        <ApiTable of="-" title="ScrapEntry / 工具函式" :rows="scrapLogHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-work-permit" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptWorkPermit 作業許可</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>動火、侷限空間、高處等危險作業開工前開立許可，確認安全措施與氣體偵測，並盯住有效時間。設備檢修的能源隔離用 ChptLockout，人員上崗資格用 ChptQualificationGate。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>選許可種類（<code>templates</code>）、地點與作業內容，逐項勾選安全措施；種類有 <code>gases</code> 時要輸入每種氣體讀值，超出範圍就不能開立</li>
          <li><code>needWatcher</code> 的種類要填監視人；許可單號為 PTW-年月日-流水號，有效時間依 <code>validHours</code></li>
          <li>清單依逾時、快到期、有效排序並顯示倒數；到期前 <code>warnMinutes</code> 分標示快到期，逾時還沒關閉會送出 <code>expire</code> 並提醒</li>
          <li>完工時關閉許可，可寫完工說明；已關閉的許可保留最近 <code>closedCount</code> 張</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptWorkPermit } from '@/components/library'</code>
        </p>
        <WorkPermitDemo />
        <ChptCodeBlock class="mt-6" :code="workPermitSample" />
        <ApiTable of="ChptWorkPermit" title="Props" :rows="workPermitProps" />
        <ApiTable of="ChptWorkPermit" title="Events / 方法（ref）" :rows="workPermitEvents" />
        <ApiTable of="-" title="PermitTemplate / 工具函式" :rows="workPermitHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-five-s-audit" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFiveSAudit 5S 稽核</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>定期到各區域做 5S 稽核，逐項打分、記錄缺失並追蹤進步。是非題式的班前點檢用 ChptForkliftCheck 或 ChptEsdCheck，巡邏打點用 ChptPatrolRoute。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>稽核項目（<code>items</code>）依整理、整頓、清掃、清潔、素養分組，每項打 0 到 <code>maxScore</code> 分</li>
          <li>分數小於等於 <code>noteBelow</code> 的項目要寫缺失說明才能送出</li>
          <li>即時算出各類與總分百分比，依 <code>grades</code> 門檻給等級，並和同區域上次稽核比較</li>
          <li>稽核單號為 5S-年月日-流水號；下方列出最近 <code>recentCount</code> 筆稽核與缺失數</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFiveSAudit } from '@/components/library'</code>
        </p>
        <FiveSAuditDemo />
        <ChptCodeBlock class="mt-6" :code="fiveSAuditSample" />
        <ApiTable of="ChptFiveSAudit" title="Props" :rows="fiveSAuditProps" />
        <ApiTable of="ChptFiveSAudit" title="Events / 方法（ref）" :rows="fiveSAuditEvents" />
        <ApiTable of="-" title="FiveSItem / 工具函式" :rows="fiveSAuditHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-heat-stress" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHeatStress 熱危害作息</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>高溫作業場所量測 WBGT，依工作負荷決定每小時作業與休息時間，超標時停止作業。一般溫溼度監控用 ChptEnvMonitor。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>輸入乾球、自然濕球、黑球溫度即時算出 WBGT；戶外日曬用 0.7 濕球 + 0.2 黑球 + 0.1 乾球，室內用 0.7 濕球 + 0.3 黑球</li>
          <li>依工作負荷（輕、中、重）與 <code>limits</code> 門檻表查出連續作業、75%、50%、25% 作息，超過最嚴的上限要停止作業（送出 <code>stop</code>）</li>
          <li>預設門檻為高溫作業勞工作息時間標準的 WBGT 值；下方表格標出目前所在的列</li>
          <li>記錄後列出各區域最新一筆量測，濕球高於乾球時視為量測錯誤</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptHeatStress } from '@/components/library'</code>
        </p>
        <HeatStressDemo />
        <ChptCodeBlock class="mt-6" :code="heatStressSample" />
        <ApiTable of="ChptHeatStress" title="Props" :rows="heatStressProps" />
        <ApiTable of="ChptHeatStress" title="Events / 方法（ref）" :rows="heatStressEvents" />
        <ApiTable of="-" title="HeatReading / 工具函式" :rows="heatStressHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-kaizen-idea" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptKaizenIdea 改善提案</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>現場人員提出改善提案，主管評分核准、追蹤實施與節省金額。安全上的虛驚事件用 ChptNearMiss，5S 現況稽核用 ChptFiveSAudit。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>提案填名稱、現況問題、改善做法、效益類別（安全、品質、成本、交期、士氣）與預估每年節省；問題加做法至少 <code>minLength</code> 個字</li>
          <li><code>canReview</code> 時可依 <code>criteria</code> 評分表打分，依 <code>tiers</code> 給等級與獎金；不給評分表時用效益 10、創意 5、水平展開 5</li>
          <li>狀態依序為待審核、已核准、已實施、已結案，待審核與已核准的提案可不採用；每次流轉都記在 <code>history</code></li>
          <li>標題列合計已實施的節省金額與獎金，清單可篩選進行中、已實施、不採用</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptKaizenIdea } from '@/components/library'</code>
        </p>
        <KaizenIdeaDemo />
        <ChptCodeBlock class="mt-6" :code="kaizenIdeaSample" />
        <ApiTable of="ChptKaizenIdea" title="Props" :rows="kaizenIdeaProps" />
        <ApiTable of="ChptKaizenIdea" title="Events / 方法（ref）" :rows="kaizenIdeaEvents" />
        <ApiTable of="-" title="KaizenIdea / 工具函式" :rows="kaizenIdeaHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-noise-dose" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptNoiseDose 噪音暴露劑量</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>評估人員一班的噪音暴露：依各作業段落的音壓級與時間算出劑量與八小時 TWA。高溫作業的作息用 ChptHeatStress。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>容許時間依 <code>criterion</code>（預設 90 dBA 八小時）與 <code>exchange</code>（預設 5 dB）計算，每高 5 dB 容許時間減半；低於 <code>cutoff</code> 不列入劑量</li>
          <li>劑量達 <code>actionDose</code>（預設 50%）標示應實施聽力保護；超過 100% 或有段落超過 <code>ceiling</code>（預設 115 dBA）時送出 <code>over</code></li>
          <li>可查在某個音壓級下還能停留多久；記錄後保留每段明細與劑量、TWA</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptNoiseDose } from '@/components/library'</code>
        </p>
        <NoiseDoseDemo />
        <ChptCodeBlock class="mt-6" :code="noiseDoseSample" />
        <ApiTable of="ChptNoiseDose" title="Props" :rows="noiseDoseProps" />
        <ApiTable of="ChptNoiseDose" title="Events / 方法（ref）" :rows="noiseDoseEvents" />
        <ApiTable of="-" title="NoiseRecord / 工具函式" :rows="noiseDoseHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-chem-storage" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptChemStorage 化學品相容存放</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>化學品放入或取出儲櫃時，依危害類別檢查能不能同櫃，並管控櫃子容量。一般耗材領用用 ChptConsumableIssue，廢液登錄用 ChptWasteLog。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>掃化學品條碼後選儲櫃與容器數放入或取出；放入時列出所有可以放的櫃子，並預選第一個</li>
          <li>依 <code>incompatible</code> 檢查不可同櫃的類別（預設易燃與氧化性、酸與鹼、酸鹼與禁水性、氧化性與禁水性），衝突時說明是跟哪一瓶衝突</li>
          <li>櫃子可用 <code>allow</code> 限定類別、用 <code>capacity</code>（公升）限制容量；取出不能超過櫃內數量</li>
          <li>存放紀錄取出記為負數，各櫃顯示目前存放與已用容量</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptChemStorage } from '@/components/library'</code>
        </p>
        <ChemStorageDemo />
        <ChptCodeBlock class="mt-6" :code="chemStorageSample" />
        <ApiTable of="ChptChemStorage" title="Props" :rows="chemStorageProps" />
        <ApiTable of="ChptChemStorage" title="Events / 方法（ref）" :rows="chemStorageEvents" />
        <ApiTable of="-" title="Chemical / 工具函式" :rows="chemStorageHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-ppe-issue" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPpeIssue 防護具發放</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>安衛室發放安全帽、手套、耳塞等防護具時，依崗位應配項目與更換週期判斷該不該發。一般耗材領用用 ChptConsumableIssue，上崗資格檢查用 ChptQualificationGate。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>刷員工證後列出崗位應配的每項防護具：未領、有效、快到期（<code>warnDays</code> 天內）、已到期，並顯示到期日</li>
          <li>有尺寸的項目要選尺寸，預設帶入人員的慣用尺寸 <code>person.sizes</code></li>
          <li>原因預設依狀態決定（未領為首次、到期為到期更換）；還在有效期內要改選損壞或遺失才能補發</li>
          <li>待發超過一項時可一次全部發放；發放紀錄記下尺寸、原因與發放人</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPpeIssue } from '@/components/library'</code>
        </p>
        <PpeIssueDemo />
        <ChptCodeBlock class="mt-6" :code="ppeIssueSample" />
        <ApiTable of="ChptPpeIssue" title="Props" :rows="ppeIssueProps" />
        <ApiTable of="ChptPpeIssue" title="Events / 方法（ref）" :rows="ppeIssueEvents" />
        <ApiTable of="-" title="PpeItem / 工具函式" :rows="ppeIssueHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-lifting-index" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLiftingIndex NIOSH 抬舉指數</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>評估人工搬運作業的腰部負荷，找出要優先改善的項目。熱環境用 ChptHeatStress，噪音用 ChptNoiseDose。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依 NIOSH 修訂抬舉公式：RWL = 23 kg × HM × VM × DM × AM × FM × CM，LI = 負重 ÷ RWL，輸入時即時計算</li>
          <li>起點一定評估；終點需要精準放置時打開開關，取兩者較大的 LI</li>
          <li>LI 超過 <code>limits.moderate</code>（預設 1）為需改善、超過 <code>limits.high</code>（預設 3）為高風險，並指出係數最小的項目與改善方向</li>
          <li>水平距離超過 63 cm、高度超過 175 cm、扭轉超過 135° 等超出公式範圍時係數為 0，提示不建議人工抬舉</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLiftingIndex } from '@/components/library'</code>
        </p>
        <LiftingIndexDemo />
        <ChptCodeBlock class="mt-6" :code="liftingIndexSample" />
        <ApiTable of="ChptLiftingIndex" title="Props" :rows="liftingIndexProps" />
        <ApiTable of="ChptLiftingIndex" title="Events / 方法（ref）" :rows="liftingIndexEvents" />
        <ApiTable of="-" title="LiftTask / 工具函式" :rows="liftingIndexHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-confined-space" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptConfinedSpace 局限空間進出管制</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>儲槽、人孔、管道等局限空間作業時，在入口刷證管控進出。開立作業許可用 ChptWorkPermit，訪客進出廠用 ChptVisitorLog。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>進出模式下刷證：不在裡面就進入、在裡面就離開；監視人模式下刷證指派或交接監視人</li>
          <li>進入前依序檢查：有作業資格、外面有監視人（監視人本人不能進入）、氣體測定合格且未超過 <code>gasMinutes</code>、人數未達 <code>maxEntrants</code></li>
          <li>測定到期前 <code>warnMinutes</code> 分鐘提醒重測；測定不合格而裡面有人時顯示撤離警示並發出 <code>evacuate</code></li>
          <li>裡面還有人時監視人不能離開；在內人員列出進入時間與停留分鐘數</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptConfinedSpace } from '@/components/library'</code>
        </p>
        <ConfinedSpaceDemo />
        <ChptCodeBlock class="mt-6" :code="confinedSpaceSample" />
        <ApiTable of="ChptConfinedSpace" title="Props" :rows="confinedSpaceProps" />
        <ApiTable of="ChptConfinedSpace" title="Events / 方法（ref）" :rows="confinedSpaceEvents" />
        <ApiTable of="-" title="CsSpace / 工具函式" :rows="confinedSpaceHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-gas-bump-test" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptGasBumpTest 氣體偵測器功能測試</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>攜帶式氣體偵測器每天使用前通入標準氣體做功能測試（bump test），確認感測器與警報正常。量具校正到期管理用 ChptInspectionDue，局限空間現場測定用 ChptConfinedSpace。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>掃序號後逐感測器輸入讀值，即時顯示相對標準濃度的偏差；超過 <code>tolerance</code>（預設 ±10%）標紅</li>
          <li>所有感測器都在容許範圍內、且聲光警報有作動才算通過；不合格時說明是哪個感測器、偏差多少</li>
          <li>通過後 <code>intervalHours</code>（預設 24 小時）內可用；<code>calDueAt</code> 已過的偵測器不能測試</li>
          <li>下方列出所有偵測器：不合格與校正逾期排最前面，接著是待測、可用</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptGasBumpTest } from '@/components/library'</code>
        </p>
        <GasBumpTestDemo />
        <ChptCodeBlock class="mt-6" :code="gasBumpTestSample" />
        <ApiTable of="ChptGasBumpTest" title="Props" :rows="gasBumpTestProps" />
        <ApiTable of="ChptGasBumpTest" title="Events / 方法（ref）" :rows="gasBumpTestEvents" />
        <ApiTable of="-" title="GbDetector / 工具函式" :rows="gasBumpTestHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-gowning-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptGowningCheck 無塵室著裝</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>進無塵室前在更衣室依序著裝，確保順序正確、洗手與風淋時間足夠。靜電點檢用 ChptEsdCheck，防護具發放用 ChptPpeIssue。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>刷證後依序點選步驟；跳步驟會被擋下並提示下一步是什麼</li>
          <li>有 <code>minSeconds</code> 的步驟先點一下開始計時，倒數結束後再點完成；時間不足會被擋下</li>
          <li>不給 <code>steps</code> 時用預設十個步驟：換鞋、洗手（20 秒）、髮帽、口罩、頭套、無塵衣、鞋套、手套、照鏡、風淋（15 秒）</li>
          <li>全部完成後記錄全程秒數；標題列顯示今日人數與平均著裝時間；<code>trained: false</code> 的人員不能開始</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptGowningCheck } from '@/components/library'</code>
        </p>
        <GowningCheckDemo />
        <ChptCodeBlock class="mt-6" :code="gowningCheckSample" />
        <ApiTable of="ChptGowningCheck" title="Props" :rows="gowningCheckProps" />
        <ApiTable of="ChptGowningCheck" title="Events / 方法（ref）" :rows="gowningCheckEvents" />
        <ApiTable of="-" title="GownStep / 工具函式" :rows="gowningCheckHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-break-relief" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptBreakRelief 輪休頂班</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>產線不停線，作業員輪流休息、由頂班員頂站時，組長用來安排與追蹤。上崗資格檢查用 ChptQualificationGate，排班表見 ChptShiftRoster 範例。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每站顯示作業員與狀態：待休、休息中（誰頂班、剩幾分）、逾時、已休</li>
          <li>送去休息時只列出會做那一站（<code>canCover</code>）、目前沒在頂班的頂班員並預選第一位；有固定站別的作業員不頂班，免得自己那一站沒人</li>
          <li>休息超過 <code>breakMinutes</code> 標紅並發出一次 <code>overdue</code>；同一班（<code>shiftStart</code> 之後）每人只能休一次</li>
          <li>刷證直接切換：上班中就送去休息（自動選頂班員），休息中就回崗</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptBreakRelief } from '@/components/library'</code>
        </p>
        <BreakReliefDemo />
        <ChptCodeBlock class="mt-6" :code="breakReliefSample" />
        <ApiTable of="ChptBreakRelief" title="Props" :rows="breakReliefProps" />
        <ApiTable of="ChptBreakRelief" title="Events / 方法（ref）" :rows="breakReliefEvents" />
        <ApiTable of="-" title="BrPerson / 工具函式" :rows="breakReliefHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-safety-observation" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSafetyObservation 安全行為觀察</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>工安或主管到現場做行為觀察（BBS），記下各類行為的安全與不安全次數並當場溝通。虛驚事件用 ChptNearMiss。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>預設五類：防護具、姿勢與位置、工具設備、作業程序、環境整理；可用 <code>categories</code> 換成自己的類別</li>
          <li>填次數時即時顯示安全行為比例；有不安全行為時一定要寫說明才能送出</li>
          <li>下方彙總 <code>since</code> 之後的觀察卡：各類別安全比例、回饋率，並標出不安全次數最多的類別</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSafetyObservation } from '@/components/library'</code>
        </p>
        <SafetyObservationDemo />
        <ChptCodeBlock class="mt-6" :code="safetyObservationSample" />
        <ApiTable of="ChptSafetyObservation" title="Props" :rows="safetyObservationProps" />
        <ApiTable of="ChptSafetyObservation" title="Events / 方法（ref）" :rows="safetyObservationEvents" />
        <ApiTable of="-" title="SoRecord / 工具函式" :rows="safetyObservationHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-vibration-exposure" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptVibrationExposure 手臂振動暴露</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>使用砂輪機、電鑽、破碎機等手持振動工具的人員，記錄每天的扳機時間並換算 A(8)。噪音暴露用 ChptNoiseDose。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>A(8) = √(Σ a² × T ÷ 8 小時)；暴露點數 = 2 × a² × 小時，行動值（預設 2.5 m/s²）為 100 點、限值（預設 5 m/s²）為 400 點</li>
          <li>每項工具依目前的累計暴露，顯示到行動值與限值還能用多久；已達限值的工具標示不可再使用</li>
          <li>記錄時 A(8) 超過限值會發出 <code>over</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptVibrationExposure } from '@/components/library'</code>
        </p>
        <VibrationExposureDemo />
        <ChptCodeBlock class="mt-6" :code="vibrationExposureSample" />
        <ApiTable of="ChptVibrationExposure" title="Props" :rows="vibrationExposureProps" />
        <ApiTable of="ChptVibrationExposure" title="Events / 方法（ref）" :rows="vibrationExposureEvents" />
        <ApiTable of="-" title="VibRecord / 工具函式" :rows="vibrationExposureHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-rigging-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRiggingCheck 吊掛計算</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>天車或吊車吊掛前，由吊掛手確認吊索受力在額定荷重內。人工搬運的負荷評估用 ChptLiftingIndex。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每支吊索受力 = 吊物重量 ÷ 受力支數 ÷ sin(吊角)；吊角是吊索與水平面的夾角</li>
          <li>吊角 60° 以上良好、45–60° 注意、30–45° 不佳、30° 以下不可吊；三支以上吊索預設只算兩支受力（<code>conservative</code>）</li>
          <li>與所選吊索的額定荷重、檢查有效期（<code>inspectedUntil</code>）以及吊車額定荷重（<code>craneWll</code>，含吊具重量）比對，全部通過才能確認吊掛</li>
          <li>示意圖依吊角畫出吊索張開程度，顏色跟著判定結果變化</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptRiggingCheck } from '@/components/library'</code>
        </p>
        <RiggingCheckDemo />
        <ChptCodeBlock class="mt-6" :code="riggingCheckSample" />
        <ApiTable of="ChptRiggingCheck" title="Props" :rows="riggingCheckProps" />
        <ApiTable of="ChptRiggingCheck" title="Events / 方法（ref）" :rows="riggingCheckEvents" />
        <ApiTable of="-" title="RigSling / 工具函式" :rows="riggingCheckHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-fire-watch" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFireWatch 動火後火警監視</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>焊接、切割等動火作業結束後，監火人留守現場並定時巡查，防止悶燒復燃。動火許可的核發用 ChptWorkPermit。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>監視時間（<code>duration</code>，預設 60 分）切成數個巡查間隔（<code>interval</code>，預設 15 分），每個間隔內都要按一次「巡查正常」</li>
          <li>間隔結束加上寬限（<code>grace</code>）仍未巡查就標紅並發出一次 <code>overdue</code>；漏掉的間隔無法補，只能重新計時</li>
          <li>發現冒煙、悶燒時回報異常，處理完畢後重新計時一整段</li>
          <li>時間到且每個間隔都有巡查才能結案</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFireWatch } from '@/components/library'</code>
        </p>
        <FireWatchDemo />
        <ChptCodeBlock class="mt-6" :code="fireWatchSample" />
        <ApiTable of="ChptFireWatch" title="Props" :rows="fireWatchProps" />
        <ApiTable of="ChptFireWatch" title="Events / 方法（ref）" :rows="fireWatchEvents" />
        <ApiTable of="-" title="FwWatch / 工具函式" :rows="fireWatchHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-forklift-capacity" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptForkliftCapacity 堆高機負載換算</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>搬運長、大或偏心的貨物前，確認這台堆高機在這個荷重中心與揚升高度下還能吊得動。每日點檢用 ChptForkliftCheck。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>標牌額定荷重是在額定荷重中心（預設 500 mm）量得；貨物重心更遠時，可用荷重 = Q × (c + d) ÷ (實際中心 + d)，d 為前輪軸到貨叉面距離（<code>axleToFace</code>），不給時用 Q × c ÷ 實際中心</li>
          <li>揚升高度依標牌減額表（<code>derate</code>）取額定荷重，超過最高一級不可揚升</li>
          <li>附屬具會扣掉重量並把荷重中心往前推</li>
          <li>附目前高度的荷重曲線；使用率超過 <code>nearLimit</code>（預設 90%）提醒接近上限</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptForkliftCapacity } from '@/components/library'</code>
        </p>
        <ForkliftCapacityDemo />
        <ChptCodeBlock class="mt-6" :code="forkliftCapacitySample" />
        <ApiTable of="ChptForkliftCapacity" title="Props" :rows="forkliftCapacityProps" />
        <ApiTable of="ChptForkliftCapacity" title="Events / 方法（ref）" :rows="forkliftCapacityEvents" />
        <ApiTable of="-" title="FlTruck / 工具函式" :rows="forkliftCapacityHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-illuminance-survey" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptIlluminanceSurvey 照度量測</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>定期量測作業區照度，確認照明足夠且分布均勻。溫溼度等環境監控用 ChptEnvMonitor。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>以 2×2、3×3 或 4×4 網格逐點輸入照度（lux），即時算出平均、最低、最高與均勻度（最低 ÷ 平均）</li>
          <li>依作業類別（<code>standards</code>）比對平均照度與均勻度要求；預設五類的數值僅供參考，請依適用法規或公司標準設定</li>
          <li>低於要求的點標紅；不符合要求時記錄會發出 <code>fail</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptIlluminanceSurvey } from '@/components/library'</code>
        </p>
        <IlluminanceSurveyDemo />
        <ChptCodeBlock class="mt-6" :code="illuminanceSurveySample" />
        <ApiTable of="ChptIlluminanceSurvey" title="Props" :rows="illuminanceSurveyProps" />
        <ApiTable of="ChptIlluminanceSurvey" title="Events / 方法（ref）" :rows="illuminanceSurveyEvents" />
        <ApiTable of="-" title="IlSurvey / 工具函式" :rows="illuminanceSurveyHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-cold-stress" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptColdStress 寒冷作業</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>冷凍倉儲、冷藏作業區管理人員進出與暖身休息。高溫作業用 ChptHeatStress。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依氣溫與風速（含風扇、車輛造成的氣流）算出風寒溫度與凍傷風險</li>
          <li>依 ACGIH 寒冷作業作息表（4 小時班）給出每段最長作業時間與暖身次數；最冷時要求停止非緊急作業，無法登記進入</li>
          <li>登記進出冷區，倒數每段最長時間，超時標紅並發出一次 <code>overdue</code></li>
          <li>出冷區後要暖身滿 <code>warmupMinutes</code>（預設 10 分）才能再進入</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptColdStress } from '@/components/library'</code>
        </p>
        <ColdStressDemo />
        <ChptCodeBlock class="mt-6" :code="coldStressSample" />
        <ApiTable of="ChptColdStress" title="Props" :rows="coldStressProps" />
        <ApiTable of="ChptColdStress" title="Events / 方法（ref）" :rows="coldStressEvents" />
        <ApiTable of="-" title="ColdEntry / 工具函式" :rows="coldStressHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-respirator-fit" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRespiratorFit 呼吸防護具密合度測試</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>年度呼吸防護具定量密合度測試的結果登錄與到期追蹤。防護具發放用 ChptPpeIssue。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>預設 8 個測試動作（正常呼吸、深呼吸、轉頭、點頭、說話、做鬼臉、彎腰、正常呼吸），做鬼臉不列入計算；也可用 <code>exercises</code> 自訂</li>
          <li>整體密合係數 = 列入計算的動作數 ÷ Σ(1 ÷ 各動作密合係數)，低於門檻的動作標紅</li>
          <li>門檻依面體類型：半面體 100、全面體 500，可用 <code>passLevels</code> 覆寫</li>
          <li>合格時記錄 <code>retestMonths</code>（預設 12 個月）後的重測期限；輸入人員時顯示有效、即將到期、已到期或上次不合格</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptRespiratorFit } from '@/components/library'</code>
        </p>
        <RespiratorFitDemo />
        <ChptCodeBlock class="mt-6" :code="respiratorFitSample" />
        <ApiTable of="ChptRespiratorFit" title="Props" :rows="respiratorFitProps" />
        <ApiTable of="ChptRespiratorFit" title="Events / 方法（ref）" :rows="respiratorFitEvents" />
        <ApiTable of="-" title="FitRecord / 工具函式" :rows="respiratorFitHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-chem-exposure" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptChemExposure 化學品暴露評估</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>作業環境監測、個人採樣結果換算 8 小時時量平均並對照容許濃度。噪音用 ChptNoiseDose。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>逐段登錄採樣濃度與分鐘數，時量平均 = Σ(濃度 × 分鐘) ÷ 480，未採樣時間視為 0</li>
          <li>對照容許濃度（PEL），達一半為行動基準，超過即超標；15 分鐘以內的採樣另對照 STEL，任何一筆超過 Ceiling 直接超標</li>
          <li><code>additive</code> 時顯示相加效應 Σ(TWA ÷ PEL)，大於 1 即超標</li>
          <li>某化學品由未超標轉為超標時發出一次 <code>exceed</code>；單一化學品累計採樣不可超過 <code>shiftMinutes</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptChemExposure } from '@/components/library'</code>
        </p>
        <ChemExposureDemo />
        <ChptCodeBlock class="mt-6" :code="chemExposureSample" />
        <ApiTable of="ChptChemExposure" title="Props" :rows="chemExposureProps" />
        <ApiTable of="ChptChemExposure" title="Events / 方法（ref）" :rows="chemExposureEvents" />
        <ApiTable of="-" title="ChemResult / 工具函式" :rows="chemExposureHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-safety-distance" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSafetyDistance 光柵安全距離</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>沖床、機械手臂等機台安裝光柵時，確認安裝距離是否足夠。上鎖掛牌用 ChptLockout。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依 ISO 13855：S = K × T + C，T 為光柵反應時間加機台停止時間（可乘上 <code>stopFactor</code> 餘裕係數）</li>
          <li>垂直進入：解析度 ≤ 40 mm 時 C = 8 × (d − 14)，先用 K = 2000，超過 500 mm 改用 K = 1600 且不小於 500；解析度 > 40 mm 時 K = 1600、C = 850</li>
          <li>水平進入：K = 1600、C = 1200 − 0.4H（不小於 850），並檢查解析度不大於 H ÷ 15 + 50</li>
          <li>輸入實際安裝距離後比對，並反推這個距離下機台停止時間最多能多長</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSafetyDistance } from '@/components/library'</code>
        </p>
        <SafetyDistanceDemo />
        <ChptCodeBlock class="mt-6" :code="safetyDistanceSample" />
        <ApiTable of="ChptSafetyDistance" title="Props" :rows="safetyDistanceProps" />
        <ApiTable of="ChptSafetyDistance" title="Events / 方法（ref）" :rows="safetyDistanceEvents" />
        <ApiTable of="-" title="SdResult / 工具函式" :rows="safetyDistanceHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-fall-clearance" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFallClearance 墜落淨空距離</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>高處作業前確認掛點與防墜器材下方淨空是否足夠，避免墜落時撞到下層地面或障礙物。作業許可用 ChptWorkPermit。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>緩衝繫索：自由落下 = 繫索長度 + D 環高度 − 掛點離作業面高度；自動捲揚式用鎖止距離（預設 0.6 m），掛點低於 D 環時再加上差距</li>
          <li>所需淨空 = 自由落下 + 緩衝伸長 + 背帶伸長 + 安全餘裕 + 擺盪下降，以堆疊條顯示組成並與實際淨空比對</li>
          <li>自由落下超過 1.8 m 或淨空不足即不合格；掛點低於 D 環、水平偏移造成擺盪則列為警示</li>
          <li>D 環高度、背帶伸長、安全餘裕、緩衝伸長都可用 props 調整</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFallClearance } from '@/components/library'</code>
        </p>
        <FallClearanceDemo />
        <ChptCodeBlock class="mt-6" :code="fallClearanceSample" />
        <ApiTable of="ChptFallClearance" title="Props" :rows="fallClearanceProps" />
        <ApiTable of="ChptFallClearance" title="Events / 方法（ref）" :rows="fallClearanceEvents" />
        <ApiTable of="-" title="FallResult / 工具函式" :rows="fallClearanceHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-eyewash-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptEyewashCheck 洗眼器／沖淋設備檢查</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>化學品作業區的緊急洗眼器、沖淋設備每週啟動檢查。一般巡檢路線用 ChptPatrolRoute。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>列出各站狀態：尚未檢查、正常、即將到期（一天內）、逾期、上次不合格；逾期時每站發出一次 <code>overdue</code></li>
          <li>6 個檢查項目逐項選通過或不通過，全部勾選才能記錄</li>
          <li>水溫應為 16–38 °C；流量洗眼器至少 1.5 L/min、沖淋與複合式至少 75.7 L/min（參考 ANSI Z358.1）</li>
          <li>任一項不通過或量測不符即判定不合格並發出 <code>fail</code>；檢查週期可用 <code>intervalDays</code> 調整</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptEyewashCheck } from '@/components/library'</code>
        </p>
        <EyewashCheckDemo />
        <ChptCodeBlock class="mt-6" :code="eyewashCheckSample" />
        <ApiTable of="ChptEyewashCheck" title="Props" :rows="eyewashCheckProps" />
        <ApiTable of="ChptEyewashCheck" title="Events / 方法（ref）" :rows="eyewashCheckEvents" />
        <ApiTable of="-" title="EwRecord / 工具函式" :rows="eyewashCheckHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-hood-velocity" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHoodVelocity 局部排氣控制風速</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>局部排氣裝置定期自動檢查、改善後確認氣罩風速。採樣濃度評估用 ChptChemExposure。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>包圍式量開口面各格中心風速；外裝式量距罩口最遠作業位置的捕捉風速；可選 1、4、6、9 點</li>
          <li>以最低風速與控制風速比較：有機溶劑包圍式 0.4、側方／下方外裝式 0.5、上方外裝式 1.0 m/s；特定化學物質氣態與粒狀另有門檻，可用 <code>required</code> 覆寫</li>
          <li>填入開口寬高時以平均風速 × 面積估算排氣量（m³/min）</li>
          <li>低於門檻的點位標紅；記錄後不合格發出 <code>fail</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptHoodVelocity } from '@/components/library'</code>
        </p>
        <HoodVelocityDemo />
        <ChptCodeBlock class="mt-6" :code="hoodVelocitySample" />
        <ApiTable of="ChptHoodVelocity" title="Props" :rows="hoodVelocityProps" />
        <ApiTable of="ChptHoodVelocity" title="Events / 方法（ref）" :rows="hoodVelocityEvents" />
        <ApiTable of="-" title="HoodRecord / 工具函式" :rows="hoodVelocityHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-stack-strength" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptStackStrength 紙箱堆疊強度</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>包裝設計或倉儲堆疊前，確認紙箱能堆幾層而不被壓垮。棧板裝載用 ChptPalletBuild。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>以 McKee 簡化公式估算抗壓強度 BCT = 5.87 × ECT × √(紙板厚度 × 周長)，也可直接輸入實測值</li>
          <li>乘上存放天數、相對溼度、交錯堆疊、懸空等經驗係數得有效強度</li>
          <li>最多可堆層數 = ⌊有效強度 ÷ (每箱重量 × 安全係數)⌋ + 1，與預計層數比較並以示意圖標出超出的層</li>
          <li>記錄後超出時發出 <code>fail</code>；係數為常用經驗值，實際以試驗為準</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptStackStrength } from '@/components/library'</code>
        </p>
        <StackStrengthDemo />
        <ChptCodeBlock class="mt-6" :code="stackStrengthSample" />
        <ApiTable of="ChptStackStrength" title="Props" :rows="stackStrengthProps" />
        <ApiTable of="ChptStackStrength" title="Events / 方法（ref）" :rows="stackStrengthEvents" />
        <ApiTable of="-" title="StackResult / 工具函式" :rows="stackStrengthHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-wind-stop" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptWindStop 強風停工管制</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>起重吊掛、高處作業或屋頂施工時，依現場風速判斷能否繼續作業。吊掛前的負荷計算用 ChptRiggingCheck。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>以最近 10 分鐘平均風速判斷：達 7 m/s 注意、達 10 m/s 停工；任一筆瞬間風速達 15 m/s 也停工（皆可用 <code>limits</code> 覆寫）</li>
          <li>停工後需連續 10 分鐘未再觸發才可復工，面板顯示最快復工時間；超過 15 分鐘沒有讀值時提醒重新量測</li>
          <li>最近 60 分鐘的平均與瞬間風速畫成折線圖，並標出注意值、停工值與陣風停工值</li>
          <li>狀態進入停工時發出 <code>stop</code>，解除時發出 <code>resume</code>，可串接廣播或通知</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptWindStop } from '@/components/library'</code>
        </p>
        <WindStopDemo />
        <ChptCodeBlock class="mt-6" :code="windStopSample" />
        <ApiTable of="ChptWindStop" title="Props" :rows="windStopProps" />
        <ApiTable of="ChptWindStop" title="Events / 方法（ref）" :rows="windStopEvents" />
        <ApiTable of="-" title="WindStatus / 工具函式" :rows="windStopHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-ground-resistance" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptGroundResistance 接地電阻量測</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>定期量測設備接地、避雷針、變壓器中性點等接地電阻，並追蹤每個接地點的下次量測日。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>三點電位降法：電位極放在電流極距離的 52%、62%、72% 量測，52% 與 72% 讀值都在 62% 讀值的 ±5% 內才算有效（<code>tolerance</code> 可調）</li>
          <li>讀值差異過大代表電極距離不足，不能記錄，提示拉遠輔助電極重測</li>
          <li>有效時以 62% 讀值與接地種類上限比較：特種 10 Ω、第一種 25 Ω、第二種 50 Ω、第三種 100 Ω、避雷 10 Ω（接地點可用 <code>limit</code> 覆寫）</li>
          <li>右側列出每個接地點最近結果與到期狀態（預設每年一次、到期前 30 天提示）；超過上限時發出 <code>fail</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptGroundResistance } from '@/components/library'</code>
        </p>
        <GroundResistanceDemo />
        <ChptCodeBlock class="mt-6" :code="groundResistanceSample" />
        <ApiTable of="ChptGroundResistance" title="Props" :rows="groundResistanceProps" />
        <ApiTable of="ChptGroundResistance" title="Events / 方法（ref）" :rows="groundResistanceEvents" />
        <ApiTable of="-" title="GroundTest / 工具函式" :rows="groundResistanceHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-leak-test" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLeakTest 壓降洩漏測試</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>閥體、殼體、管件等以壓降法做氣密測試，逐件記錄並即時統計良率。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>洩漏率（sccm）= 測試容積 mL × (壓降 kPa ÷ 101.325) ÷ (測試秒數 ÷ 60)，並反算上限對應的允許壓降</li>
          <li>設定填充壓力時，起始壓力低於填充壓力 10% 以上判為大漏（<code>grossPct</code> 可調）；結束壓力高於起始時提示溫度未穩定</li>
          <li>小圖比較實際與允許的壓降斜率，右側統計測試數、合格、洩漏、大漏與良率</li>
          <li>洩漏或大漏時發出 <code>fail</code>；<code>setReadings()</code> 可串接測漏儀直接帶入序號與壓力</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLeakTest } from '@/components/library'</code>
        </p>
        <LeakTestDemo />
        <ChptCodeBlock class="mt-6" :code="leakTestSample" />
        <ApiTable of="ChptLeakTest" title="Props" :rows="leakTestProps" />
        <ApiTable of="ChptLeakTest" title="Events / 方法（ref）" :rows="leakTestEvents" />
        <ApiTable of="-" title="LeakRecord / 工具函式" :rows="leakTestHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-air-leak-cost" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAirLeakCost 壓縮空氣洩漏成本</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>節能巡檢登記壓縮空氣洩漏，算出每處每年浪費多少電費，排出修復優先順序。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>以理想氣體孔口公式由等效孔徑與管路壓力估算自由空氣洩漏量（流量係數預設 0.65，可在 <code>settings.cd</code> 調整）</li>
          <li>耗電 = 流量 m³/min × 空壓機比功率 kW/(m³/min)；每年成本 = 耗電 × 年運轉時數 × 電價，設定可在畫面上修改</li>
          <li>清單依成本由高到低排列並顯示占比；標記修復後移到最後，累計每年省下的金額</li>
          <li>吊牌編號自動遞增（<code>tagPrefix</code> 可改）；金額符號用 <code>currency</code> 指定</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptAirLeakCost } from '@/components/library'</code>
        </p>
        <AirLeakCostDemo />
        <ChptCodeBlock class="mt-6" :code="airLeakCostSample" />
        <ApiTable of="ChptAirLeakCost" title="Props" :rows="airLeakCostProps" />
        <ApiTable of="ChptAirLeakCost" title="Events / 方法（ref）" :rows="airLeakCostEvents" />
        <ApiTable of="-" title="AirLeak / 工具函式" :rows="airLeakCostHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-hearing-shift" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHearingShift 聽力閾值偏移</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>噪音作業人員年度聽力檢查，與基準聽力圖比較，找出需要複檢、通報或列入職業聽力損失紀錄的人。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>兩耳各輸入 500 Hz 到 8 kHz 的聽閾（dB HL），2k／3k／4k 為必填；聽力圖以虛線畫基準、實線畫本次</li>
          <li>任一耳 2k／3k／4k 平均比基準升高達 <code>stsDb</code>（預設 10 dB）為閾值偏移，發出 <code>sts</code>；偏移且目前平均達 <code>recordableDb</code>（預設 25 dB）標示為需記錄</li>
          <li>某人第一次檢查自動成為基準；之後可切換「設為新基準」改用本次（例如複檢確認為永久性偏移後）</li>
          <li>每筆紀錄保存當下的比較結果 <code>shift</code>，歷史清單以徽章顯示基準、閾值偏移、需記錄</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptHearingShift } from '@/components/library'</code>
        </p>
        <HearingShiftDemo />
        <ChptCodeBlock class="mt-6" :code="hearingShiftSample" />
        <ApiTable of="ChptHearingShift" title="Props" :rows="hearingShiftProps" />
        <ApiTable of="ChptHearingShift" title="Events / 方法（ref）" :rows="hearingShiftEvents" />
        <ApiTable of="-" title="HearingTest / 工具函式" :rows="hearingShiftHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-muster-roll" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMusterRoll 緊急疏散點名</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>火警、氣體外洩或演練時，在集合點清點人數，盡快找出還沒出來的人與他最後所在的區域。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>開始時把 <code>roster</code>（門禁或簽到的在場名單）鎖定到這次紀錄，之後名單變動不影響點名</li>
          <li>以工號完全相符優先，否則比對姓名或工號片段；符合多人時列出候選按鈕（還沒到的在前面，最多 30 個），避免點錯人</li>
          <li>未到人員依區域分組、人多的區域在前；外出或請假可標記「不在場」，誤按可復原</li>
          <li>超過 <code>targetMinutes</code> 仍有人未到時轉為紅色並以 assertive 播報；結束後保留完成時間供演練檢討</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMusterRoll } from '@/components/library'</code>
        </p>
        <MusterRollDemo />
        <ChptCodeBlock class="mt-6" :code="musterRollSample" />
        <ApiTable of="ChptMusterRoll" title="Props" :rows="musterRollProps" />
        <ApiTable of="ChptMusterRoll" title="Events / 方法（ref）" :rows="musterRollEvents" />
        <ApiTable of="-" title="MusterDrill / 工具函式" :rows="musterRollHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-ladder-setup" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLadderSetup 梯子架設角度</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>登高作業前確認直梯或延伸梯的架設角度、梯頂高出量與現場條件，留下點檢紀錄。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>由梯長與底距算出角度（4:1 原則約 75.5°），預設 70°–80° 合格，並提示該梯長的建議底距範圍</li>
          <li>填上方平台高度時檢查梯頂需高出至少 1 m；角度與高出量可用 <code>limits</code> 調整</li>
          <li>五項現場確認（防滑、綁固、梯身、地面、周邊）全部打勾才算合格；示意圖依實際比例畫出</li>
          <li>不合格仍可記錄（留下原因 <code>issues</code>）並發出 <code>unsafe</code>，方便追蹤改善</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLadderSetup } from '@/components/library'</code>
        </p>
        <LadderSetupDemo />
        <ChptCodeBlock class="mt-6" :code="ladderSetupSample" />
        <ApiTable of="ChptLadderSetup" title="Props" :rows="ladderSetupProps" />
        <ApiTable of="ChptLadderSetup" title="Events / 方法（ref）" :rows="ladderSetupEvents" />
        <ApiTable of="-" title="MusterDrill / 工具函式" :rows="ladderSetupHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-first-aid-kit" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFirstAidKit 急救箱藥品效期</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>各區急救箱的月檢與補充：哪些品項不夠、哪些快過期，補完後留下紀錄。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每項有應備數量與效期；狀態依序判定為已過期、缺少、即將到期（<code>soonDays</code> 天內）、正常</li>
          <li>自動產生補充清單；「全部補齊」補到應備數量，過期且有 <code>shelfDays</code> 的品項換新並重算效期</li>
          <li>以 −／＋ 記錄取用或補充，儲存前可取消；儲存後更新 <code>checkedAt</code> 並寫入 <code>v-model:logs</code></li>
          <li>儲存後仍有缺少或過期時發出 <code>alert</code>，可串接採購或通知</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFirstAidKit } from '@/components/library'</code>
        </p>
        <FirstAidKitDemo />
        <ChptCodeBlock class="mt-6" :code="firstAidKitSample" />
        <ApiTable of="ChptFirstAidKit" title="Props" :rows="firstAidKitProps" />
        <ApiTable of="ChptFirstAidKit" title="Events / 方法（ref）" :rows="firstAidKitEvents" />
        <ApiTable of="-" title="FirstAidKit / 工具函式" :rows="firstAidKitHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-lone-worker" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLoneWorker 單獨作業定時回報</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>夜間、偏遠區域或局限場所的單獨作業，由中控或主管監看每個人是否按時回報平安。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>登記人員、地點與回報間隔（<code>intervals</code> 可選）後開始倒數；按「報平安」重新計時</li>
          <li>過了回報時間進入寬限期（<code>graceMinutes</code>，預設 5 分鐘），寬限期後仍未回報即發出 <code>overdue</code> 並以 assertive 播報；每次逾時只發一次</li>
          <li>「求救」立即發出 <code>panic</code>；求救與逾時的卡片排在最前面</li>
          <li>結束後移到紀錄並保留回報次數與警報次數</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptLoneWorker } from '@/components/library'</code>
        </p>
        <LoneWorkerDemo />
        <ChptCodeBlock class="mt-6" :code="loneWorkerSample" />
        <ApiTable of="ChptLoneWorker" title="Props" :rows="loneWorkerProps" />
        <ApiTable of="ChptLoneWorker" title="Events / 方法（ref）" :rows="loneWorkerEvents" />
        <ApiTable of="-" title="LoneSession / 工具函式" :rows="loneWorkerHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-radiation-dose" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRadiationDose 輻射劑量累積</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>非破壞檢測、X 光設備或放射性物質作業人員的劑量管理：每月登錄劑量計讀值，追蹤年度與五年累計。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>登錄深部劑量 Hp(10) 與淺部劑量 Hp(0.07)，累計當年、連續五年（含當年）與皮膚劑量</li>
          <li>預設限值：年 50 mSv、五年 100 mSv、皮膚 500 mSv；年累計達 20 mSv 或五年達 80% 時警示，單月達 2 mSv 需調查，皆可用 <code>limits</code> 調整</li>
          <li>每月劑量長條圖標出超過調查基準的月份，並顯示今年剩餘可接受劑量</li>
          <li>右側全員排行依狀態與劑量排序，點選即可切換人員</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptRadiationDose } from '@/components/library'</code>
        </p>
        <RadiationDoseDemo />
        <ChptCodeBlock class="mt-6" :code="radiationDoseSample" />
        <ApiTable of="ChptRadiationDose" title="Props" :rows="radiationDoseProps" />
        <ApiTable of="ChptRadiationDose" title="Events / 方法（ref）" :rows="radiationDoseEvents" />
        <ApiTable of="-" title="DoseReading / 工具函式" :rows="radiationDoseHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-pressure-vessel" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPressureVessel 壓力容器定期檢查</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>廠務管理壓力容器、鍋爐、安全閥與壓力錶的定期檢查，避免逾期使用或不合格設備繼續運轉。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每台設備有自己的檢查週期（天），依最近一次檢查算出到期日與剩餘天數</li>
          <li>依急迫程度排序：不合格停用、逾期、未檢查、即將到期（<code>soonDays</code>）、正常；可依類別篩選</li>
          <li>登錄合格、有條件合格或不合格；後兩者必須填寫說明，不合格時發出 <code>fail</code> 並以 assertive 播報</li>
          <li>設備與紀錄分別以 <code>v-model</code> 與 <code>v-model:records</code> 雙向綁定</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPressureVessel } from '@/components/library'</code>
        </p>
        <PressureVesselDemo />
        <ChptCodeBlock class="mt-6" :code="pressureVesselSample" />
        <ApiTable of="ChptPressureVessel" title="Props" :rows="pressureVesselProps" />
        <ApiTable of="ChptPressureVessel" title="Events / 方法（ref）" :rows="pressureVesselEvents" />
        <ApiTable of="-" title="PressureItem / 工具函式" :rows="pressureVesselHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-smed-analysis" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSmedAnalysis 快速換模分析</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>生技或產線主管做快速換模（SMED）改善，把換模步驟拆成內部／外部作業，估算改善後停機時間。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>手動輸入步驟與秒數，或在現場按「開始計時」後每完成一步按「記錄步驟」分段計時</li>
          <li>每步可切換內部（必須停機）／外部（機台運轉中可做），內部作業可標記「可外部化」</li>
          <li>即時顯示總作業、目前停機、外部作業與改善後停機，並用長條圖對照，判斷是否達到 <code>targetMinutes</code></li>
          <li>列出最長的內部作業作為下一步改善重點；步驟以 <code>v-model</code> 雙向綁定</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSmedAnalysis } from '@/components/library'</code>
        </p>
        <SmedAnalysisDemo />
        <ChptCodeBlock class="mt-6" :code="smedAnalysisSample" />
        <ApiTable of="ChptSmedAnalysis" title="Props" :rows="smedAnalysisProps" />
        <ApiTable of="ChptSmedAnalysis" title="Events / 方法（ref）" :rows="smedAnalysisEvents" />
        <ApiTable of="-" title="SmedStep / 工具函式" :rows="smedAnalysisHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-spill-response" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSpillResponse 化學品洩漏應變</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>化學品倉庫、實驗室或產線發生洩漏時，現場人員用平板判斷能否自行處理，並依序完成應變步驟留下時間紀錄。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依危害類別取最嚴格的自行處理上限（<code>limits</code>，預設毒性／禁水性 1 L、易燃／氧化性 5 L、酸鹼 10 L、一般 20 L）判斷小量或大量</li>
          <li>顯示隔離半徑（易燃、毒性加倍）、防護等級、吸附或中和材，禁水性物質與需撤離時以紅字警示</li>
          <li>小量：警告、隔離、穿戴防護、圍堵、中和或吸附、收集、除污、報告；大量：撤離、通報並移交應變小組，發出 <code>escalate</code></li>
          <li>步驟必須依序完成並記錄時間；完成後發出 <code>complete</code> 並加入 <code>v-model:history</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSpillResponse } from '@/components/library'</code>
        </p>
        <SpillResponseDemo />
        <ChptCodeBlock class="mt-6" :code="spillResponseSample" />
        <ApiTable of="ChptSpillResponse" title="Props" :rows="spillResponseProps" />
        <ApiTable of="ChptSpillResponse" title="Events / 方法（ref）" :rows="spillResponseEvents" />
        <ApiTable of="-" title="SpillRecord / 工具函式" :rows="spillResponseHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-mtbf-tracker" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMtbfTracker 設備故障間隔</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>保全或設備工程師登錄故障停機與復機，追蹤設備可靠度（MTBF）、維修效率（MTTR）與可用率。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>選設備與原因登錄停機（可用 <code>causes</code> 快速選擇），停機中的設備顯示已停時間並可一鍵復機</li>
          <li>依設備（或全部設備合計）與期間（近 7／30／90 天）計算故障次數、MTBF、MTTR 與可用率；跨期間的停機只算重疊部分</li>
          <li>可用率低於 <code>availabilityTarget</code> 時警示，並列出次數最多的故障原因</li>
          <li>停機紀錄以 <code>v-model</code> 雙向綁定，發出 <code>down</code>／<code>up</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMtbfTracker } from '@/components/library'</code>
        </p>
        <MtbfTrackerDemo />
        <ChptCodeBlock class="mt-6" :code="mtbfTrackerSample" />
        <ApiTable of="ChptMtbfTracker" title="Props" :rows="mtbfTrackerProps" />
        <ApiTable of="ChptMtbfTracker" title="Events / 方法（ref）" :rows="mtbfTrackerEvents" />
        <ApiTable of="-" title="MtbfEvent / 工具函式" :rows="mtbfTrackerHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-extinguisher-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptExtinguisherCheck 滅火器檢查</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>安衛或總務巡檢滅火器，追蹤每月檢查、年度保養與水壓測試，不合格的立即停用更換。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>月檢每 30 天、年度保養每 365 天；水壓測試依類型年限（預設參考 NFPA 10：乾粉 12 年，CO2／水／泡沫 5 年，可用 <code>hydroYears</code> 依法規調整），從未做過以製造日期起算</li>
          <li>依急迫程度排序：停用、逾期、即將到期（<code>soonDays</code>）、正常，每具顯示三項到期天數</li>
          <li>月檢逐項確認（CO2 以秤重取代壓力錶），任一項不合格需說明，自動停用並發出 <code>fail</code>；更換後恢復使用並重新起算</li>
          <li>滅火器與紀錄分別以 <code>v-model</code> 與 <code>v-model:records</code> 雙向綁定</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptExtinguisherCheck } from '@/components/library'</code>
        </p>
        <ExtinguisherCheckDemo />
        <ChptCodeBlock class="mt-6" :code="extinguisherCheckSample" />
        <ApiTable of="ChptExtinguisherCheck" title="Props" :rows="extinguisherCheckProps" />
        <ApiTable of="ChptExtinguisherCheck" title="Events / 方法（ref）" :rows="extinguisherCheckEvents" />
        <ApiTable of="-" title="ExtUnit / 工具函式" :rows="extinguisherCheckHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-safety-cross" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSafetyCross 安全十字</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>產線看板或早會平板上，每天記錄當日最嚴重的安全事件，讓全員一眼看到本月安全狀況與無災害天數。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每天一格排成十字形月曆，依等級上色：無事件、虛驚、急救處理、需通報、失能傷害；未記錄與未來日期分別以虛框與灰底顯示</li>
          <li>計算距上次失能傷害與需通報事件的天數；還沒有任何事件時從 <code>since</code> 起算，可設定 <code>goal</code> 顯示達成率</li>
          <li>點選過去的某一天選擇等級並填說明（同一天會覆蓋）；不能記錄未來日期，失能傷害以 assertive 播報</li>
          <li>紀錄以 <code>v-model</code>、顯示月份以 <code>v-model:month</code> 雙向綁定</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSafetyCross } from '@/components/library'</code>
        </p>
        <SafetyCrossDemo />
        <ChptCodeBlock class="mt-6" :code="safetyCrossSample" />
        <ApiTable of="ChptSafetyCross" title="Props" :rows="safetyCrossProps" />
        <ApiTable of="ChptSafetyCross" title="Events / 方法（ref）" :rows="safetyCrossEvents" />
        <ApiTable of="-" title="SafetyDay / 工具函式" :rows="safetyCrossHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-cylinder-store" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCylinderStore 氣瓶管理</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>廠務或倉管巡檢氣瓶存放區時，登錄入庫、使用狀態與固定情形，並即時看出哪些存放方式不安全。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依存放區列出氣瓶，可設定區域容量 <code>capacity</code>、允許類別 <code>allow</code>，以及是否有防火牆隔開 <code>separated</code></li>
          <li>即時檢查：未固定、存放中未戴保護蓋、不相容類別同區（預設可燃與助燃、可燃與毒性）、超過容量、類別不允許，以及空瓶超過 <code>returnDays</code> 天未退</li>
          <li>入庫時檢查瓶號重複、氣體與存放區；狀態改為空瓶時記錄時間，空瓶才能退回供應商；未固定以 assertive 播報</li>
          <li>氣瓶清單以 <code>v-model</code> 雙向綁定，發出 <code>receive</code>、<code>change</code>、<code>return</code>、<code>reject</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCylinderStore } from '@/components/library'</code>
        </p>
        <CylinderStoreDemo />
        <ChptCodeBlock class="mt-6" :code="cylinderStoreSample" />
        <ApiTable of="ChptCylinderStore" title="Props" :rows="cylinderStoreProps" />
        <ApiTable of="ChptCylinderStore" title="Events / 方法（ref）" :rows="cylinderStoreEvents" />
        <ApiTable of="-" title="GasCylinder / 工具函式" :rows="cylinderStoreHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-insulation-test" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptInsulationTest 絕緣電阻量測</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>保養人員以絕緣電阻計量測馬達、發電機或電纜，現場判定能否送電並留下趨勢紀錄。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依 IEEE 43 將 1 分鐘讀值修正到 40°C（每 10°C 電阻減半），並依繞組型式比較最低絕緣電阻：散繞或 1 kV 以下 5 MΩ、成型線圈 100 MΩ、舊式繞組 kV + 1</li>
          <li>有 10 分鐘讀值時計算極化指數 PI（低於 <code>piMin</code> 不合格；40°C 讀值超過 5000 MΩ 時不判定）；沒有時以 30 秒讀值計算吸收比 DAR</li>
          <li>與同設備上次紀錄比較，下降超過 <code>dropLimit</code>% 標示需注意；依額定電壓提示建議測試電壓</li>
          <li>紀錄以 <code>v-model</code> 雙向綁定，不合格時發出 <code>fail</code> 並以 assertive 播報</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptInsulationTest } from '@/components/library'</code>
        </p>
        <InsulationTestDemo />
        <ChptCodeBlock class="mt-6" :code="insulationTestSample" />
        <ApiTable of="ChptInsulationTest" title="Props" :rows="insulationTestProps" />
        <ApiTable of="ChptInsulationTest" title="Events / 方法（ref）" :rows="insulationTestEvents" />
        <ApiTable of="-" title="InsulationRecord / 工具函式" :rows="insulationTestHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-thermography" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptThermography 紅外線熱影像巡檢</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>以熱像儀定期巡檢配電盤、變壓器、馬達與接點，現場判定熱點等級並追蹤修復進度。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>依 NETA 溫差表分成 4 個優先等級：與同類元件比較 1–3 / 4–15 / &gt;15°C；與環境溫度比較 1–10 / 11–20 / 21–40 / &gt;40°C</li>
          <li>可輸入負載率，以 I² 換算到滿載溫升（負載低於 <code>lowLoad</code>% 時提示僅供參考）；熱點達到巡檢點的 <code>maxTemp</code> 直接列為 1 級</li>
          <li>依等級以 <code>dueDays</code> 排定修復期限，右側列出待處理的熱點（逾期標紅），可標記已修復</li>
          <li>紀錄以 <code>v-model</code> 雙向綁定；1 級發出 <code>critical</code> 並以 assertive 播報</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptThermography } from '@/components/library'</code>
        </p>
        <ThermographyDemo />
        <ChptCodeBlock class="mt-6" :code="thermographySample" />
        <ApiTable of="ChptThermography" title="Props" :rows="thermographyProps" />
        <ApiTable of="ChptThermography" title="Events / 方法（ref）" :rows="thermographyEvents" />
        <ApiTable of="-" title="ThermoFinding / 工具函式" :rows="thermographyHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-trailer-seal" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTrailerSeal 貨櫃封條核對</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>出貨月台上封時登錄櫃號與封條號碼，到貨時比對封條，確保運送途中沒有被開啟或調包。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>出貨上封：輸入櫃號並逐一掃描封條；封條為一次性，用過的號碼不能再用，同一櫃號還有未核對的出貨單時不能再上封</li>
          <li>到貨核對：選擇出貨單、確認櫃號並掃描實際封條；畫面只顯示應有數量，不顯示號碼，避免照抄</li>
          <li>比對櫃號不符、缺少封條、多出不明封條與破損痕跡；有任何一項即判定異常並以 assertive 播報</li>
          <li>紀錄以 <code>v-model</code>、模式以 <code>v-model:mode</code> 雙向綁定，發出 <code>seal</code>、<code>verify</code>、<code>exception</code>、<code>reject</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTrailerSeal } from '@/components/library'</code>
        </p>
        <TrailerSealDemo />
        <ChptCodeBlock class="mt-6" :code="trailerSealSample" />
        <ApiTable of="ChptTrailerSeal" title="Props" :rows="trailerSealProps" />
        <ApiTable of="ChptTrailerSeal" title="Events / 方法（ref）" :rows="trailerSealEvents" />
        <ApiTable of="-" title="SealRecord / 工具函式" :rows="trailerSealHelpers" />
      </DocLazy>
    </section>

    <section id="chpt-filter-dp" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFilterDp 濾網壓差</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>巡檢抄錄集塵機、空調箱等濾網的壓差錶，掌握濾網負載並在到達更換壓差前安排更換。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>以濾網的初始壓差到更換壓差換算 0～100% 負載，達 <code>watchPct</code> 列為注意、達 100% 列為需更換</li>
          <li>以這組濾網換新後的讀值做最小平方法線性迴歸，推估每天上升多少 Pa 與預計更換日，並畫出趨勢小圖</li>
          <li>兩次讀值間壓差下降超過量程的 <code>dropPct</code>% 視為驟降（可能破損或旁通）</li>
          <li>讀值以 <code>v-model</code> 雙向綁定；更換濾網時記錄 <code>replaced: true</code> 的讀值作為新起點；達到更換或驟降時發出 <code>alert</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFilterDp } from '@/components/library'</code>
        </p>
        <FilterDpDemo />
        <ChptCodeBlock class="mt-6" :code="filterDpSample" />
        <ApiTable of="ChptFilterDp" title="Props" :rows="filterDpProps" />
        <ApiTable of="ChptFilterDp" title="Events / 方法（ref）" :rows="filterDpEvents" />
        <ApiTable of="-" title="DpReading / 工具函式" :rows="filterDpHelpers" />
      </DocLazy>
    </section>

    <section id="tips" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">掃描站常見問題</h2>
        <ul class="list-disc space-y-2 pl-5 text-sm text-content-secondary">
          <li><strong>掃不進去、或只進來一半</strong>：多半是中文輸入法開著，掃描槍打的字被輸入法吃掉。元件偵測到組字時會提示「請切換為英數輸入」並送出 <code>ime-detected</code>。</li>
          <li><strong>掃描槍帶前綴碼</strong>（例如 AIM 識別碼 <code>]C1</code>）：用 <code>transform</code> 去掉，例如 <code>(v) =&gt; v.replace(/^\]C1/, '')</code>。</li>
          <li><strong>掃描槍以 Tab 結尾</strong>：<code>:submit-keys="['Enter', 'Tab']"</code>。Tab 只在有內容時攔下，空白時照常移動焦點。</li>
          <li><strong>藍牙掃描槍比較慢</strong>：調高 <code>scan-speed</code>（例如 60）。</li>
          <li><strong>手持裝置</strong>：<code>hide-keyboard</code> 不跳出螢幕鍵盤、<code>vibrate</code> 震動回饋；相機掃碼或 RFID 讀到的值用 ref 的 <code>submit(value)</code> 送入，走同樣的驗證與重複判斷。</li>
        </ul>
      </DocLazy>
    </section>

    <section id="chpt-badge-login" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptBadgeLogin / useOperator 刷卡登入</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>共用的工站電腦、平板：作業員刷識別證就登入，報工、點檢、簽核記在這個人名下，不用打帳號密碼；
          下一個人刷卡就換人，離開太久自動登出。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>整頁監聽掃描槍（useScanListener），不需要點輸入框；<code>pattern</code> 只接受識別證格式，掃到工單、料號等其他條碼不理會</li>
          <li><code>resolve(code)</code> 由使用端查詢（可回傳 Promise），找不到回傳 <code>null</code>；卡片版可手動輸入工號</li>
          <li>已登入時別人刷卡：先問「要從 A 換成 B？」（同一張卡再刷一次也算確認、Esc 取消）；<code>:confirm-switch="false"</code> 直接換人。刷自己的卡是登出</li>
          <li><code>idle-timeout</code>（毫秒）閒置自動登出，最後 60 秒顯示倒數；<code>max-age</code> 讓保存的登入過一段時間（例如一班）就失效</li>
          <li>登入狀態存在 localStorage（<code>storage-key</code>），重新整理不用再刷、其他分頁同步；任何地方用 <code>useOperator()</code> 取得目前作業員</li>
          <li>同一頁有好幾個（例如頁首的 <code>variant="inline"</code>）時，只讓一個監聽掃描，其他設 <code>:listen="false"</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptBadgeLogin, useOperator } from '@/components/library'</code>
        </p>
        <BadgeLoginDemo />
        <ChptCodeBlock class="mt-6" :code="badgeSample" />
        <ApiTable of="ChptBadgeLogin" title="ChptBadgeLogin Props / Events" :rows="badgeProps" />
        <ApiTable of="-" title="useOperator(options)" :rows="operatorApi" />
        <p class="text-sm text-content-secondary mt-4">ref 提供 <code>lookup(code)</code>（等同刷卡，給 RFID 讀卡機、相機掃碼用）、<code>login(operator)</code>、<code>logout()</code> 與 <code>operator</code>。
          刷卡登入只是確認「誰在操作」，不是安全的身分驗證：要簽核、放行等敏感動作時，請再搭配密碼或主管確認。</p>
      </DocLazy>
    </section>

    <section id="chpt-qualification-gate" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptQualificationGate 上崗資格</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>作業員刷卡登入工站後，對照這個工站要求的技能與證照：沒受過訓、等級不夠、證照過期就不能開始作業；證照快到期先提醒。
          要看整個單位的人 × 技能總表用範例裡的 ChptSkillMatrix。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>requirements</code> 每一項寫技能代碼與要幾級（沒寫用 <code>default-level</code>，預設 3：ILUO 的可獨立作業）；<code>required: false</code> 只提醒不擋</li>
          <li><code>skills</code> 是這個人的技能：<code>{ 代碼: { level, expiresAt? } }</code>，沒有效期的可以直接寫等級數字</li>
          <li>結果分三種：符合、可以上崗但要注意（<code>warn-days</code> 天內到期）、不可上崗；換人時出聲並朗讀原因</li>
          <li>「開始作業」只在沒有擋下的項目時可以按（<code>confirm</code>）；<code>allow-override</code> 顯示「主管放行」，接 ChptAuthorize 留下紀錄</li>
          <li>畫面開著時每分鐘重算，證照在班中到期也會反映並送出 <code>change</code></li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptQualificationGate, checkQualification } from '@/components/library'</code>
        </p>
        <QualificationGateDemo />
        <ChptCodeBlock class="mt-6" :code="qualSample" />
        <ApiTable of="ChptQualificationGate" title="Props" :rows="qualProps" />
        <ApiTable of="ChptQualificationGate" title="Events / 方法（ref）" :rows="qualEvents" />
        <ApiTable of="-" title="checkQualification / 型別" :rows="qualHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>這裡的檢查是給現場看的提醒與第一道關卡；真正不能讓不合格的人報工，後端在收報工時也要用同一份資料再檢查一次
          （<code>checkQualification</code> 可以在 Node 端直接用）。</p>
      </DocLazy>
    </section>

    <section id="chpt-esd-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptEsdCheck 靜電點檢</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>進入 ESD 管制區前，人員刷識別證、在測試器上測靜電手環與靜電鞋，通過後一段時間內有效；
          沒通過或過期就不能進站。檢查人員有沒有上崗資格用 ChptQualificationGate；只要刷卡登入用 ChptBadgeLogin。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>刷卡後：本來就有效的人顯示「有效到幾點」（可以重測）；其他人進入測試，照測試器燈號按 PASS / FAIL</li>
          <li><code>kinds</code> 預設測手環與靜電鞋；通過後 <code>valid-for</code>（預設 8 小時）內有效，剩下 <code>soon-ms</code> 時顯示快到期</li>
          <li>測試器能回報結果時，刷卡後直接呼叫 <code>submit({ wrist: true, foot: false })</code></li>
          <li>下方列出今天測過的人與目前狀態；有人的有效期限到了送出 <code>expired</code>，其他站可以用 <code>esdStatus</code> / <code>esdAllowed</code> 檢查同一份紀錄</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptEsdCheck } from '@/components/library'</code>
        </p>
        <EsdCheckDemo />
        <ChptCodeBlock class="mt-6" :code="esdCheckSample" />
        <ApiTable of="ChptEsdCheck" title="Props" :rows="esdCheckProps" />
        <ApiTable of="ChptEsdCheck" title="Events / 方法（ref）" :rows="esdCheckEvents" />
        <ApiTable of="-" title="EsdRecord / 工具函式" :rows="esdCheckHelpers" />
      </DocLazy>
    </section>

    <section id="use-nfc-reader" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useNfcReader 刷 NFC 卡</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>Android 平板的 Chrome 可以直接讀 NFC —— 員工證刷卡登入、物料卡、設備標籤（NTAG 貼紙），不必另接讀卡機。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>卡號（UID）整理成大寫十六進位的 <code>id</code>；門禁、考勤系統印在卡上的十進位號碼用 <code>nfcSerialToDecimal(serial, { reverse, bytes })</code> 轉</li>
          <li>標籤裡寫的 NDEF 文字、網址解碼成 <code>text</code>（例如工號、設備編號、料號）</li>
          <li>同一張卡停在讀卡區會一直送，<code>dedupeMs</code>（預設 1.5 秒）內重複的只算一次</li>
          <li><code>write(text)</code> 把文字寫進下一張靠近的卡（製作設備標籤）</li>
          <li><code>createSimulatedNfcReader()</code> 模擬讀卡機（<code>tap(uid, text)</code>），沒有實體卡片時開發、測試、展示用</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useNfcReader, nfcSerialToDecimal } from '@/components/library'</code>
        </p>
        <NfcReaderDemo />
        <ChptCodeBlock class="mt-6" :code="nfcSample" />
        <ApiTable of="-" title="useNfcReader(options)" :rows="nfcApi" />
        <ApiTable of="-" title="NfcReadResult / 工具函式" :rows="nfcHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>Web NFC 只有 Android 的 Chrome 在 https 頁面支援（iPhone、桌機都不行），<code>isSupported</code> 為 false 時請保留掃描槍或手動輸入。
          第一次 <code>start()</code> 要在使用者點擊時呼叫（瀏覽器會問權限），之後授權會記住；螢幕關閉或切到別的 App 時瀏覽器會暫停讀卡。
          卡號（UID）可以被複製，只拿來辨識「是誰」，簽核等敏感操作請再搭配密碼或主管確認。</p>
      </DocLazy>
    </section>

    <section id="chpt-scan-sequence" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptScanSequence 防錯掃描序列</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>組裝、包裝、出貨前依清單逐一掃描料件或標籤（Poka-Yoke）：掃錯料、順序錯、重複掃都會擋下並大字提示，
          全部掃完才能進下一步。單筆掃描驗證用上面的 ChptScanInput。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>items</code>：<code>{ key, label, match, qty?, description? }</code>；<code>match</code> 可給完全相同的字串、正規表示式或函式，<code>qty</code> 同一項要掃幾次</li>
          <li><code>ordered</code>（預設）必須照清單順序，掃到後面的料會顯示「順序錯誤，現在應掃 …」；關掉時任意順序</li>
          <li>同一個條碼不能掃兩次（序號類條碼）；數量是「同料號不同條碼」時要設 <code>allow-duplicate</code></li>
          <li>整頁監聽掃描槍（<code>listen</code>），也可以手動輸入；正確時報讀「底座 正確，1 / 7，請掃描：馬達」，錯誤時 assertive 報讀；<code>sound</code> 加上提示音</li>
          <li><code>v-model</code> 為已掃紀錄（key → 條碼陣列），存起來可以中斷後接續；全部完成送 <code>@complete</code>，<code>auto-restart</code> 幾毫秒後自動清空換下一組</li>
          <li>判斷邏輯 <code>applyScan()</code> 也有匯出，可以用在自己設計的畫面或後端驗證</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptScanSequence, applyScan } from '@/components/library'</code>
        </p>
        <ScanSequenceDemo />
        <ChptCodeBlock class="mt-6" :code="sequenceSample" />
        <ApiTable of="ChptScanSequence" title="ChptScanSequence Props / Events" :rows="sequenceProps" />
        <ApiTable of="-" title="applyScan / nextScanItem / scanSequenceProgress" :rows="sequenceApi" />
        <p class="text-sm text-content-secondary mt-4">ref 提供 <code>scan(code)</code>（給 RFID、相機掃碼、測試用，回傳是否正確）、<code>restart()</code> 與 <code>record</code>。
          同一頁有其他監聽掃描的元件（ChptBadgeLogin、useScanListener）時，用 <code>pattern</code> 分開或把其中一個設 <code>:listen="false"</code>。</p>
      </DocLazy>
    </section>

    <section id="chpt-serial-collector" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSerialCollector 序號收集</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>裝箱、出貨、維修入庫時逐一掃描每台產品的序號，存成清單（箱號 ↔ 序號）。
          和防錯掃描序列不同，這裡不比對料號，而是收集「一批不重複的號碼」：
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>檢查格式（<code>pattern</code>）、這一批重複、自訂規則（<code>validate</code>），以及後端查詢是否已用過（<code>exists</code>，可非同步，例如已裝在別箱）</li>
          <li>重複時標出原本那一筆並捲過去；錯誤時大字提示、assertive 報讀、播放錯誤音</li>
          <li><code>target</code> 數量到了就不再收，送出 <code>complete</code></li>
          <li>每筆可刪除；複製（每行一個）、匯出 CSV（Excel 打開不會吃掉 0 開頭、不會變科學記號）、清空（要按兩下）</li>
          <li>掃描槍整頁都收得到（<code>listen</code>），也可以手動輸入；預設轉大寫、去掉掃描槍多送的控制字元</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSerialCollector, checkSerial, serialsToCsv } from '@/components/library'</code>
        </p>
        <SerialCollectorDemo />
        <ChptCodeBlock class="mt-6" :code="serialSample" />
        <ApiTable of="ChptSerialCollector" title="Props" :rows="serialProps" />
        <ApiTable of="ChptSerialCollector" title="Events / 方法（ref）" :rows="serialEvents" />
        <ApiTable of="-" title="工具函式" :rows="serialHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>這一批內的重複由元件檢查；跨批（別箱、別張單據）要用 <code>exists</code> 問後端，
          而且存檔時後端仍要再檢查一次（兩台平板可能同時掃到同一台）。同一頁有其他監聽掃描的元件時，用 <code>pattern</code> 分開或把其中一個設 <code>:listen="false"</code>。</p>
      </DocLazy>
    </section>

    <section id="chpt-carton-pack" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCartonPack 裝箱</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>包裝站逐一掃描產品序號裝箱：一箱裝滿就封箱、印箱標籤、開下一箱，出貨時知道每一台在哪一箱。
          只是收一批序號、不分箱時用上面的 ChptSerialCollector。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>裝滿 <code>capacity</code> 個自動封箱並送出 <code>close</code>（在這裡列印箱標籤），下一個序號開新箱</li>
          <li>箱號依 <code>id-pattern</code> 自動編：<code>{parent}</code> 為 <code>order-no</code>，<code>{nn}</code> / <code>{nnn}</code> 為第幾箱</li>
          <li>檢查格式（<code>pattern</code>）與重複（標出在哪一箱）；<code>total</code> 裝完不再收並送出 <code>complete</code></li>
          <li>尾箱不滿按「封箱」；已封的箱可以補印標籤、重開（換一台時）；目前的箱子可以移除序號</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCartonPack } from '@/components/library'</code>
        </p>
        <CartonPackDemo />
        <ChptCodeBlock class="mt-6" :code="cartonSample" />
        <ApiTable of="ChptCartonPack" title="Props" :rows="cartonProps" />
        <ApiTable of="ChptCartonPack" title="Events / 方法（ref）" :rows="cartonEvents" />
        <ApiTable of="-" title="Carton / 工具函式" :rows="cartonHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>重複只檢查這張單裡的箱子；跨單（序號已經出過貨）請在 <code>add</code> 事件裡問後端，
          有問題時呼叫 ref 的 <code>removeUnit</code> 拿掉。<code>v-model</code> 請邊裝邊存，平板重開後可以接著裝。重開已封的箱子後原本的箱標籤要作廢重印。</p>
      </DocLazy>
    </section>

    <section id="chpt-putaway" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPutaway 上架 / 揀貨確認</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>倉庫、線邊料架、備料區：物品要放對儲位、拿對東西。兩次掃描（物品 + 儲位）對上了才算完成，
          放錯、拿錯當場擋下並大字提示該去哪裡。只檢查批號先後用 ChptFifoCheck；盤點用 ChptStockCount。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>mode="putaway"</code>：先掃物品 → 顯示該放的儲位 → 掃儲位確認；<code>mode="pick"</code>：先掃儲位 → 列出這裡要拿的 → 逐一掃物品</li>
          <li>揀貨時清單依儲位自然排序（A-02 在 A-10 前），照順序走最省路</li>
          <li><code>allow-redirect</code>：儲位滿了按「改放別處」再掃實際儲位，<code>confirm</code> 會帶 <code>redirected = true</code>，清單顯示原儲位 → 實際儲位</li>
          <li>儲位比對不分大小寫、忽略空白；完成的可以按復原重來</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPutaway } from '@/components/library'</code>
        </p>
        <PutawayDemo />
        <ChptCodeBlock class="mt-6" :code="putawaySample" />
        <ApiTable of="ChptPutaway" title="Props" :rows="putawayProps" />
        <ApiTable of="ChptPutaway" title="Events / 方法（ref）" :rows="putawayEvents" />
        <ApiTable of="-" title="PutawayTask / 工具函式" :rows="putawayHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>物品條碼和儲位條碼要能分辨（例如儲位用 R- 開頭）：
          上架時掃到的條碼如果是清單上的物品，會當成換一個物品，而不是儲位。</p>
      </DocLazy>
    </section>

    <section id="chpt-stock-count" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptStockCount 盤點</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>月底盤點、循環盤點、線邊倉清點：依儲位清單逐項輸入實盤數量，即時和帳面比對。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>相符 / 容差內 / 盤盈 / 盤虧 / 未盤，進度與統計即時更新；<code>tolerance</code> 可給絕對數量或百分比</li>
          <li>掃描槍掃料號或箱碼（<code>barcodes</code>）：跳到該項並把游標放進數量欄（<code>scan-mode="locate"</code>），或每掃一次 +1（<code>increment</code>，逐件點數）</li>
          <li><code>blind</code> 盲盤：不顯示帳面數量與差異，避免照抄帳面；匯出時也不含帳面</li>
          <li>篩選未盤、異常；搜尋料號、品名、儲位，輸入完整料號按 Enter 直接跳過去</li>
          <li>全部盤完送出 <code>complete</code>（含異常項數），匯出 CSV 給主管覆核</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptStockCount } from '@/components/library'</code>
        </p>
        <StockCountDemo />
        <ChptCodeBlock class="mt-6" :code="stockCountSample" />
        <ApiTable of="ChptStockCount" title="Props" :rows="stockCountProps" />
        <ApiTable of="ChptStockCount" title="Events / 方法（ref）" :rows="stockCountEvents" />
        <ApiTable of="-" title="StockItem / 工具函式" :rows="stockCountHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong><code>v-model</code> 只存實盤數量，請邊盤邊存（例如 ChptSyncQueue 或 localStorage），
          平板沒電或斷線時才不會重來。盲盤時帳面數量仍在 <code>items</code> 裡（瀏覽器看得到），真的要保密請讓後端只送料號與儲位，比對在後端做。</p>
      </DocLazy>
    </section>

    <section id="chpt-fifo-check" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFifoCheck 先進先出檢查</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>發料、上料、出貨時掃描批號，確認拿的是該先用的那一批：舊料不會一直被壓在後面放到過期。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>rule="fifo"</code> 依入庫日期，<code>"fefo"</code> 依有效期限（先到期先出，化學品、食品、膠材常用）</li>
          <li>上方顯示建議先用的批與儲位，下方列出可用批的順序</li>
          <li>掃到較新的批：警示並列出應先用的批；<code>allow-override</code> 時填原因可強制使用（送出 <code>override</code> 留下紀錄）</li>
          <li><code>tolerance-days</code>：和最早那批相差幾天內算同一梯（同一週入庫的可以混用）</li>
          <li>過期、品質凍結（<code>hold</code>）、沒有數量、不在清單的批直接擋下</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFifoCheck } from '@/components/library'</code>
        </p>
        <FifoCheckDemo />
        <ChptCodeBlock class="mt-6" :code="fifoSample" />
        <ApiTable of="ChptFifoCheck" title="Props" :rows="fifoProps" />
        <ApiTable of="ChptFifoCheck" title="Events / 方法（ref）" :rows="fifoEvents" />
        <ApiTable of="-" title="FifoLot / 工具函式" :rows="fifoHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong><code>lots</code> 是同一個料號的庫存批（掃描料號後向後端查）。
          發料後記得更新數量，用完的批才會從順序中消失；強制使用的原因請存到後端，稽核時查得到。過期判斷用使用者電腦的時間。</p>
      </DocLazy>
    </section>

    <section id="camera" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCameraScanner 相機掃碼</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>平板、手機上沒有掃描槍時用鏡頭掃 —— 巡檢、盤點、領料。有掃描槍的工作站請用上面的 ChptScanInput（掃描槍其實是鍵盤，更快也更準）。
          優先用瀏覽器內建的 BarcodeDetector（QR 與一維條碼都能讀）；沒有時退回 jsQR，只能讀 QR Code，畫面會提示。
          同一個碼對著鏡頭時 2 秒內只算一次；掃到時嗶一聲、震動、畫面閃一下並念出內容。分頁切到背景時自動關閉相機。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCameraScanner } from '@/components/library'</code>
        </p>
        <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <ChptCameraScanner v-model:active="cameraOn" :width="360" @scan="onCameraScan" @error="(k) => (cameraError = k)" />
            <div class="mt-3 flex flex-wrap items-center gap-3">
              <ChptSwitch v-model="cameraOn" label="開啟相機" />
              <ChptSwitch v-model="cameraContinuous" label="連續掃描" />
            </div>
          </div>
          <div>
            <h3 class="text-sm font-semibold text-content-secondary mb-2">掃描紀錄</h3>
            <p v-if="!cameraLog.length" class="text-sm text-content-tertiary">（還沒有）—— 可以拿手機打開下面的 QR Code 對著鏡頭</p>
            <ol class="space-y-1 text-sm">
              <li v-for="(r, i) in cameraLog" :key="i" class="flex gap-2"><span class="font-mono text-content-primary">{{ r.text }}</span><span class="text-content-tertiary">{{ r.format }}</span></li>
            </ol>
          </div>
        </div>
        <div class="mt-6">
          <ChptCodeBlock :code="cameraSample" />
        </div>
        <ApiTable of="ChptCameraScanner" title="Props" :rows="cameraProps" />
        <ApiTable of="ChptCameraScanner" title="Events" :rows="cameraEvents" />
        <ApiTable of="ChptCameraScanner" title="方法（ref）" :rows="cameraMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>瀏覽器只允許 HTTPS（或 localhost）的網頁使用相機；使用者拒絕權限後，要到瀏覽器的網站設定重新允許，元件會顯示這段說明與重試鈕。
        </p>
      </DocLazy>
    </section>

    <section id="api" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-4">API</h2>
        <ApiTable of="ChptScanInput" title="Props" :rows="props" />
        <ApiTable of="ChptScanInput" title="Events" :rows="events" />
        <ApiTable of="ChptScanInput" title="方法（ref）" :rows="methods" />
      </DocLazy>
    </section>
  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { ref } from 'vue'
import { ChptButton, ChptCodeBlock, ChptScanInput, ChptSegmented, ChptSwitch } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import { lazyDemo } from './docLazy.js'
import ScanListenerDemo from './_ScanListenerDemo.vue'
import Gs1Demo from './_Gs1Demo.vue'
import LabelVerifyDemo from './_LabelVerifyDemo.vue'
import ReworkLimitDemo from './_ReworkLimitDemo.vue'
import LabelReprintDemo from './_LabelReprintDemo.vue'
import LotHoldDemo from './_LotHoldDemo.vue'
import KanbanReplenishDemo from './_KanbanReplenishDemo.vue'
import ToolCheckoutDemo from './_ToolCheckoutDemo.vue'
import PartReplaceDemo from './_PartReplaceDemo.vue'
import ReelSpliceDemo from './_ReelSpliceDemo.vue'
import CarrierBindDemo from './_CarrierBindDemo.vue'
import MaterialReturnDemo from './_MaterialReturnDemo.vue'
import ProgramCheckDemo from './_ProgramCheckDemo.vue'
import ShipmentCheckDemo from './_ShipmentCheckDemo.vue'
import RouteInterlockDemo from './_RouteInterlockDemo.vue'
import KitCheckDemo from './_KitCheckDemo.vue'
import LotMergeDemo from './_LotMergeDemo.vue'
import PalletBuildDemo from './_PalletBuildDemo.vue'
import ConsumableIssueDemo from './_ConsumableIssueDemo.vue'
import RmaReceiveDemo from './_RmaReceiveDemo.vue'
import ContainerLedgerDemo from './_ContainerLedgerDemo.vue'
import SignInSheetDemo from './_SignInSheetDemo.vue'
import AsnReceiveDemo from './_AsnReceiveDemo.vue'
import WasteLogDemo from './_WasteLogDemo.vue'
import DockQueueDemo from './_DockQueueDemo.vue'
import VisitorLogDemo from './_VisitorLogDemo.vue'
import MoldLifeDemo from './_MoldLifeDemo.vue'
import PatrolRouteDemo from './_PatrolRouteDemo.vue'
import MeterReadingDemo from './_MeterReadingDemo.vue'
import ForkliftCheckDemo from './_ForkliftCheckDemo.vue'
import NearMissDemo from './_NearMissDemo.vue'
import DimWeightDemo from './_DimWeightDemo.vue'
import ScrapLogDemo from './_ScrapLogDemo.vue'
import WorkPermitDemo from './_WorkPermitDemo.vue'
import FiveSAuditDemo from './_FiveSAuditDemo.vue'
import HeatStressDemo from './_HeatStressDemo.vue'
import KaizenIdeaDemo from './_KaizenIdeaDemo.vue'
import NoiseDoseDemo from './_NoiseDoseDemo.vue'
import ChemStorageDemo from './_ChemStorageDemo.vue'
import PpeIssueDemo from './_PpeIssueDemo.vue'
import LiftingIndexDemo from './_LiftingIndexDemo.vue'
import ConfinedSpaceDemo from './_ConfinedSpaceDemo.vue'
import GasBumpTestDemo from './_GasBumpTestDemo.vue'
import GowningCheckDemo from './_GowningCheckDemo.vue'
import BreakReliefDemo from './_BreakReliefDemo.vue'
import SafetyObservationDemo from './_SafetyObservationDemo.vue'
import VibrationExposureDemo from './_VibrationExposureDemo.vue'
import RiggingCheckDemo from './_RiggingCheckDemo.vue'
import FireWatchDemo from './_FireWatchDemo.vue'
import ForkliftCapacityDemo from './_ForkliftCapacityDemo.vue'
import IlluminanceSurveyDemo from './_IlluminanceSurveyDemo.vue'
import ColdStressDemo from './_ColdStressDemo.vue'
import RespiratorFitDemo from './_RespiratorFitDemo.vue'
import ChemExposureDemo from './_ChemExposureDemo.vue'
import SafetyDistanceDemo from './_SafetyDistanceDemo.vue'
import FallClearanceDemo from './_FallClearanceDemo.vue'
import EyewashCheckDemo from './_EyewashCheckDemo.vue'
import HoodVelocityDemo from './_HoodVelocityDemo.vue'
import StackStrengthDemo from './_StackStrengthDemo.vue'
import WindStopDemo from './_WindStopDemo.vue'
import GroundResistanceDemo from './_GroundResistanceDemo.vue'
import LeakTestDemo from './_LeakTestDemo.vue'
import AirLeakCostDemo from './_AirLeakCostDemo.vue'
import HearingShiftDemo from './_HearingShiftDemo.vue'
import MusterRollDemo from './_MusterRollDemo.vue'
import LadderSetupDemo from './_LadderSetupDemo.vue'
import FirstAidKitDemo from './_FirstAidKitDemo.vue'
import LoneWorkerDemo from './_LoneWorkerDemo.vue'
import RadiationDoseDemo from './_RadiationDoseDemo.vue'
import PressureVesselDemo from './_PressureVesselDemo.vue'
import SmedAnalysisDemo from './_SmedAnalysisDemo.vue'
import SpillResponseDemo from './_SpillResponseDemo.vue'
import MtbfTrackerDemo from './_MtbfTrackerDemo.vue'
import ExtinguisherCheckDemo from './_ExtinguisherCheckDemo.vue'
import SafetyCrossDemo from './_SafetyCrossDemo.vue'
import CylinderStoreDemo from './_CylinderStoreDemo.vue'
import InsulationTestDemo from './_InsulationTestDemo.vue'
import ThermographyDemo from './_ThermographyDemo.vue'
import TrailerSealDemo from './_TrailerSealDemo.vue'
import FilterDpDemo from './_FilterDpDemo.vue'
import BadgeLoginDemo from './_BadgeLoginDemo.vue'
import QualificationGateDemo from './_QualificationGateDemo.vue'
import EsdCheckDemo from './_EsdCheckDemo.vue'
import NfcReaderDemo from './_NfcReaderDemo.vue'
import ScanSequenceDemo from './_ScanSequenceDemo.vue'
import SerialCollectorDemo from './_SerialCollectorDemo.vue'
import CartonPackDemo from './_CartonPackDemo.vue'
import PutawayDemo from './_PutawayDemo.vue'
import FifoCheckDemo from './_FifoCheckDemo.vue'
import StockCountDemo from './_StockCountDemo.vue'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptCameraScanner = lazyDemo(() => import('@/components/library/ui/ChptCameraScanner.vue'))

// ---- useScanListener ----
const scanListenerSample = `// 看板頁：掃工單就切換
useScanListener({
  pattern: /^WO-\\d{4}-\\d{4}$/,
  enabled: () => !dialogOpen.value,
  onScan: (code) => router.push(\`/work-orders/\${code}\`),
})

// 掃描槍不送 Enter、前綴設成 #
useScanListener({ prefix: '#', requirePrefix: true, endTimeout: 80, onScan: receive })`
const scanListenerRows = [
  { name: 'onScan', type: '(code, { code, raw, at }) => void', def: '—', desc: '收到一筆掃描（必填）；code 已去掉前後綴' },
  { name: 'enabled', type: 'MaybeRefOrGetter<boolean>', def: 'true', desc: '是否接收' },
  { name: 'target', type: 'MaybeRefOrGetter<EventTarget>', def: 'document', desc: '監聽的對象' },
  { name: 'maxInterval', type: 'number', def: '40', desc: '平均按鍵間隔不超過幾毫秒才算掃描槍（藍牙槍可調高）' },
  { name: 'minLength', type: 'number', def: '3', desc: '最短長度' },
  { name: 'submitKeys', type: 'string[]', def: "['Enter', 'Tab']", desc: '結尾鍵' },
  { name: 'endTimeout', type: 'number', def: '0', desc: '不送結尾鍵的掃描槍：停頓多久（毫秒）就結算；0 只看結尾鍵' },
  { name: 'prefix / suffix / requirePrefix', type: 'string / string / boolean', def: '—', desc: '前後綴；requirePrefix 只收有前綴的' },
  { name: 'pattern', type: 'RegExp', def: '—', desc: '去掉前後綴後要符合的格式' },
  { name: 'includeEditable', type: 'boolean', def: 'false', desc: '焦點在輸入框時也收（只觀察，不攔結尾鍵）' },
  { name: 'ignore', type: '(event) => boolean', def: '—', desc: '排除某些按鍵事件' },
  { name: '回傳 last / stop()', type: 'Ref<ScanListenerResult | null> / () => void', def: '—', desc: '最近一筆；停止監聽（scope 結束時自動）' },
]

// ---- ChptReworkLimit ----
const reworkSample = `<ChptReworkLimit
  v-model="history"
  :max="2"
  :reasons="defectCodes"
  :station="station.name"
  :operator="operator.id"
  :verify="(code) => api.verifySupervisor(code)"
  @rework="(entry) => api.addRework(entry)"
  @scrap="(check) => api.scrap(check.serial, { reworks: check.count })"
/>

// 重工紀錄很多時只放目前這一片：掃描時先查後端
const history = ref([])
async function onScanSerial(serial) {
  history.value = await api.reworkHistory(serial)
}`
const reworkProps = [
  { name: 'v-model', type: 'ReworkEntry[]', def: '—', desc: '重工紀錄（必填）' },
  { name: 'max', type: 'number', def: '2', desc: '每個序號最多重工幾次；0 不限' },
  { name: 'reasons', type: 'string[]', def: '[]', desc: '重工原因選項' },
  { name: 'requireReason', type: 'boolean', def: 'true', desc: '有原因選項時必須選' },
  { name: 'station', type: 'string', def: "''", desc: '站別（記在紀錄裡）' },
  { name: 'operator', type: 'string', def: "''", desc: '作業員（記在紀錄裡，也不能自己放行）' },
  { name: 'verify', type: '(credential, context) => Operator | null | Promise', def: '—', desc: '主管驗證；給了才有「主管放行」' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const reworkEvents = [
  { name: 'scan', type: '(serial, check: ReworkCheck)', def: '—', desc: '掃到序號（可以在這裡向後端查紀錄）' },
  { name: 'rework', type: '(entry, check)', def: '—', desc: '記了一筆重工（含主管放行；entry.override 為 true）' },
  { name: 'exceeded', type: '(check)', def: '—', desc: '掃到已達上限的序號' },
  { name: 'scrap', type: '(check)', def: '—', desc: '判報廢' },
  { name: 'scan(serial) / record(reason?) / cancel() / check', type: 'function / ReworkCheck', def: '—', desc: '用程式查詢、記錄；已達上限時 record 回傳 null' },
]
const reworkHelpers = [
  { name: 'ReworkEntry', type: '{ serial, at, reason?, station?, operator?, override?, approver? }', def: '—', desc: '一次重工' },
  { name: 'checkRework(history, serial, max)', type: '=> ReworkCheck', def: '—', desc: "{ serial, count, remaining, state: 'ok' | 'last' | 'exceeded', entries }" },
  { name: 'reworkEntries(history, serial) / reworkByReason(history) / sameSerial(a, b)', type: 'function', def: '—', desc: '這個序號的紀錄；依原因統計；序號比對（不分大小寫、去空白）' },
]
// ---- ChptLabelReprint ----
const labelReprintSample = `<ChptLabelReprint
  v-model="history"
  :lookup="(sn) => api.findLabel(sn)"
  :free="1"
  :max="3"
  :operator="operator.id"
  :verify="(code) => api.verifySupervisor(code)"
  @scan="async (sn) => (history.value = await api.reprintHistory(sn))"
  @reprint="(entry, info) => printer.print(labelTemplate({ ...info, serial: entry.serial, copy: entry.copy }))"
  @returned="(sn) => api.voidLabel(sn)"
/>

// 自訂原因：returnLabel 要掃回舊標籤，authorize 一律要主管授權
const reasons = [
  { value: 'damaged', label: '破損', returnLabel: true },
  { value: 'lost', label: '遺失', authorize: true },
  '客戶要求',
]`
const labelReprintProps = [
  { name: 'v-model', type: 'ReprintEntry[]', def: '—', desc: '補印紀錄（必填）；可以只放目前查到的序號' },
  { name: 'lookup', type: '(serial) => ReprintLabelInfo | null | Promise', def: '—', desc: '查標籤；null 為沒有印過（不能補印）。沒給時任何序號都可以' },
  { name: 'reasons', type: 'Array<string | ReprintReason>', def: '內建 4 種', desc: '補印原因；returnLabel 要掃回舊標籤、authorize 一律授權' },
  { name: 'free', type: 'number', def: '1', desc: '免授權可以補印幾次' },
  { name: 'max', type: 'number', def: '3', desc: '最多補印幾次；0 不限' },
  { name: 'verify', type: '(credential, context) => Operator | null | Promise', def: '—', desc: '主管驗證；沒給時需要授權的補印會被擋下' },
  { name: 'operator', type: 'string', def: "''", desc: '目前作業員（記在紀錄裡，也不能自己授權）' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const labelReprintEvents = [
  { name: 'scan', type: '(serial, check, info)', def: '—', desc: '查到序號（可以在這裡向後端載入這個序號的補印紀錄）' },
  { name: 'unknown', type: '(serial)', def: '—', desc: 'lookup 查不到' },
  { name: 'blocked', type: '(check: ReprintCheck)', def: '—', desc: '不能補印：已達上限，或需要授權但沒有 verify' },
  { name: 'returned', type: '(serial)', def: '—', desc: '舊標籤已掃回（請在後端作廢）' },
  { name: 'reprint', type: '(entry: ReprintEntry, info)', def: '—', desc: '確定補印；依 entry.copy 印出第幾張' },
  { name: 'scan(code) / confirm(reason?) / cancel() / check', type: 'function / ReprintCheck', def: '—', desc: '用程式掃描、送出（還要掃回或授權時回傳 null）、取消；目前查到的狀態' },
]
const labelReprintHelpers = [
  { name: 'ReprintEntry', type: '{ serial, at, reason, copy, operator?, approver?, returned? }', def: '—', desc: '一次補印紀錄；copy 為印出來的第幾張' },
  { name: 'checkReprint(history, serial, { free?, max? })', type: '=> ReprintCheck', def: '—', desc: "{ count, copy, state: 'free' | 'authorize' | 'blocked', remainingFree, entries }；後端可以用同一套規則" },
  { name: 'reprintNeedsAuthorization / reprintEntries / reprintByReason / normalizeReprintReasons', type: 'function', def: '—', desc: '這次要不要授權；這個序號的紀錄；依原因統計；原因正規化' },
]
// ---- ChptLotHold ----
const lotHoldSample = `<ChptLotHold
  v-model="holdHistory"
  :reasons="['來料異常', '製程參數偏移', '客訴追溯']"
  :release-reasons="['特採放行', '全檢後合格', '判報廢']"
  note
  :operator="operator.id"
  :verify="(code) => api.verifyQa(code)"
  @hold="(entry) => api.holdLot(entry)"
  @release="(entry) => api.releaseLot(entry)"
/>

// 投料站：同一份紀錄判斷能不能用
import { isLotHeld } from '@/components/library'
const lots = computed(() => stock.value.map((l) => ({ ...l, hold: isLotHeld(holdHistory.value, l.lot) })))`
const lotHoldProps = [
  { name: 'v-model', type: 'LotHoldEntry[]', def: '—', desc: '凍結 / 解除紀錄（必填）' },
  { name: 'reasons', type: 'string[]', def: '[]', desc: '凍結原因選項' },
  { name: 'releaseReasons', type: 'string[]', def: '[]', desc: '解除的判定結果選項' },
  { name: 'requireReason', type: 'boolean', def: 'true', desc: '有選項時必須選' },
  { name: 'note', type: 'boolean', def: 'false', desc: '顯示補充說明欄' },
  { name: 'verify', type: '(credential, context) => Operator | null | Promise', def: '—', desc: '品保 / 主管驗證；給了解除要授權' },
  { name: 'operator', type: 'string', def: "''", desc: '目前操作人（記在紀錄裡，也不能自己授權）' },
  { name: 'showList', type: 'boolean', def: 'true', desc: '顯示凍結中清單' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const lotHoldEvents = [
  { name: 'scan', type: '(lot, state: LotHoldState)', def: '—', desc: '掃到批號（查詢結果）' },
  { name: 'hold', type: '(entry: LotHoldEntry)', def: '—', desc: '凍結' },
  { name: 'release', type: '(entry: LotHoldEntry)', def: '—', desc: '解除（有授權時含 approver）' },
  { name: 'scan() / hold() / release() / cancel() / state / holds', type: 'function / value', def: '—', desc: '用程式掃描、凍結、解除（要授權時開視窗並回傳 null）、取消；目前批號的狀態；凍結中清單' },
]
const lotHoldHelpers = [
  { name: 'LotHoldEntry', type: "{ lot, action: 'hold' | 'release', at, reason?, note?, by?, approver? }", def: '—', desc: '一筆凍結或解除紀錄' },
  { name: 'isLotHeld(history, lot)', type: '=> boolean', def: '—', desc: '這個批號目前是否凍結（看最後一筆；批號不分大小寫）' },
  { name: 'lotHoldState / activeHolds / lotHoldEntries', type: 'function', def: '—', desc: '{ held, hold, entries }；凍結中的批（最新在前）；這個批號的紀錄' },
]
// ---- ChptKanbanReplenish ----
const kanbanReplenishSample = `<!-- 線邊 -->
<ChptKanbanReplenish
  v-model="requests"
  :cards="line.kanbanCards"
  :lead-time="30 * 60_000"
  :operator="operator.id"
  @request="(req) => api.createRequest(req)"
  @cancel="(req) => api.updateRequest(req)"
/>

<!-- 倉庫 / 物料員 -->
<ChptKanbanReplenish
  v-model="requests"
  :cards="allCards"
  mode="deliver"
  @deliver="(req) => api.updateRequest(req)"
  @late="(req, card) => notify.warn(\`\${card?.location} 補料逾期\`)"
/>

// 需求由後端同步（WebSocket / 輪詢），兩邊的畫面就一致
const requests = ref(await api.openRequests(line.id))`
const kanbanReplenishProps = [
  { name: 'v-model', type: 'ReplenishRequest[]', def: '—', desc: '補料需求（必填）' },
  { name: 'cards', type: 'KanbanCard[]', def: '—', desc: '看板卡（必填）；卡號不分大小寫' },
  { name: 'mode', type: "'request' | 'deliver'", def: "'request'", desc: '線邊叫料，或送料結案' },
  { name: 'leadTime', type: 'number', def: '1800000', desc: '補料時限（毫秒），超過算逾期' },
  { name: 'allowDeliver', type: 'boolean', def: 'false', desc: 'request 模式也可以在清單按送達' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'operator', type: 'string', def: "''", desc: '目前操作人（記在紀錄裡）' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const kanbanReplenishEvents = [
  { name: 'request', type: '(request, card)', def: '—', desc: '發出補料需求' },
  { name: 'duplicate', type: '(request, card)', def: '—', desc: '這張卡已在等待中，沒有重複叫料' },
  { name: 'deliver', type: '(request, card)', def: '—', desc: '送達結案（含 deliveredAt）' },
  { name: 'cancel', type: '(request)', def: '—', desc: '取消需求' },
  { name: 'unknown', type: '(code)', def: '—', desc: '查無看板卡，或送料時這張卡沒有需求' },
  { name: 'late', type: '(request, card)', def: '—', desc: '需求逾期（每筆一次）' },
  { name: 'scan() / deliver(id) / cancel(id) / open / summary', type: 'function / value', def: '—', desc: '用程式掃卡、結案、取消；等待中的需求；統計' },
]
const kanbanReplenishHelpers = [
  { name: 'KanbanCard', type: '{ id, part, name?, qty?, location? }', def: '—', desc: '看板卡' },
  { name: 'ReplenishRequest', type: "{ id, cardId, at, status: 'open' | 'delivered' | 'cancelled', deliveredAt?, by?, deliveredBy? }", def: '—', desc: '一筆補料需求' },
  { name: 'openReplenishRequest / openReplenishRequests / replenishState / summarizeReplenish / findKanbanCard', type: 'function', def: '—', desc: '這張卡未結案的需求；等待中清單；waiting / late；{ open, late, delivered, avgLeadMs }；查卡' },
]
// ---- ChptToolCheckout ----
const toolCheckoutSample = `<ChptToolCheckout
  v-model="loans"
  :tools="crib.tools"
  :lookup="(badge) => api.employee(badge)"
  :max-per-person="3"
  :operator="operator.id"
  @checkout="(loan) => api.saveLoan(loan)"
  @return="(loan, tool) => { api.saveLoan(loan); if (loan.condition === 'damaged') api.sendToRepair(tool) }"
  @overdue="(loan) => notify.warn(\`\${loan.borrowerName} 的工具逾期未還\`)"
/>

const loans = ref(await api.openLoans(crib.id))`
const toolCheckoutProps = [
  { name: 'v-model', type: 'ToolLoan[]', def: '—', desc: '借還紀錄（必填）' },
  { name: 'tools', type: 'ToolItem[]', def: '—', desc: '工具清單（必填）；條碼不分大小寫' },
  { name: 'lookup', type: '(badge) => Operator | null | Promise', def: '—', desc: '識別證查人員；回傳 null 為查無此人。沒給時不是工具的條碼就當作工號' },
  { name: 'loanMs', type: 'number', def: '28800000', desc: '預設借用期限（毫秒）；工具自己的 loanMs 優先' },
  { name: 'maxPerPerson', type: 'number', def: '0', desc: '每人最多同時借幾件；0 不限' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'operator', type: 'string', def: "''", desc: '經手人（工具室管理員，記在紀錄的 by）' },
  { name: 'resetAfter', type: 'number', def: '30000', desc: '借用人刷卡後多久沒動作就結束（毫秒）；0 不自動' },
  { name: 'showList', type: 'boolean', def: 'true', desc: '顯示借出中清單' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const toolCheckoutEvents = [
  { name: 'checkout', type: '(loan, tool)', def: '—', desc: '借出' },
  { name: 'return', type: '(loan, tool | null)', def: '—', desc: '歸還（含 returnedAt、condition）' },
  { name: 'blocked', type: "('limit', tool, borrower)", def: '—', desc: '已達每人上限，沒有借出' },
  { name: 'unknown', type: '(code)', def: '—', desc: '查無此人員' },
  { name: 'overdue', type: '(loan)', def: '—', desc: '借出的工具逾期（每筆一次）' },
  { name: 'scan() / giveBack() / done() / outstanding / summary', type: "scan(code) / giveBack(toolId, 'ok' | 'damaged') / value", def: '—', desc: '用程式掃描、歸還、結束借用；借出中的清單；統計' },
]
const toolCheckoutHelpers = [
  { name: 'ToolItem', type: '{ id, name, category?, loanMs? }', def: '—', desc: '工具' },
  { name: 'ToolLoan', type: "{ id, toolId, borrower, borrowerName?, at, dueAt, returnedAt?, condition?: 'ok' | 'damaged', by? }", def: '—', desc: '一筆借用' },
  { name: 'activeToolLoan / toolLoansOf / toolLoanState / outstandingToolLoans / summarizeTools / findTool', type: 'function', def: '—', desc: '這件工具借出中的紀錄；某人借著的工具；out / overdue / returned；借出中清單（逾期在前）；{ total, out, overdue, available }；查工具' },
]
// ---- ChptPartReplace ----
const partReplaceSample = `<ChptPartReplace
  v-model="history"
  :positions="[
    { id: 'BAT', label: '電池', pattern: 'BAT-*' },
    { id: 'U12', label: '主控 IC', pattern: 'IC-*' },
  ]"
  :reasons="['功能不良', '外觀損傷', '燒毀']"
  serial-pattern="SN-*"
  :operator="operator.id"
  @replace="(record) => api.saveReplacement(record)"
  @reject="(kind, code) => log.warn('換件被擋下', kind, code)"
/>

// 用過的零件序號要從後端整份帶進來，才能擋下重複使用
const history = ref(await api.replacements({ line: 'R1' }))`
const partReplaceProps = [
  { name: 'v-model', type: 'PartReplacement[]', def: '—', desc: '換件紀錄（必填）' },
  { name: 'positions', type: 'PartPosition[]', def: '—', desc: '可以換的位置（必填）' },
  { name: 'reasons', type: 'string[]', def: '[]', desc: '維修原因；有給時換件前要選一個' },
  { name: 'serialPattern', type: 'string', def: "''", desc: '產品序號規則（* 為萬用字元）；沒給不檢查' },
  { name: 'strictOld', type: 'boolean', def: 'true', desc: '舊零件和紀錄不一致時擋下；false 只提醒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'operator', type: 'string', def: "''", desc: '維修人員（記在紀錄的 by）' },
  { name: 'showHistory', type: 'boolean', def: 'true', desc: '顯示這台產品的換件紀錄' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const partReplaceEvents = [
  { name: 'serial', type: '(serial)', def: '—', desc: '掃到產品序號' },
  { name: 'replace', type: '(record)', def: '—', desc: '完成一次換件' },
  { name: 'reject', type: "('pattern' | 'used' | 'same' | 'oldMismatch' | 'serial' | 'position', code, position | null)", def: '—', desc: '被擋下：新零件不符規則、用過、和舊零件相同、舊零件和紀錄不符、產品序號不符、查無位置' },
  { name: 'scan() / choose() / pickReason() / back() / again() / reset() / step / serial / position', type: 'scan(code) / choose(positionId) / pickReason(reason) / value', def: '—', desc: '用程式掃描、選位置、選原因、上一步、同一台換其他位置、下一台；目前步驟與資料' },
]
const partReplaceHelpers = [
  { name: 'PartPosition', type: '{ id, label?, pattern? }', def: '—', desc: '位置與新零件序號規則' },
  { name: 'PartReplacement', type: '{ id, serial, position, oldPart, newPart, at, reason?, by? }', def: '—', desc: '一筆換件紀錄' },
  { name: 'matchPartPattern / replacementsOf / currentPart / partUsed / checkOldPart / checkNewPart', type: 'function', def: '—', desc: '序號規則比對；某台的換件紀錄；位置上目前的零件；序號是否用過；舊零件是否和紀錄一致；新零件檢查（same / pattern / used）' },
]
// ---- ChptReelSplice ----
const reelSpliceSample = `<ChptReelSplice
  v-model="splices"
  :points="machine.slots"
  :parse="parseVendorLabel"
  :operator="operator.id"
  @splice="(record) => api.saveSplice(record)"
  @reject="(kind, code, point) => andon.warn(\`\${point?.id ?? ''} 接料錯誤：\${kind}\`)"
/>

// 供應商標籤是 GS1 時，可以搭配 parseGs1
function parseVendorLabel(code) {
  const gs1 = parseGs1(code)
  if (!gs1.ok || !gs1.serial || !gs1.gtin) return null
  return {
    reel: gs1.serial,
    part: gs1.gtin,
    lot: gs1.lot,
    qty: gs1.quantity,
    expiresAt: gs1.expiry ? new Date(\`\${gs1.expiry}T23:59:59\`).getTime() : undefined,
  }
}`
const reelSpliceProps = [
  { name: 'v-model', type: 'SpliceRecord[]', def: '—', desc: '接料紀錄（必填）' },
  { name: 'points', type: 'FeedPoint[]', def: '—', desc: '上料點（必填）' },
  { name: 'parse', type: '(code) => ReelLabel | null', def: 'parseReelLabel', desc: '料捲標籤解析；回傳 null 為讀不到' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'operator', type: 'string', def: "''", desc: '作業員（記在紀錄的 by）' },
  { name: 'showLog', type: 'boolean', def: 'true', desc: '顯示接料紀錄' },
  { name: 'logLimit', type: 'number', def: '10', desc: '紀錄最多顯示幾筆' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const reelSpliceEvents = [
  { name: 'splice', type: '(record, point)', def: '—', desc: '接料完成' },
  { name: 'reject', type: "('unreadable' | 'part' | 'same' | 'used' | 'expired' | 'point', code, point | null)", def: '—', desc: '被擋下：讀不到標籤、料號不符、就是目前的料捲、用過、過期、找不到（或有多個）上料點' },
  { name: 'select', type: '(point | null)', def: '—', desc: '選取或取消上料點' },
  { name: 'scan() / select() / clear() / selected', type: 'scan(code) / select(pointId) / value', def: '—', desc: '用程式掃描、選上料點、取消選取；目前選取的上料點' },
]
const reelSpliceHelpers = [
  { name: 'FeedPoint', type: '{ id, label?, part, reel? }', def: '—', desc: '上料點與它要用的料號；reel 為目前裝著的料捲' },
  { name: 'SpliceRecord', type: '{ id, point, fromReel, toReel, part, lot?, at, by? }', def: '—', desc: '一筆接料紀錄' },
  { name: 'parseReelLabel / currentReel / reelUsed / checkSplice / splicesOf', type: 'function', def: '—', desc: '解析預設標籤；上料點目前的料捲；料捲是否用過；接料檢查；某上料點的紀錄（新到舊）' },
]
// ---- ChptCarrierBind ----
const carrierBindSample = `<!-- 上板站：綁定 -->
<ChptCarrierBind
  v-model="bindings"
  carrier-pattern="FX-*"
  :capacity="4"
  :operator="operator.id"
  @bind="(b) => api.bind(b)"
  @full="(carrier) => conveyor.release(carrier)"
/>

<!-- 下板站：解綁 -->
<ChptCarrierBind v-model="bindings" mode="unbind" carrier-pattern="FX-*" @unbind="(removed) => api.unbind(removed)" />

// 綁定紀錄由後端同步，兩個站看到的載具內容一致
const bindings = ref(await api.activeBindings(line.id))`
const carrierBindProps = [
  { name: 'v-model', type: 'CarrierBinding[]', def: '—', desc: '綁定紀錄（必填）；解綁的紀錄加上 unboundAt' },
  { name: 'mode', type: "'bind' | 'unbind'", def: "'bind'", desc: '綁定或解綁；切換時結束目前的載具' },
  { name: 'carriers', type: 'Carrier[]', def: '[]', desc: '已知的載具（可以各自設定 capacity）' },
  { name: 'carrierPattern', type: 'string', def: "''", desc: '載具條碼規則，* 為萬用字元' },
  { name: 'capacity', type: 'number', def: '0', desc: '預設容量；0 不限' },
  { name: 'allowMove', type: 'boolean', def: 'false', desc: '序號已綁在別的載具時直接移過來' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'operator', type: 'string', def: "''", desc: '作業員（記在紀錄的 by）' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const carrierBindEvents = [
  { name: 'carrier', type: '(carrierId)', def: '—', desc: '開始處理一個載具' },
  { name: 'bind', type: '(binding, carrierId)', def: '—', desc: '綁上一件' },
  { name: 'unbind', type: '(removed[], carrierId | null)', def: '—', desc: '解綁（整個載具或一件）' },
  { name: 'full', type: '(carrierId)', def: '—', desc: '載具裝滿' },
  { name: 'reject', type: "('full' | 'duplicate' | 'elsewhere', serial, carrierId)", def: '—', desc: '被擋下：已滿、已在這個載具、已綁在別的載具' },
  { name: 'scan() / close() / unbindSerial() / unbindCarrier() / current / contents / summary', type: 'scan(code) / unbindSerial(serial) / unbindCarrier(carrierId) / value', def: '—', desc: '用程式掃描、結束目前載具、解綁一件或整個載具；目前載具與內容；統計' },
]
const carrierBindHelpers = [
  { name: 'Carrier', type: '{ id, label?, capacity? }', def: '—', desc: '載具' },
  { name: 'CarrierBinding', type: '{ id, carrier, serial, at, unboundAt?, by? }', def: '—', desc: '一筆綁定' },
  { name: 'carrierContents / carrierOfSerial / checkBind / unbindWhere / summarizeCarriers', type: 'function', def: '—', desc: '載具上的序號；序號綁在哪個載具；綁定檢查（full / duplicate / elsewhere）；解綁；{ carriers, serials }' },
]
// ---- ChptMaterialReturn ----
const materialReturnSample = `<ChptMaterialReturn
  v-model="returns"
  :lookup="(code) => api.issuedMaterial(order.id, code)"
  :reasons="[
    { id: 'excess', label: '剩料' },
    { id: 'defective', label: '不良', quarantine: true, needsNote: true },
    { id: 'expired', label: '過期', quarantine: true },
  ]"
  :operator="operator.id"
  @return="(record) => { api.saveReturn(record); printer.print(returnLabel(record)) }"
/>

const returns = ref(await api.returnsToday(line.id))`
const materialReturnProps = [
  { name: 'v-model', type: 'MaterialReturn[]', def: '—', desc: '退料紀錄（必填）' },
  { name: 'lookup', type: '(code) => MaterialItem | null | Promise', def: '—', desc: '依條碼查發料資料；回傳 null 為查無。沒給時解析標籤 料捲|料號|批號|數量' },
  { name: 'reasons', type: 'ReturnReason[]', def: '剩料 / 不良 / 錯料 / 工單結案', desc: '退料原因' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'operator', type: 'string', def: "''", desc: '作業員（記在紀錄的 by）' },
  { name: 'showList', type: 'boolean', def: 'true', desc: '顯示今天的退料清單' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const materialReturnEvents = [
  { name: 'return', type: '(record, item)', def: '—', desc: '退料完成' },
  { name: 'reject', type: "('unknown' | 'returned', code)", def: '—', desc: '查無此料，或這捲料已經退過' },
  { name: 'scan() / submit() / cancel() / item / phase', type: 'scan(code) / submit({ qty?, reason?, note? }) / value', def: '—', desc: '用程式掃描、確認退料（可直接帶入數量與原因）、取消；目前的料與步驟' },
]
const materialReturnHelpers = [
  { name: 'MaterialItem', type: '{ id, part, name?, lot?, issuedQty, unit? }', def: '—', desc: '發出去的料' },
  { name: 'ReturnReason', type: '{ id, label, quarantine?, needsNote? }', def: '—', desc: '退料原因；quarantine 退到隔離區' },
  { name: 'MaterialReturn', type: "{ id, item, part, lot?, issuedQty, returnQty, usedQty, unit?, reason, destination: 'stock' | 'quarantine', note?, at, by? }", def: '—', desc: '一筆退料' },
  { name: 'checkReturnQty / findMaterialReturn / summarizeMaterialReturns', type: 'function', def: '—', desc: '數量檢查（invalid / zero / over）；這捲料的退料紀錄；{ count, stock, quarantine }' },
]
// ---- ChptProgramCheck ----
const programCheckSample = `<ChptProgramCheck
  v-model="checks"
  :requirements="order.programs"
  :operator="operator.id"
  @check="(record) => api.saveProgramCheck(record)"
  @fail="(record) => andon.warn(\`\${record.machine} 程式不符\`)"
  @ready="canStart = true"
/>

// order.programs：[{ machine: 'PRN-01', label: '印刷機', program: 'MB-2412-PRN', rev: 'C' }, …]`
const programCheckProps = [
  { name: 'v-model', type: 'ProgramCheckRecord[]', def: '—', desc: '確認紀錄（必填）' },
  { name: 'requirements', type: 'ProgramRequirement[]', def: '—', desc: '每台機台要求的程式與版本（必填）' },
  { name: 'parse', type: '(code) => LoadedProgram | null', def: 'parseProgramCode', desc: '程式條碼解析；回傳 null 為讀不到' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'operator', type: 'string', def: "''", desc: '作業員（記在紀錄的 by）' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const programCheckEvents = [
  { name: 'check', type: '(record, requirement)', def: '—', desc: '確認一台（通過或不符）' },
  { name: 'fail', type: '(record, requirement)', def: '—', desc: '程式或版本不符（record.mismatch 為 program 或 rev）' },
  { name: 'ready', type: '()', def: '—', desc: '全部機台都通過' },
  { name: 'unknown', type: '(code)', def: '—', desc: '讀不到程式條碼' },
  { name: 'scan() / select() / clear() / selected / ready', type: 'scan(code) / select(machine) / value', def: '—', desc: '用程式掃描、選機台、取消選取；目前選取的機台；是否全部通過' },
]
const programCheckHelpers = [
  { name: 'ProgramRequirement', type: '{ machine, label?, program, rev? }', def: '—', desc: '機台要求的程式' },
  { name: 'ProgramCheckRecord', type: "{ id, machine, program, rev?, loadedProgram, loadedRev?, result: 'pass' | 'fail', mismatch?, at, by? }", def: '—', desc: '一筆確認紀錄' },
  { name: 'parseProgramCode / compareProgram / programStatus / lastProgramCheck / allProgramsPass', type: 'function', def: '—', desc: "解析預設條碼；比對（program / rev / null）；'unchecked' | 'pass' | 'fail' | 'stale'；最近一次確認；是否全部通過" },
]
// ---- ChptShipmentCheck ----
const shipmentCheckSample = `<ChptShipmentCheck
  v-model="scans"
  :lines="deliveryNote.lines"
  :title="deliveryNote.id"
  :parse="parseSsccLabel"
  :operator="operator.id"
  @scan="(s) => api.saveShipmentScan(deliveryNote.id, s)"
  @complete="canShip = true"
/>

// GS1 物流標籤：SSCC 當箱號、GTIN 當料號、AI 37 當數量
function parseSsccLabel(code) {
  const gs1 = parseGs1(code)
  if (!gs1.ok || !gs1.sscc || !gs1.gtin || !gs1.quantity) return null
  return { carton: gs1.sscc, part: gs1.gtin, qty: gs1.quantity }
}`
const shipmentCheckProps = [
  { name: 'v-model', type: 'ShipmentScan[]', def: '—', desc: '已點交的箱（必填）' },
  { name: 'lines', type: 'ShipmentLine[]', def: '—', desc: '出貨單明細（必填）' },
  { name: 'parse', type: '(code) => CartonLabel | null', def: 'parseCartonLabel', desc: '箱標籤解析；回傳 null 為讀不到' },
  { name: 'allowOver', type: 'boolean', def: 'false', desc: '允許超過出貨數量' },
  { name: 'title', type: 'string', def: "''", desc: '標題，例如出貨單號' },
  { name: 'operator', type: 'string', def: "''", desc: '作業員（記在紀錄的 by）' },
  { name: 'showCartons', type: 'boolean', def: 'true', desc: '顯示已點交的箱' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const shipmentCheckEvents = [
  { name: 'scan', type: '(scan, line)', def: '—', desc: '點交一箱' },
  { name: 'reject', type: "('unreadable' | 'part' | 'duplicate' | 'over', code)", def: '—', desc: '被擋下：讀不到、料號不在單上、箱號重複、超量' },
  { name: 'remove', type: '(scan)', def: '—', desc: '移除一箱' },
  { name: 'complete', type: '()', def: '—', desc: '全部剛好到齊' },
  { name: 'scan() / remove() / progress / summary', type: 'scan(code) / remove(id) / value', def: '—', desc: '用程式掃描、移除一箱；每一項的進度；統計' },
]
const shipmentCheckHelpers = [
  { name: 'ShipmentLine', type: '{ part, name?, qty, unit? }', def: '—', desc: '出貨單的一項' },
  { name: 'ShipmentScan', type: '{ id, carton, part, qty, at, by? }', def: '—', desc: '點交的一箱' },
  { name: 'parseCartonLabel / shipmentProgress / summarizeShipment / checkCarton', type: 'function', def: '—', desc: "解析預設箱標籤；每一項 { scanned, cartons, status }；{ lines, doneLines, required, scanned, complete }；掃描前檢查" },
]
// ---- ChptRouteInterlock ----
const routeInterlockSample = `<ChptRouteInterlock
  v-model="passes"
  :route="order.route"
  :station="station.id"
  :since="shift.start"
  :operator="operator.id"
  @check="(serial) => loadHistory(serial)"
  @record="(p) => api.savePass(p)"
/>

// 掃到序號時，把這個序號的過站歷史合併進 passes
// （元件依 passes 檢查；後端存檔時也要用 checkRoute 再檢查一次）
import { checkRoute } from '@/components/library'
const result = checkRoute(route, history, serial, 'ICT')
if (!result.ok) throw new Error(result.kind)`
const routeInterlockProps = [
  { name: 'v-model', type: 'RoutePass[]', def: '—', desc: '過站紀錄（必填，要包含掃描序號的歷史）' },
  { name: 'route', type: 'RouteStation[]', def: '—', desc: '途程，工站依序（必填）' },
  { name: 'station', type: 'string', def: '—', desc: '目前這一站的 id（必填）' },
  { name: 'resultMode', type: "'ask' | 'pass'", def: "'ask'", desc: '通過後選良品 / 不良，或直接記良品' },
  { name: 'allowRepeat', type: 'boolean', def: 'false', desc: '允許同一站重複過站' },
  { name: 'since', type: 'number | null', def: 'null', desc: '統計起點（epoch ms）' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄的人' },
  { name: 'showRecent', type: 'boolean', def: 'true', desc: '顯示本站最近紀錄' },
  { name: 'recentMax', type: 'number', def: '6', desc: '最近紀錄最多幾筆' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const routeInterlockEvents = [
  { name: 'check', type: '(serial, check: RouteCheck)', def: '—', desc: '掃描後的檢查結果' },
  { name: 'block', type: "('station' | 'skipped' | 'failed' | 'repeat', serial, check)", def: '—', desc: '被擋下：不在途程、跳站、前面不良、重複過站' },
  { name: 'record', type: '(pass: RoutePass)', def: '—', desc: '記錄本站結果' },
  { name: 'scan() / record() / cancel()', type: "scan(serial) / record('pass' | 'fail') / cancel()", def: '—', desc: '用程式掃描、判定、取消' },
  { name: 'serial / check / phase', type: "string / RouteCheck | null / 'idle' | 'result' | 'blocked' | 'recorded'", def: '—', desc: '目前的序號、檢查結果與階段' },
]
const routeInterlockHelpers = [
  { name: 'RouteStation', type: '{ id, name?, optional? }', def: '—', desc: '途程的一站；optional 為選配站' },
  { name: 'RoutePass', type: "{ id, serial, station, result: 'pass' | 'fail', at, by? }", def: '—', desc: '一筆過站紀錄' },
  { name: 'checkRoute', type: '(route, passes, serial, station, allowRepeat?) => RouteCheck', def: '—', desc: '{ ok, kind?, missing?, last? }' },
  { name: 'routeProgress / nextStation / serialHistory / lastAtStation / summarizeStation', type: 'function', def: '—', desc: '每站狀態；下一個該過的站；序號歷史；某站最後一筆；本站良品、不良與一次良率' },
]
// ---- ChptKitCheck ----
const kitCheckSample = `<ChptKitCheck
  v-model="kitted"
  :items="model.accessories"
  require-serial
  :serial-pattern="model.serialPattern"
  :target="order.qty"
  :title="model.name"
  :operator="operator.id"
  @complete="(unit) => api.saveKit(order.id, unit)"
/>

// 配件清單（依機種）
const accessories = [
  { code: 'MAN-NB14', name: '說明書' },
  { code: 'CBL-USBC-1M', name: 'USB-C 線', qty: 2 },
  { code: 'ADP-65W', name: '65W 變壓器', pattern: 'ADP65-*' }, // 有序號的配件
]`
const kitCheckProps = [
  { name: 'v-model', type: 'KitUnit[]', def: '—', desc: '已齊套的台（必填）' },
  { name: 'items', type: 'KitItem[]', def: '—', desc: '這個機種的配件清單（必填；變更時目前這台重來）' },
  { name: 'requireSerial', type: 'boolean', def: 'false', desc: '每台先掃主機序號' },
  { name: 'serialPattern', type: 'string', def: '—', desc: '主機序號規則（* 為萬用字元）' },
  { name: 'target', type: 'number | null', def: 'null', desc: '目標台數（顯示用）' },
  { name: 'title', type: 'string', def: "''", desc: '標題，例如機種' },
  { name: 'since', type: 'number | null', def: 'null', desc: '統計起點（epoch ms）' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄的人' },
  { name: 'showRecent', type: 'boolean', def: 'true', desc: '顯示最近齊套的台' },
  { name: 'recentMax', type: 'number', def: '5', desc: '最近齊套最多幾筆' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const kitCheckEvents = [
  { name: 'item', type: '(scan: KitScan, item: KitItem)', def: '—', desc: '掃到一個配件' },
  { name: 'reject', type: "('serial' | 'unknown' | 'over' | 'duplicate', code)", def: '—', desc: '被擋下：主機序號不符或已齊套、清單外、超量、序號重複' },
  { name: 'complete', type: '(unit: KitUnit)', def: '—', desc: '一台齊套' },
  { name: 'scan() / reset()', type: 'scan(code) / reset()', def: '—', desc: '用程式掃描；放棄目前這台重來' },
  { name: 'serial / scans / progress / phase', type: "string / KitScan[] / KitItemProgress[] / 'serial' | 'items'", def: '—', desc: '目前這台的主機序號、已掃配件、每項進度與階段' },
]
const kitCheckHelpers = [
  { name: 'KitItem', type: '{ code, name?, qty?, pattern? }', def: '—', desc: '一項配件；qty 預設 1；pattern 比對有序號的條碼' },
  { name: 'KitUnit', type: '{ id, serial, scans: { code, item, at }[], at, by? }', def: '—', desc: '齊套的一台' },
  { name: 'matchKitItem / kitProgress / kitComplete / checkKitScan / summarizeKits', type: 'function', def: '—', desc: '條碼對應的配件；每項 { need, got, done }；是否齊套；掃描前檢查；台數與配件總數' },
]
// ---- ChptLotMerge ----
const lotMergeSample = `<ChptLotMerge
  v-model="sources"
  :lookup="(code) => api.getLot(code)"
  :max-span-days="14"
  :max-qty="reel.capacity"
  :merge-id="() => api.nextLotId()"
  unit="pcs"
  @merge="(result) => api.mergeLots(result)"
/>

// result = { lot, part, qty, date, expiry, sources: [{ lot, qty }] }
// 後端也用 checkMergeLot 逐批檢查一次`
const lotMergeProps = [
  { name: 'v-model', type: 'MergeLot[]', def: '—', desc: '要合併的批（必填）' },
  { name: 'lookup', type: '(code) => MergeLot | null | Promise<MergeLot | null>', def: '—', desc: '查批號資料（必填）；找不到回傳 null' },
  { name: 'part', type: 'string', def: '—', desc: '指定料號；沒給時以第一批為準' },
  { name: 'maxSpanDays', type: 'number | null', def: 'null', desc: '日期最多相差幾天' },
  { name: 'maxQty', type: 'number | null', def: 'null', desc: '合併後總量上限' },
  { name: 'maxLots', type: 'number | null', def: 'null', desc: '最多幾批' },
  { name: 'minLots', type: 'number', def: '2', desc: '至少幾批才能合併' },
  { name: 'mergeId', type: '(lots) => string', def: "第一批 + '-M'", desc: '新批號' },
  { name: 'unit', type: 'string', def: "''", desc: '數量單位' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const lotMergeEvents = [
  { name: 'add / remove', type: '(lot: MergeLot)', def: '—', desc: '加入、移除一批' },
  { name: 'reject', type: "('notFound' | 'duplicate' | 'held' | 'part' | 'span' | 'qty' | 'count', code)", def: '—', desc: '被擋下' },
  { name: 'merge', type: '(result: MergedLot)', def: '—', desc: '確認合併' },
  { name: 'scan() / remove() / clear() / merge() / merged', type: 'scan(code): Promise / remove(lot) / clear() / merge() / MergedLot', def: '—', desc: '用程式掃描、移除、清空、合併；合併預覽' },
]
const lotMergeHelpers = [
  { name: 'MergeLot', type: '{ lot, part, qty, date?, expiry?, held? }', def: '—', desc: '一批（日期為 YYYY-MM-DD）' },
  { name: 'MergedLot', type: '{ lot, part, qty, date?, expiry?, sources: { lot, qty }[] }', def: '—', desc: '合併結果' },
  { name: 'checkMergeLot / mergeLots / dateSpanDays / totalQty', type: 'function', def: '—', desc: '加入前檢查；合併；日期差距；總量' },
]
// ---- ChptPalletBuild ----
const palletBuildSample = `<ChptPalletBuild
  v-model="cartons"
  :lookup="(code) => api.getCarton(code)"
  :per-layer="8"
  :layers="5"
  :max-weight="1000"
  :tare="25"
  :pallet-id="palletId"
  @close="({ cartons }) => api.closePallet(palletId, cartons)"
/>`
const palletBuildProps = [
  { name: 'v-model', type: 'PalletCarton[]', def: '—', desc: '目前板上的箱子（必填，依放上去的順序）' },
  { name: 'lookup', type: '(code) => PalletCarton | null | Promise<PalletCarton | null>', def: '—', desc: '查箱子資料（必填）；找不到回傳 null' },
  { name: 'perLayer', type: 'number', def: '—', desc: '每層幾箱（必填）' },
  { name: 'layers', type: 'number', def: '—', desc: '疊幾層（必填）' },
  { name: 'sameOrder', type: 'boolean', def: 'true', desc: '同一板要同訂單' },
  { name: 'sameDest', type: 'boolean', def: 'true', desc: '同一板要同目的地' },
  { name: 'mixedParts', type: 'boolean', def: 'true', desc: '可以混料號' },
  { name: 'maxWeight', type: 'number | null', def: 'null', desc: '總重上限（kg，含棧板重）' },
  { name: 'tare', type: 'number', def: '0', desc: '棧板本身重量（kg）' },
  { name: 'allowPartial', type: 'boolean', def: 'true', desc: '未滿板也可以封板' },
  { name: 'palletId', type: 'string', def: "''", desc: '棧板號' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const palletBuildEvents = [
  { name: 'add / remove', type: '(carton: PalletCarton)', def: '—', desc: '放上、拿下一箱' },
  { name: 'layer', type: '(layer: number)', def: '—', desc: '一層放滿' },
  { name: 'reject', type: "('notFound' | 'duplicate' | 'full' | 'order' | 'dest' | 'part' | 'weight', code)", def: '—', desc: '被擋下' },
  { name: 'close', type: '({ palletId, cartons, summary })', def: '—', desc: '封板' },
  { name: 'scan() / remove() / close() / summary', type: 'scan(code): Promise / remove(carton) / close() / PalletSummary', def: '—', desc: '用程式掃描、拿下、封板；目前統計' },
]
const palletBuildHelpers = [
  { name: 'PalletCarton', type: '{ carton, order?, dest?, part?, qty?, weight? }', def: '—', desc: '一箱' },
  { name: 'PalletSummary', type: '{ count, capacity, layer, inLayer, full, weight, qty, parts }', def: '—', desc: '統計' },
  { name: 'checkPalletCarton / palletSummary / palletLayers / palletWeight / palletCapacity', type: 'function', def: '—', desc: '放上前檢查；統計；分層；總重；容量' },
]
// ---- ChptConsumableIssue ----
const consumableIssueSample = `<ChptBadgeLogin @login="(op) => (person = op.name)" @logout="person = ''" />
<ChptConsumableIssue
  v-model="records"
  :items="consumables"
  :person="person"
  :period-start="shift.startAt"
  @issue="(record) => api.issueConsumable(record)"
  @undo="(record) => api.cancelIssue(record.id)"
/>

// consumables = [{ code: 'GLV-M', name: '手套 M', unit: '雙', quota: 2 }, { code: 'BLADE', name: '刀片', quota: 1, exchange: true }]`
const consumableIssueProps = [
  { name: 'v-model', type: 'IssueRecord[]', def: '—', desc: '領用紀錄（必填）' },
  { name: 'items', type: 'Consumable[]', def: '—', desc: '可領用的耗材（必填）' },
  { name: 'person', type: 'string', def: "''", desc: '領用人；空字串時不能領' },
  { name: 'periodStart', type: 'number | null', def: 'null', desc: '配額期間的開始（epoch 毫秒）；null 為當天 0 點' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'recentMax', type: 'number', def: '5', desc: '最近領用顯示幾筆' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const consumableIssueEvents = [
  { name: 'issue', type: '(record: IssueRecord, item: Consumable)', def: '—', desc: '領用一件' },
  { name: 'undo', type: '(record: IssueRecord)', def: '—', desc: '撤銷最後一筆' },
  { name: 'reject', type: "('unknown' | 'person' | 'quota', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / issue() / confirmReturn() / cancel() / undo()', type: 'scan(code) / issue(code) / confirmReturn() / cancel() / undo()', def: '—', desc: '用程式掃描、領用、確認繳回、取消、撤銷' },
]
const consumableIssueHelpers = [
  { name: 'Consumable', type: '{ code, name, unit?, quota?, exchange? }', def: '—', desc: '一種耗材' },
  { name: 'IssueRecord', type: '{ id, code, person, qty, at, returnedOld? }', def: '—', desc: '一筆領用' },
  { name: 'checkIssue / quotaLeft / issuedQty / summarizeIssues / findConsumable', type: 'function', def: '—', desc: '領用前檢查；剩餘配額；已領數量；期間統計；找耗材' },
]
// ---- ChptRmaReceive ----
const rmaReceiveSample = `<ChptRmaReceive
  v-model="receipts"
  :order="rma"
  :symptoms="symptomCodes"
  :operator="user.name"
  @receive="(r) => api.receiveRma(rma.rma, r)"
  @complete="() => api.closeRmaReceiving(rma.rma)"
/>

// rma = { rma: 'RMA-2612-0042', warrantyDays: 365, lines: [{ serial: 'PS65-24A0918', part: 'PSU-650W', shippedAt: '2026-04-02' }, { part: 'FAN-80MM', qty: 2 }] }`
const rmaReceiveProps = [
  { name: 'v-model', type: 'RmaReceipt[]', def: '—', desc: '收貨紀錄（必填）' },
  { name: 'order', type: 'RmaOrder', def: '—', desc: 'RMA 單（必填）' },
  { name: 'symptoms', type: 'ReasonCode[]', def: '[]', desc: '故障現象；空陣列時不詢問' },
  { name: 'symptomStorageKey', type: 'string | false', def: "'chpt-rma-symptom'", desc: '故障現象常用清單的 localStorage key；false 不記' },
  { name: 'warrantyDays', type: 'number', def: '365', desc: '保固天數（RMA 單沒有給時）' },
  { name: 'today', type: 'string', def: "''", desc: '今天（YYYY-MM-DD）；沒給用裝置日期' },
  { name: 'operator', type: 'string', def: "''", desc: '收貨人' },
  { name: 'allowUnexpected', type: 'boolean', def: 'true', desc: 'RMA 單上沒有的品項可以確認後收下' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const rmaReceiveEvents = [
  { name: 'receive', type: '(receipt: RmaReceipt)', def: '—', desc: '收下一件' },
  { name: 'reject', type: "('duplicate' | 'over' | 'notOnRma', code)", def: '—', desc: '被擋下' },
  { name: 'complete', type: '(receipts: RmaReceipt[])', def: '—', desc: 'RMA 單上的品項全部收齊' },
  { name: 'scan() / chooseSymptom() / acceptUnexpected() / cancel() / progress', type: 'scan(code) / chooseSymptom(code) / acceptUnexpected() / cancel() / RmaProgress', def: '—', desc: '用程式掃描、選現象、收下非預期品、取消；收貨進度' },
]
const rmaReceiveHelpers = [
  { name: 'RmaOrder', type: '{ rma, customer?, warrantyDays?, lines: { serial?, part, qty?, shippedAt? }[] }', def: '—', desc: 'RMA 單' },
  { name: 'RmaReceipt', type: "{ id, code, serial?, part, at, symptom?, warranty: 'in' | 'out' | 'unknown', unexpected?, by? }", def: '—', desc: '一筆收貨' },
  { name: 'checkRmaReceive / matchRmaLine / rmaProgress / warrantyStatus', type: 'function', def: '—', desc: '收貨前檢查；比對 RMA 行；進度；保固狀態' },
]
// ---- ChptContainerLedger ----
const containerLedgerSample = `<ChptContainerLedger
  v-model="moves"
  v-model:partner="partnerId"
  :types="[{ code: 'TOTE-B60', name: '藍色周轉箱' }, { code: 'PLT-1210', name: '塑膠棧板' }]"
  :partners="customers"
  :operator="user.name"
  @post="(list) => api.saveContainerMoves(list)"
/>`
const containerLedgerProps = [
  { name: 'v-model', type: 'ContainerMove[]', def: '—', desc: '收發紀錄（必填）' },
  { name: 'types', type: 'ContainerType[]', def: '—', desc: '容器種類（必填）：{ code, name }' },
  { name: 'partners', type: 'ContainerPartner[]', def: '—', desc: '往來對象（必填）：{ id, name }' },
  { name: 'v-model:partner', type: 'string', def: "''", desc: '目前的往來對象 id' },
  { name: 'allowOverReturn', type: 'boolean', def: 'false', desc: '收回可以超過對方手上的結餘' },
  { name: 'operator', type: 'string', def: "''", desc: '經手人' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const containerLedgerEvents = [
  { name: 'post', type: '(moves: ContainerMove[])', def: '—', desc: '確認發出或收回（一種容器一筆）' },
  { name: 'reject', type: "('unknown' | 'partner' | 'over', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / add() / post() / clear() / kind', type: "scan(code) / add(code, n) / post() / clear() / 'out' | 'in'", def: '—', desc: '用程式掃描、加減數量、確認、清除；目前是發出或收回' },
]
const containerLedgerHelpers = [
  { name: 'ContainerMove', type: "{ id, type, partner, kind: 'out' | 'in', qty, at, doc?, by? }", def: '—', desc: '一筆收發' },
  { name: 'containerBalances / partnerBalance / totalOutstanding / checkContainerReturn / findContainerType', type: 'function', def: '—', desc: '各對象結餘；單一結餘；各容器在外總數；收回檢查；找容器' },
]
// ---- ChptSignInSheet ----
const signInSheetSample = `<ChptSignInSheet
  v-model="records"
  :roster="course.trainees"
  :start-at="course.startAt"
  :grace-minutes="5"
  :resolve-name="(id) => employees[id]?.name"
  :title="course.name"
  @sign-in="(r) => api.signIn(course.id, r)"
  @remove="(r) => api.cancelSignIn(course.id, r.id)"
/>`
const signInSheetProps = [
  { name: 'v-model', type: 'SignInRecord[]', def: '—', desc: '簽到紀錄（必填）' },
  { name: 'roster', type: 'Attendee[]', def: '—', desc: '應到名單（必填）：{ id, name, dept? }' },
  { name: 'startAt', type: 'number', def: '—', desc: '開始時間（epoch 毫秒，必填）' },
  { name: 'graceMinutes', type: 'number', def: '5', desc: '寬限分鐘，超過算遲到' },
  { name: 'allowWalkIn', type: 'boolean', def: 'true', desc: '名單外的人也可以簽到' },
  { name: 'resolveName', type: '(id) => string | null | undefined', def: '—', desc: '名單外的人的姓名；沒給時顯示工號' },
  { name: 'allowManualSign', type: 'boolean', def: 'true', desc: '可以點未到的人代簽' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽刷卡（掃描槍或讀卡機）' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示工號輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const signInSheetEvents = [
  { name: 'sign-in', type: '(record: SignInRecord)', def: '—', desc: '簽到一人' },
  { name: 'remove', type: '(record: SignInRecord)', def: '—', desc: '取消一人的簽到' },
  { name: 'reject', type: "('duplicate' | 'notOnRoster', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / signIn() / remove() / status', type: 'scan(code) / signIn(id, manual?) / remove(id) / SignInStatus', def: '—', desc: '用程式簽到、代簽、取消；出席統計' },
]
const signInSheetHelpers = [
  { name: 'SignInRecord', type: '{ id, name, at, late?, walkIn?, manual? }', def: '—', desc: '一筆簽到' },
  { name: 'SignInStatus', type: '{ present, late, walkIns, absent, expected, rate }', def: '—', desc: '出席統計' },
  { name: 'signInStatus / checkSignIn / isLate / findAttendee', type: 'function', def: '—', desc: '出席統計；簽到前檢查；是否遲到；找人' },
]
// ---- ChptAsnReceive ----
const asnReceiveSample = `<ChptAsnReceive
  v-model="receipts"
  :asn="asn"
  :tolerance="{ over: 5, under: 2 }"
  :parse="parseSupplierLabel"
  :operator="user.id"
  @receive="(r) => api.receiveBox(asn.asn, r)"
  @undo="(r) => api.cancelBox(asn.asn, r.id)"
  @finish="({ discrepancies }) => api.closeAsn(asn.asn, discrepancies)"
/>`
const asnReceiveProps = [
  { name: 'v-model', type: 'AsnReceipt[]', def: '—', desc: '收貨紀錄（必填），每一箱一筆' },
  { name: 'asn', type: 'Asn', def: '—', desc: '出貨通知（必填）：{ asn, supplier?, po?, lines: [{ part, qty, name?, unit? }] }' },
  { name: 'tolerance', type: '{ over?, under? }', def: '{}', desc: '可多收 / 短收的百分比' },
  { name: 'parse', type: '(code) => { part, qty?, lot? } | null', def: 'parseAsnLabel', desc: '標籤解析；有 qty 時直接收，否則輸入數量' },
  { name: 'operator', type: 'string', def: "''", desc: '收貨人，記在每一箱上' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const asnReceiveEvents = [
  { name: 'receive', type: '(receipt: AsnReceipt)', def: '—', desc: '收下一箱' },
  { name: 'undo', type: '(receipt: AsnReceipt)', def: '—', desc: '撤銷最後一箱' },
  { name: 'reject', type: "('notOnAsn' | 'overLimit', code)", def: '—', desc: '被擋下' },
  { name: 'complete', type: '(receipts: AsnReceipt[])', def: '—', desc: '全部行都在容許範圍內' },
  { name: 'finish', type: '({ receipts, discrepancies })', def: '—', desc: '按完成收貨，附差異清單' },
  { name: 'scan() / confirmQty() / cancel() / undo() / finish() / statuses', type: 'function / AsnLineStatus[]', def: '—', desc: '用程式掃描、確認數量、取消、撤銷、完成；每一行的狀態' },
]
const asnReceiveHelpers = [
  { name: 'AsnReceipt', type: '{ id, part, qty, damaged?, lot?, at, by? }', def: '—', desc: '一箱的收貨紀錄' },
  { name: 'AsnLineStatus', type: "{ line, received, damaged, diff, state: 'pending' | 'short' | 'ok' | 'over', room }", def: '—', desc: '一行的收貨狀態；room 是還能收多少' },
  { name: 'asnLineStatus / checkAsnReceive / asnComplete / asnDiscrepancies', type: 'function', def: '—', desc: '每行狀態；收貨前檢查；是否收齊；差異清單' },
  { name: 'findAsnLine / parseAsnLabel', type: 'function', def: '—', desc: '依料號找行；預設的標籤解析' },
]
// ---- ChptWasteLog ----
const wasteLogSample = `<ChptWasteLog
  v-model="entries"
  v-model:source="dept"
  :categories="wasteCategories"
  :reading="scale.weight"
  :sources="departments"
  :operator="user.id"
  @add="(e) => api.logWaste(e)"
  @remove="(e) => api.deleteWaste(e.id)"
  @over-limit="(t) => notify(\`\${t.category.name} 本月已超過上限\`)"
/>`
const wasteLogProps = [
  { name: 'v-model', type: 'WasteEntry[]', def: '—', desc: '登錄紀錄（必填）' },
  { name: 'categories', type: 'WasteCategory[]', def: '—', desc: '分類（必填）：{ code, name, hazardous?, limit? }' },
  { name: 'unit', type: 'string', def: "'kg'", desc: '重量單位' },
  { name: 'reading', type: 'number | null', def: 'null', desc: '秤的即時讀值；有值時顯示帶入按鈕' },
  { name: 'sources', type: 'string[]', def: '[]', desc: '產出單位選項；空陣列時不顯示' },
  { name: 'v-model:source', type: 'string', def: "''", desc: '目前的產出單位，記在每一筆上' },
  { name: 'manifestPattern', type: 'RegExp', def: 'DEFAULT_MANIFEST_PATTERN', desc: '聯單編號格式；預設英數與連字號至少 6 碼' },
  { name: 'month', type: 'string', def: "''", desc: '統計的月份 YYYY-MM；空字串為本月' },
  { name: 'operator', type: 'string', def: "''", desc: '登錄人' },
  { name: 'recentCount', type: 'number', def: '5', desc: '最近登錄顯示幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const wasteLogEvents = [
  { name: 'add', type: '(entry: WasteEntry)', def: '—', desc: '登錄一筆' },
  { name: 'remove', type: '(entry: WasteEntry)', def: '—', desc: '刪除一筆' },
  { name: 'reject', type: "(kind: WasteRejectKind, detail)", def: '—', desc: "被擋下：'noCategory' | 'noWeight' | 'needManifest' | 'badManifest' | 'duplicateManifest'" },
  { name: 'over-limit', type: '(total: WasteTotal)', def: '—', desc: '這一筆讓該分類本月第一次超過上限' },
  { name: 'select() / scan() / submit() / cancel() / remove() / totals', type: 'function / WasteTotal[]', def: '—', desc: '用程式選分類、掃描、登錄、取消、刪除；每一類的統計' },
]
const wasteLogHelpers = [
  { name: 'WasteEntry', type: '{ id, category, weight, manifest?, source?, at, by? }', def: '—', desc: '一筆登錄' },
  { name: 'WasteTotal', type: '{ category, weight, count, ratio, over }', def: '—', desc: '一類的統計；沒有上限時 ratio 為 null' },
  { name: 'wasteTotals / wasteGrandTotal / wasteMonth', type: 'function', def: '—', desc: '依月份統計各類；合計；時間所在月份' },
  { name: 'checkWasteEntry / findWasteCategory', type: 'function', def: '—', desc: '登錄前檢查；依代碼找分類' },
]
// ---- ChptDockQueue ----
const dockQueueSample = `<ChptDockQueue
  v-model="visits"
  :docks="docks"
  :long-wait="30"
  @check-in="(v) => api.checkIn(v)"
  @call="(v, dock) => display.announce(v.plate, dock.name)"
  @arrive="(v) => api.update(v)"
  @release="(v) => api.update(v)"
  @cancel="(v) => api.update(v)"
/>`
const dockQueueProps = [
  { name: 'v-model', type: 'DockVisit[]', def: '—', desc: '車輛紀錄（必填）' },
  { name: 'docks', type: 'Dock[]', def: '—', desc: '月台（必填）：{ id, name, kinds?, closed? }' },
  { name: 'defaultKind', type: "'inbound' | 'outbound'", def: "'inbound'", desc: '報到時預設的車種（掃描報到也用這個）' },
  { name: 'longWait', type: 'number', def: '30', desc: '等候超過幾分鐘標為過久；0 不標' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const dockQueueEvents = [
  { name: 'check-in', type: '(visit: DockVisit)', def: '—', desc: '報到' },
  { name: 'call', type: '(visit: DockVisit, dock: Dock)', def: '—', desc: '叫號到月台' },
  { name: 'arrive', type: '(visit: DockVisit)', def: '—', desc: '車到位，開始裝卸' },
  { name: 'release', type: '(visit: DockVisit)', def: '—', desc: '作業完成離開' },
  { name: 'cancel', type: '(visit: DockVisit)', def: '—', desc: "取消排隊（status 為 'cancelled'），或叫號沒來退回隊伍（status 為 'called'）" },
  { name: 'reject', type: "('noPlate' | 'duplicate' | 'noTruck' | 'dockBusy', plate)", def: '—', desc: '被擋下' },
  { name: 'scan() / checkIn() / callNext() / arrive() / release() / requeue() / cancel() / stats', type: 'function / DockStats', def: '—', desc: '用程式操作；等候與作業統計' },
]
const dockQueueHelpers = [
  { name: 'DockVisit', type: "{ id, plate, kind, ref?, carrier?, status, dock?, arrivedAt, calledAt?, dockedAt?, doneAt? }", def: '—', desc: "一台車；status 為 'waiting' | 'called' | 'docked' | 'done' | 'cancelled'" },
  { name: 'DockStats', type: '{ waiting, atDock, done, avgWait, avgService, longestWait }', def: '—', desc: '分鐘；沒有資料時為 null' },
  { name: 'waitingQueue / nextForDock / dockSlots / dockStats', type: 'function', def: '—', desc: '等候隊伍；月台下一台；每個月台的車；統計' },
  { name: 'checkCheckIn / findActiveVisit / dockAccepts / activeVisits / normPlate', type: 'function', def: '—', desc: '報到前檢查；依車牌找廠內的車；月台可停車種；廠內的車；車牌正規化' },
]
// ---- ChptVisitorLog ----
const visitorLogSample = `<ChptVisitorLog
  v-model="visits"
  :briefing="safetyRules"
  :max-stay="240"
  @check-in="(v) => api.visitorIn(v)"
  @check-out="(v) => api.visitorOut(v.id, v.outAt)"
/>`
const visitorLogProps = [
  { name: 'v-model', type: 'VisitorVisit[]', def: '—', desc: '訪客紀錄（必填）' },
  { name: 'briefing', type: 'string[]', def: '[]', desc: '安全須知，每行一條' },
  { name: 'requireBriefing', type: 'boolean', def: 'true', desc: '入廠前必須勾選已閱讀安全須知' },
  { name: 'maxStay', type: 'number', def: '480', desc: '停留超過幾分鐘標為逾時；0 不標' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍（刷訪客證）' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const visitorLogEvents = [
  { name: 'check-in', type: '(visit: VisitorVisit)', def: '—', desc: '入廠登記' },
  { name: 'check-out', type: '(visit: VisitorVisit)', def: '—', desc: '離廠（outAt 已填）' },
  { name: 'reject', type: '(kind: VisitorRejectKind, detail)', def: '—', desc: "被擋下：'noName' | 'noHost' | 'noBadge' | 'badgeInUse' | 'notBriefed' | 'unknownBadge'" },
  { name: 'checkIn() / checkOut() / scan() / clear() / summary', type: 'function / VisitorSummary', def: '—', desc: '用程式登記、離廠、刷證、清除表單；在廠統計' },
]
const visitorLogHelpers = [
  { name: 'VisitorVisit', type: '{ id, name, company?, host, badge, purpose?, briefed, inAt, outAt? }', def: '—', desc: '一位訪客的來訪紀錄' },
  { name: 'VisitorSummary', type: '{ onSite, left, overstay }', def: '—', desc: '在廠、已離廠、逾時人數' },
  { name: 'checkVisitorIn / findVisitorByBadge / onSiteVisitors', type: 'function', def: '—', desc: '入廠前檢查；依證號找在廠訪客；在廠名單' },
  { name: 'stayMinutes / isOverstay / visitorSummary', type: 'function', def: '—', desc: '停留分鐘；是否逾時；統計' },
]
// ---- ChptMoldLife ----
const moldLifeSample = `<ChptMoldLife
  ref="moldLife"
  v-model="molds"
  v-model:mounted="machine.moldId"
  @shots="(m, n) => api.addShots(m.id, n)"
  @pm-due="(m) => machine.interlock('PM', m.id)"
  @end-of-life="(m) => machine.interlock('EOL', m.id)"
  @pm="(m) => api.pmDone(m.id, m.lastPmAt)"
/>

// 設備計數器每打一次
plc.on('cycle', () => moldLife.value?.count(1))`
const moldLifeProps = [
  { name: 'v-model', type: 'Mold[]', def: '—', desc: '模具清單與打數（必填）：{ id, name, cavities?, shots, sincePm, pmInterval, life, lastPmAt? }' },
  { name: 'v-model:mounted', type: 'string', def: "''", desc: '目前上機的模具代碼' },
  { name: 'warn', type: 'number', def: '0.9', desc: '保養或壽命到這個比例時提早提醒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const moldLifeEvents = [
  { name: 'mount', type: '(mold: Mold)', def: '—', desc: '上機' },
  { name: 'unmount', type: '(mold: Mold)', def: '—', desc: '下機（包含換模時自動下機）' },
  { name: 'shots', type: '(mold: Mold, n: number)', def: '—', desc: '加打數（mold 是加完的）' },
  { name: 'pm-due', type: '(mold: Mold)', def: '—', desc: '這次加打數後到了保養打數' },
  { name: 'end-of-life', type: '(mold: Mold)', def: '—', desc: '這次加打數後到了壽命上限' },
  { name: 'pm', type: '(mold: Mold)', def: '—', desc: '完成保養' },
  { name: 'reject', type: "('unknown' | 'pmDue' | 'endOfLife' | 'notMounted', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / mount() / unmount() / count() / completePm()', type: 'function', def: '—', desc: '用程式掃描、上下機、加打數、完成保養' },
]
const moldLifeHelpers = [
  { name: 'MoldStatus', type: "{ state, pmLeft, lifeLeft, pmRatio, lifeRatio }", def: '—', desc: "state 為 'ok' | 'pmSoon' | 'nearEnd' | 'pmDue' | 'endOfLife'；不管控的項目為 null" },
  { name: 'moldStatus / checkMoldMount / findMold', type: 'function', def: '—', desc: '模具狀態；上機前檢查；依代碼找模具' },
  { name: 'addMoldShots / completeMoldPm / moldOutput', type: 'function', def: '—', desc: '加打數；完成保養；打數 × 穴數換算產出' },
]
// ---- ChptPatrolRoute ----
const patrolRouteSample = `<ChptPatrolRoute
  v-model="hits"
  :points="route.checkpoints"
  :operator="guard.id"
  :title="route.name"
  @hit="(h) => api.patrolHit(round.id, h)"
  @finish="(r) => api.closeRound(round.id, r)"
/>`
const patrolRouteProps = [
  { name: 'v-model', type: 'PatrolHit[]', def: '—', desc: '這一趟的打點紀錄（必填）' },
  { name: 'points', type: 'PatrolCheckpoint[]', def: '—', desc: '路線上的檢查點，依順序（必填）：{ id, name, area?, hint? }' },
  { name: 'ordered', type: 'boolean', def: 'true', desc: '必須依順序掃描；false 時可以跳點，跳過的標為漏掃' },
  { name: 'operator', type: 'string', def: "''", desc: '巡邏人，記在每一點上' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍（或 NFC 讀卡機）' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const patrolRouteEvents = [
  { name: 'hit', type: '(hit: PatrolHit)', def: '—', desc: '打一點' },
  { name: 'undo', type: '(hit: PatrolHit)', def: '—', desc: '撤銷最後一點' },
  { name: 'reject', type: "('unknown' | 'duplicate' | 'outOfOrder', code)", def: '—', desc: '被擋下' },
  { name: 'complete', type: '(hits: PatrolHit[])', def: '—', desc: '全部檢查點都掃完' },
  { name: 'finish', type: '(result: PatrolResult)', def: '—', desc: '按結束巡邏：{ hits, missing, abnormal, minutes }' },
  { name: 'scan() / record() / cancel() / undo() / finish() / progress', type: 'function / PatrolProgress', def: '—', desc: '用程式掃描、記錄正常或異常（record(false, note)）、取消、撤銷、結束；進度' },
]
const patrolRouteHelpers = [
  { name: 'PatrolHit', type: '{ checkpoint, at, ok, remark?, by? }', def: '—', desc: '一點的紀錄' },
  { name: 'PatrolProgress', type: '{ done, total, abnormal, next, skipped, complete }', def: '—', desc: '巡邏進度' },
  { name: 'patrolProgress / patrolPointStates / patrolResult', type: 'function', def: '—', desc: "進度；每一點的狀態（'done' | 'abnormal' | 'next' | 'pending' | 'skipped'）；結果" },
  { name: 'checkPatrolHit / findCheckpoint', type: 'function', def: '—', desc: '掃描前檢查；依代碼找檢查點' },
]
// ---- ChptMeterReading ----
const meterReadingSample = `<ChptMeterReading
  v-model="readings"
  :meters="round.meters"
  :operator="user.id"
  @read="(r) => api.saveReading(round.id, r)"
  @high-usage="(r) => api.notifyEnergy(r)"
/>`
const meterReadingProps = [
  { name: 'v-model', type: 'MeterReadingEntry[]', def: '—', desc: '這一輪的抄表紀錄（必填）' },
  { name: 'meters', type: 'Meter[]', def: '—', desc: '要抄的錶（必填）：{ id, name, unit?, location?, last?, lastAt?, rollover?, multiplier?, maxUsage? }' },
  { name: 'operator', type: 'string', def: "''", desc: '抄表人，記在每一筆上' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入錶號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const meterReadingEvents = [
  { name: 'read', type: '(entry: MeterReadingEntry)', def: '—', desc: '記錄一筆讀數' },
  { name: 'high-usage', type: '(entry: MeterReadingEntry)', def: '—', desc: '用量超過 maxUsage（已寫原因）' },
  { name: 'undo', type: '(entry: MeterReadingEntry)', def: '—', desc: '撤銷最後一筆' },
  { name: 'reject', type: "('unknown' | 'duplicate' | 'noValue' | 'backward', code)", def: '—', desc: '被擋下' },
  { name: 'complete', type: '(readings: MeterReadingEntry[])', def: '—', desc: '所有錶都抄完' },
  { name: 'scan() / submit(value?, note?) / cancel() / undo() / progress', type: 'function / MeterProgress', def: '—', desc: '用程式掃描、送出讀數（偏高時 note 為原因）、取消、撤銷；進度' },
]
const meterReadingHelpers = [
  { name: 'MeterReadingEntry', type: '{ meter, at, value, usage, rolled?, high?, remark?, by? }', def: '—', desc: '一筆讀數' },
  { name: 'meterUsage', type: '(meter, value) => { kind, usage, rolled }', def: '—', desc: "算用量；kind 為 'ok' | 'first' | 'rolled' | 'high' | 'backward'" },
  { name: 'meterProgress / meterUsageTotals', type: 'function', def: '—', desc: '進度 { done, total, high, pending, complete }；各單位用量合計' },
  { name: 'checkMeterReading / findMeter / findMeterReading', type: 'function', def: '—', desc: '抄表前檢查；依代碼找錶；這一輪某個錶的讀數' },
]
// ---- ChptForkliftCheck ----
const forkliftCheckSample = `<ChptForkliftCheck
  v-model="todayLog"
  v-model:fleet="forklifts"
  :items="checkItems"
  :operator="driver.id"
  @inspect="(x) => api.saveInspection(x)"
  @lockout="(f, x) => api.openRepairTicket(f.id, x)"
  @service-due="(f) => api.schedulePm(f.id)"
/>`
const forkliftCheckProps = [
  { name: 'v-model', type: 'ForkliftInspection[]', def: '—', desc: '點檢紀錄（必填）；清單依今天最後一次點檢顯示狀態' },
  { name: 'v-model:fleet', type: 'Forklift[]', def: '—', desc: '堆高機清單（必填）：{ id, name, model?, hours?, serviceAt?, lockedOut?, lockReason? }；點檢後更新小時表與停用狀態' },
  { name: 'items', type: 'ForkliftCheckItem[]', def: '—', desc: '點檢項目（必填）：{ id, label, critical?, hint? }' },
  { name: 'operator', type: 'string', def: "''", desc: '點檢人，記在每一筆上' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入車號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const forkliftCheckEvents = [
  { name: 'inspect', type: '(inspection: ForkliftInspection)', def: '—', desc: '送出一次點檢' },
  { name: 'lockout', type: '(forklift, inspection)', def: '—', desc: '關鍵項目不合格，這台車停用' },
  { name: 'release', type: '(forklift: Forklift)', def: '—', desc: '維修後放行' },
  { name: 'service-due', type: '(forklift, hours)', def: '—', desc: '小時表到了 serviceAt' },
  { name: 'reject', type: "('unknown' | 'lockedOut' | 'noHours' | 'hoursBackward' | 'incomplete' | 'needRemark', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / answer(id, ok|ng) / allOk() / submit(hours?, note?) / cancel() / release(id)', type: 'function', def: '—', desc: '用程式掃車號、回答項目、全部合格、送出、取消、放行' },
]
const forkliftCheckHelpers = [
  { name: 'ForkliftInspection', type: '{ forklift, at, hours, answers, failed, critical, pass, remark?, by? }', def: '—', desc: '一次點檢' },
  { name: 'forkliftVerdict', type: '(items, answers) => { answered, total, failed, critical, complete, pass }', def: '—', desc: '點檢結果' },
  { name: 'checkForkliftStart / checkForkliftSubmit', type: 'function', def: '—', desc: '開始前、送出前的檢查' },
  { name: 'forkliftServiceDue / lastForkliftInspection / findForklift', type: 'function', def: '—', desc: '是否到保養點；今天最後一次點檢；依車號找車' },
]
// ---- ChptNearMiss ----
const nearMissSample = `<ChptNearMiss
  v-model="reports"
  :locations="site.areas"
  :categories="nearMissCategories"
  :reporter="user.name"
  :can-close="user.isSafetyOfficer"
  @report="(r) => api.createNearMiss(r)"
  @action="(r) => api.updateNearMiss(r)"
  @close="(r) => api.updateNearMiss(r)"
/>`
const nearMissProps = [
  { name: 'v-model', type: 'NearMissReport[]', def: '—', desc: '回報清單（必填）' },
  { name: 'locations', type: 'string[]', def: '—', desc: '地點選項（必填）' },
  { name: 'categories', type: 'NearMissCategory[]', def: '—', desc: '類別選項（必填）：{ id, label }' },
  { name: 'reporter', type: 'string', def: "''", desc: '回報人（匿名時不記），也記為結案人' },
  { name: 'allowAnonymous', type: 'boolean', def: 'true', desc: '可以匿名回報' },
  { name: 'dueDays', type: "Record<'low' | 'medium' | 'high', number>", def: '{ low: 14, medium: 7, high: 3 }', desc: '各嚴重度的改善天數' },
  { name: 'canClose', type: 'boolean', def: 'true', desc: '可以結案（主管／安衛人員）' },
  { name: 'minLength', type: 'number', def: '5', desc: '經過至少幾個字' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只看清單）' },
]
const nearMissEvents = [
  { name: 'report', type: '(report: NearMissReport)', def: '—', desc: '送出一筆回報' },
  { name: 'action', type: '(report: NearMissReport)', def: '—', desc: '填寫改善對策（狀態變為 actioned）' },
  { name: 'close', type: '(report: NearMissReport)', def: '—', desc: '結案' },
  { name: 'reject', type: "('noLocation' | 'noCategory' | 'noDescription' | 'noAction' | 'notActioned' | 'unknown')", def: '—', desc: '被擋下' },
  { name: 'submit() / setStatus() / summary', type: 'function / NearMissSummary', def: '—', desc: "submit(values?) 用程式送出（可帶欄位）；setStatus(id, 'actioned' | 'closed', note?) 改狀態，actioned 時 note 為改善對策；summary 統計" },
]
const nearMissHelpers = [
  { name: 'NearMissReport', type: '{ id, at, location, category, severity, description, immediate?, anonymous?, reporter?, status, dueAt, action?, actionAt?, closedAt?, closedBy? }', def: '—', desc: '一筆回報' },
  { name: 'nearMissDueAt / nearMissDaysLeft / nearMissOverdue', type: 'function', def: '—', desc: '改善期限；剩幾天；是否逾期（已改善待結案不算）' },
  { name: 'nearMissSummary', type: '(reports, now?) => { open, actioned, closed, overdue, high }', def: '—', desc: '統計' },
  { name: 'checkNearMiss / checkNearMissStatus / nextNearMissId', type: 'function', def: '—', desc: '送出前檢查；改狀態前檢查；下一個編號' },
]
// ---- ChptDimWeight ----
const dimWeightSample = `<ChptDimWeight
  v-model="packages"
  v-model:carrier="carrierId"
  :carriers="carriers"
  :reading="scale.kg"
  :measured="dimensioner.size"
  :operator="user.id"
  @measure="(p) => api.saveParcel(shipment.id, p)"
  @oversize="(p, flags) => api.flagSurcharge(p.id, flags)"
/>`
const dimWeightProps = [
  { name: 'v-model', type: 'DimPackage[]', def: '—', desc: '量過的箱子（必填）' },
  { name: 'carriers', type: 'DimCarrier[]', def: '—', desc: '承運商（必填）：{ id, name, divisor, roundTo?, maxLength?, maxGirth?, maxWeight? }，長度 cm、重量 kg' },
  { name: 'v-model:carrier', type: 'string', def: "''", desc: '目前的承運商 id，沒給時用第一個' },
  { name: 'reading', type: 'number | null', def: 'null', desc: '磅秤讀數（kg），有值時顯示「帶入秤重」' },
  { name: 'measured', type: 'DimSize | null', def: 'null', desc: '量測器讀數 { length, width, height }，有值時顯示「帶入量測」' },
  { name: 'operator', type: 'string', def: "''", desc: '量測人，記在每一箱上' },
  { name: 'recentCount', type: 'number', def: '10', desc: '清單顯示最近幾箱' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入箱號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const dimWeightEvents = [
  { name: 'measure', type: '(pkg: DimPackage)', def: '—', desc: '記錄一箱' },
  { name: 'oversize', type: '(pkg, flags: DimFlag[])', def: '—', desc: "超規：'overLength' | 'overGirth' | 'overWeight'" },
  { name: 'undo', type: '(pkg: DimPackage)', def: '—', desc: '撤銷最後一箱' },
  { name: 'reject', type: "('noId' | 'duplicate' | 'noCarrier' | 'noDims' | 'noWeight', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / record() / cancel() / undo() / useMeasured() / summary', type: 'function / DimSummary', def: '—', desc: 'record(dims?, weight?) 可由程式帶入尺寸與重量；useMeasured 帶入量測器讀數；summary 合計' },
]
const dimWeightHelpers = [
  { name: 'DimPackage', type: '{ id, at, carrier, length, width, height, weight, volumetric, chargeable, flags?, by? }', def: '—', desc: '一箱的量測結果' },
  { name: 'dimWeight', type: '(carrier, size, weight) => { volumetric, chargeable, byVolume, girth, flags }', def: '—', desc: '算材積重、計費重與超規' },
  { name: 'volumetricWeight / dimGirth / sortDims / roundUpTo', type: 'function', def: '—', desc: '材積重；周長；三邊由長到短；進位' },
  { name: 'checkDimEntry / dimSummary', type: 'function', def: '—', desc: '記錄前檢查；合計 { count, weight, volumetric, chargeable, oversize }' },
]
// ---- ChptScrapLog ----
const scrapLogSample = `<ChptScrapLog
  v-model="todayScrap"
  v-model:station="station"
  :parts="partCosts"
  :reasons="scrapReasons"
  :stations="line.stations"
  :approval-threshold="5000"
  :approvers="supervisors"
  currency="NT$"
  :operator="user.id"
  @scrap="(e) => api.postScrap(e)"
/>`
const scrapLogProps = [
  { name: 'v-model', type: 'ScrapEntry[]', def: '—', desc: '報廢紀錄（必填）' },
  { name: 'parts', type: 'ScrapPart[]', def: '—', desc: '料號與單位成本（必填）：{ id, name, unitCost, unit? }' },
  { name: 'reasons', type: 'ScrapReason[]', def: '—', desc: '報廢原因（必填）：{ code, label }' },
  { name: 'stations', type: 'string[]', def: '[]', desc: '站別選項；有給時顯示站別下拉' },
  { name: 'v-model:station', type: 'string', def: "''", desc: '目前站別，沒給時用第一個' },
  { name: 'approvalThreshold', type: 'number', def: '0', desc: '金額達這個數字要主管核准；0 表示不用' },
  { name: 'approvers', type: 'string[]', def: '[]', desc: '可以核准的工號；空陣列表示任何工號都可以' },
  { name: 'currency', type: 'string', def: "'$'", desc: '金額前綴，例如 NT$' },
  { name: 'operator', type: 'string', def: "''", desc: '登錄人，記在每一筆上' },
  { name: 'recentCount', type: 'number', def: '8', desc: '清單顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入料號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const scrapLogEvents = [
  { name: 'scrap', type: '(entry: ScrapEntry)', def: '—', desc: '登錄一筆報廢' },
  { name: 'undo', type: '(entry: ScrapEntry)', def: '—', desc: '撤銷最後一筆' },
  { name: 'reject', type: "('unknownPart' | 'noQty' | 'noReason' | 'needApproval' | 'notApprover', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / submit() / cancel() / undo() / totals', type: 'function / ScrapTotals', def: '—', desc: 'submit({ qty?, reason?, approver?, remark? }) 可由程式帶入欄位；totals 合計與柏拉圖' },
]
const scrapLogHelpers = [
  { name: 'ScrapEntry', type: '{ id, at, part, qty, reason, cost, station?, remark?, by?, approvedBy? }', def: '—', desc: '一筆報廢' },
  { name: 'scrapTotals', type: '(entries) => { count, qty, cost, byReason }', def: '—', desc: 'byReason 依金額由大到小，含 pct、cumPct（柏拉圖）' },
  { name: 'checkScrapEntry / needsScrapApproval / scrapCost', type: 'function', def: '—', desc: '登錄前檢查；是否要核准；金額' },
  { name: 'findScrapPart / nextScrapId / formatScrapMoney', type: 'function', def: '—', desc: '依料號找料；下一個報廢單號；千分位金額' },
]
// ---- ChptWorkPermit ----
const workPermitSample = `<ChptWorkPermit
  v-model="permits"
  :templates="[
    { id: 'hot', name: '動火', validHours: 8, needWatcher: true,
      checks: [{ id: 'ext', label: '滅火器就位' }, { id: 'clear', label: '清除可燃物', hint: '半徑 10 m' }],
      gases: [{ id: 'O2', label: 'O2', unit: '%', min: 19.5, max: 23.5 }, { id: 'LEL', label: 'LEL', unit: '%', max: 10 }] },
  ]"
  :locations="plant.areas"
  :applicant="user.name"
  @issue="(p) => api.postPermit(p)"
  @expire="(p) => notifySafety(p)"
/>`
const workPermitProps = [
  { name: 'v-model', type: 'WorkPermit[]', def: '—', desc: '許可清單（必填）' },
  { name: 'templates', type: 'PermitTemplate[]', def: '—', desc: '許可種類（必填）：{ id, name, checks, gases?, validHours, needWatcher? }' },
  { name: 'locations', type: 'string[]', def: '—', desc: '地點選項（必填）' },
  { name: 'applicant', type: 'string', def: "''", desc: '申請人，記在每張許可上' },
  { name: 'warnMinutes', type: 'number', def: '30', desc: '到期前幾分鐘標示快到期' },
  { name: 'closedCount', type: 'number', def: '3', desc: '清單顯示最近幾張已關閉的許可' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示清單）' },
]
const workPermitEvents = [
  { name: 'issue', type: '(permit: WorkPermit)', def: '—', desc: '開立許可' },
  { name: 'close', type: '(permit: WorkPermit)', def: '—', desc: '關閉許可' },
  { name: 'expire', type: '(permit: WorkPermit)', def: '—', desc: '許可逾時還沒關閉（每張只送一次）' },
  { name: 'reject', type: "('noTemplate' | 'noLocation' | 'noWork' | 'checksIncomplete' | 'noGas' | 'gasOut' | 'noWatcher' | 'unknown')", def: '—', desc: '被擋下' },
  { name: 'issue() / close() / tick() / counts', type: 'function / Record', def: '—', desc: 'issue(values?) 可由程式帶入欄位（type 為種類 id）；close(id, note?) 關閉；tick 立即檢查逾時；counts 各狀態張數' },
]
const workPermitHelpers = [
  { name: 'WorkPermit', type: '{ id, type, location, work, checks, gas, watcher?, applicant?, issuedAt, expiresAt, status, closedAt?, closeNote? }', def: '—', desc: '一張作業許可' },
  { name: 'GasLimit', type: '{ id, label, unit, min?, max? }', def: '—', desc: '氣體偵測合格範圍' },
  { name: 'checkPermitIssue / gasFailures / gasInRange / gasRangeText', type: 'function', def: '—', desc: '開立前檢查；不合格的氣體；是否在範圍內；範圍文字' },
  { name: 'permitState / permitMinutesLeft / permitCounts', type: 'function', def: '—', desc: '狀態（active、expiring、expired、closed）；剩餘分鐘（逾時為負）；各狀態張數' },
  { name: 'permitExpiresAt / nextPermitId', type: 'function', def: '—', desc: '到期時間；下一個許可單號' },
]
// ---- ChptFiveSAudit ----
const fiveSAuditSample = `<ChptFiveSAudit
  v-model="audits"
  v-model:area="area"
  :items="[
    { id: 'unneeded', category: 'sort', label: '現場沒有不要物' },
    { id: 'location', category: 'setInOrder', label: '物品有定位線與名稱' },
    { id: 'floor', category: 'shine', label: '地面無油污' },
  ]"
  :areas="plant.areas"
  :auditor="user.name"
  @submit="(a) => api.postAudit(a)"
/>`
const fiveSAuditProps = [
  { name: 'v-model', type: 'FiveSAuditRecord[]', def: '—', desc: '稽核紀錄（必填）' },
  { name: 'items', type: 'FiveSItem[]', def: '—', desc: "稽核項目（必填）：{ id, category, label, hint? }；category 為 'sort' | 'setInOrder' | 'shine' | 'standardize' | 'sustain'" },
  { name: 'areas', type: 'string[]', def: '—', desc: '區域選項（必填）' },
  { name: 'v-model:area', type: 'string', def: "''", desc: '目前區域' },
  { name: 'maxScore', type: 'number', def: '4', desc: '每項滿分' },
  { name: 'noteBelow', type: 'number', def: '1', desc: '分數小於等於這個值要寫缺失說明；-1 表示都不用' },
  { name: 'grades', type: 'FiveSGrade[]', def: 'A 90 / B 80 / C 70 / D', desc: '等級門檻：{ min, grade }，min 為百分比' },
  { name: 'auditor', type: 'string', def: "''", desc: '稽核人，記在每筆紀錄上' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆稽核' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示分數與紀錄）' },
]
const fiveSAuditEvents = [
  { name: 'submit', type: '(audit: FiveSAuditRecord)', def: '—', desc: '送出一筆稽核' },
  { name: 'reject', type: "('noArea' | 'incomplete' | 'noteRequired')", def: '—', desc: '被擋下' },
  { name: 'setScore() / setNote() / submit() / reset() / total', type: 'function / FiveSScoreSum', def: '—', desc: 'setScore(id, score) 打分；setNote(id, note) 寫缺失說明；total 目前總分' },
]
const fiveSAuditHelpers = [
  { name: 'FiveSAuditRecord', type: '{ id, area, at, auditor?, scores, notes, score, max, pct, grade }', def: '—', desc: '一筆稽核紀錄' },
  { name: 'fiveSCategoryScores / fiveSTotal / fiveSGrade', type: 'function', def: '—', desc: '各類小計；總分；依百分比取等級' },
  { name: 'checkFiveSAudit / fiveSMissingNotes', type: 'function', def: '—', desc: '送出前檢查；需要缺失說明的項目' },
  { name: 'lastFiveSAudit / nextFiveSId', type: 'function', def: '—', desc: '同區域上次稽核；下一個稽核單號' },
]
// ---- ChptHeatStress ----
const heatStressSample = `<ChptHeatStress
  v-model="readings"
  :areas="plant.hotAreas"
  workload="moderate"
  :operator="user.name"
  @stop="(r) => notifySupervisor(r)"
/>`
const heatStressProps = [
  { name: 'v-model', type: 'HeatReading[]', def: '—', desc: '量測紀錄（必填）' },
  { name: 'areas', type: 'string[]', def: '—', desc: '區域選項（必填）' },
  { name: 'workload', type: "'light' | 'moderate' | 'heavy'", def: "'moderate'", desc: '預設工作負荷' },
  { name: 'limits', type: 'HeatLimitRow[]', def: 'DEFAULT_HEAT_LIMITS', desc: '作息門檻表：{ work, limits: { light, moderate, heavy } }，work 為每小時作業比例（%）' },
  { name: 'operator', type: 'string', def: "''", desc: '量測人，記在每筆紀錄上' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示門檻表與紀錄）' },
]
const heatStressEvents = [
  { name: 'record', type: '(reading: HeatReading)', def: '—', desc: '記錄一筆量測' },
  { name: 'stop', type: '(reading: HeatReading)', def: '—', desc: '量測結果要停止作業' },
  { name: 'reject', type: "('noArea' | 'noValue' | 'wetAboveDry')", def: '—', desc: '被擋下' },
  { name: 'record() / wbgt / regime', type: 'function / number / HeatRegime', def: '—', desc: 'record({ area?, workload?, sun?, dry?, wet?, globe? }) 可由程式帶入讀值；wbgt、regime 為目前輸入的結果' },
]
const heatStressHelpers = [
  { name: 'HeatReading', type: '{ id, at, area, workload, dry, wet, globe, sun, wbgt, level, workMinutes, by? }', def: '—', desc: "一筆量測；level 為 'ok' | 'regime' | 'stop'" },
  { name: 'wbgt / heatRegime', type: 'function', def: '—', desc: 'WBGT 計算（缺值回傳 null）；依 WBGT 與工作負荷查作息' },
  { name: 'checkHeatReading / latestHeatByArea / nextHeatId', type: 'function', def: '—', desc: '記錄前檢查；各區域最新一筆；下一個量測編號' },
  { name: 'DEFAULT_HEAT_LIMITS / HEAT_WORKLOADS', type: 'const', def: '—', desc: '預設門檻表；工作負荷清單' },
]
// ---- ChptKaizenIdea ----
const kaizenIdeaSample = `<ChptKaizenIdea
  v-model="ideas"
  :areas="plant.lines"
  :proposer="user.name"
  :can-review="user.isSupervisor"
  :reviewer="user.name"
  currency="NT$"
  @submit="(k) => api.postIdea(k)"
  @approve="(k) => api.payReward(k)"
/>`
const kaizenIdeaProps = [
  { name: 'v-model', type: 'KaizenIdea[]', def: '—', desc: '提案清單（必填）' },
  { name: 'criteria', type: 'KaizenCriterion[]', def: '效益 10 / 創意 5 / 水平展開 5', desc: '評分表：{ id, label, max }' },
  { name: 'tiers', type: 'KaizenTier[]', def: 'A 16 / B 12 / C 8 / D', desc: '獎勵等級：{ min, grade, reward }，min 為總分' },
  { name: 'areas', type: 'string[]', def: '[]', desc: '區域選項；有給時提案可選區域' },
  { name: 'proposer', type: 'string', def: "''", desc: '提案人' },
  { name: 'canReview', type: 'boolean', def: 'false', desc: '可以評分核准、標記實施、結案或不採用' },
  { name: 'reviewer', type: 'string', def: "''", desc: '審核人，記在流轉紀錄上' },
  { name: 'minLength', type: 'number', def: '10', desc: '問題加做法至少幾個字' },
  { name: 'currency', type: 'string', def: "'$'", desc: '金額前綴，例如 NT$' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示清單）' },
]
const kaizenIdeaEvents = [
  { name: 'submit', type: '(idea: KaizenIdea)', def: '—', desc: '新提案' },
  { name: 'approve', type: '(idea: KaizenIdea)', def: '—', desc: '評分核准，含 score、grade、reward' },
  { name: 'decline', type: '(idea: KaizenIdea)', def: '—', desc: '不採用' },
  { name: 'implement', type: '(idea: KaizenIdea)', def: '—', desc: '完成實施，可含 actualSaving' },
  { name: 'close', type: '(idea: KaizenIdea)', def: '—', desc: '結案' },
  { name: 'reject', type: "('noTitle' | 'noProblem' | 'noIdea' | 'tooShort' | 'noBenefit' | 'badScore' | 'badMove')", def: '—', desc: '被擋下' },
  { name: 'submit() / approve() / decline() / implement() / close() / summary', type: 'function / KaizenSummary', def: '—', desc: 'submit(values?) 可帶入欄位；approve(id, scores?, note?)；decline(id, note?)；implement(id, saving?, note?)；close(id, note?)；summary 合計' },
]
const kaizenIdeaHelpers = [
  { name: 'KaizenIdea', type: '{ id, title, problem, idea, benefits, saving?, area?, proposer?, at, status, scores?, score?, grade?, reward?, actualSaving?, history }', def: '—', desc: '一件提案' },
  { name: 'checkKaizenDraft / kaizenScore / kaizenTier', type: 'function', def: '—', desc: '提案前檢查；評分合計（不完整回傳 null）；依總分取等級' },
  { name: 'canKaizenMove / kaizenSummary / nextKaizenId', type: 'function', def: '—', desc: '狀態能否流轉；件數、節省與獎金合計；下一個提案編號（每月重算）' },
]
// ---- ChptNoiseDose ----
const noiseDoseSample = `<ChptNoiseDose
  v-model="noiseRecords"
  v-model:worker="worker"
  :operator="user.name"
  @over="(r) => notifySafety(r)"
/>`
const noiseDoseProps = [
  { name: 'v-model', type: 'NoiseRecord[]', def: '—', desc: '量測紀錄（必填）' },
  { name: 'v-model:worker', type: 'string', def: "''", desc: '人員' },
  { name: 'criterion', type: 'number', def: '90', desc: '八小時容許音壓級（dBA）' },
  { name: 'exchange', type: 'number', def: '5', desc: '交換率（dB），每高這麼多容許時間減半' },
  { name: 'cutoff', type: 'number', def: '80', desc: '低於這個音壓級不列入劑量' },
  { name: 'ceiling', type: 'number', def: '115', desc: '任何時間不得超過的音壓級' },
  { name: 'actionDose', type: 'number', def: '0.5', desc: '行動值（劑量比例），達到時應實施聽力保護' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄人' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆紀錄' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示結果與紀錄）' },
]
const noiseDoseEvents = [
  { name: 'record', type: '(record: NoiseRecord)', def: '—', desc: '記錄一筆' },
  { name: 'over', type: '(record: NoiseRecord)', def: '—', desc: '劑量超過 100% 或有段落超過 ceiling' },
  { name: 'reject', type: "('noLevel' | 'noMinutes' | 'noWorker' | 'noSegments')", def: '—', desc: '被擋下' },
  { name: 'addSegment() / removeSegment() / clear() / record() / result', type: 'function / NoiseResult', def: '—', desc: 'addSegment({ label?, level, minutes }) 由程式加入段落；removeSegment(index)；result 目前的劑量結果' },
]
const noiseDoseHelpers = [
  { name: 'NoiseRecord', type: '{ id, at, worker, segments, dose, pct, twa, level, by? }', def: '—', desc: "一筆紀錄；level 為 'ok' | 'action' | 'over' | 'ceiling'" },
  { name: 'noiseDose / noiseAllowedHours', type: 'function', def: '—', desc: '累計劑量、TWA 與等級；某音壓級的容許小時數' },
  { name: 'noiseMinutesLeft / checkNoiseSegment / nextNoiseId', type: 'function', def: '—', desc: '在某音壓級還能停留的分鐘；段落檢查；下一個紀錄編號' },
]
// ---- ChptChemStorage ----
const chemStorageSample = `<ChptChemStorage
  v-model="chemStock"
  :catalog="[
    { id: 'IPA-4L', name: '異丙醇', classes: ['flammable'], volume: 4 },
    { id: 'HCL-2.5L', name: '鹽酸', classes: ['acid', 'toxic'], volume: 2.5 },
  ]"
  :cabinets="[
    { id: 'FL-01', name: '易燃品櫃', allow: ['flammable'], capacity: 40 },
    { id: 'AC-01', name: '酸櫃', capacity: 20 },
  ]"
  :operator="user.id"
  @store="(e) => api.postChemMove(e)"
/>`
const chemStorageProps = [
  { name: 'v-model', type: 'ChemStock[]', def: '—', desc: '存放紀錄（必填）；取出記為負數' },
  { name: 'catalog', type: 'Chemical[]', def: '—', desc: "化學品清單（必填）：{ id, name, classes, volume }；classes 為 'flammable' | 'oxidizer' | 'acid' | 'base' | 'toxic' | 'waterReactive' | 'general'" },
  { name: 'cabinets', type: 'ChemCabinet[]', def: '—', desc: '儲櫃（必填）：{ id, name, allow?, capacity }' },
  { name: 'incompatible', type: '[ChemClass, ChemClass][]', def: 'DEFAULT_CHEM_INCOMPATIBLE', desc: '不可同櫃的類別組合' },
  { name: 'operator', type: 'string', def: "''", desc: '操作人，記在每筆紀錄上' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入料號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示各櫃存放）' },
]
const chemStorageEvents = [
  { name: 'store', type: '(entry: ChemStock)', def: '—', desc: '放入' },
  { name: 'take', type: '(entry: ChemStock)', def: '—', desc: '取出（qty 為負數）' },
  { name: 'reject', type: "('unknownChem' | 'noCabinet' | 'noQty' | 'notAllowed' | 'incompatible' | 'overCapacity' | 'notStored', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / confirm() / cancel()', type: 'function', def: '—', desc: "confirm({ cabinet?, qty?, mode? }) 可由程式帶入櫃子、數量與 'store' | 'take'" },
]
const chemStorageHelpers = [
  { name: 'ChemStock', type: '{ id, chemical, cabinet, qty, at, by? }', def: '—', desc: '一筆存放紀錄' },
  { name: 'checkChemPlacement / checkChemRemoval / chemConflicts', type: 'function', def: '—', desc: '放入前檢查；取出前檢查；跟櫃內哪些化學品衝突' },
  { name: 'suggestChemCabinets / chemCabinetLoad / chemOnHand', type: 'function', def: '—', desc: '可以放的櫃子；櫃子已用公升數；櫃內各化學品數量' },
  { name: 'findChemical / nextChemStockId / DEFAULT_CHEM_INCOMPATIBLE', type: 'function / const', def: '—', desc: '依料號找化學品；下一個紀錄編號；預設不相容組合' },
]
// ---- ChptPpeIssue ----
const ppeIssueSample = `<ChptPpeIssue
  v-model="ppeRecords"
  :items="[
    { id: 'HELMET', name: '安全帽', lifeDays: 730 },
    { id: 'GLOVE', name: '防切手套', lifeDays: 30, sizes: ['S', 'M', 'L'] },
  ]"
  :roles="[{ id: 'PRESS', name: '沖壓操作員', items: ['HELMET', 'GLOVE'] }]"
  :people="employees"
  :operator="user.id"
  @issue="(r) => api.postPpeIssue(r)"
/>`
const ppeIssueProps = [
  { name: 'v-model', type: 'PpeIssueRecord[]', def: '—', desc: '發放紀錄（必填）' },
  { name: 'items', type: 'PpeItem[]', def: '—', desc: '防護具（必填）：{ id, name, lifeDays, sizes? }' },
  { name: 'roles', type: 'PpeRole[]', def: '—', desc: '崗位（必填）：{ id, name, items }，items 為應配的防護具 id' },
  { name: 'people', type: 'PpePerson[]', def: '—', desc: '人員（必填）：{ id, name, role, sizes? }，sizes 為各防護具的慣用尺寸' },
  { name: 'warnDays', type: 'number', def: '7', desc: '到期前幾天標示快到期' },
  { name: 'operator', type: 'string', def: "''", desc: '發放人，記在每筆紀錄上' },
  { name: 'recentCount', type: 'number', def: '6', desc: '顯示最近幾筆發放' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入工號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const ppeIssueEvents = [
  { name: 'issue', type: '(record: PpeIssueRecord)', def: '—', desc: '發放一項' },
  { name: 'reject', type: "('unknownPerson' | 'unknownItem' | 'notRequired' | 'noSize' | 'tooEarly', code)", def: '—', desc: '被擋下；code 為工號或防護具 id' },
  { name: 'scan() / issue() / issueAllDue() / cancel()', type: 'function', def: '—', desc: "issue(itemId, { size?, reason? }) 可由程式帶入尺寸與 'new' | 'due' | 'damaged' | 'lost'" },
]
const ppeIssueHelpers = [
  { name: 'PpeIssueRecord', type: '{ id, at, person, item, size?, reason, by? }', def: '—', desc: '一筆發放紀錄' },
  { name: 'ppeStatus / checkPpeIssue / suggestPpeReason', type: 'function', def: '—', desc: '各項狀態與到期日；發放前檢查；依狀態建議原因' },
  { name: 'findPpePerson / lastPpeIssue / nextPpeIssueId', type: 'function', def: '—', desc: '依工號找人；最近一次發放；下一個發放編號' },
]
// ---- ChptLiftingIndex ----
const liftingIndexSample = `<ChptLiftingIndex
  v-model="assessments"
  :task="{
    load: 12,
    origin: { h: 45, v: 15, a: 0 },
    dest: { h: 40, v: 90, a: 45 },
    freq: 3,
    duration: 'moderate',
    coupling: 'fair',
  }"
  :assessor="user.name"
  @record="(e) => api.saveLiftAssessment(e)"
/>`
const liftingIndexProps = [
  { name: 'v-model', type: 'LiftAssessment[]', def: '[]', desc: '評估紀錄' },
  { name: 'task', type: 'Partial<LiftTask>', def: '{}', desc: '初始作業條件；重設時回到這組' },
  { name: 'limits', type: '{ moderate, high }', def: '{ moderate: 1, high: 3 }', desc: 'LI 超過 moderate 為需改善、超過 high 為高風險' },
  { name: 'assessor', type: 'string', def: "''", desc: '評估人，記在每筆紀錄上' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆評估' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只看結果）' },
]
const liftingIndexEvents = [
  { name: 'record', type: '(entry: LiftAssessment)', def: '—', desc: '存成一筆評估' },
  { name: 'reject', type: "('noName' | 'noLoad' | 'noFreq')", def: '—', desc: '欄位不完整' },
  { name: 'setTask() / record() / reset()', type: 'function', def: '—', desc: 'setTask(partial) 帶入條件；record(name?) 存成評估；reset() 回到初始條件' },
  { name: 'result', type: 'LiftResult | null', def: '—', desc: '目前的計算結果（ref 上的唯讀值）' },
]
const liftingIndexHelpers = [
  { name: 'LiftTask', type: '{ load, origin, dest, freq, duration, coupling, destControl? }', def: '—', desc: "origin / dest 為 { h, v, a }（cm、cm、度）；duration 為 'short' | 'moderate' | 'long'；coupling 為 'good' | 'fair' | 'poor'" },
  { name: 'liftingIndex / liftRisk / checkLiftTask', type: 'function', def: '—', desc: '計算 RWL 與 LI；依 LI 分級；存檔前檢查' },
  { name: 'liftHm / liftVm / liftDm / liftAm / liftFm / liftCm', type: 'function', def: '—', desc: '各係數；超出適用範圍為 0' },
  { name: 'nextLiftId / LIFT_FACTORS / LIFT_LOAD_CONSTANT', type: 'function / const', def: '—', desc: '下一個評估編號；係數順序；負重常數 23 kg' },
]
// ---- ChptConfinedSpace ----
const confinedSpaceSample = `<ChptConfinedSpace
  v-model="spaceLog"
  :space="{
    id: 'T-101',
    name: '原料儲槽 T-101',
    maxEntrants: 2,
    gasMinutes: 60,
    gases: [
      { id: 'O2', label: 'O₂', unit: '%', min: 19.5, max: 23.5 },
      { id: 'LEL', label: 'LEL', unit: '%LEL', max: 10 },
    ],
  }"
  :people="crew"
  @evacuate="(ids) => alarm.trigger(ids)"
/>`
const confinedSpaceProps = [
  { name: 'v-model', type: 'CsEntry[]', def: '—', desc: '進出、測定與監視人紀錄（必填）' },
  { name: 'space', type: 'CsSpace', def: '—', desc: '局限空間（必填）：{ id, name, maxEntrants, gasMinutes, gases }，gases 與 ChptWorkPermit 的 GasLimit 相同' },
  { name: 'people', type: 'CsPerson[]', def: '—', desc: '人員（必填）：{ id, name, canEnter?, canAttend? }；canEnter 預設 true' },
  { name: 'warnMinutes', type: 'number', def: '10', desc: '測定到期前幾分鐘提醒' },
  { name: 'operator', type: 'string', def: "''", desc: '操作人，記在每筆紀錄上' },
  { name: 'title', type: 'string', def: "''", desc: '標題；預設用 space.name' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入工號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示狀態）' },
]
const confinedSpaceEvents = [
  { name: 'enter / exit', type: '(entry: CsEntry)', def: '—', desc: '進入、離開' },
  { name: 'gas', type: '(entry: CsEntry)', def: '—', desc: '氣體測定（entry.values）' },
  { name: 'attendant', type: '(entry: CsEntry)', def: '—', desc: '監視人交接；person 為空字串表示離開' },
  { name: 'evacuate', type: '(persons: string[])', def: '—', desc: '測定不合格且裡面有人' },
  { name: 'reject', type: '(kind: CsRejectKind, code)', def: '—', desc: "被擋下：'unknownPerson' | 'notQualified' | 'alreadyInside' | 'notInside' | 'noAttendant' | 'isAttendant' | 'notAttendant' | 'full' | 'noGas' | 'gasStale' | 'gasBad' | 'gasIncomplete' | 'peopleInside'" },
  { name: 'scan() / enter() / exit() / setAttendant() / recordGas()', type: 'function', def: '—', desc: 'setAttendant(null) 為監視人離開；recordGas(values?) 不帶參數時用表單數值' },
  { name: 'inside', type: '{ person, since }[]', def: '—', desc: '目前在內人員（ref 上的唯讀值）' },
]
const confinedSpaceHelpers = [
  { name: 'CsEntry', type: "{ id, at, kind: 'in' | 'out' | 'gas' | 'attendant', person?, values?, by? }", def: '—', desc: '一筆紀錄' },
  { name: 'checkCsEntry / checkCsAttendant', type: 'function', def: '—', desc: '進入前檢查；監視人交接檢查' },
  { name: 'csInside / csAttendant / csLastGas / csGasState / csGasFailures', type: 'function', def: '—', desc: "在內人員；目前監視人；最近一次測定；'none' | 'ok' | 'stale' | 'bad'；不合格的氣體" },
  { name: 'findCsPerson / nextCsEntryId', type: 'function', def: '—', desc: '依工號找人；下一個紀錄編號' },
]
// ---- ChptGasBumpTest ----
const gasBumpTestSample = `<ChptGasBumpTest
  v-model="bumpTests"
  :detectors="[
    {
      id: 'MX-001',
      name: '四用偵測器 A',
      calDueAt: calDue,
      sensors: [
        { id: 'O2', label: 'O₂', unit: '%', span: 18 },
        { id: 'H2S', label: 'H₂S', unit: 'ppm', span: 25 },
      ],
    },
  ]"
  :operator="user.id"
  @fail="(r) => api.lockDetector(r.detector)"
/>`
const gasBumpTestProps = [
  { name: 'v-model', type: 'GbRecord[]', def: '—', desc: '測試紀錄（必填）' },
  { name: 'detectors', type: 'GbDetector[]', def: '—', desc: '偵測器（必填）：{ id, name, sensors, calDueAt? }；sensors 為 { id, label, unit, span }' },
  { name: 'tolerance', type: 'number', def: '0.1', desc: '允許偏差比例（0.1 = ±10%）' },
  { name: 'intervalHours', type: 'number', def: '24', desc: '通過後可使用的小時數' },
  { name: 'operator', type: 'string', def: "''", desc: '測試人，記在每筆紀錄上' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入序號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示狀態）' },
]
const gasBumpTestEvents = [
  { name: 'test', type: '(record: GbRecord)', def: '—', desc: '完成一次測試（通過或不合格）' },
  { name: 'fail', type: '(record: GbRecord)', def: '—', desc: '測試不合格' },
  { name: 'reject', type: "('unknownDetector' | 'calDue' | 'incomplete', code)", def: '—', desc: '被擋下' },
  { name: 'scan() / submit() / cancel()', type: 'function', def: '—', desc: 'submit(readings?, alarm?) 可由程式帶入讀值與警報結果' },
  { name: 'summary', type: 'Record<GbState, number>', def: '—', desc: '各狀態台數（ref 上的唯讀值）' },
]
const gasBumpTestHelpers = [
  { name: 'GbRecord', type: '{ id, at, detector, readings, alarm, pass, failed, by? }', def: '—', desc: '一筆測試紀錄' },
  { name: 'gbEvaluate / gbDeviation / checkGbTest', type: 'function', def: '—', desc: '判定一次測試；讀值偏差比例；測試前檢查' },
  { name: 'gbState / gbSummary / lastGbTest', type: 'function', def: '—', desc: "偵測器狀態 'ok' | 'due' | 'failed' | 'calDue'；各狀態台數；最近一次測試" },
  { name: 'findGbDetector / nextGbId', type: 'function', def: '—', desc: '依序號找偵測器；下一個測試編號' },
]
// ---- ChptGowningCheck ----
const gowningCheckSample = `<ChptGowningCheck
  v-model="gownRecords"
  :people="cleanroomStaff"
  :steps="[
    { id: 'cap', label: '戴髮帽' },
    { id: 'wash', label: '洗手', minSeconds: 20 },
    { id: 'suit', label: '穿無塵衣' },
    { id: 'shower', label: '風淋', minSeconds: 15 },
  ]"
  @complete="(r) => door.unlock(r.person)"
/>`
const gowningCheckProps = [
  { name: 'v-model', type: 'GownRecord[]', def: '—', desc: '著裝紀錄（必填）' },
  { name: 'people', type: 'GownPerson[]', def: '—', desc: '人員（必填）：{ id, name, trained? }；trained 預設 true' },
  { name: 'steps', type: 'GownStep[]', def: 'DEFAULT_GOWN_STEPS', desc: '著裝步驟：{ id, label, minSeconds?, icon? }' },
  { name: 'operator', type: 'string', def: "''", desc: '操作人，記在每筆紀錄上' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍（著裝中不接受新的刷證）' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入工號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const gowningCheckEvents = [
  { name: 'step', type: '(step: GownStepDone)', def: '—', desc: '完成一個步驟：{ step, at }' },
  { name: 'complete', type: '(record: GownRecord)', def: '—', desc: '全部完成' },
  { name: 'reject', type: "('unknownPerson' | 'notTrained' | 'outOfOrder' | 'notStarted' | 'tooShort', code)", def: '—', desc: '被擋下；code 為工號或步驟 id' },
  { name: 'scan() / tap() / cancel()', type: 'function', def: '—', desc: 'tap(stepId) 等同點選步驟：計時步驟第一次開始計時，第二次完成' },
]
const gowningCheckHelpers = [
  { name: 'GownRecord', type: '{ id, person, startedAt, at, seconds, steps, by? }', def: '—', desc: '一筆著裝紀錄' },
  { name: 'checkGownStep / nextGownStep / gownSecondsLeft', type: 'function', def: '—', desc: '完成步驟前檢查；下一個步驟；計時步驟剩餘秒數' },
  { name: 'findGownPerson / gownAverageSeconds / nextGownId / DEFAULT_GOWN_STEPS', type: 'function / const', def: '—', desc: '依工號找人；平均秒數；下一個紀錄編號；預設步驟' },
]
// ---- ChptBreakRelief ----
const breakReliefSample = `<ChptBreakRelief
  v-model="breakLog"
  :stations="lineStations"
  :people="[
    { id: 'E101', name: '王小美', station: 'A1' },
    { id: 'R201', name: '頂班一', canCover: ['A1', 'A2'] },
  ]"
  :break-minutes="30"
  :shift-start="shift.startAt"
  @overdue="(id) => notify.leader(id)"
/>`
const breakReliefProps = [
  { name: 'v-model', type: 'BrEntry[]', def: '—', desc: '休息紀錄（必填）' },
  { name: 'stations', type: 'BrStation[]', def: '—', desc: '站別（必填）：{ id, name }' },
  { name: 'people', type: 'BrPerson[]', def: '—', desc: '人員（必填）：{ id, name, station?, canCover? }；有 station 的是作業員，沒有的是頂班員，canCover 為頂班員會做的站別' },
  { name: 'breakMinutes', type: 'number', def: '30', desc: '休息分鐘數，超過標示逾時' },
  { name: 'shiftStart', type: 'number', def: '今天 0 點', desc: '這一班開始時間（毫秒）；之前的紀錄不算' },
  { name: 'operator', type: 'string', def: "''", desc: '操作人，記在每筆紀錄上' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入工號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示狀態）' },
]
const breakReliefEvents = [
  { name: 'break', type: '(entry: BrEntry)', def: '—', desc: '去休息（entry.reliever 為頂班員）' },
  { name: 'back', type: '(entry: BrEntry)', def: '—', desc: '回崗' },
  { name: 'overdue', type: '(person: string)', def: '—', desc: '休息逾時，每次休息只發一次' },
  { name: 'reject', type: "('unknownPerson' | 'noStation' | 'onBreak' | 'hadBreak' | 'notOnBreak' | 'noReliever' | 'relieverBusy' | 'relieverNotQualified', code)", def: '—', desc: '被擋下；code 為有問題的那個人' },
  { name: 'scan() / sendBreak() / back()', type: 'function', def: '—', desc: 'sendBreak(person, reliever?) 不指定頂班員時用第一位可用的' },
  { name: 'onBreak', type: 'BrBreak[]', def: '—', desc: '目前休息中的人（ref 上的唯讀值）' },
]
const breakReliefHelpers = [
  { name: 'BrEntry', type: "{ id, at, kind: 'out' | 'back', person, reliever?, by? }", def: '—', desc: '一筆紀錄' },
  { name: 'checkBrOut / brAvailableRelievers', type: 'function', def: '—', desc: '送去休息前檢查；可以頂某一站的頂班員' },
  { name: 'brOnBreak / brTaken / brStationState', type: 'function', def: '—', desc: "休息中的人；已休完的人；'working' | 'onBreak' | 'overdue' | 'done'" },
  { name: 'findBrPerson / nextBrId', type: 'function', def: '—', desc: '依工號找人；下一個紀錄編號' },
]
// ---- ChptSafetyObservation ----
const safetyObservationSample = `<ChptSafetyObservation
  v-model="cards"
  :areas="['沖壓區', '倉庫']"
  :since="weekStart"
  observer="工安 吳"
  @submit="(card) => api.saveCard(card)"
/>`
const safetyObservationProps = [
  { name: 'v-model', type: 'SoRecord[]', def: '[]', desc: '觀察卡紀錄' },
  { name: 'areas', type: 'string[]', def: '—', desc: '區域選項（必填）' },
  { name: 'categories', type: 'SoCategory[]', def: '預設五類', desc: '行為類別：{ id, label }' },
  { name: 'since', type: 'number', def: '0', desc: '只彙總這個時間（毫秒）之後的觀察卡' },
  { name: 'observer', type: 'string', def: "''", desc: '觀察人，記在每張卡上' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示彙總）' },
]
const safetyObservationEvents = [
  { name: 'submit', type: '(record: SoRecord)', def: '—', desc: '送出一張觀察卡' },
  { name: 'reject', type: "('noArea' | 'noObservation' | 'noNote')", def: '—', desc: '沒選區域、沒有任何次數、有不安全行為卻沒寫說明' },
  { name: 'submit() / reset()', type: 'function', def: '—', desc: '送出（成功回傳紀錄，否則 null）；清空表單' },
  { name: 'summary', type: 'SoSummary', def: '—', desc: '彙總（ref 上的唯讀值）' },
]
const safetyObservationHelpers = [
  { name: 'SoRecord', type: '{ id, at, area, task, counts: Record<string, { safe, atRisk }>, feedback, note, by? }', def: '—', desc: '一張觀察卡' },
  { name: 'soTotals / checkSoCard', type: 'function', def: '—', desc: '合計與安全比例；送出前檢查' },
  { name: 'soSummary', type: '(records, categories, since?) => SoSummary', def: '—', desc: '{ cards, safe, atRisk, pct, byCategory, worst, feedbackPct }' },
  { name: 'DEFAULT_SO_CATEGORIES / nextSoId', type: '—', def: '—', desc: '預設類別 id；下一個卡號 SO-年月日-流水號' },
]
// ---- ChptVibrationExposure ----
const vibrationExposureSample = `<ChptVibrationExposure
  v-model="havRecords"
  v-model:worker="worker"
  :tools="[
    { id: 'grinder', name: '手提砂輪機', magnitude: 4 },
    { id: 'breaker', name: '電動破碎機', magnitude: 12 },
  ]"
  @over="(r) => notify.ehs(r)"
/>`
const vibrationExposureProps = [
  { name: 'v-model', type: 'VibRecord[]', def: '—', desc: '暴露紀錄（必填）' },
  { name: 'tools', type: 'VibTool[]', def: '—', desc: '振動工具（必填）：{ id, name, magnitude }，magnitude 為三軸合成振動值 m/s²' },
  { name: 'v-model:worker', type: 'string', def: '—', desc: '人員' },
  { name: 'eav', type: 'number', def: '2.5', desc: '行動值 A(8)（m/s²）' },
  { name: 'elv', type: 'number', def: '5', desc: '限值 A(8)（m/s²）' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄人' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆紀錄' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const vibrationExposureEvents = [
  { name: 'record', type: '(record: VibRecord)', def: '—', desc: '記錄一筆' },
  { name: 'over', type: '(record: VibRecord)', def: '—', desc: 'A(8) 超過限值' },
  { name: 'reject', type: "('noWorker' | 'noUse')", def: '—', desc: '沒填人員或沒有任何扳機時間' },
  { name: 'setMinutes() / record() / clear()', type: 'function', def: '—', desc: 'setMinutes(toolId, minutes) 設定扳機時間；record() 成功回傳紀錄，否則 null' },
  { name: 'result', type: 'VibResult', def: '—', desc: '{ a8, points, totalMinutes, level }（ref 上的唯讀值）' },
]
const vibrationExposureHelpers = [
  { name: 'VibRecord', type: '{ id, at, worker, uses, a8, points, level, by? }', def: '—', desc: "一筆紀錄；level 為 'ok' | 'action' | 'over'" },
  { name: 'vibExposure / vibPoints', type: 'function', def: '—', desc: 'vibExposure(uses, eav?, elv?) 合計 A(8) 與點數；單一工具的點數' },
  { name: 'vibMinutesLeft', type: '(magnitude, currentA8, limit) => number', def: '—', desc: '再用這項工具幾分鐘會到 limit' },
  { name: 'checkVibRecord / nextVibId', type: 'function', def: '—', desc: '記錄前檢查；下一個紀錄編號 HAV-年月日-流水號' },
]
// ---- ChptRiggingCheck ----
const riggingCheckSample = `<ChptRiggingCheck
  v-model="lifts"
  :slings="[
    { id: 'CH-2T-01', name: '鏈條吊索 2t', wll: 2000, inspectedUntil: tag.validUntil },
  ]"
  :crane-wll="5000"
  @record="(lift) => api.saveLift(lift)"
/>`
const riggingCheckProps = [
  { name: 'v-model', type: 'RigRecord[]', def: '[]', desc: '吊掛紀錄' },
  { name: 'slings', type: 'RigSling[]', def: '—', desc: '可用的吊索（必填）：{ id, name, wll, inspectedUntil? }，wll 為單支垂直吊掛的額定荷重 kg' },
  { name: 'craneWll', type: 'number', def: '—', desc: '吊車額定荷重（kg）；不給時不檢查' },
  { name: 'conservative', type: 'boolean', def: 'true', desc: '三支以上吊索只算兩支受力' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄人' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const riggingCheckEvents = [
  { name: 'record', type: '(record: RigRecord)', def: '—', desc: '確認吊掛' },
  { name: 'reject', type: "('noLoad' | 'noSling' | 'angleTooLow' | 'slingExpired' | 'slingOverload' | 'craneOverload')", def: '—', desc: '檢查不通過' },
  { name: 'record() / reset()', type: 'function', def: '—', desc: '確認吊掛（通過回傳紀錄，否則 null）；清空輸入' },
  { name: 'result', type: 'RigResult', def: '—', desc: '{ bearingLegs, factor, tension, hookLoad, angleState }（ref 上的唯讀值）' },
]
const riggingCheckHelpers = [
  { name: 'RigRecord', type: '{ id, at, load, riggingWeight, legs, angle, sling, slingName, tension, utilization, hookLoad, note?, by? }', def: '—', desc: '一筆吊掛紀錄' },
  { name: 'rigCalc', type: '(plan, conservative?) => RigResult', def: '—', desc: 'plan 為 { load, riggingWeight?, legs, angle }' },
  { name: 'checkRig', type: '(plan, sling, { craneWll?, now?, conservative? }) => RigRejectKind | null', def: '—', desc: '吊掛前檢查' },
  { name: 'rigAngleState / rigBearingLegs / nextRigId', type: 'function', def: '—', desc: "'good' | 'caution' | 'poor' | 'invalid'；受力支數；下一個紀錄編號 RG-年月日-流水號" },
]
// ---- ChptFireWatch ----
const fireWatchSample = `<ChptFireWatch
  v-model="fireWatches"
  :duration="60"
  :interval="15"
  operator="工安 吳"
  @overdue="(w) => notify.supervisor(w)"
  @alarm="(w) => notify.emergency(w)"
/>`
const fireWatchProps = [
  { name: 'v-model', type: 'FwWatch[]', def: '[]', desc: '監視紀錄' },
  { name: 'duration', type: 'number', def: '60', desc: '監視分鐘數' },
  { name: 'interval', type: 'number', def: '15', desc: '巡查間隔分鐘數' },
  { name: 'grace', type: 'number', def: '2', desc: '每個間隔結束後的寬限分鐘數' },
  { name: 'operator', type: 'string', def: "''", desc: '操作人，記在監視與巡查紀錄上' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆已結案' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示狀態）' },
]
const fireWatchEvents = [
  { name: 'start', type: '(watch: FwWatch)', def: '—', desc: '開始監視' },
  { name: 'check', type: '(watch: FwWatch)', def: '—', desc: '巡查一次' },
  { name: 'overdue', type: '(watch: FwWatch)', def: '—', desc: '漏了巡查，每個間隔只發一次' },
  { name: 'alarm', type: '(watch: FwWatch)', def: '—', desc: '回報異常（watch.alarm.note 為說明）' },
  { name: 'close', type: '(watch: FwWatch)', def: '—', desc: '結案' },
  { name: 'reject', type: "('noLocation' | 'noWatcher' | 'alarmOpen' | 'notElapsed' | 'checksMissing' | 'closed')", def: '—', desc: '被擋下' },
  { name: 'start() / check() / restart() / raiseAlarm() / resolveAlarm() / close()', type: 'function', def: '—', desc: 'start({ location, watcher, permit? })；其餘以監視 id 操作' },
]
const fireWatchHelpers = [
  { name: 'FwWatch', type: '{ id, location, permit?, watcher, startedAt, checks, restarts, alarm?, closedAt?, by? }', def: '—', desc: '一筆監視' },
  { name: 'fwWindows / fwWindowCount', type: 'function', def: '—', desc: "各間隔狀態 'done' | 'open' | 'missed' | 'pending'；間隔數" },
  { name: 'fwState / fwNextDue', type: '(watch, now, opts?)', def: '—', desc: "'watching' | 'checkDue' | 'canClose' | 'alarm' | 'closed'；下次巡查截止時間" },
  { name: 'checkFwStart / checkFwClose / nextFwId', type: 'function', def: '—', desc: '開始與結案前檢查；下一個編號 FW-年月日-流水號' },
]
// ---- ChptForkliftCapacity ----
const forkliftCapacitySample = `<ChptForkliftCapacity
  v-model="lifts"
  :trucks="[
    {
      id: 'FD25-01', name: 'FD25', ratedLoad: 2500, ratedCenter: 500, axleToFace: 420,
      derate: [{ height: 3000, load: 2500 }, { height: 4500, load: 2000 }],
      attachments: [{ id: 'ss', name: '側移器', weight: 160, centerShift: 80 }],
    },
  ]"
/>`
const forkliftCapacityProps = [
  { name: 'v-model', type: 'FlRecord[]', def: '[]', desc: '搬運紀錄' },
  { name: 'trucks', type: 'FlTruck[]', def: '—', desc: '堆高機與標牌資料（必填）；只有一台時自動選取' },
  { name: 'nearLimit', type: 'number', def: '0.9', desc: '使用率超過這個比例時提醒接近上限' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄人' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const forkliftCapacityEvents = [
  { name: 'record', type: '(record: FlRecord)', def: '—', desc: '確認搬運' },
  { name: 'reject', type: "('noTruck' | 'noWeight' | 'noCenter' | 'tooHigh' | 'overload')", def: '—', desc: '檢查不通過' },
  { name: 'record() / reset()', type: 'function', def: '—', desc: '確認搬運（通過回傳紀錄，否則 null）；清空輸入（保留堆高機）' },
  { name: 'result', type: 'FlResult | null', def: '—', desc: '{ base, center, capacity, utilization, tooHigh }（ref 上的唯讀值）' },
]
const forkliftCapacityHelpers = [
  { name: 'FlTruck', type: '{ id, name, ratedLoad, ratedCenter?, axleToFace?, derate?, attachments? }', def: '—', desc: 'derate：{ height, load }[]；attachments：{ id, name, weight, centerShift }[]' },
  { name: 'flCapacity', type: '(truck, { weight, center, height?, attachment? }) => FlResult', def: '—', desc: '換算可用荷重' },
  { name: 'flBaseLoad / checkFlLift / nextFlId', type: 'function', def: '—', desc: '依高度取額定荷重；搬運前檢查；下一個紀錄編號 FL-年月日-流水號' },
]
// ---- ChptIlluminanceSurvey ----
const illuminanceSurveySample = `<ChptIlluminanceSurvey
  v-model="surveys"
  :areas="['組裝線 A', '外觀檢驗站']"
  :standards="[
    { id: 'assembly', label: '組裝作業', lux: 500, uniformity: 0.6 },
    { id: 'inspection', label: '外觀檢驗', lux: 1000, uniformity: 0.7 },
  ]"
  @fail="(s) => api.openTicket(s)"
/>`
const illuminanceSurveyProps = [
  { name: 'v-model', type: 'IlSurvey[]', def: '[]', desc: '量測紀錄' },
  { name: 'areas', type: 'string[]', def: '—', desc: '區域選項；不給時改為自由輸入' },
  { name: 'standards', type: 'IlStandard[]', def: '預設五類', desc: '作業類別：{ id, label, lux, uniformity }' },
  { name: 'grid', type: '2 | 3 | 4', def: '3', desc: '預設網格（每邊點數），量測時可切換' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄人' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const illuminanceSurveyEvents = [
  { name: 'record', type: '(survey: IlSurvey)', def: '—', desc: '記錄一筆量測' },
  { name: 'fail', type: '(survey: IlSurvey)', def: '—', desc: '記錄的量測不符合要求' },
  { name: 'reject', type: "('noArea' | 'noStandard' | 'incomplete')", def: '—', desc: '欄位不完整' },
  { name: 'setValue() / record() / reset()', type: 'function', def: '—', desc: 'setValue(index, lux) 依左上往右、往下的順序填值；record() 成功回傳紀錄，否則 null' },
  { name: 'result', type: 'IlResult', def: '—', desc: '{ avg, min, max, uniformity, avgOk, uniformityOk, pass, low }（ref 上的唯讀值）' },
]
const illuminanceSurveyHelpers = [
  { name: 'IlSurvey', type: '{ id, at, area, standard, rows, cols, values, avg, min, uniformity, pass, note?, by? }', def: '—', desc: '一筆量測' },
  { name: 'ilStats / ilEvaluate', type: 'function', def: '—', desc: '平均、最低、最高、均勻度；與要求比對並列出低於要求的點' },
  { name: 'checkIlSurvey / DEFAULT_IL_STANDARDS / nextIlId', type: '—', def: '—', desc: '記錄前檢查；預設類別；下一個編號 IL-年月日-流水號' },
]
// ---- ChptColdStress ----
const coldStressSample = `<ChptColdStress
  v-model="coldLog"
  v-model:temperature="freezer.temp"
  v-model:wind="freezer.airflow"
  @overdue="(e) => notify.leader(e.person)"
/>`
const coldStressProps = [
  { name: 'v-model', type: 'ColdEntry[]', def: '[]', desc: '進出紀錄' },
  { name: 'v-model:temperature', type: 'number', def: '-25', desc: '氣溫 °C' },
  { name: 'v-model:wind', type: 'number', def: '0', desc: '風速 km/h，含風扇、車輛移動造成的氣流' },
  { name: 'warmupMinutes', type: 'number', def: '10', desc: '出冷區後的暖身分鐘數' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄人' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示狀態）' },
]
const coldStressEvents = [
  { name: 'enter', type: '(entry: ColdEntry)', def: '—', desc: '進入冷區' },
  { name: 'exit', type: '(entry: ColdEntry)', def: '—', desc: '離開冷區' },
  { name: 'overdue', type: '(entry: ColdEntry)', def: '—', desc: '超過每段最長作業時間，每次進入只發一次' },
  { name: 'reject', type: "('noPerson' | 'cease' | 'inside' | 'warmingUp' | 'notInside', person)", def: '—', desc: '被擋下' },
  { name: 'enter() / exit()', type: 'function', def: '—', desc: 'enter(person?) 不給時用輸入框；exit(person)' },
  { name: 'schedule / windChill', type: 'ColdSchedule / number', def: '—', desc: '目前作息與風寒溫度（ref 上的唯讀值）' },
]
const coldStressHelpers = [
  { name: 'ColdEntry', type: '{ id, person, at, out?, maxWork, by? }', def: '—', desc: '一筆進出紀錄；maxWork 為進入時的每段最長分鐘數' },
  { name: 'windChill / coldRisk', type: 'function', def: '—', desc: "風寒溫度；'low' | 'moderate' | 'high' | 'veryHigh' | 'severe' | 'extreme'" },
  { name: 'coldSchedule', type: '(temp, windKmh) => ColdSchedule', def: '—', desc: '{ step, maxWork, breaks, cease }' },
  { name: 'checkColdEnter / coldInside / coldWarmupLeft / nextColdId', type: 'function', def: '—', desc: '進入前檢查；冷區內的人；暖身剩餘毫秒；下一個編號 CW-年月日-流水號' },
]
// ---- ChptRespiratorFit ----
const respiratorFitSample = `<ChptRespiratorFit
  v-model="fitTests"
  :masks="respirators"
  :retest-months="12"
  operator="工安 李"
  @fail="(r) => notify.supervisor(r.person)"
/>`
const respiratorFitProps = [
  { name: 'v-model', type: 'FitRecord[]', def: '[]', desc: '測試紀錄' },
  { name: 'masks', type: 'FitMask[]', def: '—', desc: "面體型號 { id, name, type: 'halfMask' | 'fullFace', sizes? }" },
  { name: 'exercises', type: 'FitExercise[]', def: '預設 8 個動作', desc: '{ id, label, excluded? }；excluded 不列入整體計算' },
  { name: 'passLevels', type: 'Partial<Record<FitMaskType, number>>', def: '{}', desc: '覆寫通過門檻（預設半面體 100、全面體 500）' },
  { name: 'retestMonths', type: 'number', def: '12', desc: '合格後幾個月要重測' },
  { name: 'operator', type: 'string', def: "''", desc: '測試人員' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示紀錄）' },
]
const respiratorFitEvents = [
  { name: 'record', type: '(record: FitRecord)', def: '—', desc: '記錄一次測試（合格或不合格都會發出）' },
  { name: 'fail', type: '(record: FitRecord)', def: '—', desc: '測試不合格' },
  { name: 'reject', type: "('noPerson' | 'noMask' | 'incomplete')", def: '—', desc: '欄位不完整' },
  { name: 'setFactor() / record() / reset()', type: 'function', def: '—', desc: 'setFactor(exerciseId, value)；record() 回傳紀錄或 null；reset() 清除數值' },
  { name: 'overall', type: 'number | null', def: '—', desc: '目前的整體密合係數（ref 上的唯讀值）' },
]
const respiratorFitHelpers = [
  { name: 'FitRecord', type: '{ id, at, person, mask, maskName, maskType, size?, factors, overall, pass, nextDue?, by? }', def: '—', desc: '一筆測試紀錄' },
  { name: 'fitOverall', type: '(exercises, factors) => number | null', def: '—', desc: '整體密合係數（調和平均），有動作沒填時為 null' },
  { name: 'fitStatus', type: '(records, person, now, soonDays = 30)', def: '—', desc: "{ status: 'none' | 'valid' | 'dueSoon' | 'expired' | 'failed', latest? }" },
  { name: 'checkFitTest / fitAddMonths / nextFitId', type: 'function', def: '—', desc: '記錄前檢查；加月份（月底對齊）；下一個編號 FT-年月日-流水號' },
  { name: 'DEFAULT_FIT_EXERCISES / DEFAULT_FIT_PASS', type: 'const', def: '—', desc: '預設動作 id 與門檻' },
]
// ---- ChptChemExposure ----
const chemExposureSample = `<ChptChemExposure
  v-model="samples"
  :chemicals="[{ id: 'toluene', name: '甲苯', pel: 100, stel: 125 }]"
  additive
  @exceed="(r) => notify.ehs(r.chemical.name)"
/>`
const chemExposureProps = [
  { name: 'v-model', type: 'ChemSample[]', def: '[]', desc: '採樣紀錄' },
  { name: 'chemicals', type: 'ChemLimit[]', def: '—', desc: '化學品 { id, name, pel, stel?, ceiling?, unit? }，unit 預設 ppm' },
  { name: 'additive', type: 'boolean', def: 'false', desc: '各化學品有相加效應，顯示 Σ(TWA ÷ PEL)' },
  { name: 'averagingMinutes', type: 'number', def: '480', desc: '時量平均的分母（分鐘）' },
  { name: 'shiftMinutes', type: 'number', def: '480', desc: '單一化學品累計採樣上限' },
  { name: 'actionRatio', type: 'number', def: '0.5', desc: '行動基準（TWA ÷ PEL）' },
  { name: 'operator', type: 'string', def: "''", desc: '採樣人員' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示結果）' },
]
const chemExposureEvents = [
  { name: 'add', type: '(sample: ChemSample)', def: '—', desc: '新增一筆採樣' },
  { name: 'remove', type: '(sample: ChemSample)', def: '—', desc: '刪除一筆採樣' },
  { name: 'exceed', type: '(result: ChemResult)', def: '—', desc: '某化學品由未超標轉為超標' },
  { name: 'reject', type: "('noChemical' | 'noConc' | 'noMinutes' | 'overShift')", def: '—', desc: '欄位不完整或累計超過一個班' },
  { name: 'add() / remove(id)', type: 'function', def: '—', desc: '新增（用表單的值）或刪除採樣' },
  { name: 'results / mixture', type: 'ChemResult[] / number', def: '—', desc: '各化學品結果與相加效應指數（ref 上的唯讀值）' },
]
const chemExposureHelpers = [
  { name: 'ChemSample', type: '{ id, chemical, conc, minutes, at, by? }', def: '—', desc: '一筆採樣' },
  { name: 'ChemResult', type: '{ chemical, minutes, twa, ratio, peak, stelOver, ceilingOver, level }', def: '—', desc: "level 為 'ok' | 'action' | 'over'" },
  { name: 'chemResult / chemMixture / chemLevel', type: 'function', def: '—', desc: '單一化學品結果；相加效應指數；判斷等級' },
  { name: 'checkChemSample / nextChemId', type: 'function', def: '—', desc: '新增前檢查；下一個編號 CE-年月日-流水號' },
]
// ---- ChptSafetyDistance ----
const safetyDistanceSample = `<ChptSafetyDistance
  v-model="checks"
  :initial="{ machine: 'P-03', lightCurtainMs: 12, stopMs: 210, resolution: 30 }"
  :stop-factor="1.1"
  @fail="(r) => lockMachine(r.machine)"
/>`
const safetyDistanceProps = [
  { name: 'v-model', type: 'SdRecord[]', def: '[]', desc: '確認紀錄' },
  { name: 'initial', type: 'Partial<SdInput> & { machine?, actual? }', def: '{}', desc: '初始輸入值' },
  { name: 'stopFactor', type: 'number', def: '1', desc: '停止時間餘裕係數' },
  { name: 'operator', type: 'string', def: "''", desc: '確認人員' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不能記錄）' },
]
const safetyDistanceEvents = [
  { name: 'record', type: '(record: SdRecord)', def: '—', desc: '記錄一次確認（合格或不合格都會發出）' },
  { name: 'fail', type: '(record: SdRecord)', def: '—', desc: '安裝距離不足或條件不符' },
  { name: 'reject', type: "('noMachine' | 'noTime' | 'noResolution' | 'noHeight' | 'noActual')", def: '—', desc: '欄位不完整' },
  { name: 'record()', type: 'function', def: '—', desc: '記錄並回傳紀錄或 null' },
  { name: 'result / issues', type: 'SdResult | null / SdIssue[]', def: '—', desc: '目前計算結果與問題（ref 上的唯讀值）' },
]
const safetyDistanceHelpers = [
  { name: 'SdInput', type: '{ approach, lightCurtainMs, stopMs, stopFactor?, resolution, height? }', def: '—', desc: "approach 為 'normal' | 'parallel'" },
  { name: 'safetyDistance', type: '(input) => SdResult', def: '—', desc: '{ totalMs, k, c, distance, maxResolution?, clamped? }' },
  { name: 'sdIssues', type: '(input, result, actual?) => SdIssue[]', def: '—', desc: "'tooClose' | 'resolutionTooCoarse' | 'heightOutOfRange'" },
  { name: 'sdMaxStopMs / checkSdInput / nextSdId', type: 'function', def: '—', desc: '給定距離可接受的最長停止時間；輸入檢查；下一個編號 SD-年月日-流水號' },
]
// ---- ChptFallClearance ----
const fallClearanceSample = `<ChptFallClearance
  v-model="assessments"
  :initial="{ location: 'M2 東側', anchorHeight: 1, lanyard: 1.8, available: 4.5 }"
  @fail="(r) => permit.block(r.location)"
/>`
const fallClearanceProps = [
  { name: 'v-model', type: 'FallRecord[]', def: '[]', desc: '評估紀錄' },
  { name: 'initial', type: 'Partial<FallInput> & { location?, worker?, available? }', def: '{}', desc: '初始輸入值' },
  { name: 'dRing', type: 'number', def: '1.5', desc: 'D 環離腳底高度 m' },
  { name: 'stretch', type: 'number', def: '0.3', desc: '背帶伸長 m' },
  { name: 'margin', type: 'number', def: '1', desc: '安全餘裕 m' },
  { name: 'deceleration', type: 'number', def: '—', desc: '緩衝伸長 m；不給時緩衝繫索 1.07、自動捲揚式 0.6' },
  { name: 'operator', type: 'string', def: "''", desc: '評估人員' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不能記錄）' },
]
const fallClearanceEvents = [
  { name: 'record', type: '(record: FallRecord)', def: '—', desc: '記錄一次評估（合格或不合格都會發出）' },
  { name: 'fail', type: '(record: FallRecord)', def: '—', desc: '自由落下過長或淨空不足' },
  { name: 'reject', type: "('noLocation' | 'noAnchor' | 'noLanyard' | 'noAvailable')", def: '—', desc: '欄位不完整' },
  { name: 'record()', type: 'function', def: '—', desc: '記錄並回傳紀錄或 null' },
  { name: 'result / issues', type: 'FallResult | null / FallIssue[]', def: '—', desc: '目前計算結果與問題（ref 上的唯讀值）' },
]
const fallClearanceHelpers = [
  { name: 'FallInput', type: '{ device, anchorHeight, lanyard?, deceleration?, srlFreeFall?, dRing?, stretch?, margin?, offset? }', def: '—', desc: "device 為 'lanyard' | 'srl'" },
  { name: 'fallClearance', type: '(input) => FallResult', def: '—', desc: '{ freeFall, deceleration, stretch, margin, swing, required }' },
  { name: 'fallIssues', type: '(input, result, available?) => FallIssue[]', def: '—', desc: "'freeFallOver' | 'insufficient' 為不合格；'anchorBelowDRing' | 'swing' 為警示" },
  { name: 'checkFallInput / nextFallId', type: 'function', def: '—', desc: '輸入檢查；下一個編號 FC-年月日-流水號' },
]
// ---- ChptEyewashCheck ----
const eyewashCheckSample = `<ChptEyewashCheck
  v-model="checks"
  :stations="[{ id: 'EW-01', name: '洗眼器 EW-01', kind: 'eyewash' }]"
  @fail="(r) => maintenance.open(r.station)"
  @overdue="(s) => notify.ehs(s.name)"
/>`
const eyewashCheckProps = [
  { name: 'v-model', type: 'EwRecord[]', def: '[]', desc: '檢查紀錄' },
  { name: 'stations', type: 'EwStation[]', def: '—', desc: "{ id, name, kind: 'eyewash' | 'shower' | 'combo', location? }" },
  { name: 'intervalDays', type: 'number', def: '7', desc: '檢查週期（天）' },
  { name: 'operator', type: 'string', def: "''", desc: '檢查人員' },
  { name: 'recentCount', type: 'number', def: '3', desc: '每站顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示狀態）' },
]
const eyewashCheckEvents = [
  { name: 'record', type: '(record: EwRecord)', def: '—', desc: '記錄一次檢查（合格或不合格都會發出）' },
  { name: 'fail', type: '(record: EwRecord)', def: '—', desc: '檢查不合格' },
  { name: 'overdue', type: '(station: EwStation)', def: '—', desc: '某站逾期未檢查，每次逾期只發一次' },
  { name: 'reject', type: "('noStation' | 'unchecked')", def: '—', desc: '沒選站或還有項目沒勾選' },
  { name: 'pick(id) / record()', type: 'function', def: '—', desc: '選擇要檢查的站；記錄並回傳紀錄或 null' },
]
const eyewashCheckHelpers = [
  { name: 'EwRecord', type: '{ id, at, station, failed, temp?, flow?, pass, note?, by? }', def: '—', desc: 'failed 為未通過的項目' },
  { name: 'EW_ITEMS', type: 'const', def: '—', desc: "'activated' | 'clearWater' | 'unobstructed' | 'signage' | 'covers' | 'noLeak'" },
  { name: 'ewStatus', type: '(records, station, now, intervalDays = 7)', def: '—', desc: "{ status: 'never' | 'ok' | 'dueSoon' | 'overdue' | 'failed', latest?, due? }" },
  { name: 'ewMeasureIssues / checkEwRecord / nextEwId', type: 'function', def: '—', desc: '水溫與流量問題；記錄前檢查；下一個編號 EW-年月日-流水號' },
  { name: 'EW_TEMP / EW_MIN_FLOW', type: 'const', def: '—', desc: '水溫範圍；各類型最低流量 L/min' },
]
// ---- ChptHoodVelocity ----
const hoodVelocitySample = `<ChptHoodVelocity
  v-model="measurements"
  :initial="{ hood: '調漆台 1 號', type: 'enclosing', standard: 'organic', width: 1.2, height: 0.6 }"
  @fail="(r) => maintenance.open(r.hood)"
/>`
const hoodVelocityProps = [
  { name: 'v-model', type: 'HoodRecord[]', def: '[]', desc: '量測紀錄' },
  { name: 'required', type: 'Partial<Record<HoodStandard, Partial<Record<HoodType, number>>>>', def: '{}', desc: '覆寫控制風速 m/s' },
  { name: 'initial', type: '{ hood?, type?, standard?, width?, height?, points? }', def: '{}', desc: '初始值；points 為 1、4、6 或 9' },
  { name: 'operator', type: 'string', def: "''", desc: '量測人員' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（只顯示紀錄）' },
]
const hoodVelocityEvents = [
  { name: 'record', type: '(record: HoodRecord)', def: '—', desc: '記錄一次量測（合格或不合格都會發出）' },
  { name: 'fail', type: '(record: HoodRecord)', def: '—', desc: '最低風速未達控制風速' },
  { name: 'reject', type: "('noHood' | 'incomplete')", def: '—', desc: '欄位不完整' },
  { name: 'setPoint(i, v) / record() / reset()', type: 'function', def: '—', desc: '填某一點風速；記錄並回傳紀錄或 null；清空數值' },
  { name: 'stats', type: 'HoodStats | null', def: '—', desc: '{ n, avg, min, max, flow }（ref 上的唯讀值）' },
]
const hoodVelocityHelpers = [
  { name: 'HoodRecord', type: '{ id, at, hood, type, standard, required, points, width?, height?, avg, min, flow, pass, by? }', def: '—', desc: "type 為 'enclosing' | 'side' | 'down' | 'up'" },
  { name: 'HOOD_REQUIRED', type: 'Record<HoodStandard, Record<HoodType, number>>', def: '—', desc: "預設控制風速；standard 為 'organic' | 'specificGas' | 'particulate'" },
  { name: 'hoodStats / hoodPass / hoodLowPoints', type: 'function', def: '—', desc: '統計；最低風速是否達標；低於門檻的點位' },
  { name: 'checkHoodRecord / nextHoodId', type: 'function', def: '—', desc: '記錄前檢查；下一個編號 HV-年月日-流水號' },
]
// ---- ChptStackStrength ----
const stackStrengthSample = `<ChptStackStrength
  v-model="assessments"
  :initial="{ sku: 'CTN-4030', length: 400, width: 300, caliper: 4, ect: 7, weight: 12, layers: 6 }"
  :safety="1.5"
  @fail="(r) => notify.packaging(r.sku)"
/>`
const stackStrengthProps = [
  { name: 'v-model', type: 'StackRecord[]', def: '[]', desc: '評估紀錄' },
  { name: 'initial', type: 'Partial<StackInput> & { sku? }', def: '{}', desc: '初始輸入值；有 measuredBct 時預設用實測值' },
  { name: 'safety', type: 'number', def: '1.5', desc: '安全係數：有效強度至少要是底箱承重的幾倍' },
  { name: 'operator', type: 'string', def: "''", desc: '評估人員' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不能記錄）' },
]
const stackStrengthEvents = [
  { name: 'record', type: '(record: StackRecord)', def: '—', desc: '記錄一次評估（合格或不合格都會發出）' },
  { name: 'fail', type: '(record: StackRecord)', def: '—', desc: '預計層數超過可堆層數' },
  { name: 'reject', type: "('noSku' | 'noBox' | 'noBoard' | 'noWeight' | 'noLayers')", def: '—', desc: '欄位不完整' },
  { name: 'record()', type: 'function', def: '—', desc: '記錄並回傳紀錄或 null' },
  { name: 'result', type: 'StackResult | null', def: '—', desc: '目前計算結果（ref 上的唯讀值）' },
]
const stackStrengthHelpers = [
  { name: 'StackInput', type: '{ length, width, caliper, ect, measuredBct?, weight, layers, days?, humidity?, pattern?, overhang?, safety? }', def: '—', desc: "pattern 為 'column' | 'interlock'" },
  { name: 'StackResult', type: '{ bct, factors, effective, load, ratio, maxLayers, pass }', def: '—', desc: '強度單位 N' },
  { name: 'stackStrength / mckeeBct / stackFactors', type: 'function', def: '—', desc: '計算結果；McKee 抗壓強度；環境係數' },
  { name: 'checkStackInput / nextStackId', type: 'function', def: '—', desc: '輸入檢查；下一個編號 SS-年月日-流水號' },
]
// ---- ChptWindStop ----
const windStopSample = `<ChptWindStop
  v-model="readings"
  :limits="{ stop: 10, gust: 15 }"
  operator="吊掛 林"
  @stop="(s) => broadcast.stopLifting(s.trigger)"
  @resume="broadcast.resume()"
/>`
const windStopProps = [
  { name: 'v-model', type: 'WindReading[]', def: '[]', desc: '風速讀值' },
  { name: 'limits', type: 'Partial<WindLimits>', def: '{}', desc: '覆寫管制值：caution / stop / gust（m/s）、window / hold / stale（分鐘）' },
  { name: 'operator', type: 'string', def: "''", desc: '記錄人員，寫入 by' },
  { name: 'recentCount', type: 'number', def: '6', desc: '顯示最近幾筆' },
  { name: 'tick', type: 'number', def: '30000', desc: '重新判斷狀態的間隔（毫秒）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（隱藏輸入表單）' },
]
const windStopEvents = [
  { name: 'add', type: '(reading: WindReading)', def: '—', desc: '新增一筆讀值' },
  { name: 'stop', type: '(status: WindStatus)', def: '—', desc: '狀態進入停工；status.trigger 為 gust 或 average' },
  { name: 'resume', type: '(status: WindStatus)', def: '—', desc: '停工解除' },
  { name: 'reject', type: "('noSpeed' | 'gustBelowSpeed')", def: '—', desc: '沒有風速或瞬間風速小於平均' },
  { name: 'add(speed?, gust?)', type: 'function', def: '—', desc: '新增讀值並回傳；不帶參數時用表單欄位' },
  { name: 'status', type: 'WindStatus', def: '—', desc: '目前狀態（ref 上的唯讀值）' },
]
const windStopHelpers = [
  { name: 'WindReading', type: '{ id, at, speed, gust?, by? }', def: '—', desc: '風速單位 m/s' },
  { name: 'WindStatus', type: '{ state, avg, peak, latest?, lastTrigger?, trigger?, resumeAt? }', def: '—', desc: "state 為 'noData' | 'normal' | 'caution' | 'stop'" },
  { name: 'WIND_LIMITS', type: 'WindLimits', def: '{ caution: 7, stop: 10, gust: 15, window: 10, hold: 10, stale: 15 }', desc: '預設管制值' },
  { name: 'windStatus / windAverage', type: 'function', def: '—', desc: '某時間點的狀態；時間窗平均風速' },
  { name: 'checkWindReading / nextWindId', type: 'function', def: '—', desc: '輸入檢查；下一個編號 WD-年月日-流水號' },
]
// ---- ChptGroundResistance ----
const groundResistanceSample = `<ChptGroundResistance
  v-model="tests"
  :points="[
    { id: 'P1', name: '配電盤 A', kind: 'type3' },
    { id: 'P2', name: '屋頂避雷針', kind: 'lightning' },
  ]"
  :interval-days="365"
  @fail="(t) => openWorkOrder(t.pointId)"
/>`
const groundResistanceProps = [
  { name: 'points', type: 'GroundPoint[]', def: '—', desc: "接地點 { id, name, kind, limit? }；kind 為 'special' | 'type1' | 'type2' | 'type3' | 'lightning'" },
  { name: 'v-model', type: 'GroundTest[]', def: '[]', desc: '量測紀錄' },
  { name: 'tolerance', type: 'number', def: '5', desc: '52% / 72% 讀值容許偏離 62% 讀值的百分比' },
  { name: 'intervalDays', type: 'number', def: '365', desc: '定期量測間隔（天）' },
  { name: 'soonDays', type: 'number', def: '30', desc: '到期前幾天標示即將到期' },
  { name: 'operator', type: 'string', def: "''", desc: '量測人員，寫入 by' },
  { name: 'recentCount', type: 'number', def: '5', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不能選擇與記錄）' },
]
const groundResistanceEvents = [
  { name: 'record', type: '(test: GroundTest)', def: '—', desc: '記錄一次有效量測（合格或不合格都會發出）' },
  { name: 'fail', type: '(test: GroundTest)', def: '—', desc: '接地電阻超過上限' },
  { name: 'reject', type: "('noPoint' | 'noReadings' | 'unstable')", def: '—', desc: '未選接地點、讀值不齊或三點讀值差異過大' },
  { name: 'record()', type: 'function', def: '—', desc: '記錄並回傳紀錄或 null' },
  { name: 'select(id) / setReadings(r)', type: 'function', def: '—', desc: '切換接地點；直接填入讀值（可串接量測儀器）' },
  { name: 'evaluation', type: 'GroundEvaluation | null', def: '—', desc: '目前判定結果（ref 上的唯讀值）' },
]
const groundResistanceHelpers = [
  { name: 'GroundTest', type: '{ id, pointId, at, readings, limit, resistance, spread, valid, pass, by? }', def: '—', desc: 'readings 為 { r52, r62, r72 }，單位 Ω' },
  { name: 'GROUND_LIMITS', type: 'Record<GroundKind, number>', def: '{ special: 10, type1: 25, type2: 50, type3: 100, lightning: 10 }', desc: '各接地種類上限' },
  { name: 'groundEvaluate / groundSpread / groundLimit', type: 'function', def: '—', desc: '判定結果；讀值差異百分比；接地點上限' },
  { name: 'groundDue / latestGroundTests', type: 'function', def: '—', desc: '到期狀態 never / ok / soon / overdue；每個接地點最近一次紀錄' },
  { name: 'checkGroundReadings / nextGroundTestId', type: 'function', def: '—', desc: '讀值檢查；下一個編號 GR-年月日-流水號' },
]
// ---- ChptLeakTest ----
const leakTestSample = `<ChptLeakTest
  v-model="records"
  :volume="250"
  :seconds="10"
  :limit="5"
  :fill="300"
  @fail="(r) => ngBin.open(r.serial)"
/>`
const leakTestProps = [
  { name: 'v-model', type: 'LeakRecord[]', def: '[]', desc: '測試紀錄' },
  { name: 'volume', type: 'number', def: '—', desc: '測試容積 mL（工件內部 + 治具管路），畫面上可修改' },
  { name: 'seconds', type: 'number', def: '10', desc: '測試時間（秒）' },
  { name: 'limit', type: 'number', def: '5', desc: '洩漏率上限 sccm' },
  { name: 'fill', type: 'number', def: '—', desc: '填充壓力 kPa；設定後才判斷大漏' },
  { name: 'grossPct', type: 'number', def: '10', desc: '起始壓力低於填充壓力多少百分比判為大漏' },
  { name: 'operator', type: 'string', def: "''", desc: '測試站或人員，寫入 by' },
  { name: 'recentCount', type: 'number', def: '6', desc: '顯示最近幾筆' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不能記錄）' },
]
const leakTestEvents = [
  { name: 'record', type: '(record: LeakRecord)', def: '—', desc: '記錄一次測試（合格或不合格都會發出）' },
  { name: 'fail', type: '(record: LeakRecord)', def: '—', desc: '洩漏或大漏' },
  { name: 'reject', type: "('noSerial' | 'noConditions' | 'noReadings' | 'pressureRise')", def: '—', desc: '欄位不完整或結束壓力高於起始壓力' },
  { name: 'record()', type: 'function', def: '—', desc: '記錄並回傳紀錄或 null' },
  { name: 'setReadings(r)', type: 'function', def: '—', desc: '帶入 { serial?, p1?, p2? }，可串接測漏儀' },
  { name: 'result', type: 'LeakResult | null', def: '—', desc: '目前判定結果（ref 上的唯讀值）' },
]
const leakTestHelpers = [
  { name: 'LeakResult', type: '{ dp, rate, maxDp, verdict }', def: '—', desc: "verdict 為 'pass' | 'fail' | 'gross'；壓力 kPa、洩漏率 sccm" },
  { name: 'leakRate / leakMaxDrop', type: 'function', def: '—', desc: '洩漏率；上限對應的允許壓降' },
  { name: 'leakEvaluate / checkLeakInput', type: 'function', def: '—', desc: '判定結果；欄位檢查' },
  { name: 'leakSummary / nextLeakId', type: 'function', def: '—', desc: '統計良率；下一個編號 LK-年月日-流水號' },
]
// ---- ChptAirLeakCost ----
const airLeakCostSample = `<ChptAirLeakCost
  v-model="leaks"
  :settings="{ pressure: 7, specificPower: 6.5, hours: 8000, price: 3.5 }"
  currency="NT$"
  @add="(l) => maintenance.createTicket(l.tag, l.location)"
/>`
const airLeakCostProps = [
  { name: 'v-model', type: 'AirLeak[]', def: '[]', desc: '洩漏清單' },
  { name: 'settings', type: 'Partial<AirLeakSettings>', def: '{}', desc: '初始設定 { pressure (bar), specificPower, hours, price, cd }；未給的用 AIR_LEAK_DEFAULTS' },
  { name: 'currency', type: 'string', def: "'$'", desc: '金額前綴符號' },
  { name: 'tagPrefix', type: 'string', def: "'AL-'", desc: '吊牌編號前綴' },
  { name: 'operator', type: 'string', def: "''", desc: '登記人員，寫入 by' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（隱藏表單與修復按鈕）' },
]
const airLeakCostEvents = [
  { name: 'add', type: '(leak: AirLeak)', def: '—', desc: '登記一處洩漏' },
  { name: 'fix', type: '(leak: AirLeak)', def: '—', desc: '標記修復（寫入 fixedAt）' },
  { name: 'reject', type: "('noLocation' | 'noSize' | 'notFound' | 'alreadyFixed')", def: '—', desc: '欄位不完整、找不到吊牌或已修復' },
  { name: 'add(input?)', type: 'function', def: '—', desc: '登記 { location, diameter, pressure? } 並回傳；不帶參數時用表單欄位' },
  { name: 'fix(tag)', type: 'function', def: '—', desc: '標記修復並回傳或 null' },
  { name: 'totals', type: 'AirLeakTotals', def: '—', desc: '未修與已修合計（ref 上的唯讀值）' },
]
const airLeakCostHelpers = [
  { name: 'AirLeak', type: '{ id, tag, location, diameter, pressure?, foundAt, fixedAt?, by? }', def: '—', desc: '孔徑 mm、壓力 bar（錶壓）' },
  { name: 'AIR_LEAK_DEFAULTS', type: 'AirLeakSettings', def: '{ pressure: 7, specificPower: 6.5, hours: 8000, price: 3.5, cd: 0.65 }', desc: '預設設定' },
  { name: 'airLeakFlow / airLeakCost / airLeakOf', type: 'function', def: '—', desc: '孔口流量 L/min；由流量換算 kW、kWh、成本；單一洩漏的成本' },
  { name: 'airLeakTotals / checkAirLeak / nextAirLeakTag', type: 'function', def: '—', desc: '未修與已修合計；輸入檢查；下一個吊牌編號' },
]
// ---- ChptHearingShift ----
const hearingShiftSample = `<ChptHearingShift
  v-model="tests"
  :sts-db="10"
  :recordable-db="25"
  operator="職護"
  @sts="(t) => clinic.scheduleRetest(t.person, 30)"
/>`
const hearingShiftProps = [
  { name: 'v-model', type: 'HearingTest[]', def: '[]', desc: '聽力檢查紀錄' },
  { name: 'stsDb', type: 'number', def: '10', desc: '閾值偏移標準：2k／3k／4k 平均升高 dB' },
  { name: 'recordableDb', type: 'number', def: '25', desc: '需記錄門檻：偏移且目前 2k／3k／4k 平均達此值' },
  { name: 'operator', type: 'string', def: "''", desc: '檢查人員，寫入 by' },
  { name: 'recentCount', type: 'number', def: '6', desc: '最近檢查顯示筆數' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不能記錄）' },
]
const hearingShiftEvents = [
  { name: 'record', type: '(test: HearingTest)', def: '—', desc: '記錄一次檢查' },
  { name: 'sts', type: '(test: HearingTest)', def: '—', desc: '本次為閾值偏移（緊接在 record 之後）' },
  { name: 'reject', type: "('noPerson' | 'incomplete' | 'outOfRange')", def: '—', desc: '未填人員、2k／3k／4k 不齊或超出 -10 ~ 120 dB' },
  { name: 'record()', type: 'function', def: '—', desc: '以目前欄位記錄並回傳，失敗回傳 null' },
  { name: 'setLevels()', type: '(ear, values, person?) => void', def: '—', desc: '填入某耳各頻率聽閾，可同時指定人員（串接聽力檢查儀）' },
  { name: 'shift', type: 'HearingShiftResult | null', def: '—', desc: '目前輸入與基準的比較（ref 上的唯讀值）' },
]
const hearingShiftHelpers = [
  { name: 'HearingTest', type: '{ id, person, at, audiogram, baseline?, shift?, by? }', def: '—', desc: 'audiogram 為 { right, left }，各為頻率 → dB HL' },
  { name: 'HEARING_FREQS / STS_FREQS / EARS', type: 'const', def: '—', desc: '500 ~ 8000 Hz；判斷用 2000、3000、4000 Hz；右耳、左耳' },
  { name: 'hearingShift(baseline, current, { sts, recordable })', type: 'function', def: '—', desc: '兩耳的基準平均、本次平均、升高值與是否偏移／需記錄' },
  { name: 'stsAverage / hearingBaseline / checkAudiogram / nextHearingId', type: 'function', def: '—', desc: '2k／3k／4k 平均；某人目前的基準；輸入檢查；下一個檢查編號' },
]
// ---- ChptMusterRoll ----
const musterRollSample = `<ChptMusterRoll
  v-model="drills"
  :roster="accessControl.onSite"
  :points="['東側停車場', '南門廣場']"
  :target-minutes="5"
  @end="(d, s) => s.missing && rescue.dispatch(d)"
/>`
const musterRollProps = [
  { name: 'v-model', type: 'MusterDrill[]', def: '[]', desc: '疏散紀錄；最後一筆沒有 endedAt 的即進行中' },
  { name: 'roster', type: 'MusterPerson[]', def: '[]', desc: '目前在場名單 { id, name, area? }，開始時複製到紀錄' },
  { name: 'points', type: 'string[]', def: '[]', desc: '集合點選項；有值時顯示選單並寫入確認紀錄' },
  { name: 'targetMinutes', type: 'number', def: '5', desc: '目標完成分鐘數，超過仍有人未到時轉為紅色' },
  { name: 'operator', type: 'string', def: "''", desc: '點名人員，寫入每筆確認的 by' },
  { name: 'tick', type: 'number', def: '1000', desc: '計時更新間隔 ms' },
  { name: 'historyCount', type: 'number', def: '5', desc: '疏散紀錄顯示筆數' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const musterRollEvents = [
  { name: 'start', type: '(drill: MusterDrill)', def: '—', desc: '開始疏散點名' },
  { name: 'mark', type: '(person, mark, drill)', def: '—', desc: '確認一人到達（safe）或不在場（away）' },
  { name: 'undo', type: '(person, drill)', def: '—', desc: '復原一筆確認' },
  { name: 'end', type: '(drill, summary: MusterSummary)', def: '—', desc: '結束點名；summary.missing 為仍未確認的人數' },
  { name: 'reject', type: "('noRoster' | 'notStarted' | 'notFound' | 'ambiguous' | 'already')", def: '—', desc: '沒有名單、未開始、找不到、符合多人或重複確認' },
  { name: 'start(reason?)', type: 'function', def: '—', desc: '開始並回傳紀錄；已在進行中時回傳該筆' },
  { name: 'mark()', type: '(query, status?) => MusterMark | null', def: '—', desc: "以工號或姓名確認，status 預設 'safe'" },
  { name: 'undo(id) / end()', type: 'function', def: '—', desc: '復原確認；結束點名並回傳統計' },
  { name: 'summary', type: 'MusterSummary', def: '—', desc: '進行中的統計（ref 上的唯讀值）' },
]
const musterRollHelpers = [
  { name: 'MusterDrill', type: '{ id, startedAt, endedAt?, roster, marks, drill?, reason? }', def: '—', desc: 'marks 以人員 id 對應 { status, at, point?, by? }' },
  { name: 'musterSummary(drill)', type: 'function', def: '—', desc: '{ total, safe, away, missing, ratio, done, clearMs }' },
  { name: 'findMusterPerson / missingByArea', type: 'function', def: '—', desc: '依工號或姓名找人；未到人員依區域分組' },
  { name: 'musterStatus / musterElapsed / nextMusterId', type: 'function', def: '—', desc: '某人狀態；經過時間 mm:ss；下一個紀錄編號' },
]
// ---- ChptLadderSetup ----
const ladderSetupSample = `<ChptLadderSetup
  v-model="checks"
  :limits="{ minAngle: 70, maxAngle: 80, extension: 1 }"
  operator="工務"
  @unsafe="(c) => notify.supervisor(c.location, c.issues)"
/>`
const ladderSetupProps = [
  { name: 'v-model', type: 'LadderCheck[]', def: '[]', desc: '點檢紀錄' },
  { name: 'limits', type: 'Partial<LadderLimits>', def: '{}', desc: '{ minAngle, maxAngle, extension }；未給的用 LADDER_LIMITS（70°、80°、1 m）' },
  { name: 'operator', type: 'string', def: "''", desc: '點檢人員，寫入 by' },
  { name: 'recentCount', type: 'number', def: '6', desc: '最近點檢顯示筆數' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不能記錄）' },
]
const ladderSetupEvents = [
  { name: 'record', type: '(check: LadderCheck)', def: '—', desc: '記錄一次點檢（合格或不合格）' },
  { name: 'unsafe', type: '(check: LadderCheck)', def: '—', desc: '本次不合格（緊接在 record 之後）' },
  { name: 'reject', type: "('noLocation' | 'noGeometry')", def: '—', desc: '未填位置，或梯長、底距不合理' },
  { name: 'record()', type: 'function', def: '—', desc: '以目前欄位記錄並回傳，失敗回傳 null' },
  { name: 'setMeasure()', type: '({ length?, base?, landing? }) => void', def: '—', desc: '直接填入量測值（例如雷射測距）' },
  { name: 'issues', type: 'LadderIssue[]', def: '—', desc: '目前輸入的不合格原因（ref 上的唯讀值）' },
]
const ladderSetupHelpers = [
  { name: 'LadderCheck', type: '{ id, location, at, length, base, landing?, angle, extension?, items, pass, issues, by? }', def: '—', desc: '長度單位 m、角度單位度' },
  { name: 'LADDER_ITEMS / LADDER_LIMITS / LADDER_IDEAL_ANGLE', type: 'const', def: '—', desc: '五項現場確認；預設標準；4:1 理想角度' },
  { name: 'ladderGeometry()', type: '(length, base, landing?) => LadderGeometry | null', def: '—', desc: '{ angle, height, extension }；底距不小於梯長時為 null' },
  { name: 'ladderBaseRange / ladderIssues / nextLadderId', type: 'function', def: '—', desc: '建議底距範圍；不合格原因；下一個點檢編號' },
]
// ---- ChptFirstAidKit ----
const firstAidKitSample = `<ChptFirstAidKit
  v-model="kit"
  v-model:logs="logs"
  :soon-days="30"
  operator="護理師"
  @alert="(list) => purchase.request(list)"
/>`
const firstAidKitProps = [
  { name: 'v-model', type: 'FirstAidKit', def: '—', desc: '急救箱 { id, location, items, checkedAt?, checkedBy? }（必填）' },
  { name: 'v-model:logs', type: 'FirstAidLog[]', def: '[]', desc: '檢查與補充紀錄（只顯示 kit 相符的）' },
  { name: 'soonDays', type: 'number', def: '30', desc: '幾天內到期算即將到期' },
  { name: 'operator', type: 'string', def: "''", desc: '檢查人員，寫入 checkedBy 與紀錄 by' },
  { name: 'recentCount', type: 'number', def: '5', desc: '檢查紀錄顯示筆數' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const firstAidKitEvents = [
  { name: 'save', type: '(log: FirstAidLog, kit: FirstAidKit)', def: '—', desc: '儲存一次檢查（含補充、取用、換新）' },
  { name: 'alert', type: '(shopping: { item, qty }[])', def: '—', desc: '儲存後仍有缺少或過期的品項' },
  { name: 'reject', type: "('badQty' | 'unknownItem' | 'noShelfLife')", def: '—', desc: '數量小於 0、找不到品項或沒有保存天數' },
  { name: 'adjust()', type: '(id, n) => boolean', def: '—', desc: '調整數量（正數補充、負數取用），儲存前生效' },
  { name: 'renew()', type: '(id) => boolean', def: '—', desc: '補到應備數量並依 shelfDays 重算效期' },
  { name: 'fillAll() / reset()', type: 'function', def: '—', desc: '全部補齊；取消尚未儲存的變更' },
  { name: 'save(note?)', type: 'function', def: '—', desc: '儲存並回傳紀錄' },
  { name: 'summary', type: 'FirstAidSummary', def: '—', desc: '目前（含未儲存變更）的統計（ref 上的唯讀值）' },
]
const firstAidKitHelpers = [
  { name: 'FirstAidItem', type: '{ id, name, required, qty, unit?, expires?, shelfDays? }', def: '—', desc: 'expires 為時間戳；無效期耗材不填' },
  { name: 'FirstAidLog', type: '{ id, kit, at, changes, renewed?, by?, note? }', def: '—', desc: 'changes 為品項 id → 數量變化' },
  { name: 'firstAidState()', type: '(item, now?, soonDays?) => FirstAidState', def: '—', desc: "'ok' | 'low' | 'soon' | 'expired'" },
  { name: 'firstAidSummary / firstAidDaysLeft / nextFirstAidLogId', type: 'function', def: '—', desc: '各狀態數量、最早到期日與補充清單；剩餘天數；下一個紀錄編號' },
]
// ---- ChptLoneWorker ----
const loneWorkerSample = `<ChptLoneWorker
  v-model="sessions"
  :intervals="[15, 30, 60]"
  :grace-minutes="5"
  @overdue="(s) => radio.call(s.name, s.location)"
  @panic="(s) => alarm.trigger(s.location)"
/>`
const loneWorkerProps = [
  { name: 'v-model', type: 'LoneSession[]', def: '[]', desc: '作業紀錄；沒有 endedAt 的為作業中' },
  { name: 'intervals', type: 'number[]', def: '[15, 30, 60]', desc: '可選的回報間隔（分鐘）；預設選第二個' },
  { name: 'graceMinutes', type: 'number', def: '5', desc: '逾時後的寬限分鐘數，之後發出 overdue' },
  { name: 'operator', type: 'string', def: "''", desc: '登記人員，寫入 by' },
  { name: 'tick', type: 'number', def: '1000', desc: '倒數更新與逾時檢查間隔 ms' },
  { name: 'historyCount', type: 'number', def: '5', desc: '已結束作業顯示筆數' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀監看，不發出 overdue）' },
]
const loneWorkerEvents = [
  { name: 'start', type: '(session: LoneSession)', def: '—', desc: '開始一段單獨作業' },
  { name: 'check-in', type: '(session: LoneSession)', def: '—', desc: '報平安' },
  { name: 'overdue', type: '(session: LoneSession)', def: '—', desc: '寬限期後仍未回報（每次逾時一次）' },
  { name: 'panic', type: '(session: LoneSession)', def: '—', desc: '主動求救' },
  { name: 'end', type: '(session: LoneSession)', def: '—', desc: '結束作業' },
  { name: 'reject', type: "('noName' | 'noLocation' | 'notFound' | 'ended' | 'duplicate')", def: '—', desc: '缺欄位、找不到、已結束或同一人重複登記' },
  { name: 'start(input?)', type: 'function', def: '—', desc: '以 { name, location, interval? } 或表單欄位開始並回傳' },
  { name: 'checkIn(id) / panic(id) / end(id)', type: 'function', def: '—', desc: '報平安、求救、結束；回傳更新後的紀錄或 null' },
]
const loneWorkerHelpers = [
  { name: 'LoneSession', type: '{ id, name, location, startedAt, interval, checks, alarms, endedAt?, by? }', def: '—', desc: 'checks 為每次報平安的時間；alarms 為 { kind, at }' },
  { name: 'loneState()', type: '(s, now?, graceMin?) => LoneState', def: '—', desc: "'ok' | 'due' | 'overdue' | 'panic' | 'ended'" },
  { name: 'loneNextDue / loneRemaining / loneLastCheck', type: 'function', def: '—', desc: '下次應回報時間；剩餘毫秒（逾時為負）；最後一次回報時間' },
  { name: 'loneClock / nextLoneId', type: 'function', def: '—', desc: '倒數顯示 m:ss（逾時加 +）；下一個紀錄編號' },
]
// ---- ChptRadiationDose ----
const radiationDoseSample = `<ChptRadiationDose
  v-model="readings"
  :people="radiationWorkers"
  :limits="{ annualWarn: 20, investigate: 2 }"
  @alert="(r, status) => hp.notify(r.person, status)"
/>`
const radiationDoseProps = [
  { name: 'v-model', type: 'DoseReading[]', def: '[]', desc: '劑量讀值' },
  { name: 'people', type: 'string[]', def: '[]', desc: '輻射工作人員名單；有值時以下拉選擇，否則自由輸入' },
  { name: 'limits', type: 'Partial<DoseLimits>', def: '{}', desc: '{ annual, fiveYear, skin, annualWarn, investigate }；未給的用 DOSE_LIMITS' },
  { name: 'year', type: 'number', def: '今年', desc: '統計年度' },
  { name: 'operator', type: 'string', def: "''", desc: '登錄人員，寫入 by' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const radiationDoseEvents = [
  { name: 'record', type: '(reading, status: DoseStatus)', def: '—', desc: '登錄一筆讀值，附登錄後該人狀態' },
  { name: 'alert', type: '(reading, status: DoseStatus)', def: '—', desc: '登錄後狀態為需調查、接近限值或超過限值' },
  { name: 'reject', type: "('noPerson' | 'badPeriod' | 'badValue' | 'duplicate')", def: '—', desc: '缺人員、月份格式錯、劑量不合理或同月重複' },
  { name: 'record(input?)', type: 'function', def: '—', desc: '以 { person, period, hp10, hp007? } 或表單欄位登錄並回傳' },
  { name: 'totals / status', type: 'DoseTotals | null / DoseStatus', def: '—', desc: '目前選取人員的累計與狀態（ref 上的唯讀值）' },
]
const radiationDoseHelpers = [
  { name: 'DoseReading', type: "{ id, person, period: 'YYYY-MM', hp10, hp007?, at, by? }", def: '—', desc: '劑量單位 mSv' },
  { name: 'DOSE_LIMITS', type: 'DoseLimits', def: '{ annual: 50, fiveYear: 100, skin: 500, annualWarn: 20, investigate: 2 }', desc: '預設限值' },
  { name: 'doseTotals()', type: '(readings, person, year, limits?) => DoseTotals', def: '—', desc: '{ ytd, fiveYear, skin, months, flagged }' },
  { name: 'doseStatus / doseHeadroom / checkDoseReading / parsePeriod / nextDoseId', type: 'function', def: '—', desc: '狀態；今年剩餘可接受劑量；輸入檢查；解析月份；下一個編號' },
]
// ---- ChptPressureVessel ----
const pressureVesselSample = `<ChptPressureVessel
  v-model="equipment"
  v-model:records="inspections"
  :soon-days="30"
  operator="檢查員"
  @fail="(r, item) => maintenance.lockout(item.tag, r.note)"
/>`
const pressureVesselProps = [
  { name: 'v-model', type: 'PressureItem[]', def: '[]', desc: '設備清單' },
  { name: 'v-model:records', type: 'PressureInspection[]', def: '[]', desc: '檢查紀錄' },
  { name: 'soonDays', type: 'number', def: '30', desc: '幾天內到期算即將到期' },
  { name: 'operator', type: 'string', def: "''", desc: '檢查人員，寫入紀錄 by' },
  { name: 'recentCount', type: 'number', def: '5', desc: '最近紀錄顯示筆數' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const pressureVesselEvents = [
  { name: 'inspect', type: '(record, item)', def: '—', desc: '登錄一次檢查；item 已更新 lastAt 與 lastResult' },
  { name: 'fail', type: '(record, item)', def: '—', desc: '檢查不合格（緊接在 inspect 之後）' },
  { name: 'reject', type: "('notFound' | 'noNote')", def: '—', desc: '找不到設備，或有條件合格／不合格未填說明' },
  { name: 'inspect()', type: '(id, result?, note?) => PressureInspection | null', def: '—', desc: "以程式登錄檢查，result 預設 'pass'" },
  { name: 'counts', type: 'Record<PressureState, number>', def: '—', desc: '目前篩選下各狀態數量（ref 上的唯讀值）' },
]
const pressureVesselHelpers = [
  { name: 'PressureItem', type: '{ id, tag, name, kind, location?, interval, lastAt?, lastResult? }', def: '—', desc: "kind 為 'vessel' | 'boiler' | 'valve' | 'gauge'；interval 單位天" },
  { name: 'PressureInspection', type: '{ id, item, at, result, note?, by? }', def: '—', desc: "result 為 'pass' | 'conditional' | 'fail'" },
  { name: 'pressureState()', type: '(item, now?, soonDays?) => PressureState', def: '—', desc: "'failed' | 'overdue' | 'new' | 'soon' | 'ok'" },
  { name: 'pressureDue / pressureDaysLeft / sortPressureItems / nextPressureId', type: 'function', def: '—', desc: '到期日；剩餘天數；依急迫程度排序；下一個紀錄編號' },
  { name: 'PRESSURE_KINDS', type: 'const', def: '—', desc: '設備類別' },
]
// ---- ChptSmedAnalysis ----
const smedAnalysisSample = `<ChptSmedAnalysis
  v-model="steps"
  :target-minutes="10"
  title="沖壓 2 號線換模"
/>`
const smedAnalysisProps = [
  { name: 'v-model', type: 'SmedStep[]', def: '[]', desc: '換模步驟，依作業順序' },
  { name: 'targetMinutes', type: 'number', def: '10', desc: '目標停機分鐘數（單分鐘換模）' },
  { name: 'tick', type: 'number', def: '1000', desc: '分段計時更新間隔 ms' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const smedAnalysisEvents = [
  { name: 'reject', type: "('noName' | 'badTime' | 'notFound')", def: '—', desc: '未填名稱、時間不大於 0，或找不到步驟' },
  { name: 'add()', type: '({ name, seconds, type?, convertible? }) => SmedStep | null', def: '—', desc: "新增步驟，type 預設 'internal'" },
  { name: 'setType()', type: "(id, 'internal' | 'external') => boolean", def: '—', desc: '切換作業類型；改為外部時清除可外部化標記' },
  { name: 'setConvertible()', type: '(id, on) => boolean', def: '—', desc: '標記內部作業可否外部化' },
  { name: 'remove()', type: '(id) => boolean', def: '—', desc: '刪除步驟' },
  { name: 'startLap / lap', type: '() => void / () => SmedStep | null', def: '—', desc: '開始分段計時；把經過時間記成一步' },
  { name: 'summary', type: 'SmedSummary', def: '—', desc: '目前統計（ref 上的唯讀值）' },
]
const smedAnalysisHelpers = [
  { name: 'SmedStep', type: "{ id, name, seconds, type, convertible? }", def: '—', desc: "type 為 'internal' | 'external'" },
  { name: 'SmedSummary', type: '{ total, internal, external, convertible, after, reduction, count }', def: '—', desc: '秒數；after 為改善後停機，reduction 為縮短比例 0–1' },
  { name: 'smedSummary()', type: '(steps) => SmedSummary', def: '—', desc: '彙總步驟時間' },
  { name: 'smedTopInternal / smedClock / nextSmedId', type: 'function', def: '—', desc: '最長的內部作業；秒數轉 m:ss；下一個步驟編號' },
]
// ---- ChptSpillResponse ----
const spillResponseSample = `<ChptSpillResponse
  v-model="active"
  v-model:history="incidents"
  :chemicals="chemicals"
  operator="安衛 王"
  @escalate="(r) => pager.call('ERT', r)"
/>`
const spillResponseProps = [
  { name: 'chemicals', type: 'SpillChemical[]', def: '[]', desc: '可選的化學品 { id, name, classes }' },
  { name: 'v-model', type: 'SpillRecord | null', def: 'null', desc: '目前的應變紀錄，未開始為 null' },
  { name: 'v-model:history', type: 'SpillRecord[]', def: '[]', desc: '已完成的應變紀錄' },
  { name: 'limits', type: 'Record<ChemClass, number>', def: 'SPILL_SMALL_LIMITS', desc: '各類別可自行處理的上限（公升）' },
  { name: 'operator', type: 'string', def: "''", desc: '應變人員，寫入紀錄 by' },
  { name: 'tick', type: 'number', def: '1000', desc: '經過時間更新間隔 ms' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const spillResponseEvents = [
  { name: 'start', type: '(record)', def: '—', desc: '開始應變' },
  { name: 'escalate', type: '(record)', def: '—', desc: '大量洩漏，需通報應變小組（緊接在 start 之後）' },
  { name: 'complete', type: '(record)', def: '—', desc: '所有步驟完成' },
  { name: 'reject', type: "('noChemical' | 'badVolume' | 'notStarted' | 'order')", def: '—', desc: '未選化學品、洩漏量不大於 0、尚未開始，或未依序完成步驟' },
  { name: 'start()', type: '(input?: { chemical; volume; indoor? }) => SpillRecord | null', def: '—', desc: '開始應變；不帶參數時使用表單值' },
  { name: 'check()', type: '(key) => boolean', def: '—', desc: '完成下一個步驟' },
  { name: 'reset()', type: '() => void', def: '—', desc: '清除目前紀錄回到評估表單' },
  { name: 'plan', type: 'SpillPlan | null', def: '—', desc: '目前的應變計畫（ref 上的唯讀值）' },
]
const spillResponseHelpers = [
  { name: 'SpillRecord', type: '{ id, chemical, name, classes, volume, indoor, size, startedAt, steps, doneAt?, by? }', def: '—', desc: 'steps 為 { key, at }[]' },
  { name: 'SpillPlan', type: '{ size, limit, isolation, ppe, kit, noWater, evacuate, steps }', def: '—', desc: "size 為 'small' | 'large'；ppe 為 'basic' | 'chemical' | 'scba'" },
  { name: 'spillPlan()', type: '({ classes, volume, indoor? }, limits?) => SpillPlan', def: '—', desc: '依危害類別與洩漏量算出應變計畫' },
  { name: 'nextSpillId / SPILL_SMALL_LIMITS', type: 'function / const', def: '—', desc: '下一個應變編號 SP-YYMMDD-NNN；預設自行處理上限' },
]
// ---- ChptMtbfTracker ----
const mtbfTrackerSample = `<ChptMtbfTracker
  v-model="breakdowns"
  :assets="machines"
  :causes="['卡料', '模具破損', '馬達過熱']"
  :availability-target="0.95"
  operator="保全 林"
  @down="(e) => andon.call(e.asset)"
/>`
const mtbfTrackerProps = [
  { name: 'assets', type: 'MtbfAsset[]', def: '[]', desc: '設備清單 { id, name }' },
  { name: 'v-model', type: 'MtbfEvent[]', def: '[]', desc: '故障停機紀錄' },
  { name: 'days', type: 'number', def: '30', desc: '預設統計期間（7、30 或 90 天）' },
  { name: 'availabilityTarget', type: 'number', def: '0.95', desc: '可用率目標 0–1' },
  { name: 'causes', type: 'string[]', def: '[]', desc: '常見故障原因快速選擇' },
  { name: 'operator', type: 'string', def: "''", desc: '登錄人員，寫入紀錄 by' },
  { name: 'tick', type: 'number', def: '60000', desc: '停機時間更新間隔 ms' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const mtbfTrackerEvents = [
  { name: 'down', type: '(event)', def: '—', desc: '登錄停機' },
  { name: 'up', type: '(event)', def: '—', desc: '復機，event 已帶 upAt' },
  { name: 'reject', type: "('noAsset' | 'noCause' | 'alreadyDown' | 'notDown')", def: '—', desc: '沒選設備、沒填原因、設備已停機中，或該筆不在停機中' },
  { name: 'down()', type: '(asset, cause) => MtbfEvent | null', def: '—', desc: '以程式登錄停機' },
  { name: 'up()', type: '(id) => MtbfEvent | null', def: '—', desc: '以程式復機' },
  { name: 'stats', type: 'MtbfStats', def: '—', desc: '目前篩選下的統計（ref 上的唯讀值）' },
]
const mtbfTrackerHelpers = [
  { name: 'MtbfEvent', type: '{ id, asset, downAt, upAt?, cause, by? }', def: '—', desc: '時間為 ms；未復機不給 upAt' },
  { name: 'MtbfStats', type: '{ failures, repairs, downtime, uptime, mtbf, mttr, availability, open }', def: '—', desc: '時間單位 ms；mtbf／mttr 無資料為 null' },
  { name: 'mtbfStats()', type: '(events, from, to, assetCount?) => MtbfStats', def: '—', desc: '計算 [from, to) 期間的統計' },
  { name: 'mtbfTopCauses / mtbfHours / nextFailureId', type: 'function', def: '—', desc: '主要故障原因；毫秒轉小時字串；下一個故障編號' },
]
// ---- ChptExtinguisherCheck ----
const extinguisherCheckSample = `<ChptExtinguisherCheck
  v-model="extinguishers"
  v-model:records="inspections"
  :soon-days="5"
  operator="安衛 王"
  @fail="(r, unit) => facility.requestReplacement(unit.id, r.note)"
/>`
const extinguisherCheckProps = [
  { name: 'v-model', type: 'ExtUnit[]', def: '[]', desc: '滅火器清單' },
  { name: 'v-model:records', type: 'ExtRecord[]', def: '[]', desc: '檢查與保養紀錄' },
  { name: 'soonDays', type: 'number', def: '5', desc: '幾天內到期算即將到期' },
  { name: 'hydroYears', type: 'Record<ExtType, number>', def: 'EXT_HYDRO_YEARS', desc: '各類型水壓測試間隔（年）' },
  { name: 'operator', type: 'string', def: "''", desc: '檢查人員，寫入紀錄 by' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const extinguisherCheckEvents = [
  { name: 'check', type: '(record, unit)', def: '—', desc: '完成月檢、保養、水壓測試或更換；unit 為更新後的資料' },
  { name: 'fail', type: '(record, unit)', def: '—', desc: '月檢不合格並已停用（緊接在 check 之後）' },
  { name: 'reject', type: "('notFound' | 'outOfService' | 'noNote')", def: '—', desc: '找不到、停用中不能檢查，或不合格未填說明' },
  { name: 'monthly()', type: '(id, items?, note?) => ExtRecord | null', def: '—', desc: '月檢；items 未給的項目視為合格' },
  { name: 'service()', type: "(id, 'annual' | 'hydro') => ExtRecord | null", def: '—', desc: '完成年度保養或水壓測試' },
  { name: 'replace()', type: '(id) => ExtRecord | null', def: '—', desc: '已更換，恢復使用並重新起算' },
  { name: 'counts', type: 'Record<ExtState, number>', def: '—', desc: '各狀態數量（ref 上的唯讀值）' },
]
const extinguisherCheckHelpers = [
  { name: 'ExtUnit', type: '{ id, location, type, size?, madeAt, lastMonthly?, lastAnnual?, lastHydro?, outOfService? }', def: '—', desc: "type 為 'abc' | 'co2' | 'water' | 'foam'" },
  { name: 'ExtRecord', type: '{ id, unit, at, kind, items?, pass, note?, by? }', def: '—', desc: "kind 為 'monthly' | 'annual' | 'hydro' | 'replace'" },
  { name: 'extDue()', type: '(unit, now?, hydroYears?) => { monthly, annual, hydro }', def: '—', desc: '各項距到期天數，負數為逾期' },
  { name: 'extState / sortExtinguishers / nextExtRecordId', type: 'function', def: '—', desc: "狀態 'out' | 'overdue' | 'soon' | 'ok'；依急迫程度排序；下一個紀錄編號" },
  { name: 'EXT_HYDRO_YEARS / EXT_CHECK_ITEMS / EXT_TYPES', type: 'const', def: '—', desc: '水壓測試年限；月檢項目；類型' },
]
// ---- ChptSafetyCross ----
const safetyCrossSample = `<ChptSafetyCross
  v-model="safetyDays"
  v-model:month="month"
  :goal="365"
  since="2025-06-01"
  @mark="(d) => api.saveSafetyDay(d)"
/>`
const safetyCrossProps = [
  { name: 'v-model', type: 'SafetyDay[]', def: '[]', desc: '每日紀錄，每天一筆' },
  { name: 'v-model:month', type: 'string', def: "''", desc: '顯示月份 YYYY-MM；不給為本月' },
  { name: 'since', type: 'string', def: '—', desc: '開始計算日期 YYYY-MM-DD（還沒有事件時從此起算）' },
  { name: 'goal', type: 'number', def: '0', desc: '無失能傷害天數目標；0 不顯示' },
  { name: 'tick', type: 'number', def: '60000', desc: '今天的更新間隔 ms' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const safetyCrossEvents = [
  { name: 'mark', type: '(day)', def: '—', desc: '記錄一天的安全狀態' },
  { name: 'reject', type: "('future' | 'badDate')", def: '—', desc: '日期在未來，或日期／等級不正確' },
  { name: 'mark()', type: '(date, level, note?) => SafetyDay | null', def: '—', desc: '以程式記錄；同一天會覆蓋' },
  { name: 'lostFree', type: 'number | null', def: '—', desc: '距上次失能傷害天數（ref 上的唯讀值）' },
  { name: 'recordableFree', type: 'number | null', def: '—', desc: '距上次需通報事件天數（ref 上的唯讀值）' },
]
const safetyCrossHelpers = [
  { name: 'SafetyDay', type: '{ date, level, note? }', def: '—', desc: "date 為 YYYY-MM-DD；level 為 'safe' | 'nearMiss' | 'firstAid' | 'recordable' | 'lostTime'" },
  { name: 'safetyDaysWithout()', type: '(days, levels, today, since?) => number | null', def: '—', desc: '距上次指定等級事件的天數' },
  { name: 'safetyCrossCells()', type: '(year, month) => (number | null)[]', def: '—', desc: '7×7 十字形格子的日期排列' },
  { name: 'safetyMonthSummary / safetyDateOf / safetyDaysBetween', type: 'function', def: '—', desc: '當月各等級天數；毫秒轉日期；日期相差天數' },
  { name: 'SAFETY_LEVELS', type: 'const', def: '—', desc: '由輕到重的等級' },
]
// ---- ChptCylinderStore ----
const cylinderStoreSample = `<ChptCylinderStore
  v-model="cylinders"
  :zones="[
    { id: 'ox', name: 'A 區・助燃', capacity: 6 },
    { id: 'fl', name: 'B 區・可燃', allow: ['flammable', 'inert'] },
  ]"
  :gases="[
    { id: 'O2', name: '氧氣', gasClass: 'oxidizer' },
    { id: 'C2H2', name: '乙炔', gasClass: 'flammable' },
  ]"
  :return-days="30"
  @receive="(c) => api.saveCylinder(c)"
/>`
const cylinderStoreProps = [
  { name: 'v-model', type: 'GasCylinder[]', def: '[]', desc: '氣瓶清單' },
  { name: 'zones', type: 'GasZone[]', def: '[]', desc: '存放區 { id, name, capacity?, allow?, separated? }' },
  { name: 'gases', type: 'GasType[]', def: '[]', desc: '可入庫的氣體 { id, name, gasClass }' },
  { name: 'incompatible', type: '[GasClass, GasClass][]', def: '可燃＋助燃、可燃＋毒性', desc: '不可同區存放的類別組合' },
  { name: 'returnDays', type: 'number', def: '30', desc: '空瓶超過幾天未退要提醒' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const cylinderStoreEvents = [
  { name: 'receive', type: '(cylinder)', def: '—', desc: '入庫一支滿瓶' },
  { name: 'change', type: '(cylinder)', def: '—', desc: '狀態、固定或保護蓋變更' },
  { name: 'return', type: '(cylinder)', def: '—', desc: '空瓶退回供應商並從清單移除' },
  { name: 'reject', type: '(CylinderRejectKind)', def: '—', desc: "'noId' | 'duplicate' | 'noGas' | 'noZone' | 'notAllowed' | 'notFound' | 'notEmpty'" },
  { name: 'receive()', type: '({ id, gas, zone }) => GasCylinder | null', def: '—', desc: '以程式入庫（預設已固定、已戴保護蓋）' },
  { name: 'setStatus()', type: '(id, status) => GasCylinder | null', def: '—', desc: "改為 'full' | 'inUse' | 'empty'；改為空瓶時記錄 emptyAt" },
  { name: 'setSecured() / setCap()', type: '(id, on) => GasCylinder | null', def: '—', desc: '設定固定與保護蓋' },
  { name: 'returnCylinder()', type: '(id) => GasCylinder | null', def: '—', desc: '退回空瓶' },
  { name: 'issues', type: 'CylinderIssue[]', def: '—', desc: '目前所有問題（ref 上的唯讀值）' },
]
const cylinderStoreHelpers = [
  { name: 'GasCylinder', type: '{ id, gas, gasClass, status, zone, secured, capOn, receivedAt, emptyAt? }', def: '—', desc: '一支氣瓶；時間為毫秒' },
  { name: 'cylinderIssues()', type: '(cylinders, zones, now?, opts?) => CylinderIssue[]', def: '—', desc: "依區域列出問題；kind 為 'unsecured' | 'noCap' | 'returnDue' | 'mixed' | 'overCapacity' | 'notAllowed'" },
  { name: 'GAS_CLASSES / DEFAULT_GAS_INCOMPATIBLE', type: 'const', def: '—', desc: '五種類別與預設不相容組合' },
]
// ---- ChptInsulationTest ----
const insulationTestSample = `<ChptInsulationTest
  v-model="records"
  :equipment="[
    { id: 'c1', name: '空壓機 C-1', ratedVoltage: 6600, winding: 'form' },
    { id: 'p101', name: '冷卻水泵 P-101', ratedVoltage: 380, winding: 'random' },
  ]"
  :pi-min="2"
  operator="王電工"
  @fail="(r) => api.openWorkOrder(r.equipmentId)"
/>`
const insulationTestProps = [
  { name: 'equipment', type: 'InsulationEquipment[]', def: '—', desc: '設備 { id, name, ratedVoltage, winding, minIr? }' },
  { name: 'v-model', type: 'InsulationRecord[]', def: '[]', desc: '量測紀錄' },
  { name: 'piMin', type: 'number', def: '2', desc: '極化指數下限' },
  { name: 'dropLimit', type: 'number', def: '50', desc: '與上次相比下降超過幾 % 需注意' },
  { name: 'operator', type: 'string', def: "''", desc: '量測人員，寫入紀錄的 by' },
  { name: 'recentCount', type: 'number', def: '5', desc: '最近紀錄顯示筆數' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const insulationTestEvents = [
  { name: 'record', type: '(record)', def: '—', desc: '記錄一次量測' },
  { name: 'fail', type: '(record)', def: '—', desc: '判定不合格' },
  { name: 'reject', type: "('noEquipment' | 'noReadings' | 'badVoltage')", def: '—', desc: '未選設備、讀值不齊或未填測試電壓' },
  { name: 'record()', type: '() => InsulationRecord | null', def: '—', desc: '以程式記錄目前讀值' },
  { name: 'select()', type: '(id) => void', def: '—', desc: '選擇設備（會清空讀值並帶入建議測試電壓）' },
  { name: 'setReadings()', type: '({ temp?, r30?, r1?, r10?, voltage? }) => void', def: '—', desc: '直接設定讀值，可與絕緣電阻計串接' },
  { name: 'evaluation', type: 'InsulationEvaluation | null', def: '—', desc: '目前讀值的判定（ref 上的唯讀值）' },
]
const insulationTestHelpers = [
  { name: 'InsulationRecord', type: '{ id, equipmentId, at, testVoltage, readings, r1c, minIr, pi, dar, drop, verdict, reasons, by? }', def: '—', desc: "verdict 為 'pass' | 'caution' | 'fail'；讀值單位 MΩ" },
  { name: 'insulationEvaluate()', type: '(readings, equipment, { piMin?, dropLimit?, previous? }) => InsulationEvaluation', def: '—', desc: '溫度修正、PI／DAR 與判定' },
  { name: 'insulationTempFactor / insulationMinIr / insulationTestVoltage', type: 'function', def: '—', desc: '溫度修正係數；最低絕緣電阻；建議測試電壓範圍' },
  { name: 'checkInsulationReadings / latestInsulationRecords / nextInsulationId', type: 'function', def: '—', desc: '讀值檢查；各設備最新紀錄；紀錄編號' },
  { name: 'WINDING_TYPES', type: 'const', def: '—', desc: "'random' | 'form' | 'legacy'" },
]
// ---- ChptThermography ----
const thermographySample = `<ChptThermography
  v-model="findings"
  :points="[
    { id: 'mcc1', name: 'MCC-1 進線斷路器', component: 'breaker', maxTemp: 90 },
    { id: 'bus2', name: '低壓盤 B 匯流排', component: 'busbar' },
  ]"
  :due-days="{ 1: 0, 2: 7, 3: 30, 4: 90 }"
  operator="林工程師"
  @critical="(f) => api.openWorkOrder(f)"
/>`
const thermographyProps = [
  { name: 'points', type: 'ThermoPoint[]', def: '—', desc: '巡檢點 { id, name, component, location?, maxTemp? }' },
  { name: 'v-model', type: 'ThermoFinding[]', def: '[]', desc: '量測與發現紀錄' },
  { name: 'dueDays', type: 'Record<1 | 2 | 3 | 4, number>', def: '{ 1: 0, 2: 7, 3: 30, 4: 90 }', desc: '各等級修復期限（天）' },
  { name: 'lowLoad', type: 'number', def: '40', desc: '負載低於幾 % 提示換算僅供參考' },
  { name: 'operator', type: 'string', def: "''", desc: '巡檢人員，寫入紀錄的 by' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const thermographyEvents = [
  { name: 'record', type: '(finding)', def: '—', desc: '記錄一筆量測' },
  { name: 'critical', type: '(finding)', def: '—', desc: '1 級：需立即處理' },
  { name: 'resolve', type: '(finding)', def: '—', desc: '標記已修復' },
  { name: 'reject', type: "('noPoint' | 'noReadings' | 'notFound' | 'resolved')", def: '—', desc: '未選巡檢點、讀值不齊、找不到或已修復' },
  { name: 'record()', type: '() => ThermoFinding | null', def: '—', desc: '以程式記錄目前讀值' },
  { name: 'resolve()', type: '(id) => ThermoFinding | null', def: '—', desc: '標記已修復' },
  { name: 'select()', type: '(id) => void', def: '—', desc: '選擇巡檢點（會清空讀值）' },
  { name: 'setReading()', type: '({ hot?, ref?, refKind?, load?, note? }) => void', def: '—', desc: '直接設定讀值，可與熱像儀串接' },
  { name: 'evaluation', type: 'ThermoEvaluation | null', def: '—', desc: '目前讀值的判定（ref 上的唯讀值）' },
  { name: 'open', type: 'ThermoFinding[]', def: '—', desc: '待處理的發現（ref 上的唯讀值）' },
]
const thermographyHelpers = [
  { name: 'ThermoFinding', type: '{ id, pointId, at, reading, delta, corrected, priority, overMax, lowLoad, dueAt?, resolvedAt?, note?, by? }', def: '—', desc: 'priority 0 為正常、1 最嚴重；時間為毫秒' },
  { name: 'thermoEvaluate()', type: '(reading, point?, { lowLoad? }) => ThermoEvaluation', def: '—', desc: '溫差、負載換算與分級' },
  { name: 'thermoClassify / thermoLoadCorrect', type: 'function', def: '—', desc: '依溫差分級；依負載以 I² 換算' },
  { name: 'thermoOpenFindings / checkThermoReading / nextThermoId', type: 'function', def: '—', desc: '待處理清單；讀值檢查；紀錄編號' },
  { name: 'THERMO_BANDS / THERMO_DUE_DAYS / THERMO_COMPONENTS', type: 'const', def: '—', desc: '分級級距；預設修復期限；元件種類' },
]
// ---- ChptTrailerSeal ----
const trailerSealSample = `<ChptTrailerSeal
  v-model="shipments"
  v-model:mode="mode"
  operator="張組長"
  @exception="(r) => api.raiseSecurityAlert(r)"
/>`
const trailerSealProps = [
  { name: 'v-model', type: 'SealRecord[]', def: '[]', desc: '出貨封條紀錄' },
  { name: 'v-model:mode', type: "'seal' | 'verify'", def: "'seal'", desc: '出貨上封或到貨核對' },
  { name: 'operator', type: 'string', def: "''", desc: '作業人員，寫入 sealedBy／checkedBy' },
  { name: 'recentCount', type: 'number', def: '8', desc: '最近紀錄顯示筆數' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const trailerSealEvents = [
  { name: 'seal', type: '(record)', def: '—', desc: '完成上封' },
  { name: 'verify', type: '(record)', def: '—', desc: '核對通過' },
  { name: 'exception', type: '(record)', def: '—', desc: '核對發現異常（record.issues）' },
  { name: 'reject', type: '(SealRejectKind)', def: '—', desc: "'noTrailer' | 'noSeal' | 'sealUsed' | 'sealDuplicate' | 'trailerBusy' | 'notFound' | 'notSealed'" },
  { name: 'addSeal() / removeSeal()', type: '(code) => string | null', def: '—', desc: '加入或移除目前清單的封條號碼' },
  { name: 'finishSeal()', type: '() => SealRecord | null', def: '—', desc: '完成上封' },
  { name: 'verify()', type: '() => SealRecord | null', def: '—', desc: '核對目前選擇的出貨單' },
  { name: 'select()', type: '(id) => void', def: '—', desc: '切到核對模式並選擇出貨單' },
  { name: 'setTrailer() / setMode()', type: 'function', def: '—', desc: '設定櫃號；切換模式' },
]
const trailerSealHelpers = [
  { name: 'SealRecord', type: '{ id, trailer, seals, sealedAt, status, destination?, sealedBy?, checkedAt?, checkedBy?, found?, issues? }', def: '—', desc: "status 為 'sealed' | 'verified' | 'exception'" },
  { name: 'sealVerify()', type: '(record, { trailer, found, intact }) => SealIssue[]', def: '—', desc: "問題 kind 為 'trailer' | 'missing' | 'unexpected' | 'damaged'" },
  { name: 'sealCompare / sealInUse / sealNormalize / nextSealRecordId', type: 'function', def: '—', desc: '比對封條；查封條是否用過；正規化號碼；出貨單號' },
]
// ---- ChptFilterDp ----
const filterDpSample = `<ChptFilterDp
  v-model="readings"
  :filters="[
    { id: 'dc1', name: '集塵機 DC-1', initialDp: 500, finalDp: 1500 },
    { id: 'ahu2', name: '空調箱 AHU-2', initialDp: 100, finalDp: 300 },
  ]"
  :watch-pct="75"
  operator="陳技師"
  @alert="(s) => api.notifyMaintenance(s.filter.id, s.state)"
/>`
const filterDpProps = [
  { name: 'filters', type: 'FilterUnit[]', def: '—', desc: '濾網 { id, name, location?, initialDp, finalDp, installedAt? }，壓差單位 Pa' },
  { name: 'v-model', type: 'DpReading[]', def: '[]', desc: '壓差讀值' },
  { name: 'watchPct', type: 'number', def: '75', desc: '負載達幾 % 列為注意' },
  { name: 'dropPct', type: 'number', def: '30', desc: '兩次讀值下降超過量程的幾 % 視為驟降' },
  { name: 'operator', type: 'string', def: "''", desc: '巡檢人員，寫入讀值的 by' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（唯讀檢視）' },
]
const filterDpEvents = [
  { name: 'record', type: '(reading)', def: '—', desc: '記錄一筆讀值' },
  { name: 'replace', type: '(reading)', def: '—', desc: '更換濾網（reading.replaced 為 true）' },
  { name: 'alert', type: '(FilterDpStatus)', def: '—', desc: '記錄後達到更換壓差或壓差驟降' },
  { name: 'reject', type: "('noFilter' | 'noReading')", def: '—', desc: '找不到濾網或讀值不正確' },
  { name: 'record()', type: '(filterId, dp) => DpReading | null', def: '—', desc: '以程式記錄讀值' },
  { name: 'replace()', type: '(filterId, dp?) => DpReading | null', def: '—', desc: '更換濾網；未給壓差時用初始壓差' },
  { name: 'statuses', type: 'FilterDpStatus[]', def: '—', desc: '各濾網目前狀態（ref 上的唯讀值）' },
]
const filterDpHelpers = [
  { name: 'DpReading', type: '{ id, filterId, at, dp, replaced?, by? }', def: '—', desc: '壓差讀值；時間為毫秒' },
  { name: 'filterDpStatus()', type: '(filters, readings, { watchPct?, dropPct? }) => FilterDpStatus[]', def: '—', desc: "負載、斜率、預計更換日與狀態 'none' | 'ok' | 'watch' | 'change' | 'drop'" },
  { name: 'filterForecast()', type: '(filter, readings) => { slope, dueAt }', def: '—', desc: '線性迴歸推估' },
  { name: 'filterLoadPct / nextDpReadingId', type: 'function', def: '—', desc: '負載百分比；讀值編號' },
]
// ---- parseGs1 ----
const labelVerifySample = `<ChptLabelVerify
  :fields="[
    { key: 'part', label: '料號', expected: order.partNo, prefix: 'P' },
    { key: 'lot', label: '批號', expected: order.lot, prefix: '1T', ai: '10' },
    { key: 'qty', label: '數量', expected: order.qtyPerBox, prefix: 'Q', ai: '30' },
    { key: 'exp', label: '效期', expected: order.expiry, ai: '17', optional: true },
  ]"
  separator="~"
  :auto-reset="1500"
  @pass="(values) => api.labelChecked(boxId, values)"
  @fail="(r) => api.labelRejected(boxId, r.mismatched)"
/>`
const labelVerifyProps = [
  { name: 'fields', type: 'LabelField[]', def: '—', desc: '要比對的欄位（必填）' },
  { name: 'separator', type: 'string', def: 'undefined', desc: '掃描槍用來代替 GS1 分隔字元的字元（例如 ~）' },
  { name: 'autoReset', type: 'number', def: '0', desc: 'PASS 後幾毫秒自動清空；0 不自動' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '整頁監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const labelVerifyEvents = [
  { name: 'scan', type: '(code: string, keys: string[])', def: '—', desc: '每次掃描；keys 為填入的欄位，空陣列表示對不上' },
  { name: 'pass', type: '(values: Record<string, string>, result)', def: '—', desc: '全部相符' },
  { name: 'fail', type: '(result: LabelVerifyResult, values)', def: '—', desc: '有欄位不符；result.mismatched 為不符的欄位' },
  { name: 'scan(code) / reset() / result / values', type: '—', def: '—', desc: '用程式掃描；清空；目前結果與值' },
]
const labelVerifyHelpers = [
  { name: 'LabelField', type: '{ key, label, expected, display?, ai?, prefix?, match?, optional? }', def: '—', desc: 'expected：字串、數字、RegExp 或 (value) => boolean' },
  { name: 'extractLabelValues(code, fields, { separator })', type: '=> { key, value }[]', def: '—', desc: '一個條碼填入哪些欄位' },
  { name: 'verifyLabel(fields, values)', type: '=> LabelVerifyResult', def: '—', desc: "{ status: 'pending' | 'pass' | 'fail', items, mismatched, missing }" },
  { name: 'compareLabelValue(expected, value)', type: '=> boolean', def: '—', desc: '單欄比對' },
]
const gs1Sample = `import { parseGs1 } from '@/components/library'

// 掃描槍設定成把 GS 送成 ~
function onScan(code) {
  const r = parseGs1(code, { separator: '~' })
  if (!r.ok) return showError(r.errors)
  if (r.gtin !== workOrder.gtin) return showError('料號不符')
  if (r.expiry && r.expiry < today) return showError('已過期')
  receive({ gtin: r.gtin, lot: r.lot, serial: r.serial, qty: r.quantity ?? 1 })
}`
const gs1Rows = [
  { name: 'parseGs1(text, { separator, referenceYear })', type: '=> Gs1Result', def: '—', desc: '解析；separator 是掃描槍代替 GS 的字元，referenceYear 為日期年份換算基準（預設今年）' },
  { name: 'Gs1Result', type: '{ ok, elements, errors, symbology, gtin?, lot?, serial?, expiry?, productionDate?, quantity?, sscc? }', def: '—', desc: 'ok 表示全部解析成功且檢查碼正確' },
  { name: 'Gs1Element', type: '{ ai, key, title, raw, value, valid, unit? }', def: '—', desc: 'value：日期為 YYYY-MM-DD、計量為數字、其他為字串；valid 為檢查碼是否正確' },
  { name: 'Gs1Error', type: '{ code, ai?, at }', def: '—', desc: "code：empty / unknown-ai / too-short / too-long / invalid-format / invalid-date / check-digit / duplicate-ai" },
  { name: 'formatGs1(elements) / buildGs1(elements, separator)', type: '=> string', def: '—', desc: '轉成人看的 (AI) 格式；組出條碼用的原始字串（可變長度欄位後補 GS）' },
  { name: 'isValidGtin(code) / gs1CheckDigit(digits)', type: '函式', def: '—', desc: 'GTIN-8/12/13/14 檢查；計算 mod 10 檢查碼' },
  { name: 'parseGs1Date(yymmdd) / lookupGs1Ai(text)', type: '函式', def: '—', desc: '日期轉換（日 00 為月底）；查 AI 定義' },
]

// ---- ChptBadgeLogin ----
// ---- ChptEsdCheck ----
const esdCheckSample = `<ChptEsdCheck
  v-model="esdRecords"
  :lookup="(badge) => api.findByBadge(badge)"
  :valid-for="8 * 3600_000"
  title="SMT 二線 ESD 管制區"
  @pass="(record) => api.saveEsd(record)"
  @fail="(record) => api.saveEsd(record)"
/>

// 其他站：同一份紀錄判斷能不能作業
import { esdAllowed, esdStatus } from '@/components/library'
const canWork = computed(() => esdAllowed(esdStatus(esdRecords.value, operator.value.id, Date.now())))`
const esdCheckProps = [
  { name: 'v-model', type: 'EsdRecord[]', def: '—', desc: '點檢紀錄（必填）；可以只放今天的' },
  { name: 'kinds', type: "Array<'wrist' | 'foot'>", def: "['wrist', 'foot']", desc: '要測的項目' },
  { name: 'validFor', type: 'number', def: '28800000', desc: '通過後有效多久（毫秒，預設 8 小時）' },
  { name: 'soonMs', type: 'number', def: '1800000', desc: '剩下多久算快到期（毫秒，預設 30 分鐘）' },
  { name: 'lookup', type: '(badge) => Operator | null | Promise', def: '—', desc: '識別證查人員；沒給時識別證號碼就是工號' },
  { name: 'title', type: 'string', def: "''", desc: '標題，例如管制區名稱' },
  { name: 'showRoster', type: 'boolean', def: 'true', desc: '顯示今天測過的人' },
  { name: 'resetAfter', type: 'number', def: '5000', desc: '通過後停留多久回到待刷卡（毫秒）；0 不自動' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '監聽刷卡（掃描槍 / 讀卡機）' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入工號' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const esdCheckEvents = [
  { name: 'scan', type: '(operator, status: EsdStatus)', def: '—', desc: '刷卡（目前狀態）' },
  { name: 'unknown', type: '(badge)', def: '—', desc: '查無此人' },
  { name: 'pass', type: '(record: EsdRecord)', def: '—', desc: '測試通過' },
  { name: 'fail', type: '(record: EsdRecord)', def: '—', desc: '測試沒通過' },
  { name: 'expired', type: '(status: EsdStatus)', def: '—', desc: '有人的有效期限到了' },
  { name: 'scan() / submit() / retry() / cancel() / statusOf() / roster', type: 'function / value', def: '—', desc: '用程式刷卡、送出結果（測試器回報）、重測、回到待刷卡、查某人狀態；今天測過的人' },
]
const esdCheckHelpers = [
  { name: 'EsdRecord', type: '{ operator, name?, at, results: { wrist?, foot? }, pass }', def: '—', desc: '一次點檢紀錄' },
  { name: 'esdStatus(records, operator, now, { validFor?, soonMs? })', type: '=> EsdStatus', def: '—', desc: "{ state: 'none' | 'valid' | 'expiring' | 'expired' | 'failed', last, expiresAt, remainingMs }" },
  { name: 'esdAllowed / esdPass / esdRoster', type: 'function', def: '—', desc: '能不能進站；這次是否通過；每個人最後的狀態' },
]
// ---- useNfcReader ----
const nfcSample = `import { useNfcReader, nfcSerialToDecimal } from '@/components/library'

const badge = ref() // ChptBadgeLogin
const nfc = useNfcReader({
  // 員工證裡有寫工號就用工號，沒有就用卡號查
  onRead: (card) => badge.value.lookup(card.text || nfcSerialToDecimal(card.serialNumber, { reverse: true, bytes: 4 })),
  onError: (kind) => kind === 'denied' && toast.warning('請允許網站使用 NFC'),
})

// 第一次要在點擊時開始（之後授權記住）
<ChptButton v-if="nfc.isSupported" icon="nfc" @click="nfc.start()">啟用 NFC 刷卡</ChptButton>

// 製作設備標籤
await nfc.write('EQ-IM-03')`
const nfcApi = [
  { name: 'onRead', type: '(result: NfcReadResult) => void', def: '—', desc: '讀到一張卡' },
  { name: 'onError', type: "(kind: 'unsupported' | 'denied' | 'unavailable' | 'failed' | 'read', error) => void", def: '—', desc: '啟動或讀取失敗：不支援、沒有權限、NFC 關閉、其他、卡片讀取失敗' },
  { name: 'dedupeMs', type: 'number', def: '1500', desc: '同一張卡在這段時間內重複感應只算一次；0 不過濾' },
  { name: 'reader', type: 'NdefReaderLike', def: 'NDEFReader', desc: '替代瀏覽器的讀卡機（測試、模擬）' },
  { name: 'isSupported', type: 'boolean', def: '—', desc: '能不能用 Web NFC' },
  { name: 'status / scanning / error / last', type: 'Ref', def: '—', desc: "'idle' | 'scanning' | 'error'；正在等卡；錯誤種類；最近讀到的卡" },
  { name: 'start() / stop()', type: '() => Promise<boolean> / () => void', def: '—', desc: '開始讀卡（第一次要在點擊時呼叫）/ 停止' },
  { name: 'write(text, { lang, overwrite })', type: '() => Promise<boolean>', def: '—', desc: '寫入文字紀錄到下一張靠近的卡' },
]
const nfcHelpers = [
  { name: 'NfcReadResult', type: '{ id, serialNumber, records, text, at }', def: '—', desc: 'id 為大寫十六進位卡號；text 為第一筆文字 / 網址紀錄' },
  { name: 'normalizeNfcSerial(serial)', type: 'string', def: '—', desc: "'04:a2:3b' → '04A23B'" },
  { name: 'nfcSerialToDecimal(serial, { reverse, bytes })', type: 'string', def: '—', desc: '轉十進位卡號；reverse 反轉位元組（little-endian），bytes 只取前幾個' },
  { name: 'decodeNfcRecord(record) / toNfcResult(event)', type: 'NfcRecord / NfcReadResult', def: '—', desc: '解碼 NDEF 紀錄 / 整理讀取事件' },
  { name: 'isNfcSupported()', type: 'boolean', def: '—', desc: '這個瀏覽器能不能用 Web NFC' },
  { name: 'createSimulatedNfcReader()', type: '{ tap(uid, text?), fail(), scanning, written }', def: '—', desc: '模擬讀卡機' },
]

const stockCountSample = `<ChptStockCount
  v-model="counts"
  :items="countList"
  :tolerance="{ abs: 2, percent: 1 }"
  scan-mode="locate"
  @count="(item, qty) => api.saveCount(sheetId, item.code, qty)"
  @complete="(s) => s.exceptions ? openRecount() : submitSheet()"
/>

// items：{ code, name?, location?, systemQty, unit?, barcodes? }
const countList = await api.countSheet(sheetId)`
const stockCountProps = [
  { name: 'items', type: 'StockItem[]', def: '—', desc: '盤點清單（必填）' },
  { name: 'v-model', type: 'Record<string, number | null>', def: '{}', desc: '料號 → 實盤數量；沒有或 null 為未盤' },
  { name: 'tolerance', type: '{ abs?, percent? } | null', def: 'null', desc: '容差：差異絕對值或百分比在範圍內算「容差內」（任一符合即可）' },
  { name: 'blind', type: 'boolean', def: 'false', desc: '盲盤：不顯示帳面數量、差異與統計' },
  { name: 'scanMode', type: "'locate' | 'increment'", def: "'locate'", desc: '掃描時跳到該項並聚焦數量欄；或每掃一次 +1' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '整頁監聽掃描槍' },
  { name: 'decimals', type: 'number', def: '0', desc: '數量小數位數' },
  { name: 'maxHeight', type: 'string', def: "'28rem'", desc: '清單最大高度（超過時捲動）' },
  { name: 'exportable', type: 'boolean', def: 'true', desc: '顯示匯出 CSV 按鈕' },
  { name: 'filename', type: 'string', def: "'stock-count'", desc: '匯出檔名' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不能改、不收掃描）' },
]
const stockCountEvents = [
  { name: 'update:modelValue', type: '(counts: StockCounts)', def: '—', desc: '實盤數量改變' },
  { name: 'count', type: '(item: StockItem, qty: number | null)', def: '—', desc: '某一項改了數量（可以逐筆存到後端）' },
  { name: 'scan', type: '(code: string, item: StockItem | undefined)', def: '—', desc: '掃到條碼；清單外為 undefined' },
  { name: 'complete', type: '(summary: StockCountSummary)', def: '—', desc: '全部盤完：total、match、within、over、short、exceptions' },
  { name: 'locate(code)', type: '=> StockItem | undefined', def: '—', desc: '用程式模擬掃描' },
  { name: 'setCount(code, qty) / exportFile() / summary', type: '—', def: '—', desc: '設定數量；匯出；目前統計' },
]
const stockCountHelpers = [
  { name: 'StockItem', type: '{ code, name?, location?, systemQty, unit?, barcodes? }', def: '—', desc: 'barcodes：其他掃得到這個料的條碼（箱碼、供應商料號）' },
  { name: 'stockVariance(system, counted, tolerance?)', type: '=> { status, diff, percent }', def: '—', desc: "status：'pending' | 'match' | 'within' | 'over' | 'short'" },
  { name: 'summarizeStockCount(items, counts, tolerance?)', type: '=> StockCountSummary', def: '—', desc: '各狀態項數與已盤、異常項數' },
  { name: 'findStockItem(items, code)', type: '=> StockItem | undefined', def: '—', desc: '依料號或 barcodes 找（不分大小寫）' },
]
const fifoSample = `<ChptFifoCheck
  :lots="lots"
  rule="fefo"
  :tolerance-days="7"
  :override-reasons="['舊批在別的倉庫', '客戶指定批號']"
  @accept="(lot) => api.issue(order.no, lot.lotId, qty)"
  @override="(lot, reason, r) => api.issue(order.no, lot.lotId, qty, { fifoOverride: reason, skipped: r.older.map((l) => l.lotId) })"
/>

// 掃描料號後取得這個料號的庫存批
const lots = await api.lots(partNo) // [{ lotId, date, expiry?, qty, location?, unit?, hold? }]`
const fifoProps = [
  { name: 'lots', type: 'FifoLot[]', def: '—', desc: '同一料號的庫存批（必填）' },
  { name: 'rule', type: "'fifo' | 'fefo'", def: "'fifo'", desc: '依入庫日期或依有效期限（沒有期限的排最後）' },
  { name: 'toleranceDays', type: 'number', def: '0', desc: '和應先用的批相差幾天內不算跳批' },
  { name: 'allowOverride', type: 'boolean', def: 'true', desc: '跳批時可以填原因強制使用' },
  { name: 'overrideReasons', type: 'string[]', def: '[]', desc: '強制使用原因的選項；空陣列為自由輸入' },
  { name: 'showQueue / maxQueue', type: 'boolean / number', def: 'true / 5', desc: '顯示可用批順序；最多幾批' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '整頁監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const fifoEvents = [
  { name: 'accept', type: '(lot: FifoLot, result: FifoResult)', def: '—', desc: '這一批可以用' },
  { name: 'skip', type: '(lot: FifoLot, result: FifoResult)', def: '—', desc: '掃到較新的批；result.older 為應先用的批' },
  { name: 'override', type: '(lot: FifoLot, reason: string, result: FifoResult)', def: '—', desc: '填原因強制使用' },
  { name: 'reject', type: '(code: string, result: FifoResult)', def: '—', desc: "過期、凍結、沒有數量、不在清單（result.status：'expired' | 'hold' | 'empty' | 'unknown'）" },
  { name: 'check(code) / reset() / queue', type: '—', def: '—', desc: '用程式檢查；清掉結果；目前可用批順序' },
]
const fifoHelpers = [
  { name: 'FifoLot', type: '{ lotId, date, expiry?, qty, location?, unit?, hold? }', def: '—', desc: 'date / expiry 可以是日期字串、epoch 毫秒或 Date' },
  { name: 'checkFifo(lots, lotId, { rule, toleranceDays, now })', type: '=> FifoResult', def: '—', desc: '{ status, lot, older, next }' },
  { name: 'fifoQueue(lots, rule, now)', type: '=> FifoLot[]', def: '—', desc: '可用批依使用順序排好' },
  { name: 'isLotAvailable / isLotExpired', type: '(lot, now?) => boolean', def: '—', desc: '有數量、沒凍結、沒過期 / 已過期' },
]
const qualSample = `<ChptBadgeLogin :resolve="api.findOperator" />
<ChptQualificationGate
  :operator="operator"
  :skills="skills"
  :requirements="station.requirements"
  :station="station.name"
  allow-override
  @confirm="startJob"
  @override="(r) => authorize.open({ reason: r.blocking })"
/>

// 換人時查這個人的技能
watch(operator, async (op) => (skills.value = op ? await api.skills(op.id) : {}))

// 工站要求
const requirements = [
  { skill: 'reflow', name: '回焊爐操作', level: 3 },
  { skill: 'esd', name: 'ESD 防護證照', level: 1 },
  { skill: 'aoi', name: 'AOI 判讀', level: 2, required: false },
]`
const qualProps = [
  { name: 'operator', type: '{ id, name } | null', def: 'null', desc: '目前作業員（例如 useOperator 的 operator）' },
  { name: 'skills', type: 'OperatorSkills', def: '{}', desc: '技能代碼 → { level, expiresAt? } 或等級數字' },
  { name: 'requirements', type: 'QualificationRequirement[]', def: '—', desc: '工站要求（必填）' },
  { name: 'station', type: 'string', def: "''", desc: '工站名稱' },
  { name: 'warnDays', type: 'number', def: '30', desc: '幾天內到期提醒' },
  { name: 'defaultLevel', type: 'number', def: '3', desc: '要求沒寫等級時要幾級' },
  { name: 'maxLevel', type: 'number', def: '4', desc: '等級最高幾級（顯示用）' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '現在時間（測試、回放用）' },
  { name: 'confirmable', type: 'boolean', def: 'true', desc: '顯示「開始作業」按鈕' },
  { name: 'allowOverride', type: 'boolean', def: 'false', desc: '不合格時顯示「主管放行」' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（隱藏按鈕）' },
]
const qualEvents = [
  { name: 'change', type: '(result: QualificationResult)', def: '—', desc: '換人或結果改變' },
  { name: 'confirm', type: '(result: QualificationResult)', def: '—', desc: '按「開始作業」' },
  { name: 'override', type: '(result: QualificationResult)', def: '—', desc: '按「主管放行」；result.blocking 為不符的項目' },
  { name: 'result / confirm()', type: 'ComputedRef / function', def: '—', desc: '目前結果；用程式按開始作業' },
]
const qualHelpers = [
  { name: 'QualificationRequirement', type: '{ skill, name?, level?, required? }', def: '—', desc: 'required: false 為建議項目' },
  { name: 'checkQualification(skills, requirements, { now, warnDays, defaultLevel })', type: '=> QualificationResult', def: '—', desc: "{ status: 'ok' | 'warn' | 'blocked', items, blocking, warnings }" },
  { name: 'checkRequirement(skills, requirement, options)', type: '=> QualificationItem', def: '—', desc: "status：'ok' | 'expiring' | 'missing' | 'low' | 'expired'；level、needed、expiresAt、daysLeft" },
]
const putawaySample = `<ChptPutaway
  v-model="tasks"
  mode="putaway"
  allow-redirect
  @confirm="(task, location, redirected) => api.putaway(task.id, location, { redirected })"
  @complete="() => api.closeReceipt(receipt.no)"
/>

// 收料單的上架任務
const tasks = ref(await api.putawayTasks(receipt.no)) // [{ id, item, location, name?, qty?, unit? }]`
const putawayProps = [
  { name: 'v-model', type: 'PutawayTask[]', def: '—', desc: '任務清單（必填）；完成的會寫回 done、doneAt、actualLocation' },
  { name: 'mode', type: "'putaway' | 'pick'", def: "'putaway'", desc: '先掃物品再掃儲位 / 先掃儲位再掃物品' },
  { name: 'allowRedirect', type: 'boolean', def: 'false', desc: '上架時儲位滿了可以改放別處' },
  { name: 'showList', type: 'boolean', def: 'true', desc: '顯示任務清單' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '整頁監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const putawayEvents = [
  { name: 'select', type: '(tasks: PutawayTask[])', def: '—', desc: '上架掃到物品（一筆）或揀貨掃到儲位（這裡的任務）' },
  { name: 'confirm', type: '(task, location: string, redirected: boolean)', def: '—', desc: '完成一個任務' },
  { name: 'reject', type: "(code, reason: 'unknown' | 'done' | 'wrong-location' | 'wrong-item' | 'empty-location', expected: string | null)", def: '—', desc: 'expected 為該去的儲位或該拿的物品' },
  { name: 'undo / complete', type: '(task) / (tasks)', def: '—', desc: '取消完成；全部完成' },
  { name: 'scan(code) / cancel() / undo(id) / active / activeLocation', type: '—', def: '—', desc: '用程式掃描；取消目前步驟；取消完成；目前的任務 / 儲位' },
]
const putawayHelpers = [
  { name: 'PutawayTask', type: '{ id, item, location, name?, qty?, unit?, done?, doneAt?, actualLocation? }', def: '—', desc: 'actualLocation 與 location 不同表示改放別處' },
  { name: 'findTaskByItem / openTasksAt / sortByLocation', type: 'function', def: '—', desc: '依物品找任務（未完成優先）；某儲位未完成的任務；依儲位自然排序' },
  { name: 'completeTask / reopenTask', type: '(tasks, id, …) => PutawayTask[]', def: '—', desc: '回傳新的清單' },
  { name: 'normalizeCode / sameCode', type: 'function', def: '—', desc: '轉大寫、去空白後比對' },
]
const cartonSample = `<ChptCartonPack
  v-model="cartons"
  :capacity="model.perCarton"
  :total="order.qty"
  :order-no="order.no"
  id-pattern="{parent}-C{nn}"
  :pattern="/SN\\d{6}/"
  @close="(c) => printer.print(cartonLabel(c))"
  @complete="(all) => api.shipReady(order.no, all)"
/>`
const cartonProps = [
  { name: 'v-model', type: 'Carton[]', def: '[]', desc: '箱子：{ id, units, closed, closedAt? }' },
  { name: 'capacity', type: 'number', def: '—', desc: '每箱幾個（必填）' },
  { name: 'total', type: 'number | null', def: 'null', desc: '這張單要裝的總數；到了不再收' },
  { name: 'orderNo', type: 'string', def: "''", desc: '工單 / 出貨單號（箱號的 {parent}）' },
  { name: 'idPattern', type: 'string', def: "'C{nnn}'", desc: '箱號格式：{parent}、{n} / {nn} / {nnn}' },
  { name: 'pattern', type: 'RegExp | null', def: 'null', desc: '序號格式（整串要符合）' },
  { name: 'uppercase', type: 'boolean', def: 'true', desc: '轉大寫' },
  { name: 'autoClose', type: 'boolean', def: 'true', desc: '裝滿自動封箱' },
  { name: 'unitLabel', type: 'string', def: "'pcs'", desc: '數量單位（顯示用）' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '整頁監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const cartonEvents = [
  { name: 'add', type: '(code: string, carton: Carton)', def: '—', desc: '裝進一個序號' },
  { name: 'reject', type: "(code, reason: 'empty' | 'pattern' | 'duplicate' | 'complete', carton: Carton | null)", def: '—', desc: '拒收；重複時 carton 為原本那一箱' },
  { name: 'close', type: '(carton: Carton)', def: '—', desc: '封箱（裝滿或手動）；在這裡列印箱標籤' },
  { name: 'print / reopen', type: '(carton: Carton)', def: '—', desc: '補印標籤；重開已封的箱' },
  { name: 'remove', type: '(code: string, carton: Carton)', def: '—', desc: '從目前的箱子移除' },
  { name: 'complete', type: '(cartons: Carton[])', def: '—', desc: '總數到了' },
  { name: 'add(code) / closeCurrent() / reopen(id) / removeUnit(code)', type: 'function', def: '—', desc: '用程式操作' },
]
const cartonHelpers = [
  { name: 'Carton', type: '{ id, units: string[], closed, closedAt? }', def: '—', desc: '同一時間只有一個開著的箱子（最後一個沒封的）' },
  { name: 'packUnit(cartons, code, { capacity, newId, autoClose, now })', type: '=> { cartons, carton, closed, opened }', def: '—', desc: '裝一個（回傳新的清單）' },
  { name: 'findUnitCarton(cartons, code) / openCarton(cartons) / packedCount(cartons)', type: 'function', def: '—', desc: '序號在哪一箱；目前開著的箱；總件數' },
]
const badgeSample = `import { ChptBadgeLogin, useOperator } from '@/components/library'

// 依識別證號碼查作業員；找不到回傳 null
const resolve = (code) => api.get(\`/operators/by-badge/\${code}\`).then((r) => r.data ?? null)

<ChptBadgeLogin :resolve="resolve" :pattern="/^E\\d{4}$/" :idle-timeout="10 * 60_000"
  :max-age="12 * 3600_000" @login="loadMyTasks" />

// 報工時帶上目前作業員
const { operator } = useOperator()
submit({ ...report, operatorId: operator.value?.id })`
const badgeProps = [
  { name: 'resolve', type: '(code) => Operator | null | Promise', def: '必填', desc: '依刷到的號碼查詢作業員 { id, name, role?, avatar? }' },
  { name: 'pattern', type: 'RegExp', def: '—', desc: '識別證格式；掃描不符合時不理會，手動輸入不符合時顯示錯誤' },
  { name: 'storageKey', type: 'string | false', def: "'chpt-operator'", desc: '保存登入的 localStorage key；同一個 key 共用狀態；false 不保存' },
  { name: 'maxAge', type: 'number', def: '0', desc: '保存的登入多久後失效（毫秒）；0 不限' },
  { name: 'idleTimeout', type: 'number', def: '0', desc: '閒置多久自動登出（毫秒）；0 不登出。只在建立時讀取' },
  { name: 'confirmSwitch', type: 'boolean', def: 'true', desc: '已登入時別人刷卡，先確認再換人' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '整頁監聽掃描槍；同一頁有多個時只讓一個監聽' },
  { name: 'scanToLogout', type: 'boolean', def: 'true', desc: '刷自己的卡登出' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '卡片版顯示手動輸入工號' },
  { name: 'sound', type: 'boolean', def: 'false', desc: '登入、登出、錯誤的提示音（useBeep）' },
  { name: 'variant', type: "'card' | 'inline'", def: "'card'", desc: '卡片或頁首一行版' },
  { name: 'label', type: 'string', def: "''", desc: '無障礙名稱' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不接收掃描）' },
  { name: '@login', type: 'event (operator)', def: '—', desc: '登入（換人時也會送）' },
  { name: '@logout', type: 'event (operator, reason)', def: '—', desc: "登出；reason 為 'manual' | 'scan' | 'switch' | 'idle'" },
  { name: '@switch', type: 'event (next, previous)', def: '—', desc: '換人' },
  { name: '@error', type: 'event (code, reason)', def: '—', desc: "'unknown' 找不到、'invalid' 格式不符、'failed' resolve 丟出錯誤" },
]
const operatorApi = [
  { name: 'storageKey / maxAge', type: 'string | false / number', def: "'chpt-operator' / 0", desc: '與元件相同；同一個 key 在整個頁面共用' },
  { name: 'operator', type: 'ComputedRef<Operator | null>', def: '—', desc: '目前作業員' },
  { name: 'since / loggedIn', type: 'ComputedRef', def: '—', desc: '登入時間（epoch 毫秒）；是否已登入' },
  { name: 'login(operator) / logout()', type: '函式', def: '—', desc: '直接設定或清除（不經過元件、不送事件）' },
]
const sequenceSample = `<ChptScanSequence
  v-model="record"
  :items="items"
  :label="'工單 ' + wo"
  sound
  :auto-restart="3000"
  @complete="submitAssembly"
/>

const items = [
  { key: 'base',  label: '底座 MB-100', match: 'MB-100' },
  { key: 'motor', label: '馬達',        match: /^MT-24V-\\d{4}$/ },
  { key: 'screw', label: '螺絲 M4',     match: /^SC-M4-\\d{3}$/, qty: 4 },
  { key: 'label', label: '產品標籤',    match: (code) => code.startsWith('LBL-') },
]`
const sequenceProps = [
  { name: 'items', type: 'ScanSequenceItem[]', def: '—', desc: '清單：{ key, label, match, qty?, description? }' },
  { name: 'v-model', type: 'Record<string, string[]>', def: '{}', desc: '已掃紀錄（key → 條碼）' },
  { name: 'ordered', type: 'boolean', def: 'true', desc: '必須依清單順序' },
  { name: 'allow-duplicate', type: 'boolean', def: 'false', desc: '同一個條碼可以掃多次' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '整頁監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'show-codes', type: 'boolean', def: 'true', desc: '在每一項下面列出已掃到的條碼' },
  { name: 'announce', type: 'boolean', def: 'true', desc: '報讀結果（錯誤為 assertive）' },
  { name: 'sound', type: 'boolean', def: 'false', desc: '正確 / 錯誤 / 完成提示音' },
  { name: 'auto-restart', type: 'number', def: '0', desc: '全部完成後多久自動重新開始（毫秒）' },
  { name: 'label', type: 'string', def: "''", desc: '標題（工單號）；也是區塊的無障礙名稱' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（不接受掃描）' },
  { name: '@scan', type: '(item, code) => void', def: '—', desc: '掃描正確' },
  { name: '@reject', type: "(code, reason: 'unknown' | 'order' | 'duplicate' | 'done', expected) => void", def: '—', desc: '掃描被擋下' },
  { name: '@complete', type: '(record) => void', def: '—', desc: '全部完成' },
  { name: '@restart', type: '() => void', def: '—', desc: '重新開始' },
]
const sequenceApi = [
  { name: 'applyScan(items, record, code, { ordered, allowDuplicate })', type: 'ScanSequenceResult', def: '—', desc: '正確時 { ok: true, item, record, complete }（新的紀錄，不改原本的），否則 { ok: false, reason, item, expected }' },
  { name: 'matchScanItem(item, code)', type: 'boolean', def: '—', desc: '條碼是否符合項目規則' },
  { name: 'nextScanItem(items, record)', type: 'ScanSequenceItem | null', def: '—', desc: '下一個要掃的項目；全部完成為 null' },
  { name: 'scanSequenceProgress(items, record)', type: '{ done, total }', def: '—', desc: '已掃次數與總次數（qty 加總）' },
  { name: 'isScanItemDone / scannedCount', type: 'boolean / number', def: '—', desc: '單一項目是否掃完、已掃次數' },
]

// ---- ChptCameraScanner ----
// 一進頁面不自動開相機（會跳權限詢問）：按「開啟相機」才開
const cameraOn = ref(false)
const cameraContinuous = ref(true)
const cameraError = ref('')
const cameraLog = ref([])
function onCameraScan(code) {
  cameraLog.value = [code, ...cameraLog.value].slice(0, 8)
}
// ---- ChptSerialCollector ----
const serialSample = `<ChptSerialCollector
  v-model="carton.serials"
  :label="\`外箱 \${carton.no}\`"
  :target="carton.qty"
  :pattern="/^SN\\d{8}$/"
  :exists="(sn) => api.get(\`/serials/\${sn}/used\`).then((r) => r.used)"
  :filename="carton.no"
  :export-extra="{ 箱號: carton.no }"
  @complete="saveCarton"
/>`
const serialProps = [
  { name: 'v-model', type: 'string[]', def: '[]', desc: '已收集的序號（依掃描順序）' },
  { name: 'target', type: 'number | null', def: 'null', desc: '目標數量；到了就不再收並送出 complete' },
  { name: 'pattern', type: 'RegExp | null', def: 'null', desc: '格式（整串要符合，轉大寫後比對）' },
  { name: 'validate', type: '(code, list) => true | string', def: 'null', desc: '自訂規則；回傳字串為錯誤訊息' },
  { name: 'exists', type: '(code) => boolean | Promise<boolean>', def: 'null', desc: '後端檢查是否已用過（例如已裝在別箱），true 表示已存在' },
  { name: 'uppercase', type: 'boolean', def: 'true', desc: '轉大寫' },
  { name: 'listen', type: 'boolean', def: 'true', desc: '整頁監聽掃描槍' },
  { name: 'manual', type: 'boolean', def: 'true', desc: '顯示手動輸入' },
  { name: 'removable', type: 'boolean', def: 'true', desc: '每筆可刪除' },
  { name: 'toolbar', type: 'boolean', def: 'true', desc: '顯示複製、匯出 CSV、清空' },
  { name: 'newestFirst', type: 'boolean', def: 'true', desc: '最新的排在最前面' },
  { name: 'filename', type: 'string', def: "'serials'", desc: '匯出檔名（不含副檔名）' },
  { name: 'exportExtra', type: 'Record<string, string>', def: '—', desc: '匯出時每列多加的欄位（例如箱號、工單）' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '提示音' },
  { name: 'label / placeholder', type: 'string', def: "''", desc: '標題 / 輸入框提示' },
  { name: 'itemWidth', type: 'number', def: '200', desc: '每筆最小寬度（px）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const serialEvents = [
  { name: 'add', type: '(code: string)', def: '—', desc: '加入一筆' },
  { name: 'remove', type: '(code: string, index: number)', def: '—', desc: '刪除一筆' },
  { name: 'reject', type: "(code, reason: 'empty' | 'pattern' | 'duplicate' | 'invalid' | 'exists' | 'full', message?)", def: '—', desc: '被擋下' },
  { name: 'complete', type: '(list: string[])', def: '—', desc: '達到目標數量' },
  { name: 'clear', type: '()', def: '—', desc: '清空' },
  { name: 'add(code)', type: '(code: string) => Promise<boolean>', def: '—', desc: '用程式加入（RFID、相機掃碼、測試）；回傳是否成功' },
  { name: 'remove(index) / clear() / focus()', type: '() => void', def: '—', desc: '刪除 / 清空 / 聚焦手動輸入' },
]
const serialHelpers = [
  { name: 'normalizeSerial(code, { uppercase })', type: 'string', def: '—', desc: '去掉前後空白與控制字元，預設轉大寫' },
  { name: 'checkSerial(code, list, { pattern, validate })', type: '{ ok, reason?, message?, index? }', def: '—', desc: '格式、重複、自訂規則；重複時 index 為已存在的位置' },
  { name: 'findDuplicateSerials(list)', type: 'string[]', def: '—', desc: '清單中重複的序號（匯入檢查用）' },
  { name: 'serialsToCsv(list, { header, extra, excelText })', type: 'string', def: '—', desc: 'CSV（含 BOM）；excelText 預設 true，用 ="…" 包住避免 Excel 改掉號碼' },
  { name: 'serialsToText(list)', type: 'string', def: '—', desc: '每行一個' },
]

const cameraSample = `<ChptCameraScanner v-model:active="open" @scan="({ text, format }) => receive(text)" />

<!-- 只掃一次就關（例如掃儲位後跳到下一步） -->
<ChptCameraScanner v-model:active="open" :continuous="false" :formats="['qr_code']" @scan="goto" />`
const cameraProps = [
  { name: 'active', type: 'boolean', def: 'true', desc: '開啟相機（v-model:active）；false 時關閉' },
  { name: 'formats', type: 'ScanFormat[]', def: "['qr_code', 'code_128', 'code_39', 'ean_13', 'ean_8']", desc: '要讀的格式（BarcodeDetector 的命名）；退回 jsQR 時只有 qr_code' },
  { name: 'facingMode', type: "'environment' | 'user'", def: "'environment'", desc: '優先用後鏡頭或前鏡頭；有多顆鏡頭時畫面右上角可切換' },
  { name: 'continuous', type: 'boolean', def: 'true', desc: '連續掃描；false 時掃到一次就關閉並送出 update:active false' },
  { name: 'dedupeMs', type: 'number', def: '2000', desc: '同一個內容在這段時間內只算一次（毫秒）' },
  { name: 'interval', type: 'number', def: '200', desc: '每隔幾毫秒解碼一次' },
  { name: 'feedback', type: "'both' | 'beep' | 'vibrate' | 'none'", def: "'both'", desc: '掃到時嗶一聲、震動' },
  { name: 'aspectRatio / width', type: 'string / number', def: "'4 / 3' / 填滿", desc: '畫面比例；固定寬度（px）' },
  { name: 'viewfinder', type: 'boolean', def: 'true', desc: '顯示對準框與掃描線' },
]
const cameraEvents = [
  { name: 'scan', params: '({ text, format })', desc: '掃到一個碼（同一個內容 dedupeMs 內只送一次）' },
  { name: 'error', params: "(kind: 'denied' | 'notFound' | 'inUse' | 'insecure' | 'unsupported' | 'unknown')", desc: '相機開不起來的原因（畫面上也會顯示說明）' },
  { name: 'ready', params: '({ native, formats })', desc: '相機開好、開始掃描；native 為 false 時用的是 jsQR（只讀 QR）' },
  { name: 'update:active', params: '(active: boolean)', desc: 'continuous=false 掃到後送出 false' },
]
const cameraMethods = [{ name: 'start() / stop() / switchCamera()', type: '() => Promise<void> | void', desc: '開啟、關閉相機；切換到下一顆鏡頭' }]

const station = ref(null)
const allowManual = ref(true)
const sound = ref(false)
const duplicate = ref('reject')
const duplicateOptions = [
  { label: '拒絕', value: 'reject' },
  { label: '警告', value: 'warn' },
  { label: '允許', value: 'allow' },
]
const sampleCodes = ['SN-260001', 'SN-260002', 'SN-260001', 'sn-260003', 'SN-26X']
const okCount = ref(0)
const rejectCount = ref(0)
const lastGlobal = ref('')

function onScan() {
  okCount.value++
}
function onReject() {
  rejectCount.value++
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 用掃描槍的速度（每字約 5ms）把條碼打進目前聚焦的元素，最後按 Enter */
async function typeLikeScanner(target, code) {
  for (const ch of code) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true, cancelable: true }))
    if (target instanceof HTMLInputElement) {
      target.value += ch
      target.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: ch }))
    }
    await wait(5)
  }
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
}

async function simulate(code) {
  const input = station.value?.$el.querySelector('input')
  if (!input) return
  input.focus()
  input.value = ''
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'deleteContent' }))
  await typeLikeScanner(input, code)
}

async function simulateGlobal(code) {
  document.activeElement?.blur?.()
  await typeLikeScanner(document.body, code)
}

const stationCode = `<!--
  pattern：整串比對（也可以給 RegExp 或 validator）
  allow-manual=false：只接受掃描槍
  duplicate：'allow' | 'warn' | 'reject'；duplicate-window 為 0 時整個紀錄期間都算重複
-->
<ChptScanInput
  label="序號"
  pattern="SN-\\d{6}"
  transform="upper"
  :allow-manual="false"
  duplicate="reject"
  :duplicate-window="0"
  sound
  show-history
  @scan="({ value, source }) => save(value)"
  @reject="({ reason, message }) => log(reason, message)"
/>`

const globalCode = `<!-- 焦點不在輸入框時也收得到；點到空白處自動聚焦回來 -->
<ChptScanInput capture-global keep-focus @scan="receive" />

<!-- 相機掃碼、RFID：走同樣的驗證與重複判斷 -->
scanInput.value.submit(code)`

const props = [
  { name: 'label / placeholder', type: 'string', def: "'' / 語系（繁中「掃描或輸入條碼」）", desc: '標籤與提示文字' },
  { name: 'size / disabled / fullWidth', type: "ComponentSize / boolean / boolean", def: "'md' / false / true", desc: '尺寸（可由 ChptConfigProvider 統一）、停用、全寬' },
  { name: 'autofocus', type: 'boolean', def: 'true', desc: '掛載時聚焦（掃描站通常要）' },
  { name: 'keepFocus', type: 'boolean', def: 'false', desc: '點到空白處失去焦點時自動聚焦回來；焦點移到其他可操作元素時不搶' },
  { name: 'captureGlobal', type: 'boolean', def: 'false', desc: '焦點不在任何輸入框時也接收掃描槍的輸入（只攔掃描槍速度的按鍵）' },
  { name: 'allowManual', type: 'boolean', def: 'true', desc: '接受手動輸入；false 時手打的內容會被拒絕' },
  { name: 'submitKeys', type: 'string[]', def: "['Enter']", desc: "送出的按鍵（掃描槍設定的結尾字元）；含 'Tab' 時只在有內容時攔下" },
  { name: 'scanSpeed', type: 'number', def: '40', desc: '平均按鍵間隔不超過這個值（ms）才算掃描槍；藍牙槍可調高' },
  { name: 'minLength', type: 'number', def: '1', desc: '條碼最短長度' },
  { name: 'pattern', type: 'RegExp | string | null', def: 'null', desc: '格式；字串時整串比對（自動加 ^…$）' },
  { name: 'validator', type: '(value) => true | string', def: 'null', desc: '自訂驗證；回傳字串為拒絕訊息' },
  { name: 'trim / transform', type: "boolean / 'upper' | 'lower' | (value) => string", def: 'true / null', desc: '去掉前後空白；統一大小寫或自訂轉換（去前綴碼）' },
  { name: 'duplicate / duplicateWindow', type: "'allow' | 'warn' | 'reject' / number", def: "'warn' / 0", desc: '重複條碼的處理；多久之內算重複（ms，0 為整個紀錄期間）' },
  { name: 'showHistory / maxHistory', type: 'boolean / number', def: 'false / 10', desc: '顯示最近的掃描紀錄（狀態、掃描或手動、時間）' },
  { name: 'sound / vibrate', type: 'boolean', def: 'false', desc: '嗶聲（成功一聲高音、失敗兩聲低音）與震動回饋' },
  { name: 'hideKeyboard', type: 'boolean', def: 'false', desc: '不跳出螢幕鍵盤（手持掃描器、平板）' },
  { name: 'showSubmit', type: 'boolean', def: 'false', desc: '顯示「送出」鈕（觸控裝置手動輸入）' },
  { name: 'errorText', type: 'string', def: "''", desc: '錯誤訊息（放在 ChptFormItem 裡時自動取驗證結果）' },
]
const events = [
  { name: 'scan', params: '(result: ScanResult)', desc: "接受的條碼：{ value, raw, source: 'scanner' | 'manual', status: 'ok' | 'duplicate', message, at }" },
  { name: 'reject', params: '(result: ScanResult)', desc: "拒絕的輸入；reason 為 'manual' | 'tooShort' | 'invalid' | 'duplicate'" },
  { name: 'ime-detected', params: '—', desc: '偵測到中文輸入法組字（掃描槍的輸入會被吃掉）' },
]
const methods = [
  { name: 'focus()', type: '() => void', desc: '聚焦輸入框' },
  { name: 'submit(value, source?)', type: "(string, 'scanner' | 'manual') => ScanResult | null", desc: '以程式送入一筆（相機掃碼、RFID），走同樣的驗證、重複判斷與回饋' },
  { name: 'clearHistory()', type: '() => void', desc: '清除紀錄（也重置重複判斷）' },
  { name: 'history', type: 'Ref<ScanResult[]>', desc: '最近的紀錄（最新在前）' },
]
</script>
