<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">🗂️</span>
        <h1 class="text-4xl font-bold text-content-primary">資料展示元件</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptStatistic（統計數值）、ChptDescriptions（描述清單）、ChptTimeline（時間軸）。
        呈現「一筆資料」與「一段歷程」—— 多筆資料請用 ChptTable。
      </p>
    </div>

    <!-- ============ ChptStatistic ============ -->
    <section id="chpt-statistic" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptStatistic 統計數值</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>儀表板上的關鍵數字與它和前期相比的變化。「變化的好壞」不一定等於「升降」：
        不良率上升是壞事，請設 <code>:higher-is-better="false"</code>，否則「不良率 +0.8%」會被畫成綠色。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptStatistic } from '@/components/library'</code>
      </p>

      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
          <ChptStatistic title="今日產出" :value="128450" suffix="pcs" :delta="4.2" description="較昨日" />
        </div>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
          <ChptStatistic title="綜合良率" :value="98.26" :precision="2" suffix="%" :delta="0.35" :delta-precision="2" description="較上週" />
        </div>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
          <ChptStatistic title="不良率" :value="1.74" :precision="2" suffix="%" :delta="0.8" :higher-is-better="false" description="較上週" />
        </div>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4">
          <ChptStatistic title="停機時間" :value="42" suffix="分" :delta="-12" delta-suffix=" 分" :delta-precision="0" :higher-is-better="false" description="較昨日" />
        </div>
      </div>
      <div class="mt-4 flex flex-wrap items-center gap-6">
        <ChptStatistic title="營收" :value="3862500" prefix="NT$" size="sm" />
        <ChptStatistic title="載入中" :value="0" loading size="sm" />
      </div>

      <h3 class="text-lg font-semibold text-content-primary mt-8 mb-2">數字滾動（animate）</h3>
      <p class="text-sm text-content-secondary mb-3">
        看板數字更新時從舊值滾到新值，一眼看出「有在變」。螢幕閱讀器只會讀到最終值；系統設定「減少動態效果」時直接跳到新值。
      </p>
      <div class="flex flex-wrap items-end gap-6 rounded-lg border border-stroke-light bg-surface-secondary p-4">
        <ChptStatistic title="本班產出" :value="statLive.output" suffix="pcs" animate />
        <ChptStatistic title="稼動率" :value="statLive.oee" :precision="1" suffix="%" animate :duration="1200" />
        <ChptStatistic title="不良數" :value="statLive.ng" :higher-is-better="false" animate />
        <ChptButton size="sm" is-outline color="secondary" icon="refresh" @click="refreshStatLive">模擬更新</ChptButton>
      </div>

      <div class="mt-6">
        <ChptCodeBlock :code="statisticSample" />
      </div>
      <ApiTable of="ChptStatistic" title="Props" :rows="statisticProps" />
      <ApiTable of="ChptStatistic" title="Slots" :rows="statisticSlots" />
      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong>趨勢除了顏色與箭頭，也會給螢幕閱讀器一段文字（「上升 0.8%（表現較差）」），
        色盲使用者也能從箭頭方向判斷。數字以遠離零的方式四捨五入，與 Excel 的 ROUND 一致。
      </p>
    </section>

    <!-- ============ ChptSpecGauge ============ -->
    <section id="chpt-spec-gauge" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSpecGauge / specStatus 規格量表</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>量測輸入、檢驗、首件確認畫面：輸入或讀到一個值，馬上看到它落在規格的哪裡、合不合格、離界限多近。
          要看一批資料的分布與製程能力，用 CapabilityHistogram。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>綠色規格內、黃色接近界限（<code>warn-band</code>，公差的比例，預設 10%）、紅色規格外；指針依判定變色，超出顯示範圍時貼在邊上</li>
          <li>雙邊規格（LSL ~ USL）、單邊規格（拉力 ≥ 50 只給 <code>lsl</code>）都可以；有 <code>target</code> 時畫出目標線</li>
          <li>判定用 <code>specStatus(value, { lsl, usl, target })</code>：<code>'ok' | 'warn' | 'low' | 'high' | 'none'</code>，送出前的檢查與量表用同一個函式</li>
          <li>元件是 <code>role="img"</code>，名稱包含名稱、數值、判定與規格範圍：「外徑, 10.06 mm, 接近界限, 規格 9.90 ~ 10.10」</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSpecGauge, specStatus } from '@/components/library'</code>
        </p>
        <SpecGaugeDemo />
        <ChptCodeBlock class="mt-6" :code="specGaugeSample" />
        <ApiTable of="ChptSpecGauge" title="ChptSpecGauge Props" :rows="specGaugeProps" />
        <ApiTable of="-" title="specStatus / specDomain / specTolerance" :rows="specApi" />
      </DocLazy>
    </section>

    <!-- ============ ChptDescriptions ============ -->
    <section id="chpt-descriptions" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDescriptions 描述清單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>一筆資料的欄位與值 —— 工單明細、料號資訊、機台參數。語意上是
          <code>dl / dt / dd</code>，螢幕閱讀器會把欄位名與值配對唸出；窄螢幕自動變成一欄。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDescriptions } from '@/components/library'</code>
        </p>

        <ChptDescriptions title="工單資訊" :items="orderItems" :column="3">
          <template #extra>
            <ChptTag label="生產中" color="success" />
          </template>
        </ChptDescriptions>

        <div class="mt-8">
          <ChptDescriptions title="機台參數（bordered）" :items="machineItems" :column="2" bordered label-width="8rem">
            <template #value="{ item }">
              <ChptTag v-if="item.key === 'status'" :label="String(item.value)" color="warning" />
              <template v-else>{{ item.value ?? '—' }}</template>
            </template>
          </ChptDescriptions>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="descriptionsSample" />
        </div>
        <ApiTable of="ChptDescriptions" title="Props" :rows="descriptionsProps" />
        <ApiTable of="ChptDescriptions" title="Slots" :rows="descriptionsSlots" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>值是 null／undefined／空字串時顯示 <code>emptyText</code>（預設「—」），
          不會出現空白格讓人以為還沒載入。<code>span</code> 超過 <code>column</code> 時以 column 為上限。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptTimeline ============ -->
    <section id="chpt-timeline" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTimeline 時間軸</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>依時間排列「已經發生的事」—— 工單流程紀錄、設備異常歷程、審核軌跡。
          「接下來要做的步驟」請用 ChptSteps。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTimeline } from '@/components/library'</code>
        </p>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-8">
          <div>
            <h3 class="text-sm font-semibold text-content-secondary mb-3">工單流程</h3>
            <ChptTimeline :items="flowItems" />
          </div>
          <div>
            <h3 class="text-sm font-semibold text-content-secondary mb-3">設備事件（最新在上、圖示節點）</h3>
            <ChptTimeline :items="eventItems" reverse />
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="timelineSample" />
        </div>
        <ApiTable of="ChptTimeline" title="Props" :rows="timelineProps" />
        <ApiTable of="-" title="TimelineItem" :rows="timelineItemRows" />
        <ApiTable of="ChptTimeline" title="Slots" :rows="timelineSlots" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>時間請同時給顯示用的 <code>time</code> 與機器可讀的 <code>datetime</code>（ISO 8601）。
          通往「進行中」節點的連接線會畫成虛線。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptRelativeTime ============ -->
    <section id="chpt-relative-time" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRelativeTime 相對時間</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>留言、通知、日誌、「最後更新」旁邊顯示「3 分鐘前」「2 小時後」「昨天」。會自己更新（全頁共用一個 30 秒的時鐘），
          滑過顯示完整日期時間；超過 7 天改顯示日期。文字由瀏覽器的 <code>Intl.RelativeTimeFormat</code> 依語系產生。
        </p>
        <div class="overflow-x-auto rounded-lg border border-stroke-light" tabindex="0" role="region" aria-label="相對時間示範">
          <table class="w-full min-w-[32rem] text-sm">
            <thead class="bg-surface-secondary text-left text-content-secondary">
              <tr>
                <th scope="col" class="px-3 py-2 font-medium">事件</th>
                <th scope="col" class="px-3 py-2 font-medium">預設</th>
                <th scope="col" class="px-3 py-2 font-medium">numeric="always"</th>
                <th scope="col" class="px-3 py-2 font-medium">maxRelative=0</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-stroke-light">
              <tr v-for="e in rtEvents" :key="e.label">
                <th scope="row" class="px-3 py-2 text-left font-normal text-content-primary">{{ e.label }}</th>
                <td class="px-3 py-2"><ChptRelativeTime :value="e.at" /></td>
                <td class="px-3 py-2"><ChptRelativeTime :value="e.at" numeric="always" /></td>
                <td class="px-3 py-2"><ChptRelativeTime :value="e.at" :max-relative="0" /></td>
              </tr>
            </tbody>
          </table>
        </div>
        <ChptCodeBlock class="mt-6" :code="rtSample" />
        <ApiTable of="ChptRelativeTime" title="Props" :rows="rtProps" />
        <ApiTable of="-" title="工具函式" :rows="rtFns" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>無障礙：</strong>輸出 <code>&lt;time datetime="…"&gt;</code>，機器可讀；文字每 30 秒自動換，但<strong>不</strong>加 <code>aria-live</code>，
          免得一直打斷螢幕閱讀器。分頁在背景時時鐘暫停，切回來立刻更新。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptTree ============ -->
    <section id="chpt-tree" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTree 樹狀清單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>有階層的資料 —— 組織／廠區／產線、料號 BOM、權限設定。
          單選用 <code>v-model</code>，多選勾選用 <code>v-model:checked</code>（父子三態連動），可篩選並高亮。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTree } from '@/components/library'</code>
        </p>

        <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div class="rounded-lg border border-stroke-light p-3">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-content-secondary">單選 + 篩選</h3>
              <ChptInput v-model="treeFilter" placeholder="篩選產線" prefix-icon="search" size="xs" clearable />
            </div>
            <ChptTree v-model="selectedLine" :data="plantTree" :filter-text="treeFilter" default-expand-all aria-label="廠區與產線">
              <template #extra="{ node }">
                <ChptTag v-if="node.status" :label="node.status" :color="node.status === '停機' ? 'danger' : 'success'" size="xs" />
              </template>
            </ChptTree>
            <p class="mt-2 text-xs text-content-tertiary">選取：{{ selectedLine ?? '（無）' }}</p>
          </div>
          <div class="rounded-lg border border-stroke-light p-3">
            <h3 class="mb-2 text-sm font-semibold text-content-secondary">勾選（權限設定）</h3>
            <ChptTree v-model:checked="grantedKeys" :data="permissionTree" checkable :selectable="false" default-expand-all aria-label="權限" />
            <p class="mt-2 text-xs text-content-tertiary break-all">已勾選：{{ grantedKeys.join('、') || '（無）' }}</p>
          </div>
          <div class="rounded-lg border border-stroke-light p-3 md:col-span-2">
            <div class="mb-2 flex items-center justify-between gap-2">
              <h3 class="text-sm font-semibold text-content-secondary">懶載入（展開時才向後端取子節點）</h3>
              <ChptButton size="sm" is-outline @click="lazyTree?.reload('tainan')">重新載入台南廠</ChptButton>
            </div>
            <ChptTree ref="lazyTree" v-model="lazyPick" :data="lazyRoots" :load="loadPlantChildren" aria-label="廠區（懶載入）" @load="(n, c) => (lazyLog = `載入 ${n.label}：${c.length} 筆`)" @load-error="(n) => (lazyLog = `${n.label} 載入失敗`)" />
            <p class="mt-2 text-xs text-content-tertiary">{{ lazyLog || '展開節點看看；「設備區」第一次會失敗，按重試或 → 再載一次。' }}</p>
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="treeSample" />
        </div>
        <ApiTable of="ChptTree" title="Props" :rows="treeProps" />
        <ApiTable of="ChptTree" title="Events" :rows="treeEvents" />
        <ApiTable of="ChptTree" title="Slots / 方法" :rows="treeSlots" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>鍵盤照 WAI-ARIA tree：整棵樹一個 Tab 停駐點，↑↓ 移動、→ 展開／進入子節點、← 收合／回到父節點、
          Home／End、Enter 選取、Space 勾選、Shift + Space（或按住 Shift 點）從上一次勾的到這一列一起勾、* 展開同層、打字跳轉。停用節點不會被勾父節點時一起勾選；
          <code>checked</code> 只含「完整勾選」的節點，部分勾選的父節點用 <code>getHalfCheckedKeys()</code> 取得。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>懶載入：</strong>給 <code>load(node)</code> 後，沒有 <code>children</code>、也沒標 <code>isLeaf</code> 的節點會顯示展開箭頭，
          第一次展開才呼叫 <code>load</code>；回傳空陣列就變成葉節點。失敗時不會自動重打，由使用者按「重試」。
          篩選、<code>expandAll</code> 只看已載入的節點；已勾選的父節點載入後，子節點跟著勾選。
        </p>
        <p class="text-sm text-content-secondary mt-2">
          <strong>節點很多：</strong>直接給就好，展開的超過 100 列時只畫看得到的附近，見<RouterLink class="text-accent underline" to="/docs/guide/best-practices#long-lists">最佳實踐：清單、選單很長時</RouterLink>。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptImage ============ -->
    <section id="chpt-image" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptImage 圖片 / ChptImageViewer 看圖</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>檢驗照片、瑕疵圖、產品圖。固定外框避免版面跳動，載入中顯示骨架、失敗時顯示圖示與替代文字；
          preview 可點開全螢幕檢視（縮放、旋轉、左右切換同一組圖）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptImage, ChptImageViewer } from '@/components/library'</code>
        </p>

        <div class="bg-surface-secondary rounded-lg p-4">
          <p class="mb-2 text-sm text-content-secondary">AOI 瑕疵圖（點圖放大，可用 ← → 切換）</p>
          <div class="flex flex-wrap gap-3">
            <ChptImage
              v-for="img in defectImages"
              :key="img.src"
              :src="img.src"
              :alt="img.alt"
              :width="120"
              :height="90"
              preview
              :preview-src-list="defectImages"
            />
            <ChptImage src="/not-found.png" alt="SMT-02 第 3 片（檔案遺失）" :width="120" :height="90" />
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="imageSample" />
        </div>
        <ApiTable of="ChptImage" title="ChptImage Props" :rows="imageProps" />
        <ApiTable of="ChptImageViewer" title="ChptImageViewer Props / Events" :rows="viewerProps" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>alt 是必填 —— 描述圖片內容（「焊點橋接」），純裝飾的圖傳 <code>alt=""</code>。
          檢視器是模態 dialog：焦點困在裡面、背景不捲動、關閉後回到原本的縮圖；← → 切換、+／− 或滾輪縮放、0 重設、R 旋轉、Esc 關閉，放大後可拖曳移動。用手指時左右滑換張、兩指縮放、點兩下放大點到的地方。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptList ============ -->
    <section id="chpt-list" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptList 清單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>通知、待辦、最近活動這類「一筆一行」的清單。給 <code>items</code>（title / description / extra / avatar）就有預設版面，
          也可以用插槽自己排；<code>hasMore</code> 接「載入更多」，加 <code>infinite</code> 捲到底自動載入。上萬筆請改用 ChptVirtualList。
          用鍵盤按「載入更多」時，載完焦點停在第一筆新的上面，接著往下看，不用從頭找。
        </p>
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <ChptList :items="activities" header="最近活動" :has-more="activities.length < 9" :loading="listLoading" @load-more="loadActivities">
            <template #actions="{ item }">
              <ChptTag :label="item.level" :color="item.level === '警示' ? 'danger' : 'info'" size="xs" />
            </template>
          </ChptList>
          <ChptList :items="machines" :grid="150" :bordered="false" :split="false" size="sm">
            <template #default="{ item }">
              <p class="font-medium text-content-primary">{{ item.name }}</p>
              <p class="text-xs" :class="item.ok ? 'text-success' : 'text-danger'">{{ item.ok ? '運轉中' : '停機' }}</p>
            </template>
          </ChptList>
        </div>
        <ChptCodeBlock class="mt-6" :code="listSample" />
        <ApiTable of="ChptList" title="Props / Events" :rows="listProps" />

        <h3 id="use-infinite-scroll" class="mt-8 mb-2 scroll-mt-24 text-lg font-semibold text-content-primary">搭配 useInfiniteScroll：捲到底自動載下一頁</h3>
        <p class="text-sm text-content-secondary mb-3">
          分頁狀態交給 <code>useInfiniteScroll</code>：頁碼、是否到底（筆數少於 pageSize）、一次只載一頁、失敗停住等重試；
          篩選條件改變時取消進行中的請求、清空並從第一頁重新載入，舊請求晚回來也不會混進新結果。
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-3">
          <ChptSegmented v-model="feedLine" :options="feedLineOptions" aria-label="產線" size="xs" />
          <ChptSwitch v-model="feedFail" label="下一頁模擬失敗" />
        </div>
        <div v-scroll-region="'設備日誌'" class="max-h-80 overflow-y-auto rounded-lg border border-stroke-light" data-infinite-demo>
          <ChptList v-bind="feed.bind.value" :bordered="false" size="sm" infinite show-end>
            <template #default="{ item }">
              <div class="flex items-center gap-3 text-sm">
                <span class="w-12 shrink-0 font-mono text-xs text-content-tertiary">{{ item.time }}</span>
                <span class="min-w-0 flex-1 truncate text-content-primary">{{ item.text }}</span>
              </div>
            </template>
          </ChptList>
        </div>
        <p class="mt-2 text-xs text-content-secondary">已載入 {{ feed.items.value.length }} / {{ feed.total.value ?? '?' }} 筆，第 {{ feed.page.value }} 頁</p>
        <ChptCodeBlock class="mt-4" :code="feedSample" />
        <ApiTable of="-" title="useInfiniteScroll(load, options)" :rows="feedRows" />
      </DocLazy>
    </section>

    <!-- ============ ChptHighlight ============ -->
    <section id="chpt-highlight" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptHighlight 關鍵字標示</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>搜尋結果、表格篩選、日誌、說明文件裡把使用者輸入的字標出來。給 <code>text</code> 與 <code>query</code>，
          符合的部分包成 <code>&lt;mark&gt;</code>。可給多個關鍵字（長的優先）、預設不分大小寫；<code>wholeWord</code> 只在英數字邊界生效，
          中文不受影響。要在表格欄位等地方自己渲染時，直接用純函式 <code>splitHighlight</code>。
        </p>
        <div class="flex flex-wrap items-end gap-x-6 gap-y-3 mb-4">
          <ChptInput v-model="hlQuery" label="搜尋（以空白分隔多個關鍵字）" prefix-icon="search" clearable class="w-full sm:w-72" />
          <ChptSwitch v-model="hlWhole" label="整字比對" />
          <ChptSwitch v-model="hlCase" label="區分大小寫" />
          <ChptSwitch v-model="hlMulti" label="多色" />
        </div>
        <p class="text-xs text-content-tertiary mb-2" aria-live="polite">{{ hlSummary }}</p>
        <ul class="divide-y divide-stroke-light rounded-lg border border-stroke-light text-sm">
          <li v-for="line in hlVisible" :key="line.id" class="flex gap-3 px-3 py-2">
            <span class="shrink-0 font-mono text-xs text-content-tertiary pt-0.5">{{ line.time }}</span>
            <ChptHighlight :text="line.text" :query="hlQuery" split-words :whole-word="hlWhole" :case-sensitive="hlCase" :multicolor="hlMulti" class="min-w-0 break-words text-content-primary" />
          </li>
          <li v-if="!hlVisible.length" class="px-3 py-6 text-center text-content-tertiary">沒有符合的紀錄</li>
        </ul>
        <ChptCodeBlock class="mt-6" :code="hlSample" />
        <ApiTable of="ChptHighlight" title="Props" :rows="hlProps" />
        <ApiTable of="-" title="純函式" :rows="hlFns" />
      </DocLazy>
    </section>

    <!-- ============ ChptQRCode ============ -->
    <section id="chpt-qrcode" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptQRCode QR Code</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>工單、序號標籤、登入連結、報表分享。SVG 繪製任何尺寸都銳利；中文內容以 UTF-8 編碼，掃出來是原文。
          深色模式也維持白底黑碼（很多掃描器讀不了反白的碼）。
        </p>
        <div class="flex flex-wrap items-start gap-6">
          <div class="space-y-2 text-center">
            <ChptQRCode ref="qrRef" :value="qrValue" :size="140" />
            <ChptButton size="sm" is-outline @click="qrRef?.download('wo-qrcode.png')">下載 PNG</ChptButton>
          </div>
          <ChptQRCode value="工單 WO-2609-101｜SMT-02｜回焊爐" :size="140" level="Q" title="工單 WO-2609-101 標籤" />
          <ChptQRCode value="https://example.com/login?token=abc" :size="140" :status="qrExpired ? 'expired' : 'active'" @refresh="qrExpired = false" />
          <div class="w-64">
            <ChptInput v-model="qrValue" label="內容" full-width />
            <ChptSwitch v-model="qrExpired" label="模擬過期" class="mt-3" />
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="qrSample" />
        <ApiTable of="ChptQRCode" title="Props" :rows="qrProps" />
      </DocLazy>
    </section>

    <!-- ============ ChptBarcode ============ -->
    <section id="chpt-barcode" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptBarcode 一維條碼</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>工單、批號、箱號、儲位標籤 —— 大部分掃描槍都讀得到一維條碼，不一定支援 QR Code。
          Code 128（預設）可編完整 ASCII，連續數字自動兩位一組；Code 39 給只吃這種格式的舊系統或標籤機。
          SVG 繪製、模組寬度取整數像素（列印不糊）；白底黑條、左右留靜區，深色模式也不反轉。內容含無法編碼的字元時顯示錯誤，不會畫出掃不出來的條碼。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptBarcode } from '@/components/library'</code>
        </p>
        <div class="flex flex-wrap items-start gap-6">
          <div class="min-w-0 max-w-full space-y-3">
            <ChptBarcode ref="barcodeRef" :value="barcodeValue" :format="barcodeFormat" :check-digit="barcodeFormat === 'code39'" />
            <div class="flex flex-wrap items-center gap-2">
              <ChptSegmented v-model="barcodeFormat" :options="[{ label: 'Code 128', value: 'code128' }, { label: 'Code 39', value: 'code39' }]" aria-label="條碼格式" size="xs" />
              <ChptButton size="sm" is-outline @click="downloadBarcode">下載 SVG</ChptButton>
            </div>
            <ChptInput v-model="barcodeValue" label="內容" class="w-72" />
          </div>
          <!-- 出貨箱標籤：條碼 + QR Code + 文字。印出來的標籤是白紙黑字，深色模式也不翻轉（用 style 而不是主題 class） -->
          <div class="w-[340px] rounded-md border border-stroke-default p-3" style="background: #fff; color: #000" aria-label="出貨箱標籤範例">
            <div class="flex items-start justify-between gap-2 border-b border-black pb-1 text-xs">
              <span class="font-semibold">出貨箱 CARTON</span>
              <span>2026/11/20</span>
            </div>
            <div class="mt-2 flex gap-3">
              <div class="flex-1 text-xs leading-5">
                <div>料號 P/N：<strong>PCB-A12-R3</strong></div>
                <div>數量 QTY：<strong>480</strong></div>
                <div>批號 LOT：<strong>2611A07</strong></div>
              </div>
              <ChptQRCode value="CTN-2611-00172|PCB-A12-R3|480|2611A07" :size="72" />
            </div>
            <ChptBarcode value="CTN-2611-00172" :module-width="1" :height="44" :font-size="12" class="mt-2" />
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="barcodeSample" />
        <ApiTable of="ChptBarcode" title="Props" :rows="barcodeProps" />
        <ApiTable of="ChptBarcode" title="方法（ref）" :rows="barcodeMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptTowerLight ============ -->
    <section id="chpt-tower-light" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTowerLight 三色燈號</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>設備牆、產線看板、機台清單要讓人一眼對到現場的塔燈：紅黃綠（可加藍、白），每一盞可亮、閃爍、快閃，頂端可顯示蜂鳴器。
          只是一般的狀態點，用 <code>ChptBadge</code> 的 dot 就好。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>燈色照實體硬體，不跟主題變；熄滅的燈仍看得到外框，深色模式一樣清楚</li>
          <li>全頁的閃爍對齊同一條時間軸：一面牆幾十台、不同時間變成閃爍的也會同時亮同時暗</li>
          <li>閃爍 1 Hz、快閃 2.5 Hz（低於 WCAG 每秒三次的上限）；「減少動態效果」時不閃，改用虛線外框表示閃爍</li>
          <li>整個元件是一張圖（<code>role="img"</code>），名稱是狀態文字：「SMT-1：紅燈閃爍（異常停機）、蜂鳴器響」</li>
          <li><code>towerLightPreset('alarm')</code> 取得常用狀態（生產、待機、換線、異常、停機、保養、關機）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTowerLight, towerLightPreset } from '@/components/library'</code>
        </p>
        <TowerLightDemo />
        <ChptCodeBlock class="mt-6" :code="towerLightSample" />
        <ApiTable of="ChptTowerLight" title="ChptTowerLight Props" :rows="towerLightProps" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>燈號只是輔助，顏色不能是唯一的資訊 —— 清單裡請另外寫出狀態文字，
          或開 <code>legend</code>。<code>announce</code> 會在狀態改變時報讀（紅燈與蜂鳴器用 assertive），整面牆很多台時只對重要的設備開。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptSevenSegment ============ -->
    <section id="chpt-seven-segment" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSevenSegment 七段顯示器</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>看板、儀表畫面上要遠遠就看得清楚的數字：爐溫、壓力、計數、倒數、節拍、時鐘，
          讓畫面像現場的 LED 儀表。一般報表、卡片上的數字用 <code>ChptStatistic</code>。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>digits</code> 固定位數、靠右對齊：數字跳動時寬度不變；超出位數顯示 <code>----</code>，<code>null</code> / NaN 顯示 <code>-</code></li>
          <li><code>decimals</code> 小數位數、<code>pad="zero"</code> 左邊補 0；小數點畫在前一格右下，<code>:</code> 是冒號（<code>colon-blink</code> 每秒閃，當時鐘用）</li>
          <li>可顯示 0–9 與畫得出來的字母（A b C d E F H L n o P r t U y…），用來顯示錯誤碼 <code>E-01</code>、狀態 <code>OFF</code></li>
          <li>未點亮的段位淡淡顯示（<code>dim</code>）；<code>tone</code> 跟著主題變色，<code>panel</code> 是黑底 LED 面板，<code>blink</code> 整個閃爍（減少動態效果時不閃）</li>
          <li>元件是 <code>role="img"</code>，名稱是 <code>label</code> + 數值 + <code>unit</code>，不唸補齊用的空白</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSevenSegment } from '@/components/library'</code>
        </p>
        <SevenSegmentDemo />
        <ChptCodeBlock class="mt-6" :code="sevenSegmentSample" />
        <ApiTable of="ChptSevenSegment" title="ChptSevenSegment Props" :rows="sevenSegmentProps" />
        <ApiTable of="-" title="formatSegmentValue / parseSegmentText / segmentsFor" :rows="sevenSegmentApi" />
      </DocLazy>
    </section>

    <!-- ============ ChptVerdict ============ -->
    <section id="chpt-verdict" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptVerdict 判定大字</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>檢驗站、測試治具、出貨檢查的「這一件過不過」：整塊綠底 OK、紅底 NG，作業員不用看細節就知道要放行還是隔離，
          下面一行寫原因。整頁的流程結果（送出成功、匯入失敗）用 <code>ChptResult</code>。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li><code>v-model</code>：<code>'ok'</code>、<code>'ng'</code>、<code>'warn'</code>（注意）、<code>'pending'</code>（判定中）、<code>null</code>（待測）</li>
          <li>判定改變時報讀（NG 用 assertive 立即報讀）；<code>sound</code> 播放 useBeep 的 OK / NG 提示音；NG 出現時閃三下（<code>flash</code>，減少動態效果時不閃）</li>
          <li><code>auto-reset</code>（毫秒）：OK / 注意 顯示這麼久後回到待測，換下一件；NG 預設停著，要按「確認」（<code>acknowledge</code>）或由父層改值，<code>auto-reset-ng</code> 讓 NG 也自動清除</li>
          <li><code>text</code> 自訂大字（PASS / FAIL）、<code>label</code> 上方小字（序號、工站）、<code>reason</code> 或預設插槽寫原因；<code>variant="subtle"</code> 淡色底</li>
          <li>大字對報讀器隱藏，改唸「合格 / 不合格」；顏色之外還有圖示與文字，色覺障礙也分得出來</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptVerdict } from '@/components/library'</code>
        </p>
        <VerdictDemo />
        <ChptCodeBlock class="mt-6" :code="verdictSample" />
        <ApiTable of="ChptVerdict" title="ChptVerdict Props / Events" :rows="verdictProps" />
        <p class="text-sm text-content-secondary mt-4">ref 提供 <code>reset()</code>：立即回到待測（送 <code>update:modelValue(null)</code> 與 <code>reset</code>）。</p>
      </DocLazy>
    </section>

    <section id="chpt-order-progress" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptOrderProgress 工單進度</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>產線看板、工站頁面上的「這張工單做到哪了、什麼時候做得完」。大數字顯示良品 / 目標，進度條上不良另外一段，
          下方是良率、剩餘、速率與預計完成時間。速率由元件記下數量變化、算最近 15 分鐘的每小時產出（停機時會往下掉），也可以由後端直接給 <code>rate</code>。
          給交期（<code>due-at</code>）時判斷會不會逾期，給計畫速率（<code>plan-rate</code>）時判斷是否落後，並在進度條上標出「現在應該做到哪」。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptOrderProgress } from '@/components/library'</code>
        </p>
        <OrderProgressDemo />
        <ChptCodeBlock class="mt-6" :code="orderProgressSample" />
        <ApiTable of="ChptOrderProgress" title="Props" :rows="orderProgressProps" />
        <ApiTable of="ChptOrderProgress" title="Events / 方法（ref）" :rows="orderProgressEvents" />
        <ApiTable of="-" title="計算函式" :rows="orderProgressHelpers" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>自動計算的速率只記在這個畫面（重新整理後從頭算，前一分鐘顯示「計算中」）；
          要跨裝置一致或歷史速率，請由後端算好傳 <code>rate</code>。狀態的判斷順序：已完成 → 將逾期 → 落後（低於計畫 90%）→ 正常。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptLotTrace ============ -->
    <section id="chpt-lot-trace" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptLotTrace 批號追溯圖</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>客訴、召回、異常調查。資料是「投入 → 產出」的關係（<code>links: { from, to, qty }</code>）：
          往<strong>上游</strong>追這個批號用了哪些料（找原因），往<strong>下游</strong>找它做成了哪些產品、出給誰（找影響範圍）。
          查詢的批號在中間，上游在左、下游在右；點一個批號會高亮它與查詢批號之間的所有路徑。隔離（hold）與可疑（suspect）批號有標記；
          「清單」檢視是上游、下游各一棵樹。鍵盤：Tab 進入圖形後方向鍵移動、Enter 選取。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptLotTrace.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light space-y-3">
          <div class="flex flex-wrap items-center gap-2 text-sm text-content-secondary">
            <span>查詢批號：</span>
            <ChptSegmented v-model="traceRoot" :options="traceRoots" aria-label="查詢批號" size="xs" />
          </div>
          <ChptLotTrace
            :key="traceRoot"
            v-model:selected="traceSelected"
            :nodes="traceNodes"
            :links="traceLinks"
            :root-id="traceRoot"
            :kinds="traceKinds"
            :default-direction="traceRoot === 'SP-2610-33' ? 'forward' : 'both'"
          />
          <p class="text-sm text-content-secondary" aria-live="polite">選取：<span class="font-mono">{{ traceSelected ?? '（無）' }}</span></p>
        </div>
        <ChptCodeBlock class="mt-6" :code="traceSample" />
        <ApiTable of="ChptLotTrace" title="Props" :rows="traceProps" />
        <ApiTable of="-" title="TraceNode / TraceLink" :rows="traceDataRows" />
        <ApiTable of="ChptLotTrace" title="Events" :rows="traceEvents" />
        <ApiTable of="ChptLotTrace" title="方法（ref）" :rows="traceMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>同一個批號被好幾個產品用到時，在清單檢視會出現在好幾個分支；資料有循環（A 用了 B、B 又用了 A）時只展開一次並標示。
          追溯範圍很大時用 <code>max-depth</code> 限制層數。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSerialRange ============ -->
    <section id="chpt-serial-range" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSerialRange 序號區間管理</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>產品序號、MAC 位址、IMEI 這類「一個號碼只能用一次」的號段管理。每個配發給工單的區間一條橫條：已用、跳號（中間漏掉沒用的號碼）、剩餘；
          上方列出<strong>區間重疊、重複使用、超出配發區間、無法解析</strong>的序號——這些都是出貨後才發現就很難收拾的問題。
          號碼以數值比較，所以位數不同的 A0099 與 A00100 會正確判斷為 99 與 100。下方可以接著配發同前綴的下一段。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptSerialRange.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <ChptSerialRange v-model:allocations="snAllocations" :used="snUsed" title="主機板序號（SN）" :default-size="500" />
        <ChptCodeBlock class="mt-6" :code="snSample" />
        <ApiTable of="ChptSerialRange" title="Props" :rows="snProps" />
        <ApiTable of="-" title="SerialAllocation 與計算函式" :rows="snFns" />
        <ApiTable of="ChptSerialRange" title="Events" :rows="snEvents" />
        <ApiTable of="ChptSerialRange" title="方法（ref）" :rows="snMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptDiffViewer ============ -->
    <section id="chpt-diff-viewer" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDiffViewer 參數比對</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>比對兩組巢狀參數 —— 配方 A / B、機台設定修改前後、兩條線同一台機的參數。
          狀態分為<strong>變更</strong>、<strong>新增</strong>（右邊才有）、<strong>刪除</strong>（左邊才有）、<strong>容許內</strong>（數值差在 <code>tolerance</code> 範圍內）與相同；
          數值顯示差值與百分比。依路徑設定容許差與單位（<code>oven.zones[*].temp</code>、<code>conveyor.*</code>）。
          樹狀顯示，群組摺疊時也標出底下有幾處不同；預設只顯示差異。上方各狀態數量也是篩選，搜尋比對路徑、名稱與值。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDiffViewer } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptDiffViewer
            v-model:only-diff="diffOnly"
            :left="recipeA"
            :right="recipeB"
            left-label="REF-A12 v3（量產）"
            right-label="REF-A12 v4（試產）"
            :tolerances="recipeTolerances"
            :units="recipeUnits"
            :labels="recipeLabels"
            :max-height="480"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="diffSample" />
        <ApiTable of="ChptDiffViewer" title="Props" :rows="diffProps" />
        <ApiTable of="ChptDiffViewer" title="Events" :rows="diffEvents" />
        <ApiTable of="ChptDiffViewer" title="方法（ref）" :rows="diffMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptTextDiff ============ -->
    <section id="chpt-text-diff" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptTextDiff 文字比對</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>作業指導書、規格書、設定檔、Email 範本改版前後的比對（參數表請用上面的 ChptDiffViewer）。
          逐行比對，<strong>修改的行再逐字標出改了哪裡</strong>（中文以字為單位、英數字以單字為單位）；並排 / 合併兩種檢視，寬度不足時自動用合併。
          只顯示變更與前後幾行，其餘摺疊；工具列可跳到上一處 / 下一處變更、切換忽略空白。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptTextDiff } from '@/components/library'</code>
        </p>
        <ChptTextDiff :left="sopV3" :right="sopV4" left-title="SOP-SMT-012 V3（2024-03）" right-title="SOP-SMT-012 V4（2024-05）" :context="2" :max-height="480" />
        <ChptCodeBlock class="mt-6" :code="textDiffSample" />
        <ApiTable of="ChptTextDiff" title="Props" :rows="textDiffProps" />
        <ApiTable of="ChptTextDiff" title="方法（ref）" :rows="textDiffMethods" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>差異非常大（超過約 2000 處）時不再細算，直接顯示整段刪除與新增，避免卡住畫面。
          純函式 <code>diffText(left, right, options)</code> 也可以單獨使用，例如在送出審核前先算出改了幾行。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptAuditTrail ============ -->
    <section id="chpt-audit-trail" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAuditTrail 變更紀錄</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>MES 參數、配方、料號主檔的稽核軌跡（誰在何時把哪個欄位從什麼改成什麼）。依日期分組的時間軸，欄位變更以
          <strong>原值 → 新值</strong>呈現；可依人員、欄位、關鍵字與日期區間篩選。<strong>勾選兩筆</strong>可以比較那兩個時間點的完整內容
          （從變更紀錄推回當時的快照，不需要另外存版本）。<code>revertable</code> 時每個變更與每個版本都有還原按鈕，送出事件由使用端寫回。可匯出 CSV。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptAuditTrail, auditSnapshot } from '@/components/library'</code>
        </p>
        <ChptAuditTrail
          title="配方 R-102 回焊溫度曲線"
          :entries="auditEntries"
          :field-labels="auditFieldLabels"
          :format-value="auditFormat"
          revertable
          now="2026-11-27T10:00:00"
          @revert="(p) => (auditLast = `還原 ${auditFieldLabels[p.change.field]} → ${auditFormat(p.change.from, p.change.field)}`)"
          @revert-version="(p) => (auditLast = `還原到 ${p.entry?.user ?? ''} 的版本：${Object.keys(p.snapshot).length} 個欄位`)"
        />
        <p v-if="auditLast" class="mt-2 text-xs text-content-secondary">最後一個事件：{{ auditLast }}</p>
        <ChptCodeBlock class="mt-6" :code="auditSample" />
        <ApiTable of="ChptAuditTrail" title="Props" :rows="auditProps" />
        <ApiTable of="-" title="AuditEntry / AuditChange" :rows="auditDataRows" />
        <ApiTable of="ChptAuditTrail" title="Events" :rows="auditEvents" />
        <ApiTable of="ChptAuditTrail" title="方法（ref）" :rows="auditMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>版本快照用每個欄位最早一筆變更的「原值」當初始值，再依時間套用之後的「新值」；紀錄不完整（中間有改動沒記到）時快照也會跟著不完整。
          元件不會自己改資料：還原事件給你欄位與要寫回的值（或整個快照），寫回後再把新的紀錄加進 <code>entries</code>。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptRecipeEditor ============ -->
    <section id="chpt-recipe-editor" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRecipeEditor 配方參數編輯</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>設備配方（recipe）的參數修改與送出。參數依群組列出，帶單位與上下限檢查（數字、文字、開關、選項）；
          給了標準配方（<code>golden</code>）就會逐項比較，標出偏離（數字可設容許差 <code>tolerance</code>），可單項或全部套用標準值。
          修改先在草稿上進行，右側列出<strong>原值 → 新值</strong>；<strong>關鍵參數</strong>（<code>critical</code>）要填原因才能儲存。
          儲存時除了新值與變更清單，還會附上一筆可直接放進 <code>ChptAuditTrail</code> 的紀錄 —— 下方的變更紀錄就是這樣接起來的。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptRecipeEditor.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light flex flex-col gap-4">
          <div class="flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="recipeReadonly" label="唯讀" />
            <ChptSwitch v-model="recipeShowGolden" label="比較標準配方" />
          </div>
          <ChptRecipeEditor
            v-model="recipeValues"
            :params="recipeParams"
            :golden="recipeShowGolden ? recipeGolden : null"
            :readonly="recipeReadonly"
            user="王小明"
            target="配方 R-102"
            title="R-102 回焊爐（無鉛 SAC305）"
            @save="(p) => recipeLog.unshift(p.entry)"
          />
          <ChptAuditTrail v-if="recipeLog.length" title="這次示範的變更紀錄" :entries="recipeLog" :format-value="recipeFormat" />
        </div>
        <ChptCodeBlock class="mt-6" :code="recipeSample" />
        <ApiTable of="ChptRecipeEditor" title="Props" :rows="recipeProps" />
        <ApiTable of="-" title="RecipeParam 與工具函式" :rows="recipeDataRows" />
        <ApiTable of="ChptRecipeEditor" title="Events" :rows="recipeEvents" />
        <ApiTable of="ChptRecipeEditor" title="方法（ref）" :rows="recipeMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptPivotTable ============ -->
    <section id="chpt-pivot-table" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPivotTable 樞紐分析表</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>交叉分析 —— 不良數依「線 × 不良代碼」、產量依「日期 × 機台」。把欄位拖到<strong>列</strong>、<strong>欄</strong>、<strong>值</strong>
          （或按欄位旁的「列 / 欄 / 值」；鍵盤也能操作），值可以加總、平均、計數、最小、最大、不重複計數。列可以多層，每一層有小計、可展開收合；
          另有總計欄與總計列。「熱度」依數值深淺上色。目前的設定用 <code>v-model:config</code> 綁定，可以存起來下次還原。下面是 3,000 筆不良紀錄。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPivotTable } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptPivotTable v-model:config="pivotConfig" :data="pivotData" :fields="pivotFields" :max-height="460" filename="不良分析" @cell-click="onPivotCell" />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ pivotClicked || '（點一格看它是哪些條件）' }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="pivotSample" />
        <ApiTable of="ChptPivotTable" title="Props" :rows="pivotProps" />
        <ApiTable of="-" title="PivotField / PivotConfig" :rows="pivotDataRows" />
        <ApiTable of="ChptPivotTable" title="Events" :rows="pivotEvents" />
        <ApiTable of="ChptPivotTable" title="方法（ref）" :rows="pivotMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptOrgChart ============ -->
    <section id="chpt-org-chart" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptOrgChart 組織圖</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>組織架構、產線責任歸屬（誰負責哪一線、哪一站）、簽核層級。節點下方的數字是底下有幾個節點，點一下展開或收合（被點的節點不會跳走）；
          拖曳平移、Ctrl + 滾輪 / 雙指 / 按鈕縮放（手指上下滑是捲動頁面，移動或縮放過之後才是移動圖，按「全部顯示」恢復）；搜尋會自動展開上層並把結果移到畫面中央，Enter 跳下一個。方向鍵沿著樹移動、Enter 選取、空白鍵展開收合。可下載 PNG。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptOrgChart, orgFromFlat } from '@/components/library'</code>
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="orgOrientation" :options="orgOrientations" aria-label="方向" size="xs" />
          <span class="text-xs text-content-secondary">選取：{{ orgSelectedText }}</span>
        </div>
        <ChptOrgChart v-model:selected="orgSelected" :data="orgPlant" :orientation="orgOrientation" :default-expand-depth="2" :height="460" export-name="plant-org" label="廠區組織圖" />
        <h3 class="text-base font-semibold text-content-primary mt-6 mb-2">自訂節點：產線責任歸屬</h3>
        <p class="text-sm text-content-secondary mb-3">用 <code>#node</code> slot 換成自己的卡片（例如顯示線別狀態與人數），版面、展開收合、鍵盤與搜尋照常運作。</p>
        <ChptOrgChart :data="orgLines" orientation="horizontal" :node-width="190" :node-height="56" :gap-y="36" :height="340" :searchable="false" :exportable="false" label="產線責任歸屬" :node-label="orgLineLabel">
          <template #node="{ node, selected }">
            <div class="flex h-full w-full cursor-pointer items-center gap-2 rounded-md border bg-surface-primary pl-2 pr-4" :class="selected ? 'border-accent ring-2 ring-accent' : 'border-stroke-default'">
              <span class="h-8 w-1.5 shrink-0 rounded-full" :class="{ run: 'bg-success-solid', idle: 'bg-warning-solid', down: 'bg-danger-solid' }[node.status] ?? 'bg-stroke-dark'" aria-hidden="true" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium text-content-primary">{{ node.label }}</span>{{ ' ' }}
                <span class="block truncate text-xs text-content-secondary">{{ node.title }}</span>
              </span>{{ ' ' }}
              <span v-if="node.headcount" class="shrink-0 rounded bg-surface-tertiary px-1.5 text-xs tabular-nums text-content-secondary">{{ node.headcount }} 人</span>
            </div>
          </template>
        </ChptOrgChart>
        <ChptCodeBlock class="mt-6" :code="orgSample" />
        <ApiTable of="ChptOrgChart" title="Props" :rows="orgProps" />
        <ApiTable of="-" title="OrgNode" :rows="orgNodeRows" />
        <ApiTable of="ChptOrgChart" title="Events" :rows="orgEvents" />
        <ApiTable of="ChptOrgChart" title="Slots" :rows="orgSlots" />
        <ApiTable of="ChptOrgChart" title="方法（ref）" :rows="orgMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>資料庫常見的平面清單（每筆有 <code>parentId</code>）先用 <code>orgFromFlat(rows)</code> 轉成樹。重複的 id 只取第一次出現的。
          PNG 以預設節點樣式繪製，自訂 slot 的內容不會出現在圖檔裡。上千個節點時建議 <code>default-expand-depth</code> 設 1～2，需要時再展開。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptBomTree ============ -->
    <section id="chpt-bom-tree" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptBomTree BOM 結構</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>多階 BOM 的檢視與備料。用量逐階連乘成「每台用量」，乘上生產數量就是需求；給了庫存就算缺料
          （<code>netting</code> 時先扣半成品庫存：電源模組有 120 個庫存，下階只要補 380 台份），關鍵料標驚嘆號。
          搜尋料號 / 品名 / 位置號會展開到那一層並列出用在哪裡（where-used）；給舊版次（<code>compare</code>）就標出新增、刪除、用量變更。
          ChptLotTrace 追的是「這批用了哪些批」，這裡是「這個產品該用哪些料」。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptBomTree.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="bomCompare" label="與 Rev.A 比對" />
          </div>
          <ChptBomTree
            v-model:build-qty="bomQty"
            :data="bomV2"
            :stock="bomStock"
            :compare="bomCompare ? bomV1 : null"
            title="GW-500 工業閘道器"
            :max-height="520"
            @row-click="(item) => (bomClicked = `${item.partNo} ${item.name ?? ''}`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ bomClicked || '（點一列時顯示）' }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="bomSample" />
        <ApiTable of="ChptBomTree" title="Props" :rows="bomProps" />
        <ApiTable of="ChptBomTree" title="Events" :rows="bomEvents" />
        <ApiTable of="ChptBomTree" title="方法（ref）" :rows="bomMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptEcnCutIn ============ -->
    <section id="chpt-ecn-cut-in" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptEcnCutIn 工程變更切換點</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>工程變更（ECN）把舊料換成新料時，決定舊料怎麼處理、什麼時候開始用新料。每一處舊料（在庫、在製、在途）
          選處置：用完、報廢、重工、退回。選「用完」的舊料依各期需求消耗，<strong>舊料不夠的那一期就是建議切換點</strong>；
          客戶或法規要求某一期起一定要用新料時，設定強制切換期，還沒用完的舊料轉成報廢，損失一目了然。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptEcnCutIn.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <ChptEcnCutIn
          v-model:buckets="ecnBuckets"
          v-model:mandatory="ecnMandatory"
          ecn-no="ECN-2612-031"
          old-part="CAP-100UF-25V"
          new-part="CAP-100UF-35V"
          :periods="ecnPeriods"
          :demand="ecnDemand"
          :unit-cost="12"
          :rework-cost="3"
          :return-credit="0.6"
          currency="TWD"
          unit="顆"
        />
        <ChptCodeBlock class="mt-6" :code="ecnSample" />
        <ApiTable of="ChptEcnCutIn" title="Props" :rows="ecnProps" />
        <ApiTable of="-" title="StockBucket 與 cutInPlan" :rows="ecnFns" />
        <ApiTable of="ChptEcnCutIn" title="Events" :rows="ecnEvents" />
        <ApiTable of="ChptEcnCutIn" title="方法（ref）" :rows="ecnMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptMrpGrid ============ -->
    <section id="chpt-mrp-grid" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMrpGrid 物料需求計畫表</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>單一料號的 MRP 時間分期展開（BOM 展開後每個料號一張）。橫軸是期間，依序算出毛需求、預計到貨、預計在庫、淨需求、
          計畫收料與計畫下單——淨需求依<strong>批量規則</strong>（逐批、固定批量、最小批量與倍數、期間訂購量）開成計畫訂單，再依前置時間往前推到下單期。
          毛需求與預計到貨可以直接改（例如供應商延後到貨），表格立即重算；照前置時間已經來不及下單的需求會標成<strong>逾期下單</strong>，提醒催料或趕工。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptMrpGrid.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。計算函式 <code class="bg-surface-tertiary px-1 py-0.5 rounded">mrpExplode</code> 仍在組件庫，可由 <code class="bg-surface-tertiary px-1 py-0.5 rounded">@/components/library</code> 匯入。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSegmented v-model="mrpRuleKey" :options="mrpRuleOptions" size="sm" aria-label="批量規則" />
        </div>
        <div class="bg-surface-secondary rounded-lg p-3 sm:p-4 border border-stroke-light">
          <ChptMrpGrid
            v-model:gross="mrpGross"
            v-model:scheduled="mrpScheduled"
            :periods="mrpPeriods"
            :on-hand="180"
            :safety-stock="50"
            :lead-time="2"
            :lot-rule="mrpRule"
            part-no="PCB-220A"
            description="主機板（4 層）"
            unit="片"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="mrpSample" />
        <ApiTable of="ChptMrpGrid" title="Props" :rows="mrpProps" />
        <ApiTable of="-" title="LotRule 與 mrpExplode" :rows="mrpFns" />
        <ApiTable of="ChptMrpGrid" title="Events" :rows="mrpEvents" />
        <ApiTable of="ChptMrpGrid" title="方法（ref）" :rows="mrpMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>這是單一料號、單一層的計算：多層 BOM 要把上層的計畫下單（乘以用量）當成下層的毛需求，再逐層展開。
          產能、多來源、替代料都沒有考慮。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSupplierScorecard ============ -->
    <section id="chpt-supplier-scorecard" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSupplierScorecard 供應商評鑑</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>採購與品保的月度 / 季度供應商評鑑。品質用 PPM（或批退率）換算分數、交期用準交率換算，成本與服務直接打分，
          依權重算總分並分成 A / B / C / D 級排名；表格顯示與上期的變化和各期趨勢，<strong>最近兩期都在 C 級以下</strong>的標示「需要改善」，
          是發出改善要求（SCAR）的依據。權重可以即時調整，排名跟著變。點供應商名稱看各期明細。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptSupplierScorecard.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <ChptSupplierScorecard v-model:weights="supWeights" :suppliers="suppliers" title="2026 下半年 主要供應商" />
        <ChptCodeBlock class="mt-6" :code="supSample" />
        <ApiTable of="ChptSupplierScorecard" title="Props" :rows="supProps" />
        <ApiTable of="-" title="SupplierRecord 與計算函式" :rows="supFns" />
        <ApiTable of="ChptSupplierScorecard" title="Events" :rows="supEvents" />
        <ApiTable of="ChptSupplierScorecard" title="方法（ref）" :rows="supMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>某一項沒有資料時（例如新供應商還沒有服務評分），其餘項目的權重依比例放大，不會因為缺資料被扣成 0 分。
          PPM 預設 0 → 100 分、5000 → 0 分，準交率 80% → 0 分、100% → 100 分，可以用 <code>config</code> 調整。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptJsonViewer ============ -->
    <section id="chpt-json-viewer" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptJsonViewer JSON 檢視器</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>看 API 回應、設定檔、設備上報的原始資料。樹狀展開 / 收合、依型別上色；搜尋鍵或值會展開到符合的位置；
          滑過一列可以複製值或路徑（例如 <code>response.data.alarms[1].message</code>）。很長的陣列分段顯示（下面的 <code>hourly</code> 有 160 筆）、
          很長的字串截斷。給 <code>compare</code> 就標出與舊版的差異。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptJsonViewer } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSwitch v-model="jvCompare" label="與上一次回應比對" />
          </div>
          <ChptJsonViewer
            :data="jvData"
            :compare="jvCompare ? jvBefore : undefined"
            :expand-depth="2"
            root-name="response"
            title="GET /api/lines/SMT-3/status"
            :max-height="460"
            @select="({ pathText, value }) => (jvLog = `${pathText || '（根）'}：${typeof value === 'object' && value !== null ? (Array.isArray(value) ? `陣列 ${value.length} 項` : '物件') : String(value)}`)"
          />
          <p class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ jvLog || '（點一列時顯示路徑與值）' }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="jvSample" />
        <ApiTable of="ChptJsonViewer" title="Props" :rows="jvProps" />
        <ApiTable of="ChptJsonViewer" title="Events" :rows="jvEvents" />
        <ApiTable of="ChptJsonViewer" title="方法（ref）" :rows="jvMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>用鍵盤時，<kbd>↑</kbd> <kbd>↓</kbd> 移動、<kbd>→</kbd> 展開、<kbd>←</kbd> 收合或回到上一層、<kbd>Home</kbd> <kbd>End</kbd> 到第一項與最後一項、<kbd>Enter</kbd> 跟點一下一樣、<kbd>C</kbd> 複製值。
          搜尋與 <code>reveal</code> 找到的藏在「還有 N 項」裡時，會自己列到那一項。全部展開上萬項也可以，只畫看得到的附近那幾十列。
        </p>
      </DocLazy>
    </section>

  </div>
