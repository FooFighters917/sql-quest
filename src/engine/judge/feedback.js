import { ERROR_CATEGORY } from '../workerProtocol.js'

const MAX_DIFF_SAMPLES = 5

function quoteNames(names) {
  if (!names.length) return '（无列）'
  return names.map((name) => `「${name}」`).join('、')
}

function formatSamples(rows) {
  return rows.slice(0, MAX_DIFF_SAMPLES).join('；')
}

export const SUCCESS_FEEDBACK = '结果与参考答案一致，本关通过。'

export function buildSyntaxErrorFeedback(message) {
  return `SQL 语法有误：${message}。请检查关键字拼写、括号与引号是否成对。`
}

export function buildObjectNotFoundFeedback(message) {
  return `找不到表或列：${message}。请对照题目下方的表结构确认名称拼写。`
}

export function buildColumnCountFeedback(actualCount, expectedCount) {
  return `列数不匹配：题目要求 ${expectedCount} 列，你的查询返回了 ${actualCount} 列。`
}

export function buildRowCountFeedback(actualCount, expectedCount) {
  return `行数不匹配：参考答案 ${expectedCount} 行，你的查询返回了 ${actualCount} 行。请检查筛选条件是否过宽或过窄。`
}

export function buildColumnNameFeedback(actualNames, expectedNames) {
  return `列名不匹配：参考答案列名为 ${quoteNames(expectedNames)}，你的列名为 ${quoteNames(
    actualNames,
  )}。请按题目要求设置列名或别名。`
}

export function buildValueMismatchFeedback(details) {
  const { missingRows = 0, extraRows = 0, unordered = false, samples = [] } = details
  const parts = []
  if (unordered) {
    parts.push('返回的行与参考答案相同，但行顺序不符合要求')
  } else {
    if (missingRows) parts.push(`缺少 ${missingRows} 行`)
    if (extraRows) parts.push(`多出 ${extraRows} 行`)
    if (!missingRows && !extraRows) parts.push('行数一致但存在数值不同的行')
  }

  const sampleText = formatSamples(samples)
  const suffix = sampleText ? ` 差异示例：${sampleText}。` : ''
  return `结果与参考答案不一致：${parts.join('，')}。${suffix}`
}

export function buildTimeoutFeedback(timeoutMs) {
  const seconds = Math.round(timeoutMs / 1000)
  return `查询超过 ${seconds} 秒未返回，练习环境已恢复。请检查多表查询是否缺少连接条件。`
}

export function buildConfigErrorFeedback(message) {
  return `这道题暂时无法判分：${message}。本次提交不计入学情记录，请稍后重试。`
}

export function buildExecutionErrorFeedback(message) {
  return `SQL 执行失败：${message}。请检查语句结构后重试。`
}

/**
 * 数据修改类关卡：查询结果一致但真实数据没有按要求变化时的反馈。
 * @param {string} comparisonFeedback
 * @returns {string}
 */
export function buildVerifyMismatchFeedback(comparisonFeedback) {
  return `查询结果与参考答案一致，但数据修改未按题目要求生效。${comparisonFeedback}`
}

/**
 * 数据修改类关卡：校验查询执行失败时的反馈。
 * @param {string} category
 * @param {Object} payload
 * @returns {string}
 */
export function buildVerifyErrorFeedback(category, payload = {}) {
  return `数据修改校验失败：${buildFeedback(category, payload)}`
}

/**
 * 按错误分类生成固定反馈模板，并把实际数值嵌入文案。
 * @param {string} category
 * @param {Object} payload
 * @returns {string}
 */
export function buildFeedback(category, payload = {}) {
  switch (category) {
    case ERROR_CATEGORY.SYNTAX_ERROR:
      return buildSyntaxErrorFeedback(payload.message || '无法解析语句')
    case ERROR_CATEGORY.OBJECT_NOT_FOUND:
      return buildObjectNotFoundFeedback(payload.message || '对象不存在')
    case ERROR_CATEGORY.COLUMN_COUNT_MISMATCH:
      return buildColumnCountFeedback(payload.actualColumnCount, payload.expectedColumnCount)
    case ERROR_CATEGORY.ROW_COUNT_MISMATCH:
      return buildRowCountFeedback(payload.actualRowCount, payload.expectedRowCount)
    case ERROR_CATEGORY.COLUMN_NAME_MISMATCH:
      return buildColumnNameFeedback(payload.actualColumns || [], payload.expectedColumns || [])
    case ERROR_CATEGORY.VALUE_MISMATCH:
      return buildValueMismatchFeedback(payload)
    case ERROR_CATEGORY.TIMEOUT:
      return buildTimeoutFeedback(payload.timeoutMs || 0)
    case ERROR_CATEGORY.CONFIG_ERROR:
      return buildConfigErrorFeedback(payload.message || '未知配置错误')
    default:
      return buildExecutionErrorFeedback(payload.message || '未知错误')
  }
}
