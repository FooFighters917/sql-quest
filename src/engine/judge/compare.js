import { ERROR_CATEGORY } from '../workerProtocol.js'
import { buildFeedback, SUCCESS_FEEDBACK } from './feedback.js'
import {
  buildRowCells,
  countMultisetIntersection,
  formatRowForDisplay,
  isMultisetEqual,
  isSameNameMultiset,
  isSameNameSequence,
  isSequenceEqual,
  resolveColumnIndexes,
  rowKey,
} from './normalize.js'
import { normalizeResultRules } from './resultRules.js'

const MAX_DIFF_SAMPLES = 5

function success(details) {
  return {
    passed: true,
    errorCategory: null,
    feedback: SUCCESS_FEEDBACK,
    matchRate: 1,
    details,
  }
}

function fail(category, details, matchRate) {
  return {
    passed: false,
    errorCategory: category,
    feedback: buildFeedback(category, details),
    matchRate,
    details,
  }
}

function buildSampleLines(actualRows, expectedRows, actualKeys, expectedKeys, sequenceDiff) {
  const lines = []

  if (sequenceDiff) {
    const rowCount = Math.max(expectedKeys.length, actualKeys.length)
    for (let index = 0; index < rowCount; index += 1) {
      if (expectedKeys[index] === actualKeys[index]) continue
      const expectedRow = expectedRows[index]
      const actualRow = actualRows[index]
      lines.push(
        `第 ${index + 1} 行应为 ${expectedRow ? formatRowForDisplay(expectedRow) : '（无）'}，实际 ${
          actualRow ? formatRowForDisplay(actualRow) : '（无）'
        }`,
      )
      if (lines.length >= MAX_DIFF_SAMPLES) return lines
    }
    return lines
  }

  const actualCounts = new Map()
  actualKeys.forEach((key) => actualCounts.set(key, (actualCounts.get(key) || 0) + 1))

  const missing = []
  expectedRows.forEach((row, index) => {
    const remaining = actualCounts.get(expectedKeys[index]) || 0
    if (remaining) {
      actualCounts.set(expectedKeys[index], remaining - 1)
    } else {
      missing.push(formatRowForDisplay(row))
    }
  })

  const expectedCounts = new Map()
  expectedKeys.forEach((key) => expectedCounts.set(key, (expectedCounts.get(key) || 0) + 1))

  const extra = []
  actualRows.forEach((row, index) => {
    const remaining = expectedCounts.get(actualKeys[index]) || 0
    if (remaining) {
      expectedCounts.set(actualKeys[index], remaining - 1)
    } else {
      extra.push(formatRowForDisplay(row))
    }
  })

  if (missing.length && missing.length === extra.length) {
    for (let index = 0; index < missing.length && lines.length < MAX_DIFF_SAMPLES; index += 1) {
      lines.push(`应为 ${missing[index]}，实际 ${extra[index]}`)
    }
    return lines
  }

  for (const row of missing) {
    if (lines.length >= MAX_DIFF_SAMPLES) return lines
    lines.push(`缺少 ${row}`)
  }
  for (const row of extra) {
    if (lines.length >= MAX_DIFF_SAMPLES) return lines
    lines.push(`多出 ${row}`)
  }
  return lines
}

/**
 * 结构比对层 + 内容规范化比对层。
 * @param {import('../workerProtocol.js').QueryResult} actual 学生结果
 * @param {import('../workerProtocol.js').QueryResult} expected 参考答案结果
 * @param {Partial<import('./resultRules.js').ResultRules>} [rules]
 * @returns {{passed: boolean, errorCategory: string|null, feedback: string, matchRate: number, details: Object}}
 */
export function compareResultSets(actual, expected, rules) {
  const resolvedRules = normalizeResultRules(rules)
  const actualColumns = actual.columns || []
  const expectedColumns = expected.columns || []
  const actualRows = actual.rows || []
  const expectedRows = expected.rows || []

  const details = {
    expectedColumnCount: expectedColumns.length,
    actualColumnCount: actualColumns.length,
    expectedRowCount: expectedRows.length,
    actualRowCount: actualRows.length,
    expectedColumns,
    actualColumns,
    missingRows: 0,
    extraRows: 0,
    unordered: false,
    samples: [],
  }

  if (actualColumns.length !== expectedColumns.length) {
    return fail(ERROR_CATEGORY.COLUMN_COUNT_MISMATCH, details, 0)
  }

  const columnIndexes = resolveColumnIndexes(actualColumns, expectedColumns, resolvedRules)
  const actualKeys = buildRowCells(actualRows, columnIndexes, resolvedRules.compareMode).map(rowKey)
  const expectedKeys = buildRowCells(
    expectedRows,
    expectedColumns.map((column, index) => index),
    resolvedRules.compareMode,
  ).map(rowKey)

  const multisetEqual = isMultisetEqual(actualKeys, expectedKeys)
  const sequenceEqual = isSequenceEqual(actualKeys, expectedKeys)
  const contentEqual = resolvedRules.tupleOrderSensitive ? sequenceEqual : multisetEqual

  const namesMatch = resolvedRules.columnOrderSensitive
    ? isSameNameSequence(actualColumns, expectedColumns)
    : isSameNameMultiset(actualColumns, expectedColumns)

  if (contentEqual) {
    if (!resolvedRules.columnNameSensitive) return success(details)
    if (namesMatch) return success(details)
    if (resolvedRules.columnAliasTolerant) return success(details)
    return fail(ERROR_CATEGORY.COLUMN_NAME_MISMATCH, details, 1)
  }

  const common = countMultisetIntersection(actualKeys, expectedKeys)
  const matchRate = common / Math.max(actualKeys.length, expectedKeys.length)
  details.missingRows = expectedKeys.length - common
  details.extraRows = actualKeys.length - common
  details.unordered = multisetEqual
  details.samples = buildSampleLines(
    actualRows,
    expectedRows,
    actualKeys,
    expectedKeys,
    resolvedRules.tupleOrderSensitive,
  )

  if (resolvedRules.columnNameSensitive && !namesMatch && !resolvedRules.columnAliasTolerant) {
    return fail(ERROR_CATEGORY.COLUMN_NAME_MISMATCH, details, matchRate)
  }

  if (resolvedRules.partialCredit && common > 0) {
    return fail(ERROR_CATEGORY.VALUE_MISMATCH, details, matchRate)
  }

  if (actualKeys.length !== expectedKeys.length) {
    return fail(ERROR_CATEGORY.ROW_COUNT_MISMATCH, details, matchRate)
  }

  return fail(ERROR_CATEGORY.VALUE_MISMATCH, details, matchRate)
}