</template>

<script setup>
import DocLazy from './_DocLazy.vue'
import { computed, ref, useTemplateRef } from 'vue'
import { ChptStatistic, ChptDescriptions, ChptTimeline, ChptTag, ChptCodeBlock, ChptInput, ChptImage, ChptBarcode, ChptSegmented, ChptButton, ChptSwitch, orgFromFlat, matchesHighlight, countHighlight } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import { lazyDemo } from './docLazy.js'
import SpecGaugeDemo from './_SpecGaugeDemo.vue'
import TowerLightDemo from './_TowerLightDemo.vue'
import SevenSegmentDemo from './_SevenSegmentDemo.vue'
import VerdictDemo from './_VerdictDemo.vue'
import OrderProgressDemo from './_OrderProgressDemo.vue'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptTree = lazyDemo(() => import('@/components/library/ui/ChptTree.vue'))
const ChptList = lazyDemo(() => import('@/components/library/ui/ChptList.vue'))
const ChptRelativeTime = lazyDemo(() => import('@/components/library/ui/ChptRelativeTime.vue'))
const ChptHighlight = lazyDemo(() => import('@/components/library/ui/ChptHighlight.vue'))
const ChptQRCode = lazyDemo(() => import('@/components/library/ui/ChptQRCode.vue'))
const ChptDiffViewer = lazyDemo(() => import('@/components/library/ui/ChptDiffViewer.vue'))
const ChptTextDiff = lazyDemo(() => import('@/components/library/ui/ChptTextDiff.vue'))
const ChptAuditTrail = lazyDemo(() => import('@/components/library/ui/ChptAuditTrail.vue'))
const ChptPivotTable = lazyDemo(() => import('@/components/library/ui/ChptPivotTable.vue'))
const ChptOrgChart = lazyDemo(() => import('@/components/library/ui/ChptOrgChart.vue'))
const ChptJsonViewer = lazyDemo(() => import('@/components/library/ui/ChptJsonViewer.vue'))
const ChptLotTrace = lazyDemo(() => import('@/examples/ChptLotTrace.vue'))
const ChptSerialRange = lazyDemo(() => import('@/examples/ChptSerialRange.vue'))
const ChptRecipeEditor = lazyDemo(() => import('@/examples/ChptRecipeEditor.vue'))
const ChptBomTree = lazyDemo(() => import('@/examples/ChptBomTree.vue'))
const ChptEcnCutIn = lazyDemo(() => import('@/examples/ChptEcnCutIn.vue'))
const ChptMrpGrid = lazyDemo(() => import('@/examples/ChptMrpGrid.vue'))
const ChptSupplierScorecard = lazyDemo(() => import('@/examples/ChptSupplierScorecard.vue'))

