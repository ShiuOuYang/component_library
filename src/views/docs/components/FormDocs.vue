<template>
  <div class="w-full px-8 py-12">
    <div class="mb-12">
      <div class="flex items-center space-x-4 mb-4">
        <span class="text-3xl">📝</span>
        <h1 class="text-4xl font-bold text-content-primary">表單驗證與上傳</h1>
      </div>
      <p class="text-content-secondary text-lg max-w-4xl">
        ChptForm / ChptFormItem（表單與驗證）、ChptUpload（檔案上傳）。
        欄位元件本身（ChptInput、ChptSelect…）見「基礎表單元件」。
      </p>
    </div>

    <!-- ============ ChptForm ============ -->
    <section id="chpt-form" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <h2 class="text-2xl font-bold text-content-primary mb-2">ChptForm / ChptFormItem 表單</h2>
      <p class="text-sm text-content-secondary mb-4">
        <strong>使用時機：</strong>需要驗證的表單。Form 管資料與規則，FormItem 管單一欄位的標籤、錯誤訊息與驗證時機。
        放進 FormItem 的 ChptInput / ChptSelect / ChptTextarea / ChptInputNumber 會自動連線：點標籤聚焦輸入框、錯誤時變紅框並以
        aria-describedby 指向錯誤訊息。
      </p>
      <p class="text-sm text-content-secondary mb-4">
        <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptForm, ChptFormItem } from '@/components/library'</code>
      </p>

      <div class="mb-4 flex flex-wrap items-center gap-3">
        <span class="text-sm text-content-secondary">標籤位置</span>
        <ChptSegmented v-model="labelPosition" :options="[{ label: '上方', value: 'top' }, { label: '左側', value: 'left' }]" aria-label="標籤位置" size="xs" />
      </div>

      <div class="rounded-lg border border-stroke-light bg-surface-secondary p-6">
        <ChptForm ref="formRef" :model="order" :rules="rules" :label-position="labelPosition" label-width="7rem" @submit="onSubmit" @invalid="onInvalid">
          <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
            <ChptFormItem prop="orderNo" label="工單號" hint="格式 WO-年份-四碼；WO-2026-0001 已存在（模擬非同步檢查）">
              <ChptInput v-model="order.orderNo" placeholder="WO-2026-0917" full-width />
            </ChptFormItem>
            <ChptFormItem prop="part" label="料號">
              <ChptSelect v-model="order.part" :options="partOptions" placeholder="請選擇料號" full-width />
            </ChptFormItem>
            <ChptFormItem prop="qty" label="投入數量">
              <ChptInputNumber v-model="order.qty" :min="0" :max="10000" :step="10" unit="pcs" full-width />
            </ChptFormItem>
            <ChptFormItem prop="contact" label="聯絡信箱">
              <ChptInput v-model="order.contact" type="email" placeholder="name@company.com" full-width />
            </ChptFormItem>
            <ChptFormItem prop="priority" label="優先級">
              <ChptRadio v-model="order.priority" :items="priorityItems" direction="row" />
            </ChptFormItem>
            <ChptFormItem prop="due" label="交期">
              <ChptDatePicker v-model="order.due" placeholder="選擇日期" full-width />
            </ChptFormItem>
          </div>
          <ChptFormItem prop="note" label="備註">
            <ChptTextarea v-model="order.note" :rows="3" :maxlength="200" show-count full-width />
          </ChptFormItem>
          <ChptFormItem prop="files" label="附件" hint="至少一個檔案（BOM 或圖面）">
            <ChptUpload v-model="order.files" multiple accept=".pdf,.xlsx,.dwg" :max-count="3" />
          </ChptFormItem>
          <div class="flex gap-2" :class="labelPosition === 'left' ? 'sm:pl-32' : ''">
            <ChptButton type="submit" label="送出工單" color="primary" size="md" />
            <ChptButton type="reset" label="重設" color="primary" size="md" is-outline />
          </div>
        </ChptForm>
      </div>

      <p v-if="submitResult" class="mt-3 text-sm" :class="submitResult.ok ? 'text-success' : 'text-danger'" role="status">
        {{ submitResult.text }}
      </p>

      <div class="mt-6">
        <ChptCodeBlock :code="formSample" />
      </div>
      <ApiTable of="ChptForm" title="ChptForm Props" :rows="formProps" />
      <ApiTable of="ChptForm" title="ChptForm Events" :rows="formEvents" />
      <ApiTable of="ChptForm" title="ChptForm 方法（ref）" :rows="formMethods" />
      <ApiTable of="ChptFormItem" title="ChptFormItem Props" :rows="formItemProps" />
      <ApiTable of="-" title="驗證規則 FormRule" :rows="ruleRows" />
      <p class="text-sm text-content-secondary mt-4">
        <strong>注意：</strong>送出失敗時焦點會移到畫面上第一個錯誤欄位並捲到可見 —— 只顯示紅字而焦點留在送出鈕，
        鍵盤與螢幕閱讀器使用者不知道哪裡錯了。欄位離開時驗證；已顯示錯誤的欄位一改對就消失。
        非同步驗證只採用最後一次的結果。
      </p>
    </section>

    <!-- ============ useUnsavedChanges ============ -->
    <section id="use-unsaved-changes" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">useUnsavedChanges 未儲存離開提醒</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>填到一半的表單、編輯中的設定頁。有未儲存的修改時，關閉 / 重新整理分頁會跳瀏覽器內建提醒，
          點側欄或上一頁換頁時會問「離開 / 留下」（預設焦點在留下）。改回原值會自動變回「已儲存」；同一頁只改網址參數（篩選、分頁）不攔。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>試試看：</strong>改一下下面的欄位，然後點左側選單換到別頁，或按「關閉面板」。
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4 sm:p-6">
          <div class="grid gap-4 grid-cols-1 sm:grid-cols-2">
            <ChptInput v-model="unsavedForm.name" label="配方名稱" />
            <ChptInputNumber v-model="unsavedForm.temp" label="爐溫（°C）" :min="0" :max="400" />
          </div>
          <div class="mt-4 flex flex-wrap items-center gap-3">
            <ChptButton size="sm" :disabled="!unsaved.dirty.value" @click="saveUnsaved">儲存</ChptButton>
            <ChptButton size="sm" is-outline @click="closeUnsaved">關閉面板</ChptButton>
            <span class="text-sm" :class="unsaved.dirty.value ? 'text-warning-on-subtle' : 'text-content-secondary'" role="status" data-unsaved-state>
              {{ unsaved.dirty.value ? '● 有未儲存的變更' : '已儲存' }}
            </span>
          </div>
          <p v-if="unsavedLog" class="mt-3 text-sm text-content-secondary" data-unsaved-log>{{ unsavedLog }}</p>
        </div>
        <ChptConfirmHost />
        <ChptCodeBlock class="mt-6" :code="unsavedSample" />
        <ApiTable of="-" title="參數 useUnsavedChanges(source, options)" :rows="unsavedOptions" />
        <ApiTable of="-" title="回傳值" :rows="unsavedReturns" />
      </DocLazy>
    </section>

    <!-- ============ ChptFormFooter ============ -->
    <section id="chpt-form-footer" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFormFooter 表單操作列</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>欄位多、要捲動的表單（工單、配方、設備參數）。操作列黏在底部，捲到哪裡都按得到「儲存」，
          左側提示「有未儲存的變更」。放在 ChptForm 裡時「儲存」是送出鈕，先跑表單驗證；Ctrl+S（Mac ⌘S）在輸入框裡也能儲存。
          儲存中按鈕顯示「儲存中…」並擋重複送出（焦點留在按鈕上）；「捨棄變更」先確認，再回到上次儲存的內容。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFormFooter } from '@/components/library'</code>
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>試試看：</strong>改一個欄位，捲動下面的框，再按 Ctrl+S；把工單號清空後儲存會停在驗證錯誤。
        </p>

        <div v-scroll-region class="max-h-96 overflow-y-auto rounded-lg border border-stroke-light bg-surface-secondary" aria-label="工單設定表單">
          <ChptForm :model="footerForm" :rules="footerRules" @submit="saveFooter">
            <div class="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6">
              <ChptFormItem prop="wo" label="工單號">
                <ChptInput v-model="footerForm.wo" full-width />
              </ChptFormItem>
              <ChptFormItem prop="line" label="產線">
                <ChptSelect v-model="footerForm.line" :options="footerLines" full-width />
              </ChptFormItem>
              <ChptFormItem prop="qty" label="計畫數量">
                <ChptInputNumber v-model="footerForm.qty" :min="1" :max="99999" unit="pcs" full-width />
              </ChptFormItem>
              <ChptFormItem prop="temp" label="迴焊爐溫（°C）">
                <ChptInputNumber v-model="footerForm.temp" :min="180" :max="280" full-width />
              </ChptFormItem>
              <ChptFormItem prop="speed" label="輸送速度（cm/min）">
                <ChptInputNumber v-model="footerForm.speed" :min="40" :max="150" full-width />
              </ChptFormItem>
              <ChptFormItem prop="operator" label="負責人">
                <ChptInput v-model="footerForm.operator" full-width />
              </ChptFormItem>
              <ChptFormItem prop="note" label="備註" class="sm:col-span-2">
                <ChptTextarea v-model="footerForm.note" :rows="4" :maxlength="200" show-count full-width />
              </ChptFormItem>
            </div>
            <ChptFormFooter
              :dirty="footerUnsaved.dirty.value"
              :saving="footerSaving"
              cancelable
              @cancel="footerLog = '取消（示範：實際上這裡會回到列表）'"
              @discard="discardFooter"
            />
          </ChptForm>
        </div>
        <p v-if="footerLog" class="mt-3 text-sm text-content-secondary" data-footer-log>{{ footerLog }}</p>

        <ChptCodeBlock class="mt-6" :code="formFooterSample" />
        <ApiTable of="ChptFormFooter" title="Props" :rows="formFooterProps" />
        <ApiTable of="ChptFormFooter" title="Events" :rows="formFooterEvents" />
        <ApiTable of="ChptFormFooter" title="Slots" :rows="formFooterSlots" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>在表單裡時「儲存」交給表單送出，請聽 ChptForm 的 <code>submit</code>（驗證通過才會觸發），不會再送出 <code>save</code>。
          操作列不在 <code>&lt;form&gt;</code> 裡（例如放在 ChptAppShell 底部）時，用 <code>form</code> 指定表單的 id。
          同一頁有多個操作列時，只讓目前編輯的那個保留 <code>hotkey</code>。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptFormList ============ -->
    <section id="chpt-form-list" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFormList 動態列</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>一筆單據裡有好幾列要輸入 —— 檢驗單的多筆量測值、工單的多個料號、出貨單的多個箱號。
          綁定一個陣列，每一列的內容由插槽決定；插槽的 <code>path('value')</code> 給出這一列欄位的路徑，
          放在 <code>ChptFormItem</code> 的 <code>prop</code> 上。規則在 ChptForm 寫一次 <code>'measures.*.value'</code>（數字索引換成 *）就套用到每一列。
          新增後自動聚焦到新的一列；<code>min</code> / <code>max</code> 限制列數；<code>sortable</code> 可上下移動。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptForm ref="inspectRef" :model="inspection" :rules="inspectRules" label-position="top">
            <ChptFormItem prop="lot" label="批號" class="max-w-xs">
              <ChptInput v-model="inspection.lot" placeholder="例如 LOT-2611-07" />
            </ChptFormItem>
            <ChptFormList
              v-model="inspection.measures"
              prop="measures"
              label="量測值（mm）"
              :create-item="() => ({ point: '', value: null })"
              :min="1"
              :max="8"
              sortable
            >
              <template #default="{ path, index }">
                <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <ChptFormItem :prop="path('point')" label="量測點">
                    <ChptInput v-model="inspection.measures[index].point" placeholder="例如 孔徑 A" />
                  </ChptFormItem>
                  <ChptFormItem :prop="path('value')" label="量測值">
                    <ChptInputNumber v-model="inspection.measures[index].value" :step="0.01" :precision="2" />
                  </ChptFormItem>
                </div>
              </template>
            </ChptFormList>
            <div class="mt-4 flex gap-2">
              <ChptButton color="primary" @click="submitInspection">送出</ChptButton>
              <ChptButton is-outline @click="inspectRef?.reset()">重設</ChptButton>
            </div>
          </ChptForm>
          <p class="mt-3 text-sm text-content-secondary" aria-live="polite">{{ inspectResult }}</p>
        </div>
        <div class="mt-6">
          <ChptCodeBlock :code="formListSample" />
        </div>
        <ApiTable of="ChptFormList" title="Props" :rows="formListProps" />
        <ApiTable of="ChptFormList" title="Events" :rows="formListEvents" />
        <ApiTable of="ChptFormList" title="Slots" :rows="formListSlots" />
        <ApiTable of="ChptFormList" title="方法（ref）" :rows="formListMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptKeyValueEditor ============ -->
    <section id="chpt-key-value-editor" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptKeyValueEditor 鍵值編輯器</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>設備參數、API 的 HTTP 標頭、標籤的自訂欄位 —— 一列一組「名稱 = 值」，數量不固定。
          v-model 是 <code>[{ key, value }]</code>（保留順序）；送 API 要物件時用 <code>toKeyValueObject()</code>。
          重複的名稱會標紅；在名稱欄<strong>貼上多行</strong> <code>key=value</code>（或從 Excel 複製兩欄）會自動拆成多列。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="grid gap-6 grid-cols-1 lg:grid-cols-2">
            <ChptKeyValueEditor
              v-model="kvParams"
              label="射出機參數"
              key-label="參數"
              value-label="設定值"
              :key-options="['TEMP_NOZZLE', 'TEMP_MOLD', 'PRESS_INJECT', 'SPEED_SCREW', 'TIME_COOL']"
              :max="10"
              paste-hint
            />
            <div class="min-w-0 space-y-2">
              <p class="text-sm font-medium text-content-primary">送出的物件</p>
              <pre class="max-h-56 overflow-auto rounded-md bg-surface-primary p-3 text-xs text-content-secondary" tabindex="0" data-kv-demo-output>{{ JSON.stringify(toKeyValueObject(kvParams), null, 2) }}</pre>
              <p class="text-xs text-content-tertiary">試試看：複製 <code>TIME_COOL=12</code> 與 <code>SPEED_SCREW=45</code> 兩行，貼到空白列的「參數」欄。</p>
            </div>
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="kvSample" />
        <ApiTable of="ChptKeyValueEditor" title="Props / Events / 方法" :rows="kvProps" />
        <ApiTable of="-" title="工具函式" :rows="kvFns" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>值欄按 Enter 跳到下一列（最後一列時新增一列）；空白列的名稱欄按 Backspace 刪掉這列。
          只在「名稱」欄貼上時才拆列（值常常含 <code>=</code>、<code>:</code>，例如網址）。HTTP 標頭這類不分大小寫的名稱加 <code>ignore-case</code>。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptStepForm ============ -->
    <section id="chpt-step-form" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptStepForm 分步表單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>欄位很多、可以自然分段的表單（新增供應商、開立工單、申請單）。每一步放在 <code>#step-&lt;key&gt;</code> 插槽裡，
          用一般的 <code>ChptFormItem</code>；<code>steps[].fields</code> 列出這一步要驗證的欄位，「下一步」只驗證這些，最後「送出」驗證全部 ——
          若前面的步驟有錯，會自動跳回那一步並聚焦錯誤欄位。在輸入框按 Enter 是下一步，不會直接送出。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptStepForm, ChptFormItem } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 sm:p-6 border border-stroke-light">
          <ChptStepForm v-model:step="vendorStep" :model="vendor" :rules="vendorRules" :steps="vendorSteps" :submitting="vendorSaving" submit-text="建立供應商" @submit="saveVendor">
            <template #step-basic>
              <ChptFormItem prop="name" label="公司名稱" required><ChptInput v-model="vendor.name" placeholder="例如 宏達精密" /></ChptFormItem>
              <ChptFormItem prop="taxId" label="統一編號" required hint="8 位數字"><ChptInput v-model="vendor.taxId" placeholder="12345678" /></ChptFormItem>
              <ChptFormItem prop="category" label="類別" required>
                <ChptSelect v-model="vendor.category" :options="['電子料', '機構件', '包材', '外包加工']" placeholder="選擇類別" />
              </ChptFormItem>
            </template>
            <template #step-contact>
              <ChptFormItem prop="contact" label="聯絡人" required><ChptInput v-model="vendor.contact" /></ChptFormItem>
              <ChptFormItem prop="email" label="Email" required><ChptInput v-model="vendor.email" type="email" placeholder="name@example.com" /></ChptFormItem>
              <ChptFormItem prop="note" label="備註"><ChptTextarea v-model="vendor.note" :rows="2" /></ChptFormItem>
            </template>
            <template #step-confirm>
              <dl class="grid grid-cols-[6rem_1fr] gap-x-4 gap-y-2 text-sm">
                <dt class="text-content-secondary">公司名稱</dt><dd class="text-content-primary">{{ vendor.name || '—' }}</dd>
                <dt class="text-content-secondary">統一編號</dt><dd class="text-content-primary font-mono">{{ vendor.taxId || '—' }}</dd>
                <dt class="text-content-secondary">類別</dt><dd class="text-content-primary">{{ vendor.category || '—' }}</dd>
                <dt class="text-content-secondary">聯絡人</dt><dd class="text-content-primary">{{ vendor.contact || '—' }}（{{ vendor.email || '—' }}）</dd>
              </dl>
            </template>
          </ChptStepForm>
          <p class="mt-3 text-xs text-content-secondary" aria-live="polite">{{ vendorLog || '填完三步後送出；可以先按「下一步」看看驗證。' }}</p>
        </div>
        <div class="mt-6">
          <ChptCodeBlock :code="stepFormSample" />
        </div>
        <ApiTable of="ChptStepForm" title="Props" :rows="stepFormProps" />
        <ApiTable of="ChptStepForm" title="Events" :rows="stepFormEvents" />
        <ApiTable of="ChptStepForm" title="Slots" :rows="stepFormSlots" />
        <ApiTable of="ChptStepForm" title="方法（ref）" :rows="stepFormMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>每一步都留在 DOM（只是隱藏），所以欄位值與錯誤狀態會保留、最後能一次驗證全部。沒有列在 <code>fields</code> 的欄位，
          只會在最後送出時才驗證。步驟太多（超過 5 步）時，先想想能不能合併，或改成分頁的一般表單。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSchemaForm ============ -->
    <section id="chpt-schema-form" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSchemaForm 依設定檔產生表單</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>欄位由後端或系統設定決定（不同產品的檢驗項目、不同站別的報工欄位），
          或欄位很多但都很單純的維護畫面。用一個 <code>fields</code> 陣列描述每個欄位的種類、標籤、規則、版面與顯示條件，
          底下仍是 ChptForm + ChptFormItem，驗證、錯誤聚焦與無障礙行為都一樣。
          特殊欄位用 <code>#field-{prop}</code> 插槽自己畫，或在設定裡給 <code>component</code>。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex items-center gap-3 text-sm text-content-secondary">
            <span aria-hidden="true">每列欄位數</span>
            <ChptSegmented v-model="schemaColumns" :options="[{ label: '1', value: 1 }, { label: '2', value: 2 }, { label: '3', value: 3 }]" aria-label="每列欄位數" size="xs" />
          </div>
          <ChptSchemaForm
            :model="abnormal"
            :fields="abnormalFields"
            :columns="schemaColumns"
            clear-hidden
            @submit="onAbnormalSubmit"
          >
            <template #field-lot="{ value, setValue, disabled }">
              <ChptInput :model-value="value" :disabled="disabled" placeholder="掃描或輸入批號" full-width @update:model-value="(v) => setValue(String(v).toUpperCase())" />
            </template>
          </ChptSchemaForm>
          <pre v-if="abnormalResult" class="mt-3 overflow-x-auto rounded bg-surface-tertiary p-3 text-xs text-content-secondary">{{ abnormalResult }}</pre>
        </div>
        <div class="mt-6">
          <ChptCodeBlock :code="schemaFormSample" />
        </div>
        <ApiTable of="ChptSchemaForm" title="Props" :rows="schemaFormProps" />
        <ApiTable of="-" title="欄位設定（SchemaFormField）" :rows="schemaFieldRows" />
        <ApiTable of="ChptSchemaForm" title="Events" :rows="schemaFormEvents" />
        <ApiTable of="ChptSchemaForm" title="Slots" :rows="schemaFormSlots" />
        <ApiTable of="ChptSchemaForm" title="方法（ref）" :rows="schemaFormMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptRichTextEditor ============ -->
    <section id="chpt-rich-text" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptRichTextEditor 富文字編輯器</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>異常描述、改善報告、公告這類需要粗體、清單、連結的長文字（基於 Tiptap）。v-model 是 HTML 字串，清空時是空字串，
          放在 ChptFormItem 裡就能用一般的 <code>required</code> 規則。工具列可自訂；工具列裡左右方向鍵移動、Tab 跳進編輯區。
          連結只接受 http、https、mailto 與站內路徑。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptRichTextEditor } from '@/components/library'</code>
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>延遲載入：</strong>Tiptap 約 340 kB。只有少數頁面用得到時，可以用
          <code class="bg-surface-tertiary px-1 py-0.5 rounded break-all">defineAsyncComponent(() =&gt; import('@/components/library/ui/ChptRichTextEditor.vue'))</code>
          讓它在畫面真的出現時才下載（本頁就是這樣做的）。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptForm ref="reportRef" :model="report" :rules="reportRules" @submit="reportResult = report.content">
            <ChptFormItem prop="title" label="主旨" class="max-w-md">
              <ChptInput v-model="report.title" placeholder="例如 SMT-3 吸嘴堵塞改善" />
            </ChptFormItem>
            <ChptFormItem prop="content" label="改善內容" hint="說明原因、對策與效果確認">
              <ChptRichTextEditor v-model="report.content" :max-length="500" placeholder="原因、對策、效果確認…" />
            </ChptFormItem>
            <div class="flex gap-2">
              <ChptButton type="submit">送出</ChptButton>
              <ChptButton type="reset" is-outline>重設</ChptButton>
            </div>
          </ChptForm>
          <details v-if="reportResult" class="mt-3 text-xs text-content-secondary">
            <summary class="cursor-pointer">送出的 HTML</summary>
            <pre class="mt-2 overflow-x-auto whitespace-pre-wrap rounded bg-surface-tertiary p-2">{{ reportResult }}</pre>
          </details>
        </div>
        <div class="mt-6">
          <ChptCodeBlock :code="richTextSample" />
        </div>
        <ApiTable of="ChptRichTextEditor" title="Props" :rows="richTextProps" />
        <ApiTable of="ChptRichTextEditor" title="Events" :rows="richTextEvents" />
        <ApiTable of="ChptRichTextEditor" title="方法（ref）" :rows="richTextMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>安全：</strong>輸出只有 Tiptap 認得的標籤（貼上的 &lt;script&gt;、事件屬性、style 會被丟掉），連結擋掉 javascript: 這類網址。
          但前端的限制擋不住直接呼叫 API 的人 —— 要把 HTML 顯示給其他人看時，伺服器端仍要再過濾一次。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptSignaturePad ============ -->
    <section id="chpt-signature" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptSignaturePad 簽名板</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>簽收、點檢確認、放行簽核 —— 在平板上用手指或觸控筆簽名。線條平滑、粗細隨書寫速度（筆有壓力時隨壓力）變化；
          簽名中不會捲動頁面、多指觸控只取第一根手指。每簽完一筆更新 v-model（PNG data URL，空白為 null），也可以輸出 SVG 或只裁出有簽名的範圍。
          簽名區固定白底黑字（像一張紙），深色模式也不反轉。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptSignaturePad } from '@/components/library'</code>
        </p>
        <div class="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_260px]">
          <div class="space-y-3">
            <ChptSignaturePad
              ref="signatureRef"
              v-model="signature"
              label="品保放行簽名"
              :height="180"
              trim
              :error-text="signatureError"
              @begin="signatureError = ''"
            />
            <div class="flex flex-wrap gap-2">
              <ChptButton size="sm" icon="verified" @click="releaseLot">放行</ChptButton>
              <ChptButton size="sm" is-outline icon="download" :disabled="!signature" @click="downloadSignature">下載 SVG</ChptButton>
            </div>
          </div>
          <div class="rounded-lg border border-stroke-light bg-surface-secondary p-3 text-sm">
            <p class="mb-2 font-medium text-content-primary">v-model 預覽（trim）</p>
            <!-- 簽名圖是透明底深色筆跡：預覽時放在白底上 -->
            <div class="flex h-24 items-center justify-center rounded border border-stroke-light" style="background: #fff">
              <img v-if="signature" :src="signature" alt="簽名預覽" class="max-h-20 max-w-full" />
              <span v-else class="text-xs" style="color: #6b7280">尚未簽名</span>
            </div>
            <p class="mt-2 text-xs text-content-tertiary" aria-live="polite">{{ releaseMsg }}</p>
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="signatureSample" />
        <ApiTable of="ChptSignaturePad" title="Props" :rows="signatureProps" />
        <ApiTable of="ChptSignaturePad" title="Events" :rows="signatureEvents" />
        <ApiTable of="ChptSignaturePad" title="方法（ref）" :rows="signatureMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>簽名只能用指標（手指、筆、滑鼠）完成；無法使用指標的使用者需要另一種確認方式（例如輸入工號與密碼），
          請在流程上提供替代方案。存檔時建議存 v-model 的圖片；要做筆跡比對或之後重新編輯時，另外存 <code>getStrokes()</code> 的資料。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptChecklist ============ -->
    <section id="chpt-checklist" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptChecklist 點檢表</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>設備日常點檢、首件檢查、IPQC 巡檢 —— 平板上逐項確認、量測、拍照。目視項目選合格 / 不合格 / 不適用（大按鍵）；
          量測項目填數值後<strong>依上下限自動判定</strong>，作業員不能自己選合格。不合格時必須填原因；可以附照片。
          上方有進度與不合格數，可以只看待處理或不合格的項目。<code>validate()</code> 標出未填與缺原因的項目並捲到第一個；
          <code>#footer</code> 插槽放簽名與送出按鈕。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptChecklist.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptChecklist ref="checklistRef" v-model="checkResults" :items="checkItems" numpad allow-photos>
            <template #footer="{ summary }">
              <div class="mt-2 grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                <ChptSignaturePad v-model="checkSignature" label="點檢人員簽名" :height="120" :error-text="checkSignError" @begin="checkSignError = ''" />
                <div class="flex flex-col items-start gap-2 md:items-end">
                  <ChptButton icon="task_alt" @click="submitChecklist">送出點檢（{{ summary.done }}/{{ summary.total }}）</ChptButton>
                  <ChptButton size="sm" is-outline @click="checklistRef?.reset(); checkSignature = null; checkMsg = ''">清除重填</ChptButton>
                </div>
              </div>
              <p class="mt-2 text-sm text-content-secondary" aria-live="polite">{{ checkMsg }}</p>
            </template>
          </ChptChecklist>
        </div>
        <ChptCodeBlock class="mt-6" :code="checklistSample" />
        <ApiTable of="ChptChecklist" title="Props" :rows="checklistProps" />
        <ApiTable of="-" title="ChecklistItem（items 的每一筆）" :rows="checklistItemRows" />
        <ApiTable of="-" title="ChecklistResult（v-model 的每一項）" :rows="checklistResultRows" />
        <ApiTable of="ChptChecklist" title="Events" :rows="checklistEvents" />
        <ApiTable of="ChptChecklist" title="Slots" :rows="checklistSlots" />
        <ApiTable of="ChptChecklist" title="方法（ref）" :rows="checklistMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>量測項目的合格與否由上下限決定（等於界限算合格），存進 v-model 的 status 也會跟著數值重算。
          照片預設讀成 data URL 存在結果裡，檔案大時請用 <code>photo-reader</code> 先上傳、只存網址。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptMeasurementSheet ============ -->
    <section id="chpt-measurement-sheet" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMeasurementSheet 量測記錄表</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>首件檢驗（FAI）、巡檢、出貨檢驗的量測輸入。每列一個量測項目（圖面球號、規格、特殊特性 CC / SC、量具），每欄一個樣品；
          輸入後立即判定，超差的格子標紅，最右邊是最小 / 最大值與「最偏離中心」的位置（越靠兩端越接近規格界限）。
          <strong>按 Enter 跳下一格</strong>（<code>entryOrder</code>：同一樣品往下，或同一特性往右），會送出 Enter 的數位量具可以直接接上。計數值（外觀、毛邊）選 OK / NG。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptMeasurementSheet.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-4">
            <ChptSegmented v-model="msOrder" :options="msOrderOptions" size="sm" aria-label="Enter 的移動方向" />
            <ChptSwitch v-model="msReadonly" label="唯讀" />
            <ChptButton size="xs" color="secondary" is-outline @click="msValues = {}">清空</ChptButton>
            <span class="text-xs text-content-secondary" aria-live="polite">{{ msLast }}</span>
          </div>
          <ChptMeasurementSheet
            v-model="msValues"
            :characteristics="msChars"
            :samples="5"
            :sample-labels="['首件', '#2', '#3', '#4', '#5']"
            :entry-order="msOrder"
            :readonly="msReadonly"
            title="FAI：外殼 A1024-03（Rev.C）"
            @complete="(s) => (msLast = `量測完成：${s.verdict === 'pass' ? '合格' : '不合格'}`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="msSample" />
        <ApiTable of="ChptMeasurementSheet" title="Props" :rows="msProps" />
        <ApiTable of="-" title="MeasureChar 與計算函式" :rows="msDataRows" />
        <ApiTable of="ChptMeasurementSheet" title="Events" :rows="msEvents" />
        <ApiTable of="ChptMeasurementSheet" title="方法（ref）" :rows="msMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptWorkInstruction ============ -->
    <section id="chpt-work-instruction" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptWorkInstruction 作業指導書</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>現場一步一步照著做 —— 換線、設備保養、首件檢驗、組裝。每一步有圖片（可加編號標記）、說明、注意事項與規格；
          要勾選確認或輸入量測值（超出上下限不能下一步）才能前進，<code>minSeconds</code> 可要求至少停留幾秒。完成的步驟可以回去看，未完成的不能跳過。
          平板上左右滑動切換。紀錄（每一步的時間、量測值）用 <code>v-model:record</code> 保存，中斷後可以接著做；完成時送出 <code>complete</code>。
          ChptChecklist 是一張表一次填完；這裡是有順序、有圖的步驟。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptWorkInstruction.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptWorkInstruction
            v-model:record="wiRecord"
            v-model:current="wiCurrent"
            :steps="wiSteps"
            title="SMT 換線 SOP（PCB-A12 → B07）"
            @complete="(s) => toast.success(`換線完成，共 ${Math.round(s.durationMs / 1000)} 秒`)"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="wiSample" />
        <ApiTable of="ChptWorkInstruction" title="Props" :rows="wiProps" />
        <ApiTable of="-" title="WiStep" :rows="wiDataRows" />
        <ApiTable of="ChptWorkInstruction" title="Events" :rows="wiEvents" />
        <ApiTable of="ChptWorkInstruction" title="方法（ref）" :rows="wiMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptAqlSampling ============ -->
    <section id="chpt-aql-sampling" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptAqlSampling 抽樣檢驗</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>進料檢驗（IQC）、出貨檢驗（OQC）依 ANSI/ASQ Z1.4（ISO 2859-1）抽樣。輸入批量、選檢驗水準，
          每個缺點等級依 AQL 查出樣本數、允收數 Ac、拒收數 Re（表上是箭頭時依標準換方案，樣本數跟著變）。
          邊檢驗邊按 + 記錄已檢數與不良數：任一等級不良數達到 Re 立刻判定拒收，檢完樣本且都在 Ac 以內為允收。
          依最近各批結果（<code>history</code>）提示轉換規則：改為加嚴、減量、或停止檢驗。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptAqlSampling.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">最近各批：</span>
            <ChptSegmented v-model="aqlHistoryKey" :options="aqlHistoryOptions" aria-label="最近各批結果" size="xs" />
          </div>
          <ChptAqlSampling
            v-model="aqlRecord"
            :classes="aqlClasses"
            :history="aqlHistory"
            title="IQC：電源供應器 PSU-65W"
            @verdict="(v) => (v === 'accept' ? toast.success('整批允收') : toast.error('整批拒收'))"
          />
        </div>
        <ChptCodeBlock class="mt-6" :code="aqlSample" />
        <ApiTable of="ChptAqlSampling" title="Props" :rows="aqlProps" />
        <ApiTable of="ChptAqlSampling" title="Events" :rows="aqlEvents" />
        <ApiTable of="ChptAqlSampling" title="方法（ref）" :rows="aqlMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>範圍：</strong>內建 Z1.4 表 I（樣本代字）與表 II-A（正常檢驗、單次抽樣）；加嚴與減量的方案請依標準另行查表，元件只提示何時該轉換。
          查表函式也匯出成 <code>aqlCodeLetter</code>、<code>aqlNormalPlan</code>、<code>aqlVerdict</code>、<code>aqlSwitchingAdvice</code>。
        </p>
      </DocLazy>
    </section>

    <!-- ============ Chpt8DReport ============ -->
    <section id="chpt-8d-report" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">Chpt8DReport 8D 報告</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>客訴與品質異常的問題解決流程。左邊是 D0–D8 步驟與狀態（未開始、進行中、已完成、逾期），右邊編輯目前的步驟：
          每步都有負責人、期限與說明；D1 團隊成員（指定組長）、D2 用 5W2H 描述問題、D3 / D5 / D6 對策、D4 <strong>發生原因與流出原因各一條 5 Why</strong> 與根本原因、
          D7 預防再發（FMEA、管制計畫、作業標準書、教育訓練、水平展開）。<strong>標記完成</strong>前會檢查必填，沒填齊會列出缺什麼；完成後自動跳到下一個還沒完成的步驟。
          D4 有插槽，可以放 ChptFishbone 一起分析。可以匯出 Markdown 文字或列印整份報告。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/Chpt8DReport.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSwitch v-model="eightDReadonly" size="sm" label="唯讀" />
        </div>
        <Chpt8DReport v-model="eightDData" :readonly="eightDReadonly" today="2026-11-27" filename="8D-2611-007" />
        <ChptCodeBlock class="mt-6" :code="eightDSample" />
        <ApiTable of="Chpt8DReport" title="Props" :rows="eightDProps" />
        <ApiTable of="-" title="EightDReport / EightDStep" :rows="eightDDataRows" />
        <ApiTable of="Chpt8DReport" title="Events" :rows="eightDEvents" />
        <ApiTable of="Chpt8DReport" title="Slots" :rows="eightDSlots" />
        <ApiTable of="Chpt8DReport" title="方法（ref）" :rows="eightDMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>各步驟的必填：D0 / D8 說明；D1 至少 2 位成員並指定組長；D2 What 與數量；D3 / D5 至少 1 項對策；
          D4 發生與流出的根本原因都要填並勾選已驗證；D6 說明且對策都已完成；D7 至少 1 項預防再發。完成日期用 <code>today</code>（預設今天）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptNcrDisposition ============ -->
    <section id="chpt-ncr-disposition" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptNcrDisposition 不合格品處置（MRB）</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>不合格品審查（MRB）決定一批不良品怎麼處理。不良數要分配到<strong>重工、報廢、特採、退供應商、全檢挑選</strong>，
          合計必須剛好等於不良數——還差多少或多分配了多少會直接標出來，一鍵把剩下的數量填進某一項。
          下方即時算出損失金額（報廢 = 單位成本、重工 / 挑選 = 每件處理成本）與可以向供應商求償的金額，
          並依處置方式與金額門檻列出需要的簽核角色（例如特採要客戶同意、損失超過 5 萬要廠長）。分配正確才能送出，送出的內容可以直接交給 ChptApprovalFlow。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptNcrDisposition.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="flex flex-wrap items-center gap-3 mb-3">
          <ChptSwitch v-model="ncrReadonly" size="sm" label="唯讀" />
          <ChptButton size="sm" color="secondary" is-outline icon="restart_alt" @click="resetNcr">重設範例</ChptButton>
        </div>
        <div class="bg-surface-secondary rounded-lg p-3 sm:p-4 border border-stroke-light">
          <ChptNcrDisposition v-model="ncrLines" :ncr="ncrInfo" currency="TWD" :readonly="ncrReadonly" @submit="(p) => (ncrLog = `已送出：${p.lines.length} 項處置，總損失 ${p.cost.total.toLocaleString()}，簽核 ${p.approvers.map((a) => a.role).join('、')}`)" />
          <p v-if="ncrLog" class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ ncrLog }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="ncrSample" />
        <ApiTable of="ChptNcrDisposition" title="Props" :rows="ncrProps" />
        <ApiTable of="-" title="NcrInfo / DispositionLine / 計算函式" :rows="ncrDataRows" />
        <ApiTable of="ChptNcrDisposition" title="Events" :rows="ncrEvents" />
        <ApiTable of="ChptNcrDisposition" title="方法（ref）" :rows="ncrMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>全檢挑選只算挑選這一步的成本；挑出來的不良要再開一張 NCR 處置。特採不計損失，但一定要填理由。
          角色是代碼（<code>qa</code>、<code>customer</code>、<code>plantManager</code>…），顯示名稱由語系提供，也可以用 <code>role-labels</code> 改成公司內的職稱。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptCalibrationBoard ============ -->
    <section id="chpt-calibration-board" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCalibrationBoard 量具校驗</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>量具（卡尺、分厘卡、塊規、扭力扳手…）的校驗管理。清單依急迫程度排列：逾期、從未校驗、即將到期（預設 30 天內）、正常、停用，
          可依狀態篩選、用編號或保管單位搜尋。展開一支量具看校驗紀錄並登錄新結果。
          和保養計畫（ChptPmSchedule）最大的不同是<strong>超差影響評估</strong>：校驗前（as-found）超差，代表從上一次合格校驗以來用這支量具量過的東西都可能量錯，
          給了使用紀錄（<code>usage</code>）就會列出這段期間量過的批號，交給品保重新評估。
        </p>
        <p class="mb-4 rounded-lg border border-warning bg-warning-subtle px-3 py-2 text-sm text-warning-on-subtle" data-example-note>
          <strong>範例元件：</strong>不在組件庫的公開 API 內，程式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/ChptCalibrationBoard.vue</code>（計算函式在 <code class="bg-surface-tertiary px-1 py-0.5 rounded">src/examples/utils</code>）。這是綁定特定業務流程的完整畫面，請複製到專案後依實際需求修改。
        </p>
        <div class="bg-surface-secondary rounded-lg p-3 sm:p-4 border border-stroke-light">
          <ChptCalibrationBoard v-model:gauges="gauges" :usage="gaugeUsage" today="2026-12-01" title="品保課 量具" operator="張品保" @record="(p) => (gaugeLog = `${p.gauge.id} 登錄：${p.result.date} 校驗前${p.result.asFound === 'pass' ? '合格' : '超差'}`)" />
          <p v-if="gaugeLog" class="mt-2 text-xs text-content-secondary" aria-live="polite">{{ gaugeLog }}</p>
        </div>
        <ChptCodeBlock class="mt-6" :code="gaugeSample" />
        <ApiTable of="ChptCalibrationBoard" title="Props" :rows="gaugeProps" />
        <ApiTable of="-" title="Gauge / GaugeUsage / 計算函式" :rows="gaugeDataRows" />
        <ApiTable of="ChptCalibrationBoard" title="Events" :rows="gaugeEvents" />
        <ApiTable of="ChptCalibrationBoard" title="方法（ref）" :rows="gaugeMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>日期一律是 <code>YYYY-MM-DD</code>，天數以日曆日計算。影響期間是「上一次調整後合格的校驗日（不含）到這次校驗日（含）」；
          沒有任何合格紀錄時，之前所有的使用紀錄都列入。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptQueryBuilder ============ -->
    <section id="chpt-query-builder" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptQueryBuilder 條件建構器</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>讓使用者自己組查詢條件，例如報表篩選、警報規則、資料匯出條件。AND / OR 群組可以巢狀，
          欄位依型別給對應的運算子與輸入（數字、日期的「介於」、選項的「屬於」可複選）；條目可以拖曳排序或拖到別的群組。
          <code>v-model</code> 是條件的 JSON，交給後端轉成 SQL / API 參數；前端篩選可以直接用 <code>evaluateQuery</code>。
          ChptFilterBar 是固定欄位的快速篩選；這裡是任意組合的條件。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptQueryBuilder, evaluateQuery } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptQueryBuilder ref="qbRef" v-model="qbQuery" :fields="qbFields" allow-not title="工單篩選條件" />
          <div class="mt-3 flex flex-wrap items-center gap-2 text-sm">
            <ChptButton size="xs" is-outline icon="rule" @click="qbValid = qbRef?.validate()">檢查條件</ChptButton>
            <span v-if="qbValid !== null" :class="qbValid ? 'text-success' : 'text-danger'">{{ qbValid ? '條件完整' : '有條件沒填完整' }}</span>
            <span class="ml-auto text-content-secondary">符合 {{ qbMatched.length }} / {{ qbRows.length }} 張工單</span>
          </div>
          <div v-scroll-region="'符合條件的工單'" class="mt-2 overflow-x-auto rounded-md border border-stroke-light focus:outline-none focus-visible:ring-2 focus-visible:ring-stroke-focus">
            <table class="w-full whitespace-nowrap text-xs">
              <thead class="bg-surface-secondary text-left text-content-secondary">
                <tr><th class="px-2 py-1.5 font-medium">工單</th><th class="px-2 py-1.5 font-medium">線別</th><th class="px-2 py-1.5 font-medium">狀態</th><th class="px-2 py-1.5 text-right font-medium">良率</th><th class="px-2 py-1.5 text-right font-medium">數量</th><th class="px-2 py-1.5 font-medium">交期</th><th class="px-2 py-1.5 font-medium">急單</th></tr>
              </thead>
              <tbody class="divide-y divide-stroke-light bg-surface-primary text-content-primary">
                <tr v-for="r in qbMatched" :key="r.orderNo"><td class="px-2 py-1 font-mono">{{ r.orderNo }}</td><td class="px-2 py-1">{{ r.line }}</td><td class="px-2 py-1">{{ qbStatusLabel(r.status) }}</td><td class="px-2 py-1 text-right tabular-nums">{{ r.yield }}</td><td class="px-2 py-1 text-right tabular-nums">{{ r.qty }}</td><td class="px-2 py-1 tabular-nums">{{ r.due }}</td><td class="px-2 py-1">{{ r.urgent ? '是' : '' }}</td></tr>
                <tr v-if="!qbMatched.length"><td colspan="7" class="px-2 py-3 text-center text-content-tertiary">沒有符合的工單</td></tr>
              </tbody>
            </table>
          </div>
          <details class="mt-3 rounded-md border border-stroke-light bg-surface-primary">
            <summary class="cursor-pointer px-3 py-2 text-sm font-medium text-content-primary">條件 JSON（v-model）</summary>
            <ChptCodeBlock class="m-2" :code="qbJson" />
          </details>
        </div>
        <ChptCodeBlock class="mt-6" :code="qbSample" />
        <ApiTable of="ChptQueryBuilder" title="Props" :rows="qbProps" />
        <ApiTable of="-" title="各型別的運算子" :rows="qbOps" />
        <ApiTable of="ChptQueryBuilder" title="Events" :rows="qbEvents" />
        <ApiTable of="ChptQueryBuilder" title="方法（ref）" :rows="qbMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptCronInput ============ -->
    <section id="chpt-cron-input" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptCronInput 排程設定</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>設定報表寄送、資料同步、設備巡檢這類定期工作。選「每 N 分鐘 / 每小時 / 每天 / 每週 / 每月」再點選時間，
          或直接改 cron 表達式（5 欄：分 時 日 月 週），兩邊同步；下方用文字說明並列出接下來幾次執行時間（瀏覽器的時區）。
          表達式寫錯時指出是哪一欄；像 <code>*/10 9-17 * * 1-5</code> 這種簡易設定表達不了的，會切到「自訂」。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptCronInput } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <span class="text-content-secondary">範例：</span>
            <ChptButton v-for="c in cronPresets" :key="c.expr" size="xs" is-outline @click="cronExpr = c.expr">{{ c.label }}</ChptButton>
          </div>
          <ChptCronInput v-model="cronExpr" />
          <p class="mt-3 text-xs text-content-secondary">v-model：<code>{{ cronExpr }}</code></p>
        </div>
        <ChptCodeBlock class="mt-6" :code="cronSample" />
        <ApiTable of="ChptCronInput" title="Props" :rows="cronProps" />
        <ApiTable of="-" title="表達式語法" :rows="cronSyntax" />
        <ApiTable of="ChptCronInput" title="Events" :rows="cronEvents" />
        <ApiTable of="ChptCronInput" title="方法（ref）" :rows="cronMethods" />
      </DocLazy>
    </section>

    <!-- ============ ChptImageCropper ============ -->
    <section id="chpt-image-cropper" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptImageCropper 圖片裁切</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>大頭照、缺陷照片、設備銘牌照片上傳前先裁好需要的範圍。拖曳框移動、拉 8 個把手調整大小、在框外拖曳重畫一個；
          可固定比例、轉 90°、翻轉，滾輪（或雙指）縮放畫面、中鍵拖曳平移。手指在框外上下滑是捲動頁面，往左右拖才是重畫。按「裁切」用 <code>getBlob()</code> / <code>getDataURL()</code> 取得結果，
          可指定輸出大小（例如大頭照固定 256 × 256）。鍵盤：Tab 到裁切框後方向鍵移動（Shift 加快）、Alt + 方向鍵改寬度與高度、+ / − 整個放大縮小。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptImageCropper } from '@/components/library'</code>
        </p>
        <div class="mb-3 flex flex-wrap items-center gap-3 text-sm text-content-secondary">
          <label class="inline-flex items-center gap-2">
            <span>換一張圖：</span>
            <input type="file" accept="image/*" class="text-xs" @change="cropPick" />
          </label>
          <ChptSwitch v-model="cropCircle" label="圓形（大頭照）" />
        </div>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptImageCropper
            ref="cropperRef"
            v-model="cropRect"
            v-model:aspect="cropAspect"
            :src="cropSrc"
            :aspect-options="cropAspectOptions"
            :shape="cropCircle ? 'circle' : 'rect'"
            :height="340"
            preview
          />
          <div class="mt-3 flex flex-wrap items-center gap-3">
            <ChptButton size="sm" icon="crop" @click="cropDo">裁切</ChptButton>
            <span class="text-xs text-content-secondary" aria-live="polite">框：{{ cropRect ? `${cropRect.x}, ${cropRect.y}，${cropRect.width} × ${cropRect.height}` : '—' }}</span>
            <template v-if="cropResult">
              <img :src="cropResult.url" alt="裁切結果" class="h-16 border border-stroke-default" :class="cropCircle ? 'rounded-full' : 'rounded-md'" />
              <span class="text-xs text-content-secondary">{{ cropResult.text }}</span>
            </template>
          </div>
        </div>
        <ChptCodeBlock class="mt-6" :code="cropSample" />
        <ApiTable of="ChptImageCropper" title="Props" :rows="cropProps" />
        <ApiTable of="ChptImageCropper" title="Events" :rows="cropEvents" />
        <ApiTable of="ChptImageCropper" title="方法（ref）" :rows="cropMethods" />
        <ApiTable of="-" title="CropOutputOptions（getCanvas / getBlob / getDataURL 的參數）" :rows="cropOutputRows" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>裁切框的座標是「轉過 / 翻過之後」看到的圖片像素；轉 90° 時框會跟著內容一起轉。
          跨網域的圖片要伺服器允許 CORS 並設定 <code>cross-origin="anonymous"</code>，否則瀏覽器不允許讀出裁切結果。
          輸出 JPEG 沒有透明，圓形以外與空白處會填 <code>background</code>（預設黑色）。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptMentionInput ============ -->
    <section id="chpt-mention-input" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMentionInput 提及輸入</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>交接紀錄、異常回報、留言裡 <code>@人員</code>、<code>#工單</code> / <code>#設備</code>。輸入觸發字元後列出候選（可以接 API 非同步搜尋），
          ↑↓ 選擇、Enter 或 Tab 確定、Esc 關閉；提及顯示成有底色的標籤，刪除時整個一起刪掉，在名字中間打字則變回一般文字。Ctrl / ⌘ + Enter 送出。
          <code>v-model</code> 是帶標記的字串（存檔用），<code>change</code> / <code>submit</code> 另外給純文字與提及清單（通知被提及的人）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMentionInput } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <ChptMentionInput
            v-model="mentionValue"
            :triggers="mentionTriggers"
            :max-length="300"
            label="交接紀錄"
            placeholder="例如：@王 請協助確認 #WO 的首件"
            @submit="mentionSubmit"
          />
          <div class="mt-2 flex flex-wrap items-center gap-2">
            <ChptButton size="sm" icon="send" @click="mentionSubmit(null)">送出</ChptButton>
            <span class="text-xs text-content-secondary">被提及：{{ mentionPeople || '—' }}</span>
          </div>
          <div class="mt-3 rounded-md border border-stroke-light bg-surface-primary p-2 text-xs">
            <div class="text-content-tertiary mb-1">v-model（存檔的值）</div>
            <code class="break-all text-content-primary">{{ mentionValue || '（空）' }}</code>
          </div>
          <ul v-if="mentionPosts.length" class="mt-3 flex flex-col gap-1 text-sm">
            <li v-for="(p, i) in mentionPosts" :key="i" class="rounded-md border border-stroke-light bg-surface-primary px-3 py-2 text-content-primary">
              <template v-for="(seg, k) in p" :key="k">
                <span v-if="seg.mention" class="rounded px-0.5 text-accent-on-subtle bg-accent-subtle">{{ seg.text }}</span>
                <template v-else>{{ seg.text }}</template>
              </template>
            </li>
          </ul>
        </div>
        <ChptCodeBlock class="mt-6" :code="mentionSample" />
        <ApiTable of="ChptMentionInput" title="Props" :rows="mentionProps" />
        <ApiTable of="-" title="MentionTrigger（triggers 的每一項）" :rows="mentionTriggerRows" />
        <ApiTable of="ChptMentionInput" title="Events" :rows="mentionEvents" />
        <ApiTable of="ChptMentionInput" title="Slots" :rows="mentionSlots" />
        <ApiTable of="ChptMentionInput" title="方法（ref）" :rows="mentionMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>顯示存好的內容時，用 <code>parseMentions(value, ['@', '#'])</code> 拆出純文字與提及位置，自己決定怎麼畫（例如連到人員頁）。
          觸發字元前面要是開頭、空白或標點，<code>a@b.com</code> 這種 email 不會跳出候選。輸入法組字中不會改動輸入框。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptMaskedInput ============ -->
    <section id="chpt-masked-input" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptMaskedInput 格式化輸入</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>序號、MAC 位址、IP、電話、料號、日期碼這類固定格式。分隔符號自動補上（自己打也可以），不合格式的字元直接擋掉並提示；
          貼上 <code>aa bb cc dd ee ff</code> 這種帶空白的字串會自動整理；Backspace / Delete 會跳過分隔符號。聚焦時用底線顯示還沒填的位置。
          掃描槍也能用（多數掃描槍最後會送 Enter，可接 <code>@enter</code>）。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptMaskedInput, MASK_PRESETS, validIPv4 } from '@/components/library'</code>
        </p>
        <div class="bg-surface-secondary rounded-lg p-4 border border-stroke-light">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <ChptMaskedInput v-model="maskSerial" mask="SN-####-AAAA" uppercase clearable label="產品序號" prefix-icon="qr_code_2" @complete="maskLog(`序號填完：${$event.masked}`)" @enter="maskLog(`Enter：${$event.masked}`)" />
              <p class="mt-1 text-xs text-content-tertiary">v-model：<code>{{ maskSerial || '（空）' }}</code></p>
            </div>
            <div>
              <ChptMaskedInput v-model="maskMac" :mask="MASK_PRESETS.mac" uppercase label="設備 MAC 位址" />
              <p class="mt-1 text-xs text-content-tertiary">試試貼上 <code>00 1a 2b 3c 4d 5e</code></p>
            </div>
            <div>
              <ChptMaskedInput v-model="maskIp" :mask="MASK_PRESETS.ipv4" :validate="validIPv4" label="PLC IP" :error-text="maskIpError" />
              <p class="mt-1 text-xs text-content-tertiary">每段 1～3 位數，打 <code>.</code> 跳下一段；超過 255 時標紅</p>
            </div>
            <div>
              <ChptMaskedInput v-model="maskPhone" :mask="['####-####', '(##) ####-####']" unmask label="聯絡電話" />
              <p class="mt-1 text-xs text-content-tertiary">8 碼 / 含區碼 10 碼依長度自動選；<code>unmask</code> 只存數字：<code>{{ maskPhone || '（空）' }}</code></p>
            </div>
          </div>
          <ul v-if="maskEvents.length" class="mt-3 text-xs text-content-secondary list-disc pl-5">
            <li v-for="(e, i) in maskEvents" :key="i">{{ e }}</li>
          </ul>
        </div>
        <ChptCodeBlock class="mt-6" :code="maskSample" />
        <ApiTable of="ChptMaskedInput" title="Props" :rows="maskProps" />
        <ApiTable of="-" title="格式語法" :rows="maskSyntaxRows" />
        <ApiTable of="ChptMaskedInput" title="Events" :rows="maskEventRows" />
        <ApiTable of="ChptMaskedInput" title="方法（ref）" :rows="maskMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong>在中間插入字元時後面的字會往後擠，擠到型別不符的位置（例如數字擠到字母位置）會被丟掉。有可省略位置（例如 IP）時，
          <code>unmask</code> 的值無法還原分段（<code>192168110</code> 不知道怎麼切），這類格式請用格式化後的值。只想格式化顯示（例如表格裡）可以用 <code>formatMask(value, mask)</code>。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptUpload ============ -->
    <section id="chpt-upload" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptUpload 檔案上傳</h2>
        <p class="text-sm text-content-secondary mb-4">
          <strong>使用時機：</strong>附件、圖片、報表等一般檔案上傳（要把 Excel 讀成資料請用 ChptExcelUploader）。
          上傳方式由你的 <code>request</code> 函式決定，元件負責格式／大小／數量檢查、進度、取消與重試。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptUpload } from '@/components/library'</code>
        </p>

        <div class="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div>
            <h3 class="text-sm font-semibold text-content-secondary mb-2">拖放 + 自動上傳（檔名含 fail 會模擬失敗）</h3>
            <ChptUpload
              v-model="uploadFiles"
              multiple
              accept=".pdf,.xlsx,.csv,image/*"
              :max-size="20 * 1024 * 1024"
              :max-count="5"
              :request="fakeRequest"
            />
          </div>
          <div>
            <h3 class="text-sm font-semibold text-content-secondary mb-2">按鈕樣式、只收集檔案（隨表單一起送出）</h3>
            <ChptUpload v-model="plainFiles" :drag="false" accept=".xlsx" button-text="選擇 Excel" />
            <p class="mt-2 text-xs text-content-tertiary">目前：{{ plainFiles.map((f) => f.name).join('、') || '（無）' }}</p>
          </div>
        </div>

        <div class="mt-6">
          <ChptCodeBlock :code="uploadSample" />
        </div>
        <ApiTable of="ChptUpload" title="Props" :rows="uploadProps" />
        <ApiTable of="ChptUpload" title="Events" :rows="uploadEvents" />
        <ApiTable of="ChptUpload" title="方法（ref）" :rows="uploadMethods" />
        <p class="text-sm text-content-secondary mt-4">
          <strong>注意：</strong><code>accept</code> 只是檔案對話框的建議（使用者可以選「所有檔案」，拖放更完全不受限），
          所以元件會再檢查一次並說明拒絕原因。上傳中按 ✕ 會透過 <code>AbortSignal</code> 真的中止請求。
          檔案選擇框以 sr-only 隱藏，仍可用 Tab 聚焦、Enter 開啟。
        </p>
      </DocLazy>
    </section>

    <!-- ============ ChptDropOverlay / useDropZone ============ -->
    <section id="chpt-drop-overlay" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptDropOverlay / useDropZone 拖放檔案</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>匯入頁、附件、不良照片：使用者常常直接從檔案總管把檔案拖到「頁面上」，沒對準上傳框就會變成瀏覽器打開那個檔案、離開目前頁面。
          放一個 <code>ChptDropOverlay</code>，拖進來時出現「放開以加入檔案」，放開時依 <code>accept</code> / <code>max-size</code> / <code>max-files</code> 檢查。
        </p>
        <ul class="text-sm text-content-secondary mb-2 list-disc pl-5 space-y-1">
          <li>預設整頁；<code>contained</code> 只蓋住父元素（父元素要 <code>position: relative</code>）</li>
          <li>只理會檔案的拖曳：拖文字、拖排序清單不會出現；頁面裡的 <code>ChptUpload</code> 已經接住的不會重複收到</li>
          <li><code>@drop</code> 給接受的檔案，<code>@reject</code> 給被拒的（附 <code>reason</code> 與可以直接顯示的 <code>message</code>）</li>
        </ul>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptDropOverlay, useDropZone } from '@/components/library'</code>
          —— 從桌面拖幾張圖片或 PDF 進來試試看（超過 5 MB 或其他類型會被拒）。
        </p>
        <DropOverlayDemo />
        <ChptCodeBlock class="mt-6" :code="dropOverlaySample" />
        <ApiTable of="ChptDropOverlay" title="ChptDropOverlay Props / Events / Slots" :rows="dropOverlayProps" />
        <ApiTable of="-" title="useDropZone(target, options)" :rows="dropZoneApi" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>拖放只有滑鼠能用，頁面上一定要另外有「選擇檔案」按鈕給鍵盤與觸控使用者。
          放開前瀏覽器只給檔案數量、不給檔名與大小，所以檢查只能在放開後做。</p>
      </DocLazy>
    </section>

    <!-- ============ ChptFileList ============ -->
    <section id="chpt-file-list" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptFileList 附件清單</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>工單、客訴、簽核單下方「已經上傳」的附件。依副檔名顯示類型圖示（圖片顯示縮圖）、大小、上傳者與時間；
          圖片可直接預覽並左右切換，PDF 在新分頁開啟，其他類型下載。上傳中的檔案請用 ChptUpload，上傳完成後改用這個顯示。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptFileList } from '@/components/library'</code>
        </p>
        <div class="rounded-lg border border-stroke-light bg-surface-secondary p-4" data-file-list-demo>
          <div class="mb-3 flex flex-wrap items-center gap-3">
            <ChptSegmented v-model="fileListLayout" :options="fileListLayoutOptions" aria-label="版面" size="xs" />
            <ChptButton label="重設附件" icon="restart_alt" size="sm" is-outline @click="resetFileList" />
          </div>
          <ChptFileList :items="fileListItems" :layout="fileListLayout" removable label="客訴 CS-2611-018 附件" @remove="(item) => (fileListItems = fileListItems.filter((f) => f !== item))" />
        </div>
        <ChptCodeBlock class="mt-6" :code="fileListSample" />
        <ApiTable of="ChptFileList" title="Props / Events / Slots" :rows="fileListProps" />
        <ApiTable of="-" title="FileListItem" :rows="fileListItemRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>刪除先在同一列確認（不另外彈出），確認後送出 <code>remove</code>，
          由使用端呼叫 API 並從 <code>items</code> 移除；移除後焦點移到清單並報讀「已刪除 …」。每個按鈕的名稱都帶檔名。
          網址只接受 http(s)、站內路徑與 <code>blob:</code>，<code>javascript:</code> 這類網址不會變成連結；沒有 <code>url</code> 的檔案不顯示預覽與下載。</p>
      </DocLazy>
    </section>

    <section id="chpt-photo-capture" class="mb-12 bg-surface-primary rounded-xl shadow-md p-4 sm:p-8 border border-stroke-light scroll-mt-24">
      <DocLazy>
        <h2 class="text-2xl font-bold text-content-primary mb-2">ChptPhotoCapture 拍照存證</h2>
        <p class="text-sm text-content-secondary mb-2">
          <strong>使用時機：</strong>巡檢異常、不良品、出貨裝箱、設備故障「拍幾張照片附在單據上」。平板 / 手機直接開後鏡頭拍，
          拍下的照片先縮小壓縮（預設最長邊 1600、JPEG 0.85，一張約 300 KB），右下角印上拍攝時間（可加工單號），上傳快也不怕事後被調包。
          沒有相機、或權限被拒時，仍可從相簿 / 檔案選。到張數上限自動關閉相機；縮圖點開放大、可刪除。
        </p>
        <p class="text-sm text-content-secondary mb-4">
          <strong>引入：</strong><code class="bg-surface-tertiary px-1 py-0.5 rounded">import { ChptPhotoCapture, releasePhotos } from '@/components/library'</code>
        </p>
        <PhotoCaptureDemo />
        <ChptCodeBlock class="mt-6" :code="photoCaptureSample" />
        <ApiTable of="ChptPhotoCapture" title="Props" :rows="photoCaptureProps" />
        <ApiTable of="ChptPhotoCapture" title="Events" :rows="photoCaptureEvents" />
        <ApiTable of="ChptPhotoCapture" title="方法（ref）" :rows="photoCaptureMethods" />
        <ApiTable of="-" title="PhotoItem" :rows="photoItemRows" />
        <ApiTable of="-" title="工具函式" :rows="photoHelperRows" />
        <p class="text-sm text-content-secondary mt-4"><strong>注意：</strong>相機只能在 HTTPS（或 localhost）的網頁使用；分頁切到背景、元件卸載時會關閉相機。
          照片的 <code>url</code> 是 blob 網址，元件刪除照片時會釋放；整批上傳完、不再顯示時請呼叫 <code>releasePhotos(items)</code>。
          從相簿選的照片依 EXIF 轉正，拍攝時間取檔案的修改時間。</p>
      </DocLazy>
    </section>
  </div>
