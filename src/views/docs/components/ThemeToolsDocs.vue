<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">🌗</span>
        <h1 class="text-4xl font-bold text-content-primary">主題與工具元件</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptDarkModeToggle（深色模式切換）、ChptHeaderLogoutButton（登出按鈕），以及 ChptPageSwitcher、
        ChptTabNavigation、ChptModalDock 等工具類包裝元件。
      </p>
    </div>

    <!-- ============ ChptDarkModeToggle ============ -->
    <section id="chpt-darkmodetoggle" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDarkModeToggle 深色模式切換</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>App 右上角提供淺／深色主題切換；<code>variant</code> 分 fancy（SVG 動畫）與
        simple（按鈕）兩種外觀。選過的會記住，下次打開還是一樣。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDarkModeToggle } from '@/components/library'</code>
      </p>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="bg-surface-secondary rounded-lg p-6 border border-stroke-light flex flex-col items-center gap-3">
          <p class="text-sm font-semibold text-content-primary">variant="fancy"（SVG 動畫）</p>
          <ChptDarkModeToggle variant="fancy" />
          <p class="text-xs text-content-tertiary">狀態：{{ isDark ? '深色' : '淺色' }}</p>
        </div>
        <div class="bg-surface-secondary rounded-lg p-6 border border-stroke-light flex flex-col items-center gap-3">
          <p class="text-sm font-semibold text-content-primary">variant="simple"（按鈕）</p>
          <ChptDarkModeToggle variant="simple" />
          <p class="text-xs text-content-tertiary">狀態：{{ isDark ? '深色' : '淺色' }}</p>
        </div>
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="darkModeSample" />
      </div>

      <ApiTable of="ChptDarkModeToggle" title="Props" :rows="darkModeProps" />
      <ApiTable of="ChptDarkModeToggle" title="Events" :rows="darkModeEvents" />
      <ApiTable of="ChptDarkModeToggle" title="Expose（ref）" :rows="darkModeExpose" />

      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong>整頁只有一份主題，放幾顆切換鈕都會一起變，不能只讓其中一塊變深色。綁了
        <code>v-model:dark-mode</code> 就以外面的值為準，初始值給 <code>useDarkMode().isDark</code>；寫死 <code>false</code> 的話，一打開頁面就把使用者選過的深色切回淺色。
      </p>
    </section>

    <!-- ============ useMediaQuery / useBreakpoints ============ -->
    <section id="use-breakpoints" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useBreakpoints / useMediaQuery 螢幕寬度與偏好</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>樣式能用 Tailwind 的 <code>md:</code> 就用 <code>md:</code>；要在<strong>程式邏輯</strong>裡分窄 / 寬螢幕時才用這個：
          手機改用抽屜、表格改成卡片、圖表少畫幾個刻度、使用者要求「減少動態效果」時不跑動畫。斷點與 Tailwind 一致（<code>md</code> = 寬度 ≥ 768px）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useBreakpoints, useMediaQuery, usePrefersReducedMotion } from '@/components/library'</code>
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-breakpoints-demo>
          <p class="text-sm text-content-secondary">調整視窗寬度看看：</p>
          <p class="mt-1 text-2xl font-bold text-content-primary" data-breakpoints-current>
            目前斷點：<span v-if="bp.current.value" class="font-mono">{{ bp.current.value }}</span>
            <span v-else class="text-base font-medium text-content-secondary">比 sm 還窄</span>
          </p>
          <ul class="mt-3 flex flex-wrap gap-2" aria-label="各斷點是否成立">
            <li class="sr-only-parent" v-for="name in bpNames" :key="name">
              <ChptTag :label="`${name} ≥ ${TAILWIND_BREAKPOINTS[name]}px`" :color="bp[name].value ? 'primary' : 'secondary'" size="sm" />
              <span class="sr-only">{{ bp[name].value ? '成立' : '不成立' }}</span>
            </li>
          </ul>
          <dl class="mt-4 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            <div v-for="row in mediaRows" :key="row.label" class="flex items-center justify-between gap-3 border-b border-stroke-light py-1">
              <dt class="text-content-secondary"><code>{{ row.code }}</code></dt>
              <dd class="font-medium text-content-primary">{{ row.value ? '是' : '否' }}</dd>
            </div>
          </dl>
        </div>
        <ChptCodeBlock class="mt-6" :code="breakpointsSample" />
        <ApiTable of="-" title="API" :rows="breakpointsApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>同一個 query 全站共用一個監聽，元件卸載時自動解除。
          伺服器端（SSR）沒有視窗：預設全部為 false，或給 <code>ssrWidth</code> 依假設寬度判斷，避免 hydration 前後不一致。</p>
      </DocLazy>
    </section>

    <!-- ============ useUrlState ============ -->
    <section id="use-url-state" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useUrlState 網址同步狀態</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>清單頁的搜尋、篩選、分頁、排序、目前頁籤。條件放在網址上：重新整理不會不見、把連結貼給同事就是同一個畫面、
          按「上一頁」回得去。有 vue-router 時用 router，沒有時用瀏覽器的 history。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useUrlState, useUrlParam, urlField } from '@/components/library'</code>
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4 space-y-3" data-url-state-demo>
          <div class="flex flex-wrap items-end gap-3">
            <ChptInput v-model="urlDemo.q" label="關鍵字" placeholder="工單或料號" clearable />
            <ChptSegmented v-model="urlDemo.line" :options="urlLineOptions" aria-label="產線" size="sm" />
            <ChptSwitch v-model="urlDemo.abnormal" label="只看異常" />
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <ChptButton label="上一頁" size="sm" is-outline :disabled="urlDemo.page <= 1" @click="urlDemo.page--" />
            <span class="text-sm tabular-nums text-content-primary">第 {{ urlDemo.page }} 頁</span>
            <ChptButton label="下一頁" size="sm" is-outline @click="urlDemo.page++" />
            <ChptButton label="重設條件" size="sm" icon="restart_alt" class="ml-auto" @click="urlReset" />
          </div>
          <div class="rounded-md border border-stroke-light bg-surface-primary p-3 text-sm">
            <p class="text-xs text-content-tertiary">目前網址的參數（試試重新整理頁面，或改條件後按瀏覽器的上一頁）</p>
            <p class="mt-1 break-all font-mono text-content-primary" data-url-state-query>{{ urlQueryText || '（全部是預設值，網址沒有參數）' }}</p>
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="urlStateSample" />
        <ApiTable of="-" title="API" :rows="urlStateApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>預設用 replace（不產生上一頁紀錄）；要讓每次切換都能「上一頁」時給 <code>history: 'push'</code>，
          但打字搜尋請搭配 <code>debounce</code>，免得每打一個字就多一筆紀錄。條件改變時要不要把頁碼歸 1 由你決定（通常要）。
          網址是使用者可以亂改的輸入：格式不對的值會退回預設值，但數值範圍（例如頁碼不能超過總頁數）仍要自己檢查。</p>
      </DocLazy>
    </section>

    <!-- ============ useStorage ============ -->
    <section id="use-storage" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useStorage 本機儲存</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>記住使用者自己的偏好（列高、每頁筆數、最近選的產線）、還沒送出的草稿。存在瀏覽器裡，重新整理不會不見，
          其他分頁改了也會同步過來。要讓同事看到同一個畫面請用 useUrlState；要跟著帳號走（換電腦也在）請存後端。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useStorage } from '@/components/library'</code>
        </p>
        <StorageDemo />
        <ChptCodeBlock class="mt-6" :code="storageSample" />
        <ApiTable of="-" title="API" :rows="storageApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>私密瀏覽、儲存空間停用或已滿時寫不進去，但畫面上的值照常可用，<code>error</code> 會告訴你原因。
          存的資料使用者可以自己改、也可能是舊版程式存的：用 <code>validate</code> 擋格式不對的資料，格式改版時加 <code>version</code> 與 <code>migrate</code>。
          不要存密碼、權杖等敏感資料。key 請加上系統名稱前綴（例如 <code>mes:</code>），避免和同網域的其他系統衝突。</p>
      </DocLazy>
    </section>

    <!-- ============ useBroadcast / useTabLeader ============ -->
    <section id="use-broadcast" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useBroadcast / useTabLeader 跨分頁同步</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>現場常同時開好幾個分頁（看板、工單、警報）。<code>useBroadcast</code> 在分頁之間傳訊息：
          一個分頁登出，其他分頁也回登入頁；改了工單，其他分頁的清單重新整理。<code>useTabLeader</code> 在同名的分頁中選出一個負責的：
          開了五個看板，警報聲只響一次、輪詢只跑一份；負責的分頁關掉時自動交給下一個。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useBroadcast, useTabLeader } from '@/components/library'</code>
          —— 下面是真的跨分頁：按「在新分頁開啟這一頁」，在任一個分頁按按鈕，另一個會收到；只有一個分頁會顯示「負責播放警報聲」。
        </p>
        <BroadcastDemo />
        <ChptCodeBlock class="mt-6" :code="broadcastSample" />
        <ApiTable of="-" title="useBroadcast(name, options)" :rows="broadcastApi" />
        <ApiTable of="-" title="useTabLeader(name, options)" :rows="tabLeaderApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>訊息只送到<strong>其他</strong>分頁；要存起來、重新整理後還在的狀態用 useStorage（它本身也會跨分頁同步）。
          沒有 BroadcastChannel 的瀏覽器退回 localStorage 的 storage 事件，訊息要能 JSON 化。訊息來自同一網站的其他分頁，但仍是使用者端的資料：
          收到「登出」可以直接執行，收到要寫資料的指令請再跟後端確認。不支援 Web Locks 的瀏覽器裡每個分頁都當自己是負責的（不會變成沒人負責）。</p>
      </DocLazy>
    </section>

    <!-- ============ useHistory ============ -->
    <section id="use-history" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useHistory 復原 / 重做</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>編輯器類的畫面：產線配置、標籤設計、看板版面、配方參數表。使用者敢放手調整，因為隨時可以復原；
          刪除也可以不用每次都跳確認，改成「刪除後可復原」。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useHistory } from '@/components/library'</code>
        </p>
        <HistoryDemo />
        <ChptCodeBlock class="mt-6" :code="historySample" />
        <ApiTable of="-" title="API" :rows="historyApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>每一步存一份完整複本，適合表單、配置這類中小型資料；
          上萬筆的表格請只記錄變更的部分（自己用 <code>manual</code> + <code>commit</code> 控制）。從伺服器重新載入資料前呼叫 <code>pause()</code>、載入後 <code>resume()</code>，
          使用者就不會「復原」回伺服器的舊資料。已經存到後端的變更，復原只改畫面，要不要再存一次由你決定。</p>
      </DocLazy>
    </section>

    <!-- ============ usePermission ============ -->
    <section id="use-permission" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">usePermission / ChptCan / v-can 權限控制</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>同一個畫面給不同身分的人用：作業員只能看、品管可以編輯、主管可以刪除。
          在登入後的版面呼叫一次 <code>providePermission</code>，底下用三種方式控制：
          <code>ChptCan</code> 沒權限就不渲染（可給替代內容）、<code>v-can</code> 沒權限就隱藏、<code>v-can:disable</code> 沒權限就停用。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { providePermission, usePermission, ChptCan, vCan } from '@/components/library'</code>
        </p>
        <PermissionDemo />
        <ChptCodeBlock class="mt-6" :code="permissionSample" />
        <ApiTable of="-" title="API" :rows="permissionApi" />
        <ApiTable of="ChptCan" title="ChptCan Props" :rows="canProps" />
        <ApiTable of="ChptCan" title="ChptCan Slots" :rows="canSlots" />
        <ApiTable of="-" title="v-can" :rows="vCanApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>前端權限只是「不顯示做不到的事」，使用者打開開發者工具就能改，
          <strong>真正的檢查一定要在後端做</strong>。萬用字元：擁有 <code>order:*</code> 等於有 <code>order:edit</code>、<code>order:edit:price</code>，擁有 <code>*</code> 等於全部。
          沒有 <code>providePermission</code> 時一律沒有權限（開發模式會在主控台提醒）。停用比隱藏好理解（使用者知道有這個功能），但停用的按鈕無法聚焦，
          要說明原因時改用 <code>ChptCan</code> 的 <code>#fallback</code> 顯示文字。</p>
      </DocLazy>
    </section>

    <!-- ============ useAnnouncer ============ -->
    <section id="use-announcer" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useAnnouncer 報讀公告</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>畫面變了，看得到的人一眼就知道，用螢幕閱讀器的人卻聽不到：「已完成，還剩 2 張」「篩選後剩 12 筆」「儲存失敗」。
          呼叫 <code>announce()</code> 就會念出來，不用每個頁面自己放隱藏的 <code>aria-live</code> 區塊。組件庫的元件已經會自己報讀，這是給你自己的畫面用的。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useAnnouncer, announce } from '@/components/library'</code>
          —— 開啟螢幕閱讀器（Windows 的 NVDA / 朗讀程式、Mac 的 VoiceOver）按下面的按鈕。
        </p>
        <AnnouncerDemo />
        <ChptCodeBlock class="mt-6" :code="announcerSample" />
        <ApiTable of="-" title="announce(message, options)" :rows="announcerApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>只念「結果」，不要念每個過程（輸入時每打一個字就念、每秒更新的倒數都會讓人無法操作）。
          <code>assertive</code> 會打斷正在念的內容，只用在錯誤與警報。同一瞬間的多次呼叫會合併成一句；同一句話連續報讀也會再念一次。
          有開啟的對話框（<code>aria-modal</code>）時報讀區會暫時移進對話框，避免被螢幕閱讀器忽略。焦點本身的變化（移到新的標題、按鈕）已經會被念出，不用再報讀一次。</p>
      </DocLazy>
    </section>

    <!-- ============ useKeepFocus ============ -->
    <section id="use-keep-focus" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useKeepFocus / v-disabled 焦點不會不見</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>頁面上有按了之後自己會不見的按鈕（刪除、完成、開始），或按了之後會停用的（送出中、最後一頁）。瀏覽器會把焦點丟掉，用鍵盤操作的人看不出現在在哪裡，螢幕閱讀器回到頁首。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>組件庫的元件都已經處理好了，這是給你自己的頁面用的：在頁面的 <code>&lt;script setup&gt;</code> 呼叫一次 <code>useKeepFocus()</code>，整頁都算</li>
          <li>刪掉一列：焦點到下一列的同一顆，刪的是最後一列就到上一列。換成別的按鈕、別的內容：到新的那一個</li>
          <li>自己寫的 <code>&lt;button&gt;</code>、<code>&lt;input&gt;</code> 用 <code>v-disabled</code> 取代 <code>:disabled</code>：停用時焦點留在原地，好了接著按。<code>ChptButton</code> 這些元件照常用 <code>:disabled</code></li>
          <li>不是自己按的，資料更新時那一列不見了：停在補上來的那一列上，不放在它的按鈕上，剛好按下去的 Enter 才不會刪到別筆。用方向鍵移動的（選單、樹、圖上的長條）停在外框上，再按方向鍵或 Tab 就走到旁邊的</li>
          <li>只在用鍵盤按的時候做：手機上不會因此跳出螢幕鍵盤，掃描槍接著掃的也不會按到剛交過去的按鈕</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useKeepFocus, vDisabled } from '@/components/library'</code>
        </p>
        <KeepFocusDemo />
        <ChptCodeBlock class="mt-6" :code="keepFocusSample" />
        <ApiTable of="-" title="useKeepFocus(part?, options?) / v-disabled" :rows="keepFocusApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>頁面自己接著呼叫 <code>focus()</code>（移到剛打開的輸入框）時以你的為準。剛交過去的 0.4 秒內，按著不放或連著按的 Enter 不算，不會連下一列一起刪掉。
          等伺服器回應才拿掉的也可以，載入中的區塊標上 <code>aria-busy="true"</code>，會等載入好了再交。</p>
      </DocLazy>
    </section>

    <!-- ============ v-tap-guard ============ -->
    <section id="tap-guard" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">v-tap-guard 連點兩下不按錯</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>按了之後同一個位置會換成別的東西：刪除一筆後面的往上補、「上鎖」換成「解鎖」、跳出來的確認視窗剛好在手指底下。戴手套、手抖多點了一下，第二下就按到剛換上來的，畫面一閃而過，看不出來。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>組件庫的元件、<code>ChptButton</code>、對話框與選單都已經有了，呼叫 <code>useKeepFocus()</code> 的頁面整頁都算；這是給沒有呼叫的頁面、自己寫的按鈕用的</li>
          <li>放開之後 0.3 秒內又按在同一個地方，而那裡已經換成別的東西：這一下不算，不會按到、不會勾選，也不會跳出螢幕鍵盤</li>
          <li>一直按同一顆（＋、－、下一頁）、很快地按旁邊的另一顆（數字鍵盤）照常。用滑鼠時，系統認定是連點兩下的才算</li>
          <li>鍵盤、掃描槍、程式呼叫的 <code>click()</code> 不受影響</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { vTapGuard } from '@/components/library'</code>
        </p>
        <TapGuardDemo />
        <ChptCodeBlock class="mt-6" :code="tapGuardSample" />
        <ApiTable of="-" title="v-tap-guard" :rows="tapGuardApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>模擬手指的自動化測試，在同一個位置接著按兩顆不同的按鈕時要隔 0.3 秒以上。<code>element.click()</code> 與單元測試不受影響。</p>
      </DocLazy>
    </section>

    <!-- ============ v-uncover-focus ============ -->
    <section id="uncover-focus" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">v-uncover-focus 固定的表頭不蓋住焦點</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>畫面上有固定住的表頭、頁首、底部按鈕列。用鍵盤一路按 Tab，走到邊緣的那一格剛好在它們底下：焦點框被蓋住，看不出停在哪裡，按 Enter 也不知道會按到什麼。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>組件庫的表格、頁首、底部按鈕列都已經有了，這是給你自己寫的用的</li>
          <li>加在會捲的那一層，管裡面固定的表頭、首欄、合計列；加在固定的那一列上（自己寫的頁首、按鈕列），管它自己</li>
          <li>被蓋住多少就捲開多少，沒被蓋住的不動。用滑鼠、手指點的本來就看得到，不會捲</li>
          <li>比剩下的空間還大的東西（整張圖）不動：怎麼捲都有一邊被蓋住</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { vUncoverFocus } from '@/components/library'</code>
        </p>
        <UncoverFocusDemo />
        <ChptCodeBlock class="mt-6" :code="uncoverSample" />
        <ApiTable of="-" title="v-uncover-focus" :rows="uncoverApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>不要改用 CSS 的 <code>scroll-padding</code>。焦點走到固定表頭「裡面」的按鈕（排序、全選）時，瀏覽器以為它也要讓開，每按一次 Tab，頁面就自己往回捲一大段。</p>
      </DocLazy>
    </section>

    <!-- ============ v-stay-in-view ============ -->
    <section id="stay-in-view" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">v-stay-in-view / v-top-layer 浮出的選單不會被切掉</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>自己寫了跟著按鈕浮出來的東西（選單、篩選、說明卡），會放在表格、對話框、抽屜、有圓角的卡片裡。這些框會把超出去的部分切掉，或是旁邊多出一條捲軸，清單只看得到第一項；按鈕在畫面最下面時，後面幾項在畫面外。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>組件庫的下拉選單、選擇器、泡泡、對話框都已經有了，這是給你自己寫的用的。<code>ChptDropdown</code>、<code>ChptPopover</code> 做得到的直接用它們</li>
          <li>位置照樣用 class 寫（<code>absolute left-0 top-full mt-1</code>），外面包一層 <code>relative</code>。放得下就照你寫的，不會動</li>
          <li>下面放不下就換到上面（往右開的子選單換到左邊），左右超出就移回來。兩邊都放不下時縮矮，自己捲</li>
          <li>外面的框會切到時，改由瀏覽器畫在整頁的最上面，跟著按鈕走，按鈕捲到看不見就跟著不見。元素還在原來的地方，Tab 的順序、<code>contains()</code>、點外面關閉都不變，不用搬到 <code>&lt;body&gt;</code></li>
          <li>打字時跳出來的清單被手機的鍵盤蓋住，會先捲上來，輸入框也留著</li>
          <li>用 <code>&lt;Teleport&gt;</code> 放到 <code>&lt;body&gt;</code> 的（自己寫的對話框、訊息）加 <code>v-top-layer</code>。畫在最上面的選單，<code>z-index</code> 再大也蓋不過；從選單裡打開對話框時，對話框要跟著上去才看得到。<code>to</code> 用 <code>useOverlayTarget()</code>，看板<a class="text-accent underline" href="#use-fullscreen">全螢幕</a>時才看得到</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useOverlayTarget, vStayInView, vTopLayer } from '@/components/library'</code>
        </p>
        <StayInViewDemo />
        <ChptCodeBlock class="mt-6" :code="staySample" />
        <ApiTable of="-" title="v-stay-in-view / v-top-layer" :rows="stayApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>位置與高度不要寫在面板的 <code>:style</code>，會被蓋掉。Chrome 114、Safari 17、Firefox 125 以前的瀏覽器沒有「最上面」可以畫，改用 <code>position: fixed</code>，一樣不會被切掉；只有外面那一層用了 <code>transform</code> 時，還是留在框裡。</p>
      </DocLazy>
    </section>

    <!-- ============ v-value ============ -->
    <section id="typing" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">v-value / v-live / isImeKey 打字不會被打斷</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>頁面上有自己寫的 <code>&lt;input&gt;</code>、<code>&lt;textarea&gt;</code>。用注音、拼音打字時，選好之前的每一步也會觸發 <code>@input</code>，選字按的 Enter 也會觸發 <code>@keydown.enter</code>；頁面一更新，<code>:value</code> 會把打到一半的字改回去。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>組件庫的元件都已經處理好了，這是給你自己寫的輸入框用的</li>
          <li><code>v-value</code> 取代 <code>:value</code>：選好字才觸發一次 <code>@input</code>。內容改寫成別的樣子（轉大寫、加千分位）時，游標留在原來的地方</li>
          <li><code>v-value.lazy</code> 搭配 <code>@change</code>：離開或按 Enter 才收的欄位。打到一半頁面更新，打的字還在；綁的內容換了就跟著換；送出後你沒有改綁的內容（檢查沒過、按了取消），就回到原本的</li>
          <li><code>v-live</code> 加在 <code>v-model</code> 的輸入框上：Android 的英文鍵盤打完一個字才更新，加了之後邊打邊更新</li>
          <li>按 Enter、Esc、方向鍵要做事的，先用 <code>isImeKey(event)</code> 跳過輸入法在用的按鍵。不要用 <code>@keyup.enter</code>：放開按鍵時已經選好字，分不出來</li>
          <li>按方向鍵、字母、數字、＋－ 要做事的，先用 <code>isShortcut(event)</code> 跳過瀏覽器的快捷鍵。只看 <code>event.key</code> 的話，全選（Ctrl + A）會被當成 a，上一頁（Alt + ←）會被當成 ←</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { vValue, vLive, isImeKey, isInnerKey, isShortcut } from '@/components/library'</code>
        </p>
        <TypingDemo />
        <ChptCodeBlock class="mt-6" :code="typingSample" />
        <ApiTable of="-" title="v-value / v-live / isImeKey(event) / isInnerKey(event) / isShortcut(event)" :rows="typingApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>同一個輸入框會換成另一筆資料時（切換工單、切換機台），加上 <code>:key="record.id"</code>，打到一半的字才不會帶到下一筆。<code>:key</code> 要寫在真的元素上，<code>&lt;template v-if&gt;</code> 上的沒有作用。</p>
      </DocLazy>
    </section>

    <!-- ============ 螢幕鍵盤 ============ -->
    <section id="soft-keyboard" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">AS_TYPED / useNumberKeyboard / v-above-keyboard 手機的螢幕鍵盤</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>會在手機、平板上用的頁面，有自己寫的輸入框或對話框。螢幕鍵盤會自動改字、少了要用的鍵，還會蓋住畫面的下半部，在電腦上開發時看不出來。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><strong>編號、代碼、搜尋字</strong>：iPhone 會把第一個字母改成大寫、把不認得的字換成字典裡的，多半在離開那一格時才換，打的人不會發現。加上 <code>v-bind="AS_TYPED"</code> 就照打的送出；<code>ChptInput</code> 加 <code>code</code>。<code>ChptScanInput</code>、<code>ChptMaskedInput</code>、搜尋框已經有了</li>
          <li><strong>按 Enter 要做事的</strong>：寫上 <code>enterkeyhint</code>（<code>search</code>、<code>send</code>、<code>done</code>、<code>enter</code>）。沒寫時，後面還有別的輸入框的話，Android 的鍵盤把 Enter 換成「下一個」，按了只跳到下一格，收不到 <code>keydown</code>。<code>@keydown</code> 直接寫在 <code>ChptInput</code> 上的會自己加；寫在外層的 <code>div</code> 上時，用 <code>:input-attrs="{ enterkeyhint: 'done' }"</code></li>
          <li><strong>可能是負的數字</strong>：iPhone 的數字鍵盤沒有負號。自己寫的用 <code>useNumberKeyboard()</code>；<code>ChptInputNumber</code> 的 <code>min</code> 是負的就會換成打得出負號的鍵盤，沒有設 <code>min</code> 的加 <code>signed</code></li>
          <li><strong>自己寫的對話框</strong>：鍵盤打開時，<code>position: fixed</code> 不會跟著變矮，下半截的「確定」在鍵盤後面。最外層加 <code>v-above-keyboard</code>，組件庫的對話框、選單、提示已經有了</li>
          <li><strong>字級</strong>：iPhone 上點進字小於 16px 的輸入框，整頁會被放大。全域樣式（<code>src/styles/library.css</code>）在 iPhone 上放大到 16px；字級請寫成 class（<code>text-sm</code>、<code>text-xs</code>，或不寫跟著外面），寫在 <code>&lt;style&gt;</code> 或 <code>style</code> 裡的它管不到</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { AS_TYPED, useNumberKeyboard, vAboveKeyboard } from '@/components/library'</code>
        </p>
        <SoftKeyboardDemo />
        <ChptCodeBlock class="mt-6" :code="softKeyboardSample" />
        <ApiTable of="-" title="AS_TYPED / useNumberKeyboard(needs) / v-above-keyboard" :rows="softKeyboardApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>瀏覽器開發者工具的手機模擬沒有螢幕鍵盤，要用真的手機看。對話框打開時焦點在第一個輸入框，手機會跟著跳出鍵盤；不想要的話，在別的按鈕或標題上加 <code>data-autofocus</code>（標題要有 <code>tabindex="-1"</code>）。</p>
      </DocLazy>
    </section>

    <!-- ============ useFullscreen ============ -->
    <section id="use-fullscreen" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFullscreenToggle / useFullscreen 全螢幕</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>產線看板、安東燈號、儀表板要掛到電視上，或一張圖表想放大看。按鈕放在卡片右上角，
          <code>target</code> 不給時整頁全螢幕；<code>keep-awake</code> 讓全螢幕期間螢幕不會自動關閉（Screen Wake Lock，離開全螢幕就釋放）。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>使用者按 Esc 離開時，按鈕圖示與 <code>change</code> 事件都會跟著更新</li>
          <li>瀏覽器不支援元素全螢幕（例如 iPhone）時按鈕不顯示</li>
          <li>只想要螢幕常亮（不全螢幕）：<code>useWakeLock()</code>，切到別的分頁會被瀏覽器釋放，回來時自動再要一次</li>
          <li>全螢幕時打開的對話框、抽屜、訊息、提示、右鍵選單都看得到。瀏覽器只畫全螢幕的那個元素，組件庫會把它們放進去，離開時再搬回來，打到一半的字、捲到哪裡都留著。按全螢幕之後再按「呼叫支援」看看，那個對話框寫在看板外面</li>
          <li>自己用 <code>&lt;Teleport&gt;</code> 寫的浮層，<code>to</code> 不要寫死 <code>body</code>，用 <code>useOverlayTarget()</code> 就一樣</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFullscreenToggle, useFullscreen, useOverlayTarget, useWakeLock } from '@/components/library'</code>
        </p>
        <FullscreenDemo />
        <ChptCodeBlock class="mt-6" :code="fullscreenSample" />
        <ApiTable of="ChptFullscreenToggle" title="ChptFullscreenToggle Props / Events" :rows="fullscreenToggleProps" />
        <ApiTable of="-" title="useFullscreen(target, options) / useWakeLock() / useOverlayTarget()" :rows="fullscreenApi" />
        <p class="text-sm text-content-secondary mt-4">元件 ref 另外提供 <code>enter()</code>、<code>exit()</code>、<code>toggle()</code> 與 <code>isFullscreen</code>。</p>
        <p class="text-sm text-content-secondary mt-2"><strong>注意：</strong>進入全螢幕必須在使用者操作（點擊、按鍵）當下呼叫，頁面一載入就自動全螢幕會被瀏覽器拒絕。
          全螢幕的元素要有自己的背景色（不然後面是黑的），字級也要跟著放大，示範用 <code>@change</code> 切換樣式。
          Wake Lock 需要 https，省電模式下可能被拒（<code>error</code> 有原因）。
          對話框裡有 <code>&lt;iframe&gt;</code>（內嵌的報表、PDF）時，開著它進出全螢幕，裡面會重新載入；整頁全螢幕（不給 <code>target</code>）不用搬，就不會。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptKioskMode ============ -->
    <section id="chpt-kiosk-mode" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptKioskMode / useKioskMode 現場平板模式</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>工站平板、報工機、看板電視一直停在同一個畫面，作業員不該（也不小心）跳出去。
          進入後全螢幕、螢幕常亮，並擋掉這些操作：
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>上一頁（返回手勢、實體返回鍵、Alt + ←）：留在原頁，下方提示怎麼離開</li>
          <li>長按 / 右鍵選單、長按選取文字（輸入框不受影響）</li>
          <li>雙指縮放、Ctrl + 滾輪、Ctrl + +/-</li>
          <li>F5 / Ctrl + R 重新整理；關分頁時跳出瀏覽器確認</li>
          <li>使用者按 Esc 離開全螢幕時，蓋上「回到全螢幕」，點一下回去</li>
          <li>離開：長按畫面角落（<code>corner</code>）<code>hold-ms</code> 毫秒後輸入 PIN 碼；連續錯太多次鎖定一段時間</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptKioskMode, useKioskMode } from '@/components/library'</code>
        </p>
        <KioskModeDemo />
        <ChptCodeBlock class="mt-6" :code="kioskSample" />
        <ApiTable of="ChptKioskMode" title="Props" :rows="kioskProps" />
        <ApiTable of="ChptKioskMode" title="Events / 方法（ref）" :rows="kioskEvents" />
        <ApiTable of="-" title="useKioskMode(options)" :rows="kioskApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>瀏覽器只允許在使用者點擊當下全螢幕，所以從按鈕進入時請呼叫 ref 的 <code>enter()</code>；
          只把 <code>v-model</code> 設成 true（例如頁面一載入）時會先顯示「回到全螢幕」讓使用者點一下。
          網頁擋不掉 Home 鍵、切換 App、通知列與 Ctrl + W；要完全鎖住請搭配 iPad 的「引導式存取」、Android 的「螢幕固定」或 Chrome 的 <code>--kiosk</code> 啟動參數。
          角落感應區會蓋住底下的按鈕，畫面設計時那一角請留空。</p>
      </DocLazy>
    </section>

    <!-- ============ useSpeech ============ -->
    <section id="use-speech" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useSpeech 語音播報</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>安東呼叫、設備警報、揀料指示：現場的人不一定盯著螢幕，用唸的比較快。用瀏覽器內建的語音合成，不需要伺服器。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>一句唸完才唸下一句（<code>queue</code> 看得到排隊中的）；<code>interrupt</code> 讓緊急的插隊</li>
          <li><code>repeat</code> 同一句唸幾次；<code>dedupeMs</code> 同一個警報短時間內重複觸發時不會一直唸</li>
          <li>依 <code>lang</code> 自動挑語音（zh-TW 找不到時用 zh-HK），也可以指定 <code>voice</code>；<code>muted</code> 一鍵靜音</li>
          <li>不支援的瀏覽器 <code>speak()</code> 直接回傳 false，不會丟錯</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useSpeech } from '@/components/library'</code>
          —— 打開喇叭按下面的按鈕。
        </p>
        <SpeechDemo />
        <ChptCodeBlock class="mt-6" :code="speechSample" />
        <ApiTable of="-" title="useSpeech(options) / speak(text, options)" :rows="speechApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>Chrome、Safari 要求頁面先有一次使用者操作（點擊、按鍵）才允許發聲，
          掛在電視上的看板請放一個「啟用語音」按鈕，開機後按一次（<code>error</code> 為 <code>'not-allowed'</code> 就是還沒按）。
          語音是作業系統提供的，Windows、macOS、Android 聽起來不同，有些電腦沒有中文語音（<code>voices</code> 可以檢查）。
          語音只是輔助：警報仍要顯示在畫面上，聽不到的人才看得到。</p>
      </DocLazy>
    </section>

    <!-- ============ useVoiceCommand ============ -->
    <section id="use-voice-command" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useVoiceCommand 語音指令</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>戴手套、手上拿著零件、雙手在治具上時，用說的操作：「開始」「暫停」「完成十二件」「下一個」。
          用瀏覽器內建的語音辨識，不需要自己架伺服器。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>每個指令可以有多種說法；比對時忽略空白、標點、全形半形與大小寫</li>
          <li>完全相同 &gt; 以說法開頭 &gt; 句子裡有；同等級時長的說法優先（「下一個批次」不會被當成「下一個」）</li>
          <li><code>args: 'number'</code> 抓說法後面的數字，中文數字也可以（十二、兩百零五、三點五、逐字念的一二三）；沒說數字就不算</li>
          <li>瀏覽器給的幾個候選結果依序比對，同音字辨識錯時常常第二個就對了</li>
          <li>一直聽：瀏覽器安靜一陣子會自己停，這裡會自動接著聽，直到 <code>stop()</code>；沒有麥克風權限時停止並回報</li>
          <li><code>handle(text)</code> 讓打字或其他來源走同一套比對；<code>createSimulatedSpeechRecognition()</code> 沒有麥克風也能開發、測試</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useVoiceCommand } from '@/components/library'</code>
          —— 預設用模擬語音，按「開始聆聽」後點下面的句子；關掉模擬就用麥克風。
        </p>
        <VoiceCommandDemo />
        <ChptCodeBlock class="mt-6" :code="voiceSample" />
        <ApiTable of="-" title="useVoiceCommand(options)" :rows="voiceApi" />
        <ApiTable of="-" title="比對工具" :rows="voiceHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>Chrome、Edge 會把聲音送到雲端辨識，工廠網路要能連外（<code>error</code> 為
          <code>'network'</code> 就是連不到）；Firefox 不支援。現場吵雜時辨識率會下降，指令用短而不同的詞（避免「開始」「開機」這種相近的），
          重要動作（報廢、放行）仍要按按鈕確認，語音只做輔助。</p>
      </DocLazy>
    </section>

    <!-- ============ useBeep ============ -->
    <section id="use-beep" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useBeep / ChptSoundToggle 提示音</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>掃描成功「嗶」、錯誤「嘟嘟」、作業完成：現場的人眼睛在工件上，聽聲音就知道結果。用 Web Audio 產生，不需要音檔。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>內建 <code>ok</code>、<code>ng</code>、<code>warn</code>、<code>done</code>、<code>tap</code> 五種；也可以給自己的音（頻率、長度、延遲、波形）</li>
          <li>全站共用一個 AudioContext，第一次點擊或按鍵時自動解鎖；解鎖前的提示音直接略過，不會在解鎖時一次響出來</li>
          <li>靜音與音量是<strong>全站共用</strong>的設定並會記住；<code>ChptSoundToggle</code> 放在頁首就能一鍵靜音，打開時嗶一聲確認</li>
          <li><code>ChptScanInput</code> 的 <code>sound</code> 也用這個，同樣受全站靜音控制</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useBeep, ChptSoundToggle } from '@/components/library'</code>
          —— 打開喇叭按下面的按鈕。
        </p>
        <BeepDemo />
        <ChptCodeBlock class="mt-6" :code="beepSample" />
        <ApiTable of="ChptSoundToggle" title="ChptSoundToggle Props / Events" :rows="soundToggleProps" />
        <ApiTable of="-" title="useBeep(options)" :rows="beepApi" />
        <p class="text-sm text-content-secondary mt-4">元件 ref 另外提供 <code>toggle()</code>、<code>muted</code> 與 <code>volume</code>。</p>
        <p class="text-sm text-content-secondary mt-2"><strong>注意：</strong>聲音只是輔助，結果仍要顯示在畫面上（聽障者、吵雜的現場聽不到）。
          看板頁面若沒有任何點擊，瀏覽器不會允許出聲：在頁面上放 <code>ChptSoundToggle</code> 讓人開機後按一次。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptHeaderLogoutButton ============ -->
    <section id="chpt-headerlogout" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHeaderLogoutButton 登出按鈕</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>Header 右上角的登出按鈕；整合 <code>useAuth().logout()</code>，點擊先跳出確認、
          登出中顯示「登出…」，失敗以 alert 提示。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptHeaderLogoutButton } from '@/components/library'</code>
        </p>

        <div class="bg-warning-subtle border border-warning-subtle-border rounded-lg p-3 mb-4 text-sm text-warning-on-subtle">
          ⚠️ 以下為樣式預覽，<strong>請勿點擊</strong>（會觸發登出流程）。
        </div>
        <div class="flex flex-wrap items-center gap-4 bg-surface-secondary rounded-lg p-6 border border-stroke-light">
          <ChptHeaderLogoutButton size="sm" label="登出" />
          <ChptHeaderLogoutButton size="sm" variant="outline-gray" label="登出" />
          <ChptHeaderLogoutButton size="md" variant="solid-red" label="登出帳號" />
          <ChptHeaderLogoutButton size="md" variant="primary" label="結束工作階段" />
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="logoutSample" />
        </div>

        <ApiTable of="ChptHeaderLogoutButton" title="Props" :rows="logoutProps" />
        <ApiTable of="ChptHeaderLogoutButton" title="Events" :rows="logoutEvents" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>本元件是純展示元件，只負責「確認 → loading → 回報結果」，
          實際登出流程請透過 <code>on-logout</code> 注入。<code>variant</code> 支援
          soft-red／solid-red／outline-gray／ghost／primary 五種外觀。
        </p>
      </DocLazy>
    </section>

    <!-- ============ 其他工具包裝 ============ -->
    <section class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light">
      <h2 class="text-2xl font-bold text-content-primary mb-2">其他工具類包裝元件</h2>
      <p class="text-sm text-content-secondary mb-4">
        以下元件由原 legacy 實作改名包裝為 Chpt 主題，統一自 <code>@/components/library</code> 匯入。
      </p>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <p class="font-semibold text-content-primary mb-1">🖱️ ChptPageSwitcher</p>
          <p class="text-xs text-content-secondary">左側頁面切換滑出面板。滑鼠移到左緣的細長條上打開、移開收起；鍵盤、手指按一下打開，Esc 或點外面收起。</p>
        </div>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <p class="font-semibold text-content-primary mb-1">📑 ChptTabNavigation</p>
          <p class="text-xs text-content-secondary">頁籤式路由導覽（tabs 含 path/label、fontSize）。</p>
        </div>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <p class="font-semibold text-content-primary mb-1">🪟 ChptAvatar</p>
          <p class="text-xs text-content-secondary">頭像（圖片／首字／狀態圓點），詳見「UI 組件」各頁。</p>
        </div>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <p class="font-semibold text-content-primary mb-1">🗔 ChptModalDock / ChptModal</p>
          <p class="text-xs text-content-secondary">多視窗口袋列與模態框，詳見「浮層元件」。</p>
        </div>
      </div>

      <ApiTable of="ChptPageSwitcher" title="ChptPageSwitcher Props / Events" :rows="pageSwitcherProps" />
      <ApiTable of="ChptTabNavigation" title="ChptTabNavigation Props / Events" :rows="tabNavigationProps" />
      <ApiTable of="ChptIcon" title="ChptIcon Props / Slots" :rows="iconProps" />
      <ApiTable of="ChptCodeBlock" title="ChptCodeBlock Props / Slots" :rows="codeBlockProps" />
      <ApiTable of="ChptDataTooltip" title="ChptDataTooltip Props / Events / Slots" :rows="dataTooltipProps" />
    </section>

    <!-- ============ ChptConfigProvider ============ -->
    <section id="chpt-config-provider" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptConfigProvider 全域設定</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>一個區塊（或整個 App）統一元件尺寸與內建文字。密集的後台表格頁用 sm、產線觸控面板用 lg；
          給外籍同仁的頁面切英文。元件自己有傳的 prop 永遠優先；沒有 Provider 的頁面行為完全不變。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>語系涵蓋整個組件庫：</strong>按鈕、預設 placeholder、aria-label、title 提示、螢幕閱讀器的即時播報、
          圖表的摘要與 tooltip、Excel 編輯器的工具列與函式說明都從語系檔（<code>shared/locale.ts</code>）讀取。
          原本寫死中文預設值的 prop（例如 Popconfirm 的 <code>confirmText</code>、Transfer 的 <code>titles</code>）
          預設改為「不傳」，沒傳時取語系 —— 繁中的文字與原本相同。
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-4">
          <ChptSegmented v-model="cfgSize" :options="[{ label: 'sm', value: 'sm' }, { label: 'md', value: 'md' }, { label: 'lg', value: 'lg' }]" aria-label="尺寸" size="xs" />
          <ChptSegmented v-model="cfgLang" :options="[{ label: '繁中', value: 'zh' }, { label: 'English', value: 'en' }]" aria-label="語系" size="xs" />
        </div>
        <ChptConfigProvider :size="cfgSize" :locale="cfgLang === 'en' ? enUS : zhTW">
          <div class="grid grid-cols-1 gap-4 rounded-lg border border-stroke-light p-4 md:grid-cols-2">
            <div class="flex flex-wrap items-end gap-3">
              <ChptInput v-model="cfgOrder" :label="cfgLang === 'en' ? 'Work order' : '工單'" />
              <ChptButton color="primary">{{ cfgLang === 'en' ? 'Search' : '查詢' }}</ChptButton>
            </div>
            <ChptEmpty />
            <ChptCalendar compact model-value="2026-11-11" />
            <ChptUpload :model-value="[]" accept=".csv,.xlsx" :max-count="3" />
            <div class="md:col-span-2">
              <ChptTable :columns="[{ key: 'wo', title: cfgLang === 'en' ? 'Order' : '工單' }]" :data="[]" :default-page-size="5" />
            </div>
          </div>
        </ChptConfigProvider>
        <ChptCodeBlock class="mt-6" :code="configSample" />
        <ApiTable of="ChptConfigProvider" title="Props" :rows="configProps" />
        <ApiTable of="-" title="相關 composable" :rows="configComposables" />
        <p class="text-sm text-content-secondary mt-4"><strong>會讀取設定的元件：</strong>尺寸 —— ChptButton、ChptInput、ChptSelect、ChptInputNumber、ChptTextarea、ChptInputTag；
          文字 —— 組件庫所有元件（ui、圖表、PCB / Gerber 檢視器、Excel）。Provider 可以巢狀，內層只覆寫它有給的欄位，群組也可以只給部分欄位。<code>renderAll</code> 影響哪些清單，見<RouterLink class="text-accent underline" to="/docs/guide/best-practices#long-lists">最佳實踐：清單、選單很長時</RouterLink>。</p>
        <p class="text-sm text-content-secondary mt-2"><strong>新增元件文字時：</strong>把文字加進 <code>ChptLocale</code>（zhTW 與 enUS 都要補，型別與測試會擋），
          元件裡用 <code>useLocale()</code> 讀取；<code>npm run check:i18n</code> 會掃出組件庫裡寫死的中文。</p>
      </DocLazy>
    </section>

  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
