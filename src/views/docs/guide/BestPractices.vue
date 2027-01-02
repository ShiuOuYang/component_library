<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">✨</span>
        <h1 class="text-4xl font-bold text-content-primary">最佳實踐</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        這頁記錄的不是理論，而是這個倉庫實際踩過、並已由 CI 守住的準則。
      </p>
    </div>

    <!-- ============ 設計令牌 ============ -->
    <section id="tokens" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">設計令牌是唯一真實來源</h2>
      <p class="text-sm text-content-secondary mb-4">
        所有顏色 / 尺寸 / 圓角 / 動效都由 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/design/tokens.js</code>
        定義，CSS 變數與 Tailwind utility 都是從它衍生的。
      </p>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div class="rounded-lg border border-success-subtle-border bg-success-subtle p-4">
          <p class="text-sm font-semibold text-success-on-subtle mb-2">✅ 這樣寫</p>
          <ChptCodeBlock language="css" :code="tokenGood" />
        </div>
        <div class="rounded-lg border border-danger-subtle-border bg-danger-subtle p-4">
          <p class="text-sm font-semibold text-danger-on-subtle mb-2">❌ 不要這樣寫</p>
          <ChptCodeBlock language="css" :code="tokenBad" />
        </div>
      </div>

      <ChptAlert type="warning" class="mt-4">
        寫死色碼的代價是真實的：收斂前的 legacy 元件（FilterBar、FilterSelect 等）
        全部寫死 <code>gray-*</code> / <code>blue-*</code>，品牌色從綠改成藍時它們完全沒跟著變。
      </ChptAlert>
    </section>

    <!-- ============ 深色模式 ============ -->
    <section id="dark-mode" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">深色模式：用會自動翻轉的主題角色</h2>
      <p class="text-sm text-content-secondary mb-4">
        沒有數字的角色（<code class="bg-surface-tertiary px-1 py-0.5 rounded">surface-primary</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">accent</code>）會在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">.dark</code>
        下自動換值，不需要寫 <code class="bg-surface-tertiary px-1 py-0.5 rounded">dark:</code>；有數字的（<code class="bg-surface-tertiary px-1 py-0.5 rounded">primary-600</code>）永遠是同一個顏色。
      </p>

      <ChptCodeBlock language="html" :code="darkGood" />

      <p class="text-sm text-content-secondary mt-4 mb-2">
        只有<strong>沒有對應角色</strong>的顏色才用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">dark:</code>，例如次要品牌色：
      </p>
      <ChptCodeBlock language="html" :code="darkShade" />

      <ApiTable of="-" title="會不會自動翻轉" :rows="darkTokenRows" />
    </section>

    <!-- ============ 無障礙 ============ -->
    <section id="a11y" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">無障礙：六個最容易踩的坑</h2>

      <h3 class="text-base font-semibold text-content-primary mt-5 mb-2">1. 不要只寫 focus:outline-none</h3>
      <p class="text-sm text-content-secondary mb-3">
        它會蓋掉 <code class="bg-surface-tertiary px-1 py-0.5 rounded">library.css</code> 的全域
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">:focus-visible</code> 外框，
        鍵盤使用者就完全看不到焦點在哪。必須同時提供替代樣式。
      </p>
      <ChptCodeBlock language="html" :code="focusCode" />
      <p class="text-sm text-content-secondary mt-4 mb-3">
        畫了也不一定看得到：會捲的框、滿版的圖片，畫在裡面的焦點框會被內容蓋住，改用
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">.focus-cover</code> 疊在最上面；藍底的按鈕畫藍框等於沒畫，框要留一圈間隔。寫完自己按 Tab 走一遍最準。
      </p>
      <ChptCodeBlock language="html" :code="focusCoverCode" />

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">2. 可點擊的東西要能用鍵盤操作</h3>
      <p class="text-sm text-content-secondary mb-3">
        只掛 <code class="bg-surface-tertiary px-1 py-0.5 rounded">@click</code> 的
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">div</code> /
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">span</code> /
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">th</code> 對鍵盤使用者等於不存在。
        能用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">&lt;button&gt;</code> 就用它；
        不能換標籤時（例如表格的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">th</code>）補上
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">tabindex</code> 與 keydown。
      </p>
      <ChptCodeBlock language="html" :code="keyboardCode" />
      <p class="text-xs text-content-tertiary mt-2">
        注意不要覆寫 <code>th</code> 的 role（例如改成 <code>button</code>），那會破壞表格語意。
      </p>
      <p class="text-sm text-content-secondary mt-4">
        整張卡片都能點的，用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptCard</code> 接 <code class="bg-surface-tertiary px-1 py-0.5 rounded">@click</code> 就停得到，不用自己加。拖曳做得到的事也要有鍵盤的做法：組件庫一律是方向鍵移動、加 Shift 一次多一點、Alt + 方向鍵改大小。
      </p>
      <p class="text-sm text-content-secondary mt-4 mb-3">
        用方向鍵、字母、數字、＋－ 操作的，先用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">isShortcut(event)</code> 放行瀏覽器的快捷鍵。只看 <code class="bg-surface-tertiary px-1 py-0.5 rounded">event.key</code> 的話，全選（Ctrl + A）會被當成 a、上一頁（Alt + ←）會被當成 ←：不只瀏覽器的功能沒有反應，還會改到資料。
      </p>
      <ChptCodeBlock language="ts" :code="shortcutCode" />

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">3. 浮層一律用 useOverlay</h3>
      <p class="text-sm text-content-secondary mb-3">
        焦點陷阱、焦點歸還、背景捲動鎖、Escape 一次只關一層 —— 這四件事不要各自重寫。
        自己綁 <code class="bg-surface-tertiary px-1 py-0.5 rounded">document</code> 的 keydown 會導致
        按一次 Escape 把所有開啟的浮層一起關掉。
      </p>
      <ChptCodeBlock language="ts" :code="overlayCode" />
      <ChptAlert type="warning" class="mt-3">
        <code>useOverlay</code> 內部的 watch 是 immediate 的，會立刻求值傳入的 getter。
        呼叫點必須放在它依賴的 <code>const</code> 宣告之後，否則會撞上 TDZ。
      </ChptAlert>
      <p class="text-sm text-content-secondary mt-4 mb-3">
        自己寫的控制項要能放進對話框：Escape 有東西可收（展開的選單、編輯中的文字、選取）才處理，並呼叫
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">preventDefault()</code> 表示這次用掉了，浮層就不會跟著關；
        沒東西可收時什麼都不做，讓按鍵傳出去關閉對話框。不要對每個按鍵都 <code class="bg-surface-tertiary px-1 py-0.5 rounded">preventDefault()</code>
        或加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">.stop</code>，否則焦點停在上面時對話框關不起來。
      </p>
      <ChptCodeBlock language="ts" :code="escapeCode" />
      <p class="text-sm text-content-secondary mt-4 mb-3">
        跟著按鈕浮出來的選單，放在表格、對話框、有圓角的卡片裡會被切掉，加
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-stay-in-view</code>；用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">&lt;Teleport&gt;</code>
        放到 body 的對話框、訊息加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-top-layer</code>，才不會被打開它的選單蓋住；<code class="bg-surface-tertiary px-1 py-0.5 rounded">to</code> 用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useOverlayTarget()</code>，看板全螢幕時才看得到。
      </p>
      <ChptCodeBlock language="html" :code="floatingCode" />
      <p class="text-xs text-content-tertiary mt-2">
        說明與示範在<router-link class="text-accent underline" to="/docs/components/theme-tools#stay-in-view">主題與工具元件</router-link>。
      </p>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">4. 按了會不見、會停用的按鈕，焦點要有地方去</h3>
      <p class="text-sm text-content-secondary mb-3">
        刪除一列、按「開始」換成「停止」、送出中停用 —— 瀏覽器會把焦點丟掉，用鍵盤的人要從頁首重新按 Tab 找回來。組件庫的元件都處理好了，自己的頁面呼叫一次
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">useKeepFocus()</code>，自己寫的原生控制項用
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-disabled</code>。
      </p>
      <ChptCodeBlock language="html" :code="keepFocusCode" />
      <p class="text-xs text-content-tertiary mt-2">
        說明與示範在<router-link class="text-accent underline" to="/docs/components/theme-tools#use-keep-focus">主題與工具元件</router-link>。
      </p>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">5. 自己寫的輸入框，要能用中文輸入法打字</h3>
      <p class="text-sm text-content-secondary mb-3">
        選字按的 Enter 不是送出，還沒選好的注音不要拿去搜尋，頁面定時更新時打到一半的字要留著。組件庫的元件都處理好了，自己寫的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">&lt;input&gt;</code> 用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-value</code> 取代 <code class="bg-surface-tertiary px-1 py-0.5 rounded">:value</code>，按鍵先問 <code class="bg-surface-tertiary px-1 py-0.5 rounded">isImeKey()</code>。
      </p>
      <ChptCodeBlock language="html" :code="typingCode" />
      <p class="text-xs text-content-tertiary mt-2">
        說明與示範在<router-link class="text-accent underline" to="/docs/components/theme-tools#typing">主題與工具元件</router-link>。
      </p>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">6. 固定的表頭、按鈕列，不要蓋住有焦點的東西</h3>
      <p class="text-sm text-content-secondary mb-3">
        用鍵盤走到捲動區的邊緣時，瀏覽器不知道那裡還黏著一排表頭，焦點就停在它底下。組件庫的表格、頁首都處理好了，自己寫的
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">sticky</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">fixed</code> 加上
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-uncover-focus</code>。
      </p>
      <ChptCodeBlock language="html" :code="uncoverCode" />
      <p class="text-xs text-content-tertiary mt-2">
        說明與示範在<router-link class="text-accent underline" to="/docs/components/theme-tools#uncover-focus">主題與工具元件</router-link>。
      </p>
    </section>

    <!-- ============ 拖曳與縮放 ============ -->
    <section id="drag" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">拖曳與縮放：手機與平板</h2>
      <p class="text-sm text-content-secondary mb-4">
        看板、清單、行事曆、試算表、檢視器這些能拖的元件，用手指也能拖，不用另外設定。手指放在上面往上下滑還是捲動頁面，不會卡住。
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="g in dragRules" :key="g.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ g.name }}</dt>
          <dd class="text-content-secondary">{{ g.desc }}</dd>
        </div>
      </dl>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">自己寫會拖的東西時</h3>
      <ul class="mb-3 list-disc pl-5 text-sm text-content-secondary space-y-1.5">
        <li>
          聽 <code class="bg-surface-tertiary px-1 py-0.5 rounded">pointerdown</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">pointermove</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">pointerup</code>，不要用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">mousedown</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">mousemove</code>：手指滑的時候沒有滑鼠事件，手機上會拖不動。
        </li>
        <li>
          把手加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">touch-none</code>（<code class="bg-surface-tertiary px-1 py-0.5 rounded">touch-action: none</code>），不然手指一動瀏覽器就改成捲動頁面。只加在把手上：加在整塊的話，手指放在上面頁面就滑不動了。SVG 裡的把手還要加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">block</code> 才有作用。
        </li>
        <li>
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">pointercancel</code> 是被中斷，不是放開：放回原位。忘了處理的話，手指離開之後還停在「拖曳中」。
        </li>
        <li>
          記住 <code class="bg-surface-tertiary px-1 py-0.5 rounded">pointerId</code>，第二根手指碰到畫面時才不會跳來跳去。
        </li>
      </ul>
      <ChptCodeBlock language="html" :code="dragCode" />
      <p class="text-sm text-content-secondary mt-4">
        在組件庫裡新增會拖的元件時，按住再拖、拖到邊緣自己捲、長按用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">shared/touchDrag.ts</code>，平移與縮放用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">shared/viewGestures.ts</code>；<code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/shared/touchRules.spec.ts</code> 會檢查有沒有處理手指。
      </p>
    </section>

    <!-- ============ 沒有滑鼠 ============ -->
    <section id="no-mouse" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">沒有滑鼠也看得到、點得到</h2>
      <p class="text-sm text-content-secondary mb-4">
        手機、平板、機台旁的觸控螢幕沒有「滑過去」，手指也比游標粗。組件庫的元件都處理好了，不用另外設定。
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="g in noMouseRules" :key="g.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ g.name }}</dt>
          <dd class="text-content-secondary">{{ g.desc }}</dd>
        </div>
      </dl>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">自己寫的按鈕與版面</h3>
      <ul class="mb-3 list-disc pl-5 text-sm text-content-secondary space-y-1.5">
        <li>
          小圖示按鈕加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">touch-target</code>（24px）或 <code class="bg-surface-tertiary px-1 py-0.5 rounded">touch-target-sm</code>（32px）：看起來一樣大，手指能按的範圍往外多一圈。左右貼得很近的用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">touch-target-y-sm</code>，只加高度，才不會蓋到旁邊那一顆。
        </li>
        <li>
          滑過才出現的，加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">no-hover:opacity-100</code> 與 <code class="bg-surface-tertiary px-1 py-0.5 rounded">focus-visible:opacity-100</code>，沒有滑鼠、用鍵盤時才看得到。
        </li>
        <li>
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">hover:</code> 只在有滑鼠時生效（<code class="bg-surface-tertiary px-1 py-0.5 rounded">tailwind.config.js</code> 的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">future: { hoverOnlyWhenSupported: true }</code>）。自己寫的 CSS，把 <code class="bg-surface-tertiary px-1 py-0.5 rounded">:hover</code> 放進 <code class="bg-surface-tertiary px-1 py-0.5 rounded">@media (hover: hover) and (pointer: fine)</code>，手指點過的按鈕才不會卡在滑過的顏色。
        </li>
        <li>
          裡面有 <code class="bg-surface-tertiary px-1 py-0.5 rounded">sr-only</code> 的那一層要加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">relative</code>。沒加的話，藏起來的 checkbox、檔案選擇框一得到焦點，瀏覽器會把整頁捲走，畫面變成一片空白。
        </li>
        <li>
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">grid</code> 除了 <code class="bg-surface-tertiary px-1 py-0.5 rounded">md:grid-cols-2</code> 也要寫 <code class="bg-surface-tertiary px-1 py-0.5 rounded">grid-cols-1</code>，不然手機上那一欄會被裡面最寬的東西撐開。
        </li>
      </ul>
      <ChptCodeBlock language="html" :code="noMouseCode" />
      <p class="text-sm text-content-secondary mt-4">
        在組件庫裡新增元件時照同樣的規則做，<code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/shared/noMouseRules.spec.ts</code> 會檢查。
      </p>
    </section>

    <!-- ============ 手機上打字、連點 ============ -->
    <section id="phone-typing" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">在手機上打字、連點</h2>
      <p class="text-sm text-content-secondary mb-4">
        手機的鍵盤會蓋住下半個畫面，還會自動改字；戴著手套，常常多點了一下。組件庫的元件都處理好了，不用另外設定。
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="g in phoneRules" :key="g.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ g.name }}</dt>
          <dd class="text-content-secondary">{{ g.desc }}</dd>
        </div>
      </dl>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">自己的頁面</h3>
      <ul class="mb-3 list-disc pl-5 text-sm text-content-secondary space-y-1.5">
        <li>
          料號、序號、工號這類照打的編號，<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptInput</code> 加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">code</code>，自己寫的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">&lt;input&gt;</code> 加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-bind="AS_TYPED"</code>。可能是負的數字，<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptInputNumber</code> 加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">signed</code>。
        </li>
        <li>
          自己寫的輸入框，按 Enter 要做事的都寫上 <code class="bg-surface-tertiary px-1 py-0.5 rounded">enterkeyhint</code>，不然 Android 的鍵盤只會跳到下一格。
        </li>
        <li>
          自己寫的對話框，最外層加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-above-keyboard</code>：<code class="bg-surface-tertiary px-1 py-0.5 rounded">position: fixed</code> 與 <code class="bg-surface-tertiary px-1 py-0.5 rounded">100vh</code> 都不會因為鍵盤打開而變矮。
        </li>
        <li>
          輸入框的字級寫成 class（<code class="bg-surface-tertiary px-1 py-0.5 rounded">text-sm</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">text-xs</code>，或不寫跟著外面），全域樣式在 iPhone 上才放大得到 16px。小於 16px 時，一點進去整頁就被放大。
        </li>
        <li>
          按了之後會換成別的按鈕、會往上補的清單，加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-tap-guard</code>；頁面呼叫過 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useKeepFocus()</code> 的整頁都有了。
        </li>
      </ul>
      <ChptCodeBlock language="html" :code="phoneCode" />
      <p class="text-sm text-content-secondary mt-4">
        說明與示範在<router-link class="text-accent underline" to="/docs/components/theme-tools#soft-keyboard">手機的螢幕鍵盤</router-link>與<router-link class="text-accent underline" to="/docs/components/theme-tools#tap-guard">連點兩下不按錯</router-link>。在組件庫裡新增元件時照同樣的規則做，<code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/shared/keyboardRules.spec.ts</code> 與 <code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/shared/tapRules.spec.ts</code> 會檢查。
      </p>
    </section>

    <!-- ============ v-model 可以不寫、先問過再改 ============ -->
    <section id="values" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">v-model 可以不寫，也可以先問過再改</h2>
      <p class="text-sm text-content-secondary mb-4">
        開關、勾選、下拉、日期、分頁、對話框都有這三種接法；圖表的選取、圖例也可以不寫。
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="g in valueRules" :key="g.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ g.name }}</dt>
          <dd class="text-content-secondary">{{ g.desc }}</dd>
        </div>
      </dl>
      <ChptCodeBlock class="mt-4" language="html" :code="valueCode" />

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">先問過再改</h3>
      <ul class="list-disc pl-5 text-sm text-content-secondary space-y-1.5">
        <li>
          可以這樣接的：<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptSwitch</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptCheckbox</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptCheckCard</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptRadio</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptSegmented</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptSelect</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptSlider</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptRate</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptDatePicker</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptTimePicker</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptColorPicker</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptCascader</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptTreeSelect</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptTransfer</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptPagination</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptModal</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptDrawer</code>。
        </li>
        <li>要等伺服器回應、又想馬上看到新的值，就先改過去，失敗了再改回來。</li>
        <li>
          原生的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">&lt;input type="checkbox"&gt;</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">&lt;select&gt;</code> 按下去瀏覽器就先切過去了，問完不改也不會自己切回來，要先問的請用上面的元件。
        </li>
        <li>
          自己包的元件用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">defineModel()</code>，外面寫不寫 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-model</code> 都能用。
        </li>
      </ul>
      <p class="text-sm text-content-secondary mt-4">
        可以按的示範在<router-link class="text-accent underline" to="/docs/components/form-atoms#chpt-switch">ChptSwitch 開關</router-link>。
      </p>
    </section>

    <!-- ============ 表格、清單、選單的資料更新 ============ -->
    <section id="refresh" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">表格、清單、選單：資料定時更新</h2>
      <p class="text-sm text-content-secondary mb-4">
        待辦清單、看板每隔幾秒把資料換成新的就好，不用另外設定，也不用先比對有沒有變。抓回來的內容一樣時，畫面完全不動；有變動時，正在做的事不會被打斷：
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="r in refreshRules" :key="r.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ r.name }}</dt>
          <dd class="text-content-secondary">{{ r.desc }}</dd>
        </div>
      </dl>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">資料怎麼給</h3>
      <ul class="list-disc pl-5 text-sm text-content-secondary space-y-1.5">
        <li>
          每一筆要有自己的編號，元件靠它認出是不是同一筆：表格的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">row-key</code>（預設 <code class="bg-surface-tertiary px-1 py-0.5 rounded">id</code>）、清單的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">item-key</code>、選項的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">value</code>、其他的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">id</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">key</code>。沒有編號時是看內容與先後推測的，內容和順序一起變了就可能認錯。
        </li>
        <li><code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptVirtualList</code> 沒給 <code class="bg-surface-tertiary px-1 py-0.5 rounded">key-field</code> 時用第幾筆，列裡有輸入框、按鈕的一定要給。</li>
        <li>抓到新資料直接換掉，不用先清成空的再填回來。</li>
      </ul>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">自己寫的清單</h3>
      <p class="text-sm text-content-secondary mb-3">
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">:key</code> 用編號，不用第幾筆：前面多一筆時，打到一半的字、焦點才不會換到別筆上。頁面呼叫一次 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useKeepFocus()</code>，有焦點的那一列被拿掉時，焦點停在補上來的那一列。
      </p>
      <ChptCodeBlock language="html" :code="refreshCode" />
      <p class="text-xs text-content-tertiary mt-2">
        可以邊改邊看的示範在<router-link class="text-accent underline" to="/docs/components/data-filter#inline-edit">表格的行內編輯</router-link>；圖表的見下面的<router-link class="text-accent underline" to="/docs/guide/best-practices#live">圖表：資料定時更新</router-link>。在組件庫裡新增元件時，看 <code class="bg-surface-tertiary px-1 py-0.5 rounded">docs/DESIGN_SYSTEM.md</code> 的「資料更新時」。
      </p>
    </section>

    <!-- ============ 很長的清單、選單 ============ -->
    <section id="long-lists" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">清單、選單很長時</h2>
      <p class="text-sm text-content-secondary mb-4">
        上千筆直接給就好，不用另外設定。<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptTree</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptTreeSelect</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptSelect</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptFilter</code>（dropdown、tag）、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptCommandPalette</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptTransfer</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptNotificationBell</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptExcelEditor</code> 超過 100 列時，只畫看得到的附近那幾十列，打開、打字、勾選都不用等。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        現場作業的清單與卡片也一樣：<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptStockCount</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptSerialCollector</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptMusterRoll</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptEnvMonitor</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptFloorLife</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptMoldLife</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptExtinguisherCheck</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptEsdCheck</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptToolCheckout</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptSignInSheet</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptFileList</code>。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        看資料的：<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptFixedTable</code>（不分頁時）、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptJsonViewer</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptMasterDetail</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptTimeline</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptCommentThread</code>，以及直排的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptCheckbox</code>。用起來都跟每一列都畫出來時一樣：
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="r in longRules" :key="r.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ r.name }}</dt>
          <dd class="text-content-secondary">{{ r.desc }}</dd>
        </div>
      </dl>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">自動化測試</h3>
      <p class="text-sm text-content-secondary mb-3">
        單元測試的環境（jsdom）量不到高度，每一列都會畫出來，測試不用改。用真的瀏覽器測、要找畫面外的某一列時，先捲過去，或在測試環境打開 <code class="bg-surface-tertiary px-1 py-0.5 rounded">render-all</code>：
      </p>
      <ChptCodeBlock language="html" :code="longCode" />

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">自己寫的清單</h3>
      <p class="text-sm text-content-secondary">
        自己用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-for</code> 畫的不會自動變成這樣。上千列、每列一樣高的用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptVirtualList</code>；表格用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptTable</code> 分頁，或加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">virtual</code>。
      </p>
      <p class="text-sm text-content-secondary mt-4">
        在組件庫裡新增清單、選單、卡片時，用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useRowWindow</code>：每一列標 <code class="bg-surface-tertiary px-1 py-0.5 rounded">data-window-row</code>，沒畫出來的那一段綁 <code class="bg-surface-tertiary px-1 py-0.5 rounded">gap</code>。每一列都要做的排序、數字、時間用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">shared/intl.ts</code>：<code class="bg-surface-tertiary px-1 py-0.5 rounded">toLocaleString(locale, { … })</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">localeCompare(b, undefined, { … })</code> 每呼叫一次，瀏覽器就重新準備一份規則，五千筆時間要兩百多毫秒，準備好重複用只要幾毫秒。<code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/shared/longListRules.spec.ts</code> 會檢查這兩件事。每一列的內容由外面的插槽決定時，一列一個元件、插槽用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useRowSlots</code> 交給它，再加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">stay</code>。
      </p>
    </section>

    <!-- ============ 圖表的觸控 ============ -->
    <section id="touch" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">圖表：手機與平板</h2>
      <p class="text-sm text-content-secondary mb-4">
        所有圖表都能用手指操作，不用另外設定。圖佔滿手機的寬度時，往上下滑還是捲動頁面，不會卡在圖上。
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="g in gestures" :key="g.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ g.name }}</dt>
          <dd class="text-content-secondary">{{ g.desc }}</dd>
        </div>
      </dl>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">把圖表放進頁面時</h3>
      <ul class="list-disc pl-5 text-sm text-content-secondary space-y-1.5">
        <li>
          圖用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">auto-resize</code> 跟著容器變寬窄，手機上不用另外排版：
          放不下的名稱斜著寫或隔幾個寫一個，擠不下的數值留給提示框。
        </li>
        <li>
          名稱很長不用先在資料裡截短，給全名就好：放不下時圖表自己截短，滑過去看得到全名，提示框與資料表裡也是全名。
          前面都一樣的代號（<code class="bg-surface-tertiary px-1 py-0.5 rounded">SMT_LINE_02_REFLOW_1</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">…_2</code>）會留後面，看得出是哪一個。
          先截短過的，提示框就只剩截短的字。
        </li>
        <li>
          欄位多的表格、期數多的圖在自己的框裡左右捲，不會撐寬頁面：座標軸、列名、表格的第一欄固定在左邊，還有內容的那一側有淡淡的陰影。
          照時間排的圖一開始看最新的；鍵盤移動、跳到下一個訊號、程式改了選取時會自己捲過去，用滑鼠或手指點的不會動。
        </li>
        <li>
          放在 Grid 的格子裡，圖跟著格子變寬窄；放在 Flex 裡時，裝圖的那一格要有
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">flex-1</code> 或固定的寬度，不然縮小以後不會再變寬。
        </li>
        <li>
          沒有 <code class="bg-surface-tertiary px-1 py-0.5 rounded">auto-resize</code> 的圖是固定寬度，在手機上要放進
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptChartFrame</code> 或自己做的左右捲容器（<code class="bg-surface-tertiary px-1 py-0.5 rounded">overflow-x: auto</code>）。
          圖比容器寬時，手指左右滑是捲動容器，不會框選，十字線只在點一下時移動；放得下時照常。
        </li>
        <li>
          顯示「點了哪一筆」的文字放在圖的<strong>下方</strong>。放在上方的話，點一下多出一行，整張圖往下跑，手指就點到別筆了。
          圖表內建的結果文字（選取、範圍統計）也都在圖下方。
        </li>
        <li>
          只有滑過才看得到的資訊，手機上是「點一下」才看得到；需要一直看著的數字請直接寫在圖上（各圖的
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">show-values</code> 之類的設定）。
        </li>
        <li>
          提示框放在指到的地方旁邊，不會跑出畫面，也不會蓋住正在看的點；手指點的放在上方，不會被手擋住。圖放在會切掉內容的卡片（<code class="bg-surface-tertiary px-1 py-0.5 rounded">overflow-hidden</code>）
          或左右捲的容器裡，裡面放不下時提示框會跳到框外，不用為它留空間。
        </li>
        <li>
          用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">#tooltip</code> 插槽換成自己的提示框時，位置要自己給。<code class="bg-surface-tertiary px-1 py-0.5 rounded">HexbinChart</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">CirclePackChart</code>、
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">ParetoChart</code> 例外：插槽在提示框裡面，只換內容，位置照樣自動。
        </li>
      </ul>
      <p class="text-sm text-content-secondary mt-4">
        在組件庫裡新增圖表時照同樣的規則做：<code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/charts/</code> 會用手指的事件把每張圖點一次、滑一次，
        檢查提示框打得開也收得掉、頁面捲得動、點了以後圖不會移位；也會在 240、320、800px 寬的容器裡各畫一次，
        檢查圖不比容器寬、文字不出界也不相疊。
      </p>
      <p class="text-sm text-content-secondary mt-2">
        提示框用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">tooltipPlacement()</code> 給位置，再掛上 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useTooltipFit()</code> 的
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-tip</code>，就會照實際大小放。會開提示框的元素寫進
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">useTouchHover</code> 的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">marks</code>，移到空白處才收得起來；
        畫在它們上面的線與字加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">pointer-events="none"</code>，不然經過時提示框會閃。
      </p>
      <p class="text-sm text-content-secondary mt-2">
        圖或表格要左右捲時，框上寫 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-scroll-region</code> 與 <code class="bg-surface-tertiary px-1 py-0.5 rounded">chart-scroller</code>，看得出旁邊還有；
        圖自己有底色、會蓋住陰影的，改在框後面緊接一個有 <code class="bg-surface-tertiary px-1 py-0.5 rounded">data-scroll-edges</code> 的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">chart-edges</code>。
        裡面是表格就加 <code class="bg-surface-tertiary px-1 py-0.5 rounded">.pin</code>，第一欄會固定住。座標軸用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ChartAxisPin</code> 固定，
        要捲到哪裡交給 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useChartScroll</code>。圖面要用左右拖的，寫 <code class="bg-surface-tertiary px-1 py-0.5 rounded">touch-pan-y</code> 就好，
        圖比外面的框寬時會自動讓給框捲。捲動的框不要加
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">mask</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">transform</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">filter</code>：跳到框外的提示框會被切掉。
      </p>
    </section>

    <!-- ============ 圖表的鍵盤操作 ============ -->
    <section id="chart-keys" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">圖表：鍵盤</h2>
      <p class="text-sm text-content-secondary mb-4">
        看數字、縮放、框選、點選都可以只用鍵盤，每張圖的按法都一樣，不用另外設定。縮放與框選的按法，螢幕報讀停到圖上時會念出來：
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="r in chartKeys" :key="r.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ r.name }}</dt>
          <dd class="text-content-secondary">{{ r.desc }}</dd>
        </div>
      </dl>
      <p class="text-sm text-content-secondary mt-4">
        按著 Ctrl、⌘ 或 Alt 的一律留給瀏覽器：上一頁、列印、全選、放大網頁都照常。只有兩個例外，停在圖上的項目時才算：<code class="bg-surface-tertiary px-1 py-0.5 rounded">NetworkGraph</code> 的 Alt + 方向鍵搬動節點，<code class="bg-surface-tertiary px-1 py-0.5 rounded">GanttChart</code> 可以編輯時 Alt + ← → 調整開始時間。
      </p>
      <p class="text-sm text-content-secondary mt-2">
        在組件庫裡新增圖表時：按鍵處理最前面先放行 <code class="bg-surface-tertiary px-1 py-0.5 rounded">isShortcut(event)</code>；縮放用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">charts/utils/keyZoom.ts</code>，框選用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">charts/utils/keyBox.ts</code>，按鍵就會跟其他圖一樣；用到 Shift 的功能要寫在圖上或 <code class="bg-surface-tertiary px-1 py-0.5 rounded">aria-label</code> 裡，不然沒有人知道。把樣本加進 <code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/charts/samples.ts</code>，<code class="bg-surface-tertiary px-1 py-0.5 rounded">shortcuts.spec.ts</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">keyBox.spec.ts</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">escapeKey.spec.ts</code> 就會逐一檢查。
      </p>
    </section>

    <!-- ============ 圖表的定時更新 ============ -->
    <section id="live" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">圖表：資料定時更新</h2>
      <p class="text-sm text-content-secondary mb-4">
        看板每隔幾秒把資料換成新的就好，不用另外設定。抓回來的內容一樣時，畫面完全不動；有變動時，正在看的跟著更新，不會跳掉：
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="r in liveRules" :key="r.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ r.name }}</dt>
          <dd class="text-content-secondary">{{ r.desc }}</dd>
        </div>
      </dl>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">資料怎麼給</h3>
      <ul class="list-disc pl-5 text-sm text-content-secondary space-y-1.5">
        <li>
          每一筆要有自己的名稱或編號（各圖的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">key</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">id</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">label</code> 欄位）。圖靠它認出是不是同一筆；沒有名稱、或名稱重複時，
          是看數值與先後推測的，可能認錯。
        </li>
        <li>
          有些圖的選取記的是<strong>第幾筆</strong>：樣本往前推一筆，第 5 筆就變成第 4 筆。用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-model:selected</code>，圖會送出新的位置；
          只寫 <code class="bg-surface-tertiary px-1 py-0.5 rounded">:selected="4"</code> 時照你給的，一直是第 5 筆。這些圖在事件說明裡都寫了「換了位置時送出新的位置」。
        </li>
        <li>
          抓到新資料直接換掉，不用先清成空的再填回來。先清空的話，選取、展開還在，但開著的提示框會收起，分面圖單獨放大一格的 Y 軸也會回到全覽。
        </li>
        <li>
          放在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ChptChartFrame</code> 裡時，<code class="bg-surface-tertiary px-1 py-0.5 rounded">loading</code> 只在第一次載入時開，遮罩才不會每次更新都蓋住圖；偶爾一次抓不到也先不要設
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">error</code>，圖會被換成錯誤訊息，留著舊資料、用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">updated-at</code> 與 <code class="bg-surface-tertiary px-1 py-0.5 rounded">stale-after</code> 提醒資料舊了就好。
          <RouterLink class="text-accent underline" to="/docs/components/chart-frame#live">圖表外框的說明頁</RouterLink>有會自己更新的示範。
        </li>
      </ul>
      <ChptCodeBlock class="mt-4" language="html" :code="liveCode" />
      <p class="text-sm text-content-secondary mt-4">
        在組件庫裡新增圖表時：滑過的記名稱（<code class="bg-surface-tertiary px-1 py-0.5 rounded">useItemCursor</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">useHoverKey</code>），不要記第幾個；選取的名稱用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">usePresent</code> 只算資料裡真的有的；
        一定要記第幾筆的用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useFollowItem</code> 跟著走；開著的提示框用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useLiveTooltip</code> 換內容；項目的順序會變的圖加上 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useKeepFocus</code>。
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-for</code> 與 D3 的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">.data()</code> 都用名稱當 key，游標底下換了一項時瀏覽器才會通知；用游標位置算指到哪一項的，<code class="bg-surface-tertiary px-1 py-0.5 rounded">useTouchHover</code> 要給 <code class="bg-surface-tertiary px-1 py-0.5 rounded">data</code>。把樣本加進 <code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/charts/samples.ts</code>，<code class="bg-surface-tertiary px-1 py-0.5 rounded">live*.spec.ts</code> 就會模擬內容一樣、數值換了、順序換了、
        先清空、整批換掉與拖到一半更新，逐一檢查。
      </p>
    </section>

    <!-- ============ 圖表的大量資料 ============ -->
    <section id="big" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">圖表：資料很多時</h2>
      <p class="text-sm text-content-secondary mb-4">
        幾萬筆直接給就好，不用先抽樣，也不用另外設定。資料比畫面的像素多很多時，圖表只畫看得出差別的部分；統計、提示框、選取與事件都照全部的資料算：
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="r in bigRules" :key="r.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ r.name }}</dt>
          <dd class="text-content-secondary">{{ r.desc }}</dd>
        </div>
      </dl>

      <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">資料怎麼給</h3>
      <ul class="list-disc pl-5 text-sm text-content-secondary space-y-1.5">
        <li>
          上萬筆放在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">shallowRef</code>，不要放 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ref</code>：<code class="bg-surface-tertiary px-1 py-0.5 rounded">ref</code> 會把每一筆都包成響應式代理，圖表每讀一個值就多花一次工夫。二十萬個點的散佈圖換一次資料，放在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ref</code> 約 0.6 秒，放在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">shallowRef</code> 約 0.1 秒；幾百筆看不出差別。
        </li>
        <li>
          更新時換一個新的陣列，不要直接改其中一筆。<code class="bg-surface-tertiary px-1 py-0.5 rounded">shallowRef</code> 只看陣列有沒有換；放在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ref</code> 裡時，多數的圖改一筆也會跟著更新，但
          <code class="bg-surface-tertiary px-1 py-0.5 rounded">DualAxisComboChart</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">FacetedChart</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">GridFacetChart</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">GanttChart</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">StatusScatterMap</code> 只看有沒有多一筆、少一筆、換了陣列。
        </li>
        <li>
          點多到疊成一片時，換一種看法：哪裡最密用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">HexbinChart</code>，看分布用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">HistogramChart</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">EcdfChart</code>，比較各組用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">BoxPlotChart</code>。它們把很多筆整理成少少幾個圖形，比一點一點看清楚。
        </li>
      </ul>
      <ChptCodeBlock class="mt-4" language="typescript" :code="bigCode" />
      <p class="text-sm text-content-secondary mt-4">
        在組件庫裡新增圖表時：資料的欄位在一個 <code class="bg-surface-tertiary px-1 py-0.5 rounded">computed</code> 裡讀一次，後面都用那一份；最大、最小值用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">minOf</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">maxOf</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">extentOf</code>，不要寫 <code class="bg-surface-tertiary px-1 py-0.5 rounded">Math.max(...values)</code>（幾萬到十幾萬個值就會直接出錯，ESLint 會擋）。線用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">lineRows</code>、點用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">dotLayers</code> 挑要畫的，滑過用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">nearestPointIndex</code> 找；螢幕報讀的表格用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">ChartHiddenTable</code> 與 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useTableRows</code>，左右捲動的圖用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">useDrawnRange</code>。<code class="bg-surface-tertiary px-1 py-0.5 rounded">v-memo</code> 少寫一個相依，畫面會停在舊的樣子，<code class="bg-surface-tertiary px-1 py-0.5 rounded">memo.spec.ts</code> 會關掉每個 <code class="bg-surface-tertiary px-1 py-0.5 rounded">v-memo</code> 再比一次；<code class="bg-surface-tertiary px-1 py-0.5 rounded">inPlace.spec.ts</code> 檢查直接改資料、<code class="bg-surface-tertiary px-1 py-0.5 rounded">readCount.spec.ts</code> 檢查同一個值讀了幾次。
      </p>
    </section>

    <!-- ============ 圖表的數字 ============ -->
    <section id="numbers" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">圖表：數字怎麼寫</h2>
      <p class="text-sm text-content-secondary mb-4">
        沒有給格式時，所有圖表照同一套規則寫，多數情況不用另外設定：
      </p>
      <dl class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
        <div v-for="r in numberRules" :key="r.name" class="px-4 py-3 sm:flex sm:gap-4">
          <dt class="shrink-0 font-semibold text-content-primary sm:w-32">{{ r.name }}</dt>
          <dd class="text-content-secondary">{{ r.desc }}</dd>
        </div>
      </dl>
      <p class="text-sm text-content-secondary mt-4 mb-2">
        要固定小數位數、加單位或改成百分比時，給 <code class="bg-surface-tertiary px-1 py-0.5 rounded">value-format</code>（有些圖叫
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">time-format</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">metric-format</code>，見各圖的說明）。刻度、標籤、提示框、朗讀都會用它，
        左右的留白也會照新的文字調整：
      </p>
      <ChptCodeBlock language="html" :code="numberCode" />
      <p class="text-sm text-content-secondary mt-4">
        在組件庫裡新增圖表時，一個數值用 <code class="bg-surface-tertiary px-1 py-0.5 rounded">numberText()</code>，一組刻度用
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">ticksFormat()</code>，可能是件數的軸再加上 <code class="bg-surface-tertiary px-1 py-0.5 rounded">countTicks()</code>（都在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">charts/utils/numberText.ts</code>），不要直接用
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">toPrecision</code> 或 d3 的 <code class="bg-surface-tertiary px-1 py-0.5 rounded">~g</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">~r</code>、<code class="bg-surface-tertiary px-1 py-0.5 rounded">~s</code>：12,345 會變成 12,350 或
        1.234e+4，0.5 會變成 500m。旁邊要留多寬交給 <code class="bg-surface-tertiary px-1 py-0.5 rounded">axisRoom()</code>。
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">tests/charts/numberSizes.spec.ts</code> 會把每張圖的資料換成很小、很大、彼此很接近的數字各畫一次，
        檢查文字不出界、不相疊，刻度不重複。
      </p>
    </section>

    <!-- ============ 組件庫邊界 ============ -->
    <section id="boundary" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">組件庫邊界</h2>
      <p class="text-sm text-content-secondary mb-4">
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/components/library/</code>
        其他專案直接打包這裡的原始碼，不會修改它，所以內部<strong>不得出現任何 <code>@/</code> 別名</strong>：
        在使用端的專案裡 <code>@</code> 指向的是對方的 <code>src</code>，別名會整批解析失敗。
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">npm run check:boundary</code> 會擋下違規，CI 也會跑。
        （應用程式端 —— 文件站、views、tests —— 照樣用 <code>@/components/library</code> 匯入，不受影響。）
      </p>

      <ApiTable of="-" title="允許的相依" :rows="boundaryRows" />

      <p class="text-sm text-content-secondary mt-5 mb-2">
        需要應用邏輯的元件一律以 props / emit 注入，不要在組件庫裡 import 應用程式的模組：
      </p>
      <ChptCodeBlock language="vue" :code="injectCode" />
    </section>

    <!-- ============ 相容層 ============ -->
    <section id="legacy" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">只用 Chpt* 元件</h2>
      <p class="text-sm text-content-secondary mb-4">
        舊的非 Chpt 元件（CommonTable、FilterBar、Pagination…）與
        <code class="bg-surface-tertiary px-1 py-0.5 rounded">@/components/common</code> 入口已移除。
        它們原本只是轉發給 Chpt 元件的薄包裝；換成對應的 Chpt 元件即可。
      </p>
      <ChptAlert type="info">
        收斂前這些舊元件合計 1830 行的重複邏輯，修一個 bug 要記得修兩邊；收斂成薄包裝之後再整批移除。
      </ChptAlert>
      <p class="text-sm text-content-secondary mt-4">
        對照表見
        <a
          href="https://github.com/ShiuOuYang/component_library#舊元件遷移對照表"
          target="_blank"
          rel="noopener noreferrer"
          class="text-accent hover:text-accent underline"
        >README 的舊元件遷移對照表</a>。
      </p>
    </section>

    <!-- ============ 常見錯誤 ============ -->
    <section id="pitfalls" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">這個倉庫實際踩過的坑</h2>
      <p class="text-sm text-content-secondary mb-4">
        以下每一項都曾經真的存在於程式碼中。
      </p>
      <ApiTable of="-" title="" :rows="pitfallRows" />
    </section>
  </div>
