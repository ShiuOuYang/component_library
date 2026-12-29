/**
 * AI 開發新元件時照抄的模板（.agents/skills/）
 *
 * 模板跟正式元件跑同樣的檢查。⚠️ 原本沒有任何檢查掃過模板：正式元件的規範一直往前走，
 * 模板還停在 bg-blue-500 與沒有焦點框的按鈕，照著它寫出來的元件每一個都要重改。
 *
 * 放在 .agents/skills/ 是因為 AI 工具會自己到那裡找技能；資料夾名稱要跟 SKILL.md 的 name 一樣，不然會被跳過。
 * 換位置時，下面這兩個路徑、tsconfig.skill.json、AGENTS.md、tests 裡寫到的路徑要一起改。
 */
export const SKILL_ROOT = '.agents/skills/component-library'
export const TEMPLATE_DIR = `${SKILL_ROOT}/assets`

/** 會搬進組件庫的模板：模板裡的元件名稱 → 檔案，與搬過去之後的資料夾（相對路徑照那裡算） */
export const COMPONENT_TEMPLATES = {
  ChptXxx: { file: `${TEMPLATE_DIR}/ChptComponent.template.vue`, home: 'src/components/library/ui' },
  XxxChart: { file: `${TEMPLATE_DIR}/Chart.template.vue`, home: 'src/components/library/charts' },
}

/** 會搬進文件站的模板 */
export const DOC_TEMPLATES = [`${TEMPLATE_DIR}/DocPage.template.vue`]

/** 只能貼檔案的 AI 工具用的副本：同樣的內容，檔案都在 skill/ 同一層（由 npm run inventory 產生，不要直接改） */
export const SKILL_FLAT = {
  'skill/SKILL.md': `${SKILL_ROOT}/SKILL.md`,
  'skill/architecture.md': `${SKILL_ROOT}/references/architecture.md`,
  'skill/chart-patterns.md': `${SKILL_ROOT}/references/chart-patterns.md`,
  'skill/component-inventory.md': `${SKILL_ROOT}/references/component-inventory.md`,
  'skill/shared-inventory.md': `${SKILL_ROOT}/references/shared-inventory.md`,
}
/** 說明檔都在同一層，模板寫從專案根目錄看的位置；開頭註明是副本，不然改了副本下次產生就不見了 */
export function flatten(text) {
  const flat = text.replaceAll('references/', '').replaceAll(/(?<![\w/])assets\//g, `${TEMPLATE_DIR}/`)
  if (flat.includes('不要手動修改')) return flat
  return flat.replace(/^# .+$/m, (title) => `${title}\n\n<!-- 副本：由 npm run inventory 從 ${SKILL_ROOT}/ 產生，要改請改那裡 -->`)
}
