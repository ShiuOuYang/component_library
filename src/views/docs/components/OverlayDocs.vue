<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">🗔</span>
        <h1 class="text-4xl font-bold text-content-primary">浮層元件</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptModal（模態框：dialog / window 雙模式）、ChptDrawer（側滑抽屜）、
        ChptPopconfirm（彈出確認）、ChptModalDock（視窗口袋列）。每個元件都附「Props / Events / Slots」與注意事項。
      </p>
    </div>

    <!-- ============ ChptModal ============ -->
    <section id="chpt-modal" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <div class="flex items-center justify-between mb-4">
        <h2 class="text-2xl font-bold text-content-primary">ChptModal 模態框</h2>
        <div class="flex gap-2">
          <ChptButton size="sm" @click="modalOpen = true">開啟 Dialog</ChptButton>
          <ChptButton size="sm" @click="windowA = true">開啟 Window A</ChptButton>
        </div>
      </div>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>需要使用者中斷當前流程並專注處理的對話（Dialog）或可並行作業的多視窗工作面板（Window）。
        統一整合拖曳、縮放、最大化／最小化到口袋等功能，用滑鼠、手指都可以。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptModal, ChptModalDock } from '@/components/library'</code>
      </p>

      <!-- 模式說明 -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6 text-sm">
        <div class="bg-accent-subtle rounded-lg p-4 border border-accent-subtle-border">
          <p class="font-semibold text-accent-on-subtle mb-2">mode="dialog"</p>
          <p class="text-content-secondary text-xs">簡潔置中的確認／編輯框。可調 size、遮罩點擊關閉，適合表單、確認、訊息對話框。</p>
        </div>
        <div class="bg-info-subtle rounded-lg p-4 border border-info-subtle-border">
          <p class="font-semibold text-info-on-subtle mb-2">mode="window"</p>
          <p class="text-content-secondary text-xs">可拖曳／縮放／最大化／最小化到口袋的獨立視窗，多開時自動管理 z-index 置頂；需搭配 ChptModalDock 顯示最小化的視窗。鍵盤：Tab 到標題列的移動圖示、右下角的縮放把手，用方向鍵移動、縮放（加 Shift 一次多一點）。</p>
        </div>
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="modalSample" />
      </div>

      <ApiTable of="ChptModal" title="Props（通用＋dialog）" :rows="modalCommonProps" />
      <ApiTable of="ChptModal" title="Props（window 模式專屬）" :rows="modalWindowProps" />
      <ApiTable of="ChptModal" title="Events" :rows="modalEvents" />
      <ApiTable of="ChptModal" title="Slots" :rows="modalSlots" />
      <ApiTable of="ChptModal" title="方法（ref）" :rows="modalMethods" />

      <div class="mt-6 flex gap-2 flex-wrap">
        <ChptButton size="sm" is-outline color="secondary" @click="modalOpen = true">開啟編輯對話框（表單示範）</ChptButton>
        <ChptButton size="sm" color="success" @click="windowB = true">開啟視窗 B</ChptButton>
        <ChptButton size="sm" color="warning" is-outline @click="restoreAll">還原全部視窗</ChptButton>
      </div>
      <p class="text-sm text-content-secondary mt-3">
        提示：Window 可拖曳、縮放；點右上角「─」會最小化到 <a href="#chpt-modaldock" class="text-accent hover:underline">下方口袋列</a>。
      </p>

      <!-- Dialog Modal -->
      <ChptModal v-model="modalOpen" title="編輯資料" size="md" mode="dialog">
        <div class="space-y-4">
          <ChptInput v-model="editName" label="名稱" placeholder="請輸入名稱" full-width />
          <ChptTextarea v-model="editDesc" label="說明" placeholder="請輸入說明" rows="3" full-width />
          <div class="flex flex-wrap gap-4">
            <ChptSelect v-model="editLine" label="線別" :options="editLines" clearable />
            <ChptDatePicker v-model="editDate" label="上線日" />
          </div>
          <p class="text-xs text-content-secondary">打開線別或日期後按 Esc：先收起選單，再按一次才關閉對話框。</p>
        </div>
        <template #footer>
          <div class="flex justify-end gap-2">
            <ChptButton size="sm" is-outline @click="modalOpen = false">取消</ChptButton>
            <ChptButton size="sm" color="primary" @click="modalOpen = false">儲存</ChptButton>
          </div>
        </template>
      </ChptModal>

      <!-- Window Modal A -->
      <ChptModal
        v-model="windowA"
        mode="window"
        title="工作面板 A"
        id="doc-window-a"
        :width="520"
        :height="360"
        :minimizable="true"
        :maximizable="true"
        :draggable="true"
        :resizable="true"
      >
        <div class="space-y-3">
          <p class="text-sm text-content-secondary">這是一個可拖曳、可縮放的工作視窗。點擊右上角「─」可縮小到右下角的口袋列。</p>
          <ChptProgress :model-value="45" status="primary" />
          <ChptTag label="window 模式" color="primary" />
        </div>
      </ChptModal>

      <!-- Window Modal B -->
      <ChptModal
        v-model="windowB"
        mode="window"
        title="工作面板 B"
        id="doc-window-b"
        :width="460"
        :height="320"
        header-bg-color="from-success-subtle to-surface-secondary"
      >
        <div class="space-y-3">
          <p class="text-sm text-content-secondary">兩個 window 同時開啟時，點擊任一視窗即自動置頂（z-index 自動管理）。</p>
          <ChptProgress :model-value="80" status="success" />
        </div>
      </ChptModal>

      <p class="text-sm text-content-secondary mt-6">
        <strong>注意：</strong>window 模式需要唯一 <code>id</code>（供 z-index 與最小化管理）；最小化需在頁面安裝
        <code><ChptModalDock /></code> 才會顯示口袋列。
      </p>
      <p class="text-sm text-content-secondary mt-3">
        <strong>焦點：</strong>開啟時聚焦內容（或頁尾）裡第一個可操作的元素，不是標題列的關閉鈕；要指定別的元素就在它上面加 <code>autofocus</code>。
        dialog 與有遮罩的 window 會把 Tab 困在視窗內；遮罩為 0 的 window 是非模態，焦點移進去但可以 Tab 出來。關閉後焦點回到觸發鈕。
      </p>
      <p class="text-sm text-content-secondary mt-3">
        <strong>手機的螢幕鍵盤：</strong>打字時對話框縮到鍵盤上面，頁尾的按鈕看得到也按得到；window 會暫時移上去，鍵盤收起來就回到原位。標題與頁尾固定，只有內容捲動，橫拿手機只剩一小條時才一起捲。
        焦點在輸入框時手機會跳出鍵盤，不想一打開就跳出來的，在別的按鈕上加 <code>data-autofocus</code>。
      </p>
      <p class="text-sm text-content-secondary mt-3">
        <strong>Escape 一次只關一層：</strong>巢狀開啟時只關最上層；對話框裡展開的選單、日期面板、編輯中的格子、拖到一半的卡片、圖表的選取會先用掉這次按鍵，
        沒有東西可收了才關對話框，填到一半的內容不會因為收選單而不見。注音、倉頡選字中的 Escape 只取消選字。
        自己寫的控制項放進對話框時，用掉 Escape 就呼叫 <code>event.preventDefault()</code>，沒東西可收就不要攔（寫法見「最佳實踐」的浮層一節）。
      </p>
    </section>

    <!-- ============ ChptDrawer ============ -->
    <section id="chpt-drawer" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <div class="flex items-center justify-between mb-4">
          <h2 class="text-2xl font-bold text-content-primary">ChptDrawer 側滑抽屜</h2>
          <div class="flex gap-2">
            <ChptButton size="sm" is-outline @click="openDrawer('left')">左側</ChptButton>
            <ChptButton size="sm" @click="openDrawer('right')">右側</ChptButton>
          </div>
        </div>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>從畫面四邊滑出、不需打斷主內容的操作面板／詳細表單；可設定方向、寬高、遮罩關閉。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDrawer } from '@/components/library'</code>
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>注意：</strong>抽屜是對話框（role=dialog、aria-modal）：焦點困在面板內、Escape 關閉（裡面展開的選單先收，與 ChptModal 相同）、關閉後焦點回到觸發鈕。
          開啟時聚焦內容裡第一個可操作的元素；要指定別的元素就在它上面加 <code>autofocus</code>。<code>size</code> 超過視窗時以視窗為上限。
        </p>

        <div class="mt-2">
          <ChptCodeBlock :code="drawerSample" />
        </div>

        <ApiTable of="ChptDrawer" title="Props" :rows="drawerProps" />
        <ApiTable of="ChptDrawer" title="Events" :rows="drawerEvents" />
        <ApiTable of="ChptDrawer" title="Slots" :rows="drawerSlots" />
        <ApiTable of="ChptDrawer" title="方法（ref）" :rows="drawerMethods" />

        <ChptDrawer v-model="drawerOpen" title="詳細資訊" :placement="drawerPlacement" :size="380">
          <div class="space-y-4">
            <ChptInput v-model="drawerName" label="名稱" placeholder="請輸入" full-width />
            <ChptProgress :model-value="62" status="primary" />
            <p class="text-sm text-content-secondary">這是一個 {{ drawerPlacement === 'left' ? '左' : '右' }}側滑出的抽屜面板，常用於展示表單或詳細資料。</p>
          </div>
          <template #footer>
            <div class="flex justify-end gap-2">
              <ChptButton size="sm" is-outline @click="drawerOpen = false">取消</ChptButton>
              <ChptButton size="sm" color="primary" @click="drawerOpen = false">確認</ChptButton>
            </div>
          </template>
        </ChptDrawer>

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong><code>placement</code> 支援 left / right / top / bottom；水平方向以 <code>size</code>
          控寬度，垂直方向控高度。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptPopconfirm ============ -->
    <section id="chpt-popconfirm" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPopconfirm 彈出確認</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>對高風險操作（刪除、發布、送出）在觸發元素旁彈出輕量確認，不需整頁跳轉或開 Modal。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPopconfirm } from '@/components/library'</code>
        </p>

        <div class="flex items-center gap-4 flex-wrap">
          <ChptPopconfirm
            message="確定要刪除這筆資料嗎？此操作無法復原。"
            @confirm="onConfirmDelete"
          >
            <ChptButton size="sm" color="danger">刪除</ChptButton>
          </ChptPopconfirm>
          <ChptPopconfirm
            message="確定要發布此內容嗎？"
            color="success"
            confirm-text="發布"
            @confirm="onPublish"
          >
            <ChptButton size="sm" color="success">發布</ChptButton>
          </ChptPopconfirm>
          <ChptPopconfirm
            message="要不要順便儲存草稿？"
            color="warning"
            confirm-text="儲存"
            cancel-text="不要"
            @cancel="onCancel"
          >
            <ChptButton size="sm" is-outline color="warning">存草稿</ChptButton>
          </ChptPopconfirm>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="popconfirmSample" />
        </div>

        <ApiTable of="ChptPopconfirm" title="Props" :rows="popconfirmProps" />
        <ApiTable of="ChptPopconfirm" title="Events" :rows="popconfirmEvents" />
        <ApiTable of="ChptPopconfirm" title="Slots" :rows="popconfirmSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>預設以 <code>color</code>（danger）上色確認按鈕；訊息可用 <code>#message</code> 插槽放自訂內容。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptDropdown ============ -->
    <section id="chpt-dropdown" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDropdown 動作選單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>把一組「動作」收進一顆按鈕 —— 表格列的「更多」、工具列的「匯出 ▾」。
          要選一個值請用 ChptSelect；要篩選請用 ChptFilter。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDropdown } from '@/components/library'</code>
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 flex flex-wrap items-center gap-4 min-h-[5rem]">
          <ChptDropdown label="匯出" icon="download" :items="exportItems" @select="onDropdownSelect" />
          <ChptDropdown label="更多" :items="rowActions" placement="bottom-end" @select="onDropdownSelect" />
          <ChptDropdown :items="rowActions" @select="onDropdownSelect">
            <template #trigger="{ toggle, attrs, onKeydown }">
              <button
                type="button"
                v-bind="attrs"
                aria-label="列操作"
                class="inline-flex items-center justify-center h-control-sm min-w-control-sm rounded-md text-content-secondary hover:bg-surface-tertiary focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus"
                @click="toggle"
                @keydown="onKeydown"
              >⋯</button>
            </template>
          </ChptDropdown>
          <span class="text-sm text-content-secondary">最後執行：<span class="font-mono">{{ lastAction || '—' }}</span></span>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="dropdownSample" />
        </div>

        <ApiTable of="ChptDropdown" title="Props" :rows="dropdownProps" />
        <ApiTable of="ChptDropdown" title="Events" :rows="dropdownEvents" />
        <ApiTable of="ChptDropdown" title="Slots" :rows="dropdownSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>鍵盤行為照 WAI-ARIA menu button：Enter／↓ 開啟並聚焦第一項、↑ 聚焦最後一項、
          打字跳到該字開頭的項目、Escape 關閉並把焦點還給觸發鈕。自訂觸發元素時務必 <code>v-bind="attrs"</code>，
          否則螢幕閱讀器不知道它會開啟選單。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptContextMenu ============ -->
    <section id="chpt-context-menu" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptContextMenu 右鍵選單</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>表格、樹、畫布上「對這一筆做什麼」的動作。包住目標區域，在上面按右鍵（手指長按、鍵盤 Shift+F10 / 選單鍵）就在旁邊打開選單；
          <code>select</code> 事件會帶回點到的元素，從 <code>target.closest('tr')</code> 就知道是哪一列。項目格式與 ChptDropdown 相同，另外可以有子選單（children）與勾選項（checked）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptContextMenu } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptContextMenu :items="ctxItems" :before-open="ctxBeforeOpen" class="overflow-x-auto" @select="onCtxSelect">
            <table class="w-full text-sm" data-demo="context-table">
              <thead>
                <tr class="text-left text-content-secondary">
                  <th scope="col" class="py-2 pr-4 font-medium">工單</th>
                  <th scope="col" class="py-2 pr-4 font-medium">料號</th>
                  <th scope="col" class="py-2 pr-4 font-medium text-right">數量</th>
                  <th scope="col" class="py-2 font-medium">狀態</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in ctxRows" :key="r.wo" :data-wo="r.wo" tabindex="0" class="border-t border-stroke-light text-content-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-stroke-focus hover:bg-surface-tertiary">
                  <td class="py-2 pr-4 font-mono">{{ r.wo }}</td>
                  <td class="py-2 pr-4">{{ r.part }}</td>
                  <td class="py-2 pr-4 text-right tabular-nums">{{ r.qty.toLocaleString() }}</td>
                  <td class="py-2">{{ r.pinned ? '📌 ' : '' }}{{ r.status }}</td>
                </tr>
              </tbody>
            </table>
          </ChptContextMenu>
          <p class="mt-3 text-xs text-content-secondary" aria-live="polite">
            在列上按右鍵、用手指長按，或聚焦一列後按 Shift+F10。最近一次：<span class="font-mono">{{ ctxLog || '（尚未操作）' }}</span>
          </p>
        </div>
        <div class="mt-6">
          <ChptCodeBlock :code="ctxSample" />
        </div>
        <ApiTable of="ChptContextMenu" title="Props" :rows="ctxProps" />
        <ApiTable of="ChptContextMenu" title="Events" :rows="ctxEvents" />
        <ApiTable of="ChptContextMenu" title="方法（ref）" :rows="ctxMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>右鍵選單本身不容易被發現，也不能是唯一的入口 —— 同樣的動作要能從列上的按鈕或 ChptDropdown 做到（手機上不會想到要長按）。包住的區域裡有輸入框時，長按輸入框照樣是選字、貼上。
          鍵盤：↓ ↑ Home End 移動、→ / Enter 開子選單、← 關子選單、Enter / 空白鍵執行、Escape 關一層、Tab 全部關閉；關閉後焦點回到原本的元素，頁面不會跟著捲。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptPopover ============ -->
    <section id="chpt-popover" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPopover 氣泡卡片</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>點（或滑過）一個元素時，在旁邊彈出一張可放任意內容的卡片 —— 欄位說明、使用者資訊、小表單。
          只有一行文字用 ChptTooltip；固定「確定／取消」用 ChptPopconfirm；一組動作用 ChptDropdown。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPopover } from '@/components/library'</code>
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 flex flex-wrap items-center gap-4 min-h-[5rem] pb-40">
          <ChptPopover title="良率計算方式" content="良率 = 良品數 ÷ 投入數。重工後判定為良品者計入良品，報廢品不計入投入。">
            <ChptButton size="sm" is-outline>點我看說明</ChptButton>
          </ChptPopover>

          <ChptPopover trigger="hover" placement="bottom-start" aria-label="使用者資訊" width="16rem">
            <button type="button" class="text-sm text-accent underline underline-offset-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus rounded">王小明</button>
            <template #content>
              <div class="flex items-center gap-3">
                <span class="inline-flex size-10 items-center justify-center rounded-full bg-accent-subtle text-accent-on-subtle font-semibold">王</span>
                <div class="text-sm">
                  <p class="font-medium text-content-primary">王小明</p>
                  <p class="text-content-tertiary">製程工程師 · SMT</p>
                </div>
              </div>
            </template>
          </ChptPopover>

          <ChptPopover v-model:open="noteOpen" title="新增備註" placement="bottom-start" width="18rem">
            <ChptButton size="sm" icon="edit_note">備註</ChptButton>
            <template #content="{ close }">
              <ChptTextarea v-model="noteText" placeholder="輸入備註…" :rows="3" full-width />
              <div class="mt-2 flex justify-end gap-2">
                <ChptButton size="sm" is-outline @click="close">取消</ChptButton>
                <ChptButton size="sm" color="primary" @click="saveNote(close)">儲存</ChptButton>
              </div>
            </template>
          </ChptPopover>
          <span class="text-sm text-content-secondary">已存備註：<span class="font-mono">{{ savedNote || '—' }}</span></span>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="popoverSample" />
        </div>

        <ApiTable of="ChptPopover" title="Props" :rows="popoverProps" />
        <ApiTable of="ChptPopover" title="Events" :rows="popoverEvents" />
        <ApiTable of="ChptPopover" title="Slots" :rows="popoverSlots" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>卡片是非模態 dialog，緊接在觸發元素後面（不 Teleport），Tab 從觸發鈕往下就會進到卡片裡。
          Escape、點外面、焦點離開都會關閉；卡片內按鈕呼叫 <code>close()</code> 時焦點會回到觸發鈕。
          hover 觸發同時支援鍵盤聚焦開啟 —— 只能滑鼠打開的內容，鍵盤使用者永遠看不到。
          觸發元素的 aria-haspopup／aria-expanded 會自動補上。
        </p>
      </DocLazy>
    </section>

    <!-- ============ useConfirm ============ -->
    <section id="use-confirm" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useConfirm 確認對話框</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>「確定要刪除嗎？」這種一次性的問題。用 <code>await confirm(...)</code> 拿到使用者的答案，
          不必在每個頁面各放一個 ChptModal 再管 v-model。需要表單或複雜內容時仍用 ChptModal。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { useConfirm, ChptConfirmHost } from '@/components/library'</code>
          —— <code>&lt;ChptConfirmHost /&gt;</code> 在 App 放一次即可（與 ChptToast 相同）。
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 flex flex-wrap items-center gap-3">
          <ChptButton size="sm" color="danger" @click="askDelete">刪除工單</ChptButton>
          <ChptButton size="sm" color="danger" is-outline @click="askDangerous">刪除產線（需輸入名稱）</ChptButton>
          <ChptButton size="sm" is-outline @click="askSubmit">送出審核</ChptButton>
          <ChptButton size="sm" is-outline @click="showAlert">alert</ChptButton>
          <span class="text-sm text-content-secondary">結果：<span class="font-mono">{{ confirmResult || '—' }}</span></span>
        </div>
        <ChptConfirmHost />

        <div class="mt-6">
          <ChptCodeBlock :code="confirmSample" />
        </div>

        <ApiTable of="-" title="confirm(options) / alert(options)" :rows="confirmOptions" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>對話框是 role="alertdialog"：焦點困在裡面、Escape 等於取消、關閉後焦點回到原本的按鈕。
          type="danger" 時預設焦點在「取消」—— 誤按 Enter 不會直接刪掉。同時呼叫多次會依序排隊。
        </p>
      </DocLazy>
    </section>

    <section id="chpt-authorize" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAuthorize 主管授權</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>放行 NG 品、跳過防錯、修改已鎖定的參數、作廢單據 —— 作業員自己不能決定，要主管刷卡或輸入授權碼（第二人確認）。
          視窗開著時主管可以直接刷識別證，不必點輸入框；選原因、填說明後送出，<code>verify</code> 由後端驗證權限。
          發起人不能授權自己（<code>requester</code>），連續失敗會鎖定。結果帶授權人、原因、說明、方式與時間，可直接寫進稽核紀錄。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptAuthorize } from '@/components/library'</code>
        </p>
        <AuthorizeDemo />
        <ChptCodeBlock class="mt-6" :code="authorizeSample" />
        <ApiTable of="ChptAuthorize" title="Props" :rows="authorizeProps" />
        <ApiTable of="ChptAuthorize" title="Events / Slots" :rows="authorizeEvents" />
        <ApiTable of="ChptAuthorize" title="方法（ref）" :rows="authorizeMethods" />
        <ApiTable of="-" title="AuthorizeResult" :rows="authorizeResultRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>這個元件只負責「問」與「收」，權限判斷一定要在後端做（<code>verify</code> 呼叫 API），
          前端的結果只用來顯示與帶進後續的請求。同一頁有 ChptBadgeLogin 時，授權視窗開著期間請把它的 <code>listen</code> 設為 false，
          否則主管刷卡也會被當成換人登入。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptIdleTimeout / useIdle ============ -->
    <section id="chpt-idle-timeout" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptIdleTimeout 閒置提醒 / useIdle</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>資安規範要求閒置一段時間自動登出時，先跳出倒數提醒「系統將在 60 秒後自動登出」，讓還在的人按一下就能延長，
          不會填到一半的表單被直接登出。只需要知道「使用者是不是離開了」（暫停輪詢、鎖螢幕、切成省電顯示）時，直接用 <code>useIdle</code>。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptIdleTimeout, useIdle } from '@/components/library'</code>
          —— ChptIdleTimeout 在 App 最外層放一次即可。
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 space-y-3">
          <ChptSwitch v-model="idleDemoOn" label="啟用示範：閒置 30 秒登出、最後 20 秒提醒" />
          <dl class="grid gap-x-6 gap-y-1 text-sm grid-cols-1 sm:grid-cols-[auto_1fr]">
            <dt class="text-content-secondary">useIdle（3 秒沒動作）</dt>
            <dd class="font-medium text-content-primary" data-idle-demo-state>{{ idleDemoOn ? (idleState.idle.value ? '閒置中' : '使用中') : '—' }}</dd>
            <dt class="text-content-secondary">ChptIdleTimeout</dt>
            <dd class="font-medium text-content-primary">{{ idleDemoOn ? idleStatus : '—' }}</dd>
          </dl>
          <ChptButton v-if="idleDemoOn && idleStatus === '已登出（示範）'" size="sm" is-outline @click="restartIdleDemo">重新開始</ChptButton>
          <p class="text-xs text-content-secondary">開兩個分頁試試：在其中一個分頁操作，另一個分頁也不會跳出提醒；在一個分頁按「繼續使用」，兩邊的提醒都會關掉。</p>
        </div>
        <ChptIdleTimeout
          ref="idleTimeoutRef"
          :disabled="!idleDemoOn"
          :timeout="30000"
          :warning="20000"
          sync="chpt-docs-idle-demo"
          @warn="idleStatus = '提醒中'"
          @continue="idleStatus = '使用中'"
          @timeout="onIdleDemoTimeout"
        />

        <div class="mt-6">
          <ChptCodeBlock :code="idleSample" />
        </div>

        <ApiTable of="ChptIdleTimeout" title="Props" :rows="idleProps" />
        <ApiTable of="ChptIdleTimeout" title="Events" :rows="idleEvents" />
        <ApiTable of="-" title="Slots / Expose" :rows="idleSlots" />
        <ApiTable of="-" title="useIdle(options)" :rows="useIdleOptionRows" />
        <ApiTable of="-" title="useIdle 回傳" :rows="useIdleReturnRows" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙（WCAG 2.2.1 計時可調整）：</strong>登出前先警告，並給至少 20 秒、一個動作就能延長（warning 不要設低於 20000）。對話框是 role="alertdialog"，
          焦點在「繼續使用」，Esc 也等於繼續使用。對話框開著時滑鼠晃動不算（要明確回應），避免人不在時被桌上的動靜延長。
          倒數數字不每秒報讀，只在剩 30 秒、10 秒與登出時插話。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>注意：</strong>這只是前端提醒，伺服器端的工作階段逾時仍要自己做（timeout 設得比伺服器短一點）。
          背景分頁的計時器會被瀏覽器延後，切回前景時會立刻重算；跨分頁同步用 BroadcastChannel（不支援時改用 localStorage 事件）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptModalDock ============ -->
    <section id="chpt-modaldock" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptModalDock 視窗口袋列</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>與 ChptModal 的 <code>window</code> 模式搭配，顯示被最小化的視窗；通常每頁掛載一次即可。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptModalDock } from '@/components/library'</code>
        </p>

        <div class="bg-surface-secondary rounded-lg p-4 text-sm text-content-secondary">
          先回到上方 <a href="#chpt-modal" class="text-accent hover:underline">ChptModal Window 模式</a>開啟任一視窗，
          再點右上角「─」最小化，即可在右下角看到口袋列；點擊項目可還原視窗。
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="dockSample" />
        </div>

        <ApiTable of="ChptModalDock" title="Props" :rows="dockProps" />

        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>ChptModalDock 透過 Teleport 固定於右下角，僅在有最小化視窗時顯示；透過全域
          <code>useModalManager</code>（<code>restoreAll / closeAll</code>）可批次控制。
        </p>

        <!-- 口袋列（顯示被最小化的 window） -->
        <ChptModalDock />
      </DocLazy>
    </section>

    <!-- ============ ChptTour ============ -->
    <section id="chpt-tour" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTour 功能導覽</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>新功能上線、第一次使用的頁面，一步一步指出畫面上的元素。
          每一步指定 <code>target</code>（選擇器、元素或函式）；找不到目標的步驟自動置中。
        </p>
        <div class="flex flex-wrap items-center gap-3 rounded-lg border border-stroke-light p-4">
          <div id="tour-search"><ChptInput v-model="tourSearch" placeholder="搜尋工單" /></div>
          <ChptButton id="tour-export" size="sm" is-outline>匯出 Excel</ChptButton>
          <ChptButton id="tour-settings" size="sm" is-outline>欄位設定</ChptButton>
          <ChptButton size="sm" color="primary" class="ml-auto" @click="tourOpen = true">開始導覽</ChptButton>
        </div>
        <ChptTour v-model:open="tourOpen" v-model:current="tourStep" :steps="tourSteps" @finish="tourDone = true" />
        <p class="text-sm text-content-secondary mt-2">目前第 {{ tourStep + 1 }} 步{{ tourDone ? '（已完成過）' : '' }}</p>
        <ChptCodeBlock class="mt-4" :code="tourSample" />
        <ApiTable of="ChptTour" title="Props / Events" :rows="tourProps" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>導覽是對話框（role=dialog、aria-modal）：焦點鎖在面板內、Esc 關閉、← → 切換步驟，
          關閉後焦點回到按下「開始導覽」的按鈕。遮罩會擋住其他地方的點擊。</p>
      </DocLazy>
    </section>

  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { ref, watch } from 'vue'