</template>

<script setup>
/* eslint-disable no-useless-escape -- 範例字串裡的結束標籤必須跳脫，否則 SFC 解析器會把 script 區塊提前收尾 */
import { RouterLink } from 'vue-router'
import { ChptAlert, ChptCodeBlock } from '@/components/library'
import ApiTable from '../components/_ApiTable.vue'

const tokenGood = `.panel {
  color: rgb(var(--t-content-primary));
  background: rgb(var(--t-surface-secondary));
  border: 1px solid rgb(var(--t-stroke-default));
}`

const tokenBad = `.panel {
  color: #171717;
  background: #fafafa;
  border: 1px solid #d4d4d4;
}`

const darkGood = `<!-- ✅ 淺色深色都正確 -->
<span class="text-accent">連結</span>
<div class="border border-stroke-default bg-surface-secondary text-content-primary">卡片</div>

<!-- ❌ 深色模式下還是白底；bg-blue-500 改品牌色時也不會跟著變 -->
<div class="border border-gray-200 bg-white text-gray-700">卡片</div>
<button type="button" class="bg-blue-500 text-white">送出</button>`

const darkShade = `<span class="text-secondary-600 dark:text-secondary-200">次要</span>`

const focusCode = `<!-- ❌ 焦點完全看不見 -->
<button type="button" class="focus:outline-none">送出</button>

<!-- ✅ 有替代的焦點樣式 -->
<button type="button" class="focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus focus-visible:ring-offset-2 focus-visible:ring-offset-surface-primary">
  送出
</button>`