/* eslint-disable no-useless-escape -- 範例字串裡的結束標籤必須跳脫，否則 SFC 解析器會把 script 區塊提前收尾；ESLint 的 JS parser 看不到 SFC 這一層，故誤判 */
import { computed, ref, watch } from 'vue'
import { ChptDarkModeToggle, ChptHeaderLogoutButton, ChptCodeBlock, ChptConfigProvider, ChptSegmented, ChptInput, ChptButton, ChptEmpty, ChptTable, zhTW, enUS } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import { useBreakpoints, useDarkMode, useMediaQuery, usePrefersReducedMotion, usePrefersDark, TAILWIND_BREAKPOINTS, ChptTag } from '@/components/library'

// ---- useBreakpoints / useMediaQuery ----
const bp = useBreakpoints()
const bpNames = Object.keys(TAILWIND_BREAKPOINTS)
const isMobile = bp.smaller('md')
const reducedMotion = usePrefersReducedMotion()
const systemDark = usePrefersDark()
const coarsePointer = useMediaQuery('(pointer: coarse)')
const portrait = useMediaQuery('(orientation: portrait)')
const mediaRows = computed(() => [
  { label: 'mobile', code: "smaller('md')", value: isMobile.value },
  { label: 'motion', code: 'usePrefersReducedMotion()', value: reducedMotion.value },
  { label: 'dark', code: 'usePrefersDark()', value: systemDark.value },
  { label: 'pointer', code: '(pointer: coarse)', value: coarsePointer.value },
  { label: 'portrait', code: '(orientation: portrait)', value: portrait.value },
])
const breakpointsSample = `const bp = useBreakpoints()              // Tailwind 預設：sm 640 / md 768 / lg 1024 / xl 1280 / 2xl 1536
const isMobile = bp.smaller('md')         // < 768px
const isTablet = bp.between('md', 'lg')   // 768 ~ 1023px
bp.lg.value                               // ≥ 1024px，同 lg:
bp.current.value                          // '' | 'sm' | 'md' | 'lg' | 'xl' | '2xl'

// 自訂斷點
const shop = useBreakpoints({ handheld: 0, panel: 800, wall: 1920 })

// 任意媒體查詢
const reduced = usePrefersReducedMotion()
const touch = useMediaQuery('(pointer: coarse)')
const wide = useMediaQuery(() => \`(min-width: \${minWidth.value}px)\`)`
const breakpointsApi = [
  { name: 'useMediaQuery(query, options?)', type: 'Readonly<Ref<boolean>>', def: '—', desc: 'query 可以是字串、ref 或 getter；換 query 自動重新訂閱' },
  { name: 'useBreakpoints(map?, options?)', type: '{ greater, smaller, between, current, [name] }', def: 'Tailwind 斷點', desc: 'greater(a) 寬度 ≥ a；smaller(a) 寬度 < a；between(a, b) a ≤ 寬度 < b；[name] 同 greater(name)' },
  { name: 'current', type: "ComputedRef<'' | 斷點名稱>", def: '—', desc: '目前成立的最大斷點；比最小的斷點還窄時是空字串' },
  { name: 'usePrefersReducedMotion()', type: 'Readonly<Ref<boolean>>', def: '—', desc: '系統設定「減少動態效果」' },
  { name: 'usePrefersDark()', type: 'Readonly<Ref<boolean>>', def: '—', desc: '作業系統偏好深色（不是組件庫目前的主題；主題請用 useDarkMode）' },
  { name: 'options.ssrValue', type: 'boolean', def: 'false', desc: '沒有 matchMedia（SSR、舊環境）時的值' },
  { name: 'options.ssrWidth', type: 'number', def: '—', desc: 'SSR 時假設的視窗寬度，用來判斷 min-width / max-width 的 query' },
  { name: 'TAILWIND_BREAKPOINTS', type: 'Record<string, number>', def: '—', desc: '預設斷點表（px）' },
]

