import { resolve } from 'node:path'
import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.js'
import { TEMPLATE_DIR } from './scripts/skill-templates.mjs'

/**
 * AI 用的模板（.agents/skills/）也要測：模板裡的 '../shared/config'、'./ChptIcon.vue' 照它搬進 src 之後的位置去找，
 * 測試就能直接掛載模板，不用先複製一份
 */
const templateImports = {
  name: 'skill-template-imports',
  enforce: 'pre',
  async resolveId(source, importer, options) {
    if (!source.startsWith('.') || !importer?.includes(`/${TEMPLATE_DIR}/`)) return null
    for (const home of ['src/components/library/ui', 'src/components/library/charts', 'src/views/docs/components']) {
      const found = await this.resolve(source, resolve(home, 'x.vue'), { ...options, skipSelf: true })
      if (found) return found
    }
    return null
  },
}

/**
 * Vitest 設定
 *
 * 沿用 vite.config.js 的 alias（@ → src）與 vue plugin，測試檔才能用
 * 和產品程式碼一樣的路徑寫法。
 *
 * ⚠️ 本專案的 vite 是 5.x，vitest 需搭配 2.x（vitest 3+ 起 peer 要求 vite 6+）。
 */
export default mergeConfig(
  viteConfig,
  defineConfig({
    plugins: [templateImports],
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./tests/setup.js'],
      include: ['tests/**/*.spec.{js,ts}'],
      // 覆蓋率只看組件庫本體 —— docs 頁與 D3 教學檔不是產品程式碼
      coverage: {
        provider: 'v8',
        reporter: ['text', 'html'],
        include: ['src/components/library/**', 'src/design/**'],
        exclude: [
          'src/components/library/**/index.js',
          // 純型別宣告，沒有執行期程式碼
          'src/components/library/shared/types/**',
        ],
        /**
         * 門檻設在「目前水準略低一點」，留幾個百分點的緩衝 ——
         * 目的是讓覆蓋率只能往上，而不是讓一次小重構就把 CI 弄紅。
         *
         * 已抽出的純函式模組都接近全覆蓋，各自掛上獨立門檻，避免日後被改回去。
         *
         * ⚠️ 整體門檻原本是 64 / 79 / 61 / 64（當年被沒有測試的元件拉低時定的），
         *    補完測試後實際已到 94 / 87 / 88.5 / 94 —— 門檻沒跟上，覆蓋率掉 30 點 CI 也不會擋。
         *    2026-10 調到現況減 2～3 點。之後覆蓋率明顯上升時，記得再把門檻往上調。
         *    2026-12 實際 98.4 / 92.6 / 97.3 / 98.4，門檻跟著調到 96 / 90 / 95 / 96。
         */
        thresholds: {
          statements: 96,
          branches: 90,
          functions: 95,
          lines: 96,

          // 已測透的部分：各自訂門檻，不讓整體平均掩護退步
          'src/components/library/shared/**': {
            statements: 95,
            branches: 85,
            functions: 95,
            lines: 95,
          },
          'src/design/**': {
            statements: 90,
            branches: 80,
            functions: 80,
            lines: 90,
          },
          // 公式引擎：曾經用 new Function 求值，是最禁不起無測試改動的地方
          'src/components/library/excel/formula/**': {
            statements: 95,
            branches: 85,
            functions: 95,
            lines: 95,
          },
          // 匯入 / 匯出：會碰使用者的檔案，退步的代價是資料出錯
          'src/components/library/excel/ChptExcelExporter.vue': {
            statements: 90,
            branches: 82,
            functions: 88,
            lines: 90,
          },
          'src/components/library/excel/ChptExcelUploader.vue': {
            statements: 90,
            branches: 88,
            functions: 95,
            lines: 90,
          },
          // 浮層家族的核心：window 模式（拖曳、縮放、最小化到口袋）原本幾乎沒測
          'src/components/library/ui/ChptModal.vue': {
            statements: 95,
            branches: 78,
            functions: 85,
            lines: 95,
          },
          'src/components/library/viewer/gerber/**': {
            statements: 95,
            branches: 95,
            functions: 95,
            lines: 95,
          },
          'src/components/library/viewer/pcb/**': {
            statements: 95,
            branches: 95,
            functions: 95,
            lines: 95,
          },
          'src/components/library/viewer/shared/**': {
            statements: 95,
            branches: 95,
            functions: 95,
            lines: 95,
          },
          'src/components/library/charts/utils/**': {
            statements: 95,
            branches: 95,
            functions: 95,
            lines: 95,
          },
        },
      },
      restoreMocks: true,
      clearMocks: true,
    },
  })
)