import { ChptModal, ChptModalDock, ChptPopconfirm, ChptButton, ChptInput, ChptTextarea, ChptSelect, ChptDatePicker, ChptProgress, ChptTag, ChptConfirmHost, useConfirm, ChptCodeBlock, ChptIdleTimeout, ChptSwitch, useIdle } from '@/components/library'
import { useModalManager } from '@/components/library/shared/useModalManager'
import ApiTable from './_ApiTable.vue'
import { useToast } from '@/components/library'
import { lazyDemo } from './docLazy.js'
import AuthorizeDemo from './_AuthorizeDemo.vue'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptDrawer = lazyDemo(() => import('@/components/library/ui/ChptDrawer.vue'))
const ChptDropdown = lazyDemo(() => import('@/components/library/ui/ChptDropdown.vue'))
const ChptContextMenu = lazyDemo(() => import('@/components/library/ui/ChptContextMenu.vue'))
const ChptPopover = lazyDemo(() => import('@/components/library/ui/ChptPopover.vue'))
const ChptTour = lazyDemo(() => import('@/components/library/ui/ChptTour.vue'))

const authorizeSample = `<ChptAuthorize ref="auth" :verify="verifyApprover" :reasons="['客戶特採', '量具誤差，已複測合格', '其他']"
  note :requester="operator.id" />

// 放行 NG 品：授權成功才繼續
const result = await auth.value.request({ action: \`放行 NG 品 SN \${sn}\` })
if (!result) return
await api.post('/ng/release', { sn, approver: result.approver.id, reason: result.reason, note: result.note, at: result.at })

// 驗證交給後端：回傳授權人，或 null（號碼錯誤 / 沒有權限）
async function verifyApprover(code, { action }) {
  const res = await api.post('/auth/approve', { code, action })
  return res.ok ? res.data.approver : null
}`
const authorizeProps = [
  { name: 'v-model', type: 'boolean', def: 'false', desc: '開關（也可以用 request() 開啟）' },
  { name: 'verify', type: '(credential, context) => Operator | null | Promise', def: '必填', desc: '驗證卡號 / 授權碼，回傳授權人；null 為號碼錯誤或沒有權限，丟錯算驗證失敗' },
  { name: 'action / title', type: 'string', def: "'' / '需要主管授權'", desc: '要授權的操作 / 標題（request() 可每次給不同的）' },
  { name: 'reasons', type: 'Array<string | { value, label }>', def: '[]', desc: '原因選項（大按鈕）' },
  { name: 'requireReason', type: 'boolean', def: 'true', desc: '有原因選項時必須選' },
  { name: 'note / requireNote', type: 'boolean', def: 'false / false', desc: '顯示補充說明 / 必填' },
  { name: 'requester', type: 'string', def: "''", desc: '發起人工號：授權人是同一人時拒絕' },
  { name: 'pattern', type: 'RegExp', def: '—', desc: '刷卡的格式；不符合的掃描不理會' },
  { name: 'submitOnScan', type: 'boolean', def: 'true', desc: '刷卡後直接送出（原因、說明已填好時）' },
  { name: 'maxAttempts / lockout', type: 'number', def: '3 / 30000', desc: '連續失敗幾次鎖定（0 不鎖）/ 鎖定多久（毫秒）' },
  { name: 'sound', type: 'boolean', def: 'true', desc: '成功、失敗的提示音' },
]
const authorizeEvents = [
  { name: 'authorized', type: '(result: AuthorizeResult)', def: '—', desc: '授權成功（視窗自動關閉）' },
  { name: 'cancel', type: '()', def: '—', desc: '按取消或 Escape' },
  { name: 'error', type: "(reason: 'denied' | 'self' | 'failed' | 'locked')", def: '—', desc: '號碼錯誤或沒有權限 / 授權自己 / verify 丟錯 / 失敗太多次被鎖定' },
  { name: '#default', type: 'slot', def: '—', desc: '標題下方的補充內容（NG 明細、目前的參數值）' },
]
const authorizeMethods = [
  { name: 'request(info?)', type: '({ action?, title? }) => Promise<AuthorizeResult | null>', def: '—', desc: '開啟授權視窗；授權成功得到結果，取消得到 null' },
  { name: 'cancel()', type: '() => void', def: '—', desc: '關閉（等於按取消）' },
]
const authorizeResultRows = [
  { name: 'approver', type: 'Operator', def: '—', desc: 'verify 回傳的授權人（id、name、role…）' },
  { name: 'action / reason / note', type: 'string / string | null / string', def: '—', desc: '授權的操作、選的原因、補充說明' },
  { name: 'method', type: "'scan' | 'manual'", def: '—', desc: '刷卡 / 輸入授權碼' },
  { name: 'at', type: 'Date', def: '—', desc: '授權時間' },
]

