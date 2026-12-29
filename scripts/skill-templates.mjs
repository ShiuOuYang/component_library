/**
 * AI 開發新元件時照抄的模板（skill/）
 *
 * 模板跟正式元件跑同樣的檢查。⚠️ 原本沒有任何檢查掃過 skill/：正式元件的規範一直往前走，
 * 模板還停在 bg-blue-500 與沒有焦點框的按鈕，照著它寫出來的元件每一個都要重改。
 *
 * skill/ 換位置時，下面這兩個路徑、tsconfig.skill.json、tests 裡寫到的路徑要一起改。
 */
export const SKILL_ROOT = 'skill/component-library-skill'
export const TEMPLATE_DIR = `${SKILL_ROOT}/assets`

/** 會搬進組件庫的模板：模板裡的元件名稱 → 檔案，與搬過去之後的資料夾（相對路徑照那裡算） */
export const COMPONENT_TEMPLATES = {
  ChptXxx: { file: `${TEMPLATE_DIR}/ChptComponent.template.vue`, home: 'src/components/library/ui' },
  XxxChart: { file: `${TEMPLATE_DIR}/Chart.template.vue`, home: 'src/components/library/charts' },
}

/** 會搬進文件站的模板 */
export const DOC_TEMPLATES = [`${TEMPLATE_DIR}/DocPage.template.vue`]

/** 不能放資料夾的 AI 工具用的：同樣的內容，檔案都在 skill/ 同一層（由 npm run inventory 產生，不要直接改） */
export const SKILL_FLAT = {
  'skill/SKILL.md': `${SKILL_ROOT}/SKILL.md`,
  'skill/architecture.md': `${SKILL_ROOT}/references/architecture.md`,
  'skill/chart-patterns.md': `${SKILL_ROOT}/references/chart-patterns.md`,
  'skill/component-inventory.md': `${SKILL_ROOT}/references/component-inventory.md`,
  'skill/shared-inventory.md': `${SKILL_ROOT}/references/shared-inventory.md`,
}
/** 路徑改成從 skill/ 看出去的 */
export const flatten = (text) => text.replaceAll('references/', '').replaceAll(/(?<![\w/])assets\//g, 'component-library-skill/assets/')