// ---- ChptStatistic ----
const statisticSample = `<ChptStatistic title="綜合良率" :value="98.26" :precision="2" suffix="%" :delta="0.35" description="較上週" />

<!-- 越低越好的指標：上升顯示紅色 -->
<ChptStatistic title="不良率" :value="1.74" suffix="%" :delta="0.8" :higher-is-better="false" />

<!-- 數值更新時滾動（減少動態效果時直接跳到新值） -->
<ChptStatistic title="本班產出" :value="output" suffix="pcs" animate :duration="800" />`
const statisticProps = [
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'value', type: 'number | string | null', def: 'null', desc: '數值；字串原樣顯示、null 顯示 —' },
  { name: 'precision', type: 'number', def: '—', desc: '小數位數（遠離零四捨五入）' },
  { name: 'groupSeparator', type: 'boolean', def: 'true', desc: '千分位' },
  { name: 'prefix / suffix', type: 'string', def: "''", desc: '前綴（NT$）／後綴（%、pcs）' },
  { name: 'delta', type: 'number | null', def: 'null', desc: '與前期相比的變化；null 不顯示趨勢' },
  { name: 'deltaSuffix / deltaPrecision', type: 'string / number', def: "'%' / 1", desc: '變化量的單位與小數位數' },
  { name: 'higherIsBetter', type: 'boolean', def: 'true', desc: '數值越高越好；不良率、停機時間請設 false' },
  { name: 'description', type: 'string', def: "''", desc: '趨勢旁的說明（較上週）' },
  { name: 'valueClass', type: 'string', def: "''", desc: '數值的顏色 class（例如 text-danger）' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '尺寸' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '載入中（骨架）' },
  { name: 'animate', type: 'boolean', def: 'false', desc: '數值改變時從舊值滾動到新值；螢幕閱讀器只讀最終值，減少動態效果時直接跳到新值' },
  { name: 'duration', type: 'number', def: '800', desc: '滾動時間（毫秒）' },
]
const statLive = ref({ output: 12840, oee: 86.4, ng: 37 })
function refreshStatLive() {
  const s = statLive.value
  statLive.value = {
    output: s.output + 200 + Math.round(Math.random() * 900),
    oee: Math.round(Math.min(99.9, Math.max(60, s.oee + (Math.random() * 6 - 3))) * 10) / 10,
    ng: s.ng + Math.round(Math.random() * 5),
  }
}
const statisticSlots = [
  { name: 'title / prefix / suffix', params: '—', desc: '覆寫標題、前後綴' },
  { name: 'footer', params: '—', desc: '數值下方的額外內容（例如迷你走勢圖）' },
]

// ---- ChptSpecGauge ----
const specGaugeSample = `import { ChptSpecGauge, specStatus, isSpecNg } from '@/components/library'

<ChptSpecGauge :value="od" :lsl="9.9" :usl="10.1" :target="10" :decimals="2" unit="mm" label="外徑" />

// 送出前用同一個判定
const status = specStatus(od.value, { lsl: 9.9, usl: 10.1 })
if (isSpecNg(status)) openNcr()`
const specGaugeProps = [
  { name: 'value', type: 'number | null', def: 'null', desc: '量測值；null 顯示「未量測」' },
  { name: 'lsl / usl', type: 'number | null', def: 'null', desc: '規格下限 / 上限；可以只給一邊' },
  { name: 'target', type: 'number | null', def: 'null', desc: '目標值，畫出目標線' },
  { name: 'warnBand', type: 'number', def: '0.1', desc: '界限內側多寬算接近界限（公差的比例，最大 0.5）；0 不判定' },
  { name: 'decimals', type: 'number', def: '—', desc: '數值與界限的小數位數' },
  { name: 'unit', type: 'string', def: "''", desc: '單位' },
  { name: 'label', type: 'string', def: "''", desc: '名稱，顯示在左上並放進無障礙名稱' },
  { name: 'showValue', type: 'boolean', def: 'true', desc: '右上顯示數值與判定' },
  { name: 'showLimits', type: 'boolean', def: 'true', desc: '下方顯示 LSL / 目標 / USL' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '色帶粗細' },
]
const specApi = [
  { name: 'specStatus(value, limits, { warnBand })', type: "'ok' | 'warn' | 'low' | 'high' | 'none'", def: '—', desc: '判定；沒有值或沒有規格為 none' },
  { name: 'isSpecNg(status)', type: 'boolean', def: '—', desc: 'low / high 為不合格' },
  { name: 'specDomain(limits, padding)', type: '[number, number]', def: '—', desc: '量表的顯示範圍（規格兩側各留公差的 25%）' },
  { name: 'specTolerance(limits) / normalizeSpec(limits)', type: 'number / 物件', def: '—', desc: '公差寬度；整理規格（去掉非數字、上下限寫反時對調）' },
]