// ---- useUrlState ----
import { useUrlState, ChptSwitch } from '@/components/library'
import StorageDemo from './_StorageDemo.vue'
import BroadcastDemo from './_BroadcastDemo.vue'
import HistoryDemo from './_HistoryDemo.vue'
import PermissionDemo from './_PermissionDemo.vue'
import AnnouncerDemo from './_AnnouncerDemo.vue'
import KeepFocusDemo from './_KeepFocusDemo.vue'
import TapGuardDemo from './_TapGuardDemo.vue'
import UncoverFocusDemo from './_UncoverFocusDemo.vue'
import StayInViewDemo from './_StayInViewDemo.vue'
import TypingDemo from './_TypingDemo.vue'
import SoftKeyboardDemo from './_SoftKeyboardDemo.vue'
import FullscreenDemo from './_FullscreenDemo.vue'
import KioskModeDemo from './_KioskModeDemo.vue'
import SpeechDemo from './_SpeechDemo.vue'
import VoiceCommandDemo from './_VoiceCommandDemo.vue'
import BeepDemo from './_BeepDemo.vue'
import { useRoute } from 'vue-router'
const urlLineOptions = [
  { label: '全部', value: 'all' },
  { label: 'SMT', value: 'SMT' },
  { label: 'DIP', value: 'DIP' },
]
const { state: urlDemo, reset: urlReset } = useUrlState(
  { q: '', line: 'all', abnormal: false, page: 1 },
  { prefix: 'demo.', debounce: 250 },
)
// 條件改變時回到第 1 頁
watch(
  () => [urlDemo.q, urlDemo.line, urlDemo.abnormal],
  () => {
    urlDemo.page = 1
  },
)
const urlRoute = useRoute()
const urlQueryText = computed(() =>
  Object.entries(urlRoute.query)
    .map(([k, v]) => (Array.isArray(v) ? v.map((x) => `${k}=${x}`).join('&') : `${k}=${v}`))
    .join('&'),
)
const urlStateSample = `const { state, reset } = useUrlState(
  { q: '', line: 'all', abnormal: false, page: 1, tags: urlField.array() },
  { debounce: 300 },          // 打字搜尋：停 300ms 才寫網址
)
// state.page = 2   →  ?page=2（等於預設值的參數不會出現在網址上）
// ?tags=A&tags=B   →  state.tags = ['A', 'B']

watch(() => [state.q, state.line], () => (state.page = 1)) // 條件變了回到第 1 頁
watch(() => ({ ...state }), load, { immediate: true })      // 依條件載入

// 只要一個參數
const tab = useUrlParam('tab', 'list')

// 同一頁有兩張清單：用 prefix 分開
const ng = useUrlState({ page: 1 }, { prefix: 'ng.' })      // ?ng.page=3`
const urlStateApi = [
  { name: 'useUrlState(defaults, options?)', type: '{ state, reset, query }', def: '—', desc: 'state 是 reactive 物件：改它就寫進網址；網址變了（上一頁、貼連結）它也跟著變' },
  { name: 'defaults', type: 'Record<string, 值 | UrlField>', def: '—', desc: '字串 / 數字 / 布林由預設值推斷；陣列、日期、自訂格式用 urlField' },
  { name: 'urlField.array(item?) / date() / number() / boolean() / string() / nullableString()', type: 'UrlField', def: '—', desc: '陣列用重複參數（?tag=A&tag=B）；date 是 YYYY-MM-DD' },
  { name: '自訂 UrlField', type: '{ default, parse(raw[]), stringify(value) }', def: '—', desc: 'parse 回傳 undefined 表示格式不對，改用預設值' },
  { name: "options.history", type: "'replace' | 'push'", def: "'replace'", desc: '寫網址的方式' },
  { name: 'options.debounce', type: 'number', def: '0', desc: '狀態停止變動多久後才寫進網址（毫秒）' },
  { name: 'options.prefix', type: 'string', def: "''", desc: '參數名稱前綴' },
  { name: 'options.router', type: 'Router', def: '自動取得', desc: '在元件外（Pinia store）使用時直接給 router' },
  { name: 'useUrlParam(name, default, options?)', type: 'WritableComputedRef', def: '—', desc: '只需要一個參數時的簡寫' },
]