const focusCoverCode = `<!-- 會捲的框：焦點框由後面那一塊畫，外層要有定位 -->
<div class="relative">
  <div v-scroll-region="'工單列表'" class="overflow-auto focus:outline-none">…</div>
  <span class="focus-cover" aria-hidden="true"></span>
</div>`

const uncoverCode = `<!-- 固定的頁首：管它自己 -->
<header v-uncover-focus class="sticky top-0">…</header>

<!-- 會捲的那一層：管裡面固定的表頭、首欄 -->
<div v-uncover-focus class="max-h-96 overflow-auto">
  <table>
    <thead class="sticky top-0">…</thead>
  </table>
</div>`

const keyboardCode = `<!-- ❌ 鍵盤使用者無法排序 -->
<th @click="sort(col)">{{ col.title }}</th>

<!-- ✅ 可聚焦、可用 Enter / Space、狀態以 aria-sort 表達 -->
<th
  scope="col"
  :aria-sort="ariaSortFor(col)"
  :tabindex="col.sortable ? 0 : undefined"
  @click="sort(col)"
  @keydown.enter.prevent="sort(col)"
  @keydown.space.prevent="sort(col)"
>
  {{ col.title }}
</th>`

const shortcutCode = `import { isShortcut } from '@/components/library'

function onKeydown(event: KeyboardEvent) {
  if (isShortcut(event)) return // Ctrl、⌘、Alt 加別的鍵：上一頁、列印、全選、放大網頁
  if (event.key === 'ArrowRight') next()
  if (event.key === 'a') acknowledge()
}`