// ---- ChptDescriptions ----
const orderItems = [
  { label: '工單', value: 'WO-2026-0917' },
  { label: '料號', value: 'PCB-A12-R3' },
  { label: '客戶', value: '台灣精密' },
  { label: '投入', value: '1,200 pcs' },
  { label: '產出', value: '1,178 pcs' },
  { label: '交期', value: '2026-10-05' },
  { label: '備註', value: null, span: 3 },
]
const machineItems = [
  { key: 'id', label: '機台', value: 'SMT-L3-02' },
  { key: 'status', label: '狀態', value: '保養中' },
  { key: 'temp', label: '回焊溫度', value: '245 °C' },
  { key: 'speed', label: '輸送速度', value: '0.9 m/min' },
  { key: 'last', label: '上次保養', value: '2026-09-21 08:30', span: 2 },
]
const descriptionsSample = `<ChptDescriptions title="工單資訊" :items="items" :column="3">
  <template #extra><ChptTag label="生產中" color="success" /></template>
</ChptDescriptions>

<ChptDescriptions :items="items" :column="2" bordered label-width="8rem">
  <template #value="{ item }">
    <ChptTag v-if="item.key === 'status'" :label="item.value" />
    <template v-else>{{ item.value }}</template>
  </template>
</ChptDescriptions>

const items = [
  { label: '工單', value: 'WO-2026-0917' },
  { label: '備註', value: null, span: 3 },
]`
const descriptionsProps = [
  { name: 'items', type: 'DescriptionItem[]', def: '—', desc: '{ key?, label, value?, span? }；沒有 key 時用 label 認出是同一項' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'column', type: 'number', def: '3', desc: '一列幾欄（窄螢幕自動一欄）' },
  { name: 'bordered', type: 'boolean', def: 'false', desc: '表格式外框，標籤有底色' },
  { name: 'layout', type: "'horizontal' | 'vertical'", def: "'horizontal'", desc: '標籤與值左右並排或上下堆疊' },
  { name: 'labelWidth', type: 'string', def: "''", desc: '左右並排時標籤的固定寬度，讓值對齊' },
  { name: 'size', type: "'sm' | 'md'", def: "'sm'", desc: '文字大小' },
  { name: 'emptyText', type: 'string', def: "'—'", desc: '值是空的時顯示的文字' },
]
const descriptionsSlots = [
  { name: 'title / extra', params: '—', desc: '標題與右上角操作區' },
  { name: 'value', params: '{ item, index }', desc: '自訂值的呈現' },
]

// ---- ChptTimeline ----
const flowItems = [
  { title: '建立工單', time: '09:02', datetime: '2026-09-28T09:02', content: '王小明 建立', color: 'primary' },
  { title: 'SMT 完成', time: '11:40', datetime: '2026-09-28T11:40', content: '良率 99.2%', color: 'success' },
  { title: 'AOI 異常', time: '13:15', datetime: '2026-09-28T13:15', content: '3 片偏移，已重工', color: 'warning', current: true },
  { title: '最終檢驗', pending: true },
]
const eventItems = [
  { title: '開機', time: '08:00', icon: 'power_settings_new', color: 'success' },
  { title: '溫度過高警報', time: '10:12', icon: 'warning', color: 'danger', content: '回焊區 3 超過 260 °C' },
  { title: '保養完成', time: '14:30', icon: 'build', color: 'info' },
]
const timelineSample = `<ChptTimeline :items="[
  { title: '建立工單', time: '09:02', datetime: '2026-09-28T09:02', color: 'primary' },
  { title: 'AOI 異常', time: '13:15', content: '3 片偏移', color: 'warning', current: true },
  { title: '最終檢驗', pending: true },
]" />`
const timelineProps = [
  { name: 'items', type: 'TimelineItem[]', def: '—', desc: '節點（見下表）' },
  { name: 'reverse', type: 'boolean', def: 'false', desc: '反轉順序（最新的在最上面）' },
]
const timelineItemRows = [
  { name: 'key', type: 'string | number', def: '看內容', desc: '識別值：資料更新後靠它認出是同一個節點' },
  { name: 'title / content', type: 'string', def: '—', desc: '標題與內容' },
  { name: 'time / datetime', type: 'string', def: '—', desc: '顯示用時間／機器可讀時間（ISO 8601）' },
  { name: 'color', type: "'primary' | 'success' | 'warning' | 'danger' | 'info' | 'neutral'", def: "'primary'", desc: '節點顏色' },
  { name: 'hollow / icon', type: 'boolean / string', def: '—', desc: '空心節點／以圖示取代圓點' },
  { name: 'pending / current', type: 'boolean', def: 'false', desc: '進行中（旋轉節點、虛線）／目前節點（aria-current）' },
]
const timelineSlots = [
  { name: 'dot', params: '{ item, index }', desc: '自訂節點' },
  { name: 'content', params: '{ item, index }', desc: '自訂內容' },
]

// ---- ChptRelativeTime ----
const rtBase = Date.now()
const rtDay = (offset, h, m = 0) => {
  const d = new Date(rtBase)
  d.setDate(d.getDate() + offset)
  d.setHours(h, m, 0, 0)
  return d.getTime()
}
const rtEvents = [
  { label: '剛送出的留言', at: rtBase - 20_000 },
  { label: 'AOI 異常', at: rtBase - 5 * 60_000 },
  { label: '換線完成', at: rtBase - 3 * 3_600_000 },
  { label: '昨天的保養', at: rtDay(-1, 8, 30) },
  { label: '上週的 8D 報告', at: rtDay(-9, 14) },
  { label: '下次校驗（未來）', at: rtBase + 2 * 3_600_000 },
]
const rtSample = `<ChptRelativeTime :value="comment.createdAt" />

<!-- 一律相對時間、不顯示日期 -->
<ChptRelativeTime :value="lastSync" :max-relative="0" />

// 自己組字串（例如放進表格匯出或通知）
import { formatRelativeTime, useNow } from '@/components/library'
const now = useNow()   // 全頁共用的時鐘，30 秒一跳
const text = computed(() => formatRelativeTime(row.updatedAt, { now: now.value, locale: 'zh-TW' }))`
const rtProps = [
  { name: 'value', type: 'Date | number | string | null', def: 'null', desc: '時間（毫秒或 ISO 字串）；無效時顯示 fallback' },
  { name: 'now', type: 'Date | number | string | null', def: 'null', desc: '固定的「現在」（伺服器時間校正、測試）；不給時自動更新' },
  { name: 'maxRelative', type: 'number', def: '7 天（毫秒）', desc: '相差超過這麼多改顯示日期；0 為一律相對時間' },
  { name: 'numeric', type: "'auto' | 'always'", def: "'auto'", desc: 'auto：「昨天」「明天」；always：「1 天前」' },
  { name: 'dateFormat', type: 'Intl.DateTimeFormatOptions', def: "{ dateStyle: 'medium' }", desc: '改顯示日期時的格式' },
  { name: 'showTitle', type: 'boolean', def: 'true', desc: '滑過時顯示完整日期時間' },
  { name: 'fallback', type: 'string', def: "'—'", desc: '時間無效時的文字' },
]
const rtFns = [
  { name: 'formatRelativeTime(value, options?)', type: 'string', def: '—', desc: 'options：now / locale / numeric / maxRelative / justNow / dateFormat' },
  { name: 'relativeTimeParts(value, now?)', type: '{ unit, value }', def: '—', desc: '單位（now / minute / hour / day / week / month / year）與有號數值' },
  { name: 'formatAbsoluteTime(value, locale?, options?)', type: 'string', def: '—', desc: '完整日期時間' },
  { name: 'useNow()', type: 'Readonly<Ref<number>>', def: '—', desc: '全頁共用的時鐘（30 秒一跳），卸載時自動退訂' },
]

// ---- ChptTree ----
const treeFilter = ref('')
const selectedLine = ref(null)
const plantTree = [
  {
    key: 'hsinchu', label: '新竹廠', icon: 'factory',
    children: [
      { key: 'hc-smt', label: 'SMT 區', children: [
        { key: 'hc-smt-1', label: 'SMT Line 1', status: '運轉' },
        { key: 'hc-smt-2', label: 'SMT Line 2', status: '停機' },
      ] },
      { key: 'hc-aoi', label: 'AOI 區', children: [{ key: 'hc-aoi-1', label: 'AOI Line 1', status: '運轉' }] },
    ],
  },
  {
    key: 'taichung', label: '台中廠', icon: 'factory',
    children: [
      { key: 'tc-smt-1', label: 'SMT Line 1', status: '運轉' },
      { key: 'tc-test', label: '測試區（建置中）', disabled: true },
    ],
  },
]
const grantedKeys = ref(['report-view'])
const permissionTree = [
  { key: 'report', label: '報表', children: [
    { key: 'report-view', label: '檢視' },
    { key: 'report-export', label: '匯出' },
  ] },
  { key: 'order', label: '工單', children: [
    { key: 'order-view', label: '檢視' },
    { key: 'order-edit', label: '編輯' },
    { key: 'order-delete', label: '刪除（需主管）', disabled: true },
  ] },
  { key: 'admin', label: '系統管理' },
]
const treeSample = `<ChptTree v-model="lineKey" :data="plants" :filter-text="keyword" default-expand-all aria-label="產線">
  <template #extra="{ node }"><ChptTag :label="node.status" /></template>
</ChptTree>

<ChptTree v-model:checked="granted" :data="permissions" checkable :selectable="false" />

<!-- 懶載入：沒有 children 的節點展開時才呼叫 load -->
<ChptTree :data="[{ key: 'hsinchu', label: '新竹廠' }]" :load="(node) => api.get(\`/plants/\${node.key}/children\`)" />

const plants = [
  { key: 'hsinchu', label: '新竹廠', children: [{ key: 'l1', label: 'SMT Line 1' }] },
]`
const treeProps = [
  { name: 'data', type: 'TreeNode[]', def: '—', desc: '{ key, label, children?, disabled?, icon?, ...自訂欄位 }' },
  { name: 'modelValue', type: 'string | number | null', def: 'null', desc: '單選的節點 key（v-model）' },
  { name: 'selectable', type: 'boolean', def: 'true', desc: '可以點選節點' },
  { name: 'checkable', type: 'boolean', def: 'false', desc: '顯示勾選框（v-model:checked）' },
  { name: 'checked', type: 'Key[]', def: '[]', desc: '完整勾選的節點 key（含父節點）' },
  { name: 'expanded', type: 'Key[]', def: '—', desc: '展開的節點（v-model:expanded；不給時自己管理）' },
  { name: 'defaultExpandAll', type: 'boolean', def: 'false', desc: '預設全部展開' },
  { name: 'filterText', type: 'string', def: "''", desc: '篩選：顯示符合的節點與祖先、自動展開、高亮' },
  { name: 'indent / size', type: "number / 'sm' | 'md'", def: "20 / 'md'", desc: '每層縮排（px）／列高' },
  { name: 'ariaLabel / emptyText', type: 'string', def: '—', desc: '樹的名稱（給報讀器）／沒有資料時的文字' },
  { name: 'load', type: '(node) => Promise<TreeNode[]>', def: '—', desc: '懶載入：展開沒有 children 的節點時取得子節點；不需要展開的節點標 isLeaf: true' },
]
const treeEvents = [
  { name: 'update:modelValue / select', params: '(key) / (node)', desc: '選取節點' },
  { name: 'update:checked / check', params: '(keys) / (node, checked, keys)', desc: '勾選變更' },
  { name: 'update:expanded / expand', params: '(keys) / (node, expanded)', desc: '展開變更' },
  { name: 'load / load-error', params: '(node, children) / (node, error)', desc: '懶載入完成／失敗' },
]
const treeSlots = [
  { name: '#label', params: '{ node, level }', desc: '自訂節點文字' },
  { name: '#extra', params: '{ node, level }', desc: '節點右側（狀態標籤、操作按鈕）' },
  { name: 'expandAll / collapseAll', params: '()', desc: '全部展開／收合（ref 方法）' },
  { name: 'getCheckedNodes / getHalfCheckedKeys', params: '()', desc: '勾選的節點／部分勾選的父節點 key（ref 方法）' },
  { name: 'reload / getNode', params: '(key)', desc: '丟掉節點已載入的子節點（展開中就重新載入）／依 key 找節點，含懶載入回來的（ref 方法）' },
]

// 懶載入示範：模擬後端，延遲 600ms；「設備區」第一次失敗
const lazyTree = ref(null)
const lazyPick = ref(null)
const lazyLog = ref('')
const lazyRoots = [
  { key: 'hsinchu', label: '新竹廠', icon: 'factory' },
  { key: 'tainan', label: '台南廠', icon: 'factory' },
  { key: 'hq', label: '總部（沒有產線）', icon: 'apartment', isLeaf: true },
]
let equipFailed = false
function loadPlantChildren(node) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (node.key === 'hsinchu') resolve([{ key: 'hc-smt', label: 'SMT 區' }, { key: 'hc-equip', label: '設備區' }, { key: 'hc-wh', label: '倉庫', isLeaf: true }])
      else if (node.key === 'tainan') resolve([{ key: `tn-${Date.now()}`, label: `組裝區（${new Date().toLocaleTimeString('zh-TW')} 載入）`, isLeaf: true }])
      else if (node.key === 'hc-equip' && !equipFailed) {
        equipFailed = true
        reject(new Error('timeout'))
      } else if (node.key === 'hc-equip') resolve([{ key: 'eq-1', label: '迴焊爐 RF-01', isLeaf: true }, { key: 'eq-2', label: 'AOI-02', isLeaf: true }])
      else resolve(['Line 1', 'Line 2', 'Line 3'].map((l) => ({ key: `${node.key}-${l}`, label: `${node.label} ${l}`, isLeaf: true })))
    }, 600)
  })
}

// ---- ChptImage ----
/** 示範用的圖：就地產生 SVG，文檔站離線也看得到 */
function demoImage(label, hue) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
<rect width="640" height="480" fill="hsl(${hue} 35% 22%)"/>
<g stroke="hsl(${hue} 60% 60%)" stroke-width="6" fill="none" opacity=".7">
<rect x="80" y="90" width="200" height="120" rx="8"/><rect x="360" y="90" width="200" height="120" rx="8"/>
<path d="M180 210v90h280v-90"/><circle cx="320" cy="360" r="42"/></g>
<circle cx="320" cy="300" r="26" fill="none" stroke="#f87171" stroke-width="5"/>
<text x="32" y="450" font-family="sans-serif" font-size="30" fill="#fff">${label}</text></svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
const defectImages = [
  { src: demoImage('#1 焊點橋接', 210), alt: 'SMT-01 第 1 片：焊點橋接' },
  { src: demoImage('#2 元件偏移', 160), alt: 'SMT-01 第 2 片：元件偏移' },
  { src: demoImage('#3 缺件', 30), alt: 'SMT-01 第 3 片：缺件' },
]
const imageSample = `<ChptImage :src="url" alt="SMT-01 第 1 片：焊點橋接" :width="120" :height="90" preview />

<!-- 一組圖：預覽時可左右切換 -->
<ChptImage v-for="img in photos" :key="img.src" v-bind="img" preview :preview-src-list="photos" />

<!-- 單獨使用檢視器 -->
<ChptImageViewer v-model:open="open" v-model:index="i" :images="photos" />`
const imageProps = [
  { name: 'src / alt', type: 'string', def: '—', desc: '圖片網址與替代文字（alt 必填；裝飾圖傳空字串）' },
  { name: 'width / height', type: 'number | string', def: '—', desc: '外框大小（數字 = px）' },
  { name: 'fit', type: "'cover' | 'contain' | 'fill' | 'none' | 'scale-down'", def: "'cover'", desc: 'object-fit' },
  { name: 'lazy', type: 'boolean', def: 'true', desc: 'loading="lazy"' },
  { name: 'rounded', type: "'none' | 'sm' | 'md' | 'lg' | 'full'", def: "'md'", desc: '圓角' },
  { name: 'preview / previewSrcList', type: 'boolean / (string | { src, alt })[]', def: 'false / []', desc: '點擊放大；可切換的整組圖' },
  { name: 'Events', type: 'load / error / preview(index)', def: '—', desc: '載入完成、失敗、開啟預覽' },
  { name: '#error', type: 'slot', def: '—', desc: '自訂載入失敗的內容' },
]
const viewerProps = [
  { name: 'open', type: 'boolean', def: 'false', desc: 'v-model:open' },
  { name: 'images', type: '(string | { src, alt })[]', def: '—', desc: '要看的圖' },
  { name: 'index', type: 'number', def: '0', desc: 'v-model:index：目前第幾張。正在看時前面多了幾張，還是看同一張，並送出它新的位置' },
  { name: 'loop / thumbnails', type: 'boolean', def: 'true / true', desc: '頭尾循環／下方縮圖列' },
  { name: 'minScale / maxScale', type: 'number', def: '0.25 / 8', desc: '縮放範圍' },
  { name: 'Events', type: 'update:open / update:index / close', def: '—', desc: '' },
]

// ===== ChptList =====
const levels = ['資訊', '警示']
const makeActivity = (i) => ({
  id: i,
  title: ['SMT-01 換線完成', 'AOI 誤判率上升', '回焊爐溫度恢復', 'ICT 治具更換', '錫膏批號變更'][i % 5],
  description: `${8 + (i % 9)}:${String((i * 7) % 60).padStart(2, '0')} · ${['王小明', '陳建宏', '李佩珊'][i % 3]}`,
  extra: `${i * 3 + 2} 分鐘前`,
  level: levels[i % 3 === 1 ? 1 : 0],
})
const activities = ref([0, 1, 2].map(makeActivity))
const listLoading = ref(false)
function loadActivities() {
  listLoading.value = true
  setTimeout(() => {
    const n = activities.value.length
    activities.value = [...activities.value, ...[n, n + 1, n + 2].map(makeActivity)]
    listLoading.value = false
  }, 600)
}
const machines = ['SMT-01', 'SMT-02', 'AOI-01', 'ICT-01', 'FCT-02', 'Reflow-1'].map((name, i) => ({ id: name, name, ok: i !== 4 }))
const listSample = `<ChptList :items="activities" header="最近活動" :has-more="hasMore" :loading="loading" @load-more="fetchMore">
  <template #actions="{ item }"><ChptTag :label="item.level" size="xs" /></template>
</ChptList>

<!-- 格狀卡片 -->
<ChptList :items="machines" :grid="150">
  <template #default="{ item }">{{ item.name }}</template>
</ChptList>`
const listProps = [
  { name: 'items / itemKey', type: 'T[] / string', def: "[] / 'id'", desc: '資料；預設版面讀 avatar / title / description / extra' },
  { name: 'header / footer', type: 'string（或插槽）', def: "''", desc: '標題列 / 頁尾' },
  { name: 'loading', type: 'boolean', def: 'false', desc: '沒有資料時顯示骨架；已有資料時在底部顯示載入中（清單不會閃掉）' },
  { name: 'hasMore / infinite', type: 'boolean', def: 'false', desc: '載入更多按鈕；infinite 為捲到底自動載入' },
  { name: 'grid', type: 'number', def: '—', desc: '格狀排列，每張卡的最小寬度（px）' },
  { name: 'bordered / split / size / emptyText', type: '—', def: 'true / true / md / locale', desc: '外框、分隔線、內距、空狀態文字' },
  { name: '@load-more', type: 'event', def: '—', desc: '按下載入更多或捲到底' },
  { name: 'loadMoreText', type: 'string', def: "'載入更多'", desc: '「載入更多」按鈕的文字' },
  { name: 'error', type: 'unknown', def: '—', desc: '載入失敗：底部顯示「載入失敗・重試」（第一頁就失敗時在中間），infinite 不再自動載入' },
  { name: 'showEnd', type: 'boolean', def: 'false', desc: '沒有下一頁時顯示「已經到底了，共 N 筆」' },
]