const storageSample = `import { useStorage } from '@/components/library'

// 偏好：存 localStorage；之後加了新欄位，舊資料自動補上預設值
const { state: prefs, reset } = useStorage(
  'mes:wo-list:prefs',
  { density: 'comfortable', pageSize: 20, showClosed: false },
  { mergeDefaults: true },
)
prefs.value.pageSize = 50 // 自動寫回

// 草稿：存 sessionStorage，打字停 0.5 秒才寫，30 分鐘後失效
const { state: draft } = useStorage('mes:handover:draft', '', { storage: 'session', debounce: 500, ttl: 30 * 60_000 })

// 格式改版：第 0 版存的是欄位陣列，第 1 版改成物件
const { state: cols } = useStorage('mes:wo-list:columns', { order: [], hidden: [] }, {
  version: 1,
  migrate: (old, from) => (from === 0 ? { order: old, hidden: [] } : { order: [], hidden: [] }),
})

// key 依登入者切換
const { state: recent } = useStorage(() => \`mes:\${user.value.id}:recent\`, [])`
const storageApi = [
  { name: 'useStorage(key, defaults, options?)', type: '{ state, stored, error, reset, flush, reload, stop }', def: '—', desc: 'state 是 ref：改它（包括物件內部）就寫回 storage；其他分頁改了它也跟著變' },
  { name: 'key', type: 'string | Ref | () => string', def: '—', desc: '換 key 時先把延遲中的變更寫到舊 key，再讀新 key' },
  { name: 'defaults', type: 'T', def: '—', desc: '沒存過或讀不到時的值；也決定格式：字串原樣、數字 / 布林轉字串、Date 存 ISO、Map / Set / 物件存 JSON' },
  { name: "options.storage", type: "'local' | 'session' | StorageLike", def: "'local'", desc: '存在哪裡；可以給自己的實作（getItem / setItem / removeItem）' },
  { name: 'options.serializer', type: '{ read(raw), write(value) }', def: '依預設值推斷', desc: '自訂格式；read 丟錯時用預設值' },
  { name: 'options.mergeDefaults', type: 'boolean | (stored, defaults) => T', def: 'false', desc: '存的物件缺欄位時用預設值補上' },
  { name: 'options.validate', type: '(value) => boolean', def: '—', desc: '回傳 false 就用預設值' },
  { name: 'options.version / migrate', type: 'number / (data, from) => T', def: '—', desc: '版本不同時轉換舊資料並寫回新格式；沒有 migrate 就用預設值' },
  { name: 'options.ttl', type: 'number', def: '—', desc: '存多久後失效（毫秒），每次寫入重新計時' },
  { name: 'options.debounce', type: 'number', def: '0', desc: '延遲寫入（毫秒）；離開頁面、卸載、flush() 時立刻寫' },
  { name: 'options.deep / syncTabs / writeDefaults', type: 'boolean', def: 'true / true / false', desc: '物件內部變更也寫、同步其他分頁、沒存過也寫入預設值' },
  { name: 'options.onError', type: '(error) => void', def: '—', desc: "讀寫失敗時呼叫；error.type 是 'unavailable' | 'quota' | 'read' | 'write'" },
  { name: 'stored', type: 'Readonly<Ref<boolean>>', def: '—', desc: 'storage 裡有資料（不是只有預設值）' },
  { name: 'reset()', type: '() => void', def: '—', desc: '回到預設值並刪掉資料（其他分頁也會回到預設值）' },
]