</template>

<script setup>
import { vScrollRegion } from '@/components/library/shared/scrollRegion'
import DocLazy from './_DocLazy.vue'
import { lazyDemo } from './docLazy.js'
import { computed, defineAsyncComponent, h, reactive, ref, useTemplateRef } from 'vue'
import { ChptForm, ChptFormItem, evaluateQuery, useToast, ChptInput, ChptSelect, ChptInputNumber, ChptRadio, ChptDatePicker, ChptTextarea, ChptUpload, MASK_PRESETS, validIPv4, parseMentions, ChptSwitch, ChptButton, ChptSegmented, ChptCodeBlock } from '@/components/library'
import ApiTable from './_ApiTable.vue'
import DropOverlayDemo from './_DropOverlayDemo.vue'
import PhotoCaptureDemo from './_PhotoCaptureDemo.vue'
import { toKeyValueObject } from '@/components/library'
import { useUnsavedChanges, ChptConfirmHost } from '@/components/library'

// 只在下方段落用到的元件：段落渲染時才下載
const ChptFormList = lazyDemo(() => import('@/components/library/ui/ChptFormList.vue'))
const ChptKeyValueEditor = lazyDemo(() => import('@/components/library/ui/ChptKeyValueEditor.vue'))
const ChptFormFooter = lazyDemo(() => import('@/components/library/ui/ChptFormFooter.vue'))
const ChptStepForm = lazyDemo(() => import('@/components/library/ui/ChptStepForm.vue'))
const ChptSchemaForm = lazyDemo(() => import('@/components/library/ui/ChptSchemaForm.vue'))
const ChptSignaturePad = lazyDemo(() => import('@/components/library/ui/ChptSignaturePad.vue'))
const ChptQueryBuilder = lazyDemo(() => import('@/components/library/ui/ChptQueryBuilder.vue'))
const ChptCronInput = lazyDemo(() => import('@/components/library/ui/ChptCronInput.vue'))
const ChptMaskedInput = lazyDemo(() => import('@/components/library/ui/ChptMaskedInput.vue'))
const ChptMentionInput = lazyDemo(() => import('@/components/library/ui/ChptMentionInput.vue'))
const ChptImageCropper = lazyDemo(() => import('@/components/library/ui/ChptImageCropper.vue'))
const ChptChecklist = lazyDemo(() => import('@/examples/ChptChecklist.vue'))
const ChptMeasurementSheet = lazyDemo(() => import('@/examples/ChptMeasurementSheet.vue'))
const ChptWorkInstruction = lazyDemo(() => import('@/examples/ChptWorkInstruction.vue'))
const ChptAqlSampling = lazyDemo(() => import('@/examples/ChptAqlSampling.vue'))
const Chpt8DReport = lazyDemo(() => import('@/examples/Chpt8DReport.vue'))
const ChptNcrDisposition = lazyDemo(() => import('@/examples/ChptNcrDisposition.vue'))
const ChptCalibrationBoard = lazyDemo(() => import('@/examples/ChptCalibrationBoard.vue'))