const overlayCode = `import { useTemplateRef } from 'vue'
import { useOverlay } from '@/components/library'

const panelRef = useTemplateRef('panel')

// 放在 handleClose 等相依的 const 宣告之後
useOverlay(() => props.modelValue, panelRef, {
  onEscape: () => handleClose(),
  closeOnEscape: () => props.closable,
})`

const escapeCode = `function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !menuOpen.value) return // 沒東西可收：放行
  event.preventDefault()                                // 用掉了：外面的對話框這次不關
  menuOpen.value = false
}`

const floatingCode = `<div class="relative">
  <button type="button" @click="open = !open">更多</button>
  <ul v-if="open" v-stay-in-view class="absolute right-0 top-full z-dropdown mt-1 …">…</ul>
</div>

<!-- const place = useOverlayTarget() -->
<Teleport :to="place">
  <div v-if="editing" v-top-layer class="fixed inset-0 z-modal">…</div>
</Teleport>`

const keepFocusCode = `<script setup>
import { useKeepFocus, vDisabled } from '@/components/library'

useKeepFocus() // 刪掉一列：焦點到下一列的「刪除」
</` + `script>

<button type="button" v-disabled="saving" @click="save">儲存</button>`

const typingCode = `<!-- ❌ 選字按 Enter 就送出；頁面一更新，打到一半的字就不見 -->
<input :value="note" @change="save" @keyup.enter="submit" />

<!-- ✅ -->
<input
  v-value.lazy="note"
  @change="save"
  @keydown.enter="!isImeKey($event) && submit()"
/>`