// ---- useInfiniteScroll ----
import { vScrollRegion } from '@/components/library/shared/scrollRegion'
import { useInfiniteScroll } from '@/components/library'
const feedLine = ref('SMT-L1')
const feedLineOptions = ['SMT-L1', 'SMT-L3', 'DIP-L2'].map((v) => ({ label: v, value: v }))
const feedFail = ref(false)
const FEED_EVENTS = ['回焊爐溫度正常', '吸嘴更換完成', '錫膏回溫 4 小時', '首件檢驗 OK', 'AOI 誤判複判', '換線開始', '換線完成', '料架缺料警示']
const feed = useInfiniteScroll(
  async (page, { signal }) => {
    await new Promise((resolve, reject) => {
      const timer = setTimeout(resolve, 500)
      signal.addEventListener('abort', () => {
        clearTimeout(timer)
        reject(new DOMException('aborted', 'AbortError'))
      })
    })
    if (feedFail.value && page > 1) throw new Error('503')
    const total = feedLine.value === 'DIP-L2' ? 23 : 57
    const start = (page - 1) * 15
    const items = Array.from({ length: Math.max(0, Math.min(15, total - start)) }, (_, i) => {
      const n = start + i
      return { id: `${feedLine.value}-${n}`, time: `${String(8 + Math.floor(n / 6)).padStart(2, '0')}:${String((n * 10) % 60).padStart(2, '0')}`, text: `${feedLine.value} ${FEED_EVENTS[n % FEED_EVENTS.length]}（#${n + 1}）` }
    })
    return { items, total }
  },
  { pageSize: 15, watch: feedLine },
)
const feedSample = `const feed = useInfiniteScroll(
  (page, { signal }) => api.logs({ line: line.value, page, size: 20 }, { signal }), // 回傳陣列或 { items, hasMore, total }
  { pageSize: 20, watch: line }, // 產線改變：清空並從第一頁重新載入
)

<div class="max-h-96 overflow-y-auto">
  <ChptList v-bind="feed.bind.value" infinite show-end />
</div>`
const feedRows = [
  { name: 'load(page, { signal })', type: 'Promise<T[] | { items, hasMore?, total? }>', def: '—', desc: '載一頁；把 signal 交給 fetch 以便取消' },
  { name: 'pageSize', type: 'number', def: '—', desc: '每頁筆數；拿到的比這個少就算到底（沒給時 0 筆才算）' },
  { name: 'initialPage / immediate', type: 'number / boolean', def: '1 / true', desc: '第一頁的頁碼（有些 API 從 0）/ 建立時馬上載第一頁' },
  { name: 'watch', type: 'WatchSource | WatchSource[]', def: '—', desc: '改變時取消、清空並重新載入（篩選、搜尋字）' },
  { name: 'items / page / total', type: 'Ref', def: '—', desc: '已載入的資料 / 最後載入的頁碼 / 總筆數（API 有給時）' },
  { name: 'loading / error / done / empty', type: 'Ref', def: '—', desc: '載入中 / 最後的錯誤 / 沒有下一頁 / 到底且一筆都沒有' },
  { name: 'loadMore() / retry() / reset()', type: 'Promise<boolean>', def: '—', desc: '載下一頁（載入中回傳同一個 Promise）/ 失敗後重載同一頁 / 清空重來' },
  { name: 'bind', type: 'ComputedRef', def: '—', desc: 'items、loading、hasMore、error、onLoadMore，直接 v-bind 到 ChptList' },
]

// ---- ChptHighlight ----
const hlQuery = ref('回焊 SMT')
const hlWhole = ref(false)
const hlCase = ref(false)
const hlMulti = ref(true)
const hlLines = [
  { id: 1, time: '08:02', text: 'SMT-L3 回焊爐第 5 區溫度 251 °C，超出上限 248 °C' },
  { id: 2, time: '08:05', text: 'SMT-L1 錫膏印刷機換線完成，首件檢驗 OK' },
  { id: 3, time: '08:17', text: 'smt-l3 回焊爐溫度恢復正常（245 °C）' },
  { id: 4, time: '08:40', text: 'AOI 偵測 SMTX 治具編號讀取失敗，請確認條碼' },
  { id: 5, time: '09:12', text: '插件線 DIP-2 波焊錫爐液位偏低' },
  { id: 6, time: '09:30', text: 'SPC 管制圖：回焊峰值溫度連續 7 點上升' },
]
const hlOpts = computed(() => ({ splitWords: true, wholeWord: hlWhole.value, caseSensitive: hlCase.value }))
const hlVisible = computed(() => hlLines.filter((l) => matchesHighlight(l.text, hlQuery.value, hlOpts.value)))
const hlSummary = computed(() => {
  if (!hlQuery.value.trim()) return `共 ${hlLines.length} 筆`
  const hits = hlVisible.value.reduce((n, l) => n + countHighlight(l.text, hlQuery.value, hlOpts.value), 0)
  return `${hlVisible.value.length} 筆紀錄、${hits} 處符合`
})
const hlSample = `<ChptHighlight :text="row.message" :query="keyword" split-words />

<!-- 多個關鍵字、每個關鍵字不同顏色 -->
<ChptHighlight :text="note" :query="['回焊', '錫膏']" multicolor />

<!-- 自己渲染（例如表格欄位裡要加連結） -->
import { splitHighlight, matchesHighlight } from '@/components/library'
const rows = computed(() => logs.filter((l) => matchesHighlight(l.text, keyword.value, { splitWords: true })))
splitHighlight(text, keyword, { splitWords: true })
// → [{ text: 'SMT-L3 ', match: false, keyword: -1 }, { text: '回焊', match: true, keyword: 0 }, ...]`
const hlProps = [
  { name: 'text', type: 'string | number | null', def: "''", desc: '原文' },
  { name: 'query', type: 'string | string[] | null', def: "''", desc: '關鍵字；陣列為多個關鍵字，長的優先標示' },
  { name: 'splitWords', type: 'boolean', def: 'false', desc: '字串 query 以空白拆成多個關鍵字（搜尋框常用）' },
  { name: 'caseSensitive', type: 'boolean', def: 'false', desc: '區分大小寫' },
  { name: 'wholeWord', type: 'boolean', def: 'false', desc: '整字比對：關鍵字的英數字端不可緊接英數字（SPC 不標 SPCX）；中文那一側不受限' },
  { name: 'tone', type: "'warning' | 'accent' | 'success' | 'danger' | 'info' | 'bold'", def: "'warning'", desc: '標示顏色；bold 只加粗不上底色' },
  { name: 'multicolor', type: 'boolean', def: 'false', desc: '每個關鍵字輪流用不同顏色' },
  { name: 'markClass', type: 'string', def: "''", desc: '自訂 <mark> 的 class（取代 tone / multicolor）' },
  { name: 'tag', type: 'string', def: "'span'", desc: '外層元素；ref 可讀 count（標示了幾處）' },
]
const hlFns = [
  { name: 'splitHighlight(text, query, options?)', type: 'HighlightPart[]', def: '—', desc: '依關鍵字切段：{ text, match, keyword }；keyword 是第幾個關鍵字（不符合為 -1）' },
  { name: 'countHighlight(text, query, options?)', type: 'number', def: '—', desc: '符合幾處' },
  { name: 'matchesHighlight(text, query, options?)', type: 'boolean', def: '—', desc: '是否含任一關鍵字；沒有關鍵字時為 true，可直接過濾清單' },
  { name: 'options', type: '{ caseSensitive?, wholeWord?, splitWords? }', def: '—', desc: '與元件同名 props 相同' },
]