const historySample = `import { useHistory } from '@/components/library'

const layout = ref({ stations: [...] })
const { undo, redo, canUndo, canRedo, undoLabel, batch, pause, resume } = useHistory(layout, {
  debounce: 500,  // 打字、拖曳停下來才記成一步
  capacity: 50,
  hotkeys: true,  // Ctrl+Z / Ctrl+Shift+Z（Mac ⌘）
})

// 多個變更算一步，並帶名稱（按鈕提示「復原：刪除『回焊爐』」）
function remove(i) {
  batch(() => layout.value.stations.splice(i, 1), \`刪除「\${layout.value.stations[i].name}」\`)
}

// 從伺服器重新載入：不要讓使用者復原回舊資料
pause()
layout.value = await api.getLayout()
resume()`
const permissionSample = `// Layout.vue（登入後的版面）：提供一次
import { providePermission } from '@/components/library'
providePermission({
  permissions: () => user.value?.permissions,   // 後端給的權限清單
  roles: () => user.value?.roles,
  rolePermissions: { leader: ['order:*', 'report:*'], admin: ['*'] },
})

<!-- 任一子元件 -->
<ChptCan permission="order:delete">
  <ChptButton color="danger">刪除</ChptButton>
  <template #fallback>刪除需要主管權限</template>
</ChptCan>
<ChptButton v-can="'order:create'">新增</ChptButton>          <!-- 沒權限：隱藏 -->
<ChptButton v-can:disable="'order:edit'">編輯</ChptButton>    <!-- 沒權限：停用 -->

// script 裡判斷
const { can } = usePermission()
const columns = computed(() => can('cost:view') ? [...base, costColumn] : base)

// 路由守衛：先 createPermission，再 providePermission(checker) 共用同一個
export const permission = createPermission({ permissions: () => auth.permissions })
router.beforeEach((to) => !to.meta.permission || permission.can(to.meta.permission) || '/403')`
const permissionApi = [
  { name: 'providePermission(options | checker)', type: 'PermissionChecker', def: '—', desc: '提供權限給底下的元件；可以傳 createPermission 建好的 checker 共用' },
  { name: 'options.permissions', type: 'Ref / getter / string[]', def: '—', desc: '擁有的權限；登入、切換身分時即時更新' },
  { name: 'options.roles', type: 'Ref / getter / string[]', def: '—', desc: '擁有的角色' },
  { name: 'options.rolePermissions', type: 'Record<string, string[]>', def: '—', desc: '角色 → 權限，和 permissions 合併' },
  { name: 'options.separator', type: 'string', def: "':'", desc: '權限階層分隔字元（萬用字元比對用）' },
  { name: 'usePermission()', type: 'PermissionChecker', def: '—', desc: '取得上層提供的 checker' },
  { name: 'can(required, mode?)', type: "(string | string[] | fn, 'any' | 'all') => boolean", def: "'any'", desc: '陣列預設有其中一個即可；空字串 / 空陣列視為不需要權限' },
  { name: 'hasRole(role)', type: '(string | string[]) => boolean', def: '—', desc: '陣列：有其中一個角色' },
  { name: 'granted / roles', type: 'ComputedRef<Set<string>>', def: '—', desc: '展開後的全部權限 / 角色' },
  { name: 'createPermission(options)', type: 'PermissionChecker', def: '—', desc: '元件外（路由守衛、store）用' },
  { name: 'matchPermission(granted, required)', type: 'boolean', def: '—', desc: '單一權限的萬用字元比對' },
]
const canProps = [
  { name: 'permission', type: 'string | string[] | (checker) => boolean', def: '—', desc: '需要的權限' },
  { name: 'all', type: 'boolean', def: 'false', desc: '多個權限全部都要有' },
  { name: 'role', type: 'string | string[]', def: '—', desc: '需要的角色；和 permission 一起給時兩者都要符合' },
  { name: 'not', type: 'boolean', def: 'false', desc: '反過來：不符合時才顯示（例如「申請權限」）' },
]
const canSlots = [
  { name: 'default', type: 'slot', def: '—', desc: '有權限時渲染的內容' },
  { name: 'fallback', type: 'slot', def: '—', desc: '沒權限時顯示的內容' },
]
const vCanApi = [
  { name: "v-can=\"'order:edit'\"", type: 'string | string[] | fn', def: '—', desc: '沒權限時隱藏（display: none，元素仍在）' },
  { name: 'v-can:disable', type: 'arg', def: '—', desc: '沒權限時停用：表單元素設 disabled，其他元素設 aria-disabled 與 inert' },
  { name: 'v-can.all', type: 'modifier', def: '—', desc: '陣列裡的權限全部都要有' },
  { name: 'data-can-denied', type: 'attribute', def: '—', desc: '沒權限的元素會帶這個屬性，方便寫樣式或測試' },
]
const historyApi = [
  { name: 'useHistory(source, options?)', type: '{ undo, redo, canUndo, canRedo, … }', def: '—', desc: 'source 是要記錄的 ref；改它（包括物件內部）就記一步' },
  { name: 'options.capacity', type: 'number', def: '100', desc: '最多記幾步，超過丟掉最舊的' },
  { name: 'options.debounce', type: 'number', def: '0', desc: '連續變更停下來多久（毫秒）才記成一步' },
  { name: 'options.hotkeys', type: 'boolean', def: 'false', desc: 'Ctrl+Z 復原、Ctrl+Shift+Z / Ctrl+Y 重做；輸入框裡交給瀏覽器；會登記到快捷鍵說明' },
  { name: 'options.manual', type: 'boolean', def: 'false', desc: '不自動記錄，只在 commit() 時記' },
  { name: 'options.clone / isEqual', type: '(v) => T / (a, b) => boolean', def: 'structuredClone / 比 JSON', desc: '自訂複製與比較' },
  { name: 'undo() / redo()', type: '() => boolean', def: '—', desc: '沒得復原 / 重做時回傳 false' },
  { name: 'canUndo / canRedo', type: 'ComputedRef<boolean>', def: '—', desc: '按鈕的 disabled 用' },
  { name: 'undoLabel / redoLabel', type: 'ComputedRef<string | undefined>', def: '—', desc: '下一次復原 / 重做的那一步名稱' },
  { name: 'batch(fn, label?)', type: '(fn, label?) => void', def: '—', desc: 'fn 裡的所有變更算一步' },
  { name: 'commit(label?)', type: '(label?) => boolean', def: '—', desc: '立刻把目前狀態記成一步；內容沒變就不記' },
  { name: 'history / position', type: 'Readonly<Ref>', def: '—', desc: '所有紀錄與目前在第幾步（做歷程清單用）' },
  { name: 'clear() / pause() / resume()', type: '() => void', def: '—', desc: '清空；暫停記錄，恢復時以當下狀態為新起點' },
]

const { isDark } = useDarkMode()

// ---- 程式碼範例（字串，避免模板解析） ----
const darkModeSample = `<script setup>
import { ChptDarkModeToggle, useDarkMode } from '@/components/library'

const { isDark, setMode } = useDarkMode() // 其他地方要知道、要改主題時
<\/script>

<template>
  <!-- 放上去就能用，不用綁 v-model -->
  <ChptDarkModeToggle variant="simple" />

  <!-- 多一個「跟隨系統」的勾選 -->
  <ChptDarkModeToggle variant="fancy" show-controls />
</template>`

const logoutSample = `<script setup>
import { useAuth } from '@/composables/useAuth'
const { logout } = useAuth()
<\/script>

<template>
  <ChptHeaderLogoutButton
    size="md"
    variant="soft-red"
    label="登出"
    :on-logout="logout"
    @error="(e) => toast.error('登出失敗')"
  />
</template>`

// ---- API 資料（與元件 props/emits 對齊） ----
const darkModeProps = [
  { name: 'variant', type: "'fancy'|'simple'", def: "'fancy'", desc: '外觀模式' },
  { name: 'darkMode', type: 'boolean', def: 'undefined', desc: '深色狀態（v-model:dark-mode）；綁了就以它為準，會蓋掉使用者選過的' },
  { name: 'initialDarkMode', type: 'boolean', def: 'false', desc: '使用者還沒選過時就用深色（沒有綁 v-model 時）' },
  { name: 'showControls', type: 'boolean', def: 'false', desc: '顯示「跟隨系統」的勾選' },
  { name: 'syncBodyByDefault', type: 'boolean', def: 'true', desc: '@deprecated 已無作用；主題一律由 useDarkMode() 同步到 <html> 與 <body>' },
]
const darkModeEvents = [
  { name: 'update:darkMode', params: '(value: boolean)', desc: '狀態變更（v-model）' },
  { name: 'toggle', params: '(value: boolean)', desc: '每次切換時' },
]
const darkModeExpose = [
  { name: 'toggle()', params: '—', desc: '程式化切換' },
  { name: 'isDarkMode', params: 'computed', desc: '目前狀態' },
]