const injectCode = `<script setup>
import { useAuth } from '@/composables/useAuth'
const { logout } = useAuth()
<\/script>

<template>
  <!-- 登出流程由使用端注入，元件只負責確認 → loading → 回報 -->
  <ChptHeaderLogoutButton :on-logout="logout" @error="toast.error('登出失敗')" />
</template>`

const darkTokenRows = [
  { name: '會自動翻轉', type: '沒有數字的 class（bg-surface-primary、text-accent）/ --t-* / --color-text-* / --color-bg-* / --color-border-* / --viz-axis-*', desc: '直接用，不需要寫 dark:' },
  { name: '不會翻轉', type: '有數字的 class（bg-primary-600）/ --color-primary-* / --color-neutral-* / 語意色階 / --viz-cat-*', desc: '刻意要固定的顏色才用；元件裡用 gray-500、blue-500 這種色名，check:theme 會擋下' },
]

const dragRules = [
  { name: '直接滑', desc: '捲動頁面，或捲動元件自己的捲動區。看板、行事曆、整列都能拖的清單佔滿手機畫面時，一樣滑得過去。' },
  { name: '按住一下再拖', desc: '拿起卡片、行事曆的事件、清單的列，或在試算表、行事曆上選一段範圍。拖到邊緣會自己捲。' },
  { name: '拖把手', desc: '分隔線、欄寬、調整大小、清單左側的六個點、視窗的標題列：手指放上去就能拖，不用按住。' },
  { name: '長按', desc: '打開 ChptContextMenu 的選單。長按輸入框照樣是選字、貼上。' },
  { name: '兩指', desc: '縮放圖片、組織圖、Gerber 與 PCB 檢視器；圖片與檢視器也可以點兩下，放大點到的地方。放大或移動過之後，往哪個方向滑都是移動圖；恢復成整張之後，上下滑又是捲動頁面。' },
  { name: '拖到一半中斷', desc: '來電、跳出通知、切到別的 App：放回原位，不會停在半路。' },
]

