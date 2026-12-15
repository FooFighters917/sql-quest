/**
 * 判分规则：所有开关都来自关卡配置，禁止在比对代码中写死。
 */

export const COMPARE_MODE = Object.freeze({
  STRICT: 'strict',
  VALUE_ONLY: 'valueOnly',
})

export const DEFAULT_RESULT_RULES = Object.freeze({
  tupleOrderSensitive: false,
  columnOrderSensitive: false,
  columnAliasTolerant: true,
  columnNameSensitive: false,
  partialCredit: true,
  compareMode: COMPARE_MODE.VALUE_ONLY,
})

/**
 * @typedef {Object} ResultRules
 * @property {boolean} tupleOrderSensitive 行顺序是否敏感，默认 false
 * @property {boolean} columnOrderSensitive 列顺序是否敏感，默认 false
 * @property {boolean} columnAliasTolerant 列别名是否容忍，默认 true
 * @property {boolean} columnNameSensitive 列名是否参与判定，默认 false
 * @property {boolean} partialCredit 是否给出部分正确反馈，默认 true
 * @property {'strict'|'valueOnly'} compareMode 值比对模式，默认 valueOnly
 */

/**
 * @param {Partial<ResultRules>} [rules]
 * @returns {ResultRules}
 */
export function normalizeResultRules(rules) {
  const merged = { ...DEFAULT_RESULT_RULES, ...(rules || {}) }
  return {
    tupleOrderSensitive: Boolean(merged.tupleOrderSensitive),
    columnOrderSensitive: Boolean(merged.columnOrderSensitive),
    columnAliasTolerant: Boolean(merged.columnAliasTolerant),
    columnNameSensitive: Boolean(merged.columnNameSensitive),
    partialCredit: Boolean(merged.partialCredit),
    compareMode:
      merged.compareMode === COMPARE_MODE.STRICT ? COMPARE_MODE.STRICT : COMPARE_MODE.VALUE_ONLY,
  }
}