const logoutProps = [
  { name: 'onLogout', type: '() => void | Promise<void>', def: 'undefined', desc: '實際登出流程，由使用端注入；等待期間顯示 loading' },
  { name: 'size', type: "'sm'|'md'", def: "'md'", desc: '尺寸' },
  { name: 'variant', type: "'soft-red'|'solid-red'|'outline-gray'|'ghost'|'primary'", def: "'soft-red'", desc: '樣式變體' },
  { name: 'label', type: 'string', def: "'登出'", desc: '按鈕文字' },
  { name: 'loadingLabel', type: 'string', def: "'登出…'", desc: '載入中文字' },
  { name: 'title', type: 'string', def: "'登出系統'", desc: '按鈕的無障礙標題' },
  { name: 'confirm', type: 'boolean', def: 'true', desc: '點擊後是否先跳確認視窗' },
  { name: 'confirmMessage', type: 'string', def: "'確定要登出嗎？'", desc: '確認視窗訊息' },
  { name: 'customClass', type: 'string', def: "''", desc: '自訂 class' },
]

const logoutEvents = [
  { name: 'logout', params: '()', desc: '使用者確認登出（onLogout 執行前）' },
  { name: 'error', params: '(error: unknown)', desc: 'onLogout 執行失敗；錯誤如何呈現由使用端決定' },
]

// ===== ChptConfigProvider =====
const cfgSize = ref('md')
const cfgLang = ref('zh')
const cfgOrder = ref('')
const configSample = `<!-- App.vue -->
<ChptConfigProvider size="sm" :locale="enUS">
  <RouterView />
</ChptConfigProvider>

<!-- 只改部分文字：群組也可以只給其中幾個欄位，其餘沿用外層語系 -->
<ChptConfigProvider :locale="{ empty: '尚無工單', modal: { close: '關閉視窗' } }">…</ChptConfigProvider>

<!-- 以 enUS 為基礎做自己的語系（例如日文），沒翻到的欄位沿用英文 -->
const jaJP = mergeLocale(enUS, { code: 'ja-JP', common: { confirm: 'OK', cancel: 'キャンセル' } })

import { ChptConfigProvider, enUS, zhTW, mergeLocale, useConfig, useLocale } from '@/components/library'`
import { lazyDemo } from './docLazy.js'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptCalendar = lazyDemo(() => import('@/components/library/ui/ChptCalendar.vue'))
const ChptUpload = lazyDemo(() => import('@/components/library/ui/ChptUpload.vue'))
const pageSwitcherProps = [
  { name: 'pages', type: '{ path, title, icon? }[]', def: '[]', desc: '頁面選項' },
  { name: 'title / footerHint', type: 'string', def: "語系（繁中「頁面切換」/「滑鼠移開自動收起」）", desc: '面板標題與底部提示。沒有滑鼠的裝置，預設的提示是「點其他地方收起」；自己給的話兩邊都顯示同一句' },
  { name: 'activePath', type: 'string', def: '—', desc: '目前頁面的路徑；有給時是受控模式，不再讀取目前路由；沒有 vue-router 時要給，才標得出目前頁面' },
  { name: '@select', type: 'event (page)', def: '—', desc: '選了某一頁；有 vue-router 時元件也會自己切換' },
]
const tabNavigationProps = [
  { name: 'tabs', type: '{ path, label }[]', def: '[]', desc: '頁籤清單' },
  { name: 'fontSize', type: 'string', def: "'text-sm'", desc: '字級 class' },
  { name: 'activePath', type: 'string', def: '—', desc: '目前選中的路徑；有給時不再讀取目前路由。沒有 vue-router 時搭配 @select 使用：點了只發出 select，瀏覽器不換頁' },
  { name: '@select', type: 'event (tab)', def: '—', desc: '選了某個頁籤' },
]
const iconProps = [
  { name: '#default', type: 'slot', def: '—', desc: 'Material Symbols 的圖示名稱，例如 <ChptIcon>search</ChptIcon>' },
  { name: 'size', type: 'number | string', def: '24', desc: '尺寸（px 數字或字級字串）' },
  { name: 'color / hoverColor', type: 'string', def: "'content-tertiary' / ''", desc: '主題色名（組成 text-{color} / hover:text-{color}），例如 content-secondary、accent、danger；current 跟著旁邊的文字，或自己寫在 class 裡的字色。主題色名一定有產生，帶數字的色階（primary-300）不保證' },
  { name: 'fill / weight / grade', type: 'number | string', def: '0 / 200 / 0', desc: 'Material Symbols 的可變字型軸：填滿 0～1、字重 100～700、字級 -25～200' },
  { name: 'opacity', type: 'string', def: "'1'", desc: '透明度（0～1）' },
]
const codeBlockProps = [
  { name: 'code', type: 'string', def: "''", desc: '程式碼內容' },
  { name: 'language', type: 'string', def: "'javascript'", desc: '程式語言（顯示用）' },
  { name: 'trimIndent', type: 'boolean', def: 'true', desc: '移除多餘的共同縮排' },
  { name: 'tip / tipType / tipTitle', type: "string / 'info' | 'warning' | 'success' | 'error' / string", def: "'' / 'info' / 語系（繁中「重要提示」）", desc: '程式碼下方的提示框' },
  { name: '#tip', type: 'slot', def: '—', desc: '自訂提示框內容' },
]
const dataTooltipProps = [
  { name: 'visible', type: 'boolean', def: 'false', desc: '是否顯示（由外部控制）' },
  { name: 'position / offset', type: '{ x, y }', def: '{ 0, 0 } / { 15, -40 }', desc: '游標座標，以及相對游標的偏移' },
  { name: 'data', type: '{ title?, items?: { label, value, color }[], extra? }', def: '{}', desc: '結構化內容；值請先格式化好' },
  { name: 'theme', type: "'dark' | 'light' | 'info' | 'warning' | 'error'", def: "'info'", desc: '配色' },
  { name: 'placement', type: "'top' | 'bottom' | 'left' | 'right' | 'top-left' | …", def: "'top-right'", desc: '相對游標的擺放方向' },
  { name: 'showArrow', type: 'boolean', def: 'true', desc: '指向箭頭' },
  { name: 'maxWidth', type: "'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'none'", def: "'sm'", desc: '最大寬度級距' },
  { name: 'strategy', type: "'absolute' | 'fixed'", def: "'absolute'", desc: '定位方式：跟著文件流或跟著視窗' },
  { name: 'autoAdjustPosition', type: 'boolean', def: 'true', desc: '超出視窗邊界時自動修正位置' },
  { name: 'interactive', type: 'boolean', def: 'false', desc: '滑鼠可以移進提示框（例如內含連結）' },
  { name: 'persistent / clickToClose', type: 'boolean', def: 'false / true', desc: '點擊後固定顯示，以及固定時能否點擊關閉' },
  { name: '@close', type: 'event', def: '—', desc: '固定顯示（persistent）時被點擊、點到外面或按 Esc 而關閉' },
  { name: '#default', type: 'slot { data }', def: '—', desc: '完全自訂內容' },
]

const configProps = [
  { name: 'size', type: "'sm'|'md'|'lg'", def: '—', desc: '表單元件與按鈕的預設尺寸（元件自己的 size 優先）' },
  { name: 'locale', type: 'ChptLocaleInput', def: 'zhTW', desc: '內建文字；可只給部分欄位，群組逐層合併。內建 zhTW、enUS' },
  { name: 'renderAll', type: 'boolean', def: '—', desc: '很長的清單、選單、樹每一列都畫出來（平常超過 100 列時只畫看得到的附近）。用真的瀏覽器做自動化測試、要找畫面外的某一列時用' },
]
const configComposables = [
  { name: 'useConfig()', type: '() => ComputedRef<ChptConfig>', desc: '自訂元件讀取目前設定（{ size, locale, renderAll }）' },
  { name: 'useLocale()', type: '() => ComputedRef<ChptLocale>', desc: '只讀內建文字；template 裡 t.modal.close、script 裡 t.value.modal.close' },
  { name: 'mergeLocale(base, override)', type: '(ChptLocale, ChptLocaleInput) => ChptLocale', desc: '以現有語系為基礎產生新語系（不修改原物件）' },
]
// ---- useBroadcast / useTabLeader ----
const broadcastSample = `// 一個分頁登出，所有分頁一起登出
const auth = useBroadcast('mes:auth', {
  onMessage: (msg) => {
    if (msg.type === 'logout') router.replace('/login')
  },
})
async function logout() {
  await api.logout()
  auth.post({ type: 'logout' })
  router.replace('/login')
}

// 開了好幾個看板分頁：警報聲只響一次
const { isLeader } = useTabLeader('mes:alarm-sound')
watch(newAlarm, (alarm) => {
  if (alarm && isLeader.value) playSound(alarm.level)
})`
const broadcastApi = [
  { name: 'name', type: 'string', def: '—', desc: '頻道名稱；同名的分頁互相收得到（建議加系統前綴，例如 mes:）' },
  { name: 'onMessage', type: '(data, meta) => void', def: '—', desc: '收到其他分頁的訊息；meta 是 { from: 分頁 id, at: 時間 }' },
  { name: 'BroadcastChannel', type: 'class | null', def: '瀏覽器的', desc: '自訂實作（測試用）；null 強制用 localStorage 後備' },
  { name: '回傳 post(data)', type: '(data) => void', def: '—', desc: '送給其他分頁（要能被結構化複製；後備模式要能 JSON 化）' },
  { name: '回傳 data / meta', type: 'Ref', def: 'null', desc: '最後收到的訊息與其來源' },
  { name: '回傳 on(handler) / close()', type: '() => void', def: '—', desc: '再加接收者（回傳取消函式）/ 關閉頻道（scope 結束時自動關閉）' },
  { name: '回傳 supported', type: 'boolean', def: '—', desc: '有可用的傳輸方式' },
]
const tabLeaderApi = [
  { name: 'name', type: 'string', def: '—', desc: '同名的分頁中只有一個 isLeader 為 true' },
  { name: 'onChange', type: '(isLeader) => void', def: '—', desc: '成為 / 不再是負責的分頁' },
  { name: '回傳 isLeader', type: 'Ref<boolean>', def: '—', desc: '這個分頁是不是負責的（不支援 Web Locks 時一律 true）' },
  { name: '回傳 release()', type: '() => void', def: '—', desc: '放棄負責並交給下一個分頁；scope 結束時自動呼叫，分頁關閉時瀏覽器自動釋放' },
  { name: '回傳 supported', type: 'boolean', def: '—', desc: '瀏覽器支援 Web Locks' },
]
// ---- useAnnouncer ----
const announcerSample = `const { announce } = useAnnouncer()

async function completeOrder(wo) {
  await api.complete(wo.id)
  orders.value = orders.value.filter((o) => o.id !== wo.id)
  announce(\`\${wo.id} 已完成，還剩 \${orders.value.length} 張\`)
}

watch(filtered, (rows) => announce(\`篩選後剩 \${rows.length} 筆\`))

// 錯誤：立刻打斷
announce('儲存失敗：網路中斷', { politeness: 'assertive' })`
const announcerApi = [
  { name: 'message', type: 'string', def: '—', desc: '要念的文字（空白會被忽略）' },
  { name: 'politeness', type: "'polite' | 'assertive'", def: "'polite'", desc: 'polite 等目前的報讀告一段落再念；assertive 立刻打斷（只用在錯誤、警報）' },
  { name: 'clearAfter', type: 'number', def: '7000', desc: '念完多久後清空報讀區（毫秒），避免瀏覽模式讀到舊訊息；0 = 不清空' },
  { name: 'useAnnouncer()', type: '{ announce, clear }', def: '—', desc: '同上，加上 clear()：立刻清空並取消還沒念的訊息（也可直接匯入 clearAnnouncements）' },
]