const dragCode = `<div :style="{ width: width + 'px' }" class="relative">
  <span
    class="absolute inset-y-0 right-0 w-2 cursor-col-resize touch-none"
    @pointerdown="start"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="cancel"
  ></span>
</div>

<script setup lang="ts">
const width = ref(240)
let drag: { id: number; x: number; from: number } | null = null

function start(e: PointerEvent) {
  if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return
  drag = { id: e.pointerId, x: e.clientX, from: width.value }
  // 手指、滑鼠移到把手外面也收得到
  ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
}
function move(e: PointerEvent) {
  if (e.pointerId === drag?.id) width.value = drag.from + e.clientX - drag.x
}
function end(e: PointerEvent) {
  if (e.pointerId === drag?.id) drag = null
}
function cancel(e: PointerEvent) {
  if (e.pointerId !== drag?.id) return
  width.value = drag.from
  drag = null
}
<\/script>`

const noMouseRules = [
  { name: '小按鈕', desc: '清除、移除、翻頁、排序這些小圖示，用手指時能按的範圍往外多一圈，至少 24px；畫面上看起來一樣大。' },
  { name: '滑過才出現的', desc: '複製、固定欄位、標示為已讀這些平常藏起來的按鈕，沒有滑鼠時一直看得到，用鍵盤移到時也會出現。' },
  { name: '滑過的顏色', desc: '只有用滑鼠時才變色。手指點完就恢復原本的樣子，不會看起來還按著。' },
  { name: '浮出的面板', desc: '下拉選單、階層選單、確認泡泡、時間選擇靠近畫面邊緣時會推回來，不會有一半在外面。' },
  { name: '點選之後', desc: '表格、魚骨圖、原因代碼選了一項，上方多出工具列或已選筆數時，手指底下的內容留在原位，接著點下一項不會點錯。' },
  { name: '窄畫面的表格', desc: '固定欄留給其他欄位不到 100px 時暫時放開，中間的欄位才捲得到；變寬後自動恢復。' },
]