/** 文件示範的事件回饋（DocLayout 掛了全域 ChptToast） */
const toast = useToast()

// ---- useConfirm ----
const { confirm, alert } = useConfirm()
const confirmResult = ref('')
async function askDelete() {
  const ok = await confirm({ title: '刪除工單 WO-2026-0917？', message: '工單與其報工紀錄都會一併刪除，無法復原。', type: 'danger', confirmText: '刪除' })
  confirmResult.value = ok ? '已刪除' : '已取消'
}
async function askDangerous() {
  const ok = await confirm({
    title: '刪除產線 SMT-02',
    message: '產線底下的 12 台機台設定與歷史資料都會刪除。',
    type: 'danger',
    requireText: 'SMT-02',
    confirmText: '永久刪除',
  })
  confirmResult.value = ok ? '產線已刪除' : '已取消'
}
async function askSubmit() {
  const ok = await confirm({ title: '送出審核？', message: '送出後需等主管核准才能再修改。', confirmText: '送出' })
  confirmResult.value = ok ? '已送出' : '已取消'
}
async function showAlert() {
  await alert({ title: '匯出完成', message: '檔案已寄到你的信箱。', type: 'success' })
  confirmResult.value = 'alert 已關閉'
}
const confirmSample = `// App.vue：放一次
<ChptConfirmHost />

// 任何元件
const { confirm, alert } = useConfirm()

async function remove(order) {
  const ok = await confirm({
    title: \`刪除工單 \${order.no}？\`,
    message: '工單與其報工紀錄都會一併刪除，無法復原。',
    type: 'danger',
    confirmText: '刪除',
  })
  if (!ok) return
  await api.remove(order.id)
}

// 影響重大的操作：要求照打名稱
await confirm({ title: '刪除產線', type: 'danger', requireText: 'SMT-02' })

await alert({ title: '匯出完成', type: 'success' })`
const confirmOptions = [
  { name: 'title', type: 'string', def: '—', desc: '標題（必填，也是對話框的名稱）' },
  { name: 'message', type: 'string', def: "''", desc: '說明文字（\\n 換行）' },
  { name: 'type', type: "'info' | 'success' | 'warning' | 'danger'", def: "confirm: 'warning' / alert: 'info'", desc: '圖示與確定鈕的顏色' },
  { name: 'confirmText / cancelText', type: 'string', def: "'確定' / '取消'（alert: '知道了'）", desc: '按鈕文字' },
  { name: 'requireText', type: 'string', def: "''", desc: '要照打這段文字才能按確定（只有 confirm）' },
  { name: 'focus', type: "'confirm' | 'cancel'", def: "danger: 'cancel'，其他 'confirm'", desc: '開啟時的焦點' },
  { name: '回傳', type: 'Promise<boolean>', def: '—', desc: 'confirm：確定 true、取消 / Escape / 點遮罩 false；alert：一律 true' },
]