// ---- useKeepFocus ----
const keepFocusSample = `<script setup>
import { useKeepFocus, vDisabled } from '@/components/library'

useKeepFocus() // 頁面裡呼叫一次
</` + `script>

<template>
  <ul>
    <li v-for="row in rows" :key="row.id">
      {{ row.name }}
      <ChptButton @click="remove(row)">刪除</ChptButton>
    </li>
  </ul>
  <!-- 自己寫的按鈕：樣式要同時寫 disabled: 與 aria-disabled: -->
  <button type="button" v-disabled="saving" class="disabled:opacity-50 aria-disabled:opacity-50" @click="save">儲存</button>
</template>`
const keepFocusApi = [
  { name: 'part', type: '() => Element | null', def: '整個元件', desc: '只管這一塊；傳送到別處的面板（Teleport）要自己指定' },
  { name: 'options.siblings', type: 'boolean', def: 'false', desc: '按了之後整個元件自己不見的（標籤的 ✕）：交給同一個容器裡同樣的下一個，沒有了就回到進來之前的那一個' },
  { name: 'options.back', type: 'boolean', def: 'siblings', desc: '裡面都沒有可以按的了（通知都關掉）：回到進來之前的那一個。預設停在元件上，接著按 Tab 從這裡往後走' },
  { name: 'options.quiet', type: 'boolean', def: 'false', desc: '重新排序時瀏覽器會讓焦點離開又回來，true 時元件裡的 @focus、@blur 不會收到這一次' },
  { name: 'options.movesOnly', type: 'boolean', def: 'false', desc: '自己寫的圖表，方向鍵掛在整張圖上時用：停著的那一項不見了，方向鍵先走到它旁邊的，不讓圖從第一個開始' },
  { name: 'v-disabled="條件"', type: 'boolean', def: '—', desc: '跟 :disabled 一樣，但有焦點時先標成 aria-disabled：按了、打字都沒有反應，焦點離開後才真的停用。可用在 button、input、select、textarea、fieldset' },
]

// ---- v-tap-guard ----
const tapGuardSample = `<script setup>
import { vTapGuard } from '@/components/library'
</` + `script>

<template>
  <!-- 裡面的按鈕按了會不見、會換位置 -->
  <ul v-tap-guard>
    <li v-for="row in rows" :key="row.id">
      {{ row.name }} <button type="button" @click="remove(row)">刪除</button>
    </li>
  </ul>

  <!-- 還是同一顆，字變了也算換掉：開始 → 停止 -->
  <button v-tap-guard.text type="button" @click="running = !running">{{ running ? '停止' : '開始' }}</button>

  <!-- 本來就會一個接一個按的：不管 -->
  <button v-tap-guard="false" type="button" aria-label="移除標籤" @click="removeTag">✕</button>
</template>`
const tapGuardApi = [
  { name: 'v-tap-guard', type: '—', def: '—', desc: '加在外層或按鈕上。裡面的東西按了之後換成別的，0.3 秒內在同一個地方的第二下不算' },
  { name: 'v-tap-guard.text', type: '—', def: '—', desc: '同一顆按鈕，按了之後字（或 aria-label）變了也算換掉。只有數字變了不算（完成第 3 件 → 第 4 件）' },
  { name: 'v-tap-guard="條件"', type: 'boolean', def: 'true', desc: 'false 時不管：關閉標籤、分頁這種本來就會很快地一個接一個按的。離按鈕最近的那一層為準' },
]

// ---- v-uncover-focus ----
const uncoverSample = `<script setup>
import { vUncoverFocus } from '@/components/library'
</` + `script>

<template>
  <!-- 固定在上面的頁首：管它自己 -->
  <header v-uncover-focus class="sticky top-0 z-20">…</header>

  <!-- 會捲的那一層：管裡面固定的表頭、首欄、合計列 -->
  <div v-uncover-focus class="max-h-96 overflow-auto">
    <table>
      <thead class="sticky top-0">…</thead>
      <tbody>…</tbody>
    </table>
  </div>
</template>`
const uncoverApi = [
  { name: 'v-uncover-focus', type: '—', def: '—', desc: '加在會捲的那一層，或固定的那一列上。鍵盤移過來的焦點被固定的東西蓋住時，捲到看得到的地方' },
  { name: 'v-uncover-focus="條件"', type: 'boolean', def: 'true', desc: 'false 時不管：表頭要不要固定由設定決定的' },
]

// ---- v-stay-in-view ----
const staySample = `<script setup>
import { useOverlayTarget, vStayInView, vTopLayer } from '@/components/library'

const place = useOverlayTarget() // 平常是 body，看板全螢幕時放進看板
</` + `script>

<template>
  <!-- 選單：位置用 class 寫，外面包一層 relative -->
  <div class="relative">
    <button type="button" :aria-expanded="open" @click="open = !open">更多</button>
    <ul v-if="open" v-stay-in-view class="absolute right-0 top-full z-dropdown mt-1 w-40 …">…</ul>
  </div>

  <!-- 跟欄位一樣寬；標題留著，只有清單在捲 -->
  <div class="relative">
    <input … />
    <div v-show="open" v-stay-in-view.full class="absolute left-0 top-full z-dropdown mt-1 flex max-h-64 w-full flex-col …">
      <p class="shrink-0">最近使用</p>
      <ul class="min-h-0 overflow-y-auto">…</ul>
    </div>
  </div>

  <!-- 對話框、訊息 -->
  <Teleport :to="place">
    <div v-if="editing" v-top-layer class="fixed inset-0 z-modal">…</div>
    <div v-top-layer="messages.at(-1)?.id ?? false" class="fixed right-4 top-4 z-toast">…</div>
  </Teleport>
</template>`
const stayApi = [
  { name: 'v-stay-in-view', type: '—', def: '—', desc: '加在用 absolute 定位的面板上。打開後整塊看得到；內容變高、頁面捲動、轉螢幕方向時跟著調整。跟 v-show 一起用時寫在它後面' },
  { name: 'v-stay-in-view.full', type: '—', def: '—', desc: '面板跟欄位一樣寬（class 寫 w-full）時加上，畫在最上面之後才知道要多寬' },
  { name: 'v-top-layer', type: '—', def: '—', desc: '加在 <Teleport> 裡的最外層。出現時看一次：最上面沒有別的東西就什麼都不做，照 z-index' },
  { name: 'v-top-layer="值"', type: 'unknown', def: '—', desc: '一直留在頁面上的（訊息區）給一個值，值變了就再看一次；給 false 是現在沒有東西要顯示' },
  { name: 'data-fill', type: '屬性', def: '—', desc: 'ChptPopover 的內容裡有自己捲的清單時，加在內容最外面那一層（用 flex flex-col，清單加 min-h-0）。畫面太矮時只有清單變矮，標題與按鈕留著，不會有兩條捲軸' },
]

// ---- v-value ----
const typingSample = `<script setup>
import { isImeKey, isShortcut, vLive, vValue } from '@/components/library'

// 看圖時按 + − 縮放：Ctrl + + 還是放大整個網頁
function onKeydown(event) {
  if (isShortcut(event)) return
  if (event.key === '+') zoomIn()
}
</` + `script>

<template>
  <!-- 邊打邊送：選好字才觸發 @input -->
  <input
    v-value="keyword"
    @input="search($event.target.value)"
    @keydown.enter="!isImeKey($event) && submit()"
  />

  <!-- 離開才收：打到一半頁面更新，字還在 -->
  <input v-value.lazy="order.note" :key="order.id" @change="save($event.target.value)" />

  <!-- 用 v-model 的：加 v-live -->
  <input v-model="keyword" v-live />

  <div tabindex="0" @keydown="onKeydown">…</div>
</template>`
const typingApi = [
  { name: 'v-value="值"', type: 'string | number | null', def: '—', desc: '取代 :value。可用在 input（文字、數字、日期…）與 textarea；勾選框、單選、滑桿照常用 :checked、:value' },
  { name: 'v-value.lazy="值"', type: 'string | number | null', def: '—', desc: '離開或按 Enter 才收的欄位（@change）。有焦點、打到一半時，頁面更新不改回去；@change 之後綁的內容沒變，就回到原本的' },
  { name: 'v-live', type: '—', def: '—', desc: '加在 v-model 的文字輸入框上，不用給值。v-model.lazy、數字、密碼不需要' },
  { name: 'isImeKey(event)', type: '(event: KeyboardEvent) => boolean', def: '—', desc: '這一下按鍵是輸入法在用的（選字、確認、取消），不要當成送出或關閉。Safari 確認選字的 Enter 也認得' },
  { name: 'isInnerKey(event)', type: '(event: KeyboardEvent) => boolean', def: '—', desc: '按鍵掛在清單、卡片的外層時用：這一下是裡面的輸入框、按鈕要用的，外層不要拿去移動或選取。按鈕只算 Enter 和空白鍵' },
  { name: 'isShortcut(event)', type: '(event: KeyboardEvent) => boolean', def: '—', desc: '按著 Ctrl、⌘ 或 Alt：上一頁、列印、全選、複製、放大網頁這些是瀏覽器的，不要攔。只按著 Shift 不算（＋ 在有些鍵盤上要按 Shift）' },
]

// ---- 螢幕鍵盤 ----
const softKeyboardSample = `<script setup>
import { AS_TYPED, isImeKey, useNumberKeyboard, vAboveKeyboard, vLive } from '@/components/library'

// 冷凍庫溫度：會有負的、有小數
const keyboard = useNumberKeyboard(() => ({ negative: true, decimal: true }))
</` + `script>

<template>
  <!-- 編號：不自動改字；鍵盤的 Enter 是「搜尋」 -->
  <input v-model="partNo" v-live v-bind="AS_TYPED" enterkeyhint="search" @keydown.enter="!isImeKey($event) && search()" />
  <input v-model="temperature" type="text" :inputmode="keyboard" />

  <!-- 用組件庫的元件 -->
  <ChptInput v-model="partNo" code label="料號" @keydown.enter="search" />
  <ChptInputNumber v-model="temperature" signed :precision="1" unit="℃" label="溫度" />

  <!-- 自己寫的對話框：遮罩用 fixed，面板不超過 100% 高、內容自己捲 -->
  <div v-if="open" v-above-keyboard class="fixed inset-0 z-modal flex items-center justify-center p-4">
    <div class="fixed inset-0 bg-black/50" @click="open = false" />
    <form role="dialog" aria-modal="true" class="relative max-h-full overflow-y-auto rounded-lg bg-surface-primary p-4">…</form>
  </div>
</template>`
const softKeyboardApi = [
  { name: 'AS_TYPED', type: '{ autocomplete, autocapitalize, autocorrect, spellcheck }', def: '—', desc: '用 v-bind 加在編號、代碼、搜尋字的輸入框上：不自動大寫、不換字、不記住打過的。人名、備註這種一般的文字不要加' },
  { name: 'useNumberKeyboard(needs)', type: "(needs: () => { negative: boolean, decimal: boolean }) => ComputedRef<'numeric' | 'decimal' | 'text'>", def: '—', desc: '綁到 inputmode。整數 numeric、有小數 decimal；可能是負的時候，依手機換成打得出負號的（iPhone 是一般鍵盤）' },
  { name: 'v-above-keyboard', type: '—', def: '—', desc: '加在 position: fixed 的元素上：鍵盤打開時縮到（移到）鍵盤上面，正在打的那一格留在看得到的地方，鍵盤收起來就還原' },
]