/**
 * 富文字編輯器（Tiptap，約 400 kB）改成用到才載入：原本跟著整個表單頁一起打包，
 * 進這一頁要先下載 541 kB。載入前放一塊與範例同高（260px）的佔位，避免版面跳動。
 */
const ChptRichTextEditor = defineAsyncComponent({
  loader: () => import('@/components/library/ui/ChptRichTextEditor.vue'),
  loadingComponent: { render: () => h('div', { class: 'h-[260px] animate-pulse rounded-md border border-stroke-default bg-surface-secondary', 'aria-hidden': 'true' }) },
  delay: 0,
})

// ---- useUnsavedChanges ----
const unsavedForm = reactive({ name: 'PCB 迴焊 A', temp: 245 })
const unsaved = useUnsavedChanges(() => unsavedForm)
const unsavedLog = ref('')
function saveUnsaved() {
  unsaved.markSaved()
  unsavedLog.value = '已儲存，換頁不會再提醒。'
}
async function closeUnsaved() {
  unsavedLog.value = (await unsaved.confirmLeave()) ? '面板已關閉（示範：實際上這裡會關掉抽屜或對話框）。' : '留在面板繼續編輯。'
}
const unsavedSample = `const form = reactive({ name: '', temp: 0 })
const { dirty, markSaved, confirmLeave, bypass } = useUnsavedChanges(() => form)

async function save() {
  await api.save(form)
  markSaved()                          // 目前的值成為新的基準
}
async function remove() {
  await api.remove(id)
  await bypass(() => router.push('/recipes'))   // 刪除後導回列表，不必再問
}
// 不是換頁的「離開」：關抽屜、切頁籤
async function closeDrawer() {
  if (await confirmLeave()) open.value = false
}`
const unsavedOptions = [
  { name: 'source', type: 'Ref | getter', def: '—', desc: '要追蹤的資料（reactive 物件、ref 或 getter）；與建立時的快照深比較' },
  { name: 'isDirty', type: '() => boolean', def: '—', desc: '自己判斷是否有變更（給了就不做深比較）' },
  { name: 'enabled', type: 'MaybeRefOrGetter<boolean>', def: 'true', desc: '暫時關閉提醒（例如唯讀模式）' },
  { name: 'beforeUnload', type: 'boolean', def: 'true', desc: '關閉 / 重新整理分頁時提醒（瀏覽器內建對話框，文字無法自訂）' },
  { name: 'router', type: 'boolean', def: 'true', desc: '換頁時提醒（需要 vue-router；有 ChptConfirmHost 用它，沒有時用 window.confirm）' },
  { name: 'ignoreSamePath', type: 'boolean', def: 'true', desc: '路徑相同、只改 query / hash 時不提醒' },
  { name: 'title / message / leaveText / stayText', type: 'string', def: '語系', desc: '對話框文字' },
  { name: 'confirm', type: '() => boolean | Promise<boolean>', def: '—', desc: '自訂詢問方式；回傳 true 表示可以離開' },
  { name: 'onLeave', type: '() => void', def: '—', desc: '使用者確認離開後呼叫（例如清掉草稿）' },
]
const unsavedReturns = [
  { name: 'dirty', type: 'ComputedRef<boolean>', def: '—', desc: '是否有未儲存變更' },
  { name: 'markSaved()', type: '() => void', def: '—', desc: '以目前的值當新的基準（儲存成功後呼叫）' },
  { name: 'confirmLeave()', type: '() => Promise<boolean>', def: '—', desc: '沒變更直接 true；有變更時詢問，選離開才 true' },
  { name: 'bypass(fn)', type: '(fn) => Promise<T>', def: '—', desc: '執行 fn 期間不攔（刪除後導頁、儲存後跳頁）' },
]