const phoneRules = [
  { name: '鍵盤蓋住畫面', desc: '對話框、抽屜、選單、提示都讓到鍵盤上面，「確定」看得到也按得到，正在打的那一格留在看得到的地方。橫拿手機只剩一小條時，標題與按鈕跟內容一起捲。' },
  { name: '編號', desc: '掃描框、搜尋框、料號與序號：打什麼就是什麼，不會把第一個字母改成大寫，也不會換成字典裡的字。' },
  { name: 'Enter', desc: '按 Enter 會查詢、新增的輸入框，鍵盤上就是 Enter，不會變成「下一個」。' },
  { name: '數字', desc: '數量跳出數字鍵盤，會有負數的打得出負號。中文鍵盤打的全形數字、「12。5」照收。' },
  { name: '頁面不放大', desc: '在 iPhone 上點進輸入框，整頁不會放大、左右晃。' },
  { name: '連點兩下', desc: '第二下不會按到剛換上來的東西：刪除之後往上補的下一筆、「上鎖」換成的「解鎖」、跳出來的「確定」。一直按同一顆（＋、－）照常。' },
]

const valueRules = [
  { name: '不寫', desc: '元件自己記著目前的值，按了照常會動。只想知道改了什麼，接 @change 或 @update:model-value 就好。紀錄、清單這類資料（Props 說明寫必填的）還是要寫，元件改的是你的資料。' },
  { name: 'v-model', desc: '照你的值顯示。重新載入、換了一筆，元件跟著換。' },
  { name: '先問過再改', desc: '拆成 :model-value 和 @update:model-value。你把值改掉之前，畫面停在原本的；按了取消、存檔失敗時什麼都不用做，再按一次會再問一次。' },
]
const refreshRules = [
  { name: '停在哪一項', desc: '用方向鍵停著的還是同一項。那一項不見了，按 Enter 不會選到別的，方向鍵從它的位置接著走。' },
  { name: '打到一半', desc: '表格就地編輯、一列一列的表單，輸入框跟著原本那一筆走，打到一半的字留著。那一筆不見了，表格不會把打到一半的送出去。' },
  { name: '展開、收起', desc: '按過的維持原樣，新出現的照預設。' },
  { name: '捲到哪裡', desc: '往下捲在看時，上面多了幾筆，看到的還是同樣那幾筆（Safari 26 以前只有虛擬捲動的，和只畫一部分的長清單）。捲在最上面時照常看到新的。' },
  { name: '拖到一半', desc: '放下時照現在的資料算，別人剛加的、剛改的都在。拿著的那一個不見了就取消，並唸出來。' },
  { name: '等著確認', desc: '掃到之後要填數量、按確認的那一筆，用的是現在的單價、額度，不是掃到那一刻的。' },
]
const longRules = [
  { name: '列高', desc: '不用指定，每一列也可以不一樣高：畫出來的量一次，還沒捲到的先用平均。' },
  { name: '卡片', desc: '一排好幾張的也可以，一排放得下幾張照寬度算。' },
  { name: '鍵盤', desc: '停著的那一個捲遠了也還在，按方向鍵從那裡接著走。Home、End、打字都到得了還沒畫出來的。' },
  { name: '勾選', desc: '全選、勾父節點、搜尋，照全部的資料算，不是只有畫出來的。' },
  { name: '自己畫的內容', desc: '用插槽放的輸入框、展開的明細，捲走再回來還在，打到一半的字不會不見。' },
  { name: '上面多了幾筆', desc: '往下捲在看時，看到的還是同樣那幾筆。' },
  { name: '變寬、變窄', desc: '平板轉方向、收起側欄，換行不一樣了，正在看的還在原位。' },
  { name: '瀏覽器的搜尋', desc: '按 Ctrl + F、Ctrl + A 時先把每一列都畫出來，找得到、選得到；回來操作清單之後再收起來。自己有搜尋的（ChptSelect、ChptCommandPalette、ChptExcelEditor）不用。' },
  { name: '列印', desc: '每一列都印得到，印完再收起來。' },
]
const longCode = `<ChptConfigProvider :render-all="isE2E">
  <RouterView />
</ChptConfigProvider>`
const refreshCode = `<!-- 不要：<li v-for="(row, i) in rows" :key="i"> -->
<li v-for="row in rows" :key="row.id">
  <input v-value="row.note" @change="save(row, $event)" />
  <ChptButton @click="remove(row)">刪除</ChptButton>
</li>`
const valueCode = `<!-- 不寫 v-model：只想知道改了什麼 -->
<ChptSwitch label="夜班" @change="(on) => log('夜班', on)" />

<!-- 先問過再改 -->
<ChptSwitch :model-value="line.running" label="產線運轉" @update:model-value="toggle" />

<script setup>
const { confirm } = useConfirm()

async function toggle(running) {
  const ok = await confirm({ title: running ? '啟動產線？' : '停止產線？' })
  if (!ok) return // 取消：開關停在原本的位置

  await api.setRunning(line.id, running) // 失敗會丟出錯誤，開關也停在原本的位置
  line.running = running
}
<\/script>`

const phoneCode = `<ChptInput v-model="partNo" code label="料號" @keydown.enter="search" />
<ChptInputNumber v-model="temperature" signed unit="℃" label="溫度" />

<!-- 自己寫的 -->
<input v-model="partNo" v-live v-bind="AS_TYPED" enterkeyhint="search" class="text-sm …" @keydown.enter="…" />

<div v-if="open" v-above-keyboard class="fixed inset-0 flex items-center justify-center p-4">
  <div class="fixed inset-0 bg-black/50" @click="open = false" />
  <form role="dialog" aria-modal="true" class="relative max-h-full overflow-y-auto …">…</form>
</div>`

const noMouseCode = `<li class="group flex items-center">
  <span class="flex-1">批號 A2041</span>
  <!-- 滑過才出現；沒有滑鼠時一直看得到。圖示 16px，手指按得到 32px -->
  <button
    type="button"
    aria-label="移除 A2041"
    class="touch-target-sm size-4 opacity-0 group-hover:opacity-100
           focus-visible:opacity-100 no-hover:opacity-100"
  >×</button>
</li>

<!-- 藏起來的 checkbox：外層要有定位 -->
<label class="relative cursor-pointer">
  <input v-model="night" type="checkbox" class="peer sr-only" />
  <span class="rounded-full border px-3 py-1 peer-checked:bg-accent-subtle">夜班</span>
</label>`