// ---- useFullscreen ----
const fullscreenSample = `<section ref="board" :class="full ? 'text-4xl p-12' : 'p-4'" class="bg-surface-primary">
  <ChptFullscreenToggle :target="board" keep-awake @change="full = $event" />
  …
</section>

// 自己的按鈕或快捷鍵
const { isSupported, isFullscreen, toggle } = useFullscreen(boardRef, { keepAwake: true })

// 只要螢幕常亮（例如作業指導書頁面）
const { request, release, active } = useWakeLock()

// 自己寫的對話框：平常放在 body，看板全螢幕時放進看板
const place = useOverlayTarget()

<Teleport :to="place">
  <div v-if="open" v-top-layer class="fixed inset-0 z-modal">…</div>
</Teleport>`
const fullscreenToggleProps = [
  { name: 'target', type: 'HTMLElement | null', def: 'null', desc: '要全螢幕的元素；不給時整頁' },
  { name: 'keepAwake', type: 'boolean', def: 'false', desc: '全螢幕期間保持螢幕常亮（Screen Wake Lock）' },
  { name: 'label', type: 'boolean', def: 'false', desc: '顯示文字「全螢幕」/「離開全螢幕」；預設只有圖示' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
  { name: '@change', type: 'event (fullscreen: boolean)', def: '—', desc: '進入 / 離開全螢幕（包含使用者按 Esc 離開）' },
]
const fullscreenApi = [
  { name: 'target', type: 'Ref | () => HTMLElement | HTMLElement', def: '整頁', desc: '要全螢幕的元素' },
  { name: 'keepAwake', type: 'boolean | Ref | getter', def: 'false', desc: '全螢幕期間螢幕常亮' },
  { name: 'navigationUI', type: "'auto' | 'hide' | 'show'", def: "'hide'", desc: '行動版瀏覽器的導覽列' },
  { name: 'isFullscreen / awake', type: 'Ref<boolean>', def: '—', desc: 'target 目前是全螢幕；螢幕常亮中' },
  { name: 'enter / exit / toggle', type: '() => Promise<boolean>', def: '—', desc: '成功回傳 true；被拒時原因在 error' },
  { name: 'isSupported', type: 'boolean', def: '—', desc: '能不能讓元素全螢幕（iPhone 為 false）' },
  { name: 'useWakeLock()', type: '{ isSupported, active, wanted, error, request, release }', def: '—', desc: 'request() 要求常亮、release() 不再需要；分頁隱藏後回來會自動再要一次' },
  { name: 'useOverlayTarget()', type: "Ref<HTMLElement | 'body'>", def: '—', desc: '給 <Teleport :to> 用：平常是 body，有元素全螢幕時是那個元素裡面的一層。影片、圖片、iframe 全螢幕時裡面放不了別的東西，還是 body' },
]

// ---- ChptKioskMode ----
const kioskSample = `<ChptButton icon="tablet" @click="kiosk.enter()">進入平板模式</ChptButton>

<ChptKioskMode
  ref="kiosk"
  v-model="locked"
  :pin="verifyPin"
  corner="top-right"
  :hold-ms="3000"
  @blocked="(kind) => log('kiosk-blocked', kind)"
/>

// PIN 由後端驗證
async function verifyPin(pin) {
  const { ok } = await api.post('/station/unlock', { pin })
  return ok
}`
const kioskProps = [
  { name: 'v-model', type: 'boolean', def: 'false', desc: '平板模式開著' },
  { name: 'pin', type: 'string | (pin) => boolean | Promise<boolean>', def: '—', desc: '離開用的 PIN 碼；或驗證函式（例如打 API）' },
  { name: 'pinLength', type: 'number', def: '4', desc: 'PIN 碼長度（pin 是函式時使用；字串時取字串長度）' },
  { name: 'corner', type: "'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'", def: "'top-right'", desc: '長按哪個角落離開' },
  { name: 'holdMs', type: 'number', def: '3000', desc: '要按住多久（毫秒）' },
  { name: 'cornerSize', type: 'number', def: '64', desc: '角落感應區大小（px）' },
  { name: 'fullscreen / keepAwake', type: 'boolean', def: 'true / true', desc: '全螢幕；螢幕常亮' },
  { name: 'blockBack / blockContextMenu / blockZoom', type: 'boolean', def: 'true', desc: '擋上一頁；擋長按 / 右鍵選單；擋縮放' },
  { name: 'blockReload / blockSelection', type: 'boolean', def: 'true', desc: '擋重新整理並在關閉時確認；不能長按選取文字' },
  { name: 'showHint', type: 'boolean', def: 'true', desc: '擋下上一頁 / 重新整理時提示怎麼離開' },
  { name: 'maxAttempts / lockout', type: 'number', def: '5 / 60000', desc: '連續錯幾次鎖定（0 不鎖）/ 鎖定多久（毫秒）' },
]
const kioskEvents = [
  { name: 'enter / exit', type: '()', def: '—', desc: '進入 / 離開平板模式' },
  { name: 'blocked', type: "(kind: 'back' | 'contextMenu' | 'zoom' | 'reload')", def: '—', desc: '擋下了某個操作' },
  { name: 'error', type: "(kind: 'pin' | 'locked')", def: '—', desc: 'PIN 碼錯誤 / 錯太多次被鎖定' },
  { name: 'enter()', type: '() => Promise<boolean>', def: '—', desc: '進入（在點擊當下呼叫才能全螢幕）；回傳是否全螢幕成功' },
  { name: 'exit()', type: '() => Promise<void>', def: '—', desc: '不用 PIN 直接離開（例如後台遠端解除）' },
  { name: 'openExit() / resumeFullscreen()', type: '() => void', def: '—', desc: '打開輸入 PIN 的視窗 / 回到全螢幕' },
]
const kioskApi = [
  { name: 'fullscreen / keepAwake / blockBack / blockContextMenu / blockZoom / blockReload / blockSelection', type: 'boolean | Ref | getter', def: 'true', desc: '同元件 props' },
  { name: 'onBlocked', type: '(kind: KioskBlock) => void', def: '—', desc: '擋下了某個操作' },
  { name: 'active / isFullscreen / awake', type: 'Ref<boolean>', def: '—', desc: '模式開著；全螢幕中；螢幕常亮中' },
  { name: 'fullscreenLost', type: 'Ref<boolean>', def: '—', desc: '應該全螢幕卻不是（使用者按了 Esc）：要給「回到全螢幕」按鈕' },
  { name: 'enter() / resumeFullscreen() / exit()', type: '() => Promise', def: '—', desc: '進入 / 回到全螢幕（都要在點擊當下呼叫）/ 離開' },
]

// ---- useSpeech ----
const speechSample = `import { useSpeech } from '@/components/library'

const muted = useStorage('andon-muted', false)
const { speak, isSupported } = useSpeech({ lang: 'zh-TW', dedupeMs: 10_000, muted })

// 收到呼叫（WebSocket / SSE）
onCall((c) => speak(\`\${c.line} \${c.station} 號站，呼叫\${c.role}\`, { repeat: 2 }))
// 緊急警報插隊
onAlarm((a) => speak(a.message, { interrupt: true }))`
// ---- useVoiceCommand ----
const voiceSample = `import { useVoiceCommand } from '@/components/library'

const { listening, toggle, transcript, error } = useVoiceCommand({
  lang: 'zh-TW',
  commands: [
    { id: 'start', phrases: ['開始', '開工'] },
    { id: 'pause', phrases: ['暫停', '停一下'] },
    { id: 'done', phrases: ['完成'], args: 'number' }, // 「完成十二件」→ value 12
    { id: 'next', phrases: ['下一個', '下一件'] },
  ],
  onCommand(m) {
    if (m.id === 'done') report(m.value)
    else run(m.id)
    play('ok')
  },
  onNoMatch: () => play('warn'),
})`
const voiceApi = [
  { name: 'commands', type: 'VoiceCommand[] | Ref | getter', def: '—', desc: '指令：{ id, phrases, args?, label? }；args 為 number 或 text 時抓說法後面的內容' },
  { name: 'lang', type: 'string | Ref | getter', def: "'zh-TW'", desc: '辨識語言（每次開始時讀取）' },
  { name: 'continuous', type: 'boolean', def: 'true', desc: '一直聽（安靜後自動重新開始）；false 時聽到一句就停' },
  { name: 'maxAlternatives', type: 'number', def: '3', desc: '瀏覽器給幾個候選，依序比對' },
  { name: 'restartDelay', type: 'number', def: '300', desc: '自動重新開始前等幾毫秒' },
  { name: 'recognition', type: 'SpeechRecognitionLike | () => …', def: '瀏覽器的', desc: '替代辨識器（模擬、測試）；getter 每次開始時重新取得，回傳 undefined 用瀏覽器的' },
  { name: 'onCommand(match)', type: '(VoiceMatch) => void', def: '—', desc: '對上指令：{ id, command, phrase, transcript, value?, kind, confidence }' },
  { name: 'onNoMatch(text) / onError(kind, detail)', type: 'function', def: '—', desc: "聽到但對不上；失敗（'unsupported' | 'denied' | 'no-microphone' | 'network' | 'failed'）" },
  { name: 'start() / stop() / toggle()', type: '() => boolean | void', def: '—', desc: '第一次 start 要在點擊裡呼叫（瀏覽器會問麥克風權限）' },
  { name: 'handle(text, confidence?)', type: '=> VoiceMatch | null', def: '—', desc: '用一段文字跑比對並觸發 onCommand / onNoMatch' },
  { name: 'listening / enabled', type: 'Ref<boolean>', def: '—', desc: '麥克風正在收音；使用者要聽（含自動重新開始的空檔）' },
  { name: 'transcript / interim / last / error', type: 'Ref', def: '—', desc: '最近一句；正在說的；最近對上的指令；錯誤種類' },
  { name: 'isSupported', type: 'boolean', def: '—', desc: '瀏覽器支援語音辨識（或有給 recognition）' },
]
const voiceHelpers = [
  { name: 'matchVoiceCommand(text, commands, confidence?)', type: '=> VoiceMatch | null', def: '—', desc: '找出最符合的指令（完全相同 > 開頭 > 包含，同等級長的優先）' },
  { name: 'parseSpokenNumber(text)', type: '=> number | null', def: '—', desc: '從開頭讀數字：12、12.5、十二、兩百零五、三點五、一二三、負三；後面的字忽略' },
  { name: 'normalizeSpeech(text)', type: '=> string', def: '—', desc: 'NFKC、小寫、去掉空白與標點' },
  { name: 'isVoiceSupported()', type: '=> boolean', def: '—', desc: '瀏覽器有沒有 SpeechRecognition' },
  { name: 'createSimulatedSpeechRecognition({ deny })', type: '=> SimulatedSpeechRecognition', def: '—', desc: 'say(text, { alternatives })、partial(text)、silence()、error(code) 模擬說話與狀況' },
]
// ---- useBeep ----
const beepSample = `import { useBeep, ChptSoundToggle } from '@/components/library'

const { play } = useBeep()
// 掃描結果
onScan((r) => play(r.ok ? 'ok' : 'ng'))
// 自訂：連續三聲高音
play([0, 150, 300].map((delay) => ({ frequency: 1760, duration: 80, delay })))

// 頁首：全站靜音與音量
<ChptSoundToggle show-volume />`
const soundToggleProps = [
  { name: 'label', type: 'boolean', def: 'false', desc: '顯示文字「提示音」；預設只有圖示' },
  { name: 'showVolume', type: 'boolean', def: 'false', desc: '旁邊顯示音量滑桿（放開時試播一聲）' },
  { name: 'previewSound', type: "BeepPreset | 'none'", def: "'ok'", desc: '打開聲音或調整音量時試播哪一種' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
  { name: '@change', type: 'event (muted: boolean)', def: '—', desc: '切換靜音（true 表示靜音）' },
]
const beepApi = [
  { name: 'muted', type: 'boolean | Ref | getter', def: 'false', desc: '這個呼叫者自己的靜音（例如元件的 sound=false），和全站靜音任一為真就不出聲' },
  { name: 'volume', type: 'number | Ref | getter', def: '1', desc: '這個呼叫者的音量倍率 0–1，再乘上全站音量' },
  { name: 'play(sound)', type: "(BeepPreset | BeepTone[]) => boolean", def: '—', desc: "播放 'ok' | 'ng' | 'warn' | 'done' | 'tap' 或自訂的音；回傳是否真的出聲" },
  { name: 'BeepTone', type: '{ frequency, duration, delay?, type?, gain? }', def: '—', desc: '頻率（Hz）、長度與延遲（ms）、波形（sine / square / triangle / sawtooth）、音量倍率' },
  { name: 'muted / volume', type: 'Ref（可寫）', def: '—', desc: '全站靜音與音量，存在 localStorage（BEEP_STORAGE_KEY）' },
  { name: 'toggleMute()', type: '() => boolean', def: '—', desc: '切換全站靜音，回傳切換後是否靜音' },
  { name: 'unlock()', type: '() => Promise<boolean>', def: '—', desc: '在點擊事件裡呼叫，立刻解鎖音效（通常不需要，第一次操作會自動解鎖）' },
  { name: 'unlocked / isSupported', type: 'Ref / boolean', def: '—', desc: '已可出聲；瀏覽器支援 Web Audio' },
  { name: 'BEEP_PRESETS', type: 'Record<BeepPreset, BeepTone[]>', def: '—', desc: '內建提示音的定義（可拿來組合）' },
]
const speechApi = [
  { name: 'lang', type: 'string | Ref | getter', def: '<html lang>', desc: '預設語言（BCP 47）；依此自動挑語音' },
  { name: 'voice', type: 'string | Ref | getter', def: '—', desc: '語音名稱或 voiceURI；找不到時依 lang 挑' },
  { name: 'rate / pitch / volume', type: 'number | Ref | getter', def: '1 / 1 / 1', desc: '語速（0.1–10）、音高（0–2）、音量（0–1）' },
  { name: 'repeat / gap', type: 'number', def: '1 / 300', desc: '每句唸幾次；句子之間的間隔（ms）' },
  { name: 'dedupeMs', type: 'number', def: '0', desc: '同一句話在佇列中或這段時間內唸過時不再排隊' },
  { name: 'muted', type: 'boolean | Ref | getter', def: 'false', desc: '靜音；切成靜音時停掉正在唸的' },
  { name: 'speak(text, { interrupt, repeat, lang, voice, rate… })', type: '=> Promise<boolean>', def: '—', desc: '排進佇列；唸完 true，被取消、靜音、不支援或失敗 false。interrupt 取消其他的立刻唸' },
  { name: 'cancel / pause / resume', type: '() => void', def: '—', desc: '停止並清空佇列；暫停；繼續' },
  { name: 'speaking / current / queue', type: 'Ref', def: '—', desc: '正在唸；正在唸的句子；排隊中的句子' },
  { name: 'voices / error / isSupported', type: 'Ref / Ref / boolean', def: '—', desc: "可用語音（非同步載入）；最近一次失敗原因（'not-allowed' 等）；是否支援" },
  { name: 'pickVoice(voices, lang, preferred)', type: '函式', def: '—', desc: '挑語音的規則（名稱 → 同語言本機語音 → 同語系）' },
]
</script>