// ---- ChptIdleTimeout / useIdle ----
const idleDemoOn = ref(false)
const idleStatus = ref('使用中')
const idleTimeoutRef = ref(null)
// 示範用：開關打開才開始偵測
const idleState = useIdle({ timeout: 3000, sync: false, immediate: false })
watch(idleDemoOn, (on) => {
  idleStatus.value = '使用中'
  if (on) idleState.start()
  else idleState.stop()
})
function onIdleDemoTimeout(reason) {
  idleStatus.value = '已登出（示範）'
  toast.info(reason === 'manual' ? '你按了立即登出（示範不會真的登出）' : '閒置逾時，已自動登出（示範）')
}
function restartIdleDemo() {
  idleStatus.value = '使用中'
  idleTimeoutRef.value?.reset()
}
const idleSample = `<!-- App.vue：放一次 -->
<ChptIdleTimeout
  :disabled="!auth.loggedIn"
  :timeout="15 * 60_000"
  :warning="60_000"
  sync="my-app"
  @timeout="auth.logout()"
/>

// 只要知道使用者在不在
const { idle } = useIdle({ timeout: 5 * 60_000, sync: 'my-app' })
watch(idle, (away) => (away ? pausePolling() : resumePolling()))`
const idleProps = [
  { name: 'timeout', type: 'number', def: '900000（15 分鐘）', desc: '閒置多久自動登出（毫秒）' },
  { name: 'warning', type: 'number', def: '60000', desc: '登出前多久跳出提醒（毫秒）' },
  { name: 'sync', type: 'string | false', def: "'default'", desc: '跨分頁同步的名稱；false 不同步' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（例如尚未登入）；改回啟用時從頭計時' },
  { name: 'title', type: 'string', def: '語系「即將自動登出」', desc: '對話框標題' },
  { name: 'continueText', type: 'string', def: '語系「繼續使用」', desc: '延長按鈕文字' },
  { name: 'logoutText', type: 'string', def: '語系「立即登出」', desc: '登出按鈕文字' },
]
const idleEvents = [
  { name: 'warn', params: '()', desc: '跳出提醒' },
  { name: 'continue', params: '()', desc: '使用者按了「繼續使用」或 Esc（其他分頁有操作而自動關掉時不送）' },
  { name: 'timeout', params: "(reason: 'idle' | 'manual')", desc: '該登出了：倒數到 0 或按了「立即登出」；之後停止偵測' },
]
const idleSlots = [
  { name: '#message', type: '{ remaining, time }', def: '—', desc: '說明文字；remaining 為剩餘秒數、time 為格式化後的文字' },
  { name: 'reset()', type: '() => void', def: '—', desc: '重新開始偵測（登出後留在同頁、重新登入時）' },
  { name: 'remaining / open', type: 'number / boolean', def: '—', desc: '剩餘秒數、提醒是否開著' },
]
const useIdleOptionRows = [
  { name: 'timeout', type: 'number', def: '900000', desc: '幾毫秒沒動作算閒置' },
  { name: 'sync', type: 'string | false', def: "'default'", desc: '跨分頁同步的名稱；false 不同步' },
  { name: 'events', type: 'string[]', def: 'mousemove、mousedown、keydown、touchstart、wheel、pointerdown', desc: '算活動的事件（掛在 window）' },
  { name: 'throttle', type: 'number', def: '1000', desc: '活動節流：這段時間內只記一次、只廣播一次' },
  { name: 'immediate', type: 'boolean', def: 'true', desc: 'false 時呼叫 start() 才開始' },
]
const useIdleReturnRows = [
  { name: 'idle', type: 'Readonly<Ref<boolean>>', def: '—', desc: '是否已閒置' },
  { name: 'lastActive', type: 'Readonly<Ref<number>>', def: '—', desc: '最後活動時間（含其他分頁）' },
  { name: 'paused', type: 'Readonly<Ref<boolean>>', def: '—', desc: '本分頁的活動偵測是否暫停' },
  { name: 'reset()', type: '() => void', def: '—', desc: '當作有活動：重設計時並通知其他分頁' },
  { name: 'pause() / resume()', type: '() => void', def: '—', desc: '暫停 / 恢復本分頁的活動偵測（計時與其他分頁的活動照常）' },
  { name: 'start() / stop()', type: '() => void', def: '—', desc: '開始 / 停止全部監聽；在元件或 effect scope 裡會自動 stop' },
]

// ---- ChptPopover ----
const noteOpen = ref(false)
const noteText = ref('')
const savedNote = ref('')
function saveNote(close) {
  savedNote.value = noteText.value.trim()
  noteText.value = ''
  close()
}
const popoverSample = `<ChptPopover title="良率計算方式" content="良率 = 良品數 ÷ 投入數">
  <ChptButton size="sm" is-outline>點我看說明</ChptButton>
</ChptPopover>

<!-- 滑過觸發（鍵盤聚焦也會開） -->
<ChptPopover trigger="hover" aria-label="使用者資訊">
  <button type="button">王小明</button>
  <template #content>…</template>
</ChptPopover>

<!-- 卡片裡放表單：close() 會關閉並把焦點還給觸發鈕 -->
<ChptPopover v-model:open="open" title="新增備註" width="18rem">
  <ChptButton size="sm">備註</ChptButton>
  <template #content="{ close }">
    <ChptTextarea v-model="note" />
    <ChptButton size="sm" @click="save(); close()">儲存</ChptButton>
  </template>
</ChptPopover>`
const popoverProps = [
  { name: 'open', type: 'boolean', def: '—', desc: '是否開啟（v-model:open；不綁時元件自己管理）' },
  { name: 'trigger', type: "'click' | 'hover' | 'focus' | 'manual'", def: "'click'", desc: '觸發方式；hover 也含鍵盤聚焦；manual 只由 v-model 控制' },
  { name: 'placement', type: "'top' | 'top-start' | 'top-end' | 'bottom' | 'bottom-start' | 'bottom-end' | 'left' | 'right'", def: "'bottom'", desc: '位置。這一邊放不下時換到對面；兩邊都放不下就縮矮、自己捲。放在表格、對話框裡也不會被切掉' },
  { name: 'title / content', type: 'string', def: "''", desc: '標題（也是卡片的無障礙名稱）與內容文字' },
  { name: 'ariaLabel', type: 'string', def: "''", desc: '沒有標題時卡片的名稱' },
  { name: 'width', type: 'string', def: "''", desc: '卡片寬度（CSS 值）；不設時依內容、最寬 20rem' },
  { name: 'padded', type: 'boolean', def: 'true', desc: '卡片內距' },
  { name: 'openDelay / closeDelay', type: 'number', def: '100 / 150', desc: 'hover 觸發的延遲（ms）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '禁用' },
]
const popoverEvents = [{ name: 'update:open', params: '(open: boolean)', desc: '開啟狀態變更' }]
const popoverSlots = [
  { name: 'default', params: '{ open, toggle, attrs }', desc: '觸發元素；沒有綁 attrs 時會自動補在第一個可聚焦元素上' },
  { name: 'title', params: '—', desc: '自訂標題' },
  { name: 'content', params: '{ close }', desc: '卡片內容；close() 關閉並歸還焦點。裡面有自己捲的清單時，內容最外面那一層加 data-fill 與 flex flex-col、清單加 min-h-0，畫面太矮時才不會有兩條捲軸' },
]

// ---- ChptContextMenu ----
const ctxRows = ref([
  { wo: 'WO-2612-001', part: 'MB-26 主機板', qty: 1200, status: '生產中', pinned: false },
  { wo: 'WO-2612-002', part: 'PSU-50 電源', qty: 800, status: '待料', pinned: false },
  { wo: 'WO-2612-003', part: 'CT-100 控制器', qty: 300, status: '已完工', pinned: true },
])
const ctxLog = ref('')
let ctxRow = null
const ctxItems = [
  { key: 'open', label: '開啟工單', icon: 'open_in_new', shortcut: 'Enter' },
  { key: 'copy', label: '複製工單號', icon: 'content_copy' },
  { key: 'status', label: '變更狀態', icon: 'swap_horiz', children: [
    { key: 'st-run', label: '生產中' }, { key: 'st-wait', label: '待料' }, { key: 'st-done', label: '已完工' }, { key: 'st-hold', label: '暫停（需主管）', disabled: true },
  ] },
  { key: 'pin', label: '置頂', checked: false },
  { key: 'delete', label: '刪除', icon: 'delete', danger: true, divided: true },
]
/** 打開前：記下是哪一列，並依該列調整選單（已完工不能刪、置頂打勾與否） */
function ctxBeforeOpen({ target }) {
  const tr = target?.closest?.('tr[data-wo]')
  if (!tr) return false
  ctxRow = ctxRows.value.find((r) => r.wo === tr.dataset.wo)
  return ctxItems.map((it) => (it.key === 'pin' ? { ...it, checked: ctxRow.pinned } : it.key === 'delete' ? { ...it, disabled: ctxRow.status === '已完工' } : it))
}
function onCtxSelect(item) {
  if (!ctxRow) return
  if (item.key === 'pin') ctxRow.pinned = !ctxRow.pinned
  if (item.key.startsWith('st-')) ctxRow.status = item.label
  ctxLog.value = `${ctxRow.wo}：${item.label}`
}
const ctxSample = `<ChptContextMenu :items="items" :before-open="beforeOpen" @select="onSelect">
  <table>…每一列 <tr :data-id="row.id" tabindex="0">…</table>
</ChptContextMenu>

// 打開前：知道是哪一列；回傳 false 不打開，回傳陣列換掉項目
function beforeOpen({ target }) {
  const tr = target?.closest('tr[data-id]')
  if (!tr) return false
}
function onSelect(item, { target }) {
  const id = target.closest('tr').dataset.id
}

const items = [
  { key: 'open', label: '開啟', icon: 'open_in_new' },
  { key: 'status', label: '變更狀態', children: [{ key: 'done', label: '已完工' }] },
  { key: 'pin', label: '置頂', checked: false },
  { key: 'delete', label: '刪除', danger: true, divided: true },
]`
const ctxProps = [
  { name: 'items', type: 'ContextMenuItem[]', def: '—', desc: 'DropdownItem 加上 children?（子選單）、checked?（勾選項）' },
  { name: 'beforeOpen', type: '(ctx) => boolean | ContextMenuItem[] | void', def: '—', desc: '打開前呼叫：回傳 false 不打開，回傳陣列換掉這次的項目' },
  { name: 'label', type: 'string', def: '語系（右鍵選單）', desc: '選單的無障礙名稱' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用：右鍵、長按照瀏覽器預設' },
]
const ctxEvents = [
  { name: 'select', params: '(item, { target, x, y })', desc: '執行一個項目；target 是右鍵、長按點到的元素' },
  { name: 'open', params: '({ target, x, y })', desc: '選單打開' },
  { name: 'close', params: '()', desc: '選單關閉：選了一項、按 Esc 或 Tab、點外面、改變視窗大小、切到別的視窗、點到的東西被捲走。旁邊的清單捲動、資料更新不會關' },
]
const ctxMethods = [
  { name: 'openAt()', type: '(x: number, y: number, target?: Element | null) => Promise<void>', desc: '在視窗座標打開（例如從「更多」按鈕）' },
  { name: 'close()', type: '() => void', desc: '關閉' },
]

// ---- ChptDropdown ----
const lastAction = ref('')
const exportItems = [
  { key: 'xlsx', label: 'Excel（.xlsx）', icon: 'table_view' },
  { key: 'csv', label: 'CSV', icon: 'description' },
  { key: 'pdf', label: 'PDF', icon: 'picture_as_pdf', disabled: true },
]
const rowActions = [
  { key: 'edit', label: '編輯', icon: 'edit', shortcut: 'E' },
  { key: 'copy', label: '複製', icon: 'content_copy' },
  { key: 'archive', label: '封存', icon: 'archive', disabled: true },
  { key: 'delete', label: '刪除', icon: 'delete', danger: true, divided: true },
]
function onDropdownSelect(item) {
  lastAction.value = item.label
}
const dropdownSample = `<ChptDropdown label="匯出" icon="download" :items="items" @select="onSelect" />

<!-- 自訂觸發元素：記得綁上 attrs（aria-haspopup / aria-expanded …）與 onKeydown（↓ / Enter 開啟） -->
<ChptDropdown :items="rowActions" @select="onSelect">
  <template #trigger="{ toggle, attrs, onKeydown }">
    <button type="button" v-bind="attrs" aria-label="列操作" @click="toggle" @keydown="onKeydown">⋯</button>
  </template>
</ChptDropdown>

const items = [
  { key: 'xlsx', label: 'Excel', icon: 'table_view' },
  { key: 'delete', label: '刪除', danger: true, divided: true },
]`
const dropdownProps = [
  { name: 'items', type: 'DropdownItem[]', def: '—', desc: '{ key?, label, icon?, disabled?, danger?, divided?, shortcut? }' },
  { name: 'label / icon', type: 'string', def: "''", desc: '預設觸發鈕的文字與圖示' },
  { name: 'placement', type: "'bottom-start' | 'bottom-end' | 'top-start' | 'top-end'", def: "'bottom-start'", desc: '選單位置' },
  { name: 'size', type: "'xs' | 'sm' | 'md' | 'lg'", def: "'sm'", desc: '觸發鈕尺寸（control token）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '禁用' },
]
const dropdownEvents = [
  { name: 'select', params: '(item: DropdownItem)', desc: '選了某一項（停用項不會觸發）' },
  { name: 'open / close', params: '()', desc: '開啟／關閉' },
]
const dropdownSlots = [
  { name: 'trigger', params: '{ open, toggle, attrs, onKeydown }', desc: '自訂觸發元素；attrs 內含 id 與 aria 屬性，請 v-bind 到按鈕上；onKeydown 綁到 @keydown 才能用 ↓ / ↑ / Enter / Space 開啟並聚焦項目' },
]

const modalOpen = ref(false)
const editName = ref('')
const editDesc = ref('')
const editLine = ref('')
const editLines = [
  { value: 'smt-1', label: 'SMT 1 線' },
  { value: 'smt-2', label: 'SMT 2 線' },
  { value: 'asm-1', label: '組裝 1 線' },
]
const editDate = ref(null)

// window 多視窗示範
const windowA = ref(false)
const windowB = ref(false)
const { restoreAll } = useModalManager()

const drawerOpen = ref(false)
const drawerPlacement = ref('right')
const drawerName = ref('')

function openDrawer(placement) {
  drawerPlacement.value = placement
  drawerOpen.value = true
}

function onConfirmDelete() {
  toast.success('已刪除')
}
function onPublish() {
  toast.success('已發布')
}
function onCancel() {
  toast.info('已取消')
}

// ---- 程式碼範例（字串，避免模板解析） ----
const modalSample = `<!-- Dialog 模式 -->
<ChptModal v-model="modalOpen" title="編輯資料" size="md" mode="dialog">
  <p>這裡是 Modal 內容</p>
  <template #footer>
    <ChptButton @click="modalOpen = false">取消</ChptButton>
    <ChptButton color="primary">儲存</ChptButton>
  </template>
</ChptModal>

<!-- Window 模式（多視窗 + 口袋） -->
<ChptModal
  v-model="windowA" mode="window"
  title="工作面板" id="win-a"
  :width="520" :height="360"
  :draggable="true" :resizable="true"
  :minimizable="true" :maximizable="true"
>
  <p>可拖曳、可縮放、可最小化到口袋</p>
</ChptModal>`

const drawerSample = `<ChptDrawer
  v-model="drawerOpen"
  title="詳細資訊"
  placement="right"
  :size="400"
>
  <p>抽屜內容</p>
  <template #footer>
    <ChptButton @click="drawerOpen = false">確認</ChptButton>
  </template>
</ChptDrawer>`

const popconfirmSample = `<ChptPopconfirm
  message="確定要刪除嗎？"
  color="danger"
  @confirm="handleDelete"
  @cancel="handleCancel"
>
  <ChptButton color="danger">刪除</ChptButton>
</ChptPopconfirm>`

const dockSample = `<!-- 每頁掛載一次即可 -->
<ChptModalDock />`

// ---- API 資料（與元件 props/emits 對齊） ----
const modalCommonProps = [
  { name: 'modelValue', type: 'boolean', def: 'false', desc: '開關（v-model）' },
  { name: 'mode', type: "'dialog'|'window'", def: "'dialog'", desc: '佈局模式' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'id', type: 'string', def: 'undefined', desc: 'window 模式唯一 ID（多實例管理）' },
  { name: 'width / height', type: 'string|number', def: 'undefined', desc: '寬／高（px 或百分比）' },
  { name: 'size', type: "'sm'|'md'|'lg'|'xl'", def: "'md'", desc: 'dialog 預設尺寸（400/600/800/1000px）' },
  { name: 'fullWidth', type: 'boolean', def: 'false', desc: '是否全寬' },
  { name: 'closable', type: 'boolean', def: 'true', desc: '是否顯示關閉按鈕' },
  { name: 'maskClosable', type: 'boolean', def: 'true', desc: '點擊遮罩關閉' },
  { name: 'backdropOpacity', type: 'number', def: '0.5', desc: '遮罩透明度 0~1' },
  { name: 'bodyHeight', type: 'number|string', def: 'undefined', desc: '內容區高度上限' },
  { name: 'ariaLabel', type: 'string', def: "'對話方塊'", desc: '沒有標題時的無障礙名稱' },
]
const modalWindowProps = [
  { name: 'draggable', type: 'boolean', def: 'true', desc: 'window 模式可以拖曳標題列移動；標題列的移動圖示也能用鍵盤停到，按方向鍵移動' },
  { name: 'resizable', type: 'boolean', def: 'true', desc: 'window 模式可以拖曳右下角縮放；用鍵盤停到右下角，按方向鍵縮放' },
  { name: 'minimizable', type: 'boolean', def: 'true', desc: '可最小化到口袋' },
  { name: 'maximizable', type: 'boolean', def: 'true', desc: '可最大化／還原' },
  { name: 'x / y', type: 'number|null', def: 'null', desc: '初始位置（px）' },
  { name: 'minWidth / minHeight', type: 'number', def: '300 / 200', desc: '縮放最小限制' },
  { name: 'defaultMaximized', type: 'boolean', def: 'false', desc: '開啟即最大化' },
  { name: 'headerBgColor', type: 'string', def: 'from-accent-subtle to-surface-secondary', desc: '標題列漸層 class（用主題色，深色模式才看得到標題）' },
  { name: 'headerTextColor', type: 'string', def: 'text-content-primary', desc: '標題文字 class' },
  { name: 'borderClass / roundedClass / shadowClass', type: 'string', def: '…', desc: '外框／圓角／陰影 class' },
  { name: 'contentPadding / footerBgColor', type: 'string', def: 'p-4 / bg-surface-secondary', desc: '內容留白／底部底色 class' },
  { name: 'maxWidth / maxHeight', type: 'number', def: '視窗大小減 40', desc: '視窗的最大寬度／高度（px）' },
]
const modalEvents = [
  { name: 'update:modelValue', params: '(value: boolean)', desc: '開關變更（v-model）' },
  { name: 'open', params: '—', desc: '開啟時' },
  { name: 'close', params: '—', desc: '關閉時' },
  { name: 'minimize', params: '(value: boolean)', desc: '最小化／還原狀態' },
  { name: 'maximize', params: '—', desc: '最大化時' },
  { name: 'restore', params: '—', desc: '還原時' },
]
const modalSlots = [
  { name: 'default', params: '—', desc: '主體內容' },
  { name: 'title', params: '—', desc: '自訂標題（取代 title）' },
  { name: 'footer', params: '—', desc: '底部操作列（dialog 置底、window 固定）' },
]
const modalMethods = [
  { name: 'open()', type: '() => void', desc: '打開。不寫 v-model 也能用' },
  { name: 'close()', type: '() => void', desc: '關閉（與按關閉鈕相同，會送出 close）' },
  { name: 'minimize() / restore()', type: '() => void', desc: 'window 模式：收到口袋／還原' },
  { name: 'maximize()', type: '() => void', desc: 'window 模式：最大化' },
  { name: 'setPosition(x, y) / setSize(width, height)', type: '(number, number) => void', desc: 'window 模式：移到、改成指定的位置與大小（px），不會超出畫面' },
  { name: 'center()', type: '() => void', desc: 'window 模式：移到畫面中間' },
  { name: 'modalId', type: 'string', desc: '視窗的 id（沒有指定時自動產生）' },
]

const drawerProps = [
  { name: 'modelValue', type: 'boolean', def: 'false', desc: '開關（v-model）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'placement', type: "'left'|'right'|'top'|'bottom'", def: "'right'", desc: '滑出方向' },
  { name: 'size', type: 'number|string', def: '360', desc: '寬／高（px 或百分比）' },
  { name: 'closable', type: 'boolean', def: 'true', desc: '是否顯示關閉按鈕' },
  { name: 'maskClosable', type: 'boolean', def: 'true', desc: '點擊遮罩關閉' },
  { name: 'backdropOpacity', type: 'number', def: '0.4', desc: '遮罩透明度 0~1' },
  { name: 'ariaLabel', type: 'string', def: "'側邊面板'", desc: '沒有標題時的無障礙名稱' },
  { name: 'closeOnEscape', type: 'boolean', def: 'true', desc: '按 Escape 關閉' },
]
const drawerEvents = [
  { name: 'update:modelValue', params: '(value: boolean)', desc: '開關變更（v-model）' },
  { name: 'close', params: '—', desc: '關閉時' },
]
const drawerSlots = [
  { name: 'default', params: '—', desc: '主體內容' },
  { name: 'footer', params: '—', desc: '底部操作列' },
]
const drawerMethods = [
  { name: 'open()', type: '() => void', desc: '打開。不寫 v-model 也能用' },
  { name: 'close()', type: '() => void', desc: '關閉（與按關閉鈕相同，會送出 close）' },
]

const popconfirmProps = [
  { name: 'message', type: 'string', def: "'確定要執行此操作嗎？'", desc: '確認訊息' },
  { name: 'confirmText', type: 'string', def: "'確定'", desc: '確認按鈕文字' },
  { name: 'cancelText', type: 'string', def: "'取消'", desc: '取消按鈕文字' },
  { name: 'color', type: "'primary'|'secondary'|'success'|'danger'|'warning'", def: "'danger'", desc: '確認按鈕顏色' },
]
const popconfirmEvents = [
  { name: 'confirm', params: '—', desc: '按下確認時' },
  { name: 'cancel', params: '—', desc: '按下取消時' },
]
const popconfirmSlots = [
  { name: 'default', params: '—', desc: '觸發元素（點擊展開確認）' },
  { name: 'message', params: '—', desc: '自訂確認訊息' },
]

const dockProps = [
  { name: 'zIndex', type: 'number', def: '9999', desc: '口袋列 z-index 層級' },
]

// ===== ChptTour =====
const tourOpen = ref(false)
const tourSearch = ref('')
const tourStep = ref(0)
const tourDone = ref(false)
const tourSteps = [
  { target: '#tour-search', title: '搜尋工單', description: '輸入工單號或料號，Enter 開始搜尋。' },
  { target: '#tour-export', title: '匯出', description: '把目前篩選的結果下載成 Excel。', placement: 'bottom' },
  { target: '#tour-settings', title: '欄位設定', description: '勾選要顯示的欄位，設定會記在瀏覽器裡。' },
  { title: '都好了', description: '之後可以在右上角的「?」再看一次。' },
]
const tourSample = `<ChptTour
  v-model:open="open"
  :steps="[
    { target: '#search', title: '搜尋工單', description: '…' },
    { target: () => exportBtn.value?.$el, title: '匯出', placement: 'bottom' },
    { title: '都好了' },            // 沒有 target：置中
  ]"
  @finish="markSeen"
/>`
const tourProps = [
  { name: 'open / current', type: 'boolean / number', def: 'false / 0', desc: 'v-model:open、v-model:current' },
  { name: 'steps', type: '{ target?, title, description?, placement? }[]', def: '—', desc: 'target：選擇器、元素或回傳元素的函式；placement：top/bottom/left/right/center（放不下會自動換邊）' },
  { name: 'mask / closeOnMaskClick', type: 'boolean', def: 'true / false', desc: '遮罩挖出目標；點遮罩是否關閉' },
  { name: 'finishText / gap', type: 'string / number', def: "'完成' / 6", desc: '最後一步按鈕文字；目標四周留白' },
  { name: '@finish / @close(reason) / @change', type: 'event', def: '—', desc: 'reason：finish 或 skip' },
  { name: '#content', type: 'slot { step, index }', def: '—', desc: '面板裡額外的內容（圖片、連結）' },
]
</script>