const gestures = [
  { name: '點一下', desc: '顯示那一筆的提示框；點圖上的空白處或圖外面收起。可以選取的圖同時選取它。' },
  { name: '上下滑', desc: '捲動頁面，不會框選，也不會留下提示框。' },
  { name: '左右拖', desc: '可以框選、選一段的圖：拖出範圍；拖回起點放開等於沒選。圖比畫面寬、旁邊還有內容時是左右捲，不是框選。' },
  { name: '按住左右移動', desc: '不能框選的圖：十字線與提示框跟著手指走，不用逐點去點。' },
  { name: '兩指', desc: 'GanttChart 與 StatusScatterMap 縮放圖表；其他的圖是放大整個頁面。' },
  { name: '拖把手', desc: '門檻線、切割線、指針、範圍邊緣：觸控螢幕上能按的範圍會加寬，不用對準那條線。' },
]

const chartKeys = [
  { name: 'Tab', desc: '停到圖上，不用逐點按。圖例、工具列的按鈕、可以拖的線另外停。' },
  { name: '方向鍵', desc: '逐點、逐項查看，另一個方向換系列、換列。放大時走到邊緣再往外，看的範圍跟著移。' },
  { name: 'Home End', desc: '第一個、最後一個；放大時也是全部資料的。' },
  { name: '＋ －', desc: '以目前這一點為中心放大、縮小。HexbinChart 是調整格子大小，DendrogramChart 是調整群數。' },
  { name: '0', desc: '看全部，等於按「重設縮放」。' },
  { name: 'Shift + 方向鍵', desc: '框選、選一段：往按的方向撐大，按反方向縮回來。' },
  { name: 'Enter 空白鍵', desc: '等同點擊；正在框選時是確定。' },
  { name: 'Esc', desc: '一次收一層：提示框、選取、縮放。都沒有時交給外面：關閉對話框、結束放大檢視。' },
  { name: 'n p', desc: '有標出異常點、事件的圖：下一個、上一個。' },
]

const liveRules = [
  { name: '開著的提示框', desc: '換成新的數字。滑鼠停著時，寫的是游標底下現在的那一項；用鍵盤、手指打開的，順序變了還是同一項，那一項不在了才收起。' },
  { name: '選取、比較', desc: '跟著同一項。那一項不在了就不算選取，其他的不會一直是淡的；用名稱選取的，之後又出現時會恢復。' },
  { name: '展開、下鑽', desc: '展開與收合過的維持原樣。放大到的那一層不在了，退到還在的上一層。' },
  { name: '縮放', desc: '看的範圍不變。新資料完全不在那一段時，移到最近的一端或回到全覽，不會是一張空的圖；EventDropChart 例外，那段時間沒有事件也照樣顯示。ControlChart 放大看著最新的一段時，新的一筆進來會跟著往前。' },
  { name: '左右捲動', desc: '期別、樣本多到要左右捲的圖：停在最右邊時跟著看最新的，往回看的時候，正在看的那一段留在原處。' },
  { name: '鍵盤焦點', desc: '還在同一個項目上，不用重新按 Tab 走回來。' },
  { name: '拖到一半', desc: '拖的還是同一個，放開時改到的不會是別的。' },
]

const liveCode = `<!-- 樣本往前推時，range 與 selected 會收到新的位置 -->
<ControlChart :data="samples" label-field="lot" zoomable selectable v-model:range="range" v-model:selected="selected" />

<!-- 用名稱選取的：排名變了還是同一項 -->
<HorizontalBarChart :data="defects" label-field="reason" value-field="count" selectable="multiple" v-model:selected-keys="picked" />`

const bigRules = [
  { name: '折線、面積', desc: '超過 2,000 個點時，每一格像素寬只畫頭、尾、最高、最低。單獨一個尖峰、缺值的斷點都看得到。' },
  { name: '圓點', desc: '超過 1,500 個時同色的合成一條路徑，不再一點一個元素，外圈的邊也不畫；散佈類的圖會把點縮小，看得出哪裡密、哪裡疏。不同顏色的混著疊，後面的分類不會整片蓋住前面的。滑過、點選找的是離游標最近的那一點，跟點少的時候一樣。' },
  { name: '左右捲動的圖', desc: 'EwmaCusumChart 與 MultiVariChart 只畫看得到的那一段，捲到哪裡畫到哪裡。從 ChptChartFrame 匯出的圖片還是完整的一張。' },
  { name: '螢幕報讀的表格', desc: '最多列 500 筆，表格的標題會寫明總共幾筆。幾萬列的表格眼睛看不到，卻是以前最慢的地方。' },
]

const bigCode = `import { shallowRef } from 'vue'

// ✅ 只看陣列有沒有換，不包每一筆
const points = shallowRef<Point[]>([])

async function load() {
  points.value = await fetchPoints()
}

// ❌ shallowRef 裡直接改一筆，畫面不會更新
points.value[3].y = 5

// ✅ 換一個新的陣列
points.value = points.value.map((p) => (p.id === id ? { ...p, y: 5 } : p))`

const numberRules = [
  { name: '整數部分', desc: '一位都不少，加千分位：1,234,567 件就寫 1,234,567，不會變成 1,234,570 或 1.23e+6' },
  { name: '小數', desc: '留 4～6 位有效數字，去掉尾巴的 0；算出來的平均、差值剛好一半時進位（1.45 → 1.5）' },
  { name: '數值很接近', desc: '全部落在 10,000.1～10,000.4 這種很窄的範圍時，自動多留幾位小數，看得出差別' },
  { name: '刻度', desc: '小數位剛好分得出每一個刻度，不會有兩個寫起來一樣。長條、堆疊、趨勢圖的資料都是整數（件數、次數）時只標整數，不會出現 0.5 件' },
  { name: '大數縮寫', desc: '位置小的軸寫 1.5k、2M、3B；縮寫後分不出來就寫完整。小於 1 的照寫 0.5' },
  { name: '留白', desc: '座標軸旁邊照最長的刻度留，數字長不會被切掉；給了 margin 的那幾邊照給的。DualAxisComboChart 與 FacetedChart 要上下對齊，左右是固定的，數字很長時用 y-left-axis-format 縮短' },
]

const numberCode = `<ControlChart :data="thickness" :value-format="(v) => v.toFixed(2) + ' µm'" />
<BoxPlotChart :data="rates" :value-format="(v) => (v * 100).toFixed(1) + '%'" />`

const boundaryRows = [
  { name: '✅ npm 套件', type: 'vue / d3；xlsx、@tiptap/vue-3 …', desc: '可以。vue、d3 以外的，用到它的元件要放在自己的入口（date-picker.ts、camera.ts…），npm run check:entries 會檢查' },
  { name: '✅ library 內部', type: "相對路徑（'../shared/config'）", desc: '只能用相對路徑' },
  { name: '❌ library 內部用別名', type: '@/components/library/…', desc: '不可以；改用相對路徑（check:boundary 會提示）' },
  { name: '❌ 設計令牌', type: '@/design', desc: "不可以；用 Tailwind token class、CSS 變數（rgb(var(--t-*))），圖表用 charts/chartTheme 的 chartPalette / chartTheme" },
  { name: '❌ 應用程式模組', type: '@/composables / @/stores / @/api / @/router / @/views', desc: '不可以；改由 props 或 emit 注入' },
]

const pitfallRows = [
  { name: 'darkMode 沒設定', desc: "tailwind.config.js 少了 darkMode: 'class' 會落回 media，切換鈕按了完全沒反應" },
  { name: '設計令牌有兩份', desc: '根目錄 style/ 是 src/design 的過期副本，tokens.js 還是舊的品牌綠，而 README 卻連向它' },
  { name: 'lockfile 混用 registry', desc: 'package-lock.json 有 219 筆鎖在鏡像站，沒有該鏡像存取權的環境安裝直接卡死' },
  { name: 'Transition 沒有 appear', desc: '內層 Transition 的子元素沒有自己的 toggle 時，初次渲染不會動畫 —— scale-in / slide-in 從未播放過' },
  { name: 'computed 產生隨機 id', desc: 'computed(() => Math.random()) 值雖穩定，但 SSR 時伺服器與用戶端不一致；用 useId()' },
  { name: '宣告了卻不 emit 的事件', desc: 'ChptProgress 宣告 update:modelValue 卻從未 emit，等於對外承諾一個不存在的雙向綁定' },
  { name: '裸表達式做依賴收集', desc: 'watchEffect 裡寫 foo.value; 靜態分析無法分辨是否為筆誤；集中成一個陣列' },
  { name: '把 Node 套件 import 進瀏覽器', desc: "useWebSocket.js 曾 import { on } from 'ws'" },
]
</script>
