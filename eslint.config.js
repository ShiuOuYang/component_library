import js from '@eslint/js'
import globals from 'globals'
import pluginVue from 'eslint-plugin-vue'
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript'
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting'
import { COMPONENT_TEMPLATES, TEMPLATE_DIR } from './scripts/skill-templates.mjs'

/**
 * ESLint 設定（flat config）
 *
 * 分工：
 *   - 型別由 `npm run typecheck`（vue-tsc）負責，ESLint 不重複檢查型別
 *   - 排版由 Prettier 負責，skipFormatting 關掉所有會和 Prettier 打架的規則
 *   - ESLint 只管「會出錯或誤導人」的程式碼問題
 */
export default defineConfigWithVueTs(
  {
    name: 'app/files-to-lint',
    files: ['**/*.{js,mjs,ts,mts,vue}'],
  },

  {
    name: 'app/files-to-ignore',
    ignores: [
      'dist/**',
      'coverage/**',
      'node_modules/**',
      // 發版時產生的型別檔
      'types/**',
      // 設計系統的舊副本，待確認後移除；不納入檢查以免噪音
      'style/**',
      // 學習用途的獨立 HTML / 練習檔，不屬於組件庫
      'src/d3-learning/**',
      'public/**',
    ],
  },

  js.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  vueTsConfigs.recommended,
  skipFormatting,

  {
    name: 'app/language-options',
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.es2021,
        // vite.config.js 的 define：文件站顯示的版本與更新日期
        __DOCS_VERSION__: 'readonly',
        __DOCS_UPDATED__: 'readonly',
      },
    },
  },

  {
    name: 'app/rules',
    rules: {
      // 元件庫不該把偵錯訊息帶進正式版；warn / error 仍然允許
      'no-console': ['warn', { allow: ['warn', 'error'] }],
      'no-debugger': 'error',

      // 未使用的變數一律報錯，底線開頭者視為刻意忽略
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
        },
      ],

      // 元件庫對外的檔名一律 PascalCase 單檔元件，但 index.js / 文件頁沿用既有命名
      'vue/multi-word-component-names': 'off',

      // 這兩條在既有程式碼量下噪音大於價值，先設為 warn，日後再逐步收緊
      '@typescript-eslint/no-explicit-any': 'warn',
      'vue/no-v-html': 'warn',

      // --- 純排版規則：交給 Prettier，避免 300+ 筆和程式品質無關的噪音 ---
      'vue/attributes-order': 'off',
      'vue/first-attribute-linebreak': 'off',
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',

      // 文件頁大多是 JS，不強制；元件庫的在下面另外要求
      'vue/block-lang': 'off',
    },
  },

  {
    // 組件庫本體不允許殘留 console —— 這些訊息會跟著打包進使用端
    name: 'library/no-console',
    files: ['src/components/library/**/*.{js,ts,vue}', `${TEMPLATE_DIR}/*.vue`],
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
    },
  },

  {
    // 元件庫一律 TypeScript：props、事件的型別是使用端唯一看得到的說明，寫成 JS 時 vue-tsc 也查不出錯
    name: 'library/typescript-only',
    files: ['src/components/library/**/*.vue', ...Object.values(COMPONENT_TEMPLATES).map((t) => t.file)],
    rules: {
      'vue/block-lang': ['error', { script: { lang: 'ts' } }],
    },
  },

  {
    // 圖表吃的是整批資料：把陣列攤開成參數，幾萬筆就超過瀏覽器的上限（RangeError），整張圖不見
    name: 'library/charts-no-spread-extent',
    files: ['src/components/library/charts/**/*.{ts,vue}', COMPONENT_TEMPLATES.XxxChart.file],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'CallExpression[callee.object.name="Math"][callee.property.name=/^(min|max|hypot)$/] > SpreadElement',
          message: '資料多時會超過參數上限而出錯，改用 utils/extent 的 minOf、maxOf、extentOf',
        },
        {
          selector: 'CallExpression[callee.property.name=/^(push|unshift)$/] > SpreadElement',
          message: '資料多時會超過參數上限而出錯，改用 concat 或逐筆加入',
        },
      ],
    },
  },

  {
    // Node 端的設定檔與腳本
    name: 'app/node-files',
    files: [
      '*.config.js',
      // 給其他專案用的 Vite 外掛、Tailwind 設定
      '*.plugin.js',
      '*.preset.js',
      'scripts/**/*.{js,mjs}',
      'src/design/**/*.js',
      'eslint.config.js',
    ],
    languageOptions: {
      globals: { ...globals.node },
    },
  },

  {
    name: 'app/commonjs',
    files: ['**/*.cjs'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },

  {
    // 測試檔：vitest 的 globals（describe / it / expect / vi）
    name: 'app/tests',
    files: ['tests/**/*.{js,ts}', '**/*.spec.{js,ts}'],
    languageOptions: {
      globals: {
        describe: 'readonly',
        it: 'readonly',
        test: 'readonly',
        expect: 'readonly',
        vi: 'readonly',
        beforeEach: 'readonly',
        afterEach: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
      },
    },
    rules: {
      // 測試裡故意 mount 不合法的 props 來驗證容錯
      'vue/require-default-prop': 'off',
    },
  },

  {
    // CI 守門腳本是 CLI 工具，輸出結果到 stdout 是它們的本職
    name: 'app/cli-scripts',
    files: ['scripts/**/*.{js,mjs}'],
    rules: {
      'no-console': 'off',
    },
  },
)