// ---- ChptFormFooter ----
const footerLines = [
  { label: 'SMT-1', value: 'SMT-1' },
  { label: 'SMT-2', value: 'SMT-2' },
  { label: 'DIP-1', value: 'DIP-1' },
]
const footerForm = reactive({ wo: 'WO-2412-0031', line: 'SMT-1', qty: 1200, temp: 245, speed: 90, operator: '陳美玲', note: '' })
let footerSaved = { ...footerForm }
// 示範頁不攔換頁（上一節已示範），只用 dirty
const footerUnsaved = useUnsavedChanges(() => footerForm, { router: false, beforeUnload: false })
const footerRules = { wo: [{ required: true, message: '請輸入工單號' }], qty: [{ required: true, message: '請輸入計畫數量' }] }
const footerSaving = ref(false)
const footerLog = ref('')
async function saveFooter() {
  footerSaving.value = true
  await new Promise((r) => setTimeout(r, 900))
  footerSaving.value = false
  footerSaved = { ...footerForm }
  footerUnsaved.markSaved()
  footerLog.value = `已儲存 ${footerForm.wo}`
}
function discardFooter() {
  Object.assign(footerForm, footerSaved)
  footerLog.value = '已回到上次儲存的內容'
}
const formFooterSample = `<ChptForm :model="form" :rules="rules" @submit="save">
  …欄位…
  <ChptFormFooter
    :dirty="dirty"
    :saving="saving"
    cancelable
    @cancel="router.back()"
    @discard="Object.assign(form, saved)"
  />
</ChptForm>

// dirty 可以來自 useUnsavedChanges（順便攔換頁）
const { dirty, markSaved } = useUnsavedChanges(() => form)
async function save() {
  saving.value = true
  try {
    await api.save(form)
    saved = { ...form }
    markSaved()
  } finally {
    saving.value = false
  }
}`
const formFooterProps = [
  { name: 'dirty', type: 'boolean', def: 'false', desc: '有未儲存的變更：左側顯示提示、出現「捨棄變更」' },
  { name: 'saving', type: 'boolean', def: 'false', desc: '儲存中：按鈕轉圈、顯示「儲存中…」，擋重複送出（aria-disabled，焦點不會掉）' },
  { name: 'saveDisabled', type: 'boolean', def: 'false', desc: '不能儲存（按鈕仍可聚焦，按了不送出）' },
  { name: 'cancelable', type: 'boolean', def: 'false', desc: '顯示「取消」' },
  { name: 'discardable', type: 'boolean', def: 'true', desc: '有變更時顯示「捨棄變更」' },
  { name: 'confirmDiscard', type: 'boolean', def: 'true', desc: '捨棄前確認（有 ChptConfirmHost 用對話框，否則 window.confirm）' },
  { name: 'form', type: 'string', def: "''", desc: '要送出的表單 id（操作列不在 <form> 裡時）' },
  { name: 'hotkey', type: 'string', def: "'mod+s'", desc: '儲存快捷鍵；空字串關閉' },
  { name: 'sticky', type: 'boolean', def: 'true', desc: '黏在捲動容器底部' },
  { name: 'saveText', type: 'string', def: '「儲存」', desc: '儲存鈕文字' },
  { name: 'savingText', type: 'string', def: '「儲存中…」', desc: '儲存中的文字' },
  { name: 'cancelText', type: 'string', def: '「取消」', desc: '取消鈕文字' },
  { name: 'discardText', type: 'string', def: '「捨棄變更」', desc: '捨棄鈕文字' },
]
const formFooterEvents = [
  { name: 'save', params: '()', desc: '按「儲存」或快捷鍵（不在表單裡時；在表單裡聽表單的 submit）' },
  { name: 'cancel', params: '()', desc: '按「取消」' },
  { name: 'discard', params: '()', desc: '確認捨棄變更（由你把資料還原）' },
]
const formFooterSlots = [
  { name: 'status', params: '{ dirty, saving }', desc: '左側狀態（例如換成 ChptSaveStatus）' },
  { name: 'default', params: '{ dirty, saving }', desc: '儲存鈕左邊的其他按鈕（例如「儲存並新增」）' },
]

// ---- ChptSignaturePad ----
const signatureRef = ref(null)
const signature = ref(null)
const signatureError = ref('')
const releaseMsg = ref('')
function releaseLot() {
  if (!signature.value) {
    signatureError.value = '放行前請先簽名'
    return
  }
  releaseMsg.value = `已放行（簽名圖 ${Math.round(signature.value.length / 1024)} KB）`
}
function downloadSignature() {
  const svg = signatureRef.value?.toSVG({ trim: true })
  if (!svg) return
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  a.download = 'signature.svg'
  a.click()
  URL.revokeObjectURL(a.href)
}
const signatureSample = `<ChptFormItem prop="signature" label="品保放行簽名">
  <ChptSignaturePad v-model="form.signature" :height="180" trim />
</ChptFormItem>

<!-- 輸出 SVG（向量，列印清楚） / 筆跡資料（存回後端可再載入） -->
const svg = padRef.value.toSVG({ trim: true })
const strokes = padRef.value.getStrokes()`
const signatureProps = [
  { name: 'modelValue', type: 'string | null', def: 'null', desc: '簽名圖（data URL）；每簽完一筆更新，空白為 null。傳入既有圖片時顯示在底下' },
  { name: 'height', type: 'number', def: '200', desc: '簽名區高度（px）' },
  { name: 'width', type: 'string', def: "'100%'", desc: '寬度（CSS 值）' },
  { name: 'penColor', type: 'string', def: "'#111827'", desc: '筆跡顏色（簽名區固定白底，請用深色）' },
  { name: 'minWidth / maxWidth', type: 'number', def: '0.8 / 2.8', desc: '線寬範圍（px）：寫得快變細、慢變粗' },
  { name: 'trim', type: 'boolean', def: 'false', desc: 'v-model 只輸出有簽名的範圍（四周留 8px）' },
  { name: 'exportBackground', type: 'string | null', def: 'null', desc: '輸出的背景色；不給為透明' },
  { name: 'exportType', type: "'image/png' | 'image/jpeg' | 'image/webp'", def: "'image/png'", desc: 'v-model 的圖片格式（JPEG 沒有透明，請搭配 exportBackground）' },
  { name: 'label / placeholder', type: 'string', def: '語系', desc: '螢幕閱讀器念的名稱／空白時的提示' },
  { name: 'showToolbar', type: 'boolean', def: 'true', desc: '顯示提示與復原、清除按鈕' },
  { name: 'errorText', type: 'string', def: "''", desc: '錯誤訊息（邊框變紅、以 alert 念出）' },
  { name: 'disabled / readonly', type: 'boolean', def: 'false', desc: '禁用／唯讀（顯示簽名，不能再畫）' },
]
const signatureEvents = [
  { name: 'update:modelValue', params: '(value: string | null)', desc: '每簽完一筆、復原、清除時' },
  { name: 'begin', params: '()', desc: '開始一筆（可用來清掉錯誤訊息）' },
  { name: 'end', params: '(strokeCount: number)', desc: '完成一筆' },
  { name: 'clear', params: '()', desc: '清除時' },
]
const signatureMethods = [
  { name: 'toDataURL(options?)', type: '({ type, quality, trim, background }) => string', desc: '輸出圖片；空白時為空字串' },
  { name: 'toSVG(options?)', type: '({ trim, background }) => string', desc: '輸出 SVG（只含這次畫的筆跡）' },
  { name: 'getStrokes() / setStrokes(strokes)', type: 'SignatureStroke[]', desc: '取得／載入筆跡資料' },
  { name: 'undo() / clear()', type: '() => void', desc: '復原上一筆／清除' },
  { name: 'isEmpty()', type: '() => boolean', desc: '是否空白' },
]

// ---- ChptChecklist ----
const checklistRef = ref(null)
const checkItems = [
  { id: 'a1', section: '外觀與安全', label: '安全門連鎖正常', description: '打開安全門，機台應立即停止' },
  { id: 'a2', section: '外觀與安全', label: '刮刀無缺口、無殘膏' },
  { id: 'a3', section: '外觀與安全', label: '鋼板張力與清潔', description: '目視無破孔、無堵孔', allowNA: false },
  { id: 'm1', section: '量測', type: 'measure', label: '刮刀壓力', lsl: 4.5, usl: 6.5, target: 5.5, unit: 'kg', precision: 1 },
  { id: 'm2', section: '量測', type: 'measure', label: '印刷速度', lsl: 20, usl: 60, unit: 'mm/s' },
  { id: 'm3', section: '量測', type: 'measure', label: '錫膏回溫時間', lsl: 4, unit: 'h', precision: 1 },
  { id: 't1', section: '記錄', type: 'text', label: '錫膏批號' },
  { id: 't2', section: '記錄', type: 'text', label: '備註', required: false },
]
const checkResults = ref({ a1: { status: 'ok' }, m1: { value: 5.6, status: 'ok' } })
const checkSignature = ref(null)
const checkSignError = ref('')
const checkMsg = ref('')
function submitChecklist() {
  const summary = checklistRef.value.validate()
  if (!summary.complete) {
    checkMsg.value = `還有 ${summary.missing.length + summary.noteRequired.length} 項需要處理`
    return
  }
  if (!checkSignature.value) {
    checkSignError.value = '送出前請簽名'
    checkMsg.value = ''
    return
  }
  checkMsg.value = `已送出：合格 ${summary.ok}、不合格 ${summary.ng}、不適用 ${summary.na}`
}
const checklistSample = `<ChptChecklist ref="checklistRef" v-model="results" :items="items" numpad allow-photos>
  <template #footer="{ summary }">
    <ChptSignaturePad v-model="signature" label="點檢人員簽名" />
    <ChptButton @click="submit">送出（{{ summary.done }}/{{ summary.total }}）</ChptButton>
  </template>
</ChptChecklist>

const items = [
  { id: 'a1', section: '外觀與安全', label: '安全門連鎖正常' },
  { id: 'm1', section: '量測', type: 'measure', label: '刮刀壓力', lsl: 4.5, usl: 6.5, unit: 'kg', precision: 1 },
  { id: 't1', section: '記錄', type: 'text', label: '錫膏批號' },
]
function submit() {
  const summary = checklistRef.value.validate()   // 標出問題並捲到第一個
  if (summary.complete) save(results.value)
}`
const checklistProps = [
  { name: 'items', type: 'ChecklistItem[]', def: '—', desc: '點檢項目（依 section 分組）' },
  { name: 'modelValue', type: 'Record<string, ChecklistResult>', def: '{}', desc: '各項結果（v-model）' },
  { name: 'requireNoteOnNg', type: 'boolean', def: 'true', desc: '不合格時必須填寫原因' },
  { name: 'allowPhotos', type: 'boolean', def: 'false', desc: 'check 與 measure 項目可附照片（手機會開相機）；個別項目可用 photos 覆寫' },
  { name: 'photoReader', type: '(file: File) => Promise<string>', def: '讀成 data URL', desc: '改成上傳後回傳網址' },
  { name: 'numpad', type: 'boolean', def: 'false', desc: '量測項目旁邊顯示數字鍵盤按鈕' },
  { name: 'showFilter', type: 'boolean', def: 'true', desc: '顯示「全部 / 待處理 / 不合格」篩選' },
  { name: 'readonly / disabled', type: 'boolean', def: 'false', desc: '唯讀（檢視結果）／禁用' },
]
const checklistItemRows = [
  { name: 'id / label', type: 'string', def: '—', desc: '唯一鍵／項目名稱' },
  { name: 'type', type: "'check' | 'measure' | 'text'", def: "'check'", desc: '目視確認／量測值（自動判定）／文字記錄' },
  { name: 'section / description', type: 'string', def: '—', desc: '分組標題／說明（方法、判定標準）' },
  { name: 'required', type: 'boolean', def: 'true', desc: '必填' },
  { name: 'allowNA', type: 'boolean', def: 'true', desc: 'check 項目可以選「不適用」' },
  { name: 'photos', type: 'boolean', def: '依 allowPhotos', desc: '這一項可以附照片（text 項目預設不附）' },
  { name: 'lsl / usl / target', type: 'number', def: '—', desc: 'measure：下限／上限（含等於）／目標值' },
  { name: 'unit / precision', type: 'string / number', def: '—', desc: 'measure：單位／小數位數' },
]
const checklistResultRows = [
  { name: 'status', type: "'ok' | 'ng' | 'na' | null", def: '—', desc: 'check 為選擇；measure、text 依內容自動計算' },
  { name: 'value / text', type: 'number / string', def: '—', desc: 'measure 的數值／text 的內容' },
  { name: 'note', type: 'string', def: '—', desc: '備註；不合格時的原因與處置' },
  { name: 'photos', type: 'string[]', def: '—', desc: '照片（data URL 或網址）' },
  { name: 'at', type: 'string（ISO）', def: '—', desc: '最後填寫時間' },
]
const checklistEvents = [
  { name: 'update:modelValue', params: '(results)', desc: '任何一項改變時' },
  { name: 'change', params: '(itemId: string, result: ChecklistResult)', desc: '某一項改變' },
]
const checklistSlots = [{ name: 'footer', params: '{ summary, validate }', desc: '表單下方（簽名、送出按鈕）' }]
const checklistMethods = [
  { name: 'validate()', type: '() => ChecklistSummary', desc: '標出未填與缺原因的項目、捲到並聚焦第一個；回傳摘要（complete 為可送出）' },
  { name: 'focusItem(id)', type: '(id: string) => void', desc: '捲到並聚焦某一項' },
  { name: 'reset()', type: '() => void', desc: '清除所有結果' },
  { name: 'summary()', type: '() => ChecklistSummary', desc: '目前的完成數、合格／不合格／不適用數與問題清單' },
]