// ===== ChptQRCode =====
// ---- ChptBarcode ----
const barcodeRef = useTemplateRef('barcodeRef')
const barcodeValue = ref('WO-2611-0042')
const barcodeFormat = ref('code128')
function downloadBarcode() {
  const svg = barcodeRef.value?.toSVG()
  if (!svg) return
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${barcodeValue.value}.svg`
  a.click()
  URL.revokeObjectURL(url)
}
const barcodeSample = `<ChptBarcode value="WO-2611-0042" />
<ChptBarcode value="CTN-2611-00172" :module-width="1" :height="44" />
<!-- 只吃 Code 39 的標籤機：加 mod 43 檢查碼 -->
<ChptBarcode value="LOT2611A07" format="code39" check-digit />`
const barcodeProps = [
  { name: 'value', type: 'string', def: '—', desc: '要編碼的內容' },
  { name: 'format', type: "'code128' | 'code39'", def: "'code128'", desc: 'Code 128：完整 ASCII、自動切換字集；Code 39：大寫英數與 - . 空白 $ / + %（小寫自動轉大寫）' },
  { name: 'moduleWidth', type: 'number', def: '2', desc: '一個窄模組的寬度（px，取整數）；標籤列印建議 2 以上' },
  { name: 'height', type: 'number', def: '60', desc: '條的高度（px）' },
  { name: 'quietZone', type: 'number', def: '10', desc: '左右靜區（模組數）；太窄掃描槍會找不到起點' },
  { name: 'showText / text', type: 'boolean / string', def: 'true / 內容', desc: '在條碼下方顯示文字；自訂顯示的文字' },
  { name: 'fontSize / textGap', type: 'number', def: '14 / 4', desc: '文字大小；條與文字的間距（px）' },
  { name: 'color / background', type: 'string', def: "'#000000' / '#ffffff'", desc: '條與背景的顏色（請維持深條淺底）' },
  { name: 'padding', type: 'number', def: '0', desc: '外框留白（px）' },
  { name: 'checkDigit', type: 'boolean', def: 'false', desc: 'Code 39 加上 mod 43 檢查碼（顯示在文字最後）' },
]
// ---- ChptLotTrace ----
const traceKinds = {
  material: { label: '原料' },
  wip: { label: '半成品' },
  product: { label: '成品' },
  shipment: { label: '出貨' },
}
const traceNodes = [
  { id: 'PCB-R3-2609A', label: 'PCB-R3-2609A', kind: 'material', sublabel: '板廠 A' },
  { id: 'IC-7731-L22', label: 'IC-7731-L22', kind: 'material', sublabel: 'MCU' },
  { id: 'RES-0402-R88', label: 'RES-0402-R88', kind: 'material', sublabel: '電阻料捲' },
  { id: 'SP-2610-33', label: 'SP-2610-33', kind: 'material', sublabel: '錫膏', status: 'suspect' },
  { id: 'PCBA-2611-A07', label: 'PCBA-2611-A07', kind: 'wip', sublabel: 'SMT 一線' },
  { id: 'PCBA-2611-A09', label: 'PCBA-2611-A09', kind: 'wip', sublabel: 'SMT 二線' },
  { id: 'HSG-2610-12', label: 'HSG-2610-12', kind: 'material', sublabel: '外殼' },
  { id: 'FG-2611-0042', label: 'FG-2611-0042', kind: 'product', sublabel: '控制器 C12' },
  { id: 'FG-2611-0051', label: 'FG-2611-0051', kind: 'product', sublabel: '控制器 C12', status: 'hold' },
  { id: 'DN-88120', label: 'DN-88120', kind: 'shipment', sublabel: '客戶 甲' },
  { id: 'DN-88131', label: 'DN-88131', kind: 'shipment', sublabel: '客戶 乙' },
]
const traceLinks = [
  { from: 'PCB-R3-2609A', to: 'PCBA-2611-A07', qty: 480, unit: 'pcs' },
  { from: 'IC-7731-L22', to: 'PCBA-2611-A07', qty: 480, unit: 'pcs' },
  { from: 'RES-0402-R88', to: 'PCBA-2611-A07', qty: 9600, unit: 'pcs' },
  { from: 'SP-2610-33', to: 'PCBA-2611-A07', qty: 1.2, unit: 'kg' },
  { from: 'SP-2610-33', to: 'PCBA-2611-A09', qty: 0.8, unit: 'kg' },
  { from: 'PCB-R3-2609A', to: 'PCBA-2611-A09', qty: 320, unit: 'pcs' },
  { from: 'PCBA-2611-A07', to: 'FG-2611-0042', qty: 480, unit: 'pcs' },
  { from: 'HSG-2610-12', to: 'FG-2611-0042', qty: 480, unit: 'pcs' },
  { from: 'PCBA-2611-A09', to: 'FG-2611-0051', qty: 320, unit: 'pcs' },
  { from: 'FG-2611-0042', to: 'DN-88120', qty: 300, unit: 'pcs' },
  { from: 'FG-2611-0042', to: 'DN-88131', qty: 180, unit: 'pcs' },
]
const traceRoots = [
  { label: '成品 FG-2611-0042（客訴）', value: 'FG-2611-0042' },
  { label: '錫膏 SP-2610-33（可疑料）', value: 'SP-2610-33' },
]
const traceRoot = ref('FG-2611-0042')
const traceSelected = ref(null)
const traceSample = `<ChptLotTrace
  v-model:selected="selected"
  :nodes="nodes"
  :links="links"
  root-id="FG-2611-0042"
  :kinds="{ material: { label: '原料' }, wip: { label: '半成品' }, product: { label: '成品' } }"
/>

// nodes：[{ id: 'SP-2610-33', label: 'SP-2610-33', kind: 'material', sublabel: '錫膏', status: 'suspect' }, ...]
// links：[{ from: 'SP-2610-33', to: 'PCBA-2611-A07', qty: 1.2, unit: 'kg' }, ...]  // from 投入 → to 產出`
const traceProps = [
  { name: 'nodes / links', type: 'TraceNode[] / TraceLink[]', def: '—', desc: '批號與「投入 → 產出」關係' },
  { name: 'rootId', type: 'string', def: '—', desc: '查詢的批號（放在中間）' },
  { name: 'selected', type: 'string | null', def: 'null', desc: '選取的批號（v-model:selected）；高亮它與查詢批號之間的路徑' },
  { name: 'defaultDirection', type: "'backward' | 'forward' | 'both'", def: "'both'", desc: '預設追溯方向（工具列可切換）' },
  { name: 'defaultView', type: "'graph' | 'list'", def: "'graph'", desc: '預設檢視方式（工具列可切換）' },
  { name: 'maxDepth', type: 'number', def: 'Infinity', desc: '最多追幾層' },
  { name: 'kinds', type: 'Record<string, { label, color? }>', def: '{}', desc: '種類名稱與顏色（node.kind）；沒給顏色時依序用圖表色' },
  { name: 'showQty', type: 'boolean', def: 'true', desc: '連線上顯示用量' },
]
const traceDataRows = [
  { name: 'TraceNode.id / label', type: 'string', def: '—', desc: '批號／顯示名稱' },
  { name: 'TraceNode.kind / sublabel', type: 'string', def: '—', desc: '種類（顏色）／第二行小字' },
  { name: 'TraceNode.status', type: "'normal' | 'hold' | 'suspect'", def: '—', desc: '隔離（紅框、HOLD）／可疑（虛線黃框）' },
  { name: 'TraceLink.from / to', type: 'string', def: '—', desc: '投入的批號 → 產出的批號' },
  { name: 'TraceLink.qty / unit', type: 'number / string', def: '—', desc: '用量（連線上與清單裡顯示）' },
]
const traceEvents = [
  { name: 'update:selected', params: '(id: string | null)', desc: '選取改變' },
  { name: 'node-click', params: '(node: TraceNode)', desc: '點選（或 Enter）一個批號' },
]
const traceMethods = [{ name: 'select(id)', type: '(id: string | null) => void', desc: '選取某個批號；null 取消選取' }]

// ---- ChptTowerLight ----
const towerLightSample = `<ChptTowerLight
  :state="{ red: 'blink' }"
  :meanings="{ red: '異常停機', yellow: '待料 / 換線', green: '生產中' }"
  buzzer
  legend="active"
  label="SMT-1"
/>

<!-- 清單裡：一排圓點 -->
<ChptTowerLight :state="towerLightPreset(m.status)" orientation="horizontal" size="sm" :label="m.name" />`
const towerLightProps = [
  { name: 'state', type: "{ red?, yellow?, green?, blue?, white? }: 'off' | 'on' | 'blink' | 'fast' | boolean", def: '{}', desc: '各燈狀態；true 等同 on，沒寫的熄滅' },
  { name: 'lamps', type: "TowerLightColor[]", def: "['red', 'yellow', 'green']", desc: '由上而下有哪些燈' },
  { name: 'meanings', type: 'Partial<Record<TowerLightColor, string>>', def: '{}', desc: '每盞燈代表什麼（圖例與報讀用）' },
  { name: 'buzzer', type: 'boolean', def: 'false', desc: '蜂鳴器響（頂蓋變紅並閃動）' },
  { name: 'legend', type: "'none' | 'active' | 'all'", def: "'none'", desc: '圖例：不顯示／只列亮著的／全部' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '尺寸' },
  { name: 'orientation', type: "'vertical' | 'horizontal'", def: "'vertical'", desc: 'vertical 塔燈；horizontal 一排圓點（表格、清單）' },
  { name: 'label', type: 'string', def: "'燈號'", desc: '設備名稱，放進無障礙名稱' },
  { name: 'announce', type: 'boolean', def: 'false', desc: '狀態改變時報讀' },
]

// ---- ChptSevenSegment ----
const sevenSegmentSample = `<!-- 爐溫：固定 4 位、1 位小數，超過上限時變紅閃爍 -->
<ChptSevenSegment :value="temp" :digits="4" :decimals="1" unit="°C" label="爐溫"
  :tone="temp > 250 ? 'danger' : 'success'" :blink="temp > 250" panel />

<!-- 時鐘 -->
<ChptSevenSegment :value="hhmm" colon-blink :size="64" />

<!-- 錯誤碼 -->
<ChptSevenSegment value="E-01" tone="danger" />`
const sevenSegmentProps = [
  { name: 'value', type: 'number | string | null', def: 'null', desc: "數值或文字（'12:34'、'E-01'）；null / NaN 顯示 '-'" },
  { name: 'digits', type: 'number', def: '—', desc: '固定位數（不含小數點、冒號），靠右對齊；超出時顯示全部 -' },
  { name: 'decimals', type: 'number', def: '—', desc: '數字的小數位數' },
  { name: 'pad', type: "'blank' | 'zero'", def: "'blank'", desc: '位數不足時左邊補空白或 0' },
  { name: 'size', type: 'number', def: '48', desc: '高度（px）' },
  { name: 'tone', type: "'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info'", def: "'neutral'", desc: '顏色（跟著主題）' },
  { name: 'color', type: 'string', def: "''", desc: '自訂 CSS 顏色，優先於 tone' },
  { name: 'dim', type: 'boolean', def: 'true', desc: '顯示未點亮的段位' },
  { name: 'italic', type: 'boolean', def: 'true', desc: '斜體（實體 LED 的樣子）' },
  { name: 'panel', type: 'boolean', def: 'false', desc: '黑底面板（不跟主題變）' },
  { name: 'blink', type: 'boolean', def: 'false', desc: '整個閃爍（1 Hz）；減少動態效果時不閃' },
  { name: 'colonBlink', type: 'boolean', def: 'false', desc: '冒號每秒閃一次' },
  { name: 'unit', type: 'string', def: "''", desc: '單位，顯示在右下並放進無障礙名稱' },
  { name: 'label', type: 'string', def: "''", desc: '無障礙名稱的前綴（例如「爐溫」）' },
]
const sevenSegmentApi = [
  { name: 'formatSegmentValue(value, { digits, decimals, pad })', type: 'string', def: '—', desc: '元件實際顯示的文字（對齊、補位、超出時 ----）' },
  { name: 'parseSegmentText(text)', type: 'SegmentCell[]', def: '—', desc: "文字 → 顯示格；'.' 併到前一格、':' 是冒號格" },
  { name: 'segmentsFor(char) / SEGMENT_FONT', type: 'number / Record', def: '—', desc: '字元的段位遮罩（bit 0 = a … bit 6 = g）；畫不出來的字為 0' },
]

const orderProgressSample = `<ChptOrderProgress
  title="WO-2612-0451"
  subtitle="外殼 A 款 · IM-03"
  unit="pcs"
  :target="order.qty"
  :good="counts.good"
  :ng="counts.ng"
  :plan-rate="120"
  :started-at="order.startedAt"
  :due-at="order.dueAt"
  @complete="onOrderDone"
/>`
const orderProgressProps = [
  { name: 'target / good / ng', type: 'number', def: '— / — / 0', desc: '目標 / 良品 / 不良數量' },
  { name: 'title / subtitle', type: 'string', def: "''", desc: '標題（工單號）/ 副標（品名、機台）' },
  { name: 'unit', type: 'string', def: "''", desc: '單位' },
  { name: 'rate', type: 'number | null', def: 'null', desc: '每小時產出；不給時由數量變化自動計算' },
  { name: 'windowMinutes', type: 'number', def: '15', desc: '自動計算速率時看最近幾分鐘' },
  { name: 'planRate', type: 'number | null', def: 'null', desc: '計畫速率（每小時）：低於 90% 顯示落後' },
  { name: 'startedAt', type: 'number | string | Date', def: 'null', desc: '開工時間；與 planRate 一起在進度條上標出應有的位置' },
  { name: 'dueAt', type: 'number | string | Date', def: 'null', desc: '交期：預計完成超過時顯示「將逾期」' },
  { name: 'showNg', type: 'boolean', def: 'true', desc: '顯示不良數、良率與進度條上的不良段' },
  { name: 'size', type: "'md' | 'lg'", def: "'md'", desc: '大小（lg 給看板）' },
  { name: 'announce', type: 'boolean', def: 'true', desc: '達到目標時報讀' },
  { name: 'numberLocale', type: 'string', def: '目前語系', desc: '數字千分位格式' },
]
const orderProgressEvents = [
  { name: 'complete', type: '()', def: '—', desc: '良品達到目標（從未達到變成達到時送一次）' },
  { name: 'status', type: "(status: 'done' | 'late' | 'behind' | 'onTrack' | 'unknown')", def: '—', desc: '狀態改變' },
  { name: 'resetRate()', type: '() => void', def: '—', desc: '清除速率紀錄（換工單、數量重設時）' },
]
const orderProgressHelpers = [
  { name: 'productionRate(samples, windowMs)', type: 'number | null', def: '—', desc: '由累計數量的取樣點算每小時產出' },
  { name: 'estimateFinish(remaining, rate, now)', type: 'number | null', def: '—', desc: '預計完成時間（epoch 毫秒）' },
  { name: 'orderStatus({ remaining, rate, eta, dueAt, planRate })', type: 'OrderStatus', def: '—', desc: '已完成 / 將逾期 / 落後 / 正常 / 計算中' },
  { name: 'orderProgress({ target, good, ng })', type: '{ done, remaining, ratio, yield }', def: '—', desc: '數量摘要' },
]
const verdictSample = `<ChptVerdict
  v-model="verdict"
  :label="'SN ' + serial"
  :reason="reason"
  :auto-reset="3000"
  acknowledge
  sound
  size="lg"
  @acknowledge="moveToNgBin"
/>

// 量測完成後
verdict.value = inSpec ? 'ok' : 'ng'
reason.value = \`外徑 \${od} mm\``
const verdictProps = [
  { name: 'v-model', type: "'ok' | 'ng' | 'warn' | 'pending' | null", def: 'null', desc: '判定；null 為待測' },
  { name: 'text', type: 'string', def: "''", desc: '自訂大字（不給時依判定顯示 OK / NG / 注意…）' },
  { name: 'reason', type: 'string', def: "''", desc: '判定原因或量測值（也可以用預設插槽）' },
  { name: 'label', type: 'string', def: "''", desc: '上方小字：序號、工站、品名' },
  { name: 'size', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '尺寸；lg 的大字隨畫面寬度縮放' },
  { name: 'variant', type: "'solid' | 'subtle'", def: "'solid'", desc: '整塊實心色 / 淡色底' },
  { name: 'icon', type: 'boolean', def: 'true', desc: '顯示圖示' },
  { name: 'announce', type: 'boolean', def: 'true', desc: '判定改變時報讀（NG 為 assertive）' },
  { name: 'sound', type: 'boolean', def: 'false', desc: '判定改變時播放提示音' },
  { name: 'flash', type: 'boolean', def: 'true', desc: 'NG 出現時閃三下' },
  { name: 'auto-reset', type: 'number', def: '0', desc: 'OK / 注意 顯示多久後回到待測（毫秒，0 不自動）' },
  { name: 'auto-reset-ng', type: 'boolean', def: 'false', desc: 'NG 也依 auto-reset 自動清除' },
  { name: 'acknowledge', type: 'boolean', def: 'false', desc: 'NG 時顯示「確認」按鈕，按下後回到待測' },
  { name: '@change', type: '(value) => void', def: '—', desc: '判定改變（含回到待測）' },
  { name: '@reset', type: '() => void', def: '—', desc: '自動或手動回到待測' },
  { name: '@acknowledge', type: '() => void', def: '—', desc: '按下 NG 的「確認」' },
]

const barcodeMethods = [{ name: 'toSVG()', type: '() => string', desc: '目前條碼的 SVG 原始碼（列印、下載用）；無法編碼時為空字串' }]

const qrRef = useTemplateRef('qrRef')
const qrValue = ref('https://example.com/wo/2609-101')
const qrExpired = ref(true)
const qrSample = `<ChptQRCode :value="url" :size="160" />
<ChptQRCode :value="loginUrl" :status="expired ? 'expired' : 'active'" @refresh="renew" />

qrRef.value.download('label.png')   // 下載 PNG`
const qrProps = [
  { name: 'value', type: 'string', def: '—', desc: '內容（支援中文；上限約 2.9KB）' },
  { name: 'size / margin', type: 'number', def: '160 / 2', desc: '邊長 px；四周留白模組數' },
  { name: 'level', type: "'L'|'M'|'Q'|'H'", def: "'M'", desc: '容錯等級；有 icon 時自動用 H' },
  { name: 'color / bgColor', type: 'string', def: '黑 / 白', desc: '顏色；兩者要有足夠對比才掃得出來' },
  { name: 'icon / iconRatio', type: 'string / number', def: "'' / 0.22", desc: '中央 Logo' },
  { name: 'status / expiredText', type: "'active'|'expired'|'loading'", def: "'active'", desc: '過期時顯示重新產生（@refresh）' },
  { name: 'title', type: 'string', def: '「QR Code：內容」', desc: '螢幕閱讀器唸的名稱' },
  { name: 'ref: toDataURL(scale) / download(filename)', type: '—', def: '—', desc: '輸出 PNG' },
  { name: 'bordered', type: 'boolean', def: 'true', desc: '外框' },
  { name: '@refresh', type: 'event', def: '—', desc: 'status 為 expired 時按「重新產生」' },
]
// ---- ChptSerialRange ----
const snAllocations = ref([
  { id: 'r1', prefix: 'MB26', start: 1, end: 500, width: 5, workOrder: 'WO-2611-01' },
  { id: 'r2', prefix: 'MB26', start: 501, end: 1000, width: 5, workOrder: 'WO-2611-02' },
  { id: 'r3', prefix: 'MB26', start: 950, end: 1200, width: 5, workOrder: 'WO-2612-01（補單）' },
])
const snUsed = [
  ...Array.from({ length: 500 }, (_, i) => i + 1).filter((n) => ![37, 212, 213, 388].includes(n)),
  ...Array.from({ length: 320 }, (_, i) => i + 501),
  ...Array.from({ length: 80 }, (_, i) => i + 950),
].map((n) => `MB26${String(n).padStart(5, '0')}`)
snUsed.push('MB2600120', 'MB2600505', 'MB2601500', 'MB26-ERR')
const snSample = `<ChptSerialRange
  v-model:allocations="ranges"   // [{ id, prefix: 'MB26', start: 1, end: 500, width: 5, workOrder? }]
  :used="usedSerials"            // ['MB2600001', 'MB2600002', …]
  :default-size="500"
  @allocate="(range) => api.reserveSerials(range)"
/>`
const snProps = [
  { name: 'allocations', type: 'SerialAllocation[]', def: '—', desc: '配發區間（v-model:allocations）' },
  { name: 'used', type: 'string[]', def: '[]', desc: '已使用的序號' },
  { name: 'defaultSize', type: 'number', def: '1000', desc: '配發下一段的預設數量' },
  { name: 'previewLimit', type: 'number', def: '6', desc: '問題清單每項最多列出幾個序號' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不能配發' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const snFns = [
  { name: 'SerialAllocation', type: '{ id, prefix, start, end, width?, workOrder? }', def: '—', desc: 'width 是數字部分補零的位數' },
  { name: 'parseSerial(sn) / formatSerial(prefix, num, width?)', type: '→ { prefix, num, width } | null / string', def: '—', desc: '拆成前綴與結尾數字；組回序號' },
  { name: 'checkSerialRanges(allocations, used)', type: '→ { ranges, overlaps, invalid, duplicates, outOfRange, unparsable }', def: '—', desc: 'ranges 是每個區間的已用、跳號、剩餘' },
  { name: 'nextSerialRange(allocations, prefix, size)', type: '→ { start, end }', def: '—', desc: '同前綴下一段可配發的區間' },
]
const snEvents = [
  { name: 'update:allocations', params: '(allocations)', desc: '配發新區間後的清單' },
  { name: 'allocate', params: '(allocation)', desc: '配發的新區間' },
]
const snMethods = [{ name: 'check()', type: '() => SerialCheck', desc: '檢查結果' }]

// ---- ChptAuditTrail ----
const auditLast = ref('')
const auditFieldLabels = { peak: '峰值溫度', soak: '恆溫時間', speed: '輸送速度', n2: '氮氣保護', approved: '核准' }
const auditFormat = (v, f) => {
  if (v === null || v === undefined || v === '') return '（空）'
  if (f === 'peak') return `${v} °C`
  if (f === 'soak') return `${v} 秒`
  if (f === 'speed') return `${v} cm/min`
  if (typeof v === 'boolean') return v ? '是' : '否'
  return String(v)
}
const auditEntries = [
  { id: 'e1', at: '2026-11-20T09:12:00', user: '林工程師', action: 'create', target: '配方 R-102', changes: [{ field: 'peak', to: 245 }, { field: 'soak', to: 90 }, { field: 'speed', to: 80 }, { field: 'n2', to: false }] },
  { id: 'e2', at: '2026-11-24T14:30:00', user: '林工程師', action: 'update', target: '配方 R-102', changes: [{ field: 'peak', from: 245, to: 250 }, { field: 'soak', from: 90, to: 75 }], note: 'BGA 空焊改善：提高峰值、縮短恆溫' },
  { id: 'e3', at: '2026-11-25T08:05:00', user: '陳經理', action: 'update', target: '配方 R-102', changes: [{ field: 'approved', from: false, to: true }], note: '試產 200 片 X-ray 無空焊，核准' },
  { id: 'e4', at: '2026-11-26T16:42:00', user: '王組長', action: 'update', target: '配方 R-102', changes: [{ field: 'speed', from: 80, to: 75 }, { field: 'n2', from: false, to: true }] },
  { id: 'e5', at: '2026-11-27T09:20:00', user: '林工程師', action: 'update', target: '配方 R-102', changes: [{ field: 'peak', from: 250, to: 248 }], note: '零件廠商建議峰值上限 248 °C' },
]
const auditSample = `<ChptAuditTrail
  :entries="entries"
  :field-labels="{ peak: '峰值溫度', soak: '恆溫時間' }"
  :format-value="(v, field) => field === 'peak' ? \`\${v} °C\` : String(v ?? '（空）')"
  revertable
  @revert="({ change }) => save(change.field, change.from)"
  @revert-version="({ snapshot }) => saveAll(snapshot)"
/>

const entries = [
  { id: 'e1', at: '2026-11-20T09:12:00', user: '林工程師', action: 'create', target: '配方 R-102',
    changes: [{ field: 'peak', to: 245 }, { field: 'soak', to: 90 }] },
  { id: 'e2', at: '2026-11-24T14:30:00', user: '林工程師', action: 'update',
    changes: [{ field: 'peak', from: 245, to: 250 }], note: 'BGA 空焊改善' },
]

// 某一筆之後的完整內容：auditSnapshot(entries, 'e2') → { peak: 250, soak: 90 }`
const auditProps = [
  { name: 'entries', type: 'AuditEntry[]', def: '—', desc: '紀錄（順序不拘，依時間由新到舊顯示）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'fieldLabels', type: 'Record<string, string>', def: '{}', desc: '欄位 key → 顯示名稱（變更本身有 label 時以 label 為準）' },
  { name: 'formatValue', type: '(value, field) => string', def: '—', desc: '值的顯示方式；不給時空值顯示「（空）」、布林顯示是 / 否、日期顯示 YYYY-MM-DD HH:mm、物件顯示 JSON' },
  { name: 'revertable', type: 'boolean', def: 'false', desc: '顯示還原按鈕（送出 revert / revert-version）' },
  { name: 'compare', type: 'boolean', def: 'true', desc: '可勾選兩筆比較版本' },
  { name: 'pageSize', type: 'number', def: '50', desc: '一次顯示幾筆，其餘按「顯示更多」' },
  { name: 'maxHeight', type: 'number', def: '—', desc: '時間軸最大高度（px），超過時捲動' },
  { name: 'now', type: 'number | string | Date', def: '現在', desc: '判斷「今天 / 昨天」用' },
  { name: 'filename', type: 'string', def: "'audit-trail'", desc: '匯出 CSV 的檔名（不含副檔名）' },
]
const auditDataRows = [
  { name: 'AuditEntry', type: '{ id, at, user, action?, target?, changes?, note? }', def: '—', desc: "action：'create' | 'update' | 'delete' 或自訂文字；at：epoch ms、ISO 字串或 Date" },
  { name: 'AuditChange', type: '{ field, label?, from?, to? }', def: '—', desc: '新增時通常只有 to' },
]
const auditEvents = [
  { name: 'revert', params: '({ entry, change })', desc: '還原單一欄位：把 change.field 改回 change.from' },
  { name: 'revert-version', params: '({ entry, snapshot })', desc: '還原整個版本：snapshot 是那一筆之後的完整欄位值' },
]
const auditMethods = [
  { name: 'snapshot(id)', type: '(id: string | null) => Record<string, unknown>', desc: '某一筆之後的完整欄位值（null：初始狀態）' },
  { name: 'compareWith(a, b)', type: '(a: string, b: string) => void', desc: '設定要比較的兩筆紀錄' },
  { name: 'exportCsv(filename?)', type: '(filename?: string) => void', desc: '匯出目前篩選後的紀錄（每個欄位變更一列）' },
]

// ---- ChptTextDiff ----
const sopV3 = `SOP-SMT-012 錫膏印刷作業
1. 目的：確保錫膏印刷品質穩定。
2. 適用範圍：SMT-1、SMT-2 線。
3. 作業前準備
3.1 錫膏自冷藏取出，回溫 4 小時以上。
3.2 錫膏攪拌 3 分鐘。
3.3 確認鋼板編號與工單一致。
4. 印刷參數
4.1 印刷速度 40 mm/s。
4.2 刮刀壓力 6 kg。
4.3 脫模速度 0.5 mm/s。
5. 品質檢查
5.1 每 2 小時目檢一次印刷狀況。
5.2 發現少錫、連錫立即停線通知工程師。
6. 清潔
6.1 每印刷 10 片擦拭鋼板一次。
6.2 下班前以酒精清潔鋼板。
7. 記錄
7.1 填寫印刷作業記錄表。
8. 附件
8.1 印刷作業記錄表（QR-SMT-012-01）。
9. 異常處理
9.1 鋼板堵孔：停機清潔後首片確認。
9.2 錫膏過期：隔離並通知物料單位。
9.3 刮刀磨損：更換後記錄於設備履歷。
10. 相關文件
10.1 SMT 製程管制計畫。
10.2 錫膏管理辦法。
10.3 鋼板管理辦法。`
const sopV4 = `SOP-SMT-012 錫膏印刷作業
1. 目的：確保錫膏印刷品質穩定。
2. 適用範圍：SMT-1、SMT-2、SMT-3 線。
3. 作業前準備
3.1 錫膏自冷藏取出，回溫 4 小時以上。
3.2 錫膏攪拌 3 分鐘。
3.3 確認鋼板編號與工單一致。
4. 印刷參數
4.1 印刷速度 45 mm/s。
4.2 刮刀壓力 6 kg。
4.3 脫模速度 0.5 mm/s。
5. 品質檢查
5.1 每片經 SPI 檢查錫膏厚度，結果上傳 MES。
5.2 發現少錫、連錫立即停線通知工程師。
6. 清潔
6.1 每印刷 8 片擦拭鋼板一次。
6.2 下班前以酒精清潔鋼板。
7. 記錄
7.1 填寫印刷作業記錄表。
8. 附件
8.1 印刷作業記錄表（QR-SMT-012-01）。
8.2 SPI 判定標準（QR-SMT-012-02）。
9. 異常處理
9.1 鋼板堵孔：停機清潔後首片確認。
9.2 錫膏過期：隔離並通知物料與品保單位。
9.3 刮刀磨損：更換後記錄於設備履歷。
10. 相關文件
10.1 SMT 製程管制計畫。
10.2 錫膏管理辦法。
10.3 鋼板管理辦法。`
const textDiffSample = `<ChptTextDiff
  :left="previous.content"
  :right="current.content"
  :left-title="\`V\${previous.version}\`"
  :right-title="\`V\${current.version}\`"
  :max-height="480"
/>

// 只要數字：送審前算出改了幾行
import { diffText, diffStats } from '@/components/library'
const { added, removed, changed } = diffStats(diffText(oldText, newText, { ignoreWhitespace: true }))`
const textDiffProps = [
  { name: 'left / right', type: 'string', def: '—', desc: '修改前 / 修改後的文字' },
  { name: 'leftTitle / rightTitle', type: 'string', def: "'修改前' / '修改後'", desc: '兩邊的標題（例如版本號）' },
  { name: 'mode', type: "'auto' | 'split' | 'unified'", def: "'auto'", desc: '並排 / 合併；auto 在寬度 640px 以上並排。工具列可再切換' },
  { name: 'context', type: 'number', def: '3', desc: '變更前後保留幾行，其餘摺疊；-1 不摺疊' },
  { name: 'ignoreWhitespace', type: 'boolean', def: 'false', desc: '預設忽略空白（行首尾、空白多寡）；工具列可切換' },
  { name: 'ignoreCase', type: 'boolean', def: 'false', desc: '忽略英文大小寫' },
  { name: 'wrap', type: 'boolean', def: 'true', desc: '長行自動換行；false 時水平捲動' },
  { name: 'maxHeight', type: 'number | string', def: '—', desc: '內容區最大高度，超過時捲動' },
  { name: 'toolbar', type: 'boolean', def: 'true', desc: '顯示工具列' },
  { name: 'label', type: 'string', def: "'文字比對'", desc: '整個區塊的無障礙名稱' },
]
const textDiffMethods = [
  { name: 'next()', params: '—', desc: '跳到下一處變更（焦點移到該列）' },
  { name: 'prev()', params: '—', desc: '跳到上一處變更' },
]

// ---- ChptDiffViewer ----
const recipeA = {
  product: 'PCB-A12',
  revision: 3,
  oven: { profile: 'SAC305-std', conveyorSpeed: 85, zones: [{ temp: 150 }, { temp: 175 }, { temp: 190 }, { temp: 220 }, { temp: 245 }], nitrogen: true },
  printer: { squeegeePressure: 6.5, speed: 40, separation: { speed: 1.5, distance: 2 }, cleanEvery: 5 },
  mounter: { nozzles: ['N1', 'N2', 'N3'], vacuumLimit: -60, placementOffset: { x: 0, y: 0 } },
  aoi: { program: 'A12-R3', falseCallLimit: 3 },
}
const recipeB = {
  product: 'PCB-A12',
  revision: 4,
  oven: { profile: 'SAC305-lowvoid', conveyorSpeed: 82, zones: [{ temp: 150 }, { temp: 176 }, { temp: 192 }, { temp: 228 }, { temp: 247 }], nitrogen: true },
  printer: { squeegeePressure: 6.5, speed: 35, separation: { speed: 1.5, distance: 2 } },
  mounter: { nozzles: ['N1', 'N2', 'N3', 'N4'], vacuumLimit: -60, placementOffset: { x: 0.02, y: 0 } },
  aoi: { program: 'A12-R4', falseCallLimit: 3, ignoreFiducial: true },
}
const recipeTolerances = { 'oven.zones[*].temp': 2, 'mounter.placementOffset.*': 0.05 }
const recipeUnits = { 'oven.zones[*].temp': '°C', 'oven.conveyorSpeed': 'cm/min', 'printer.squeegeePressure': 'kg', 'printer.speed': 'mm/s', 'mounter.vacuumLimit': 'kPa', 'mounter.placementOffset.*': 'mm' }
const recipeLabels = { 'oven.conveyorSpeed': '輸送帶速度', 'printer.squeegeePressure': '刮刀壓力', 'printer.speed': '印刷速度', 'printer.cleanEvery': '每幾片擦網', 'aoi.falseCallLimit': '誤判上限（%）' }
const diffOnly = ref(true)
const diffSample = `<ChptDiffViewer
  v-model:only-diff="onlyDiff"
  :left="recipeV3"
  :right="recipeV4"
  left-label="v3（量產）"
  right-label="v4（試產）"
  :tolerances="{ 'oven.zones[*].temp': 2 }"
  :units="{ 'oven.zones[*].temp': '°C' }"
  :labels="{ 'oven.conveyorSpeed': '輸送帶速度' }"
/>`
const diffProps = [
  { name: 'left / right', type: 'ParamValue', def: '—', desc: '兩邊的參數（物件、陣列可巢狀）' },
  { name: 'leftLabel / rightLabel', type: 'string', def: '語系', desc: '欄位標題' },
  { name: 'tolerance', type: 'number', def: '0', desc: '數值的容許差（絕對值），差在範圍內算「容許內」' },
  { name: 'tolerances', type: 'Record<string, number>', def: '—', desc: "依路徑的容許差；* 對任何一段、[*] 對任何 index、結尾 .* 對底下所有路徑" },
  { name: 'units', type: 'Record<string, string>', def: '—', desc: '依路徑的單位（規則同 tolerances）' },
  { name: 'labels', type: 'Record<string, string>', def: '—', desc: '完整路徑 → 顯示名稱（顯示在路徑下方，也可搜尋）' },
  { name: 'v-model:onlyDiff', type: 'boolean', def: 'true', desc: '只顯示有差異的（包含容許內）' },
  { name: 'searchable', type: 'boolean', def: 'true', desc: '顯示搜尋框' },
  { name: 'maxHeight', type: 'number', def: '0', desc: '最大高度（px），超過時捲動（標題列固定）' },
  { name: 'defaultExpandDepth', type: 'number', def: 'Infinity', desc: '預設展開幾層' },
  { name: 'label', type: 'string', def: '語系', desc: '表格名稱（螢幕閱讀器）' },
]
const diffEvents = [{ name: 'update:onlyDiff', params: '(value: boolean)', desc: '切換「只顯示差異」' }]
const diffMethods = [
  { name: 'expandAll() / collapseAll()', type: '() => void', desc: '全部展開 / 摺疊' },
  { name: 'rows', type: 'DiffRow[]', desc: '比對結果（含相同的列）：{ path, left, right, status, delta?, pct? }' },
]
// ---- ChptJsonViewer ----
const jvData = {
  status: 200,
  requestId: 'req_7f3a9c21',
  data: {
    line: 'SMT-3',
    shift: { name: '早班', start: '08:00', end: '17:00', leader: null },
    oee: { availability: 0.91, performance: 0.87, quality: 0.993, value: 0.786 },
    alarms: [
      { code: 'E203', message: '吸嘴真空異常', severity: 'major', at: '2026-11-24T09:12:33+08:00', acked: true },
      { code: 'W118', message: '錫膏印刷偏移超過 50 µm，請檢查鋼板張力與刮刀壓力；若連續三片超出規格請停機並通知製程工程師處理。', severity: 'minor', at: '2026-11-24T10:41:05+08:00', acked: false },
    ],
    hourly: Array.from({ length: 160 }, (_, i) => ({ hour: i % 24, output: 100 + ((i * 37) % 30) })),
    tags: ['automotive', 'lead-free'],
    'x-trace-id': 'a1b2c3',
  },
}
const jvBefore = {
  ...jvData,
  requestId: 'req_7f3a9c20',
  data: { ...jvData.data, oee: { availability: 0.91, performance: 0.82, quality: 0.993 }, tags: ['automotive'], operator: '陳小明', hourly: jvData.data.hourly.slice(0, 150) },
}
const jvCompare = ref(false)
const jvLog = ref('')
const jvSample = `<ChptJsonViewer
  :data="response"
  :expand-depth="2"
  root-name="response"
  :compare="previousResponse"
  @select="({ pathText, value }) => …"
/>`
const jvProps = [
  { name: 'data', type: 'unknown', def: '—', desc: '要顯示的資料（物件、陣列或基本型別）' },
  { name: 'compare', type: 'unknown', def: 'undefined', desc: '舊版資料；給了就標出新增、刪除、變更（物件依鍵、陣列依索引比對）' },
  { name: 'expandDepth', type: 'number', def: '1', desc: '一開始展開幾層（0 = 只有根）' },
  { name: 'rootName', type: 'string', def: "''", desc: "複製路徑時的開頭，例如 'response' → response.data.items[0]" },
  { name: 'maxStringLength', type: 'number', def: '120', desc: '字串超過這個長度時截斷（可點「顯示全部」）' },
  { name: 'pageSize', type: 'number', def: '100', desc: '陣列 / 物件一次顯示幾個子項，其餘收成「還有 N 項」' },
  { name: 'toolbar / searchable / copyable', type: 'boolean', def: 'true', desc: '工具列、搜尋、複製' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'maxHeight', type: 'number | null', def: 'null', desc: '最大高度（px），超過時捲動' },
]
const jvEvents = [
  { name: 'select', params: '({ path, pathText, value })', desc: '點一列' },
  { name: 'copy', params: "({ text, kind: 'value' | 'path' | 'all' })", desc: '複製了值、路徑或全部' },
]
const jvMethods = [
  { name: 'expandAll() / collapseAll()', type: '() => void', desc: '全部展開 / 收合' },
  { name: 'reveal(path)', type: '(path: (string | number)[]) => void', desc: '展開到某個路徑並捲到那裡' },
]
// ---- ChptOrgChart ----
const orgRows = [
  { id: 'gm', parentId: null, label: '張志明', title: '廠長', color: 'rgb(var(--t-accent))' },
  { id: 'mfg', parentId: 'gm', label: '李美玲', title: '製造部 經理' },
  { id: 'qa', parentId: 'gm', label: '王建國', title: '品保部 經理' },
  { id: 'eq', parentId: 'gm', label: '陳俊宏', title: '設備部 經理' },
  { id: 'pc', parentId: 'gm', label: '黃雅婷', title: '生管課 課長' },
  { id: 'smt', parentId: 'mfg', label: '林家豪', title: 'SMT 課 課長' },
  { id: 'dip', parentId: 'mfg', label: '吳淑芬', title: 'DIP 課 課長' },
  { id: 'assy', parentId: 'mfg', label: '鄭文傑', title: '組裝課 課長' },
  { id: 'smt1', parentId: 'smt', label: '周子豪', title: 'SMT 一線 領班' },
  { id: 'smt2', parentId: 'smt', label: '許怡君', title: 'SMT 二線 領班' },
  { id: 'smt3', parentId: 'smt', label: 'Ken Liu', title: 'SMT 三線 領班' },
  { id: 'smt1a', parentId: 'smt1', label: '蔡明哲', title: '技術員' },
  { id: 'smt1b', parentId: 'smt1', label: '謝佳穎', title: '技術員' },
  { id: 'dip1', parentId: 'dip', label: '楊宗翰', title: 'DIP 一線 領班' },
  { id: 'assy1', parentId: 'assy', label: '劉雅雯', title: '組裝 A 線 領班' },
  { id: 'assy2', parentId: 'assy', label: '洪志偉', title: '組裝 B 線 領班' },
  { id: 'iqc', parentId: 'qa', label: '高婉婷', title: 'IQC 組長' },
  { id: 'ipqc', parentId: 'qa', label: '曾冠宇', title: 'IPQC 組長' },
  { id: 'oqc', parentId: 'qa', label: 'Amy Chen', title: 'OQC 組長' },
  { id: 'eq1', parentId: 'eq', label: '羅志成', title: 'SMT 設備 工程師' },
  { id: 'eq2', parentId: 'eq', label: '江雅琪', title: '治具 工程師' },
]
const orgPlant = orgFromFlat(orgRows)
const orgSelected = ref('smt2')
const orgOrientation = ref('vertical')
const orgOrientations = [
  { label: '由上往下', value: 'vertical' },
  { label: '由左往右', value: 'horizontal' },
]
const orgSelectedText = computed(() => {
  const r = orgRows.find((x) => x.id === orgSelected.value)
  return r ? `${r.label}（${r.title}）` : '（無）'
})
// 自訂卡片多了人數：無障礙名稱照卡片上的順序（線別、負責人、人數）再補直屬幾個
const orgLineLabel = (node, children) =>
  [node.label, node.title, node.headcount ? `${node.headcount} 人` : '', children ? `直屬 ${children} 個` : ''].filter(Boolean).join('，')
const orgLines = {
  id: 'f2', label: '二廠 SMT', title: '林家豪 課長', headcount: 48,
  children: [
    { id: 'l1', label: 'SMT 一線', title: '周子豪', status: 'run', headcount: 14, children: [
      { id: 'l1p', label: '印刷 / SPI', title: '蔡明哲', status: 'run' },
      { id: 'l1m', label: '置件 NXT', title: '謝佳穎', status: 'run' },
      { id: 'l1r', label: '迴焊 / AOI', title: '楊佩珊', status: 'idle' },
    ] },
    { id: 'l2', label: 'SMT 二線', title: '許怡君', status: 'down', headcount: 16, children: [
      { id: 'l2p', label: '印刷 / SPI', title: '張宏達', status: 'down' },
      { id: 'l2m', label: '置件 NXT', title: '吳品妤', status: 'run' },
    ] },
    { id: 'l3', label: 'SMT 三線', title: 'Ken Liu', status: 'run', headcount: 18 },
  ],
}
const orgSample = `<ChptOrgChart
  v-model:selected="selected"
  :data="orgFromFlat(rows)"          // rows：{ id, parentId, label, title, avatar?, color? }[]
  orientation="vertical"
  :default-expand-depth="2"
  :height="460"
/>

<!-- 自訂節點 -->
<ChptOrgChart :data="tree" orientation="horizontal" :node-width="190" :node-height="56">
  <template #node="{ node, selected, expanded, match }">
    <MyLineCard :line="node" :active="selected" />
  </template>
</ChptOrgChart>`
const orgProps = [
  { name: 'data', type: 'OrgNode | OrgNode[]', def: '—', desc: '樹狀資料，可以有多個根節點；平面清單用 orgFromFlat() 轉換' },
  { name: 'orientation', type: "'vertical' | 'horizontal'", def: "'vertical'", desc: '由上往下／由左往右' },
  { name: 'selected', type: 'string | number | null', def: 'null', desc: '選取的節點（v-model:selected），外部改值時會展開上層並移到中央' },
  { name: 'defaultExpandDepth', type: 'number', def: 'Infinity', desc: '一開始展開到第幾層（0 = 只有根節點）' },
  { name: 'nodeWidth / nodeHeight', type: 'number', def: '200 / 64', desc: '節點大小（px）' },
  { name: 'gapX / gapY', type: 'number', def: '20 / 44', desc: '兄弟之間／上下層之間的距離' },
  { name: 'height', type: 'number', def: '480', desc: '畫布高度' },
  { name: 'searchable / searchPlaceholder / searchFields', type: 'boolean / string / string[]', def: "true / 語系 / ['label', 'title']", desc: '搜尋框與比對的欄位' },
  { name: 'exportable / exportName', type: 'boolean / string', def: "true / 'org-chart'", desc: '下載 PNG 按鈕與檔名' },
  { name: 'minZoom / maxZoom', type: 'number', def: '0.2 / 2', desc: '縮放範圍' },
  { name: 'label / emptyText', type: 'string', def: "'' / 語系", desc: '組織圖名稱（螢幕閱讀器）／沒有資料時的文字' },
  { name: 'nodeLabel', type: '(node: OrgNode, children: number) => string', def: '—', desc: '自訂節點的無障礙名稱（預設「名稱，職稱，直屬 N 個」）。#node slot 顯示了其他文字時傳這個，讓名稱以卡片上的文字開頭' },
]
const orgNodeRows = [
  { name: 'id / label', type: 'string | number / string', def: '—', desc: '唯一 id／名稱' },
  { name: 'title / avatar / color', type: 'string', def: '—', desc: '職稱／頭像網址（沒有時顯示縮寫）／頂端色條' },
  { name: 'children', type: 'OrgNode[]', def: '—', desc: '下層；其他欄位會原樣傳給 #node slot' },
]
const orgEvents = [
  { name: 'update:selected', params: '(id: string | number | null)', desc: '點選或 Enter 選取節點' },
  { name: 'node-click', params: '(node: OrgNode)', desc: '點選節點' },
  { name: 'expand / collapse', params: '(node: OrgNode)', desc: '展開／收合' },
]
const orgSlots = [{ name: 'node', params: '{ node, depth, expanded, selected, match, descendants }', desc: '自訂節點內容（大小由 nodeWidth / nodeHeight 決定）' }]
const orgMethods = [
  { name: 'expandAll() / collapseAll()', type: '() => void', desc: '全部展開／收合' },
  { name: 'expand(id) / collapse(id)', type: '(id) => void', desc: '展開／收合一個節點' },
  { name: 'reveal(id)', type: '(id) => void', desc: '展開上層並移到畫面中央' },
  { name: 'fit() / zoomIn() / zoomOut()', type: '() => void', desc: '全部顯示／放大／縮小' },
  { name: 'exportPng(scale?)', type: '(scale = 2) => Promise<Blob | null>', desc: '以預設節點樣式輸出 PNG' },
  { name: 'layout() / expandedKeys()', type: '() => OrgLayout / string[]', desc: '目前的版面／展開的節點' },
]

// ---- ChptBomTree ----
const part = (partNo, name, qty, extra = {}) => ({ partNo, name, qty, unit: 'pcs', ...extra })
const bomV2 = {
  partNo: 'GW-500',
  name: '工業閘道器 GW-500（Rev.B）',
  qty: 1,
  children: [
    {
      partNo: 'PCBA-500-MB',
      name: '主板組件',
      qty: 1,
      children: [
        part('PCB-500-MB', '主板空板 6L', 1),
        part('IC-MCU-H7', 'MCU H7 系列 LQFP144', 1, { critical: true, ref: 'U1' }),
        part('IC-PHY-ETH', '乙太網 PHY', 2, { ref: 'U5, U6' }),
        part('IC-DDR4-4G', 'DDR4 4Gb', 2, { critical: true, ref: 'U3, U4' }),
        part('RC0402-10K', '電阻 10KΩ 0402', 24, { ref: 'R1–R24' }),
        part('CC0402-100N', '電容 100nF 0402', 36, { ref: 'C1–C36' }),
        part('CN-RJ45-2', 'RJ45 雙口連接器', 1, { ref: 'J1' }),
      ],
    },
    {
      partNo: 'PSU-24V-MOD',
      name: '電源模組',
      qty: 1,
      children: [part('PCB-PSU', '電源板', 1), part('IC-DCDC-5A', 'DC-DC 5A', 2, { critical: true, ref: 'U1, U2' }), part('L-10UH', '電感 10µH', 2, { ref: 'L1, L2' }), part('CC0402-100N', '電容 100nF 0402', 8, { ref: 'C1–C8' })],
    },
    part('CASE-500-AL', '鋁擠外殼', 1),
    part('SCREW-M3-6', '螺絲 M3×6', 8),
    part('LBL-500', '銘牌標籤', 1),
  ],
}
const bomV1 = {
  ...bomV2,
  name: '工業閘道器 GW-500（Rev.A）',
  children: [
    { ...bomV2.children[0], children: [...bomV2.children[0].children.filter((c) => c.partNo !== 'IC-PHY-ETH'), part('IC-PHY-ETH', '乙太網 PHY', 1), part('IC-RTC', 'RTC 時鐘', 1)] },
    bomV2.children[1],
    bomV2.children[2],
    part('SCREW-M3-6', '螺絲 M3×6', 6),
  ],
}
const bomStock = {
  'PSU-24V-MOD': 120,
  'PCB-500-MB': 600,
  'IC-MCU-H7': 380,
  'IC-PHY-ETH': 1500,
  'IC-DDR4-4G': 700,
  'RC0402-10K': 50000,
  'CC0402-100N': 12000,
  'CN-RJ45-2': 520,
  'PCB-PSU': 200,
  'IC-DCDC-5A': 900,
  'L-10UH': 2000,
  'CASE-500-AL': 450,
  'SCREW-M3-6': 10000,
  'LBL-500': 3000,
}
const bomQty = ref(500)
const bomCompare = ref(false)
const bomClicked = ref('')
const bomSample = `<ChptBomTree
  v-model:build-qty="qty"
  :data="{ partNo: 'GW-500', name: '工業閘道器', qty: 1, children: [
    { partNo: 'PCBA-500-MB', name: '主板組件', qty: 1, children: [
      { partNo: 'IC-MCU-H7', name: 'MCU', qty: 1, critical: true, ref: 'U1' }, …
    ] }, …
  ] }"
  :stock="{ 'IC-MCU-H7': 380, 'PSU-24V-MOD': 120, … }"
  :compare="previousRevision"
/>`
const bomProps = [
  { name: 'data', type: 'BomItem', def: '—', desc: '成品（根）與各階子件：{ partNo, name?, qty, unit?, critical?, ref?, children? }' },
  { name: 'v-model:buildQty', type: 'number', def: '1', desc: '生產數量；需求 = 每台用量 × 生產數量' },
  { name: 'stock', type: 'Record<partNo, number> | null', def: 'null', desc: '庫存；給了才顯示庫存與缺料欄' },
  { name: 'netting', type: 'boolean', def: 'true', desc: '扣抵半成品庫存（半成品有庫存時，下階少用）；同料號多處使用時共用庫存' },
  { name: 'compare', type: 'BomItem | null', def: 'null', desc: '舊版次；給了就標出新增、刪除、用量變更' },
  { name: 'expandDepth', type: 'number', def: '2', desc: '一開始展開幾階' },
  { name: 'showRef', type: 'boolean', def: 'true', desc: '位置號欄' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'maxHeight', type: 'number | null', def: 'null', desc: '表格最大高度；超過時捲動，表頭固定' },
  { name: 'filename', type: 'string', def: "'bom'", desc: '匯出 CSV 的檔名' },
]
const bomEvents = [
  { name: 'update:buildQty', params: '(qty: number)', desc: '改生產數量' },
  { name: 'row-click', params: '(item: BomItem, key: string)', desc: '點一列（key 是根到這一層的路徑）' },
]
const bomMethods = [
  { name: 'expandAll() / collapseAll()', type: '() => void', desc: '全部展開 / 收合' },
  { name: 'exportCsv()', type: '() => void', desc: '下載全部展開的攤平表（階、料號、用量、需求、庫存、缺料）' },
  { name: 'parts', type: 'BomPartNeed[]', desc: '各採購件的需求、庫存、缺料' },
]
// ---- ChptEcnCutIn ----
const ecnPeriods = ['W50', 'W51', 'W52', 'W01', 'W02', 'W03', 'W04', 'W05']
const ecnDemand = [1800, 2000, 1200, 2200, 2400, 2400, 2600, 2600]
const ecnBuckets = ref([
  { id: 'b1', location: '電子料倉 A-03', kind: 'stock', qty: 5200, action: 'useUp' },
  { id: 'b2', location: 'SMT 線邊', kind: 'wip', qty: 800, action: 'useUp' },
  { id: 'b3', location: '供應商在途', kind: 'transit', qty: 3000, action: 'useUp' },
  { id: 'b4', location: '不良品倉', kind: 'stock', qty: 150, action: 'scrap' },
])
const ecnMandatory = ref('W02')
const ecnSample = `<ChptEcnCutIn
  v-model:buckets="buckets"       // [{ id, location, kind: 'stock' | 'wip' | 'transit', qty, action: 'useUp' | 'scrap' | 'rework' | 'return' }]
  v-model:mandatory="mandatory"   // 強制切換期（或 null）
  old-part="CAP-100UF-25V"
  new-part="CAP-100UF-35V"
  :periods="['W50', 'W51', …]"
  :demand="[1800, 2000, …]"
  :unit-cost="12"
  :rework-cost="3"
  :return-credit="0.6"
/>`
const ecnProps = [
  { name: 'ecnNo', type: 'string', def: '—', desc: 'ECN 單號' },
  { name: 'oldPart / newPart', type: 'string', def: '—', desc: '舊料與新料料號' },
  { name: 'periods / demand', type: 'string[] / number[]', def: '—', desc: '期間與各期需求（用量）' },
  { name: 'buckets', type: 'StockBucket[]', def: '—', desc: '舊料所在與處置（v-model:buckets）' },
  { name: 'unitCost', type: 'number', def: '—', desc: '舊料單位成本' },
  { name: 'reworkCost', type: 'number', def: '0', desc: '每件重工成本' },
  { name: 'returnCredit', type: 'number', def: '0', desc: '退回可收回比例（0–1）' },
  { name: 'mandatory', type: 'string | null', def: '—', desc: '強制切換期（v-model:mandatory）' },
  { name: 'currency', type: 'string', def: '—', desc: '幣別（ISO 4217）' },
  { name: 'unit', type: 'string', def: "''", desc: '數量單位' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
]
const ecnFns = [
  { name: 'StockBucket', type: "{ id, location, qty, kind?, action }", def: '—', desc: "action：'useUp' 用完、'scrap' 報廢、'rework' 重工、'return' 退回" },
  { name: 'cutInPlan(input)', type: '→ { rows, cutInIndex, leftover, carryOver, cost, qtyByAction }', def: '—', desc: '各期新舊料使用、切換點、轉報廢的數量與各項損失' },
]
const ecnEvents = [
  { name: 'update:buckets', params: '(buckets)', desc: '改變處置' },
  { name: 'update:mandatory', params: '(period | null)', desc: '設定強制切換期' },
]
const ecnMethods = [{ name: 'plan()', type: '() => CutInResult', desc: '目前的切換計畫' }]

// ---- ChptMrpGrid ----
const mrpPeriods = ['W49', 'W50', 'W51', 'W52', 'W01', 'W02', 'W03', 'W04']
const mrpGross = ref([150, 80, 200, 120, 0, 260, 140, 90])
const mrpScheduled = ref([0, 100, 0, 0, 0, 0, 0, 0])
const mrpRuleKey = ref('min')
const mrpRuleOptions = [
  { label: '逐批', value: 'lfl' },
  { label: '固定 250', value: 'fixed' },
  { label: '最小 200、倍數 50', value: 'min' },
  { label: '一次 2 期', value: 'poq' },
]
const mrpRule = computed(() =>
  ({ lfl: { kind: 'lfl' }, fixed: { kind: 'fixed', qty: 250 }, min: { kind: 'min', min: 200, multiple: 50 }, poq: { kind: 'poq', periods: 2 } })[mrpRuleKey.value],
)
const mrpSample = `<ChptMrpGrid
  v-model:gross="gross"            // 各期毛需求
  v-model:scheduled="scheduled"    // 各期預計到貨（已下單）
  :periods="['W49', 'W50', …]"
  :on-hand="180"
  :safety-stock="50"
  :lead-time="2"
  :lot-rule="{ kind: 'min', min: 200, multiple: 50 }"
  part-no="PCB-220A"
/>`
const mrpProps = [
  { name: 'periods', type: 'string[]', def: '—', desc: '期間' },
  { name: 'gross', type: 'number[]', def: '—', desc: '毛需求（v-model:gross）' },
  { name: 'scheduled', type: 'number[]', def: '[]', desc: '預計到貨（v-model:scheduled）' },
  { name: 'onHand', type: 'number', def: '0', desc: '期初在庫' },
  { name: 'safetyStock', type: 'number', def: '0', desc: '安全庫存' },
  { name: 'leadTime', type: 'number', def: '1', desc: '前置時間（期）' },
  { name: 'lotRule', type: 'LotRule', def: "{ kind: 'lfl' }", desc: '批量規則' },
  { name: 'partNo / description', type: 'string', def: '—', desc: '料號與說明' },
  { name: 'unit', type: 'string', def: "''", desc: '數量單位' },
  { name: 'editable', type: "Array<'gross' | 'scheduled'>", def: "['gross', 'scheduled']", desc: '可以直接修改的列' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有期間時的文字' },
]
const mrpFns = [
  { name: 'LotRule', type: "{ kind: 'lfl' } | { kind: 'fixed', qty } | { kind: 'min', min, multiple? } | { kind: 'poq', periods }", def: '—', desc: '逐批、固定批量、最小批量與倍數、期間訂購量' },
  { name: 'mrpExplode(input)', type: '→ { rows, actions, pastDueQty }', def: '—', desc: 'rows 是每期的六列數字；actions 是計畫訂單（下單期、收料期、數量、是否逾期）' },
]
const mrpEvents = [
  { name: 'update:gross', params: '(gross)', desc: '修改毛需求' },
  { name: 'update:scheduled', params: '(scheduled)', desc: '修改預計到貨' },
]
const mrpMethods = [{ name: 'result()', type: '() => MrpResult', desc: '目前的展開結果' }]

// ---- ChptSupplierScorecard ----
const supMonths = ['07 月', '08 月', '09 月', '10 月', '11 月', '12 月']
const supRow = (ppm, onTime, cost, service) => ppm.map((v, i) => ({ period: supMonths[i], ppm: v, onTime: onTime[i], cost: cost[i], service: service[i] }))
const suppliers = [
  { id: 's1', name: '宏達壓鑄', category: '機構件', periods: supRow([420, 380, 300, 260, 210, 180], [0.97, 0.98, 0.99, 0.98, 0.99, 1], [85, 85, 86, 86, 87, 88], [90, 90, 92, 92, 93, 94]) },
  { id: 's2', name: '永豐電子', category: '電子料', periods: supRow([120, 150, 90, 110, 80, 60], [0.99, 0.99, 1, 0.99, 1, 1], [78, 78, 80, 80, 80, 82], [95, 95, 95, 96, 96, 96]) },
  { id: 's3', name: '大昌塑膠', category: '塑膠件', periods: supRow([1800, 2200, 2600, 2400, 2900, 3100], [0.92, 0.9, 0.88, 0.9, 0.87, 0.86], [92, 92, 92, 90, 90, 90], [70, 72, 68, 70, 66, 65]) },
  { id: 's4', name: '新光包材', category: '包材', periods: supRow([600, 560, 500, 640, 700, 520], [0.95, 0.94, 0.96, 0.93, 0.92, 0.95], [88, 88, 88, 89, 89, 89], [80, 80, 82, 80, 78, 82]) },
  { id: 's5', name: '聯合五金', category: '機構件', periods: supRow([900, 1100, 1300, 1500, 1700, 1600], [0.96, 0.95, 0.93, 0.91, 0.9, 0.91], [80, 80, 80, 79, 79, 78], [85, 84, 82, 80, 78, 76]) },
  { id: 's6', name: '東元線材', category: '線材', periods: supRow([200, 180, 160, 150, 140, 130], [0.98, 0.98, 0.99, 0.99, 0.99, 0.99], [75, 76, 76, 77, 78, 78], [88, 88, 90, 90, 91, 92]) },
]
const supWeights = ref({ quality: 40, delivery: 30, cost: 20, service: 10 })
const supSample = `<ChptSupplierScorecard
  v-model:weights="weights"   // { quality: 40, delivery: 30, cost: 20, service: 10 }
  :suppliers="suppliers"      // [{ id, name, category?, periods: [{ period, ppm?, lotReject?, onTime?, cost?, service? }] }]
  :config="{ thresholds: { A: 90, B: 80, C: 70 } }"
/>`
const supProps = [
  { name: 'suppliers', type: 'SupplierRecord[]', def: '—', desc: '供應商與各期資料（依時間順序，最後一期是本期）' },
  { name: 'weights', type: 'Record<ScoreKey, number> | null', def: '40 / 30 / 20 / 10', desc: '品質、交期、成本、服務的權重（v-model:weights）' },
  { name: 'config', type: 'Partial<ScoreConfig> | null', def: 'null', desc: 'PPM 換算（ppmBest / ppmWorst）、批退率上限、準交率下限、分級門檻' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不顯示權重調整' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const supFns = [
  { name: 'SupplierPeriod', type: '{ period, ppm?, lotReject?, onTime?, cost?, service? }', def: '—', desc: 'lotReject、onTime 是 0–1；cost、service 是 0–100 分' },
  { name: 'supplierPeriodScore(period, config?)', type: '→ { scores, total }', def: '—', desc: '各項分數與加權總分（缺資料的項目不計）' },
  { name: 'supplierGradeOf(total, thresholds?)', type: "→ 'A' | 'B' | 'C' | 'D' | null", def: '—', desc: '分級' },
  { name: 'rankSuppliers(records, config?)', type: '→ SupplierScore[]', def: '—', desc: '評分、排名、與上期差、是否需要改善' },
]
const supEvents = [{ name: 'update:weights', params: '(weights)', desc: '調整權重' }]
const supMethods = [{ name: 'scores()', type: '() => SupplierScore[]', desc: '評分與排名' }]

// ---- ChptRecipeEditor ----
const recipeParams = [
  { key: 'z1', label: '第 1 溫區', group: '溫區', unit: '°C', min: 100, max: 200, step: 1, tolerance: 3 },
  { key: 'z2', label: '第 2 溫區', group: '溫區', unit: '°C', min: 120, max: 220, step: 1, tolerance: 3 },
  { key: 'z3', label: '第 3 溫區（恆溫）', group: '溫區', unit: '°C', min: 150, max: 200, step: 1, tolerance: 3 },
  { key: 'peak', label: '迴焊區', group: '溫區', unit: '°C', min: 230, max: 260, step: 1, tolerance: 2, critical: true, description: 'SAC305 峰值溫度 235 ~ 250 °C' },
  { key: 'speed', label: '輸送速度', group: '輸送', unit: 'cm/min', min: 50, max: 120, step: 0.5, tolerance: 1, critical: true },
  { key: 'width', label: '軌道寬度', group: '輸送', unit: 'mm', min: 50, max: 450, step: 0.1 },
  { key: 'n2', label: '氮氣', group: '氣氛', type: 'boolean' },
  { key: 'o2', label: '含氧量上限', group: '氣氛', unit: 'ppm', min: 100, max: 3000, step: 50 },
  { key: 'fan', label: '冷卻風扇', group: '冷卻', type: 'select', options: [{ value: 'low', label: '低速' }, { value: 'mid', label: '中速' }, { value: 'high', label: '高速' }] },
  { key: 'operator', label: '程式版本備註', group: '冷卻', type: 'text', optional: true },
]
const recipeGolden = { z1: 150, z2: 170, z3: 185, peak: 245, speed: 80, width: 180, n2: true, o2: 1000, fan: 'mid', operator: '' }
const recipeValues = ref({ z1: 150, z2: 172, z3: 185, peak: 245, speed: 78, width: 180.5, n2: true, o2: 1500, fan: 'mid', operator: 'v3.2' })
const recipeReadonly = ref(false)
const recipeShowGolden = ref(true)
const recipeLog = ref([])
const recipeFormat = (v) => (v === true ? '開' : v === false ? '關' : v === null || v === undefined || v === '' ? '—' : String(v))
const recipeSample = `<ChptRecipeEditor
  v-model="values"
  :params="[
    { key: 'peak', label: '迴焊區', group: '溫區', unit: '°C', min: 230, max: 260, tolerance: 2, critical: true },
    { key: 'speed', label: '輸送速度', group: '輸送', unit: 'cm/min', min: 50, max: 120, step: 0.5, critical: true },
    { key: 'n2', label: '氮氣', group: '氣氛', type: 'boolean' },
    { key: 'fan', label: '冷卻風扇', type: 'select', options: [{ value: 'low', label: '低速' }, …] },
  ]"
  :golden="goldenRecipe"
  :user="currentUser"
  target="配方 R-102"
  @save="async ({ values, changes, entry }) => {
    await api.saveRecipe(values)
    auditEntries.value.unshift(entry)   // 直接放進 ChptAuditTrail
  }"
/>`
const recipeProps = [
  { name: 'params', type: 'RecipeParam[]', def: '—', desc: '參數定義（群組、型別、單位、上下限、關鍵、容許差…）' },
  { name: 'v-model', type: 'Record<string, unknown>', def: '{}', desc: '目前（已儲存）的值；儲存成功後更新。外部改變時草稿會重新載入' },
  { name: 'golden', type: 'Record<string, unknown> | null', def: 'null', desc: '標準配方；給了才顯示比較欄與「套用標準值」' },
  { name: 'user', type: 'string', def: "''", desc: '操作者（寫進變更紀錄）' },
  { name: 'target', type: 'string', def: "''", desc: '配方名稱（寫進變更紀錄的 target）' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看（不顯示變更清單）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
]
const recipeDataRows = [
  { name: 'RecipeParam', type: "{ key, label, group?, type?: 'number' | 'text' | 'boolean' | 'select', unit?, min?, max?, step?, options?, critical?, optional?, tolerance?, description? }", def: '—', desc: 'step 只影響輸入框的增減幅度，不會改動輸入的值；optional 才能留空' },
  { name: 'validateRecipe(params, values)', type: '→ Record<key, RecipeIssue>', def: '—', desc: "不合法的參數：'required' | 'type' | 'min' | 'max' | 'option'" },
  { name: 'diffRecipe(params, from, to)', type: '→ RecipeChange[]', def: '—', desc: "依參數順序的差異；數字比數值（'1.0' 與 1 相同）" },
  { name: 'recipeGoldenDiff(param, value, golden)', type: "→ { state: 'match' | 'within' | 'off' | 'none', delta }", def: '—', desc: '與標準值比較，數字有 tolerance 時差距在範圍內為 within' },
  { name: 'recipeAuditEntry(changes, meta, formatReason?)', type: '→ AuditEntry', def: '—', desc: '轉成 ChptAuditTrail 的一筆紀錄；有原因的變更寫進 note' },
]
const recipeEvents = [
  { name: 'save', params: '({ values, changes, note, entry })', desc: '儲存：新值、變更（關鍵參數含 reason）、整體說明與變更紀錄' },
  { name: 'update:modelValue', params: '(values)', desc: '儲存後的完整值' },
  { name: 'change', params: '(draft, changes)', desc: '草稿改變（尚未儲存）' },
]
const recipeMethods = [
  { name: 'save()', type: '() => RecipeSavePayload | null', desc: '儲存；有不合法的值或關鍵參數缺原因時回傳 null 並標示' },
  { name: 'reset()', type: '() => void', desc: '放棄草稿' },
  { name: 'changes()', type: '() => RecipeChange[]', desc: '目前草稿的變更' },
  { name: 'errors()', type: '() => Record<key, RecipeIssue>', desc: '不合法的參數' },
]

// ---- ChptPivotTable ----
const pivotData = (() => {
  let seed = 21
  const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296)
  const pick = (arr, w) => {
    let r = rand() * w.reduce((a, b) => a + b, 0)
    for (let i = 0; i < arr.length; i++) if ((r -= w[i]) <= 0) return arr[i]
    return arr[arr.length - 1]
  }
  const lines = [['一廠', 'SMT 一線'], ['一廠', 'SMT 二線'], ['一廠', 'SMT 三線'], ['二廠', 'SMT 五線'], ['二廠', 'SMT 六線'], ['三廠', 'DIP 一線']]
  const codes = ['空焊', '短路', '偏移', '立碑', '缺件', '錫珠', '極性反']
  const stations = ['印刷', '貼片', '回焊', 'AOI', 'ICT']
  return Array.from({ length: 3000 }, () => {
    const [plant, line] = pick(lines, [5, 6, 3, 4, 2, 2])
    const code = pick(codes, [8, 5, 4, 2, 3, 2, 1])
    const qty = 1 + Math.floor(rand() * rand() * 12)
    return {
      month: `2026-${String(8 + Math.floor(rand() * 4)).padStart(2, '0')}`,
      plant,
      line,
      station: pick(stations, [2, 3, 6, 4, 2]),
      shift: pick(['D', 'E', 'N'], [5, 4, 3]),
      code,
      qty,
      cost: Math.round(qty * (code === '缺件' ? 120 : 35) * (0.8 + rand() * 0.4)),
      operator: `OP-${100 + Math.floor(rand() * 40)}`,
    }
  })
})()
const pivotFields = [
  { key: 'plant', label: '廠區', order: ['一廠', '二廠', '三廠'] },
  { key: 'line', label: '產線', order: ['SMT 一線', 'SMT 二線', 'SMT 三線', 'SMT 五線', 'SMT 六線', 'DIP 一線'] },
  { key: 'station', label: '站別', order: ['印刷', '貼片', '回焊', 'AOI', 'ICT'] },
  { key: 'code', label: '不良代碼' },
  { key: 'month', label: '月份' },
  { key: 'shift', label: '班別', order: ['D', 'E', 'N'] },
  { key: 'operator', label: '作業員' },
  { key: 'qty', label: '不良數', kind: 'measure' },
  { key: 'cost', label: '損失金額', kind: 'measure', format: (v) => `$${Math.round(v).toLocaleString()}` },
]
const pivotConfig = ref({ rows: ['plant', 'line'], cols: ['month'], values: [{ field: 'qty', agg: 'sum' }] })
const pivotClicked = ref('')
function onPivotCell({ rowPath, colKey, value, result }) {
  const where = [...rowPath, ...(colKey ?? ['全部月份'])].join(' / ') || '全部'
  pivotClicked.value = `${where}：${value.field} ${value.agg} = ${result === null ? '—' : result.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
}
const pivotSample = `<ChptPivotTable
  v-model:config="config"
  :data="defects"
  :fields="[
    { key: 'line', label: '產線' },
    { key: 'shift', label: '班別', order: ['D', 'E', 'N'] },
    { key: 'qty', label: '不良數', kind: 'measure' },
    { key: 'cost', label: '損失金額', kind: 'measure', format: (v) => '$' + v.toLocaleString() },
  ]"
/>

// config：{ rows: ['plant', 'line'], cols: ['month'], values: [{ field: 'qty', agg: 'sum' }] }`
const pivotProps = [
  { name: 'data', type: 'Record<string, unknown>[]', def: '—', desc: '原始資料（每筆一個物件）' },
  { name: 'fields', type: 'PivotField[]', def: '—', desc: '可用的欄位' },
  { name: 'v-model:config', type: 'PivotConfig', def: '{ rows: [], cols: [], values: [] }', desc: '列、欄、值的設定' },
  { name: 'configurable', type: 'boolean', def: 'true', desc: '顯示欄位設定（可收起）' },
  { name: 'heatmap', type: 'boolean', def: 'false', desc: '熱度上色的初始值（工具列可切換）' },
  { name: 'showTotals', type: 'boolean', def: 'true', desc: '總計欄與總計列' },
  { name: 'maxHeight', type: 'number', def: '520', desc: '表格最大高度（px）；列多於 200 時只畫看得到的部分；0 為不限' },
  { name: 'defaultExpandDepth', type: 'number', def: 'Infinity', desc: '預設展開幾層' },
  { name: 'filename', type: 'string', def: "'pivot'", desc: '匯出 CSV 的檔名（不含副檔名）' },
  { name: 'label', type: 'string', def: '語系', desc: '表格名稱（螢幕閱讀器）' },
]
const pivotDataRows = [
  { name: 'PivotField', type: "{ key, label, kind?: 'dimension' | 'measure', order?, format? }", def: '—', desc: 'measure 只能放到值；order 是分組值的自訂順序' },
  { name: 'PivotConfig', type: '{ rows: string[], cols: string[], values: { field, agg }[] }', def: '—', desc: "agg：'sum' | 'avg' | 'count' | 'min' | 'max' | 'countDistinct'" },
]
const pivotEvents = [
  { name: 'update:config', params: '(config: PivotConfig)', desc: '設定改變（v-model:config）' },
  { name: 'cell-click', params: '({ rowPath, colKey, value, result })', desc: '點一格：rowPath 為 [] 是總計列、colKey 為 null 是總計欄' },
]
const pivotMethods = [
  { name: 'expandAll() / collapseAll()', type: '() => void', desc: '全部展開 / 收合' },
  { name: 'exportCsv()', type: '() => void', desc: '匯出 CSV（最後一層的列與總計）' },
]
</script>