// ---- ChptMeasurementSheet ----
const msChars = [
  { id: 'len', balloon: 1, label: '總長', nominal: 120, tolUpper: 0.1, tolLower: -0.1, unit: 'mm', method: '卡尺', charClass: 'SC' },
  { id: 'hole', balloon: 2, label: '孔徑 ⌀', nominal: 6.5, tolUpper: 0.05, tolLower: 0, unit: 'mm', method: '塞規 / CMM', charClass: 'CC' },
  { id: 'flat', balloon: 3, label: '平面度', upper: 0.05, unit: 'mm', method: '大理石平台 + 針盤' },
  { id: 'thk', balloon: 4, label: '壁厚', lower: 1.8, upper: 2.2, unit: 'mm', method: '卡尺' },
  { id: 'burr', balloon: 5, label: '毛邊 / 外觀', type: 'attribute', method: '目視' },
]
const msValues = ref({
  len: [120.03, 119.98, 120.06, null, null],
  hole: [6.52, 6.51, 6.56, null, null],
  flat: [0.02, 0.03, 0.018, null, null],
  thk: [2.01, 1.97, 2.05, null, null],
  burr: ['OK', 'OK', 'NG', null, null],
})
const msOrder = ref('sample')
const msOrderOptions = [
  { label: '同一樣品往下', value: 'sample' },
  { label: '同一項目往右', value: 'char' },
]
const msReadonly = ref(false)
const msLast = ref('')
const msSample = `<ChptMeasurementSheet
  v-model="values"            // { len: [120.03, 119.98, …], burr: ['OK', 'NG', …] }
  :characteristics="[
    { id: 'len', balloon: 1, label: '總長', nominal: 120, tolUpper: 0.1, tolLower: -0.1, unit: 'mm', charClass: 'SC' },
    { id: 'flat', balloon: 3, label: '平面度', upper: 0.05, unit: 'mm' },          // 單邊規格
    { id: 'burr', balloon: 5, label: '毛邊 / 外觀', type: 'attribute' },          // OK / NG
  ]"
  :samples="5"
  entry-order="sample"        // Enter：同一樣品往下量完所有項目
  @complete="(summary) => api.saveFai(values, summary.verdict)"
/>`
const msProps = [
  { name: 'characteristics', type: 'MeasureChar[]', def: '—', desc: '量測項目（球號、規格、單位、量具、特殊特性）' },
  { name: 'v-model', type: 'Record<id, (number | string | null)[]>', def: '{}', desc: '量測值：每個項目一列、每個樣品一格；計數值為 OK / NG' },
  { name: 'samples', type: 'number', def: '5', desc: '樣品數' },
  { name: 'sampleLabels', type: 'string[]', def: '[]', desc: '樣品名稱（不給時為 #1、#2…）' },
  { name: 'entryOrder', type: "'sample' | 'char'", def: "'sample'", desc: 'Enter 的移動方向：同一樣品往下，或同一項目往右' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
]
const msDataRows = [
  { name: 'MeasureChar', type: "{ id, label, balloon?, type?: 'variable' | 'attribute', nominal?, tolUpper?, tolLower?, lower?, upper?, unit?, decimals?, method?, charClass?: 'CC' | 'SC' }", def: '—', desc: 'lower / upper 優先於 nominal + 公差；只給一邊是單邊規格；小數位數不給時依規格推算' },
  { name: 'judgeMeasurement(char, value)', type: "→ 'ok' | 'ng' | 'empty' | 'invalid'", def: '—', desc: '判定一格（界限上的值算合格）' },
  { name: 'summarizeMeasure(chars, values, samples)', type: '→ MeasureSummary', def: '—', desc: "每個項目的量測數、不合格數、最小 / 最大 / 平均、最偏離位置；整張表的 verdict（'pass' | 'fail' | 'incomplete'）與不合格樣品" },
  { name: 'tolerancePosition(char, value)', type: '→ number | null', def: '—', desc: '在公差帶中的位置：−1 下限、0 中心、+1 上限' },
]
const msEvents = [
  { name: 'update:modelValue', params: '(values)', desc: '任何一格改變' },
  { name: 'change', params: '({ charId, sample, value, judgement })', desc: '改了哪一格與判定（逐筆存檔用）' },
  { name: 'complete', params: '(summary)', desc: '全部填完的那一刻' },
]
const msMethods = [
  { name: 'summary()', type: '() => MeasureSummary', desc: '目前的統計與判定' },
  { name: 'focusCell(charId, sample)', type: '(string, number) => void', desc: '把焦點移到某一格（例如從第一格開始量）' },
  { name: 'clear()', type: '() => void', desc: '清除所有量測值' },
]

// ---- ChptFormList ----
const inspectRef = ref(null)
// ---- ChptStepForm ----
const vendorSteps = [
  { key: 'basic', title: '基本資料', description: '公司與類別', fields: ['name', 'taxId', 'category'] },
  { key: 'contact', title: '聯絡人', description: '窗口與 Email', fields: ['contact', 'email'] },
  { key: 'confirm', title: '確認' },
]
const vendor = reactive({ name: '', taxId: '', category: '', contact: '', email: '', note: '' })
const vendorRules = {
  name: [{ required: true, message: '請輸入公司名稱' }],
  taxId: [{ required: true, message: '請輸入統一編號' }, { pattern: /^\d{8}$/, message: '統一編號是 8 位數字' }],
  category: [{ required: true, message: '請選擇類別' }],
  contact: [{ required: true, message: '請輸入聯絡人' }],
  email: [{ required: true, message: '請輸入 Email' }, { type: 'email' }],
}
const vendorStep = ref(0)
const vendorSaving = ref(false)
const vendorLog = ref('')
function saveVendor(model) {
  vendorSaving.value = true
  setTimeout(() => {
    vendorSaving.value = false
    vendorLog.value = `已建立：${model.name}（${model.taxId}）`
  }, 600)
}
const stepFormSample = `<ChptStepForm v-model:step="step" :model="form" :rules="rules" :steps="steps" :submitting="saving" @submit="save">
  <template #step-basic>
    <ChptFormItem prop="name" label="公司名稱"><ChptInput v-model="form.name" /></ChptFormItem>
  </template>
  <template #step-contact>…</template>
  <template #step-confirm>…（摘要）</template>
</ChptStepForm>

const steps = [
  { key: 'basic', title: '基本資料', fields: ['name', 'taxId'] },   // 下一步只驗證這些
  { key: 'contact', title: '聯絡人', fields: ['contact', 'email'] },
  { key: 'confirm', title: '確認' },
]`
const stepFormProps = [
  { name: 'model / rules', type: 'object / FormRules', def: '— / {}', desc: '同 ChptForm' },
  { name: 'steps', type: 'StepFormStep[]', def: '—', desc: '{ key, title, description?, fields? }；fields 是這一步要驗證的欄位' },
  { name: 'step', type: 'number', def: '0（內部）', desc: '目前步驟（v-model:step）' },
  { name: 'linear', type: 'boolean', def: 'true', desc: '只能依序前進（走過的可以點回去）；false 時任何步驟都能點（往後跳會先驗證目前這一步）' },
  { name: 'submitting', type: 'boolean', def: 'false', desc: '送出中：送出鈕顯示載入中' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '整張表停用' },
  { name: 'labelPosition / labelWidth', type: "'top' | 'left' / string", def: "'top' / '8rem'", desc: '同 ChptForm' },
  { name: 'prevText / nextText / submitText', type: 'string', def: '語系', desc: '按鈕文字' },
]
const stepFormEvents = [
  { name: 'update:step', params: '(step)', desc: '換步驟' },
  { name: 'change', params: '(to, from)', desc: '換步驟' },
  { name: 'submit', params: '(model)', desc: '全部驗證通過' },
  { name: 'invalid', params: '(errors)', desc: '送出時驗證失敗（欄位 → 錯誤訊息）' },
]
const stepFormSlots = [
  { name: 'step-<key>', params: '{ step, index }', desc: '每一步的內容（放 ChptFormItem）' },
  { name: 'extra', params: '{ step, index }', desc: '按鈕列左側（例如「儲存草稿」）' },
]
const stepFormMethods = [
  { name: 'next()', type: '() => Promise<void>', desc: '驗證目前步驟，通過就到下一步' },
  { name: 'prev()', type: '() => void', desc: '回上一步（不驗證）' },
  { name: 'goTo()', type: '(index) => Promise<void>', desc: '跳到某一步（受 linear 限制）' },
  { name: 'submit()', type: '() => Promise<void>', desc: '驗證全部並送出' },
  { name: 'validateStep()', type: '(index?) => Promise<boolean>', desc: '只驗證某一步，不移動焦點' },
]

const inspection = reactive({
  lot: '',
  measures: [{ point: '孔徑 A', value: 3.02 }, { point: '', value: null }],
})
const inspectRules = {
  lot: { required: true },
  // 數字索引換成 *：每一列都套用
  'measures.*.point': { required: true, message: '請輸入量測點' },
  'measures.*.value': [{ required: true, message: '請輸入量測值' }, { type: 'number' }, { min: 0, max: 50 }],
}
const inspectResult = ref('')
async function submitInspection() {
  const { valid, errors } = await inspectRef.value.validate()
  inspectResult.value = valid ? `已送出：${inspection.measures.length} 筆量測值` : `有 ${Object.keys(errors).length} 個欄位需要修正`
}
const formListSample = `<ChptForm :model="form" :rules="rules">
  <ChptFormList
    v-model="form.measures"
    prop="measures"
    label="量測值"
    :create-item="() => ({ point: '', value: null })"
    :min="1"
    :max="8"
    sortable
  >
    <template #default="{ path, index }">
      <ChptFormItem :prop="path('value')" label="量測值">
        <ChptInputNumber v-model="form.measures[index].value" />
      </ChptFormItem>
    </template>
  </ChptFormList>
</ChptForm>

const rules = {
  // 數字索引換成 *：每一列都套用
  'measures.*.value': [{ required: true }, { type: 'number' }],
}`
const formListProps = [
  { name: 'modelValue', type: 'T[]', def: '—', desc: '陣列（v-model）；每打一個字就換一個新物件（{ ...item, qty }）也可以，焦點留在同一列' },
  { name: 'prop', type: 'string', def: "''", desc: '陣列在 ChptForm model 裡的路徑；插槽的 path() 以它為開頭' },
  { name: 'label / itemLabel', type: 'string', def: "''", desc: '整組標題（群組名稱）；每一列的名稱（螢幕閱讀器念「量測值 第 2 筆」）' },
  { name: 'createItem', type: '() => T', def: '() => ({})', desc: '新增一列時的初始值' },
  { name: 'min / max', type: 'number', def: '0 / —', desc: '最少 / 最多幾列；到達時刪除 / 新增鈕停用' },
  { name: 'sortable', type: 'boolean', def: 'false', desc: '每一列顯示上移 / 下移鈕' },
  { name: 'showIndex', type: 'boolean', def: 'true', desc: '每列左側顯示序號' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用新增、刪除、移動' },
  { name: 'addText / emptyText', type: 'string', def: '語系（繁中「新增一列」/「尚無資料…」）', desc: '新增鈕與空狀態的文字' },
]
const formListEvents = [
  { name: 'update:modelValue', params: '(value: T[])', desc: '新增、刪除、移動後的新陣列' },
  { name: 'add', params: '(item, index)', desc: '新增了一列' },
  { name: 'remove', params: '(item, index)', desc: '刪除了一列' },
]
const formListSlots = [
  { name: 'default', params: '{ item, index, path(field?), remove, moveUp, moveDown, canRemove }', desc: '每一列的內容；path("value") 為 "measures.0.value"' },
  { name: 'header', params: '{ count }', desc: '自訂標題列' },
  { name: 'empty', params: '—', desc: '沒有資料時的內容' },
]
const formListMethods = [
  { name: 'add(item?, at?)', type: '(T?, number?) => Promise<number>', desc: '新增一列（不給 item 時用 createItem），回傳索引；超過 max 時回傳 -1' },
  { name: 'remove(index) / move(index, delta)', type: '(number) => void', desc: '刪除；上下移動（delta 為 -1 / 1）' },
]

// ---- ChptRichTextEditor ----
const reportRef = ref(null)
const report = reactive({
  title: 'SMT-3 吸嘴堵塞改善',
  content: '<h2>原因</h2><p>吸嘴<strong>未依保養週期清潔</strong>，錫膏殘留造成堵塞。</p><h2>對策</h2><ul><li><p>保養週期由 7 天改為 3 天</p></li><li><p>換線時加做吸嘴檢查</p></li></ul>',
})
const reportRules = {
  title: { required: true },
  content: { required: true, message: '請填寫改善內容' },
}
const reportResult = ref('')
const richTextSample = `<ChptFormItem prop="content" label="改善內容">
  <ChptRichTextEditor v-model="form.content" :max-length="500" placeholder="原因、對策、效果確認…" />
</ChptFormItem>

<!-- 自訂工具列（'|' 是分隔線） -->
<ChptRichTextEditor v-model="note" :toolbar="['bold', 'italic', '|', 'bulletList', 'link']" :min-height="80" />`
const richTextProps = [
  { name: 'modelValue', type: 'string', def: "''", desc: 'HTML（v-model）；清空時是空字串' },
  { name: 'toolbar', type: 'RichTextTool[]', def: '全部', desc: "bold、italic、underline、strike、heading2、heading3、bulletList、orderedList、blockquote、codeBlock、link、undo、redo、clear；'|' 是分隔線；空陣列不顯示工具列" },
  { name: 'placeholder', type: 'string', def: '語系（繁中「輸入內容…」）', desc: '空白時的提示' },
  { name: 'disabled / readonly', type: 'boolean', def: 'false', desc: '停用；唯讀（不顯示工具列）' },
  { name: 'minHeight / maxHeight', type: 'number', def: '120 / —', desc: '編輯區高度（px；超過 maxHeight 時捲動）' },
  { name: 'maxLength / showCount', type: 'number / boolean', def: '— / false', desc: '字數上限（只提示、超過時標紅，不截斷）；顯示字數' },
  { name: 'ariaLabel', type: 'string', def: '—', desc: '沒有 ChptFormItem 時的名稱' },
  { name: 'errorText', type: 'string', def: '—', desc: '錯誤訊息（在 ChptFormItem 裡時由驗證決定）' },
]
const richTextEvents = [
  { name: 'update:modelValue', params: '(html: string)', desc: '內容改變' },
  { name: 'focus / blur', params: '—', desc: '編輯區取得 / 失去焦點' },
]
const richTextMethods = [
  { name: 'focus()', type: '() => void', desc: '聚焦到編輯區' },
  { name: 'getText()', type: '() => string', desc: '純文字內容' },
  { name: 'editor', type: 'ShallowRef<Editor>', desc: 'Tiptap 的 editor 實例（進階用途）' },
]

// ---- ChptSchemaForm ----
const schemaColumns = ref(2)
const machinesByLine = { 'SMT-1': ['貼片機 A', '貼片機 B', '回焊爐'], 'SMT-2': ['貼片機 C', '回焊爐'], DIP: ['波焊爐', '插件機'] }
const abnormal = reactive({})
const abnormalFields = [
  { type: 'section', label: '發生地點', hint: '機台清單依線別而定' },
  { prop: 'line', label: '線別', type: 'select', required: true, options: Object.keys(machinesByLine).map((v) => ({ label: v, value: v })) },
  {
    prop: 'machine',
    label: '機台',
    type: 'select',
    required: true,
    options: (m) => (machinesByLine[m.line] ?? []).map((v) => ({ label: v, value: v })),
    disabled: (m) => !m.line,
  },
  { prop: 'lot', label: '批號', required: true, rules: { pattern: /^[A-Z0-9-]+$/, message: '只能有英數字與 -' } },
  { prop: 'time', label: '發生時間', type: 'time' },
  { type: 'section', label: '異常內容' },
  {
    prop: 'level',
    label: '等級',
    type: 'radio',
    defaultValue: 'minor',
    options: [{ label: '輕微', value: 'minor' }, { label: '嚴重', value: 'major' }, { label: '停線', value: 'stop' }],
  },
  { prop: 'qty', label: '影響數量', type: 'number', defaultValue: 0, props: { min: 0, unit: 'pcs' }, rules: { type: 'number', min: 0 } },
  {
    prop: 'notify',
    label: '通知對象',
    type: 'checkbox',
    hint: '嚴重以上才需要通知',
    options: [{ label: '線長', value: 'leader' }, { label: '製程工程師', value: 'pe' }, { label: '品保', value: 'qa' }],
    visible: (m) => m.level !== 'minor',
    rules: { required: true, message: '請至少選一位通知對象' },
  },
  { prop: 'stopped', label: '已停機', type: 'switch', visible: (m) => m.level === 'stop' },
  { prop: 'desc', label: '現象描述', type: 'textarea', required: true, span: 'full', props: { rows: 3, maxlength: 200, showCount: true } },
]
const abnormalResult = ref('')
function onAbnormalSubmit(model) {
  abnormalResult.value = JSON.stringify(model, null, 2)
}
const schemaFormSample = `<ChptSchemaForm :model="form" :fields="fields" :columns="2" clear-hidden @submit="save">
  <!-- 特殊欄位自己畫（一樣有標籤與驗證） -->
  <template #field-lot="{ value, setValue }">
    <ChptInput :model-value="value" @update:model-value="(v) => setValue(v.toUpperCase())" />
  </template>
</ChptSchemaForm>

const form = reactive({})
const fields = [
  { type: 'section', label: '發生地點' },
  { prop: 'line', label: '線別', type: 'select', required: true, options: lineOptions },
  // 選項依目前的資料決定；沒選線別時停用
  { prop: 'machine', label: '機台', type: 'select', options: (m) => machinesOf(m.line), disabled: (m) => !m.line },
  { prop: 'lot', label: '批號', required: true },
  { prop: 'level', label: '等級', type: 'radio', options: levels, defaultValue: 'minor' },
  // 條件顯示：隱藏的欄位不驗證；clear-hidden 時一併清掉值
  { prop: 'notify', label: '通知對象', type: 'checkbox', options: people, visible: (m) => m.level !== 'minor' },
  { prop: 'desc', label: '現象描述', type: 'textarea', required: true, span: 'full' },
]`
const schemaFormProps = [
  { name: 'model', type: 'Record<string, unknown>', def: '—', desc: '表單資料（reactive 物件）；欄位值直接寫回，缺少的欄位會補上初始值' },
  { name: 'fields', type: 'SchemaFormField[]', def: '—', desc: '欄位設定（見下表）' },
  { name: 'rules', type: 'FormRules', def: '{}', desc: '額外的驗證規則（鍵是欄位路徑），與欄位自己的 rules 合併' },
  { name: 'columns', type: 'number', def: '1', desc: '一列放幾個欄位；小於 640px 時一律一欄' },
  { name: 'labelPosition / labelWidth / gap', type: "'top' | 'left' / string / 'sm' | 'md' | 'lg'", def: "'top' / '8rem' / 'md'", desc: '同 ChptForm' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用整張表單' },
  { name: 'clearHidden', type: 'boolean', def: 'false', desc: '欄位被隱藏時把值還原成 defaultValue（避免送出看不到的舊資料）' },
  { name: 'showActions', type: 'boolean', def: 'true', desc: '顯示送出 / 重設鈕' },
  { name: 'submitText / resetText', type: 'string', def: '語系（繁中「送出」/「重設」）', desc: '按鈕文字' },
]
const schemaFieldRows = [
  { name: 'prop', type: 'string', def: '—', desc: '欄位路徑（可用 a.b.c，中間物件不存在時自動建立）' },
  { name: 'label / hint', type: 'string', def: '—', desc: '標籤；說明文字（section 時顯示在標題下方）' },
  { name: 'type', type: "'input' | 'number' | 'textarea' | 'select' | 'radio' | 'checkbox' | 'switch' | 'date' | 'time' | 'section'", def: "'input'", desc: '欄位種類；section 是區段標題' },
  { name: 'component', type: 'Component', def: '—', desc: '自訂輸入元件（支援 v-model 即可），給了就不看 type' },
  { name: 'props', type: 'Record<string, unknown>', def: '—', desc: '傳給輸入元件的 props（placeholder、min、range…）' },
  { name: 'options', type: 'SchemaFieldOption[] | (model) => SchemaFieldOption[]', def: '—', desc: 'select / radio / checkbox 的選項，可依目前資料決定' },
  { name: 'required / rules', type: 'boolean / FormRule | FormRule[]', def: '—', desc: '必填；這個欄位的規則' },
  { name: 'defaultValue', type: 'unknown', def: '依種類（checkbox []、switch false…）', desc: 'model 裡沒有這個欄位時填入；重設時還原成它' },
  { name: 'span', type: "number | 'full'", def: '1', desc: '佔幾欄（不超過 columns）' },
  { name: 'visible', type: '(model) => boolean', def: '—', desc: '依資料決定是否顯示；隱藏的欄位不驗證' },
  { name: 'disabled', type: 'boolean | (model) => boolean', def: 'false', desc: '停用；可依資料決定' },
]
const schemaFormEvents = [
  { name: 'submit', params: '(model)', desc: '驗證通過後送出' },
  { name: 'invalid', params: '(errors: Record<string, string>)', desc: '驗證失敗' },
  { name: 'change', params: '(prop: string, value)', desc: '任何欄位的值改變' },
]
const schemaFormSlots = [
  { name: 'field-{prop}', params: '{ field, model, value, setValue, disabled }', desc: '自己畫某個欄位的輸入元件（外層的標籤、錯誤訊息照舊）' },
  { name: 'actions', params: '{ submitting, validate, resetFields }', desc: '取代送出 / 重設鈕' },
]
const schemaFormMethods = [
  { name: 'validate(fields?, options?)', type: 'Promise<{ valid, errors }>', desc: '同 ChptForm' },
  { name: 'validateField(field) / resetFields(fields?) / clearValidate(fields?)', type: '—', desc: '同 ChptForm' },
  { name: 'submit()', type: '() => Promise<void>', desc: '以程式送出' },
]

// ---- ChptForm ----
const formRef = ref(null)
const labelPosition = ref('top')
const order = reactive({
  orderNo: '',
  part: '',
  qty: null,
  contact: '',
  priority: 'normal',
  due: null,
  note: '',
  files: [],
})
const partOptions = ['PCB-A12-R3', 'PCB-B07-R1', 'FPC-C33-R2']
const priorityItems = [
  { label: '急件', value: 'urgent' },
  { label: '一般', value: 'normal' },
  { label: '低', value: 'low' },
]
const rules = {
  orderNo: [
    { required: true },
    { pattern: /^WO-\d{4}-\d{4}$/, message: '格式應為 WO-年份-四碼，例如 WO-2026-0917' },
    {
      // 模擬到伺服器查重複
      validator: (v) => new Promise((resolve) => setTimeout(() => resolve(v === 'WO-2026-0001' ? '此工單號已存在' : true), 400)),
    },
  ],
  part: { required: true, message: '請選擇料號' },
  qty: [{ required: true }, { min: 1, message: '投入數量至少 1 片' }],
  contact: { type: 'email' },
  due: { required: true, message: '請選擇交期' },
  note: { max: 200 },
  files: { required: true, message: '請上傳至少一個附件' },
}
const submitResult = ref(null)
function onSubmit(model) {
  submitResult.value = { ok: true, text: `已送出：${model.orderNo}（${model.part}，${model.qty} pcs）` }
}
function onInvalid(errors) {
  submitResult.value = { ok: false, text: `有 ${Object.keys(errors).length} 個欄位需要修正` }
}

const formSample = `<ChptForm :model="order" :rules="rules" @submit="save">
  <ChptFormItem prop="orderNo" label="工單號" hint="WO-年份-四碼">
    <ChptInput v-model="order.orderNo" />
  </ChptFormItem>
  <ChptFormItem prop="qty" label="投入數量">
    <ChptInputNumber v-model="order.qty" :min="0" unit="pcs" />
  </ChptFormItem>
  <ChptButton type="submit" label="送出" color="primary" />
</ChptForm>

const rules = {
  orderNo: [
    { required: true },
    { pattern: /^WO-\\d{4}-\\d{4}$/, message: '格式應為 WO-年份-四碼' },
    { validator: async (v) => (await api.exists(v)) ? '此工單號已存在' : true },
  ],
  qty: [{ required: true }, { min: 1 }],
  confirm: { validator: (v, model) => v === model.password || '兩次密碼不一致' },
}`

const formProps = [
  { name: 'model', type: 'Record<string, unknown>', def: '—', desc: '表單資料（reactive）；欄位路徑可用 a.b.c' },
  { name: 'rules', type: 'Record<string, FormRule | FormRule[]>', def: '{}', desc: '驗證規則，鍵是欄位路徑' },
  { name: 'labelPosition', type: "'top' | 'left'", def: "'top'", desc: '標籤位置（窄螢幕一律在上方）' },
  { name: 'labelWidth', type: 'string', def: "'8rem'", desc: '標籤在左側時的寬度' },
  { name: 'gap', type: "'sm' | 'md' | 'lg'", def: "'md'", desc: '欄位間距' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用整個表單（fieldset disabled）' },
]
const formEvents = [
  { name: 'submit', params: '(model)', desc: '驗證通過後送出' },
  { name: 'invalid', params: '(errors: Record<string, string>)', desc: '驗證失敗（焦點已移到第一個錯誤欄位）' },
]
const formMethods = [
  { name: 'validate', params: '(fields?) => Promise<{ valid, errors }>', desc: '驗證全部或指定欄位' },
  { name: 'validateField', params: '(field) => Promise', desc: '驗證單一欄位（不移動焦點）' },
  { name: 'resetFields', params: '(fields?)', desc: '還原成初始值並清除錯誤' },
  { name: 'clearValidate', params: '(fields?)', desc: '只清除錯誤訊息' },
  { name: 'submit', params: '()', desc: '以程式送出（等同按送出鈕）' },
]
const formItemProps = [
  { name: 'prop', type: 'string', def: '—', desc: '欄位路徑（對應 model 與 rules）' },
  { name: 'label', type: 'string', def: "''", desc: '標籤' },
  { name: 'required', type: 'boolean', def: '—', desc: '必填（不設定時看規則裡有沒有 required）' },
  { name: 'rules', type: 'FormRule | FormRule[]', def: '—', desc: '額外規則（與 Form 的 rules 合併）' },
  { name: 'hint', type: 'string', def: "''", desc: '說明文字（沒有錯誤時顯示，並連到輸入框的 aria-describedby）' },
  { name: 'labelWidth', type: 'string', def: '—', desc: '覆寫 Form 的標籤寬度' },
  { name: 'showMessage', type: 'boolean', def: 'true', desc: '是否顯示錯誤訊息文字' },
]
const ruleRows = [
  { name: 'required', type: 'boolean', def: '—', desc: '必填（空白字串、null、空陣列算沒填；0 與 false 算有填）' },
  { name: 'type', type: "'email' | 'url' | 'number' | 'integer'", def: '—', desc: '內建格式' },
  { name: 'min / max', type: 'number', def: '—', desc: '字串與陣列看長度，數字看大小' },
  { name: 'pattern', type: 'RegExp', def: '—', desc: '正規式' },
  { name: 'validator', type: '(value, model) => true | string | Promise', def: '—', desc: '自訂（可 async、可跨欄位）' },
  { name: 'message', type: 'string', def: '—', desc: '錯誤訊息（不給時用預設訊息）' },
  { name: 'trigger', type: "'blur' | 'change'", def: "'blur'", desc: 'change：值一改變就檢查' },
]

// ---- ChptImageCropper ----
// 範例圖：一張產生出來的電路板照片（SVG）
const cropSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="640" viewBox="0 0 960 640">
<rect width="960" height="640" fill="#0f5132"/>
<g fill="none" stroke="#c9a227" stroke-width="6" stroke-linecap="round">
<path d="M60 120 H420 V260 H700"/><path d="M60 520 H300 V380 H860"/><path d="M500 60 V560"/><path d="M780 100 V600"/></g>
<rect x="360" y="220" width="260" height="200" rx="10" fill="#1f2937"/>
<text x="490" y="330" fill="#e5e7eb" font-family="monospace" font-size="34" text-anchor="middle">MCU-128</text>
<g fill="#d1d5db">${Array.from({ length: 12 }, (_, i) => `<rect x="${372 + i * 21}" y="204" width="10" height="16"/><rect x="${372 + i * 21}" y="420" width="10" height="16"/>`).join('')}</g>
<g fill="#7c2d12">${Array.from({ length: 6 }, (_, i) => `<rect x="${120 + i * 40}" y="300" width="22" height="50" rx="4"/>`).join('')}</g>
<circle cx="760" cy="470" r="46" fill="#334155"/><circle cx="760" cy="470" r="18" fill="#94a3b8"/>
<circle cx="250" cy="200" r="14" fill="none" stroke="#ef4444" stroke-width="5"/>
</svg>`
const cropDefault = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cropSvg)}`
const cropSrc = ref(cropDefault)
const cropRect = ref(null)
const cropAspect = ref(null)
const cropCircle = ref(false)
const cropResult = ref(null)
const cropperRef = useTemplateRef('cropperRef')
const cropAspectOptions = [
  { label: '自由', value: null },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '16:9', value: 16 / 9 },
]
let cropObjectUrl = null
function cropPick(e) {
  const f = e.target.files?.[0]
  if (!f) return
  if (cropObjectUrl) URL.revokeObjectURL(cropObjectUrl)
  cropObjectUrl = URL.createObjectURL(f)
  cropSrc.value = cropObjectUrl
  cropResult.value = null
}
function cropDo() {
  const opts = cropCircle.value ? { width: 256, height: 256 } : { maxWidth: 800 }
  const url = cropperRef.value?.getDataURL(opts)
  const canvas = cropperRef.value?.getCanvas(opts)
  if (url && canvas) cropResult.value = { url, text: `輸出 ${canvas.width} × ${canvas.height} px` }
}
const cropSample = `<ChptImageCropper
  ref="cropper"
  v-model="rect"
  v-model:aspect="aspect"
  :src="imageUrl"
  :aspect-options="[{ label: '自由', value: null }, { label: '1:1', value: 1 }, { label: '4:3', value: 4 / 3 }]"
  shape="circle"
  preview
/>

// 大頭照：固定輸出 256 × 256 的 PNG
const blob = await cropper.value.getBlob({ width: 256, height: 256 })
// 照片：最寬 1600px 的 JPEG
const jpeg = await cropper.value.getBlob({ maxWidth: 1600, type: 'image/jpeg', quality: 0.85, background: '#fff' })`
const cropProps = [
  { name: 'src', type: 'string | null', def: 'null', desc: '圖片網址、DataURL 或 URL.createObjectURL 的結果' },
  { name: 'modelValue', type: 'CropRect | null', def: 'null', desc: '裁切框 { x, y, width, height }（v-model；轉過 / 翻過後的圖片像素）' },
  { name: 'aspect', type: 'number | null', def: 'null', desc: '寬 ÷ 高；null 為自由（v-model:aspect）' },
  { name: 'aspectOptions', type: '{ label, value }[]', def: '[]', desc: '工具列的比例選項（空陣列不顯示）' },
  { name: 'shape', type: "'rect' | 'circle'", def: "'rect'", desc: '圓形遮罩；輸出 PNG 時圓外透明' },
  { name: 'minSize', type: 'number', def: '16', desc: '框的最小邊長（圖片像素）' },
  { name: 'height', type: 'number | string', def: '360', desc: '舞台高度' },
  { name: 'toolbar', type: 'boolean', def: 'true', desc: '工具列（比例、旋轉、翻轉、縮放、重設）' },
  { name: 'preview / previewSize', type: 'boolean / number', def: 'false / 120', desc: '裁切結果的即時預覽與其最大邊長' },
  { name: 'guides', type: 'boolean', def: 'true', desc: '三分線' },
  { name: 'maxZoom', type: 'number', def: '8', desc: '最大放大倍率（相對全覽）' },
  { name: 'crossOrigin', type: "'anonymous' | 'use-credentials' | null", def: 'null', desc: '跨網域圖片要讀出結果時設定' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用' },
]
const cropEvents = [
  { name: 'update:modelValue', params: '(rect: CropRect)', desc: '框改變（拖曳中持續送出）' },
  { name: 'update:aspect', params: '(aspect: number | null)', desc: '在工具列換比例' },
  { name: 'change', params: '(state: { rect, rotation, flipX, flipY })', desc: '一次操作結束（放開、按鈕、鍵盤）' },
  { name: 'load', params: '({ width, height })', desc: '圖片載入完成（原始大小）' },
  { name: 'error', params: '()', desc: '圖片載入失敗' },
]
const cropMethods = [
  { name: 'getCanvas(opts?)', type: '(o?: CropOutputOptions) => HTMLCanvasElement | null', desc: '裁切後的 canvas' },
  { name: 'getBlob(opts?)', type: '(o?: CropOutputOptions) => Promise<Blob | null>', desc: '裁切後的檔案（預設 PNG）' },
  { name: 'getDataURL(opts?)', type: '(o?: CropOutputOptions) => string | null', desc: '裁切後的 DataURL' },
  { name: 'rotate(dir) / flip(axis)', type: "(1 | -1) / ('x' | 'y')", desc: '轉 90°（1 = 順時針）／翻轉' },
  { name: 'zoom(factor)', type: '(factor: number) => void', desc: '放大縮小畫面（不改框）' },
  { name: 'reset()', type: '() => void', desc: '回到初始狀態' },
  { name: 'state', type: 'CropState | null', desc: '目前的框、旋轉、翻轉' },
]
const cropOutputRows = [
  { name: 'width / height', type: 'number', def: '框的大小', desc: '輸出大小；只給一邊時依框的比例算另一邊' },
  { name: 'maxWidth / maxHeight', type: 'number', def: '—', desc: '超過時等比縮小（不放大）' },
  { name: 'type / quality', type: 'string / number', def: "'image/png' / —", desc: "'image/jpeg'、'image/webp' 與品質 0–1" },
  { name: 'background', type: 'string | null', def: 'null', desc: '底色（JPEG 沒給時為黑色）' },
]

// ---- ChptMentionInput ----
const mentionPeople0 = [
  { id: 'u01', label: '王小明', description: 'SMT 一線．領班' },
  { id: 'u02', label: '陳怡君', description: '品保．IPQC' },
  { id: 'u03', label: '林志豪', description: '設備課' },
  { id: 'u04', label: '黃淑芬', description: '生管' },
  { id: 'u05', label: '張家豪', description: 'SMT 二線．技術員' },
  { id: 'u06', label: 'Alex Wu', description: '製程工程' },
]
const mentionOrders = Array.from({ length: 40 }, (_, i) => ({ id: `wo-${1001 + i}`, label: `WO-${1001 + i}`, description: ['主機板', '電源板', 'LED 驅動板', '控制板'][i % 4] + `．${(i % 5) * 200 + 300} 片` }))
const mentionTriggers = [
  { char: '@', options: mentionPeople0, label: '人員' },
  {
    char: '#',
    label: '工單',
    color: 'warning',
    // 模擬 API：300ms 後回傳
    search: (q) => new Promise((resolve) => setTimeout(() => resolve(mentionOrders.filter((o) => o.label.toLowerCase().includes(q.toLowerCase()) || o.description.includes(q))), 300)),
  },
]
const mentionValue = ref('@[陳怡君](u02) 請協助確認 #[WO-1003](wo-1003) 的首件，錫膏厚度偏高')
const mentionPosts = ref([])
const mentionPeople = computed(() => [...new Set(parseMentions(mentionValue.value, ['@', '#']).mentions.filter((m) => m.trigger === '@').map((m) => m.label))].join('、'))
function mentionSubmit() {
  const { plain, mentions } = parseMentions(mentionValue.value, ['@', '#'])
  if (!plain.trim()) return
  const segs = []
  let last = 0
  for (const m of mentions) {
    if (m.start > last) segs.push({ text: plain.slice(last, m.start) })
    segs.push({ text: plain.slice(m.start, m.end), mention: true })
    last = m.end
  }
  if (last < plain.length) segs.push({ text: plain.slice(last) })
  mentionPosts.value = [segs, ...mentionPosts.value].slice(0, 5)
  mentionValue.value = ''
}
const mentionSample = `<ChptMentionInput
  v-model="note"
  :triggers="[
    { char: '@', options: people, label: '人員' },
    { char: '#', search: (q) => api.searchOrders(q), label: '工單', color: 'warning' },
  ]"
  :max-length="300"
  @submit="({ text, mentions }) => post(text, mentions)"
/>

// v-model：'@[陳怡君](u02) 請確認 #[WO-1003](wo-1003) 的首件'
// 顯示時：const { plain, mentions } = parseMentions(note, ['@', '#'])`
const mentionProps = [
  { name: 'modelValue', type: 'string', def: "''", desc: '帶標記的字串：一般文字 + @[名稱](id)（v-model）' },
  { name: 'triggers', type: 'MentionTrigger[]', def: "[{ char: '@' }]", desc: '觸發字元與各自的候選來源' },
  { name: 'placeholder', type: 'string', def: "''", desc: '提示文字' },
  { name: 'rows / maxRows', type: 'number', def: '3 / 8', desc: '初始行數／自動長高的上限' },
  { name: 'maxLength', type: 'number | null', def: 'null', desc: '字數上限（純文字），顯示計數，超過時標紅且不能送出' },
  { name: 'allowSpaces', type: 'boolean', def: 'false', desc: '查詢字可以有空白（英文全名）' },
  { name: 'limit', type: 'number', def: '8', desc: '最多列出幾個候選' },
  { name: 'label', type: 'string', def: "''", desc: '輸入框名稱（螢幕閱讀器）' },
  { name: 'disabled / readonly', type: 'boolean', def: 'false', desc: '停用／唯讀' },
]
const mentionTriggerRows = [
  { name: 'char', type: 'string', def: '—', desc: "觸發字元，例如 '@'、'#'" },
  { name: 'options', type: 'MentionOption[]', def: '—', desc: '固定的候選（依名稱、id、說明過濾）；{ id, label, description? }' },
  { name: 'search', type: '(q) => MentionOption[] | Promise<MentionOption[]>', def: '—', desc: '自訂搜尋（非同步時有 120ms 防抖、過期結果會丟掉）' },
  { name: 'label', type: 'string', def: '—', desc: '候選清單名稱（螢幕閱讀器）' },
  { name: 'color', type: "'accent' | 'info' | 'success' | 'warning' | 'danger'", def: '第一個 accent，其餘 info', desc: '標籤底色' },
]
const mentionEvents = [
  { name: 'update:modelValue', params: '(value: string)', desc: '內容改變' },
  { name: 'change', params: '({ value, text, mentions })', desc: '內容改變，附純文字與提及清單' },
  { name: 'select', params: '({ trigger, option })', desc: '從候選選了一個' },
  { name: 'mention-add / mention-remove', params: '(mentions: Mention[])', desc: '新增／移除了哪些提及' },
  { name: 'submit', params: '({ value, text, mentions })', desc: 'Ctrl / ⌘ + Enter（超過字數時不送）' },
]
const mentionSlots = [{ name: 'option', params: '{ option, trigger, active }', desc: '自訂候選的樣子（預設為縮寫圓圈 + 名稱 + 說明）' }]
const mentionMethods = [
  { name: 'focus()', type: '() => void', desc: '聚焦' },
  { name: 'clear()', type: '() => void', desc: '清空' },
  { name: 'insertTrigger(char?)', type: '(char?: string) => void', desc: '在游標處插入觸發字元並開啟候選（工具列的 @ 按鈕）' },
  { name: 'text / mentions', type: 'string / Mention[]', desc: '目前的純文字與提及' },
]

// ---- ChptMaskedInput ----
const maskSerial = ref('SN-2611-')
const maskMac = ref('')
const maskIp = ref('192.168.10.25')
const maskPhone = ref('0227881234')
const maskEvents = ref([])
const maskIpError = computed(() => (maskIp.value && maskIp.value.split('.').some((p) => Number(p) > 255) ? '每段要在 0～255 之間' : ''))
function maskLog(msg) {
  maskEvents.value = [msg, ...maskEvents.value].slice(0, 4)
}
const maskSample = `<ChptMaskedInput v-model="sn" mask="SN-####-AAAA" uppercase @complete="({ masked }) => lookup(masked)" />
<ChptMaskedInput v-model="mac" :mask="MASK_PRESETS.mac" uppercase />
<ChptMaskedInput v-model="ip" :mask="MASK_PRESETS.ipv4" :validate="validIPv4" />
<ChptMaskedInput v-model="phone" :mask="['####-####', '(##) ####-####']" unmask />

// 自訂格式字元：料號 = 2 碼廠別（大寫）+ 6 碼流水號
<ChptMaskedInput mask="PP-######" :tokens="{ P: { pattern: /[A-Z]/i, transform: 'upper', kind: '廠別代碼' } }" />

// 只格式化顯示
formatMask('0212345678', ['####-####', '(##) ####-####']).value // '(02) 1234-5678'`
const maskProps = [
  { name: 'modelValue', type: 'string', def: "''", desc: '格式化後的值（v-model）；unmask 時為只有填入字元的值' },
  { name: 'mask', type: 'string | string[]', def: '—', desc: '格式；陣列時依輸入長度自動選放得下最多字元的那個。換了格式，已經打的字照新的格式重排' },
  { name: 'tokens', type: 'Record<string, MaskTokenDef>', def: '—', desc: '自訂 / 覆寫格式字元：{ pattern, transform?, kind? }' },
  { name: 'unmask', type: 'boolean', def: 'false', desc: 'v-model 只存填入的字元（電話只存數字）' },
  { name: 'uppercase', type: 'boolean', def: 'false', desc: '英文字母轉大寫' },
  { name: 'validate', type: '(masked, raw) => boolean', def: '—', desc: '填完後的額外檢查（例如 validIPv4）；不通過時標紅、不送 complete' },
  { name: 'showMask', type: 'boolean', def: 'true', desc: '聚焦或有值時顯示還沒填的位置；沒給 placeholder 時以格式樣板當 placeholder' },
  { name: 'placeholderChar', type: 'string', def: "'_'", desc: '還沒填的位置用的字元' },
  { name: 'mono', type: 'boolean', def: 'true', desc: '等寬字型' },
  { name: 'label / placeholder / size', type: 'string / string / ComponentSize', def: "'' / 樣板 / 'sm'", desc: '同 ChptInput' },
  { name: 'clearable / prefixIcon / fullWidth', type: 'boolean / string / boolean', def: "false / '' / false", desc: '同 ChptInput' },
  { name: 'disabled / readonly / errorText', type: 'boolean / boolean / string', def: "false / false / ''", desc: '同 ChptInput；放在 ChptFormItem 裡會接上表單驗證' },
]
const maskSyntaxRows = [
  { name: '#', type: '數字', def: '0-9', desc: 'MASK_PRESETS：ipv4、mac、date、time、twMobile、twId' },
  { name: 'A / X / H', type: '字母 / 英數 / 十六進位', def: '—', desc: '搭配 uppercase 轉大寫' },
  { name: '*', type: '任意非空白字元', def: '—', desc: '' },
  { name: '?', type: '接在格式字元後面', def: '—', desc: '可省略，例如 IP 每段 ##?#?（1～3 位數），打分隔符號就跳到下一段' },
  { name: '\\', type: '跳脫', def: '—', desc: '\\# 是固定的 # 字元' },
  { name: '其他字元', type: '固定字元', def: '—', desc: '自動補上，要等後面有字才出現（刪除時不會卡住）；結尾的固定字元在填完時補上' },
]
const maskEventRows = [
  { name: 'update:modelValue', params: '(value: string)', desc: '值改變' },
  { name: 'accept', params: '({ masked, raw, complete })', desc: '使用者每次改動' },
  { name: 'complete', params: '({ masked, raw, complete })', desc: '剛填完（且通過 validate）' },
  { name: 'reject', params: '({ char, kind })', desc: '新打的字有不符合格式的（螢幕閱讀器也會念出可以輸入什麼）' },
  { name: 'enter', params: '({ masked, raw, complete })', desc: '按 Enter（掃描槍）' },
  { name: 'clear / focus / blur', params: '— / (FocusEvent)', desc: '清除／聚焦／失焦' },
]
const maskMethods = [
  { name: 'focus() / clear()', type: '() => void', desc: '聚焦／清空' },
  { name: 'value()', type: '() => { masked, raw, complete }', desc: '目前的值' },
  { name: 'maskIndex()', type: '() => number', desc: '多個格式時目前用的是第幾個' },
]

// ---- ChptUpload ----
const uploadFiles = ref([])
const plainFiles = ref([])

/** 模擬上傳：每 150ms 前進一段；檔名含 fail 時在一半失敗 */
function fakeRequest(file, { onProgress, signal }) {
  return new Promise((resolve, reject) => {
    let p = 0
    const timer = setInterval(() => {
      p += 10 + Math.random() * 15
      onProgress(Math.min(p, 100))
      if (file.name.toLowerCase().includes('fail') && p >= 50) {
        clearInterval(timer)
        reject(new Error('伺服器回應 500'))
      } else if (p >= 100) {
        clearInterval(timer)
        resolve({ id: Date.now() })
      }
    }, 150)
    signal.addEventListener('abort', () => {
      clearInterval(timer)
      reject(new DOMException('aborted', 'AbortError'))
    })
  })
}

const uploadSample = `<ChptUpload
  v-model="files"
  multiple
  accept=".pdf,.xlsx,image/*"
  :max-size="20 * 1024 * 1024"
  :max-count="5"
  :request="upload"
/>

// 用 fetch 或 axios 都可以；記得把 signal 傳下去，按取消才會真的中止
async function upload(file, { onProgress, signal }) {
  const body = new FormData()
  body.append('file', file)
  const res = await axios.post('/api/files', body, {
    signal,
    onUploadProgress: (e) => onProgress((e.loaded / (e.total ?? file.size)) * 100),
  })
  return res.data
}`

// ---- ChptDropOverlay ----
const dropOverlaySample = `<section class="relative">
  <ChptDropOverlay contained accept="image/*,.pdf" :max-size="5 * 1024 * 1024" :max-files="5"
    @drop="addFiles" @reject="(list) => errors = list.map((r) => \`\${r.file.name}：\${r.message}\`)" />
  …
  <ChptButton @click="picker.click()">選擇檔案</ChptButton>
</section>

// 自己做覆蓋層
const { isOver, dragCount } = useDropZone(boxRef, { accept: '.xlsx,.csv', onDrop: (accepted, rejected) => {} })`
const dropOverlayProps = [
  { name: 'accept', type: 'string', def: "''", desc: "同 input 的 accept：'.xlsx,.csv'、'image/*'；空白不限" },
  { name: 'maxSize', type: 'number', def: '—', desc: '單檔上限（bytes）' },
  { name: 'maxFiles', type: 'number', def: '—', desc: '一次最多幾個檔案，超過的拒絕' },
  { name: 'contained', type: 'boolean', def: 'false', desc: '只蓋住父元素（父元素要 position: relative）；預設整頁' },
  { name: 'title / hint', type: 'string', def: '「放開以加入檔案」/ 依 accept、maxSize 產生', desc: '覆蓋層文字' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用（仍會擋住瀏覽器打開檔案）' },
  { name: '@drop', type: 'event (files: File[])', def: '—', desc: '放開時接受的檔案（至少一個）' },
  { name: '@reject', type: 'event ({ file, reason, message }[])', def: '—', desc: "被拒的檔案；reason 是 'type' | 'size' | 'count'" },
  { name: '#default', type: 'slot { count }', def: '—', desc: '自訂覆蓋層內容；count 是拖曳中的檔案數' },
]
const dropZoneApi = [
  { name: 'target', type: 'Ref | () => HTMLElement | HTMLElement', def: '整頁', desc: '接收拖放的元素' },
  { name: 'accept / maxSize / maxFiles / disabled', type: '值、Ref 或 getter', def: '—', desc: '同上' },
  { name: 'onDrop', type: '(accepted, rejected, event) => void', def: '—', desc: '放開時呼叫' },
  { name: 'isOver / dragCount', type: 'Ref<boolean> / Ref<number>', def: '—', desc: '正拖著檔案經過；拖曳中的檔案數' },
  { name: 'files / rejected', type: 'Ref<File[]> / Ref<DropRejectedFile[]>', def: '—', desc: '最近一次放開的結果' },
  { name: 'filterDroppedFiles(files, rules)', type: '函式', def: '—', desc: '同樣的檢查，給「選擇檔案」按鈕用；另有 matchesAccept、formatFileSize' },
]
const uploadProps = [
  { name: 'modelValue', type: 'UploadFile[]', def: '[]', desc: '檔案清單：{ uid, name, size, status, percent?, error?, response?, raw? }' },
  { name: 'accept', type: 'string', def: "''", desc: '允許的類型（.xlsx、image/*、完整 MIME）' },
  { name: 'multiple', type: 'boolean', def: 'false', desc: '可多選；單選時新檔案取代舊的' },
  { name: 'maxSize / maxCount', type: 'number', def: '—', desc: '單檔大小上限（bytes）／清單上限' },
  { name: 'request', type: '(file, { onProgress, signal }) => Promise', def: '—', desc: '上傳函式；不給就只收集檔案' },
  { name: 'autoUpload', type: 'boolean', def: 'true', desc: '選好檔案立即上傳（false 時呼叫 submit()）' },
  { name: 'drag', type: 'boolean', def: 'true', desc: '拖放區；false 時只有一顆按鈕' },
  { name: 'label / buttonText / hint', type: 'string', def: '—', desc: '標籤／按鈕文字／說明（不給時依限制自動產生）' },
  { name: 'disabled / fullWidth', type: 'boolean', def: 'false / true', desc: '停用／全寬' },
]
const uploadEvents = [
  { name: 'update:modelValue', params: '(files)', desc: '清單變更（含進度更新）' },
  { name: 'add / remove', params: '(files) / (file)', desc: '加入通過檢查的檔案／移除' },
  { name: 'reject', params: '(file: File, reason)', desc: '被拒絕的檔案與原因' },
  { name: 'success / error', params: '(file, response | error)', desc: '上傳完成／失敗' },
]
const uploadMethods = [
  { name: 'submit', params: '() => Promise<boolean>', desc: '上傳所有還沒上傳（或失敗）的檔案' },
  { name: 'open', params: '()', desc: '開啟檔案選擇' },
  { name: 'addFiles', params: '(files: File[])', desc: '以程式加入（例如從剪貼簿貼上）' },
]
const toast = useToast()

// ---- ChptCronInput ----
const cronExpr = ref('30 8 * * 1-5')
const cronPresets = [
  { label: '每 5 分鐘', expr: '*/5 * * * *' },
  { label: '平日 08:30', expr: '30 8 * * 1-5' },
  { label: '每月 1、15 日 02:00', expr: '0 2 1,15 * *' },
  { label: '上班時間每 10 分鐘', expr: '*/10 9-17 * * 1-5' },
  { label: '每季第一天', expr: '0 0 1 1,4,7,10 *' },
]
const cronSample = `<ChptCronInput v-model="schedule" :show-next="5" />

// schedule：'30 8 * * 1-5'（平日 08:30）`
const cronProps = [
  { name: 'v-model', type: 'string', def: "'0 8 * * *'", desc: 'cron 表達式（5 欄：分 時 日 月 週）；只有格式正確時才更新' },
  { name: 'showNext', type: 'number', def: '5', desc: '列出接下來幾次執行時間（0 不列）' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計算下次執行的起點；不給時用現在（每分鐘更新）' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看' },
]
const cronSyntax = [
  { name: '*', type: '全部', def: '—', desc: '每分 / 每時 / 每日…' },
  { name: '5、1-5、1,15', type: '數字、範圍、清單', def: '—', desc: '可以混用：1-5,10' },
  { name: '*/15、9-17/2', type: '間隔', def: '—', desc: '每 15、9 到 17 每 2' },
  { name: 'JAN–DEC、SUN–SAT', type: '名稱', def: '—', desc: '月與週可用英文縮寫；週的 0 與 7 都是星期日' },
  { name: '日與週', type: '其一符合', def: '—', desc: '日、週都有限制時，兩者符合其一就執行（與 Linux cron 相同）' },
]
const cronEvents = [{ name: 'update:modelValue', params: '(expr: string)', desc: '改了設定或表達式（只送出正確的表達式）' }]
const cronMethods = [
  { name: 'valid', type: 'boolean', desc: '目前的表達式是否正確' },
  { name: 'description', type: 'string', desc: '可讀說明' },
]
// ---- Chpt8DReport ----
const eightDReadonly = ref(false)
const eightDData = ref({
  number: '8D-2611-007',
  title: '客戶端主機板開機無畫面（BGA 空焊）',
  steps: {
    d0: { done: true, completedAt: '2026-11-18', owner: '品保 陳經理', text: '客訴 12 片，影響出貨批 L2611-0042，啟動 8D。' },
    d1: {
      done: true, completedAt: '2026-11-18', owner: '陳經理',
      members: [
        { id: 'm1', name: '陳經理', role: '品保', leader: true },
        { id: 'm2', name: '林工程師', role: '製程' },
        { id: 'm3', name: '王組長', role: 'SMT 生產' },
      ],
    },
    d2: {
      done: true, completedAt: '2026-11-19', owner: '林工程師',
      fiveW2H: { what: 'BGA（U12）空焊，開機無畫面', where: '客戶組裝線功能測試', when: '2026-11-17 起', who: '客戶 IQC', howMany: '12 / 200 片（6%）', how: 'X-ray 確認 U12 有 3 顆錫球空焊' },
    },
    d3: {
      done: true, completedAt: '2026-11-20', owner: '王組長',
      actions: [
        { id: 'a1', text: '庫存與在途品 X-ray 全檢', owner: '王組長', due: '2026-11-20', done: true },
        { id: 'a2', text: '客戶端不良品換貨', owner: '業務', due: '2026-11-21', done: true },
      ],
    },
    d4: {
      owner: '林工程師', due: '2026-11-25',
      whys: {
        occurrence: ['錫球未與焊墊接合', '錫膏量不足', '鋼板開孔堵塞', '擦拭頻率不足', '擦拭頻率沒有依錫膏黏度調整'],
        escape: ['AOI 看不到 BGA 底部', '沒有抽 X-ray'],
      },
      rootCause: { occurrence: '鋼板擦拭頻率未依錫膏黏度調整，開孔堵塞造成錫量不足' },
    },
  },
})
const eightDSample = `<Chpt8DReport v-model="report" today="2026-11-27" filename="8D-2611-007">
  <!-- D4 可以放魚骨圖一起分析 -->
  <template #d4>
    <ChptFishbone v-model="fishbone" editable />
  </template>
</Chpt8DReport>

const report = ref({
  number: '8D-2611-007',
  title: '主機板開機無畫面',
  steps: {
    d1: { members: [{ id: 'm1', name: '陳經理', role: '品保', leader: true }] },
    d2: { fiveW2H: { what: 'BGA 空焊', howMany: '12 / 200 片' } },
  },
})

// 進度：eightDProgress(report.value) → { done, total, current, overdue, closed }`
const eightDProps = [
  { name: 'modelValue', type: 'EightDReport | null', def: 'null', desc: '8D 報告（v-model）' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀' },
  { name: 'initialStep', type: "'d0' | … | 'd8'", def: '第一個未完成的', desc: '一開始顯示的步驟' },
  { name: 'today', type: 'number | string | Date', def: '現在', desc: '判斷逾期與完成日期的「今天」' },
  { name: 'filename', type: 'string', def: "'8d-report'", desc: '匯出 Markdown 的檔名（不含副檔名）' },
]
const eightDDataRows = [
  { name: 'EightDReport', type: '{ number?, title, steps: Partial<Record<EightDStepKey, EightDStep>> }', def: '—', desc: '步驟 key 為 d0–d8' },
  { name: 'EightDStep', type: '{ done?, completedAt?, owner?, due?, text?, members?, fiveW2H?, actions?, whys?, rootCause?, prevention? }', def: '—', desc: 'whys：{ occurrence: string[], escape: string[] }；rootCause：{ occurrence, escape, verified }' },
]
const eightDEvents = [
  { name: 'update:modelValue', params: '(report: EightDReport)', desc: '任何欄位修改、完成或取消完成' },
  { name: 'step-complete', params: '(key: EightDStepKey)', desc: '某一步通過必填檢查並標記完成' },
  { name: 'step-change', params: '(key: EightDStepKey)', desc: '切換步驟' },
]
const eightDSlots = [
  { name: 'd4', params: '{ report }', desc: 'D4 根本原因下方的額外內容（例如魚骨圖）' },
]
// ---- ChptCalibrationBoard ----
const gauges = ref([
  { id: 'CAL-0012', name: '數位卡尺 0-150', type: '卡尺', owner: 'CNC 課', interval: 180, results: [{ date: '2026-06-20', asFound: 'pass', certNo: 'C26-0612' }] },
  { id: 'CAL-0031', name: '外徑分厘卡 25-50', type: '分厘卡', owner: 'CNC 課', interval: 365, results: [
    { date: '2026-11-20', asFound: 'fail', asLeft: 'pass', certNo: 'C26-1120', note: '零點偏 +0.006' },
    { date: '2025-11-18', asFound: 'pass', certNo: 'C25-1118' },
  ] },
  { id: 'CAL-0045', name: '高度規 300', type: '高度規', owner: '品保課', interval: 365, results: [{ date: '2025-12-15', asFound: 'pass' }] },
  { id: 'CAL-0102', name: '扭力扳手 5-25 N·m', type: '扭力扳手', owner: '組裝課', interval: 90, results: [{ date: '2026-08-10', asFound: 'pass' }] },
  { id: 'CAL-0118', name: '塊規組 (87 件)', type: '塊規', owner: '品保課', interval: 730, results: [{ date: '2025-03-02', asFound: 'pass' }] },
  { id: 'CAL-0150', name: '針規 φ2.00', type: '針規', owner: 'CNC 課', interval: 365 },
  { id: 'CAL-0007', name: '游標卡尺 0-300（舊）', type: '卡尺', owner: '品保課', interval: 180, retired: true, results: [{ date: '2025-01-10', asFound: 'fail', asLeft: 'fail' }] },
])
const gaugeUsage = [
  { gaugeId: 'CAL-0031', lot: 'L2601-03', date: '2026-01-14', part: 'SFT-12 軸' },
  { gaugeId: 'CAL-0031', lot: 'L2605-11', date: '2026-05-22', part: 'SFT-12 軸', station: '出貨檢驗' },
  { gaugeId: 'CAL-0031', lot: 'L2609-02', date: '2026-09-03', part: 'SFT-18 軸' },
  { gaugeId: 'CAL-0031', lot: 'L2611-08', date: '2026-11-19', part: 'SFT-12 軸', station: '巡檢' },
  { gaugeId: 'CAL-0031', lot: 'L2511-20', date: '2025-11-10', part: 'SFT-12 軸' },
  { gaugeId: 'CAL-0012', lot: 'L2610-05', date: '2026-10-05', part: 'HSG-220' },
]
const gaugeLog = ref('')
const gaugeSample = `<ChptCalibrationBoard
  v-model:gauges="gauges"   // [{ id, name, type?, owner?, interval: 365, results?: [{ date, asFound, asLeft?, certNo? }] }]
  :usage="usage"            // [{ gaugeId, lot, date, part?, station? }]：影響評估用
  :due-soon-days="30"
  @record="({ gauge, result }) => api.saveCalibration(gauge.id, result)"
/>`
const gaugeProps = [
  { name: 'gauges', type: 'Gauge[]', def: '—', desc: '量具（v-model:gauges，登錄校驗時寫回）' },
  { name: 'usage', type: 'GaugeUsage[]', def: '[]', desc: '使用紀錄，超差影響評估用' },
  { name: 'today', type: 'string', def: '本機日期', desc: '今天 YYYY-MM-DD' },
  { name: 'dueSoonDays', type: 'number', def: '30', desc: '幾天內到期算「即將到期」' },
  { name: 'resultLimit', type: 'number', def: '6', desc: '每支量具顯示的紀錄筆數' },
  { name: 'operator', type: 'string', def: '—', desc: '登錄時記錄的人員' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '不能登錄' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
  { name: 'emptyText', type: 'string', def: '語系', desc: '沒有資料時的文字' },
]
const gaugeDataRows = [
  { name: 'Gauge', type: '{ id, name, type?, owner?, interval, lastCal?, results?, retired? }', def: '—', desc: 'results 最新的在前面；沒給 lastCal 時用 results 最新一筆' },
  { name: 'CalResult', type: "{ date, asFound: 'pass' | 'fail', asLeft?, certNo?, by?, note? }", def: '—', desc: 'as-found 是校驗前、as-left 是調整後的狀態' },
  { name: 'calibrationStatus(g, today, dueSoonDays?)', type: "→ 'overdue' | 'due' | 'ok' | 'never' | 'retired'", def: '—', desc: '到期狀態' },
  { name: 'impactedLots(g, usage)', type: '→ CalImpact[]', def: '—', desc: '每筆 as-found 超差的影響期間（since, until）與期間內的使用紀錄' },
  { name: 'recordCalibration(g, result)', type: '→ Gauge', def: '—', desc: '登錄結果並更新上次校驗日（不改原物件）' },
]
const gaugeEvents = [
  { name: 'update:gauges', params: '(gauges)', desc: '登錄後的量具清單' },
  { name: 'record', params: '({ gauge, result })', desc: '登錄校驗結果' },
]
const gaugeMethods = [
  { name: 'summary()', type: '() => Record<CalStatus, number>', desc: '各狀態的數量' },
  { name: 'impacts(id)', type: '(string) => CalImpact[]', desc: '某支量具的影響評估' },
]

// ---- ChptNcrDisposition ----
const ncrInfo = { no: 'NCR-2612-014', part: 'HSG-220 鋁殼', lot: 'L2611-08', ngQty: 120, unitCost: 380, supplier: '宏達壓鑄', description: '外殼側面壓鑄氣孔，CNC 後外露；客戶外觀規格不允收。' }
const ncrInitial = () => [
  { id: 'n1', type: 'rework', qty: 70, costPerUnit: 45, note: '補土後重新噴砂' },
  { id: 'n2', type: 'scrap', qty: 25, note: '氣孔在密封面' },
]
const ncrLines = ref(ncrInitial())
const ncrReadonly = ref(false)
const ncrLog = ref('')
const resetNcr = () => {
  ncrLines.value = ncrInitial()
  ncrLog.value = ''
}
const ncrSample = `<ChptNcrDisposition
  v-model="lines"        // [{ id, type: 'rework' | 'scrap' | 'uai' | 'rtv' | 'sort', qty, costPerUnit?, supplier?, note? }]
  :ncr="{ no: 'NCR-2612-014', part: 'HSG-220', ngQty: 120, unitCost: 380, supplier: '宏達壓鑄' }"
  currency="TWD"
  :rules="{ approvers: { uai: ['qa', 'customer'], scrap: ['qa'] }, costApprovals: [{ threshold: 50000, roles: ['plantManager'] }] }"
  @submit="({ lines, cost, approvers }) => api.createMrb(lines, approvers)"
/>`
const ncrProps = [
  { name: 'ncr', type: 'NcrInfo', def: '—', desc: 'NCR 單頭：單號、料號、批號、不良數、單位成本、預設供應商、說明' },
  { name: 'modelValue', type: 'DispositionLine[]', def: '[]', desc: '處置明細（v-model）' },
  { name: 'types', type: 'DispositionType[]', def: '全部', desc: '可以選的處置方式與順序' },
  { name: 'rules', type: 'DispositionRules', def: 'DEFAULT_DISPOSITION_RULES', desc: '各處置需要的簽核角色、損失金額門檻' },
  { name: 'roleLabels', type: 'Record<角色, string>', def: '{}', desc: '角色的顯示名稱（沒給時用語系）' },
  { name: 'currency', type: 'string', def: '—', desc: '幣別（ISO 4217，例如 TWD）；不給時只顯示數字' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '唯讀：不能編輯、不能送出' },
  { name: 'title', type: 'string', def: '語系', desc: '標題' },
  { name: 'submitText', type: 'string', def: '語系', desc: '送出按鈕文字' },
]
const ncrDataRows = [
  { name: 'DispositionLine', type: '{ id, type, qty, costPerUnit?, supplier?, note? }', def: '—', desc: 'costPerUnit 給重工 / 挑選用；退供應商要有 supplier（或單頭的 supplier）；特採要有 note' },
  { name: 'validateDisposition(ncr, lines)', type: '→ { allocated, remaining, issues, ok }', def: '—', desc: '數量分配與每一行的檢查（under / over / badQty / needNote / needSupplier / empty）' },
  { name: 'dispositionCost(ncr, lines)', type: '→ { byType, total, recoverable, qtyByType }', def: '—', desc: '各處置的損失、總損失、可向供應商求償的金額' },
  { name: 'requiredApprovers(lines, cost, rules?)', type: '→ RequiredApprover[]', def: '—', desc: '需要的簽核角色與原因（哪些處置、達到的金額門檻）' },
]
const ncrEvents = [
  { name: 'update:modelValue', params: '(lines)', desc: '處置明細變更' },
  { name: 'submit', params: '({ ncr, lines, cost, approvers })', desc: '分配正確時按送出' },
]
const ncrMethods = [
  { name: 'check()', type: '() => DispositionCheck', desc: '分配檢查' },
  { name: 'cost()', type: '() => DispositionCost', desc: '損失金額' },
  { name: 'approvers()', type: '() => RequiredApprover[]', desc: '需要的簽核角色' },
]

const eightDMethods = [
  { name: 'goTo(key)', type: '(key: EightDStepKey) => Promise<void>', desc: '切換步驟並把焦點移到標題' },
  { name: 'complete()', type: '() => boolean', desc: '標記目前步驟完成；必填沒填齊時回傳 false 並列出缺少的欄位' },
  { name: 'toText() / exportText(filename?)', type: '() => string / (filename?) => void', desc: '報告的 Markdown 文字／下載 .md 檔' },
  { name: 'print()', type: '() => void', desc: '列印整份報告' },
]

// ---- ChptQueryBuilder ----
const qbFields = [
  { key: 'orderNo', label: '工單', type: 'text' },
  { key: 'line', label: '線別', type: 'select', options: ['SMT-1', 'SMT-2', 'SMT-3', 'DIP-1'].map((v) => ({ label: v, value: v })) },
  { key: 'status', label: '狀態', type: 'select', options: [{ label: '生產中', value: 'run' }, { label: '暫停', value: 'hold' }, { label: '異常', value: 'alarm' }, { label: '完工', value: 'done' }] },
  { key: 'yield', label: '良率（%）', type: 'number' },
  { key: 'qty', label: '數量', type: 'number' },
  { key: 'due', label: '交期', type: 'date' },
  { key: 'urgent', label: '急單', type: 'boolean' },
]
const qbRows = [
  ['WO-2611-001', 'SMT-1', 'run', 98.6, 1200, '2026-11-28', false],
  ['WO-2611-002', 'SMT-2', 'alarm', 91.2, 800, '2026-11-26', true],
  ['WO-2611-003', 'SMT-1', 'hold', 96.4, 500, '2026-12-02', false],
  ['WO-2611-004', 'DIP-1', 'run', 94.1, 300, '2026-11-27', true],
  ['WO-2611-005', 'SMT-3', 'done', 99.2, 2000, '2026-11-24', false],
  ['WO-2611-006', 'SMT-2', 'run', 97.8, 1500, '2026-11-30', false],
  ['WO-2611-007', 'SMT-3', 'alarm', 88.5, 600, '2026-11-25', true],
  ['WO-2611-008', 'DIP-1', 'hold', 95.0, 450, '2026-12-05', false],
].map(([orderNo, line, status, y, qty, due, urgent]) => ({ orderNo, line, status, yield: y, qty, due, urgent }))
const qbQuery = ref({
  id: 'root',
  combinator: 'and',
  rules: [
    { id: 'r1', field: 'status', op: 'neq', value: 'done' },
    {
      id: 'g1',
      combinator: 'or',
      rules: [
        { id: 'r2', field: 'yield', op: 'lt', value: 95 },
        { id: 'r3', field: 'urgent', op: 'eq', value: true },
      ],
    },
  ],
})
const qbRef = useTemplateRef('qbRef')
const qbValid = ref(null)
const qbMatched = computed(() => qbRows.filter((r) => evaluateQuery(qbQuery.value, r, qbFields)))
const qbStatusLabel = (v) => qbFields[2].options.find((o) => o.value === v)?.label ?? v
const qbJson = computed(() => JSON.stringify(qbQuery.value, null, 2))
const qbSample = `<ChptQueryBuilder v-model="query" :fields="fields" :max-depth="3" />

// fields：{ key, label, type: 'text' | 'number' | 'date' | 'select' | 'boolean', options? }
// 前端篩選：
import { evaluateQuery } from '@/components/library'
const matched = rows.filter((row) => evaluateQuery(query.value, row, fields))`
const qbProps = [
  { name: 'fields', type: 'QbField[]', def: '—', desc: "可用欄位：{ key, label, type, options?, operators? }；type 為 text / number / date / select / boolean" },
  { name: 'v-model', type: 'QbGroup | null', def: 'null', desc: "條件 JSON：{ id, combinator: 'and' | 'or', not?, rules: (QbRule | QbGroup)[] }；規則為 { id, field, op, value }" },
  { name: 'maxDepth', type: 'number', def: '3', desc: '最多幾層群組（根 = 1）' },
  { name: 'allowNot', type: 'boolean', def: 'false', desc: '允許整組取反（NOT）' },
  { name: 'showText', type: 'boolean', def: 'true', desc: '在下方顯示可讀的條件文字' },
  { name: 'showErrors', type: 'boolean', def: 'false', desc: '一直顯示錯誤；否則等呼叫 validate() 後才顯示' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看' },
  { name: 'title', type: 'string', def: "''", desc: '無障礙名稱' },
]
const qbOps = [
  { name: 'text', type: '等於、不等於、包含、不包含、開頭是、結尾是、是空的、不是空的', def: '—', desc: '不分大小寫' },
  { name: 'number / date', type: '等於、不等於、大於、大於等於、小於、小於等於、介於、是空的、不是空的', def: '—', desc: '介於包含兩端' },
  { name: 'select', type: '等於、不等於、屬於、不屬於、是空的、不是空的', def: '—', desc: '屬於 / 不屬於可以複選' },
  { name: 'boolean', type: '等於', def: '—', desc: '是 / 否' },
]
const qbEvents = [{ name: 'update:modelValue', params: '(query: QbGroup)', desc: '新增、刪除、修改、拖曳排序' }]
const qbMethods = [
  { name: 'validate()', type: '() => boolean', desc: '驗證並顯示錯誤（沒填值、介於的起點大於終點、空群組）' },
  { name: 'errors', type: 'Map<id, QbError>', desc: '目前的錯誤' },
  { name: 'text', type: 'string', desc: '可讀的條件文字' },
]
// ---- ChptAqlSampling ----
const aqlRecord = ref({ lotSize: 1000, level: 'II', inspected: 0, defects: {} })
const aqlClasses = [
  { key: 'critical', aql: 0.065 },
  { key: 'major', aql: 1 },
  { key: 'minor', aql: 2.5 },
]
const aqlHistoryOptions = [
  { label: '最近都允收', value: 'ok' },
  { label: '5 批內 2 批拒收', value: 'bad' },
  { label: '連續 10 批允收', value: 'good' },
]
const aqlHistoryKey = ref('ok')
const aqlHistory = computed(
  () => ({ ok: [true, true, false, true, true], bad: [true, false, true, true, false], good: Array(10).fill(true) })[aqlHistoryKey.value]
)
const aqlSample = `<ChptAqlSampling
  v-model="record"
  :classes="[
    { key: 'critical', aql: 0.065 },
    { key: 'major', aql: 1.0 },
    { key: 'minor', aql: 2.5 },
  ]"
  :history="lastLots"
  @verdict="(v, record) => api.saveInspection(v, record)"
/>

// record：{ lotSize: 1000, level: 'II', inspected: 0, defects: {} }`
const aqlProps = [
  { name: 'v-model', type: 'AqlRecord', def: "{ lotSize: null, level: 'II', inspected: 0, defects: {} }", desc: '批量、檢驗水準、已檢數、各等級不良數（以及使用者改過的 AQL：aqls）' },
  { name: 'classes', type: '{ key, label?, aql }[]', def: '主要 1.0、次要 2.5', desc: "缺點等級與預設 AQL；key 為 critical / major / minor 時名稱用語系" },
  { name: 'severity', type: "'normal' | 'tightened' | 'reduced'", def: "'normal'", desc: '目前的檢驗嚴格度（只用來給轉換建議；方案一律為正常檢驗）' },
  { name: 'history', type: 'boolean[]', def: '[]', desc: '最近各批結果（舊 → 新，true = 允收）；加嚴時只放加嚴期間的批' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看' },
]
const aqlEvents = [
  { name: 'update:modelValue', params: '(record)', desc: '批量、水準、AQL、已檢數、不良數改變' },
  { name: 'verdict', params: "(verdict: 'accept' | 'reject', record)", desc: '整批判定變成允收或拒收時' },
]
const aqlMethods = [
  { name: 'reset()', type: '() => void', desc: '清除已檢數與不良數（批量與水準保留）' },
  { name: 'rows', type: '{ cls, label, aql, plan, defects, verdict }[]', desc: '各缺點等級的方案與判定' },
  { name: 'overall', type: "'pending' | 'accept' | 'reject'", desc: '整批判定' },
]
// ---- ChptWorkInstruction ----
/** 示意圖（SVG）：一個機台面板與幾個零件 */
const wiSvg = (accent, extra = '') =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="300" viewBox="0 0 640 300">
<rect width="640" height="300" fill="#e5e7eb"/><rect x="40" y="40" width="560" height="220" rx="12" fill="#9ca3af"/>
<rect x="80" y="80" width="160" height="140" rx="8" fill="#374151"/><rect x="280" y="90" width="120" height="60" rx="6" fill="${accent}"/>
<circle cx="480" cy="120" r="34" fill="#1f2937"/><circle cx="480" cy="120" r="12" fill="#d1d5db"/>
<rect x="280" y="180" width="280" height="24" rx="4" fill="#4b5563"/>${extra}</svg>`)}`
const wiSteps = [
  {
    id: 'w1',
    title: '停機並掛上警示牌',
    body: '按下面板上的「停止」，確認輸送帶完全停止後，在操作面板掛上「換線中」警示牌。',
    image: wiSvg('#dc2626'),
    marks: [{ x: 0.53, y: 0.4, label: '停止按鈕' }, { x: 0.25, y: 0.5, label: '操作面板（掛警示牌）' }],
    cautions: ['輸送帶未完全停止前不可伸手進入', '需兩人確認'],
    check: { kind: 'confirm', label: '已停機並掛上警示牌' },
  },
  {
    id: 'w2',
    title: '更換吸嘴',
    body: '依新料號的吸嘴表更換 3、5、7 號吸嘴。',
    image: wiSvg('#2563eb', '<g fill="#f59e0b"><circle cx="310" cy="192" r="8"/><circle cx="380" cy="192" r="8"/><circle cx="450" cy="192" r="8"/></g>'),
    marks: [{ x: 0.48, y: 0.64 }, { x: 0.59, y: 0.64 }, { x: 0.7, y: 0.64 }],
    specs: [{ label: '吸嘴型號', value: 'N-504 / N-506 / N-508' }],
    check: { kind: 'confirm', label: '3 支吸嘴已更換並確認型號' },
  },
  {
    id: 'w3',
    title: '鎖緊固定螺絲並量測扭力',
    body: '用扭力起子鎖緊吸嘴座的 4 顆固定螺絲，量測其中一顆的扭力並記錄。',
    image: wiSvg('#16a34a', '<g fill="#111827"><circle cx="300" cy="100" r="6"/><circle cx="380" cy="100" r="6"/><circle cx="300" cy="140" r="6"/><circle cx="380" cy="140" r="6"/></g>'),
    marks: [{ x: 0.47, y: 0.33 }, { x: 0.59, y: 0.33 }, { x: 0.47, y: 0.47 }, { x: 0.59, y: 0.47 }],
    specs: [{ label: '扭力', value: '1.2 ± 0.1', unit: 'N·m' }, { label: '工具', value: '扭力起子 TD-12' }],
    check: { kind: 'measure', label: '量測扭力', unit: 'N·m', lsl: 1.1, usl: 1.3, precision: 2 },
  },
  {
    id: 'w4',
    title: '載入新程式',
    body: '在面板選擇程式 PCB-B07-R2，確認畫面上的料號與工單一致。',
    specs: [{ label: '程式', value: 'PCB-B07-R2' }, { label: '工單', value: 'WO-2611-0051' }],
    minSeconds: 5,
    check: { kind: 'confirm', label: '程式與工單料號一致' },
  },
  {
    id: 'w5',
    title: '首件量測',
    body: '生產第一片後，量測 C12 電容的錫膏高度。',
    check: { kind: 'measure', label: 'C12 錫膏高度', unit: 'µm', lsl: 100, usl: 140, precision: 0 },
  },
  {
    id: 'w6',
    title: '取下警示牌、恢復生產',
    check: { kind: 'confirm', label: '已取下警示牌並通知組長' },
  },
]
const wiRecord = ref({})
const wiCurrent = ref(0)
const wiSample = `<ChptWorkInstruction
  v-model:record="record"
  v-model:current="current"
  :steps="[
    { id: 'w1', title: '停機並掛上警示牌', image: '/sop/stop.png', marks: [{ x: 0.53, y: 0.4, label: '停止按鈕' }],
      cautions: ['輸送帶未完全停止前不可伸手進入'], check: { kind: 'confirm', label: '已停機並掛上警示牌' } },
    { id: 'w3', title: '量測扭力', specs: [{ label: '扭力', value: '1.2 ± 0.1', unit: 'N·m' }],
      check: { kind: 'measure', label: '量測扭力', unit: 'N·m', lsl: 1.1, usl: 1.3, precision: 2 } },
    { id: 'w4', title: '載入新程式', minSeconds: 5, check: { kind: 'confirm', label: '程式與工單一致' } },
  ]"
  title="SMT 換線 SOP"
  @complete="(summary) => api.saveRecord(summary)"
/>`
const wiProps = [
  { name: 'steps', type: 'WiStep[]', def: '—', desc: '步驟' },
  { name: 'v-model:record', type: 'Record<stepId, WiStepRecord>', def: '{}', desc: '每一步的紀錄（開始 / 完成時間、確認、量測值、是否合格）；存起來中斷後可以接著做' },
  { name: 'v-model:current', type: 'number', def: '0', desc: '目前第幾步（0 起算）' },
  { name: 'title', type: 'string', def: "''", desc: '標題' },
  { name: 'readonly', type: 'boolean', def: 'false', desc: '只看（不能勾選、輸入、前進）' },
  { name: 'now', type: 'number | Date | null', def: 'null', desc: '計時用的現在時間；不給時每秒更新' },
]
const wiDataRows = [
  { name: 'WiStep', type: '{ id, title, body?, image?, imageAlt?, marks?, cautions?, specs?, check?, minSeconds? }', def: '—', desc: 'marks：圖片上的編號標記 { x, y（0–1）, label? }；specs：{ label, value, unit? }' },
  { name: 'check（確認）', type: "{ kind: 'confirm', label }", def: '—', desc: '勾選後才能下一步' },
  { name: 'check（量測）', type: "{ kind: 'measure', label, unit?, lsl?, usl?, precision? }", def: '—', desc: '輸入量測值，在上下限內才能下一步' },
  { name: 'minSeconds', type: 'number', def: '—', desc: '至少停留幾秒（避免沒看就跳過）' },
]
const wiEvents = [
  { name: 'update:record', params: '(record)', desc: '紀錄改變' },
  { name: 'update:current', params: '(index: number)', desc: '切換步驟' },
  { name: 'complete', params: '(summary: WiSummary)', desc: '最後一步完成：開始 / 完成時間、總時間、每一步的時間與量測值' },
]
const wiMethods = [
  { name: 'next() / prev() / go(i)', type: '—', desc: '前進（要符合條件）、上一步、跳到某一步（只能到已完成或第一個未完成的）' },
  { name: 'restart()', type: '() => void', desc: '清除紀錄、從頭開始' },
  { name: 'summary', type: 'WiSummary', desc: '目前的摘要' },
]

// ---- ChptFileList ----
import { ChptFileList } from '@/components/library'
function demoPhoto(label, from, to) {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return undefined
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="640" height="480" fill="url(#g)"/><circle cx="420" cy="210" r="70" fill="none" stroke="#fff" stroke-width="8" stroke-dasharray="18 10"/><text x="40" y="430" font-family="sans-serif" font-size="40" fill="#fff">${label}</text></svg>`
  return URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
}
function demoCsv() {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return undefined
  return URL.createObjectURL(new Blob(['\ufeff序號,外徑,判定\n1,12.02,OK\n2,12.11,NG\n'], { type: 'text/csv' }))
}
const FILE_LIST_DEMO = [
  { key: 1, name: '外觀不良-正面.svg', size: 245_760, type: 'image/svg+xml', url: demoPhoto('正面 刮傷', '#64748b', '#1e293b'), uploadedBy: '品保 陳怡君', uploadedAt: Date.now() - 2 * 3_600_000 },
  { key: 2, name: '外觀不良-側面.svg', size: 198_400, type: 'image/svg+xml', url: demoPhoto('側面 毛邊', '#0f766e', '#134e4a'), uploadedBy: '品保 陳怡君', uploadedAt: Date.now() - 2 * 3_600_000 },
  { key: 3, name: '8D 報告 v2.pdf', size: 1_258_291, uploadedBy: '製造 林志豪', uploadedAt: Date.now() - 26 * 3_600_000 },
  { key: 4, name: '外徑量測.csv', size: 18_432, url: demoCsv(), uploadedBy: '品保 陳怡君', uploadedAt: Date.now() - 50 * 60_000 },
  { key: 5, name: '治具修改.step', size: 4_718_592, uploadedBy: '工程 張家豪', uploadedAt: Date.now() - 3 * 86_400_000 },
  { key: 6, name: '產線影片.zip', size: 52_428_800, uploadedBy: '製造 林志豪', uploadedAt: Date.now() - 5 * 86_400_000 },
]
const fileListItems = ref([...FILE_LIST_DEMO])
const fileListLayout = ref('list')
const fileListLayoutOptions = [
  { label: '清單', value: 'list' },
  { label: '卡片', value: 'grid' },
]
function resetFileList() {
  fileListItems.value = [...FILE_LIST_DEMO]
}
const fileListSample = `<ChptFileList
  :items="attachments"
  removable
  @remove="async (file) => { await api.deleteFile(file.key); attachments = attachments.filter((f) => f !== file) }"
/>

<!-- 圖片多時用卡片排列；actions 插槽可以加自己的按鈕 -->
<ChptFileList :items="photos" layout="grid">
  <template #actions="{ item }">
    <ChptButton icon="share" is-icon-only :aria-label="'分享 ' + item.name" @click="share(item)" />
  </template>
</ChptFileList>`
const fileListProps = [
  { name: 'items', type: 'FileListItem[]', def: '[]', desc: '附件' },
  { name: 'layout', type: "'list' | 'grid'", def: "'list'", desc: '一列一個 / 卡片排列（卡片不顯示上傳者與時間）' },
  { name: 'previewable', type: 'boolean', def: 'true', desc: '圖片開看圖器、PDF 在新分頁開啟' },
  { name: 'downloadable', type: 'boolean', def: 'true', desc: '有 url 時顯示下載（帶原檔名）' },
  { name: 'removable / confirmRemove', type: 'boolean', def: 'false / true', desc: '顯示刪除 / 刪除前先在同一列確認' },
  { name: 'label / emptyText', type: 'string', def: "'附件' / '沒有附件'", desc: '清單名稱 / 沒有檔案時的文字' },
  { name: 'remove / preview / download', type: 'event (item, index)', def: '—', desc: '確認刪除後 / 按預覽 / 按下載' },
  { name: '#actions', type: 'slot { item, index }', def: '—', desc: '每個檔案額外的操作按鈕（放在預覽之前）' },
]
const photoCaptureSample = `<ChptPhotoCapture v-model="photos" :max="6" stamp-text="NCR-2612-007" />

// 送出時用 blob 上傳，完成後釋放網址
const form = new FormData()
photos.value.forEach((p) => form.append('files', p.blob, p.name))
await api.post('/ncr/2612-007/photos', form)
releasePhotos(photos.value)
photos.value = []`
const photoCaptureProps = [
  { name: 'v-model', type: 'PhotoItem[]', def: '[]', desc: '照片（已壓縮）' },
  { name: 'v-model:active', type: 'boolean', def: 'false', desc: '開啟相機；畫面上的開啟 / 關閉鈕會同步更新' },
  { name: 'max', type: 'number', def: '6', desc: '張數上限，0 不限；到上限自動關閉相機' },
  { name: 'facingMode', type: "'environment' | 'user'", def: "'environment'", desc: '優先用後鏡頭 / 前鏡頭；有多顆鏡頭時畫面右上角可切換' },
  { name: 'maxSize', type: 'number', def: '1600', desc: '最長邊（px），超過才縮小；0 不縮' },
  { name: 'quality', type: 'number', def: '0.85', desc: '壓縮品質 0 ~ 1' },
  { name: 'type', type: "'image/jpeg' | 'image/webp' | 'image/png'", def: "'image/jpeg'", desc: '輸出格式' },
  { name: 'stamp', type: 'boolean', def: 'true', desc: '右下角印上拍攝時間' },
  { name: 'stampText', type: 'string', def: "''", desc: '接在時間後面的文字（工單號、站別）' },
  { name: 'namePrefix', type: 'string', def: "'photo'", desc: '檔名開頭：photo-20261210-143005-1.jpg' },
  { name: 'fileInput', type: 'boolean', def: 'true', desc: '可以從相簿 / 檔案選擇' },
  { name: 'aspectRatio', type: 'string', def: "'4 / 3'", desc: '相機畫面比例' },
  { name: 'label', type: 'string', def: "'拍照'", desc: '區塊名稱（報讀用）' },
  { name: 'disabled', type: 'boolean', def: 'false', desc: '停用：不能拍照、選檔或刪除，相機會關閉' },
]
const photoCaptureEvents = [
  { name: 'capture', type: '(item: PhotoItem)', def: '—', desc: '拍下或選取了一張（已壓縮）' },
  { name: 'remove', type: '(item: PhotoItem)', def: '—', desc: '從清單刪除一張（元件已釋放它的網址）' },
  { name: 'error', type: "(kind: 'denied' | 'notFound' | 'inUse' | 'insecure' | 'unsupported' | 'unknown' | 'decode')", def: '—', desc: '相機開不起來 / 圖片解不開' },
]
const photoCaptureMethods = [
  { name: 'start() / stop()', type: '() => void', def: '—', desc: '開啟 / 關閉相機' },
  { name: 'capture()', type: '() => Promise<PhotoItem | null>', def: '—', desc: '拍一張（相機開著時）' },
  { name: 'addFiles(files)', type: '(files: File[]) => Promise<PhotoItem[]>', def: '—', desc: '加入圖片檔（同樣壓縮、加浮水印）' },
  { name: 'clear()', type: '() => void', def: '—', desc: '清空並釋放元件產生的網址' },
]
const photoItemRows = [
  { name: 'id / name', type: 'string', def: '—', desc: '唯一識別 / 檔名' },
  { name: 'blob / url', type: 'Blob / string', def: '—', desc: '壓縮後的圖片 / 顯示用的 blob 網址' },
  { name: 'width / height / size', type: 'number', def: '—', desc: '尺寸（px）/ 位元組' },
  { name: 'takenAt', type: 'Date', def: '—', desc: '拍攝時間（選檔時為檔案修改時間）' },
  { name: 'source', type: "'camera' | 'file'", def: '—', desc: '相機拍攝 / 檔案選取' },
]
const photoHelperRows = [
  { name: 'compressImage(file, options)', type: 'Promise<{ blob, width, height }>', def: '—', desc: '圖片檔縮放、壓縮、加浮水印（依 EXIF 轉正）' },
  { name: 'fitWithin(w, h, maxSize)', type: '{ width, height }', def: '—', desc: '等比例縮到最長邊不超過 maxSize（不放大）' },
  { name: 'photoStampText(date, extra?)', type: 'string', def: '—', desc: '浮水印文字：2026-12-10 14:30:05  NCR-2612-007' },
  { name: 'releasePhotos(items)', type: 'void', def: '—', desc: '釋放照片的 blob 網址' },
]
const fileListItemRows = [
  { name: 'name', type: 'string', def: '—', desc: '檔名（含副檔名，決定類型與圖示）' },
  { name: 'size', type: 'number', def: '—', desc: '位元組，顯示成 1.2 MB' },
  { name: 'type', type: 'string', def: '—', desc: 'MIME；副檔名判斷不出來時才用' },
  { name: 'url / thumbnail', type: 'string', def: '—', desc: '檔案網址（預覽、下載）/ 縮圖網址（圖片沒給時用 url）' },
  { name: 'uploadedBy / uploadedAt', type: 'string / Date | number | string', def: '—', desc: '上傳者 / 上傳時間（相對時間顯示）' },
  { name: 'key', type: 'string | number', def: 'name', desc: '識別值' },
]

// ---- ChptKeyValueEditor ----
const kvParams = ref([
  { key: 'TEMP_NOZZLE', value: '235' },
  { key: 'TEMP_MOLD', value: '60' },
  { key: 'PRESS_INJECT', value: '85' },
  { key: '', value: '' },
])
const kvSample = `<ChptKeyValueEditor v-model="params" label="射出機參數" key-label="參數" value-label="設定值"
  :key-options="knownParams" :max="10" paste-hint />

// 送 API
import { toKeyValueObject, fromKeyValueObject } from '@/components/library'
await api.saveRecipe({ params: toKeyValueObject(params.value) })
params.value = fromKeyValueObject(recipe.params) // 物件 → 陣列

// 送出前檢查
if (!editorRef.value.validate()) return`
const kvProps = [
  { name: 'modelValue', type: 'KeyValueItem[]', def: '[]', desc: '[{ key, value }]（v-model），保留順序、允許暫時的空白列' },
  { name: 'label', type: 'string', def: "''", desc: '整組的標題（也是群組名稱）' },
  { name: 'keyLabel / valueLabel', type: 'string', def: "'名稱' / '值'", desc: '欄位名稱（欄位的 aria-label 是「名稱 第 2 列」）' },
  { name: 'keyPlaceholder / valuePlaceholder', type: 'string', def: "''", desc: '預留文字' },
  { name: 'keyOptions', type: 'string[]', def: '[]', desc: '名稱的建議清單（datalist，仍可自由輸入）' },
  { name: 'min / max', type: 'number', def: '0 / —', desc: '列數限制' },
  { name: 'allowDuplicate', type: 'boolean', def: 'false', desc: '允許重複的名稱（預設會標紅並說明）' },
  { name: 'ignoreCase', type: 'boolean', def: 'false', desc: '比對重複時不分大小寫（HTTP 標頭）' },
  { name: 'pasteHint', type: 'boolean', def: 'false', desc: '在新增鈕旁提示可以貼上多行' },
  { name: 'addText / emptyText / disabled / readonly', type: '—', def: '—', desc: 'readonly 時不顯示新增 / 刪除' },
  { name: 'update:modelValue', type: 'event (KeyValueItem[])', def: '—', desc: '每次編輯、新增、刪除、貼上' },
  { name: 'validate()', type: '() => boolean', def: '—', desc: '沒有重複名稱、也沒有「有值卻沒名稱」的列' },
  { name: 'add(item?) / focus()', type: '—', def: '—', desc: '新增一列並聚焦 / 聚焦第一列' },
]
const kvFns = [
  { name: 'toKeyValueObject(items)', type: 'Record<string, string>', def: '—', desc: '陣列 → 物件；空名稱略過、重複以後面的為準' },
  { name: 'fromKeyValueObject(obj)', type: 'KeyValueItem[]', def: '—', desc: '物件 → 陣列；非字串的值轉成字串' },
  { name: 'parseKeyValueText(text)', type: 'KeyValueItem[]', def: '—', desc: '多行文字 → 鍵值對（=、:、Tab；略過空白行與 # 註解）' },
  { name: 'duplicateKeyIndexes(items, ignoreCase?)', type: 'Set<number>', def: '—', desc: '名稱重複的列' },
]
</script>
